// The shared lamp pool, relighting as you move, and the ambient bakes.
import * as THREE from 'three';
import { depthTarget } from './depth-target.js';
import { WY, renderer, scene, camera, V, zones, inR, lampDepth, LAMP_ATLAS, LAMP_NEAR } from './core.js';
import { seaMat, noCast, FT, FA, NL, SNL, bakingU, canIndex } from './mat.js'; // NL: the fixture arrays' length in every lit program
import { fixtureBins } from './fixture-bins.js';
import { pools, zoneAt, ENV, emitters, loose, rings, colliders, floorH, flats, ends, side, across, carry, live, gap, seeThrough } from './build.js';
import { sky, dome, skies, setSky, shown as skyShown } from './sky.js';
import { ponds, warmWater } from './water.js';
import { libBaked } from './level.js';
import seen from './seen.js';
import { breathe, checkpoint } from './boot.js';
import { trimGeometry } from './residency.js';
import { streamLibrary, libraryMean, trimLibrary } from './tex.js';

// lamps: nine shadow-casting spotlights are shared by every light fixture in the level and follow the player from
// fixture to fixture, fading out before they move. More fixtures cost nothing; the world can grow without more lights.
// Each lamp's shadow: five views from the lamp, cube style, drawn into its own 1536 x 1152 block of one atlas (shadow-shaders.js, one texture unit
// for all nine): along its axis (768 x 768) and the half toward the axis of each of the four sideways views (768 x 384; a cone is at most 1.45 rad),
// 378 texels per unit of tangent and 6 more past every seam (the kernel's reach). three draws them as a point light's six faces: one viewport each
// (mapSize 1 x 1, so a viewport is in texels), one camera each (a camera's projection is uploaded only when the camera changes). shadow.matrix takes a
// point into the lamp's own space with w its reach. The fragment picks the view and projects into lampAtlasBlock. Only depth is stored.
const atlas = depthTarget(renderer, ...LAMP_ATLAS, lampDepth, () => {
  for (const l of lights) { l.shadow.cached = false; l.shadow.needsUpdate = true; }
  renderer.shadowMap.needsUpdate = true;
});
const E = 384 / 378, rows = (x, y, z) => new THREE.Matrix4().set(...x, 0, ...y, 0, ...z, 0, 0, 0, 0, 1); // E: a view's reach in tangent, guard band and all
const VIEWS = [ // the lamp's space to the view's camera, its cell in the block, its lowest tangent up the cell (a side view: none below 0, that is behind the lamp)
  [rows([1, 0, 0], [0, 1, 0], [0, 0, 1]), 0, 0, 768, 768, -E], [rows([0, 1, 0], [0, 0, -1], [-1, 0, 0]), 768, 0, 768, 384, 0], [rows([0, -1, 0], [0, 0, -1], [1, 0, 0]), 768, 384, 768, 384, 0],
  [rows([-1, 0, 0], [0, 0, -1], [0, -1, 0]), 0, 768, 768, 384, 0], [rows([1, 0, 0], [0, 0, -1], [0, 1, 0]), 768, 768, 768, 384, 0]];
const _t = new THREE.Vector3();
function lampViews(light, vp = 0) { // three's per-viewport update (WebGLShadowMap.render): the camera of view vp, and the lamp's space
  const base = this.base, f = light.distance || 500, n = LAMP_NEAR, v = VIEWS[vp], c = this.cams[vp];
  if (vp === 0) { base.position.setFromMatrixPosition(light.matrixWorld); _t.setFromMatrixPosition(light.target.matrixWorld).sub(base.position);
    // the sideways views square to the room (a lamp shining down: along x and z), so its upright and level edges run along the texels
    const down = Math.abs(_t.y) > .7 * _t.length(); base.up.set(0, +!down, +down); base.lookAt(_t.add(base.position)); base.updateMatrixWorld();
    this.matrix.copy(base.matrixWorldInverse); this.matrix.elements[15] = f; }
  c.matrixWorldInverse.multiplyMatrices(v[0], base.matrixWorldInverse); c.matrixWorld.copy(c.matrixWorldInverse).invert();
  c.projectionMatrix.makePerspective(-E * n, E * n, E * n, v[5] * n, n, f); c.projectionMatrixInverse.copy(c.projectionMatrix).invert(); c.near = n; c.far = f;
  this.camera = c; this.views[vp].m.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse); this.getFrustum().setFromProjectionMatrix(this.views[vp].m);
}
const lights = Array.from({ length: 9 }, (_, i) => {
  const l = new THREE.SpotLight(0xffffff, 0, 16, 1.45, 1, 2), s = l.shadow, x = i % 3 * 1536, y = Math.floor(i / 3) * 1152;
  // no depth bias, as the sun (sky.js): casters draw their back faces; -.001 of perspective depth grows with distance squared
  // (24 cm at 11 m for a 40 m flood), letting a lamp past a thin slab or the foot of a wall as a bright strip along the joint
  l.castShadow = true; s.bias = 0; s.normalBias = .03; s.autoUpdate = false; l.k = 0;
  s.map = atlas; s.mapSize.set(1, 1); s.lampAtlasBlock = i; s.block = [x, y, 1536, 1152]; s.base = s.camera; s.updateMatrices = lampViews;
  const viewports = VIEWS.map(v => new THREE.Vector4(x + v[1], y + v[2], v[3], v[4]));
  s.getViewportCount = () => viewports.length;
  s.getViewport = i => viewports[i];
  s.cams = VIEWS.map(() => new THREE.PerspectiveCamera()); s.views = viewports.map(r => ({ m: new THREE.Matrix4(), r: r.toArray() })); // last-drawn matrices and their atlas rectangles for shadows.js
  scene.add(l, l.target); return l;
});
// The zones that set the mood at (x, z) with their shares, the zone you are in first: near an opening the neighbour's share rises
// linearly to one half on the edge (and past it in the gap between two boxes), and falls the same way along the wall beside it.
// Counted as odds against the zone you are in: an opening gives k / (1 - k), a zone behind a neighbour's opening the product of the
// two. Across an opening k from one side is 1 - k from the other, so every zone's odds against every other agree whichever side you
// count from, and the shares do not move when `zone` flips; a neighbour's doors count only near the door into it (nothing through a wall).
function weights(x, z, zone, open) { // open(e): count the portal end e as open whatever its leaf (the lamp ranking, below)
  // a portal's opening (o.e: its end on each side) is measured in the space of the side you count from, and the zone behind it is
  // counted from your place taken through it, so the mood crosses a portal exactly as it crosses a doorway; behind one face of a two-faced
  // opening is in front of the other: none of the first's far zone there (the field's mood stood at the court door's west face)
  const r = new Map([[zone, 1]]), reach = (from, f, x, z) => { const got = [];
    for (const o of from.openings) { const n = o.p === from ? o.q : o.p, e = o.e?.[o.p === from ? 0 : 1];
      const t = e ? side(e, x, z) < (e.twin ? 0 : -.5) ? -1e9 : -side(e, x, z) : ((o.ax ? z : x) - o.at) * (o.p === from ? 1 : -1), s = e ? Math.abs(across(e, x, z)) : o.ax ? x : z, a = e ? Math.max(s - e.w / 2, 0) : Math.max(o.lo - s, s - o.hi, 0);
      const k = Math.min(.99, Math.max(0, .5 + .5 * t / BAND)) * Math.max(0, 1 - a / BAND) * (e ? open?.(e) ? 1 : gap(e) : 1), w = f * k / (1 - k);
      if (w > 0 && n !== zone) { got.push([n, w, ...(e ? carry(e, x, z) : [x, z])]); if (w > (r.get(n) || 0)) r.set(n, w); } } // reached two ways: the larger
    return got; };
  for (const [n, w, nx, nz] of reach(zone, 1, x, z)) reach(n, w, nx, nz);
  let sum = 0; for (const v of r.values()) sum += v;
  return [...r].map(([q, v]) => [q, v / sum]);
}
const frustum = new THREE.Frustum(), _m = new THREE.Matrix4(), _s = new THREE.Sphere(), _d = new THREE.Vector3();
function viewInto(zone, v, near) { // fills v (all reachable zone ids) and near (directly seen); returns false if unculled (null)
  if (!seen[zone.id]) return false;
  v.clear(); near.clear(); v.add(zone.id); near.add(zone.id);
  for (const id of seen[zone.id]) { v.add(id); near.add(id); }
  for (let hop = 0; hop < 3; hop++) for (let i = 0; i < ends.length; i++) {
    const e = ends[i], q = e.to.zone?.id;
    if (live(e) && e.zone && v.has(e.zone.id) && q && !v.has(q)) {
      if (!seen[q]) return false;
      v.add(q); const sq = seen[q]; for (let j = 0; j < sq.length; j++) v.add(sq[j]);
    }
  }
  return true;
}
function view(zone) { // the zone ids that may be seen from `zone`, and (.near) those of them seen directly, not through a portal; null: any (a zone seen.js does not list is drawn from everywhere)
  const v = new Set(), near = new Set(); if (!viewInto(zone, v, near)) return null; v.near = near; return v;
}
const _vis = new Set(), _visNear = new Set(), _viaF = [], _viaQ = [], _viaPool = [], _frF = [], _frQ = [], _fr2F = [], _fr2Q = [], _want = [];
let _viaN = 0, _rank = null;
const _nearEnd = (e, q, r) => { const d = side(e, q.x, q.z); return d >= 0 && Math.hypot(d, Math.max(0, Math.abs(across(e, q.x, q.z)) - e.w / 2)) < r; };
const _viaVec = (x, y, z) => (_viaPool[_viaN] || (_viaPool[_viaN] = new THREE.Vector3())).set(x, y, z);
function relight(pos, zone, fade, wts, ahead) { // fade: how far to move brightness this call (1 = snap); wts: weights() there, else the zone alone (the bakes); ahead: where the body will be once a swap is done (player.js)
  // a door you have opened counts as open from the press (its latch and swing take time; the room is not yet seen), and so does a shut one
  // within 3 m of where you will be: its room is ranked as it will be once open, so the lamps it takes while unseen are the ones it keeps
  // (for the handicap below, only in front of the eye: one beside or behind you is not where you are going. West door 24, onto the courts, shut behind
  // you at the baths' east 24 opposite, kept its porch lamp wanted, and the lamp it put out was still fading as east 24 opened)
  camera.getWorldDirection(_d);
  const pAhead = ahead || pos, allowShut = !pAhead.through;
  const open = e => e.door && ((e.door.of || e.door).to || allowShut && !e.door.lift && _nearEnd(e, pAhead, 3) && (e.p.x - pAhead.x) * _d.x + (e.p.z - pAhead.z) * _d.z > 0);
  const gw = Object.create(null);
  if (wts) { for (const [z, v] of weights(pos.x, pos.z, zone, open)) gw[z.grp] = (gw[z.grp] || 0) + v; }
  else gw[zone.grp] = 1; // a fixture's group gives up its 8 m handicap as you near it
  // in play (wts given), a fixture in front of a portal's far end is also as near as it is from your place taken through that portal: an open one within 30 m
  // of its opening, and on through up to two more beyond by the same rule (the lift lobby seen from the vestibule across the hallway); a shut one within 3 m
  // (so its lamps are settled before the leaf opens; not its wall's plane: every door along it would count). The rule is the same at every step, so the set is
  // the same either side of a plane (a shut door counted only on the first step lost the lift lobby's lamps on entering the vestibule from the hallway).
  // Ranked from where you will be too (`ahead`, player.js), so a swap (1 s out, 1 s in) is under way before you get there; and a shut door only from
  // there: its room is unseen, so walking away from one it gives up its lamps early to the room you go into (they were still coming up at the plane)
  _viaF.length = _viaQ.length = 0; _viaN = 0;
  if (wts) {
    for (let si = 0; si < 2; si++) {
      const p = si ? pAhead : pos, shut = si === 1 && !p.through;
      _frF.length = _frQ.length = 0; _frF.push(null); _frQ.push(p);
      for (let hop = 0; hop < 3 && _frQ.length; hop++) {
        _fr2F.length = _fr2Q.length = 0;
        for (let fi = 0; fi < _frQ.length; fi++) {
          const f = _frF[fi], q = _frQ[fi];
          for (let ei = 0; ei < ends.length; ei++) {
            const e = ends[ei];
            if (f && e.p.distanceToSquared(f.p) < 1e-6) continue;
            const r = live(e) || (e.door.of || e.door).to ? 30 : shut && !e.door.lift ? 3 : -1; // a lift's floor not at hand: no room behind it (js/zones/lift.js)
            if (r < 0 || !_nearEnd(e, q, r)) continue;
            const [x, z] = carry(e, q.x, q.z), v = _viaVec(x, q.y + e.to.p.y - e.p.y, z); _viaN++;
            _fr2F.push(e.to); _fr2Q.push(v); _viaF.push(e.to); _viaQ.push(v);
          }
        }
        _frF.length = _frQ.length = 0;
        for (let j = 0; j < _fr2Q.length; j++) { _frF.push(_fr2F[j]); _frQ.push(_fr2Q[j]); }
      }
    }
    // a door being opened within 3 m: also ranked from 2 m inside, where you will be once through (the room's lamps come while it is unseen)
    for (let ei = 0; ei < ends.length; ei++) {
      const e = ends[ei], q = e.door && (e.door.of || e.door);
      if (q?.to && q.u < 1 && _nearEnd(e, pos, 3)) {
        const d = side(e, pos.x, pos.z) + 2, [x, z] = carry(e, pos.x - e.n.x * d, pos.z - e.n.z * d);
        const v = _viaVec(x, pos.y + e.to.p.y - e.p.y, z); _viaN++;
        _viaF.push(e.to); _viaQ.push(v);
      }
    }
  }
  // The zones in view (seen.js, and through open portals): a lamp of one of them competes on its distance alone, so a lamp 1.5 m away through an
  // open door is live before you reach the door (its group's 8 m handicap put it tenth, and it swapped as you stepped up: hotel door 306). The handicap
  // stays for zones out of view, so the room you are in keeps its lamps against rooms behind a wall. A live lamp keeps its place by 2 m and a fifth of
  // its distance, so two lamps at nearly the same distance do not trade places at every step
  const hasVis = wts && viewInto(zone, _vis, _visNear);
  if (!_rank || _rank.length !== emitters.length) _rank = emitters.map(e => ({ s: 0, e }));
  for (let i = 0; i < emitters.length; i++) {
    const r = _rank[i], e = r.e = emitters[i];
    let d = Math.min(e.p.distanceTo(pos), e.p.distanceTo(pAhead));
    for (let j = 0; j < _viaF.length; j++) if (side(_viaF[j], e.p.x, e.p.z) > 0) { const dj = e.p.distanceTo(_viaQ[j]); if (dj < d) d = dj; }
    r.s = d + 8 * (1 - Math.min(1, hasVis && _vis.has(e.zone.id) ? 1 : gw[e.zone.grp] || 0)) - (e.light ? 2 + .2 * d : 0);
  }
  _rank.sort((a, b) => a.s - b.s);
  const nw = Math.min(lights.length, _rank.length); _want.length = nw;
  for (let i = 0; i < nw; i++) _want[i] = _rank[i].e;
  relight.want = _want; // for the probes (tools/probe.mjs)
  // A lamp lighting only a zone nobody can see from here changes at once: the zones seen.js gives yours, and through each open portal of
  // those the zone behind it and what that sees, up to three portals on. So a room behind a shut door takes its lamps the moment they are
  // wanted and is fully lit before the leaf moves (they faded in 1/3 s after 1/3 s out, and were still coming up as you stepped through)
  // so does one in a zone seen directly whose reach (a sphere: nothing past its distance is lit) is out of the view (through a portal: always in it)
  if (hasVis) { camera.updateMatrixWorld(); frustum.setFromProjectionMatrix(_m.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)); }
  for (let i = 0; i < lights.length; i++) {
    const l = lights[i], keep = _want.includes(l.e);
    // (its light carried through an open portal into a zone in view (cems) is seen there: never at once)
    const hid = hasVis && l.e && (!_vis.has(l.e.zone.id) || _visNear.has(l.e.zone.id) && !frustum.intersectsSphere(_s.set(l.e.p, l.e.dist))) && !l.e.cc?.some(c => live(c.f) && _vis.has(c.zone.id));
    const f = (l.hid = !!hid) ? 1 : fade;
    l.k = Math.min(1, Math.max(0, l.k + (keep ? f : -f)));
    let e = null;
    if (!keep && l.k === 0) { for (let j = 0; j < nw; j++) if (!_want[j].light) { e = _want[j]; break; } }
    if (e) {
      if (l.e) l.e.light = null;
      l.e = e; e.light = l; l.position.copy(e.p); l.target.position.copy(e.t); l.color.set(e.color); if (e.zone.lk) l.color.multiply(e.zone.lk.warmC); l.angle = e.angle; l.distance = e.dist; l.shadow.lampGlow = e.glow ? e.glow / e.power : 0;
      l.shadow.needsUpdate = renderer.shadowMap.needsUpdate = true;
    }
    l.intensity = l.e && !relight.standOnly ? l.e.power * l.k * l.k * (l.e.zone.lk?.light ?? 1) : 0; // lk: the zone's look (look.js); standOnly: every lamp on its stand-in (dev.standOnly, ?dev)
  }
  standIns(zone);
}

// ---------- fake GI: capture each zone into a cubemap and use it as that zone's ambient + reflections ----------
let cubeRT = new THREE.WebGLCubeRenderTarget(ENV, { type: THREE.HalfFloatType });
let cubeCam = new THREE.CubeCamera(.1, 5000, cubeRT);
let pmrem = new THREE.PMREMGenerator(renderer);
function ensureBakeRT() {
  if (!cubeRT) { cubeRT = new THREE.WebGLCubeRenderTarget(ENV, { type: THREE.HalfFloatType }); cubeCam = new THREE.CubeCamera(.1, 5000, cubeRT); }
  if (!pmrem) pmrem = new THREE.PMREMGenerator(renderer);
}
function disposeBakeRT() {
  cubeRT?.dispose(); cubeRT = cubeCam = null;
  pmrem?.dispose(); pmrem = null;
}
const envOf = new Map();
function bake(z, mats = z.mats, k = z.k) {
  ensureBakeRT();
  setSky(z.sky || 'day', z.probe);
  if (z.id) { relight(z.probe, z, 1); relight(z.probe, z, 1); } // bring the lamps to this zone: first call assigns, second switches on
  cubeCam.position.copy(z.probe); cubeCam.update(renderer, scene);
  const rt = pmrem.fromCubemap(cubeRT.texture), env = rt.texture; envOf.get(mats)?.dispose(); envOf.set(mats, rt); // the first pass's, replaced in the second: no material holds it now (6 MB each)
  for (const m of mats) { m.envMap = env; m.envMapIntensity = k; m.needsUpdate = true;
    const u = m.userData.envU; if (u && z.env) { u.uEMin.value.set(...z.env[0]); u.uEMax.value.set(...z.env[1]); u.uEP.value.copy(z.probe); } } // reflections box-projected onto the room (mat.js envBox)
}
// Every program the bakes and the first frames use, compiled up front and in parallel (KHR_parallel_shader_compile) instead of
// one after another as each is first drawn. For the cube target, as the bakes and the scene pass draw (a half-float target:
// no tone mapping, linear; for the screen the variants would be ones no draw uses), and with an env map of the bakes' kind.
// ---------- the fixtures' shadows: each fixture's distance to the nearest surface in every direction, baked once at load ----------
// into one octahedral atlas (mat.js fixVis reads it); every material of a zone with fixtures computes them (mat.js fixMain).
const lampBase = z => new THREE.Color(z.lampBase === 'neutral' ? 0xffffff : 0xffedc0); // the fixtures' shared colour, laid over each one's own: warm (legacy), or neutral where the zone sets each fitting's colour itself (build.js LAMP)
const fixZ = Object.values(zones).filter(z => z.fix), nFix = fixZ.reduce((n, z) => n + z.fix.length, 0), AW = FT * FA;
// Every shared lamp's stand-in (mat.js standMain): the tFixP rows after the fixtures' hold those standing in, in the zones in view, rewritten every
// relight (standIns); its shadow map a tile of the atlas after the fixtures' (bakeFixtures)
const emZ = Object.values(zones).filter(z => emitters.some(e => e.zone === z)), ems = emZ.flatMap(z => emitters.filter(e => e.zone === z));
// A lamp reaching 40 m or more (the courts' floods) has a tile 4 times as fine, a 4 x 4 block of tiles after the others, two a row of blocks: at 128
// texels the porch roof's shadow edge 30 m off was a row of teeth its live lamp does not show (the pool halls' 26 and 34 m lamps showed none)
let nT = nFix; for (const e of ems) { console.assert(e.dist < 64, 'a lamp reaches 64 m or more: its stand-in packs distance / 64 beside its tile'); if (e.dist < 40) e.tile = nT++; }
nT = Math.ceil(nT / FA) * FA; let nB = 0; for (const e of ems) if (e.dist >= 40) { e.sz = 4; e.tile = nT + (nB % 2) * 4 + Math.floor(nB / 2) * 4 * FA; nB++; }
const fixH = FT * Math.max(1, nT / FA + 4 * Math.ceil(nB / 2));
// A live lamp in front of an open link, within its reach of it, lights the far place too (portals.js carry: taken through with its shadow map). Its stand-in
// does the same: each such pair a stand-in of its own in the far place, its position and aim taken through, its shadow the lamp's own tile looked up from
// the point taken back (the row's turn). Was: a stand-in lit its own place only, so the floor past a door went dark as the lamp by it left for another
// (hotel door 306: the hallway lamp over it lit the lounge's landing). Only in front of the far opening, as the far picture is cut there (portals.js clip):
// the row's last two, the far end's facing and its plane's distance from the lamp; and only on the far place's own meshes, as the far picture draws its layers
// (a lamp taken into the hallway reached the backrooms behind its wall in world space)
// (and only where its cone takes in the opening: the opening's sphere, round its foot, against the cone's angle)
const _co = new THREE.Vector3(), _ca = new THREE.Vector3(), seesEnd = (e, f) => { const r = Math.hypot(f.w, f.h), d = _co.copy(f.p).sub(e.p).length(); if (d <= r) return true;
  return Math.acos(Math.min(1, _co.dot(_ca.copy(e.t).sub(e.p).normalize()) / d)) - Math.asin(r / d) < e.angle; };
const cems = ends.filter(f => f.zone !== f.to.zone && !f.twin && !f.to.twin).flatMap(f => ems.filter(e => side(f, e.p.x, e.p.z) > 0 && e.p.distanceTo(f.p) <= e.dist + f.w && seesEnd(e, f))
  .map(e => ({ src: e, f, zone: f.to.zone, p: e.p.clone().applyMatrix4(f.M), t: e.t.clone().applyMatrix4(f.M), dist: e.dist, angle: e.angle, color: e.color, power: e.power, glow: e.glow, tile: e.tile, sz: e.sz })));
for (const c of cems) (c.src.cc ||= []).push(c); // each lamp's carried copies (relight: one lighting a zone in view never changes at once)
const sems = [...ems, ...cems]; sems.forEach((e, i) => e.si = i);
// ---------- ambient that varies with place: each indoor zone's grid of the bounced light every cell receives, in the same atlas below the fixtures ----------
// The zone's capture is the light at its probe, out in the open: its level and its overall colour. A cell holds, for each of the six axis
// directions, the coloured light a surface facing that way receives there, as a share of the room's mean (lights.js agWork: the room's lamps
// and fixtures light its surfaces, the light bounces between them in their own colours, and each cell gathers what reaches it), times how far
// you can see that way within AG_R (corners, under tables, alcoves less). mat.js agLight scales the ambient diffuse by it (not the reflections).
// Outdoors (no env box) the sky dominates: no grid. Six RGBA tiles a layer (+x -x +y -y +z -z): rgb the light, a 1 where the cell is open,
// 0 (and rgb 0) where it is solid, so a lookup weights its taps by openness and renormalises: nothing reaches through a wall.
const AG_H = .5, AG_R = 2, AG_RB = 8, agZ = Object.values(zones).filter(z => z.env && z.mats.length && !z.bounce); // AG_RB: how far a bounce ray goes before it counts as the room at large
let agRows = 0;
for (const z of agZ) { const lo = z.env[0].map(v => Math.floor((v - 1) / AG_H) * AG_H), hi = z.env[1].map(v => v + 1), n = lo.map((v, i) => Math.ceil((hi[i] - v) / AG_H) + 1);
  const per = Math.floor(AW / n[0]), rows = n[2] * Math.ceil(6 * n[1] / per); z.ag = { lo, n, per, y0: fixH + agRows, rows }; agRows += rows; }
// a zone with bounce: true gets the bounce grid instead (below), under the legacy ones: indoors 0.5 m cells over its env box, outdoors 1 m cells
// over its box, from 5 m under its probe to 7 m over it
const bnZ = Object.values(zones).filter(z => z.bounce && z.mats.length);
for (const z of bnZ) { const h = z.env ? AG_H : 1, B = z.agBox = z.env || [[z.box[0], z.probe.y - 5, z.box[1]], [z.box[2], z.probe.y + 7, z.box[3]]];
  const lo = B[0].map(v => Math.floor((v - 1) / h) * h), hi = B[1].map(v => v + 1), n = lo.map((v, i) => Math.ceil((hi[i] - v) / h) + 1);
  const per = Math.floor(AW / n[0]), rows = n[2] * Math.ceil(6 * n[1] / per); z.ag = { lo, n, per, y0: fixH + agRows, rows, h }; agRows += rows; }
const fixRT = new THREE.WebGLRenderTarget(AW, fixH + agRows, { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false, generateMipmaps: false }); // RGBA: the fixtures' maps (texelFetch, red) and the grids (filtered)
console.assert(fixRT.height <= renderer.capabilities.maxTextureSize, 'fixture atlas taller than a texture may be');
const setU = (m, u) => { Object.assign(m.userData.envU, u); Object.assign(renderer.properties.get(m).uniforms || {}, u); }; // and to a program compiled early (build.js), which holds the ones it was compiled with
// every fixture's data, four RGBA float texels a row (mat.js fixMain): position and power; a line's direction and half length; its shape (build.js
// fixShape); its colour. A texture, not uniform arrays: those were uploaded again at every draw of a lit material, which cost every view
let fixP = new Float32Array(16 * Math.max(1, nFix)); { let r = 0; for (const z of fixZ) for (const p of z.fix) {
  const s = V(...(p.seg || [0, 0, 0])), l = s.length(), c = new THREE.Color(p.col ?? 0xffffff); if (l) s.divideScalar(l);
  fixP.set([p.x, p.y, p.z, p.w, s.x, s.y, s.z, l, ...(p.D ? p.D.toArray() : [0, 0, 0, 0]), c.r, c.g, c.b, 0], 16 * r++); } }
for (const z of emZ) z.stand = emitters.filter(e => e.zone === z);
// Each lit material's own list: the lamps whose reach (a sphere, its distance) meets one of its meshes, found once here (a material in many places, the
// palms' leaves, takes those of each). Materials with the same lamps share one list, a block of rows after the fixtures'
const standL = [], _sb = new THREE.Box3(), _ss = new THREE.Sphere(), _sq = new THREE.Vector3();
{ const t0s = performance.now(); const boxes = new Map(), lists = new Map(); let base = nFix; scene.updateMatrixWorld(true);
  scene.traverse(o => { if (!o.isMesh) return; const ms = [o.material].flat().filter(m => m.userData?.envU); if (!ms.length) return;
    const lo = loose.find(g => g.mesh === o)?.region; // a loose thing goes anywhere in its region, and is put there only after this (physics.js pours them): the region's box
    if (lo) { const f = floorH((lo[0] + lo[2]) / 2, (lo[1] + lo[3]) / 2); _sb.min.set(lo[0], f - 2, lo[1]); _sb.max.set(lo[2], f + 4, lo[3]); }
    else { if (o.isInstancedMesh) { o.computeBoundingBox(); _sb.copy(o.boundingBox); } else { if (!o.geometry.boundingBox) o.geometry.computeBoundingBox(); _sb.copy(o.geometry.boundingBox); }
    _sb.applyMatrix4(o.matrixWorld); } const b = _sb.clone(), P = o.geometry.attributes.position, ix = o.geometry.index;
    let hit = s => b.intersectsSphere(s);
    if (!o.isInstancedMesh && b.getSize(_sq).length() > 100 && P.count < 20000) { // a mesh across the level (the ground under it): its triangles, not its box
      const n = Math.floor((ix || P).count / 3), w = new Float32Array(9 * n), tb = new Float32Array(6 * n), t = new THREE.Triangle(), v = new THREE.Vector3();
      for (let i = 0; i < 3 * n; i++) { v.fromBufferAttribute(P, ix ? ix.getX(i) : i).applyMatrix4(o.matrixWorld); v.toArray(w, 3 * i); }
      for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) { const a = w[9 * i + k], b = w[9 * i + 3 + k], c = w[9 * i + 6 + k]; tb[6 * i + k] = Math.min(a, b, c); tb[6 * i + 3 + k] = Math.max(a, b, c); }
      hit = s => { if (!b.intersectsSphere(s)) return false; const { x, y, z } = s.center, r2 = s.radius * s.radius;
        for (let i = 0; i < n; i++) { const j = 6 * i, dx = Math.max(tb[j] - x, 0, x - tb[j + 3]), dy = Math.max(tb[j + 1] - y, 0, y - tb[j + 4]), dz = Math.max(tb[j + 2] - z, 0, z - tb[j + 5]);
          if (dx * dx + dy * dy + dz * dz < r2 && t.set(t.a.fromArray(w, 9 * i), t.b.fromArray(w, 9 * i + 3), t.c.fromArray(w, 9 * i + 6)).closestPointToPoint(s.center, _sq).distanceToSquared(s.center) < r2) return true; }
        return false; }; }
    const zid = o.userData.zone; for (const m of ms) (boxes.get(m) || boxes.set(m, []).get(m)).push([hit, zid, b]); });
  const front = (t, b) => t.n.x * ((t.n.x > 0 ? b.max.x : b.min.x) - t.p.x) + t.n.z * ((t.n.z > 0 ? b.max.z : b.min.z) - t.p.z) > 0; // a carried row: only meshes with some part in front of the far end
  for (const [m, bs] of boxes) {
    const list = sems.filter(e => bs.some(([hit, zid, b]) => (!e.src || zid === e.zone.id && front(e.f.to, b)) && hit(_ss.set(e.p, e.dist)))), key = list.map(e => e.si).join();
    let L = lists.get(key); if (!L) { L = { list, u: { uNS: { value: 0 }, uSBase: { value: base }, tFixP: { value: null }, tFix: { value: fixRT.texture } } }; base += list.length; lists.set(key, L); standL.push(L); }
    setU(m, L.u); }
  const f = new Float32Array(16 * Math.max(1, base)); f.set(fixP); fixP = f; performance.measure("load: stand-in lists", { start: t0s }); }
const fixPT = new THREE.DataTexture(fixP, 4, fixP.length / 16, THREE.RGBAFormat, THREE.FloatType); fixPT.needsUpdate = true;
for (const L of standL) L.u.tFixP.value = fixPT;
for (const z of Object.values(zones)) if (!z.fix && z.exp) for (const m of z.mats) if (m.userData.envU) setU(m, { uFixMin: { value: .006 / z.exp } }); // the stand-ins' range where no fixture set it (as a fixture zone's, below)
// Each lamp's share left to its stand-in, 1 - k^2 (its live lamp's intensity goes as k^2), and in every list the rows of those with any in the zones that
// can be seen from `zone` (all, where seen.js does not list it), every relight. Uploaded only when they change
const _sc = new THREE.Color(), _sa = new THREE.Vector3(), _sv = new Set(), _svN = new Set();
const _sk = []; // what the lists were last written from: the zones in view (doors open and shut), the switch, each live lamp's lamp and brightness, each zone's look
function standIns(zone) {
  const all = !viewInto(zone, _sv, _svN); let i = 0; const same = v => { const r = _sk[i] === v; _sk[i++] = v; return r; };
  let keep = same(all) & same(_sv.size) & same(relight.standOnly); for (const id of _sv) keep &= same(id); for (const l of lights) keep &= same(l.e) & same(l.k); for (const z of emZ) keep &= same(z.lk); for (const c of cems) keep &= same(live(c.f));
  _sk.length = i; if (keep) return;
  let changed = false;
  const put = (o, v) => { if (fixP[o] !== Math.fround(v)) { fixP[o] = v; changed = true; } };
  for (const e of ems) e.stand = relight.standOnly || !e.light ? 1 : 1 - e.light.k * e.light.k;
  for (const c of cems) c.stand = live(c.f) ? c.src.stand : 0;
  for (const { list, u } of standL) { let n = 0;
    for (const e of list) {
      if (e.stand <= 0 || !all && !_sv.has(e.zone.id)) continue;
      if (n === SNL) break; // (the shader's loop bound; the ground under the level is in reach of nearly every lamp, but most are out of view)
      const o = 16 * (u.uSBase.value + n++), lk = (e.src || e).zone.lk, w = e.stand; _sc.set(e.color); if (lk) _sc.multiply(lk.warmC); _sc.multiplyScalar(e.power * w * (lk?.light ?? 1)); _sa.copy(e.t).sub(e.p).normalize();
      put(o, e.p.x); put(o + 1, e.p.y); put(o + 2, e.p.z); put(o + 3, (e.sz ? -1 : 1) * (e.tile + e.dist / 64)); put(o + 4, _sa.x); put(o + 5, _sa.y); put(o + 6, _sa.z); put(o + 7, e.f ? -Math.cos(e.angle) : Math.cos(e.angle));
      put(o + 8, _sc.r); put(o + 9, _sc.g); put(o + 10, _sc.b); put(o + 11, e.glow ? e.glow / e.power : 0); if (e.f) { put(o + 12, e.f.c); put(o + 13, e.f.s); put(o + 14, e.f.to.ry); put(o + 15, e.f.to.n.dot(_sa.copy(e.f.to.p).sub(e.p))); }
    }
    u.uNS.value = n; }
  if (changed) fixPT.needsUpdate = true;
}
{ let base = 0; for (const z of fixZ) {
  const u = { uNL: { value: z.fix.length }, uFixMin: { value: .006 * (z.fixMin || 1) / z.exp }, // z.fixMin (opt-in, default 1): a zone whose fixtures reach every wall raises it (their faint far light and its shadow lookups) // a fixture's range: where its light (k, before albedo) falls to what shows at the zone's exposure
    tFixP: { value: fixPT }, uLampCol: { value: lampBase(z) }, uFixBase: { value: base }, tFix: { value: fixRT.texture } };
  // Use the stored half-length and height so the shader agrees with the atlas, including at the waterline.
  const pointOnly = z.fix.every((_, i) => fixP[16 * (base + i) + 7] === 0);
  const hasNiches = z.fix.some((_, i) => fixP[16 * (base + i) + 1] < Math.fround(WY));
  // In rooms with many plain white points each fragment needs only their positions and powers.
  const plain = z.fix.length > 8 && z.fix.every(p => !p.seg && !p.D && (p.col ?? 0xffffff) === 0xffffff);
  // A single vec4 per point fits comfortably beside the other fragment uniforms on larger GPUs.
  const points = plain && z.fix.length <= NL && renderer.capabilities.maxFragmentUniforms >= 256 + z.fix.length ? z.fix.length : 0;
  if (points) u.uFixturePoints = { value: Float32Array.from(z.fix.flatMap(p => [p.x, p.y, p.z, p.w])) };
  // A room with many fixtures repays one cell lookup instead of testing each fixture on every fragment.
  // Pool tiles are shaded in all three water views too, so even ten lights repay the lookup there.
  const dense = z.fix.length >= 16;
  const bins = dense || (z.tile && z.fix.length >= 10) ? fixtureBins(z, fixP, base, u.uFixMin.value, renderer.capabilities.maxTextureSize) : null;
  let binU;
  for (const m of z.mats) if (m.userData.envU) {
    const live = m.defines?.NOFIX === undefined;
    const simple = live && plain && m.defines?.FIXB === undefined;
    let defines;
    for (const [key, value] of [
      ['FIXWHITE', simple ? '' : undefined],
      ['FIXPOINTS', simple && points ? points : undefined],
      ['FIX_POINT_ONLY', live && pointOnly && !simple && m.userData.tileU ? '' : undefined],
      ['FIXNICHES', live && hasNiches && m.userData.tileU ? '' : undefined],
    ]) {
      if (m.defines?.[key] === value) continue;
      defines ||= { ...m.defines };
      if (value === undefined) delete defines[key]; else defines[key] = value;
    }
    if (defines) { m.defines = defines; m.needsUpdate = true; }
    const useBins = bins && live && (dense || m.userData.tileU) && canIndex(m) && m.defines?.FIXB === undefined;
    if (useBins) {
      // The three shared shadow maps, fixture data/atlas, probe and bin texture use seven units.
      const maps = Object.entries(m).filter(([key, value]) => key !== 'envMap' && value?.isTexture).length;
      const units = 7 + maps + (m.userData.libU ? 3 : 0) + (m.userData.tileU ? 1 : 0);
      if (units <= Math.min(16, renderer.capabilities.maxTextures)) {
        if (!binU) {
          const format = bins.words === 2 ? THREE.RGIntegerFormat : THREE.RedIntegerFormat;
          const texture = new THREE.DataTexture(bins.data, bins.width, bins.height, format, THREE.UnsignedIntType);
          texture.needsUpdate = true;
          binU = { ...u, tFixtureBins: { value: texture }, uFixtureBinsAt: { value: new THREE.Vector3(...bins.origin) },
            uFixtureBinsSize: { value: new Int32Array(bins.size) }, uFixtureBinsMin: { value: u.uFixMin.value }, uFixtureBinsBase: { value: base } };
        }
        m.defines = { ...m.defines, FIXBINS: z.fix.length }; m.needsUpdate = true;
        setU(m, binU);
        continue;
      }
    }
    setU(m, u);
  }
  base += z.fix.length; }
  for (const z of agZ) { const { lo, n, per, y0 } = z.ag, u = z.ag.u = { tFix: { value: fixRT.texture }, uAG0: { value: new THREE.Vector4(...lo, 1 / AG_H) }, uAG1: { value: new THREE.Vector4(...n, per) }, uAG2: { value: new THREE.Vector4(0, y0, 1 / AW, 1 / fixRT.height) }, uAGk: { value: 1 } }; // uAGk: look.js light.bounce
    for (const m of z.mats) if (m.userData.envU) setU(m, u); }
  for (const z of bnZ) { const { lo, n, per, y0, h } = z.ag, u = z.ag.u = { tFix: { value: fixRT.texture }, uAG0: { value: new THREE.Vector4(...lo, 1 / h) }, uAG1: { value: new THREE.Vector4(...n, per) }, uAG2: { value: new THREE.Vector4(0, y0, 1 / AW, 1 / fixRT.height) }, uAGk: { value: z.bounce === true ? 1 : z.bounce }, uAGb: { value: 1 } }; // uAGk: a number for bounce scales the grid (the zone's own share); uAGb: mat.js reads it as the room's diffuse indirect light
    for (const m of z.mats) if (m.userData.envU) setU(m, u); } }
const surfaceIdentity = new THREE.Matrix4();
function readSurfaceVertex(pos, matrix, out) {
  const array = pos.isInterleavedBufferAttribute ? null : pos.array, me = matrix.elements;
  // Merged meshes already store world coordinates. Keep the same float32 rounding and zero sign.
  if (array && matrix.equals(surfaceIdentity)) return (v, k) => {
    out[k] = array[3 * v] + 0; out[k + 1] = array[3 * v + 1] + 0; out[k + 2] = array[3 * v + 2] + 0;
  };
  return (v, k) => {
    const x = array ? array[3 * v] : pos.getX(v), y = array ? array[3 * v + 1] : pos.getY(v), z = array ? array[3 * v + 2] : pos.getZ(v);
    out[k] = me[0] * x + me[4] * y + me[8] * z + me[12]; out[k + 1] = me[1] * x + me[5] * y + me[9] * z + me[13]; out[k + 2] = me[2] * x + me[6] * y + me[10] * z + me[14];
  };
}
function surfaceIntersects(bounds, [lo, hi], margin) {
  return bounds.max.x > lo[0] - margin && bounds.min.x < hi[0] + margin && bounds.max.y > lo[1] - margin
    && bounds.min.y < hi[1] + margin && bounds.max.z > lo[2] - margin && bounds.min.z < hi[2] + margin;
}
function surfaceNormalLength(x, y, z) {
  if (z === 0 && y === 0) return Math.abs(x);
  if (z === 0 && x === 0) return Math.abs(y);
  if (x === 0 && y === 0) return Math.abs(z);
  return Math.hypot(x, y, z);
}

async function visitSurfaces(visit) {
  // Keep traversal order (the surface samplers are seeded), yielding between meshes.
  const meshes = [];
  scene.traverse(o => { if (o.isMesh) meshes.push(o); });
  for (const o of meshes) { visit(o); await breathe(); }
}
// What the grids' workers need from the main thread: what is solid in each grid (the level's colliders), what each solid cell face is made of
// (a material id, from the drawn triangles), what glows (emissive surfaces), and what lights the room. The bounces then run in workers while the
// GPU compiles; the materials' colours follow once the library is baked (agPalette). -> { send(palette), done: the grids' texels }
async function ambientGrid() {
  const t0 = performance.now(), PAD = Math.ceil(AG_RB / AG_H) + 2, q = 1 / AG_H, mats = [null], mid = new Map(), litM = new Set(Object.values(zones).flatMap(z => z.mats));
  const grids = agZ.map(z => { const { lo, n, per, y0, rows } = z.ag, N = n[0] * n[1] * n[2], occ = new Uint8Array((n[0] + 2 * PAD) * (n[1] + 2 * PAD) * (n[2] + 2 * PAD)), px = n[0] + 2 * PAD, pz = n[2] + 2 * PAD;
    // the level's solids (build.js: walls, floors, ceilings, seats, tables, columns; what you stand on and cannot walk through), each
    // marking every cell it overlaps: thousands of boxes, not the millions of triangles drawn (those took over a second)
    for (const k of colliders) { const r = (a, b, ax) => [Math.max(0, Math.ceil((a - lo[ax]) * q - .5)), Math.min(n[ax] - 1, Math.floor((b - lo[ax]) * q + .5))];
      const [i0, i1] = r(k[0], k[2], 0), [l0, l1] = r(k[1], k[3], 2), [j0, j1] = r(Math.max(k[4], lo[1] - 9), Math.min(k[5], lo[1] + 9 * n[1]), 1); if (i0 > i1 || l0 > l1 || j0 > j1) continue;
      const t = k[6], e = AG_H / 2;
      for (let l = l0; l <= l1; l++) for (let i = i0; i <= i1; i++) { const x = lo[0] + i * AG_H, zz = lo[2] + l * AG_H;
        if (typeof t === 'number' ? Math.hypot(x - (k[0] + k[2]) / 2, zz - (k[1] + k[3]) / 2) > t + e : t && (Math.abs((x - t[0]) * t[2] - (zz - t[1]) * t[3]) > t[4] + e || Math.abs((x - t[0]) * t[3] + (zz - t[1]) * t[2]) > t[5] + e)) continue; // round, turned
        for (let j = j0; j <= j1; j++) occ[i + PAD + px * (l + PAD + pz * (j + PAD))] = 1; } }
    // its light: the lamps (spots: position, colour x intensity, axis, cone, reach) and the fixtures (colour x power, a line's half length); its openings (doorways, portal ends)
    const src = [...emitters.filter(e => e.zone === z).map(e => { const c = new THREE.Color(e.color).multiplyScalar(e.power), a = e.t.clone().sub(e.p).normalize(); return [0, e.p.x, e.p.y, e.p.z, c.r, c.g, c.b, a.x, a.y, a.z, Math.cos(e.angle), e.dist]; }),
      ...(z.fix || []).map(p => { const c = lampBase(z).multiply(new THREE.Color(p.col ?? 0xffffff)).multiplyScalar(p.w), s = p.seg || [0, 0, 0]; return [1, p.x, p.y, p.z, c.r, c.g, c.b, ...s, 0, 0]; })].flat();
    const ops = z.openings.map(o => { if (!o.e) return [0, o.ax, o.at, o.lo, o.hi, 0, 0]; const e = o.e[o.p === z ? 0 : 1]; return [1, e.p.x, e.p.z, e.n.x, e.n.z, e.w, 0]; }).flat();
    // the old light term's sources (the lamps' pools and the fixtures), only to hold the room's mean where it was
    const old = [...emitters.filter(e => e.zone === z).map(e => [e.t.x, e.t.y, e.t.z, 4 * e.power / Math.max(1, e.p.distanceToSquared(e.t))]), ...(z.fix || []).map(p => [p.x, p.y, p.z, p.w])].flat();
    return { lo, n, per, y0: y0 - fixH, rows, N, occ, mid: new Uint16Array(N * 6), best: new Float32Array(N * 6), em: new Map(), src: Float32Array.from(src), old: Float32Array.from(old), ops: Float32Array.from(ops) }; });
  performance.measure('load: ambient grids, solids', { start: t0 });
  // what each solid face is made of: the drawn triangles of every lit or glowing material sampled about every 20 cm (a mesh's first 20000
  // triangles' worth, spread over all of them), each sample marking the face of the cell just behind it that faces its normal; the
  // biggest triangle there wins (a wall over the screw heads on it). Glow adds up by area, as a share of a cell face.
  // the boxes of the zones that opted out to bounce: true sampled too, unwritten, so the one random stream runs as it would with them here
  // (without them the meshes after theirs drew other samples: every legacy grid shifted a little, the arcade by a level)
  const gbox = z => { const lo = z.env[0].map(v => Math.floor((v - 1) / AG_H) * AG_H); return [lo, lo.map((v, i) => v + Math.ceil((z.env[1][i] + 1 - v) / AG_H) * AG_H)]; };
  const t1 = performance.now(), boxes = [...agZ, ...Object.values(zones).filter(z => z.env && z.mats.length && z.bounce)].map(gbox), bb = new THREE.Box3(), A3 = new Float32Array(9);
  let seed = 1; const rnd = () => { seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5; return (seed >>> 0) / 4294967296; };
  const skip = new Set([...ponds, ...seeThrough, ...loose.map(l => l.mesh), ...rings, sky, dome]);
  scene.updateMatrixWorld(true);
  await visitSurfaces(o => { if (o.isInstancedMesh || o.geometry?.isInstancedBufferGeometry || skip.has(o)) return; const g = o.geometry, pos = g.attributes.position, idx = g.index?.array, cnt = (idx ? idx.length : pos.count) / 3;
    if (!g.boundingBox) g.computeBoundingBox(); bb.copy(g.boundingBox).applyMatrix4(o.matrixWorld);
    const mine = [];
    for (let gi = 0; gi < grids.length; gi++) if (surfaceIntersects(bb, boxes[gi], .5)) mine.push(gi);
    if (!mine.length) {
      let hit = false;
      for (let gi = grids.length; gi < boxes.length && !hit; gi++) hit = surfaceIntersects(bb, boxes[gi], .5);
      if (!hit) return;
    }
    const W3 = readSurfaceVertex(pos, o.matrixWorld, A3);
    const groups = g.groups.length && Array.isArray(o.material) ? g.groups : [{ start: 0, count: cnt * 3, materialIndex: 0 }];
    for (const gr of groups) { const m = [o.material].flat()[gr.materialIndex]; if (!m) continue;
      const glow = m.emissive && m.emissiveIntensity > 0 && (m.emissive.r + m.emissive.g + m.emissive.b) > 0 ? m.emissive.clone().multiplyScalar(m.emissiveIntensity) : null;
      const lit = litM.has(m); if (!lit && !glow) continue;
      let id = mid.get(m); if (id == null) { id = mats.length; mats.push(m); mid.set(m, id); }
      for (let t = gr.start / 3, t1 = Math.min(cnt, (gr.start + gr.count) / 3); t < t1; t++) {
        W3(idx ? idx[3 * t] : 3 * t, 0); W3(idx ? idx[3 * t + 1] : 3 * t + 1, 3); W3(idx ? idx[3 * t + 2] : 3 * t + 2, 6);
        const ux = A3[3] - A3[0], uy = A3[4] - A3[1], uz = A3[5] - A3[2], vx = A3[6] - A3[0], vy = A3[7] - A3[1], vz = A3[8] - A3[2];
        let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const n2 = surfaceNormalLength(nx, ny, nz), A = n2 / 2;
        if (A < 1e-7 || A < .04 && rnd() * .04 > A) continue;
        const ns = Math.min(400, Math.ceil(A / .04));
        // Keep the generator in the same state for a mesh that only touched the unused boxes.
        if (!mine.length) { if (ns > 1) for (let s = 0; s < 2 * ns; s++) rnd(); continue; }
        nx /= n2; ny /= n2; nz /= n2; // a small one stands for its share of 0.04 m² by chance
        const ax = Math.abs(nx) > Math.abs(ny) ? Math.abs(nx) > Math.abs(nz) ? 0 : 2 : Math.abs(ny) > Math.abs(nz) ? 1 : 2, slot = 2 * ax + ((ax === 0 ? nx : ax === 1 ? ny : nz) < 0 ? 1 : 0);
        const w = Math.max(A, .04) / ns;
        for (let s = 0; s < ns; s++) { let u = ns === 1 ? 1 / 3 : rnd(), e = ns === 1 ? 1 / 3 : rnd(); if (u + e > 1) { u = 1 - u; e = 1 - e; }
          const x = A3[0] + u * ux + e * vx - .05 * nx, y = A3[1] + u * uy + e * vy - .05 * ny, zz = A3[2] + u * uz + e * vz - .05 * nz;
          for (const gi of mine) { const G = grids[gi], i = Math.round((x - G.lo[0]) * q), j = Math.round((y - G.lo[1]) * q), l = Math.round((zz - G.lo[2]) * q);
            if (i < 0 || j < 0 || l < 0 || i >= G.n[0] || j >= G.n[1] || l >= G.n[2]) continue; const c = (i + G.n[0] * (l + G.n[2] * j)) * 6 + slot;
            if (lit && A > G.best[c]) { G.best[c] = A; G.mid[c] = id; }
            if (glow) { const f = w * q * q, a = G.em.get(c) || G.em.set(c, [0, 0, 0]).get(c); a[0] += glow.r * f; a[1] += glow.g * f; a[2] += glow.b * f; } } } } } });
  performance.measure('load: ambient grids, surfaces', { start: t1 });
  const jobs = grids.map(g => ({ lo: g.lo, n: g.n, per: g.per, y0: g.y0, rows: g.rows, occ: g.occ, mid: g.mid, src: g.src, old: g.old, ops: g.ops,
    em: Float32Array.from([...g.em].flatMap(([c, v]) => [c, ...v])) }));
  // the grids shared out among a few workers, biggest first, each to the least loaded
  const W = Math.max(1, Math.min(4, (navigator.hardwareConcurrency || 2) - 1, jobs.length)), part = Array.from({ length: W }, () => ({ cells: 0, grids: [] }));
  for (const j of [...jobs].sort((a, b) => b.n[0] * b.n[1] * b.n[2] - a.n[0] * a.n[1] * a.n[2])) { const p = part.reduce((a, b) => a.cells <= b.cells ? a : b); p.grids.push(j); p.cells += j.n[0] * j.n[1] * j.n[2]; }
  const cfg = { AW, H: AG_H, R: AG_R, RB: AG_RB, PAD }, url = URL.createObjectURL(new Blob([`let f; onmessage = e => { if (!f) f = (${agWork})(e.data); else { const r = f(e.data); postMessage(r, r.grids.map(g => g.out.buffer)); } }`], { type: 'text/javascript' }));
  // (no worker, or one that fails: the same work here, once the colours are known)
  let pal; const later = [], ws = [], go = (job, ok) => { try { ok(agWork(job)(pal)); } catch (e) { console.error('ambient grid bake failed', e); ok({ grids: [], ms: [] }); } }, run = (job, ok) => pal ? go(job, ok) : later.push(() => go(job, ok));
  const done = part.map(p => new Promise(ok => { const job = { ...cfg, grids: p.grids }; let w; try { w = new Worker(url); } catch { return run(job, ok); }
    ws.push(w); w.onmessage = e => { ok(e.data); w.terminate(); }; w.onerror = e => { console.warn('ambient grid worker failed, baking here', e.message); w.terminate(); run(job, ok); }; w.postMessage(job); }));
  return { mats, workers: W, send(p) { pal = p; for (const w of ws) w.postMessage(p); for (const f of later.splice(0)) f(); }, done: Promise.all(done).then(r => (URL.revokeObjectURL(url), r)) };
}
// Each material's mean colour (linear albedo): a library material's set's baked albedo at its smallest mip (its mean) times the
// material's colour; a plain one its colour. One draw a set into a row of float texels, read back once.
function agPalette(mats) {
  const tex = [...new Set(mats.map(m => m?.userData.libU?.tLA.value).filter(Boolean))], at = new Map(tex.map((t, i) => [t, i])), n = Math.max(1, tex.length);
  const px = new Float32Array(n * 4);
  if (streamLibrary()) tex.forEach((t, i) => px.set(libraryMean(t), i * 4));
  else {
    const rt = new THREE.WebGLRenderTarget(n, 1, { type: THREE.FloatType, depthBuffer: false }), q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: { t: { value: null } }, depthTest: false, depthWrite: false,
      vertexShader: 'void main() { gl_Position = vec4(position.xy, 0., 1.); }', fragmentShader: 'uniform sampler2D t; void main() { gl_FragColor = vec4(textureLod(t, vec2(.5), 16.).rgb, 1.); }' })), sc = new THREE.Scene(), cam = new THREE.Camera();
    sc.add(q); q.frustumCulled = false; rt.scissorTest = true;
    tex.forEach((t, i) => { q.material.uniforms.t.value = t; rt.viewport.set(i, 0, 1, 1); rt.scissor.set(i, 0, 1, 1); renderer.setRenderTarget(rt); renderer.render(sc, cam); });
    if (tex.length) renderer.readRenderTargetPixels(rt, 0, 0, n, 1, px); renderer.setRenderTarget(null);
    rt.dispose(); q.material.dispose(); q.geometry.dispose();
  }
  const out = new Float32Array(mats.length * 3).fill(.45);
  mats.forEach((m, i) => { if (!m) return; const t = at.get(m.userData.libU?.tLA.value), c = m.color || new THREE.Color(1, 1, 1);
    for (let k = 0; k < 3; k++) out[i * 3 + k] = Math.min(.9, (t == null ? 1 : px[t * 4 + k]) * [c.r, c.g, c.b][k] * (m.metalness > .5 && t == null ? .3 : 1)); });
  return out;
}
// The grids' bounced light (a pure function: it runs in a worker). Called with the job it marks every solid cell face that looks into an open
// cell as a patch, follows 24 rays from each over its half of the sphere to what they first meet within RB (a link: that patch, or the room at
// large), and sums the direct light every patch takes from the room's lamps and fixtures, shadowed through the solids. The function it returns,
// called with the materials' colours, solves the bounces (each patch's light is its colour times what reaches it, plus its glow; Jacobi, 8 rounds),
// then every open cell near a solid gathers, over 48 rays, what the patches send each of its six directions, and how far it sees that way
// within R; packed into the atlas's rows as half floats.
function agWork({ grids, AW, H, R, RB, PAD }) {
  const t0 = Date.now(), NR = 48, NB = 24, f32 = new Float32Array(1), u32 = new Uint32Array(f32.buffer), S = Math.round(RB / (H / 2)), SR = Math.round(R / (H / 2));
  const half = v => { if (!(v >= 6.1e-5)) return 0; f32[0] = Math.min(v, 6e4); const b = u32[0]; return (((b & 0x7f800000) - 0x38000000) >> 13 & 0x7c00) | (b >> 13 & 0x3ff); }; // positive, normal: all a cell holds
  const sph = Array.from({ length: NR }, (_, i) => { const y = 1 - 2 * (i + .5) / NR, r = Math.sqrt(1 - y * y), a = i * 2.39996; return [r * Math.cos(a), y, r * Math.sin(a)]; });
  const WF = new Float32Array(NR * 6); for (let k = 0; k < 6; k++) { const ax = k >> 1, sg = k & 1 ? -1 : 1; let s = 0; for (const d of sph) s += Math.max(0, sg * d[ax]); sph.forEach((d, r) => WF[r * 6 + k] = Math.max(0, sg * d[ax]) / s); }
  const hemi = Array.from({ length: 6 }, (_, k) => Array.from({ length: NB }, (_, i) => { const u = (i + .5) / NB, r = Math.sqrt(u), a = i * 2.39996 + k, c = Math.sqrt(1 - u), l = [r * Math.cos(a), r * Math.sin(a)], d = [0, 0, 0], ax = k >> 1;
    d[ax] = k & 1 ? -c : c; d[(ax + 1) % 3] = l[0]; d[(ax + 2) % 3] = l[1]; return d; })); // cosine-distributed about each face's normal
  const cellsOf = d => { const o = []; for (let s = 1; s <= S; s++) { const t = s * H / 2, c = d.map(v => Math.round(v * t / H)); if (!o.length || c.some((v, k) => v !== o[o.length - 1][k])) o.push([...c, t]); } return o; };
  const sphSteps = sph.map(cellsOf), hemiSteps = hemi.map(h => h.map(cellsOf));
  const work = grids.map(G => { const { lo, n, occ, mid, src, ops } = G, [nx, ny, nz] = n, N = nx * ny * nz, px = nx + 2 * PAD, pz = nz + 2 * PAD;
    const P = (i, j, l) => i + PAD + px * (l + PAD + pz * (j + PAD)), at = (i, j, l) => i + nx * (l + nz * j), D = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
    const flat = steps => ({ D0: Int32Array.from([0, ...steps.map((o, r, a) => a.slice(0, r + 1).reduce((s, o) => s + o.length, 0))]), DD: Int32Array.from(steps.flatMap(o => o.map(([a, b, e]) => a + px * (e + pz * b)))),
      DC: Int8Array.from(steps.flatMap(o => o.flatMap(([a, b, e]) => [a, b, e]))), TV: Float32Array.from(steps.flatMap(o => o.map(s => s[3]))) });
    const sS = flat(sphSteps), hS = hemiSteps.map(flat);
    const solid = new Uint8Array(N); for (let j = 0; j < ny; j++) for (let l = 0; l < nz; l++) for (let i = 0; i < nx; i++) solid[at(i, j, l)] = occ[P(i, j, l)];
    // patches: a solid cell's face onto an open cell inside the grid
    const pid = new Int32Array(N * 6).fill(-1), pc = []; for (let j = 0; j < ny; j++) for (let l = 0; l < nz; l++) for (let i = 0; i < nx; i++) { const c = at(i, j, l); if (!solid[c]) continue;
      for (let k = 0; k < 6; k++) { const I = i + D[k][0], J = j + D[k][1], L = l + D[k][2]; if (I < 0 || J < 0 || L < 0 || I >= nx || J >= ny || L >= nz || solid[at(I, J, L)]) continue; pid[c * 6 + k] = pc.length; pc.push(c * 6 + k); } }
    const NP = pc.length;
    // the patch a ray from cell (i, j, l) meets at step s of its list (its cell's face toward the cell before it, a diagonal step: the face its ray crosses most squarely), or -1
    const meet = (T, s0, s, i, j, l, d) => { const b = 3 * s, I = i + T.DC[b], J = j + T.DC[b + 1], L = l + T.DC[b + 2]; if (I < 0 || J < 0 || L < 0 || I >= nx || J >= ny || L >= nz) return -1;
      const pI = s > s0 ? i + T.DC[b - 3] : i, pJ = s > s0 ? j + T.DC[b - 2] : j, pL = s > s0 ? l + T.DC[b - 1] : l, c = at(I, J, L) * 6, dd = [pI - I, pJ - J, pL - L];
      let best = -1, bw = -1; for (let ax = 0; ax < 3; ax++) if (dd[ax]) { const p = pid[c + 2 * ax + (dd[ax] > 0 ? 0 : 1)], w = Math.abs(d[ax]); if (p >= 0 && w > bw) { best = p; bw = w; } }
      if (best < 0) for (let k = 0; k < 6; k++) if (pid[c + k] >= 0) return pid[c + k]; return best; };
    const link = new Int32Array(NP * NB), Ed = new Float32Array(NP * 3), ids = new Uint16Array(NP);
    for (let p = 0; p < NP; p++) { const c = pc[p] / 6 | 0, k = pc[p] % 6, i = c % nx + D[k][0], l = (c / nx | 0) % nz + D[k][2], j = (c / (nx * nz) | 0) + D[k][1], s0 = P(i, j, l), T = hS[k];
      for (let r = 0; r < NB; r++) { let h = -1; for (let s = T.D0[r]; s < T.D0[r + 1]; s++) if (occ[s0 + T.DD[s]]) { h = meet(T, T.D0[r], s, i, j, l, hemi[k][r]); break; } link[p * NB + r] = h; }
      ids[p] = mid[pc[p]] || mid[at(i, j, l) * 6 + k] || mid[c * 6] || mid[c * 6 + 1] || mid[c * 6 + 2] || mid[c * 6 + 3] || mid[c * 6 + 4] || mid[c * 6 + 5];
      // direct light at the face's middle from every source, shadowed by the solids between (marched from the open cell, to 0.75 m short of the source)
      const fx = lo[0] + (i - D[k][0] / 2) * H, fy = lo[1] + (j - D[k][1] / 2) * H, fz = lo[2] + (l - D[k][2] / 2) * H, ox = lo[0] + i * H, oy = lo[1] + j * H, oz = lo[2] + l * H, nk = D[k];
      for (let s = 0; s < src.length; s += 12) { const line = src[s] === 1 && (src[s + 7] || src[s + 8] || src[s + 9]), K = line ? 3 : 1;
        for (let u = 0; u < K; u++) { const f = K === 1 ? 0 : (u - 1) * 2 / 3, sx = src[s + 1] + f * src[s + 7], sy = src[s + 2] + f * src[s + 8], sz = src[s + 3] + f * src[s + 9];
          const dx = sx - fx, dy = sy - fy, dz = sz - fz, d2 = dx * dx + dy * dy + dz * dz, dl = Math.sqrt(d2), cs = (dx * nk[0] + dy * nk[1] + dz * nk[2]) / dl; if (cs <= 0) continue;
          let e; if (src[s] === 0) { if (dl > src[s + 11]) continue; const ca = -(dx * src[s + 7] + dy * src[s + 8] + dz * src[s + 9]) / dl, c0 = src[s + 10]; if (ca <= c0) continue;
            const x = (ca - c0) / (1 - c0), rg = 1 - (dl / src[s + 11]) ** 4; e = x * x * (3 - 2 * x) * rg * rg / Math.max(d2, .25); }
          else { e = 1 / K / (d2 + .2); if (e * K * (src[s + 4] + src[s + 5] + src[s + 6]) < .006) continue; } // as faint as the shader skips
          e *= cs; if (e * (src[s + 4] + src[s + 5] + src[s + 6]) < 1e-3) continue;
          const ex = sx - ox, ey = sy - oy, ez = sz - oz, el = Math.hypot(ex, ey, ez), M = Math.floor((el - .75) / H); let vis = 1;
          for (let m = 1; m <= M; m++) { const t = m * H / el, I = Math.round(i + ex * t / H), J = Math.round(j + ey * t / H), L = Math.round(l + ez * t / H);
            if (I >= 0 && J >= 0 && L >= 0 && I < nx && J < ny && L < nz && solid[at(I, J, L)]) { vis = 0; break; } }
          if (vis) { Ed[p * 3] += e * src[s + 4]; Ed[p * 3 + 1] += e * src[s + 5]; Ed[p * 3 + 2] += e * src[s + 6]; } } } }
    return { G, N, nx, ny, nz, P, at, D, solid, pid, pc, NP, link, Ed, ids, sS, meet };
  });
  const t1 = Date.now();
  return pal => { const out = [];
    for (const { G, N, nx, ny, nz, P, at, D, solid, pid, NP, link, Ed, ids, sS, meet } of work) { const { lo, n, per, y0, rows, occ, em, old, ops } = G;
      const rho = new Float32Array(NP * 3), Be = new Float32Array(NP * 3); for (let p = 0; p < NP; p++) for (let k = 0; k < 3; k++) rho[p * 3 + k] = pal[ids[p] * 3 + k] ?? .45;
      for (let e = 0; e < em.length; e += 4) { const c = em[e], p = pid[c]; if (p >= 0) for (let k = 0; k < 3; k++) Be[p * 3 + k] += Math.PI * em[e + 1 + k]; }
      let B = new Float32Array(NP * 3), B2 = new Float32Array(NP * 3); const far = [0, 0, 0];
      for (let p = 0; p < NP * 3; p++) B[p] = rho[p] * Ed[p] + Be[p];
      for (let it = 0; it < 8; it++) { far.fill(0); for (let p = 0; p < NP; p++) for (let k = 0; k < 3; k++) far[k] += B[p * 3 + k] / Math.max(1, NP); // a ray that meets nothing near sees the room at large
        for (let p = 0; p < NP; p++) { let r = 0, g = 0, b = 0; for (let q = p * NB; q < p * NB + NB; q++) { const h = link[q]; if (h >= 0) { r += B[h * 3]; g += B[h * 3 + 1]; b += B[h * 3 + 2]; } else { r += far[0]; g += far[1]; b += far[2]; } }
          B2[p * 3] = rho[p * 3] * (Ed[p * 3] + r / NB) + Be[p * 3]; B2[p * 3 + 1] = rho[p * 3 + 1] * (Ed[p * 3 + 1] + g / NB) + Be[p * 3 + 1]; B2[p * 3 + 2] = rho[p * 3 + 2] * (Ed[p * 3 + 2] + b / NB) + Be[p * 3 + 2]; }
        [B, B2] = [B2, B]; }
      // near: a solid within 2 cells along every axis (a box dilation, one axis at a time): only such cells are ever read (a surface's sample
      // point is 0.6 cells off it, between cells at most 2 from it); the rest stay open and plain all round
      let near = solid;
      for (const [st, len] of [[1, nx], [nx, nz], [nx * nz, ny]]) { const o = new Uint8Array(N);
        for (let c = 0; c < N; c++) if (near[c]) { const p = Math.floor(c / st) % len; for (let d = -Math.min(2, p); d <= Math.min(2, len - 1 - p); d++) o[c + d * st] = 1; } near = o; }
      const E = new Float32Array(N * 18), op = new Float32Array(N * 6).fill(1), T = sS;
      for (let j = 0; j < ny; j++) for (let l = 0; l < nz; l++) for (let i = 0; i < nx; i++) { const c = at(i, j, l); if (solid[c] || !near[c]) continue; const c0 = P(i, j, l);
        for (let r = 0; r < NR; r++) { let vis = 1, br = far[0], bg = far[1], bb = far[2];
          for (let s = T.D0[r]; s < T.D0[r + 1]; s++) if (occ[c0 + T.DD[s]]) { const t = T.TV[s]; if (t <= R) vis = (t - H / 2) / R; const h = meet(T, T.D0[r], s, i, j, l, sph[r]); if (h >= 0) { br = B[h * 3]; bg = B[h * 3 + 1]; bb = B[h * 3 + 2]; } break; }
          for (let k = 0; k < 6; k++) { const w = WF[r * 6 + k]; if (!w) continue; op[c * 6 + k] -= w * (1 - vis); E[c * 18 + k * 3] += w * br; E[c * 18 + k * 3 + 1] += w * bg; E[c * 18 + k * 3 + 2] += w * bb; } } }
      // smoothed over the open cells around (3 x 3 x 3, a box a pass per axis, solid and far cells left out): 48 rays each saw the floor's tiles
      // as blotches on the ceiling; a wall's cell is left out, and the far side lies two cells off, so nothing crosses it. Openness stays crisp
      { let m = new Float32Array(N); for (let c = 0; c < N; c++) m[c] = near[c] && !solid[c] ? 1 : 0; const m0 = m.slice(); // only open cells carry light from pass to pass
        for (const [st, len] of [[1, nx], [nx, nz], [nx * nz, ny]]) { const e2 = new Float32Array(N * 18), m2 = new Float32Array(N);
          for (let c = 0; c < N; c++) { if (!m0[c]) continue; const p = Math.floor(c / st) % len;
            for (let d = p > 0 ? -1 : 0; d <= (p < len - 1 ? 1 : 0); d++) { const o = c + d * st; if (!m[o]) continue; m2[c] += m[o]; for (let q = 0; q < 18; q++) e2[c * 18 + q] += E[o * 18 + q]; } }
          E.set(e2); m = m2; }
        for (let c = 0; c < N; c++) if (near[c] && !solid[c] && m[c] > 0) for (let q = 0; q < 18; q++) E[c * 18 + q] /= m[c]; }
      // the light as a share of the room's mean (each channel: the capture carries the room's own colour), its brightness softened (x^0.5, held to
      // 0.4..1.6) and scaled so the room's mean is what the old nearness-to-lamps term gave; faded to plain within 4 m of an opening, where the
      // neighbour's light comes in and the two rooms' captures already meet
      const lum = (r, g, b) => .2126 * r + .7152 * g + .0722 * b, pos = c => [lo[0] + (c % nx) * H, lo[1] + Math.floor(c / (nx * nz)) * H, lo[2] + (Math.floor(c / nx) % nz) * H];
      const mean = [0, 0, 0]; let cnt = 0, oldSum = 0;
      for (let c = 0; c < N; c++) if (near[c] && !solid[c]) { for (let k = 0; k < 6; k++) for (let ch = 0; ch < 3; ch++) mean[ch] += E[c * 18 + k * 3 + ch] / 6; cnt++; }
      for (let ch = 0; ch < 3; ch++) mean[ch] /= Math.max(1, cnt);
      const lit = lum(...mean) > 1e-6, fade = new Float32Array(N);
      if (lit) { const oldT = new Float32Array(N); let oS = 0;
        for (let c = 0; c < N; c++) if (near[c] && !solid[c]) { const [x, y, z] = pos(c); let e = 0; for (let s = 0; s < old.length; s += 4) { const a = x - old[s], b = y - old[s + 1], d = z - old[s + 2]; e += old[s + 3] / (a * a + b * b + d * d + 4); } oldT[c] = e; oS += e; }
        const oM = oS / Math.max(1, cnt), m0 = Math.max(mean[0], 1e-6), m1 = Math.max(mean[1], 1e-6), m2 = Math.max(mean[2], 1e-6); let nS = 0;
        for (let c = 0; c < N; c++) if (near[c] && !solid[c]) { oldSum += old.length ? Math.min(1.3, Math.max(.55, (oldT[c] / oM) ** .4)) : 1;
          for (let k = 0; k < 6; k++) { const q = c * 18 + k * 3, r = E[q] / m0, g = E[q + 1] / m1, b = E[q + 2] / m2, L = lum(r, g, b), Lc = Math.min(1.6, Math.max(.4, Math.sqrt(L))), s = L > 1e-6 ? Lc / L : 0, h = s ? .5 : 0; // h: half the colour (a full share painted the soft play's grey ceiling in its tiles' colours)
            E[q] = Lc + h * (r * s - Lc); E[q + 1] = Lc + h * (g * s - Lc); E[q + 2] = Lc + h * (b * s - Lc); nS += Lc / 6; } }
        const scale = .9 * oldSum / Math.max(1e-6, nS); // .9: matched by cells the room averaged a few percent brighter on screen than before (the 46 standard views)
        for (let c = 0; c < N; c++) if (near[c] && !solid[c]) { const [x, , z] = pos(c); let d = 1e9;
          for (let o = 0; o < ops.length; o += 7) {
            if (ops[o]) { const sd = (x - ops[o + 1]) * ops[o + 3] + (z - ops[o + 2]) * ops[o + 4], ac = -(x - ops[o + 1]) * ops[o + 4] + (z - ops[o + 2]) * ops[o + 3]; d = Math.min(d, Math.hypot(sd, Math.max(0, Math.abs(ac) - ops[o + 5] / 2))); } // a portal's end
            else { const u = ops[o + 1] ? z : x, v = ops[o + 1] ? x : z; d = Math.min(d, Math.hypot(u - ops[o + 2], Math.max(ops[o + 3] - v, v - ops[o + 4], 0))); } } // a doorway on the line u = at, v from lo to hi
          fade[c] = Math.min(1, Math.max(0, (d - 1) / 3)); for (let q = c * 18; q < c * 18 + 18; q++) E[q] = 1 + (E[q] * scale - 1) * fade[c]; } }
      // the light each open cell stores; a solid cell lends a lookup whose every tap is solid (a surface beside a second one: a wall under the
      // ceiling, in a corner; the solid cells reach up to half a cell past a face) the light of the open cell its face looks into, else the
      // mean of its lent or open neighbours but the one behind it (two rounds), at weight LW: an open tap still outweighs it 32 to 1. Was plain 1
      // there, a bright frame round every wall whose corners baked darker
      const V = new Float32Array(N * 18), F = new Uint8Array(N * 6), LW = 1 / 32;
      for (let c = 0; c < N; c++) if (!solid[c]) for (let k = 0; k < 6; k++) { const w = op[c * 6 + k]; for (let ch = 0; ch < 3; ch++) V[c * 18 + k * 3 + ch] = w * (near[c] && lit ? E[c * 18 + k * 3 + ch] : 1); F[c * 6 + k] = 1; }
      const nb = (c, d) => { const i = c % nx + D[d][0], l = (c / nx | 0) % nz + D[d][2], j = (c / (nx * nz) | 0) + D[d][1]; return i < 0 || j < 0 || l < 0 || i >= nx || j >= ny || l >= nz ? -1 : at(i, j, l); };
      for (let c = 0; c < N; c++) if (solid[c]) for (let k = 0; k < 6; k++) { const o = nb(c, k); if (o >= 0 && !solid[o]) { V.copyWithin(c * 18 + k * 3, o * 18 + k * 3, o * 18 + k * 3 + 3); F[c * 6 + k] = 2; } }
      for (let round = 0; round < 2; round++) { const F0 = F.slice();
        for (let c = 0; c < N; c++) if (solid[c]) for (let k = 0; k < 6; k++) { if (F0[c * 6 + k]) continue; let m = 0;
          for (let d = 0; d < 6; d++) { const o = d === (k ^ 1) ? -1 : nb(c, d); if (o < 0 || !F0[o * 6 + k]) continue; m++; for (let ch = 0; ch < 3; ch++) V[c * 18 + k * 3 + ch] += V[o * 18 + k * 3 + ch]; }
          if (m) { for (let ch = 0; ch < 3; ch++) V[c * 18 + k * 3 + ch] /= m; F[c * 6 + k] = 3; } } }
      const o16 = new Uint16Array(AW * rows * 4), one = half(1), lw = half(LW);
      for (let j = 0; j < ny; j++) for (let k = 0; k < 6; k++) { const t = 6 * j + k, tx = (t % per) * nx, ty = Math.floor(t / per) * nz; // layer j: tiles 6j .. 6j + 5 are +x -x +y -y +z -z
        for (let l = 0; l < nz; l++) for (let i = 0; i < nx; i++) { const c = at(i, j, l), q = ((ty + l) * AW + tx + i) * 4, f = F[c * 6 + k]; if (!f) continue; // deep in a solid: 0 everywhere, weight 0
          const w = f === 1 ? 1 : LW; for (let ch = 0; ch < 3; ch++) o16[q + ch] = half(w * V[c * 18 + k * 3 + ch]); o16[q + 3] = f === 1 ? one : lw; } }
      out.push({ y0, rows, out: o16, patches: NP }); }
    return { grids: out, ms: [t1 - t0, Date.now() - t1] }; };
}
// ---------- indirect light from what is lit (bounce: true, art/lighting.md): ported from feat/light-final ----------
async function bounceGrid() {
  const t0 = performance.now(), mats = [null], mid = new Map(), litM = new Set(Object.values(zones).flatMap(z => z.mats));
  const G0 = []; // each grid's test of a place's id: one this room can see (the level folds places into the same space; seen.js and the portals say which are seen from here), or none
  const grids = bnZ.map(z => { const { lo, n, per, y0, rows, h: AG_H } = z.ag, q = 1 / AG_H, PAD = Math.ceil(AG_RB / AG_H) + 2, N = n[0] * n[1] * n[2], occ = new Uint8Array((n[0] + 2 * PAD) * (n[1] + 2 * PAD) * (n[2] + 2 * PAD)), px = n[0] + 2 * PAD, pz = n[2] + 2 * PAD;
    // the level's solids (build.js: walls, floors, ceilings, seats, tables, columns; what you stand on and cannot walk through), each
    // marking every cell it overlaps: thousands of boxes, not the millions of triangles drawn (those took over a second)
    // (the margin round the grid too: what a ray leaving the room meets outside it, before it counts as open sky)
    const vis = view(z), mineZ = id => !vis || !id || vis.has(id); G0.push(mineZ);
    for (const k of colliders) { if (!mineZ(zoneAt((k[0] + k[2]) / 2, (k[1] + k[3]) / 2)?.id)) continue; const r = (a, b, ax) => { let c0 = Math.ceil((a - lo[ax]) * q - 1e-4), c1 = Math.ceil((b - lo[ax]) * q - 1e-4) - 1; if (c0 > c1) c0 = c1 = Math.round(((a + b) / 2 - lo[ax]) * q); return [Math.max(1 - PAD, c0), Math.min(n[ax] + PAD - 2, c1)]; }; // the cells whose centre lies in [a, b), or the nearest one to a thinner solid (half a cell more each side narrowed every window by a cell)
      const [i0, i1] = r(k[0], k[2], 0), [l0, l1] = r(k[1], k[3], 2), [j0, j1] = r(k[4], k[5], 1); if (i0 > i1 || l0 > l1 || j0 > j1) continue;
      const t = k[6], e = AG_H / 2;
      for (let l = l0; l <= l1; l++) for (let i = i0; i <= i1; i++) { const x = lo[0] + i * AG_H, zz = lo[2] + l * AG_H;
        if (typeof t === 'number' ? Math.hypot(x - (k[0] + k[2]) / 2, zz - (k[1] + k[3]) / 2) > t + e : t && (Math.abs((x - t[0]) * t[2] - (zz - t[1]) * t[3]) > t[4] + e || Math.abs((x - t[0]) * t[3] + (zz - t[1]) * t[2]) > t[5] + e)) continue; // round, turned
        for (let j = j0; j <= j1; j++) occ[i + PAD + px * (l + PAD + pz * (j + PAD))] = 1; } }
    // its light: the lamps (spots: position, colour x intensity, axis, cone, reach) and the fixtures (colour x power, a line's half length); its openings (doorways, portal ends)
    const src = [...emitters.filter(e => e.zone === z).map(e => { const c = new THREE.Color(e.color).multiplyScalar(e.power), a = e.t.clone().sub(e.p).normalize(); return [0, e.p.x, e.p.y, e.p.z, c.r, c.g, c.b, a.x, a.y, a.z, Math.cos(e.angle), e.dist, 0, 0, 0, 0]; }),
      ...(z.fix || []).map(p => { const c = lampBase(z).multiply(new THREE.Color(p.col ?? 0xffffff)).multiplyScalar(p.w), s = p.seg || [0, 0, 0], d = p.D || { x: 0, y: 0, z: 0, w: 0 }; return [1, p.x, p.y, p.z, c.r, c.g, c.b, ...s, 0, 0, d.x, d.y, d.z, d.w]; })].flat(); // a fixture's emission profile as the shader's uFixD
    const hx = lo[0] + n[0] * AG_H, hz = lo[2] + n[2] * AG_H, wet = Float32Array.from(pools.filter(p => p[0] < hx && p[2] > lo[0] && p[1] < hz && p[3] > lo[2]).flatMap(p => p.slice(0, 4))); // the pools in it: what crosses their surface is dimmed (bnWork WT)
    return { wet, area: new Float32Array(occ.length), lo, n, per, y0: y0 - fixH, rows, h: AG_H, q, pad: PAD, N, occ, seen: new Uint8Array(occ.length), id: z.id, sky: z.sky || 'day', env: z.agBox.flat(), mid: new Uint16Array(N * 6), best: new Float32Array(N * 6), em: new Map(), src: Float32Array.from(src) }; });
  performance.measure('load: ambient grids, solids', { start: t0 });
  // what each solid face is made of: the drawn triangles of every lit or glowing material sampled about every 20 cm (a mesh's first 20000
  // triangles' worth, spread over all of them), each sample marking the face of the cell just behind it that faces its normal; the
  // biggest triangle there wins (a wall over the screw heads on it). Glow adds up by area, as a share of a cell face.
  const t1 = performance.now(), boxes = grids.map(g => [g.lo.map(v => v - g.pad * g.h), g.lo.map((v, i) => v + (g.n[i] - 1 + g.pad) * g.h)]), bb = new THREE.Box3(), A3 = new Float32Array(9), cell = [0, 0, 0];
  // a lamp's own glass within 0.6 m of its lamp or fixture: that light is the lamp's already (counted twice, the lab's closed cell took 1.75 x the bounce it should)
  const nearSrc = (s, x, y, z) => { for (let k = 0; k < s.length; k += 16) if ((s[k + 1] - x) ** 2 + (s[k + 2] - y) ** 2 + (s[k + 3] - z) ** 2 < .36) return true; return false; };
  let seed = 1; const rnd =() => { seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5; return (seed >>> 0) / 4294967296; };
  const skip = new Set([...ponds, ...seeThrough, ...loose.map(l => l.mesh), ...rings, sky, dome]);
  scene.updateMatrixWorld(true);
  await visitSurfaces(o => { if (o.isInstancedMesh || o.geometry?.isInstancedBufferGeometry || skip.has(o)) return; const g = o.geometry, pos = g.attributes.position, idx = g.index?.array, cnt = (idx ? idx.length : pos.count) / 3;
    if (!g.boundingBox) g.computeBoundingBox(); bb.copy(g.boundingBox).applyMatrix4(o.matrixWorld);
    const zid = o.userData.zone, mine = [];
    for (let gi = 0; gi < boxes.length; gi++) if (surfaceIntersects(bb, boxes[gi], 0) && G0[gi](zid)) mine.push(gi);
    if (!mine.length) return;
    // the materials and glow are sampled only where the mesh reaches a grid itself; in a margin only what blocks light counts (the lattice below)
    const inn = mine.filter(gi => { const g = grids[gi]; return bb.max.x > g.lo[0] - .5 && bb.min.x < g.lo[0] + g.n[0] * g.h && bb.max.y > g.lo[1] - .5 && bb.min.y < g.lo[1] + g.n[1] * g.h && bb.max.z > g.lo[2] - .5 && bb.min.z < g.lo[2] + g.n[2] * g.h; });
    const areaPerSample = inn.some(gi => grids[gi].h < 1) ? .04 : .16;
    const W3 = readSurfaceVertex(pos, o.matrixWorld, A3);
    const groups = g.groups.length && Array.isArray(o.material) ? g.groups : [{ start: 0, count: cnt * 3, materialIndex: 0 }];
    for (const gr of groups) { const m = [o.material].flat()[gr.materialIndex]; if (!m) continue;
      const glow = m.emissive && m.emissiveIntensity > 0 && (m.emissive.r + m.emissive.g + m.emissive.b) > 0 ? m.emissive.clone().multiplyScalar(m.emissiveIntensity) : null;
      const lit = litM.has(m), opaque = !m.transparent, solid = opaque && lit && !glow;
      if (!lit && !glow) continue;
      let id = mid.get(m); if (id == null) { id = mats.length; mats.push(m); mid.set(m, id); }
      for (let t = gr.start / 3, t1 = Math.min(cnt, (gr.start + gr.count) / 3); t < t1; t++) {
        W3(idx ? idx[3 * t] : 3 * t, 0); W3(idx ? idx[3 * t + 1] : 3 * t + 1, 3); W3(idx ? idx[3 * t + 2] : 3 * t + 2, 6);
        const ux = A3[3] - A3[0], uy = A3[4] - A3[1], uz = A3[5] - A3[2], vx = A3[6] - A3[0], vy = A3[7] - A3[1], vz = A3[8] - A3[2];
        let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const n2 = surfaceNormalLength(nx, ny, nz), A = n2 / 2;
        if (A < .04 && A >= 1e-7 && solid) for (const gi of inn) { const G = grids[gi], i = Math.round(((A3[0] + A3[3] + A3[6]) / 3 - G.lo[0]) * G.q), j = Math.round(((A3[1] + A3[4] + A3[7]) / 3 - G.lo[1]) * G.q), l = Math.round(((A3[2] + A3[5] + A3[8]) / 3 - G.lo[2]) * G.q);
          if (i > -G.pad && j > -G.pad && l > -G.pad && i < G.n[0] + G.pad - 1 && j < G.n[1] + G.pad - 1 && l < G.n[2] + G.pad - 1) { G.area[i + G.pad + (G.n[0] + 2 * G.pad) * (l + G.pad + (G.n[2] + 2 * G.pad) * (j + G.pad))] += A; // a small triangle's whole area, at its middle (sampled by chance below, a fine mesh left holes), and its material on its cell's face
            const ax = Math.abs(nx) > Math.abs(ny) ? Math.abs(nx) > Math.abs(nz) ? 0 : 2 : Math.abs(ny) > Math.abs(nz) ? 1 : 2, c6 = (i + G.n[0] * (l + G.n[2] * j)) * 6 + 2 * ax + ((ax === 0 ? nx : ax === 1 ? ny : nz) < 0 ? 1 : 0);
            if (i >= 0 && j >= 0 && l >= 0 && i < G.n[0] && j < G.n[1] && l < G.n[2] && A > G.best[c6]) { G.best[c6] = A; G.mid[c6] = id; } } }
        if (A < 1e-7 || A < .04 && !glow && rnd() * .04 > A) continue; nx /= n2; ny /= n2; nz /= n2; // a small one stands for its share of 0.04 m² by chance
        const ax = Math.abs(nx) > Math.abs(ny) ? Math.abs(nx) > Math.abs(nz) ? 0 : 2 : Math.abs(ny) > Math.abs(nz) ? 1 : 2;
        const nA = ax === 0 ? nx : ax === 1 ? ny : nz, slot = 2 * ax + (nA < 0 ? 1 : 0);
        const ns = Math.min(4000, Math.ceil(A / areaPerSample)), w = (glow ? A : Math.max(A, .04)) / ns; // (a grid of 1 m cells only: every 40 cm; up to 4000, not 400: a pool floor in two triangles left four in five of its cells with no material)
        // a broad opaque surface (no thinner than 12 cm across: a ceiling, a vault, a wall, not a rail or a glazing bar) is solid to the light
        // even where it is no collider (most ceilings): else the sun and the sky came in through every room's top
        const shell = solid && !(m.transmission > 0) && 2 * A / Math.sqrt(Math.max(ux * ux + uy * uy + uz * uz, vx * vx + vy * vy + vz * vz, (vx - ux) ** 2 + (vy - uy) ** 2 + (vz - uz) ** 2)) > .12;
        // a broad triangle makes a cell solid only where the cell's centre lies over it (projected onto its plane): its samples near an edge
        // rounded into the cell past that edge, so every opening lost half a cell on each side (the pool hall's 3 x 3.2 m windows let in half the sun)
        // the cell behind a sample (0.05 m behind the face): rounded, but along the face's main axis the first centre at or behind the face
        // (a face looking toward -axis) or strictly behind it (toward +axis), so a solid [a, b) takes the cells whose centre lies in it: a
        // 2 m pier 4 cells, the 3 m window beside it 6 (both faces took their centre on the face: the pier 5, the window 5)
        const cellAt = (G, x, y, zz) => {
          cell[0] = Math.round((x - G.lo[0]) * G.q); cell[1] = Math.round((y - G.lo[1]) * G.q); cell[2] = Math.round((zz - G.lo[2]) * G.q);
          cell[ax] = Math.ceil(((ax === 0 ? x : ax === 1 ? y : zz) + .05 * nA - G.lo[ax]) * G.q - 1e-4) - (nA > 0 ? 1 : 0);
          return cell;
        };
        const d00 = ux * ux + uy * uy + uz * uz, d01 = ux * vx + uy * vy + uz * vz, d11 = vx * vx + vy * vy + vz * vz, den = d00 * d11 - d01 * d01;
        const over = (G, i, j, l) => { if (A <= .04) return true; const px = G.lo[0] + i * G.h - A3[0], py = G.lo[1] + j * G.h - A3[1], pz = G.lo[2] + l * G.h - A3[2], d20 = px * ux + py * uy + pz * uz, d21 = px * vx + py * vy + pz * vz;
          const b1 = (d11 * d20 - d01 * d21) / den, b2 = (d00 * d21 - d01 * d20) / den; return b1 > -1e-3 && b2 > -1e-3 && b1 + b2 < 1.001; };
        if (inn.length) for (let s = 0; s < ns; s++) { let u = ns === 1 ? 1 / 3 : rnd(), e = ns === 1 ? 1 / 3 : rnd(); if (u + e > 1) { u = 1 - u; e = 1 - e; }
          const x = A3[0] + u * ux + e * vx - .05 * nx, y = A3[1] + u * uy + e * vy - .05 * ny, zz = A3[2] + u * uz + e * vz - .05 * nz;
          for (const gi of inn) { const G = grids[gi], [i, j, l] = cellAt(G, x, y, zz);
            if (i <= -G.pad || j <= -G.pad || l <= -G.pad || i >= G.n[0] + G.pad - 1 || j >= G.n[1] + G.pad - 1 || l >= G.n[2] + G.pad - 1) continue;
            const cPad = i + G.pad + (G.n[0] + 2 * G.pad) * (l + G.pad + (G.n[2] + 2 * G.pad) * (j + G.pad));
            if (A >= .04 && solid) G.area[cPad] += w; // how much opaque surface lies in each cell (below)
            if (opaque && !G.seen[cPad] && over(G, i, j, l)) G.seen[cPad] = 1;
            if (i < 0 || j < 0 || l < 0 || i >= G.n[0] || j >= G.n[1] || l >= G.n[2]) continue; const c = (i + G.n[0] * (l + G.n[2] * j)) * 6 + slot;
            if (lit && A > G.best[c]) { G.best[c] = A; G.mid[c] = id; }

            if (glow && !nearSrc(G.src, x, y, zz)) { const f = w * G.q * G.q, a = G.em.get(c) || G.em.set(c, [0, 0, 0]).get(c); a[0] += glow.r * f; a[1] += glow.g * f; a[2] += glow.b * f; } } }
        // what is drawn opaque: each cell it passes through is seen (a big triangle on a lattice half a cell apart along its sides, so a big
        // ceiling's two leave no cell out; a small one by its sample above), each grid only the stretch of each row inside its box and margin
        // (a ground plane hundreds of metres across was a hundred thousand points a triangle, every grid near it)
        if (opaque && A > .04) {
          const edgeU = [ux, uy, uz], edgeV = [vx, vy, vz], normal = [nx, ny, nz];
          const lenU = Math.hypot(ux, uy, uz), lenV = Math.hypot(vx, vy, vz);
          for (const gi of mine) { const G = grids[gi], bx = boxes[gi], sp = G.h / 2, na = Math.ceil(lenU / sp), nb = Math.ceil(lenV / sp);
            for (let b = 0; b < nb; b++) { const e = (b + .5) / nb; let u0 = 0, u1 = 1;
              for (let axis = 0; axis < 3; axis++) { const o = A3[axis] + e * edgeV[axis] - .05 * normal[axis], d = edgeU[axis], lo = bx[0][axis] - G.h, hi = bx[1][axis] + G.h;
                if (Math.abs(d) < 1e-9) { if (o < lo || o > hi) u1 = -1; } else { const t0 = (lo - o) / d, t1 = (hi - o) / d; u0 = Math.max(u0, Math.min(t0, t1)); u1 = Math.min(u1, Math.max(t0, t1)); } }
              const first = Math.max(0, Math.floor(u0 * na - .5)), last = Math.min(na - 1, Math.ceil(u1 * na - .5));
              for (let ai = first; ai <= last; ai++) { const u = (ai + .5) / na; if (u + e > 1) break;
                const x = A3[0] + u * ux + e * vx - .05 * nx, y = A3[1] + u * uy + e * vy - .05 * ny, zz = A3[2] + u * uz + e * vz - .05 * nz, [i, j, l] = cellAt(G, x, y, zz);
                if (i <= -G.pad || j <= -G.pad || l <= -G.pad || i >= G.n[0] + G.pad - 1 || j >= G.n[1] + G.pad - 1 || l >= G.n[2] + G.pad - 1) continue;
                const c = i + G.pad + (G.n[0] + 2 * G.pad) * (l + G.pad + (G.n[2] + 2 * G.pad) * (j + G.pad));
                if ((!G.seen[c] || shell && !G.occ[c]) && over(G, i, j, l)) { G.seen[c] = 1; if (shell) G.occ[c] = 1; }
              }
            }
          }
        }
      }
    }
  });
  // a solid with nothing broad and opaque drawn in it is no wall to the light: a pane of glass, an unseen barrier (a thick wall's inside too, sealed by its faces)
  // a surface of small triangles (a curved shell: one smooth mesh, not boxes) is solid where a cell holds a good share of it (over a third of a
  // cell's face; a 5 cm rail or a glazing bar holds less); then, in each axis plane, two solid cells touching only at a corner get the open cell of
  // the pair with more surface in it solid too, so a curved shell is face-connected and no ray marched in rounded half-cell steps slips through it
  for (const G of grids) { const px = G.n[0] + 2 * G.pad, pz = G.n[2] + 2 * G.pad, A0 = .35 * G.h * G.h, occ = G.occ, ar = G.area, L = occ.length;
    for (let c = 0; c < L; c++) if (ar[c] >= A0) { occ[c] = 1; G.seen[c] = 1; }
    // and the cells a dense one's surface only grazes (any surface in them, a neighbour dense: the shell's thin parts, not a rail across a room)
    const graze = []; for (let c = 0; c < L; c++) if (!occ[c] && ar[c] > .02 * G.h * G.h) { let nb = false;
      for (let dz = -1; dz <= 1 && !nb; dz++) for (let dy = -1; dy <= 1 && !nb; dy++) for (let dx = -1; dx <= 1 && !nb; dx++) { const o = c + dx + px * (dz + pz * dy); nb = o >= 0 && o < L && ar[o] >= A0; }
      if (nb) graze.push(c); }
    for (const c of graze) { occ[c] = 1; G.seen[c] = 1; ar[c] = A0; } // counted dense below, so the corners between them close too
    const shell = c => ar[c] >= A0, add = [];
    for (const [s1, s2] of [[1, px], [1, px * pz], [px, px * pz]]) // the xz, xy and zy planes
      for (let c = 0; c + s1 + s2 < L; c++) { const a = c + s1, b = c + s2, d = c + s1 + s2;
        if (!shell(c) && !shell(a)) continue;
        if (s1 === 1 && c % px === px - 1 || s2 === px && Math.floor(c / px) % pz === pz - 1 || s1 === px && Math.floor(c / px) % pz === pz - 1) continue;
        if (shell(c) && shell(d) && !occ[a] && !occ[b]) add.push(ar[a] >= ar[b] ? a : b); else if (shell(a) && shell(b) && !occ[c] && !occ[d]) add.push(ar[c] >= ar[d] ? c : d); }
    for (const c of add) { occ[c] = 1; G.seen[c] = 1; } }
  for (const G of grids) for (let c = 0; c < G.occ.length; c++) if (!G.seen[c]) G.occ[c] = 0; // (the margin too: a window there lets the sky in)
  // and the ground under the floor (build.js floorH: the floors, pools and terrain you stand on), from a cell below it down: no surface marks it, so it was open,
  // joined under the walls to the sunlit ground outside, and the floor's cells lent its light up into a room's feet (4 x the room's in the arcade)
  for (const { lo, n, h, pad, occ } of grids) { const px = n[0] + 2 * pad, pz = n[2] + 2 * pad;
    for (let l = -pad; l < n[2] + pad; l++) for (let i = -pad; i < n[0] + pad; i++) { const f = floorH(lo[0] + i * h, lo[2] + l * h) - h;
      for (let j = -pad; j < n[1] + pad && lo[1] + j * h < f; j++) occ[i + pad + px * (l + pad + pz * (j + pad))] = 1; } }
  performance.measure('load: ambient grids, surfaces', { start: t1 });
  const jobs = grids.map(g => ({ wet: g.wet, sunD: V(...skies[g.sky].dir).normalize().toArray(), h: g.h, pad: g.pad, lo: g.lo, n: g.n, per: g.per, y0: g.y0, rows: g.rows, occ: g.occ, mid: g.mid, src: g.src, sky: g.sky, id: g.id, env: g.env,
    em: Float32Array.from([...g.em].flatMap(([c, v]) => [c, ...v])) }));
  // one grid a job, the most solid first, each to the next idle worker: a worker reports its rays marched (0) and takes the next grid while
  // the colours are not yet known (a share fixed up front left one worker with five times another's work)
  const W = Math.max(1, Math.min(12, (navigator.hardwareConcurrency || 2) - 1, jobs.length)), cfg = { AW, H: AG_H, R: AG_R, RB: AG_RB, WY };
  const queue = jobs.map(j => [j, j.occ.reduce((a, b) => a + b, 0)]).sort((a, b) => b[1] - a[1]).map(([j]) => ({ ...cfg, grids: [j] }));
  const url = URL.createObjectURL(new Blob([`let pal; const q = [], run = f => { const r = f(pal); postMessage(r, r.grids.map(g => g.out.buffer)); };
    onmessage = e => { if (e.data.pal) { pal = e.data; q.splice(0).forEach(run); } else { const f = (${bnWork})(e.data); postMessage(0); pal ? run(f) : q.push(f); } }`], { type: 'text/javascript' }));
  // (no worker, or one that fails: the same work here, once the colours are known)
  let pal, alive = 0, fin; const later = [], ws = [], res = [], done = new Promise(ok => fin = ok);
  const got = r => { res.push(r); if (res.length === jobs.length) { URL.revokeObjectURL(url); fin(res); } };
  const local = job => { const go = () => { try { got(bnWork(job)(pal)); } catch (e) { console.error('bounce bake failed', e); got({ grids: [], ms: [] }); } }; pal ? go() : later.push(go); };
  for (let k = 0; k < W; k++) { let w; try { w = new Worker(url); } catch { break; } ws.push(w); alive++; const cur = [];
    const next = () => { const job = queue.shift(); if (job) { cur.push(job); w.postMessage(job); } else if (!cur.length) w.terminate(); };
    w.onmessage = e => { if (e.data === 0) next(); else { cur.shift(); got(e.data); if (!queue.length && !cur.length) w.terminate(); } };
    w.onerror = e => { console.warn('ambient grid worker failed, baking here', e.message); w.terminate(); alive--; for (const job of [...cur.splice(0), ...(alive ? [] : queue.splice(0))]) local(job); };
    next(); }
  if (!ws.length) for (const job of queue.splice(0)) local(job);
  if (!jobs.length) fin(res);
  return { mats, skies: [...new Set(grids.map(g => g.sky))], workers: W, queued: () => queue.length > 0, send(p) { pal = p; for (const w of ws) w.postMessage(p); for (const f of later.splice(0)) f(); }, done };
}
// Each sky the grids sit under, as their bakes see it: its radiance in a 32 x 16 latitude-longitude table (what that sky shows alone: the dome
// or three's Sky, the sea, the dunes; drawn into a cube and read at its fourth mip, so a ray never lands on the sun's disc alone) and its sun
// (direction, colour x strength: the same irradiance the sun's light gives a surface facing it).
function agSky(keys) {
  const cube = new THREE.WebGLCubeRenderTarget(32, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }), cam = new THREE.CubeCamera(.1, 2e4, cube);
  const rt = new THREE.WebGLRenderTarget(32, 16, { type: THREE.FloatType, depthBuffer: false }), sc = new THREE.Scene(), oc = new THREE.Camera();
  const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: { tC: { value: cube.texture } }, depthTest: false, depthWrite: false,
    vertexShader: 'varying vec2 vU; void main() { vU = uv; gl_Position = vec4(position.xy, 0., 1.); }',
    fragmentShader: 'uniform samplerCube tC; varying vec2 vU; void main() { float t = (1. - vU.y) * 3.14159265, p = (vU.x - .5) * 6.2831853; gl_FragColor = vec4(textureLod(tC, vec3(sin(t) * cos(p), cos(t), sin(t) * sin(p)), 3.).rgb, 1.); }' }));
  sc.add(q); q.frustumCulled = false;
  // the sky as the player will see it: its clouds baked now (they were baked only once play began, so every bake saw a clear sky: the lido's
  // dry deck in shade came out navy), then no further cloud work while the cube is drawn
  const b = bakingU.value; bakingU.value = 0; for (const k of keys) setSky(k);
  const out = {}; bakingU.value = 1;
  for (const k of keys) { const s = skies[k], at = Object.values(zones).find(z => (z.sky || 'day') === k)?.probe || V(0, 2, 0); setSky(k, at);
    const keep = new Set([dome, sky, ...s.show]), hid = []; scene.traverse(o => { if ((o.isMesh || o.isPoints || o.isLine || o.isSprite) && o.visible && !keep.has(o)) { hid.push(o); o.visible = false; } });
    // no shadow map drawn here: with everything else hidden the sun's and the lamps' maps came out empty and stayed so (cached) for every later bake and frame
    const sm = renderer.shadowMap.needsUpdate; renderer.shadowMap.needsUpdate = false;
    // the sky drawn first here, as before it moved behind the opaque surfaces (sky.js): drawn last, this cube's picture of the arcade's sky came out different and its bounce changed
    const ro = [dome.renderOrder, sky.renderOrder]; dome.renderOrder = -1; sky.renderOrder = 0;
    cam.position.copy(at); cam.update(renderer, scene); [dome.renderOrder, sky.renderOrder] = ro; for (const o of hid) o.visible = true; renderer.shadowMap.needsUpdate = sm;
    renderer.setRenderTarget(rt); renderer.render(sc, oc); const px = new Float32Array(32 * 16 * 4); renderer.readRenderTargetPixels(rt, 0, 0, 32, 16, px); renderer.setRenderTarget(null);
    const c = new THREE.Color(s.color).multiplyScalar(s.light), d = V(...s.dir).normalize(); out[k] = { tab: px, sun: [d.x, d.y, d.z, c.r, c.g, c.b] }; }
  bakingU.value = b; cube.dispose(); rt.dispose(); q.material.dispose(); q.geometry.dispose();
  return out;
}
// The bounce grids' light (a pure function: it runs in a worker; feat/light-bake's agWork, with the pools' surfaces). Called with the job it marks every solid cell face that looks into an open
// cell as a patch, follows 24 rays from each over its half of the sphere to what they first meet within RB (a link: that patch, or the room at
// large), and sums the direct light every patch takes from the room's lamps and fixtures, shadowed through the solids. The function it returns,
// called with the materials' colours, solves the bounces (each patch's light is its colour times what reaches it, plus its glow; Jacobi, 8 rounds),
// then every open cell near a solid gathers, over 48 rays, what the patches send each of its six directions, and how far it sees that way
// within R; packed into the atlas's rows as half floats.
function bnWork({ grids, AW, H, R, RB, WY }) {
  // water: light that crosses a pool's surface (an underwater lamp into the room, the room into the basin, the basin's bounce back out) keeps
  // only this share (refraction spreads what leaves over the whole sky above, n² = 1.8; Fresnel; what the surface reflects back inside; a metre or
  // two of water each way, red gone first): the pool's own colour never fills the room
  const WT = [.05, .18, .2];
  // a fixture's emission toward direction (x, y, z) from it: mat.js fixMain's lobe and back share (its shade is too small for the cells: the lobe stands for it)
  const fixLobe = (a, s, x, y, z) => { const pw = Math.hypot(a[s + 12], a[s + 13], a[s + 14]), w = a[s + 15], q = Math.floor(w * .5), bk = q * .001; if (!(pw > 0)) return 1;
    const c0 = w - 2 * q - 1, c = (a[s + 12] * x + a[s + 13] * y + a[s + 14] * z) / pw; return (1 - bk) * Math.min(1, Math.max(0, (c - c0) / Math.max(1 - c0, 1e-4))) ** pw + bk; };
  const t0 = Date.now(), NR = 48, NB = 24, f32 = new Float32Array(1), u32 = new Uint32Array(f32.buffer), S = Math.round(RB / (H / 2)), SR = Math.round(R / (H / 2));
  const half = v => { if (!(v >= 6.1e-5)) return 0; f32[0] = Math.min(v, 6e4); const b = u32[0]; return (((b & 0x7f800000) - 0x38000000) >> 13 & 0x7c00) | (b >> 13 & 0x3ff); }; // positive, normal: all a cell holds
  // the gather's 48 directions in 8 sets, turned and shifted from each other, one a cell of each 2 x 2 x 2 block (setOf): every 3 x 3 x 3
  // smoothing sees all eight. One set for every cell printed a bright patch's few rays as the same soft blotch on a whole ceiling
  const sphs = Array.from({ length: 8 }, (_, q) => Array.from({ length: NR }, (_, i) => { const y = 1 - 2 * (i + (q + .5) / 8) / NR, r = Math.sqrt(1 - y * y), a = i * 2.39996 + q * .785; return [r * Math.cos(a), y, r * Math.sin(a)]; }));
  const setOf = (i, j, l) => (i & 1) + 2 * (j & 1) + 4 * (l & 1), sph = sphs[0];
  const WFs = sphs.map(sph => { const WF = new Float32Array(NR * 6); for (let k = 0; k < 6; k++) { const ax = k >> 1, sg = k & 1 ? -1 : 1; let s = 0; for (const d of sph) s += Math.max(0, sg * d[ax]); sph.forEach((d, r) => WF[r * 6 + k] = Math.max(0, sg * d[ax]) / s); } return WF; }), WF = WFs[0];
  const hemi = Array.from({ length: 6 }, (_, k) => Array.from({ length: NB }, (_, i) => { const u = (i + .5) / NB, r = Math.sqrt(u), a = i * 2.39996 + k, c = Math.sqrt(1 - u), l = [r * Math.cos(a), r * Math.sin(a)], d = [0, 0, 0], ax = k >> 1;
    d[ax] = k & 1 ? -c : c; d[(ax + 1) % 3] = l[0]; d[(ax + 2) % 3] = l[1]; return d; })); // cosine-distributed about each face's normal
  const cellsOf = d => { const o = []; for (let s = 1; s <= S; s++) { const t = s * H / 2, c = d.map(v => Math.round(v * t / H)); if (!o.length || c.some((v, k) => v !== o[o.length - 1][k])) o.push([...c, t]); } return o; };
  const sphSteps = sphs.map(sph => sph.map(cellsOf)), hemiSteps = hemi.map(h => h.map(cellsOf));
  const work = grids.map(G => { const { lo, n, occ, mid, src, em, h: H, pad: PAD, wet } = G, isWet = (x, y, z) => { if (!(y < WY)) return false; for (let w = 0; w < wet.length; w += 4) if (x > wet[w] && x < wet[w + 2] && z > wet[w + 1] && z < wet[w + 3]) return true; return false; }, [nx, ny, nz] = n, N = nx * ny * nz, px = nx + 2 * PAD, pz = nz + 2 * PAD;
    const P = (i, j, l) => i + PAD + px * (l + PAD + pz * (j + PAD)), at = (i, j, l) => i + nx * (l + nz * j), D = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
    const flat = steps => ({ D0: Int32Array.from([0, ...steps.map((o, r, a) => a.slice(0, r + 1).reduce((s, o) => s + o.length, 0))]), DD: Int32Array.from(steps.flatMap(o => o.map(([a, b, e]) => a + px * (e + pz * b)))),
      DC: Int8Array.from(steps.flatMap(o => o.flatMap(([a, b, e]) => [a, b, e]))), TV: Float32Array.from(steps.flatMap(o => o.map(s => s[3]))) });
    const sSs = sphSteps.map(flat), hS = hemiSteps.map(flat);
    const solid = new Uint8Array(N); for (let j = 0; j < ny; j++) for (let l = 0; l < nz; l++) for (let i = 0; i < nx; i++) solid[at(i, j, l)] = occ[P(i, j, l)];
    // patches: a solid cell's face onto an open cell inside the grid
    const pid = new Int32Array(N * 6).fill(-1), pc = []; for (let j = 0; j < ny; j++) for (let l = 0; l < nz; l++) for (let i = 0; i < nx; i++) { const c = at(i, j, l); if (!solid[c]) continue;
      for (let k = 0; k < 6; k++) { const I = i + D[k][0], J = j + D[k][1], L = l + D[k][2]; if (I < 0 || J < 0 || L < 0 || I >= nx || J >= ny || L >= nz || solid[at(I, J, L)]) continue; pid[c * 6 + k] = pc.length; pc.push(c * 6 + k); } }
    const NP = pc.length;
    // the patch a ray from cell (i, j, l) meets at step s of its list (its cell's face toward the cell before it, a diagonal step: the face its ray crosses most squarely), or -1
    const meet = (T, s0, s, i, j, l, d) => { const b = 3 * s, I = i + T.DC[b], J = j + T.DC[b + 1], L = l + T.DC[b + 2]; if (I < 0 || J < 0 || L < 0 || I >= nx || J >= ny || L >= nz) return -1;
      const pI = s > s0 ? i + T.DC[b - 3] : i, pJ = s > s0 ? j + T.DC[b - 2] : j, pL = s > s0 ? l + T.DC[b - 1] : l, c = at(I, J, L) * 6, dd = [pI - I, pJ - J, pL - L];
      let best = -1, bw = -1; for (let ax = 0; ax < 3; ax++) if (dd[ax]) { const p = pid[c + 2 * ax + (dd[ax] > 0 ? 0 : 1)], w = Math.abs(d[ax]); if (p >= 0 && w > bw) { best = p; bw = w; } }
      if (best < 0) { let bd = 0; for (let k = 0; k < 6; k++) { const v = -(d[0] * D[k][0] + d[1] * D[k][1] + d[2] * D[k][2]); if (pid[c + k] >= 0 && v > bd) { bd = v; best = pid[c + k]; } } }
      // none (the ray slipped past a corner of a curved shell into its second layer): the face it passed, a solid neighbour of the open cell it came from, facing that cell (else it read the room at large: a closed shell let 30 % in)
      if (best < 0) { bw = 0; const pp = [pI, pJ, pL]; for (let ax = 0; ax < 3; ax++) { if (!d[ax]) continue; const sg = d[ax] > 0 ? 1 : -1, q = [...pp]; q[ax] += sg; if (q[0] < 0 || q[1] < 0 || q[2] < 0 || q[0] >= nx || q[1] >= ny || q[2] >= nz) continue;
        const p = pid[at(q[0], q[1], q[2]) * 6 + 2 * ax + (sg > 0 ? 1 : 0)]; if (p >= 0 && Math.abs(d[ax]) > bw) { bw = Math.abs(d[ax]); best = p; } } }
      return best; }; // else the patch facing back along the ray: one facing away is a thin shell's far side (its light leaked in)
    // open: the ray leaves the grid and its margin (9 m of the level's real solids and broad surfaces round it: a neighbour's walls and
    // roofs, glass let through) unblocked: it sees the sky, or the ground out there under the horizon (the table holds what that sky shows there)
    const SG = Math.round(RB / (H / 2)), X = nx + PAD - 1, Y = ny + PAD - 1, Z = nz + PAD - 1; // each grid its own cell size (outdoors 1 m)
    const open = (i, j, l, d, t0 = 1, sunR = false) => { if (sunR && d[1] <= 0) return false; /* t0: the steps already marched clear; past 8 m a cell a step; past 32 m the room at large */ for (let t = t0; t < 4 * SG; t += t < SG ? 1 : 2) { const I = Math.round(i + d[0] * t / 2), J = Math.round(j + d[1] * t / 2), L = Math.round(l + d[2] * t / 2);
        if (I <= -PAD || J <= -PAD || L <= -PAD || I >= X || J >= Y || L >= Z) return true;
        if (occ[P(I, J, L)]) return false; } return false; };
    // a ray that meets a solid in the margin (outside the grid, no patch there: a neighbour's wall, the ground outside a window) meets that face
    // lit as the outdoors lights it: the sun if it sees it, the sky by the share of 8 of its rays that reach it (its colour then: 0.3 grey).
    // It used to see the room's own mean light: a sunlit hall's windows looked out on ground as dim as its floor far from them
    const MF = [], mfAt = new Map(), sunD = G.sunD;
    const edge = (T, s0, s, i, j, l, d) => { const b = 3 * s, I = i + T.DC[b], J = j + T.DC[b + 1], L = l + T.DC[b + 2]; if (I >= 0 && J >= 0 && L >= 0 && I < nx && J < ny && L < nz) return -3;
      const pI = s > s0 ? i + T.DC[b - 3] : i, pJ = s > s0 ? j + T.DC[b - 2] : j, pL = s > s0 ? l + T.DC[b - 1] : l, dd = [pI - I, pJ - J, pL - L];
      let k = -1, bw = -1; for (let ax = 0; ax < 3; ax++) if (dd[ax] && Math.abs(d[ax]) > bw) { bw = Math.abs(d[ax]); k = 2 * ax + (dd[ax] > 0 ? 0 : 1); } if (k < 0) return -3;
      const key = P(I, J, L) * 6 + k; let m = mfAt.get(key);
      if (m == null) { let sk = 0; for (let r = 0; r < 8; r++) sk += open(pI, pJ, pL, hemi[k][r * 3], 1); m = MF.length / 3; mfAt.set(key, m); MF.push(k, open(pI, pJ, pL, sunD, 1, true) ? 1 : 0, sk / 8); }
      return NP + m; };
    const link = new Int32Array(NP * NB), Ed = new Float32Array(NP * 3), ids = new Uint16Array(NP), wetP = new Uint8Array(NP), srcWet = new Uint8Array(src.length / 16);
    for (let s = 0; s < src.length; s += 16) srcWet[s / 16] = isWet(src[s + 1], src[s + 2], src[s + 3]) ? 1 : 0;
    for (let p = 0; p < NP; p++) { const c = pc[p] / 6 | 0, k = pc[p] % 6, i = c % nx + D[k][0], l = (c / nx | 0) % nz + D[k][2], j = (c / (nx * nz) | 0) + D[k][1], s0 = P(i, j, l), T = hS[k];
      for (let r = 0; r < NB; r++) { let h = -1; for (let s = T.D0[r]; s < T.D0[r + 1]; s++) if (occ[s0 + T.DD[s]]) { h = meet(T, T.D0[r], s, i, j, l, hemi[k][r]); if (h < 0) h = edge(T, T.D0[r], s, i, j, l, hemi[k][r]); break; } link[p * NB + r] = h; } // -1: nothing within RB, -3: a solid with no patch
      wetP[p] = isWet(lo[0] + i * H, lo[1] + j * H, lo[2] + l * H) ? 1 : 0;
      ids[p] = mid[pc[p]] || mid[at(i, j, l) * 6 + k] || mid[c * 6] || mid[c * 6 + 1] || mid[c * 6 + 2] || mid[c * 6 + 3] || mid[c * 6 + 4] || mid[c * 6 + 5];
      for (let q = 0; q < 162 && !ids[p]; q++) { const o = q / 6 | 0, I = c % nx + o % 3 - 1, L = (c / nx | 0) % nz + (o / 3 | 0) % 3 - 1, J = (c / (nx * nz) | 0) + (o / 9 | 0) - 1; // a curved skin of small triangles marks the cells beside: the nearest neighbour's material, not a guess
        if (I >= 0 && J >= 0 && L >= 0 && I < nx && J < ny && L < nz) ids[p] = mid[at(I, J, L) * 6 + q % 6]; }
      // direct light where the surface is on average (the solid cell's middle: a face lies a quarter metre in front of it, and taken there the patches,
      // fewer than the surface's area, caught all the light: the lab's closed cell bounced 1.2 x what it should) from every source, shadowed by the solids between (marched from the open cell, to 0.75 m short of the source)
      const fx = lo[0] + (i - D[k][0]) * H, fy = lo[1] + (j - D[k][1]) * H, fz = lo[2] + (l - D[k][2]) * H, ox = lo[0] + i * H, oy = lo[1] + j * H, oz = lo[2] + l * H, nk = D[k];
      for (let s = 0; s < src.length; s += 16) { const line = src[s] === 1 && (src[s + 7] || src[s + 8] || src[s + 9]), K = line ? 3 : 1;
        for (let u = 0; u < K; u++) { const f = K === 1 ? 0 : (u - 1) * 2 / 3, sx = src[s + 1] + f * src[s + 7], sy = src[s + 2] + f * src[s + 8], sz = src[s + 3] + f * src[s + 9];
          const dx = sx - fx, dy = sy - fy, dz = sz - fz, d2 = dx * dx + dy * dy + dz * dz, dl = Math.sqrt(d2), cs = (dx * nk[0] + dy * nk[1] + dz * nk[2]) / dl; if (!(cs > 0)) continue; // (a source at the point itself: none)
          let e; if (src[s] === 0) { if (dl > src[s + 11]) continue; const ca = -(dx * src[s + 7] + dy * src[s + 8] + dz * src[s + 9]) / dl, c0 = src[s + 10]; if (ca <= c0) continue;
            const x = (ca - c0) / (1 - c0), rg = 1 - (dl / src[s + 11]) ** 4; e = x * x * (3 - 2 * x) * rg * rg / Math.max(d2, .25); }
          else { e = 1 / K / (d2 + .2) * fixLobe(src, s, -dx / dl, -dy / dl, -dz / dl); if (e * K * (src[s + 4] + src[s + 5] + src[s + 6]) < .006) continue; } // as faint as the shader skips
          e *= cs; if (e * (src[s + 4] + src[s + 5] + src[s + 6]) < 1e-3) continue;
          const ex = sx - ox, ey = sy - oy, ez = sz - oz, el = Math.hypot(ex, ey, ez), M = Math.floor((el - .75) / H * 2); let vis = 1; // half-cell steps: whole ones stepped over a thin curved shell's corners
          for (let m = 1; m <= M; m++) { const t = m * H / 2 / el, I = Math.round(i + ex * t / H), J = Math.round(j + ey * t / H), L = Math.round(l + ez * t / H);
            if (I >= 0 && J >= 0 && L >= 0 && I < nx && J < ny && L < nz && solid[at(I, J, L)]) { vis = 0; break; } }
          if (vis) { const x = srcWet[s / 16] !== wetP[p]; Ed[p * 3] += e * src[s + 4] * (x ? WT[0] : 1); Ed[p * 3 + 1] += e * src[s + 5] * (x ? WT[1] : 1); Ed[p * 3 + 2] += e * src[s + 6] * (x ? WT[2] : 1); } } } }
    for (let p = 0; p < NP; p++) { const c = pc[p] / 6 | 0, k = pc[p] % 6, i = c % nx + D[k][0], l = (c / nx | 0) % nz + D[k][2], j = (c / (nx * nz) | 0) + D[k][1];
      for (let r = 0; r < NB; r++) if (link[p * NB + r] === -1 && open(i, j, l, hemi[k][r], S)) link[p * NB + r] = -2; } // -2: the sky
    // near: a solid within 2 cells along every axis (a box dilation, one axis at a time): only such cells are ever read (a surface's sample
    // point is 0.6 cells off it, between cells at most 2 from it); the rest stay open and plain all round
    let near = solid;
    for (const [st, len] of [[1, nx], [nx, nz], [nx * nz, ny]]) { const o = new Uint8Array(N);
      for (let c = 0; c < N; c++) if (near[c]) { const p = Math.floor(c / st) % len; for (let d = -Math.min(2, p); d <= Math.min(2, len - 1 - p); d++) o[c + d * st] = 1; } near = o; }
    // what each such open cell's 48 gather rays meet (a patch, the room at large FAR, the sky SKY): geometry alone, so marched here, while
    // the GPU compiles, and only looked up once the colours come (the march was most of the bake's wait)
    const nc = []; for (let j = 0; j < ny; j++) for (let l = 0; l < nz; l++) for (let i = 0; i < nx; i++) { const c = at(i, j, l); if (!solid[c] && near[c]) nc.push(c); }
    const HT = Uint32Array, FAR = 4294967295, SKY = FAR - 1, GH = new HT(nc.length * NR);
    for (let n = 0; n < nc.length; n++) { const c = nc[n], i = c % nx, l = (c / nx | 0) % nz, j = c / (nx * nz) | 0, c0 = P(i, j, l), q = setOf(i, j, l), T = sSs[q], sph = sphs[q];
      for (let r = 0; r < NR; r++) { let hit = false, h = FAR;
        for (let s = T.D0[r]; s < T.D0[r + 1]; s++) if (occ[c0 + T.DD[s]]) { hit = true; let m = meet(T, T.D0[r], s, i, j, l, sph[r]); if (m < 0) m = edge(T, T.D0[r], s, i, j, l, sph[r]); if (m >= 0) h = m; break; }
        if (!hit && open(i, j, l, sph[r], T.D0[r + 1] - T.D0[r] > 0 ? S : 1)) h = SKY;
        GH[n * NR + r] = h; } }
    const Be = new Float32Array(NP * 3); for (let e = 0; e < em.length; e += 4) { const c = em[e], p = pid[c]; if (p >= 0) for (let k = 0; k < 3; k++) Be[p * 3 + k] += Math.PI * em[e + 1 + k]; }
    // the glowing faces are sources sampled directly, by their real area (gathered by 48 rays a small bright panel left blotches on the
    // ceiling): grouped a 1 m block and a facing at a time, each a flux (radiance x area) at its glow's centre. glowAt: what they give a
    // surface at cell (i, j, l) facing n (n null: the six axes, into o), shadowed through the solids. Rays that meet a glowing face then take
    // only its bounced light (B - Be)
    const GL = []; { const cl = new Map(); for (let e = 0; e < em.length; e += 4) { const c = em[e]; if (pid[c] < 0) continue; const cell = c / 6 | 0, k = c % 6, i = cell % nx, l = (cell / nx | 0) % nz, j = cell / (nx * nz) | 0, w = em[e + 1] + em[e + 2] + em[e + 3];
        const key = ((i >> 1) + 1e3 * ((l >> 1) + 1e3 * (j >> 1))) * 6 + k, a = cl.get(key) || cl.set(key, [0, 0, 0, 0, 0, 0, 0, k]).get(key);
        a[0] += (i + D[k][0] / 2) * w; a[1] += (j + D[k][1] / 2) * w; a[2] += (l + D[k][2] / 2) * w; for (let ch = 0; ch < 3; ch++) a[3 + ch] += em[e + 1 + ch] * H * H; a[6] += w; }
      for (const a of cl.values()) if (a[6] > 0) GL.push(a[0] / a[6], a[1] / a[6], a[2] / a[6], a[7], a[3], a[4], a[5]); }
    const glowAt = (i, j, l, n, o, oo) => { for (let g = 0; g < GL.length; g += 7) { const dx = (GL[g] - i) * H, dy = (GL[g + 1] - j) * H, dz = (GL[g + 2] - l) * H, d2 = dx * dx + dy * dy + dz * dz, dl = Math.sqrt(d2), nk = D[GL[g + 3]]; if (dl < .05) continue;
        const ce = -(dx * nk[0] + dy * nk[1] + dz * nk[2]) / dl; if (ce <= 0) continue; const f = ce / (d2 + .1), fs = f * (GL[g + 4] + GL[g + 5] + GL[g + 6]); if (fs < 2e-3) continue;
        let cr = 1; if (n) { cr = (dx * n[0] + dy * n[1] + dz * n[2]) / dl; if (cr <= 0) continue; }
        const xw = isWet(lo[0] + GL[g] * H, lo[1] + GL[g + 1] * H, lo[2] + GL[g + 2] * H) !== isWet(lo[0] + i * H, lo[1] + j * H, lo[2] + l * H), T = [xw ? WT[0] : 1, xw ? WT[1] : 1, xw ? WT[2] : 1];
        let vis = 1; for (let m = 1, M = Math.floor(2 * dl / H - 2); m <= M; m++) { const t = m / (2 * dl / H), I = Math.round(i + dx / H * t), J = Math.round(j + dy / H * t), L = Math.round(l + dz / H * t);
          if (I >= 0 && J >= 0 && L >= 0 && I < nx && J < ny && L < nz && solid[at(I, J, L)]) { vis = 0; break; } } if (!vis) continue;
        if (n) for (let ch = 0; ch < 3; ch++) o[oo + ch] += f * cr * GL[g + 4 + ch] * T[ch];
        else for (let k = 0; k < 6; k++) { const c6 = (dx * D[k][0] + dy * D[k][1] + dz * D[k][2]) / dl; if (c6 > 0) for (let ch = 0; ch < 3; ch++) o[oo + k * 3 + ch] += f * c6 * GL[g + 4 + ch] * T[ch]; } } };
    if (GL.length) for (let p = 0; p < NP; p++) { const c = pc[p] / 6 | 0, k = pc[p] % 6; glowAt(c % nx + D[k][0], (c / (nx * nz) | 0) + D[k][1], (c / nx | 0) % nz + D[k][2], D[k], Ed, p * 3); }
    const EG = GL.length ? new Float32Array(nc.length * 18) : null; if (EG) for (let n = 0; n < nc.length; n++) { const c = nc[n]; glowAt(c % nx, c / (nx * nz) | 0, (c / nx | 0) % nz, null, EG, n * 18); }
    const wetC = Uint8Array.from(nc, c => isWet(lo[0] + (c % nx) * H, lo[1] + (c / (nx * nz) | 0) * H, lo[2] + ((c / nx | 0) % nz) * H) ? 1 : 0);
    return { MF, G, N, nx, ny, nz, at, D, solid, pc, NP, link, Ed, Be, EG, ids, open, near, nc, GH, FAR, SKY, wetP, wetC };
  });
  const t1 = Date.now();
  return ({ pal, sky }) => { const out = [];
    for (const { MF, G, N, nx, ny, nz, at, D, solid, pc, NP, link, Ed, Be, EG, ids, open, near, nc, GH, FAR, SKY, wetP, wetC } of work) { const { lo, per, y0, rows, h: H } = G;
      const rho = new Float32Array(NP * 3); for (let p = 0; p < NP; p++) for (let k = 0; k < 3; k++) rho[p * 3 + k] = pal[ids[p] * 3 + k] ?? .45;
      // the sky over the grid: a ray that leaves the grid and its margin unblocked sees it, and brings PI x its radiance that way (what a whole
      // sky of that radiance gives a surface); the sun lights every patch facing it that a march toward it finds open. Both added to the direct
      // light the patches bounce; a ray to the sky then brings nothing more in the bounces (link -2), and the cells gather the sky's rays too
      const { tab, sun } = sky[G.sky], sk = [0, 0, 0];
      const skyL = (d, o, k) => { const v = Math.min(15, Math.floor((1 - Math.acos(Math.max(-1, Math.min(1, d[1]))) / Math.PI) * 16)), u = Math.min(31, Math.floor((Math.atan2(d[2], d[0]) / (2 * Math.PI) + .5) * 32)), q = (v * 32 + u) * 4;
        for (let c = 0; c < 3; c++) o[k + c] = Math.PI * tab[q + c]; };
      const skySs = sphs.map(sph => { const o = new Float32Array(NR * 3); sph.forEach((d, r) => skyL(d, o, r * 3)); return o; }), skyS = skySs[0];
      // in: a patch facing into the room's own box (not the top of its ceiling or the back of its walls): only those make the room at large
      let sunlit = 0, skyRays = 0, nIn = 0; const env = G.env, inP = new Uint8Array(NP);
      for (let p = 0; p < NP; p++) { const c = pc[p] / 6 | 0, k = pc[p] % 6, i = c % nx + D[k][0], l = (c / nx | 0) % nz + D[k][2], j = (c / (nx * nz) | 0) + D[k][1], cs = sun[0] * D[k][0] + sun[1] * D[k][1] + sun[2] * D[k][2];
        const x = lo[0] + i * H, y = lo[1] + j * H, z = lo[2] + l * H; if (inP[p] = x > env[0] - H && y > env[1] - H && z > env[2] - H && x < env[3] + H && y < env[4] + H && z < env[5] + H) nIn++;
        const wt = wetP[p] ? WT : [1, 1, 1]; // the basin under a pool: the sun and sky through its surface
        if (cs > 0 && sun[3] + sun[4] + sun[5] > 0 && open(i, j, l, sun, 1, true)) { sunlit += inP[p]; for (let ch = 0; ch < 3; ch++) Ed[p * 3 + ch] += cs * sun[3 + ch] * wt[ch]; }
        for (let r = 0; r < NB; r++) if (link[p * NB + r] === -2) { skyRays += inP[p]; skyL(hemi[k][r], sk, 0); for (let ch = 0; ch < 3; ch++) Ed[p * 3 + ch] += sk[ch] / NB * wt[ch]; } }
      let B = new Float32Array(NP * 3), B2 = new Float32Array(NP * 3); const far = [0, 0, 0];
      for (let p = 0; p < NP * 3; p++) B[p] = rho[p] * Ed[p] + Be[p];
      const BM = new Float32Array(MF.length); for (let m = 0; m < MF.length; m += 3) { const k = MF[m], cs = Math.max(0, sun[0] * D[k][0] + sun[1] * D[k][1] + sun[2] * D[k][2]) * MF[m + 1];
        for (let ch = 0; ch < 3; ch++) { let e = 0; for (let r = 0; r < NR; r++) e += WF[r * 6 + k] * skyS[r * 3 + ch]; BM[m + ch] = .3 * (cs * sun[3 + ch] + MF[m + 2] * e); } }
      const farOf = () => { far.fill(0); for (let p = 0; p < NP; p++) if (inP[p]) for (let k = 0; k < 3; k++) far[k] += (B[p * 3 + k] - Be[p * 3 + k]) / Math.max(1, nIn); }; // a ray that meets nothing near sees the room at large (its glow is counted as a source)
      for (let it = 0; it < 8; it++) { farOf();
        for (let p = 0; p < NP; p++) { let r = 0, g = 0, b = 0; for (let q = p * NB; q < p * NB + NB; q++) { const h = link[q]; if (h >= NP) { const q = (h - NP) * 3; r += BM[q]; g += BM[q + 1]; b += BM[q + 2]; } else if (h >= 0) { const x = wetP[p] !== wetP[h]; r += (B[h * 3] - Be[h * 3]) * (x ? WT[0] : 1); g += (B[h * 3 + 1] - Be[h * 3 + 1]) * (x ? WT[1] : 1); b += (B[h * 3 + 2] - Be[h * 3 + 2]) * (x ? WT[2] : 1); } else if (h !== -2) { r += far[0]; g += far[1]; b += far[2]; } }
          B2[p * 3] = rho[p * 3] * (Ed[p * 3] + r / NB) + Be[p * 3]; B2[p * 3 + 1] = rho[p * 3 + 1] * (Ed[p * 3 + 1] + g / NB) + Be[p * 3 + 1]; B2[p * 3 + 2] = rho[p * 3 + 2] * (Ed[p * 3 + 2] + b / NB) + Be[p * 3 + 2]; }
        [B, B2] = [B2, B]; }
      farOf();
      const E = new Float32Array(N * 18);
      for (let n = 0; n < nc.length; n++) { const c = nc[n], q = setOf(c % nx, c / (nx * nz) | 0, (c / nx | 0) % nz), skyS = skySs[q], WF = WFs[q];
        for (let r = 0; r < NR; r++) { const h = GH[n * NR + r]; let br, bg, bb;
          if (h === FAR) { br = far[0]; bg = far[1]; bb = far[2]; } else if (h === SKY) { br = skyS[r * 3]; bg = skyS[r * 3 + 1]; bb = skyS[r * 3 + 2]; if (wetC[n]) { br *= WT[0]; bg *= WT[1]; bb *= WT[2]; } } else if (h >= NP) { const q = (h - NP) * 3; br = BM[q]; bg = BM[q + 1]; bb = BM[q + 2]; } else { const x = wetP[h] !== wetC[n]; br = (B[h * 3] - Be[h * 3]) * (x ? WT[0] : 1); bg = (B[h * 3 + 1] - Be[h * 3 + 1]) * (x ? WT[1] : 1); bb = (B[h * 3 + 2] - Be[h * 3 + 2]) * (x ? WT[2] : 1); }
          for (let k = 0; k < 6; k++) { const w = WF[r * 6 + k]; if (!w) continue; E[c * 18 + k * 3] += w * br; E[c * 18 + k * 3 + 1] += w * bg; E[c * 18 + k * 3 + 2] += w * bb; } }
        if (EG) for (let q = 0; q < 18; q++) E[c * 18 + q] += EG[n * 18 + q]; }
      // smoothed over the open cells around (3 x 3 x 3, a box a pass per axis, solid and far cells left out): 48 rays each saw the floor's tiles
      // as blotches on the ceiling; a wall's cell is left out, and the far side lies two cells off, so nothing crosses it. Openness stays crisp
      { let m = new Float32Array(N); for (let c = 0; c < N; c++) m[c] = near[c] && !solid[c] ? 1 : 0; const m0 = m.slice(); // only open cells carry light from pass to pass
        for (const [st, len] of [[1, nx], [nx, nz], [nx * nz, ny]]) { const e2 = new Float32Array(N * 18), m2 = new Float32Array(N);
          for (let c = 0; c < N; c++) { if (!m0[c]) continue; const p = Math.floor(c / st) % len;
            for (let d = p > 0 ? -1 : 0; d <= (p < len - 1 ? 1 : 0); d++) { const o = c + d * st; if (!m[o]) continue; m2[c] += m[o]; for (let q = 0; q < 18; q++) e2[c * 18 + q] += E[o * 18 + q]; } }
          E.set(e2); m = m2; }
        for (let c = 0; c < N; c++) if (near[c] && !solid[c] && m[c] > 0) for (let q = 0; q < 18; q++) E[c * 18 + q] /= m[c]; }
      // the light stays as gathered: irradiance in the direct light's own units, in full colour (a cell far from every surface, never read, the room's mean)
      const mean = [0, 0, 0]; let cnt = 0;
      for (let c = 0; c < N; c++) if (near[c] && !solid[c]) { for (let k = 0; k < 6; k++) for (let ch = 0; ch < 3; ch++) mean[ch] += E[c * 18 + k * 3 + ch] / 6; cnt++; }
      for (let ch = 0; ch < 3; ch++) mean[ch] /= Math.max(1, cnt);
      // the light each open cell stores; a solid cell lends a lookup whose every tap is solid (a surface beside a second one: a wall under the
      // ceiling, in a corner; the solid cells reach up to half a cell past a face) the light of the open cell its face looks into, else the
      // mean of its lent or open neighbours but the one behind it (two rounds), at weight LW: an open tap still outweighs it 32 to 1. Was plain 1
      // there, a bright frame round every wall whose corners baked darker
      const V = new Float32Array(N * 18), F = new Uint8Array(N * 6), LW = 1 / 32;
      for (let c = 0; c < N; c++) if (!solid[c]) for (let k = 0; k < 6; k++) { for (let ch = 0; ch < 3; ch++) V[c * 18 + k * 3 + ch] = near[c] ? E[c * 18 + k * 3 + ch] : mean[ch]; F[c * 6 + k] = 1; }
      const nb = (c, d) => { const i = c % nx + D[d][0], l = (c / nx | 0) % nz + D[d][2], j = (c / (nx * nz) | 0) + D[d][1]; return i < 0 || j < 0 || l < 0 || i >= nx || j >= ny || l >= nz ? -1 : at(i, j, l); };
      for (let c = 0; c < N; c++) if (solid[c]) for (let k = 0; k < 6; k++) { const o = nb(c, k); if (o >= 0 && !solid[o]) { V.copyWithin(c * 18 + k * 3, o * 18 + k * 3, o * 18 + k * 3 + 3); F[c * 6 + k] = 2; } }
      for (let round = 0; round < 2; round++) { const F0 = F.slice();
        for (let c = 0; c < N; c++) if (solid[c]) for (let k = 0; k < 6; k++) { if (F0[c * 6 + k]) continue; let m = 0;
          for (let d = 0; d < 6; d++) { const o = d === (k ^ 1) ? -1 : nb(c, d); if (o < 0 || !F0[o * 6 + k]) continue; m++; for (let ch = 0; ch < 3; ch++) V[c * 18 + k * 3 + ch] += V[o * 18 + k * 3 + ch]; }
          if (m) { for (let ch = 0; ch < 3; ch++) V[c * 18 + k * 3 + ch] /= m; F[c * 6 + k] = 3; } } }
      const o16 = new Uint16Array(AW * rows * 4), one = half(1), lw = half(LW);
      for (let j = 0; j < ny; j++) for (let k = 0; k < 6; k++) { const t = 6 * j + k, tx = (t % per) * nx, ty = Math.floor(t / per) * nz; // layer j: tiles 6j .. 6j + 5 are +x -x +y -y +z -z
        for (let l = 0; l < nz; l++) for (let i = 0; i < nx; i++) { const c = at(i, j, l), q = ((ty + l) * AW + tx + i) * 4, f = F[c * 6 + k]; if (!f) continue; // deep in a solid: 0 everywhere, weight 0
          const w = f === 1 ? 1 : LW; for (let ch = 0; ch < 3; ch++) o16[q + ch] = half(w * V[c * 18 + k * 3 + ch]); o16[q + 3] = f === 1 ? one : lw; } }
      let miss = 0; for (let p = 0; p < NP; p++) miss += inP[p] && !ids[p]; // patches whose material was not found (their colour a guess)
      out.push({ y0, rows, out: o16, patches: nIn, id: G.id, sunlit, skyRays, mean, miss }); }
    return { grids: out, ms: [t1 - t0, Date.now() - t1] }; };
}
async function bakeFixtures() {
  const t0 = performance.now(), cube = new THREE.WebGLCubeRenderTarget(128, { type: THREE.HalfFloatType }), cam = new THREE.CubeCamera(.03, 40, cube);
  const cubeB = new THREE.WebGLCubeRenderTarget(128, { type: THREE.HalfFloatType }), camB = new THREE.CubeCamera(.03, 40, cubeB); // a flame lantern's view with its own body left out
  const dist = new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { uP: { value: V(0, 0, 0) }, uCut: { value: 0 } },
    vertexShader: `varying vec3 vW; void main() { vec4 w = vec4(position, 1.);
      #ifdef USE_INSTANCING
        w = instanceMatrix * w;
      #endif
      w = modelMatrix * w; vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: 'uniform vec3 uP; uniform float uCut; varying vec3 vW; void main() { if (uCut > 0. && length(vW.xz - uP.xz) < .14 * uCut && abs(vW.y - uP.y) < .35 * uCut) discard; gl_FragColor = vec4(length(vW - uP)); }' });
  const oct = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: { tC: { value: cube.texture }, tB: { value: cubeB.texture }, uF: { value: 0 }, uStand: { value: false }, uE: { value: 1 / FT } }, depthTest: false, depthWrite: false,
    vertexShader: 'varying vec2 vU; void main() { vU = uv; gl_Position = vec4(position.xy, 0., 1.); }',
    // red: the distance to the nearest surface that way; green: the share of the 7 x 7 directions round it (6 texels across, about 9 degrees) that meet
    // the fitting's own body within .25 m (a lantern's cage posts), pre-filtered here: mat.js fixVis dims by it instead of a hard, magnified shadow
    // A flame lantern (props/lights.js lantern o.flame, uF its size): a 2 cm flame, not a point. Its roof casts nothing (the wall above takes the
    // wash); its bars only a 1-texel line at the core of each (red: what lies behind them elsewhere, tB), so close in a faint thin line the
    // compares' spread softens, gone on the way out; green: the share of bars, foot and what holds it over a window 4 times as wide (about 75
    // degrees), at .9 straight down fading out by 35 degrees: below a post a soft round darker patch, no star of wedges and no black pool (sideways
    // the bars dim nothing past 1.2 m); red within the body .2, so mat.js fixVis takes it for the body from .6 m on.
    fragmentShader: `uniform samplerCube tC, tB; uniform float uF, uE; uniform bool uStand; varying vec2 vU;
      vec3 dir(vec2 u) { vec2 o = clamp(u, 0., 1.) * 2. - 1.; vec3 n = vec3(o.x, 1. - abs(o.x) - abs(o.y), o.y);
        if (n.y < 0.) n.xz = (1. - abs(n.zx)) * vec2(n.x >= 0. ? 1. : -1., n.z >= 0. ? 1. : -1.); return normalize(n); }
      float near(vec2 u) { float d = textureCube(tC, dir(u)).r; return d > 0. && d < .25 ? 1. : 0.; }
      float body(vec2 u) { vec3 n = dir(u); float d = textureCube(tC, n).r; return d > 0. && length(n.xz) * d < .14 * uF && n.y * d < .125 * uF && n.y * d > -.35 * uF ? 1. : 0.; }
      float distanceAt(vec2 uv) { vec3 n = dir(uv); float d = textureCube(tC, n).r, r = d > 0. ? d : 1e4;
        if (uF > 0.) { float b = textureCube(tB, n).r, e = 1. / ${FT}., h = n.y * d; bool bd = body(uv) > 0., bar = bd && h > -.125 * uF;
          bool core = body(uv + vec2(e, 0.)) * body(uv - vec2(e, 0.)) * body(uv + vec2(0., e)) * body(uv - vec2(0., e)) > 0.;
          bool roof = d > 0. && length(n.xz) * d < .14 * uF && h >= .125 * uF && h < .35 * uF; float rb = b > 0. ? b : 1e4;
          if (bd) r = !bar || core ? min(d, .2) : rb; else if (roof) r = rb; }
        return r; }
      void main() { float g = 0.;
        if (uF > 0.) {
          for (int j = 0; j < 7; j++) for (int i = 0; i < 7; i++) g += body(vU + (vec2(i, j) - 3.) * 4. / ${FT}.);
          g = .9 * g / 49. * smoothstep(.82, .96, -dir(vU).y);
        } else {
          for (int j = 0; j < 7; j++) for (int i = 0; i < 7; i++) g += near(vU + (vec2(i, j) - 3.) / ${FT}.);
          g /= 49.; }
        // Group the two distance samples in each row of the receiver's visibility test in one texel.
        // Clamp the centers before sampling so the outermost texel's value repeats exactly.
        float e = uE; // a texel of the tile drawn
        float r = distanceAt(vU), a = distanceAt(vec2(min(vU.x + (uStand ? 1. : 2.) * e, 1. - .5 * e), vU.y));
        float l = uStand ? r : distanceAt(vec2(max(vU.x - e, .5 * e), vU.y));
        gl_FragColor = vec4(r, g, l, a); }` })), octScene = new THREE.Scene(), octCam = new THREE.Camera();
  octScene.add(oct); oct.frustumCulled = false;
  // what casts: what casts the lamps' shadows, less loose things (they move); the fixtures also less glass. A lamp's stand-in keeps glass: three's shadow pass
  // draws it for the live lamp (the night hall's panes shadowed the live lamp and not its stand-in) — per zone's sky so non-'day' zones (lG, cT) bake against real geometry
  const dyn = [...loose.map(l => l.mesh), ...rings];
  const sm = renderer.shadowMap.enabled, bg = scene.background, cc = renderer.getClearColor(new THREE.Color()), ca = renderer.getClearAlpha();
  renderer.shadowMap.enabled = false; scene.background = null; scene.overrideMaterial = dist; renderer.setClearColor(0, 0);
  // a lamp's stand-in sees each caster from the side three's shadow pass draws it (WebGLShadowMap getDepthMaterial: its shadowSide, else the side opposite its
  // own), as its live lamp's map does: drawn both sides, a wall facing the lamp with nothing behind it (a neighbour's outer face, back to back with the hallway's
  // wall behind door 306) shadowed the stand-in where the live lamp shines past it
  const sideOf = m => m.shadowSide ?? [THREE.BackSide, THREE.FrontSide, THREE.DoubleSide][m.side];
  const dists = [0, 1, 2].map(k => k === 2 ? dist : Object.assign(dist.clone(), { side: k, uniforms: dist.uniforms }));
  const swap = [], twins = new Map(), twin = (d, k) => { let m = twins.get(d)?.[k]; if (m) return m;
    m = d.clone(); m.side = k; m.onBeforeCompile = (s, r) => { d.onBeforeCompile(s, r); s.uniforms.uP = dist.uniforms.uP;
      s.vertexShader = 'varying vec3 vDW;\n' + s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\nvDW = (inverse(viewMatrix) * mvPosition).xyz;');
      s.fragmentShader = 'varying vec3 vDW; uniform vec3 uP;\n' + s.fragmentShader.replace(/}\s*$/, 'gl_FragColor = vec4(length(vDW - uP)); }'); };
    m.customProgramCacheKey = () => d.customProgramCacheKey() + ' distance'; (twins.get(d) || twins.set(d, []).get(d))[k] = m; return m; };
  let i = 0; const camL = new THREE.CubeCamera(LAMP_NEAR, 40, cube), cube4 = new THREE.WebGLCubeRenderTarget(4 * 128, { type: THREE.HalfFloatType }), camL4 = new THREE.CubeCamera(LAMP_NEAR, 64, cube4); // a lamp's stand-in: nothing nearer than its live lamp's views see (its own fitting)
  for (const [z, lamps] of [...fixZ.map(z => [z, false]), ...emZ.map(z => [z, true])]) { // the fixtures, then the lamps' stand-ins
    const back = skyShown(z.sky || 'day'), hid = [];
    oct.material.uniforms.uStand.value = lamps;
    try {
      scene.traverse(o => { if (o.visible && (o.isPoints || o.isSprite || o.isLine || (o.isMesh && (!o.castShadow || [o.material].flat().every(m => noCast.has(m) || m.transparent && !lamps))))) { hid.push(o); o.visible = false; } });
      for (const b of dyn) if (b.visible) { hid.push(b); b.visible = false; }
      // a lamp's stand-in is shadowed as its live lamp is (three's shadow map): a cut-out card (leaves, nets, wire mesh) cut as its own depth material cuts it, so
      // the scene is drawn with each mesh's own: the distance material, or that card's twin of it
      if (lamps) { scene.overrideMaterial = null; scene.traverse(o => { if (o.isMesh && o.visible) { swap.push([o, o.material]); const by = m => o.customDepthMaterial ? twin(o.customDepthMaterial, sideOf(m)) : dists[sideOf(m)]; o.material = Array.isArray(o.material) ? o.material.map(by) : by(o.material); } }); }
      for (const p of lamps ? [] : z.fix) {
        dist.uniforms.uP.value.copy(p); cam.position.copy(p); cam.update(renderer, scene); oct.material.uniforms.uF.value = p.flame ?? 0;
        if (p.flame) { dist.uniforms.uCut.value = p.flame; camB.position.copy(p); camB.update(renderer, scene); dist.uniforms.uCut.value = 0; }
        const x = (i % FA) * FT, y = Math.floor(i / FA) * FT; i++;
        fixRT.viewport.set(x, y, FT, FT); fixRT.scissor.set(x, y, FT, FT); fixRT.scissorTest = true; renderer.setRenderTarget(fixRT); renderer.render(octScene, octCam);
      }
      if (lamps) for (const e of z.stand) {
        const n = (e.sz || 1) * FT, c = e.sz ? camL4 : camL, u = oct.material.uniforms; dist.uniforms.uP.value.copy(e.p); c.position.copy(e.p); c.update(renderer, scene);
        u.uF.value = 0; u.uE.value = 1 / n; u.tC.value = c.renderTarget.texture;
        const x = (e.tile % FA) * FT, y = Math.floor(e.tile / FA) * FT;
        fixRT.viewport.set(x, y, n, n); fixRT.scissor.set(x, y, n, n); fixRT.scissorTest = true; renderer.setRenderTarget(fixRT); renderer.render(octScene, octCam);
      }
    } finally {
      for (const [o, m] of swap) o.material = m; swap.length = 0; scene.overrideMaterial = dist;
      for (const o of hid) o.visible = true;
      back?.();
    }
    trimGeometry('bake'); await breathe();
  }
  renderer.setRenderTarget(null); scene.overrideMaterial = null; scene.background = bg; renderer.shadowMap.enabled = sm; renderer.setClearColor(cc, ca);
  cube.dispose(); cubeB.dispose(); cube4.dispose(); for (const m of dists) m.dispose(); for (const t of twins.values()) for (const m of t) m?.dispose(); oct.material.dispose(); oct.geometry.dispose();
  performance.measure('load: fixture shadows', { start: t0 });
}
const env0 = pmrem.fromCubemap(cubeRT.texture), shown = [];
for (const m of [seaMat, ...Object.values(zones).flatMap(z => z.mats)]) m.envMap = env0.texture;
scene.traverse(o => { shown.push([o, o.visible]); o.visible = true; });
renderer.setRenderTarget(cubeRT);
const compiled = (async () => renderer.compileAsync?.(scene, camera))()
  .catch(e => { console.warn('compiling ahead failed, compiling as drawn instead', e); })
  .then(() => performance.mark('load: scene compiled'));
renderer.setRenderTarget(null);
for (const [o, v] of shown) o.visible = v; // collected synchronously above: restored before the await, while other modules run
// Openings: the stretches of a shared zone edge a body can walk straight through (free of solids from 0.8 m before the edge to
// 0.8 m past it, no rise taller than a step), found once, while the GPU compiles the programs above. Between places the mood is a function of where you stand near one.
const BAND = 2.5, openings = []; // BAND: metres either side of an opening over which the neighbour's share goes from 0 to a half
{ const zl = Object.values(zones), t0 = performance.now(); let cs, fs; // the solids and floors that reach the strip along the edge being searched: scanning all of them per sample was half a second
  const free = (x, z) => { const f = floorH(x, z, fs); return !cs.some(c => x > c[0] - .05 && x < c[2] + .05 && z > c[1] - .05 && z < c[3] + .05 && c[4] < f + 1.7 && c[5] > f + .35); };
  const through = (ax, at, s) => { let f0; for (let u = -.8; u <= .8 + 1e-6; u += .1) { const [x, z] = ax ? [s, at + u] : [at + u, s], f = floorH(x, z, fs);
    if (!free(x, z) || Math.abs(f - (f0 ?? f)) > .35) return false; f0 = f; } return true; };
  for (const p of zl) for (const q of zl) for (const ax of [0, 1]) { // ax 0: p's east side meets q's west at x = at; ax 1: p's north (high z) meets q's south
    const e1 = p.box[ax ? 3 : 2], e2 = q.box[ax ? 1 : 0], lo = Math.max(p.box[ax ? 0 : 1], q.box[ax ? 0 : 1]), hi = Math.min(p.box[ax ? 2 : 3], q.box[ax ? 2 : 3]);
    if (p === q || Math.abs(e1 - e2) > .7 || hi - lo < .4) continue;
    const at = (e1 + e2) / 2, [x1, x2, z1, z2] = ax ? [lo - .1, hi + .1, at - .9, at + .9] : [at - .9, at + .9, lo - .1, hi + .1]; // every sample lies inside
    cs = colliders.filter(c => c[0] - .05 < x2 && c[2] + .05 > x1 && c[1] - .05 < z2 && c[3] + .05 > z1); fs = flats.filter(f => f[0] <= x2 && f[2] >= x1 && f[1] <= z2 && f[3] >= z1);
    let run = null; const done = () => { if (run && run[1] - run[0] >= .4) openings.push({ p, q, ax, at, lo: run[0], hi: run[1] }); run = null; };
    for (let s = lo; s <= hi + 1e-6; s += .05) if (through(ax, at, s)) run ? run[1] = s : run = [s, s]; else done();
    done();
  }
  for (const z of zl) z.openings = openings.filter(o => o.p === z || o.q === z);
  performance.measure('load: openings', { start: t0 }); // half a second when every sample scanned every solid (tools/test.mjs)
  for (const [i, e] of ends.entries()) { const j = ends.indexOf(e.to); if (j >= 0 && j < i) continue; const o = { p: e.zone, q: e.to.zone, e: [e, e.to] }; o.p.openings.push(o); if (o.q !== o.p) o.q.openings.push(o); } // portals (build.js): an opening each pair
}
const agJob = agZ.length ? await ambientGrid() : null, bnJob = bnZ.length ? await bounceGrid() : null; // workers work them out while the GPU compiles
libBaked.then(() => { if (bnJob) { const t0 = performance.now(); bnJob.send({ pal: agPalette(bnJob.mats), sky: agSky(bnJob.skies) }); performance.measure('load: bounce, colours and skies', { start: t0 }); }
  if (!agJob) return; const t0 = performance.now(); agJob.send(agPalette(agJob.mats)); performance.measure('load: ambient grids, colours', { start: t0 }); }); // the materials' colours, for the bounces, as soon as the library is baked
warmWater(); // its programs went to the GPU before the scene's last ones
await libBaked; // the palette and sky jobs already queued on this promise run before the captures
await checkpoint('loadLighting', 3);
for (const w of ponds) w.visible = false; // a pool's nested renders would reset the active cube face
// Fixture distances and vertex lighting have their own shaders. Run them while the scene's material programs compile.
await bakeFixtures();
for (const z of fixZ) z.afterFix?.();
await compiled; // the probes and plans draw with the scene's material programs
if (agJob) { const t0 = performance.now(), res = await agJob.done; performance.measure('load: ambient grids, waited', { start: t0 });
  agJob.ms = res.map(r => r.ms); agJob.patches = res.reduce((n, r) => n + r.grids.reduce((m, g) => m + g.patches, 0), 0); // for the probes: each worker's [rays and direct light, bounces and gather] ms
  for (const r of res) for (const g of r.grids) { const t = new THREE.DataTexture(g.out, AW, g.rows, THREE.RGBAFormat, THREE.HalfFloatType); renderer.copyTextureToTexture(t, fixRT.texture, null, new THREE.Vector2(0, fixH + g.y0)); t.dispose(); } } // the grids under the fixtures' maps
if (bnJob) { const t0 = performance.now(), res = await bnJob.done; performance.measure('load: bounce, waited', { start: t0 });
  bnJob.ms = res.map(r => r.ms); bnJob.stats = res.flatMap(r => r.grids.map(({ id, patches, sunlit, skyRays, mean, miss }) => ({ id, patches, sunlit, skyRays, mean, miss })));
  if (/[?&]lab/.test(location.search)) bnJob.raw = res.flatMap(r => r.grids); // the light lab's checks read the grids' texels
  for (const r of res) for (const g of r.grids) { const t = new THREE.DataTexture(g.out, AW, g.rows, THREE.RGBAFormat, THREE.HalfFloatType); renderer.copyTextureToTexture(t, fixRT.texture, null, new THREE.Vector2(0, fixH + g.y0)); t.dispose(); } }
bake({ probe: V(-200, 3, -12) }, [seaMat], 1); bakingU.value = 1;
for (let pass = 0; pass < 2; pass++) for (const z of Object.values(zones)) { // second pass picks up the first bounce, including through doorways
  if (z.mats.length) bake(z); // a zone with nothing of its own has nothing to light
  if (z.nook) { const p = z.probe; z.probe = z.nook.probe; bake(z, z.nook.mats, z.nook.k); z.probe = p; } // a roofed corner of an open place: its own materials lit from a probe inside it (an outdoor zone has no ambient grid to shade it)
  if (pass && z.mats.length) for (const w of ponds) w.drawPlan(z); // each pool's plan, the part in this room
  trimLibrary('bake'); trimGeometry('bake'); await breathe();
}
bakingU.value = 0; env0.dispose(); disposeBakeRT(); performance.mark('load: zones baked'); // every material has its bake's now
const zone0 = Object.values(zones).find(z => inR(camera.position.x, camera.position.z, ...z.box)) || zones.bA;
setSky(zone0.sky || 'day'); relight(camera.position, zone0, 1); relight(camera.position, zone0, 1); // the zone you start in
await checkpoint('loadEffects', 4);

export { lights, relight, standIns, bake, zone0, openings, weights, view, agJob, bnJob, agSky };
