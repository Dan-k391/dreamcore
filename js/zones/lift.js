// The lifts: one a shaft, each one cabin 200 m down like every portal room, joined by a portal to the landing doorway of each of its stops (build.js stops; shaft 0: the
// cenote is "C", js/zones/cave.js, the hotel's lift lobby's east doors "L", the oasis "O", js/zones/desert.js; shaft 1: the lobby's west doors "L"; bottom to top). One portal pair a stop, all sharing the cabin's doorway plane; only the pair of the
// floor the cabin stands at is ever live (its doors' open fraction), none while it travels, so drawing, walking, sound, mood and the lamps'
// reach all follow it through build.js live(). Walnut panelling inlaid with brass, a brass handrail round three walls, a dark terrazzo floor
// with a travertine field, a coved ceiling with one warm opal laylight, a floor dial over the door and a button for each stop beside it.
// Imported by level.js after every place that registers a stop.
import * as THREE from 'three';
import { dry, zones, defZone, scene } from '../core.js';
import { M, P, neon } from '../mat.js';
import { add, box, flats, lit, fixture, portal, stops as all, lift, side, across, RoundedBoxGeometry } from '../build.js';
import { liftDoor, lettering } from '../props/metalwork.js';
import { t } from '../i18n.js';
import { movers } from '../taa.js';

const Y = -200, Z0 = 300.2, W = .8, ZB = 301.8, H = 2.7; // the doorway's plane at Z0 (the cabin on +z), the inside 1.6 x 1.5 m, 2.7 m to the ceiling (the doorway is the landings' 2.25 and its dial stands over it)
const OPEN = 1.2, CALL = 3, RIDE = 5, WAIT = 5, ease = u => u * u * (3 - 2 * u);
const targets = []; // every lift's call plates and floor buttons, for lift.aim
let sfxNow = null;
const play = (name, x, y, zz, o) => sfxNow?.play(name, x, y, zz, o);
function cabin(id, CX, stops) { // one lift: its cabin at x CX, serving stops (bottom to top)
const L = { stops };
defZone(id, { music: 'hotel', ...dry, step: 'tile', grp: 'm', k: .9, exp: .34, fog: [.3, .2, .12, .004], bloom: .32, wet: .15, hum: .08, box: [CX - W - .1, Z0, CX + W + .1, ZB + .1], probe: [CX, Y + 1.4, (Z0 + ZB) / 2 + .05], env: [[CX - W, Y, Z0 + .1], [CX + W, Y + H, ZB]] });
const z = zones[id], car = liftDoor(z, CX, Y, Z0, 0, { depth: .1, plate: false });
const rings = [];
{
  const Wn = M(z, 'hardwood', { color: 0x684330 }), Wb = M(z, 'hardwood', { color: 0x83583a, swap: 1 }), Br = M(z, 'brass', { roughness: .28, dirt: .5 });
  const Fd = M(z, 'terrazzo', { color: 0x2a241e }), Tr = M(z, 'travertine', { color: 0xe6d6b8 }), Pl = M(z, 'plaster', { color: 0xe8dcc2 });
  const Iv = M(z, 'opalPanel', { emit: null, color: 0xe8e0cc }), glow = neon(0xffb868, 2.5), Z1 = Z0 + .1;
  box(Fd, CX - 1.2, Y - .2, Z0 - .05, CX + 1.2, Y, ZB + .1); flats.push([CX - 1.2, Z0 - .05, CX + 1.2, ZB + .1, () => Y]);
  box(Pl, CX - 1.2, Y + H, Z0, CX + 1.2, Y + H + .2, ZB + .1);
  box(Wn, CX - W - .1, Y, Z1, CX - W, Y + H, ZB); box(Wn, CX + W, Y, Z1, CX + W + .1, Y + H, ZB); box(Wn, CX - W - .1, Y, ZB, CX + W + .1, Y + H, ZB + .1); // the side and back walls
  box(Wn, CX - 1.18, Y, Z0, CX - .55, Y + H, Z1); box(Wn, CX + .55, Y, Z0, CX + 1.18, Y + H, Z1); box(Wn, CX - .55, Y + 2.25, Z0, CX + .55, Y + H, Z1); // the front wall, deep enough each side for the leaves
  // the floor: a travertine field in a brass frame on dark terrazzo
  const fx = W - .16, f1 = Z1 + .16, f2 = ZB - .16, fl = (m, x1, z1, x2, z2) => add(m, new THREE.PlaneGeometry(x2 - x1, z2 - z1).rotateX(-Math.PI / 2).translate((x1 + x2) / 2, Y + .0015, (z1 + z2) / 2));
  fl(Tr, CX - fx, f1, CX + fx, f2);
  fl(Br, CX - fx - .014, f1 - .014, CX + fx + .014, f1); fl(Br, CX - fx - .014, f2, CX + fx + .014, f2 + .014); fl(Br, CX - fx - .014, f1, CX - fx, f2); fl(Br, CX + fx, f1, CX + fx + .014, f2);
  // the panelling: on each wall a low and a tall raised walnut panel, burr-figured, each framed by a brass inlay; a walnut skirting and a dado rail under the handrail
  const wallRun = (ax, az, bx, bz, nx, nz) => { // a wall face from a to b, the room toward (nx, nz)
    const len = Math.hypot(bx - ax, bz - az), ry = Math.atan2(nx, nz), mx = (ax + bx) / 2, mz = (az + bz) / 2;
    const A = (m, g, own) => add(m, g.rotateY(ry).translate(mx, Y, mz), own);
    A(Wb, new THREE.BoxGeometry(len, .12, .016).translate(0, .06, .008)); // skirting
    A(Wb, new RoundedBoxGeometry(len, .045, .022, 2, .006).translate(0, .87, .011)); // dado rail
    for (const [y1, y2] of [[.16, .8], [1.02, 2.3]]) { const w = len - .2;
      A(Wn, new RoundedBoxGeometry(w, y2 - y1, .024, 3, .008).translate(0, (y1 + y2) / 2, .004)); // raised panel (its face 16 mm proud)
      const IN = (x1, a, x2, b) => A(Br, new THREE.BoxGeometry(x2 - x1, b - a, .003).translate((x1 + x2) / 2, (a + b) / 2, .0175));
      const e = w / 2 - .045; IN(-e, y1 + .045, e, y1 + .055); IN(-e, y2 - .055, e, y2 - .045); IN(-e, y1 + .055, -e + .01, y2 - .055); IN(e - .01, y1 + .055, e, y2 - .055); }
  };
  wallRun(CX - W, Z1, CX - W, ZB, 1, 0); wallRun(CX + W, ZB, CX + W, Z1, -1, 0); wallRun(CX - W, ZB, CX + W, ZB, 0, -1);
  // the front wall's two narrow faces each side of the doorway: a brass-edged walnut field
  for (const s of [-1, 1]) { add(Wb, new THREE.BoxGeometry(.16, .12, .016).translate(CX + s * .72, Y + .06, Z1 + .008)); add(Wb, new RoundedBoxGeometry(.16, .045, .022, 2, .006).translate(CX + s * .72, Y + .87, Z1 + .011)); }
  // the cove round the ceiling: a quarter hollow along each wall, the four meeting in mitres where they cross
  const cv = new THREE.Shape(); cv.moveTo(0, 0); cv.lineTo(0, -.16); cv.absarc(.16, -.16, .16, Math.PI, Math.PI / 2, true); cv.lineTo(0, 0);
  const cove = (len, ry, x, zz) => add(Pl, new THREE.ExtrudeGeometry(cv, { depth: len, bevelEnabled: false, curveSegments: 12 }).translate(0, 0, -len / 2).rotateY(ry).translate(x, Y + H, zz));
  cove(ZB - Z1, 0, CX - W, (Z1 + ZB) / 2); cove(ZB - Z1, Math.PI, CX + W, (Z1 + ZB) / 2); cove(2 * W, Math.PI / 2, CX, ZB); cove(2 * W, -Math.PI / 2, CX, Z1);
  add(Br, new THREE.BoxGeometry(2 * W, .02, .012).translate(CX, Y + H - .17, ZB - .006)); // a brass bead under the cove
  for (const s of [-1, 1]) add(Br, new THREE.BoxGeometry(.012, .02, ZB - Z1).translate(CX + s * (W - .006), Y + H - .17, (Z1 + ZB) / 2));
  add(Br, new THREE.BoxGeometry(2 * W, .02, .012).translate(CX, Y + H - .17, Z1 + .006));
  // the laylight: an opal oval in a stepped brass bezel, set in a moulded plaster ring
  const LZ = (Z1 + ZB) / 2, lathe = (pts, n = 96) => new THREE.LatheGeometry(pts.map(([r, v]) => new THREE.Vector2(r, v)), n);
  add(Pl, lathe([[.3, -.04], [.33, -.038], [.36, -.03], [.39, -.02], [.41, -.008], [.42, .002]]).translate(CX, Y + H - .16, LZ));
  add(Br, lathe([[.285, -.045], [.285, -.056], [.292, -.06], [.302, -.057], [.305, -.048], [.3, -.042]]).translate(CX, Y + H - .16, LZ));
  add(M(null, 'opalPanel'), new THREE.CircleGeometry(.286, 96).rotateX(Math.PI / 2).translate(CX, Y + H - .21, LZ), true);
  add(Pl, new THREE.CircleGeometry(.3, 64).rotateX(Math.PI / 2).translate(CX, Y + H - .2, LZ)); // the plaster above the bezel's lip
  lit(z, CX, Y + H - .26, LZ, 34, [CX, Y, LZ], 1.5, 5, 0xffcf98, 4.5); // reflected no brighter than its opal (opalPanel's emit): as a point it flashed in the brass reveal through the doorway
  fixture(z, CX, Y + 2.2, Z1 + .35, .3); // a soft light on the floor dial over the door, which the cove shades from the laylight
  // the handrail: a brass tube round the back and side walls on turned brackets, its ends returned to the wall
  const R = .1, hy = Y + .92, o = .07, xl = CX - W + o, xr = CX + W - o, zb = ZB - o, ze = Z1 + .32, path = new THREE.CurvePath(), V3 = (a, b) => new THREE.Vector3(a, hy, b);
  const seg = (...p) => path.add(p.length === 2 ? new THREE.LineCurve3(...p) : new THREE.QuadraticBezierCurve3(...p));
  seg(V3(CX - W + .005, ze - o), V3(xl, ze), V3(xl, ze + R)); seg(V3(xl, ze + R), V3(xl, zb - R)); seg(V3(xl, zb - R), V3(xl, zb), V3(xl + R, zb)); seg(V3(xl + R, zb), V3(xr - R, zb));
  seg(V3(xr - R, zb), V3(xr, zb), V3(xr, zb - R)); seg(V3(xr, zb - R), V3(xr, ze + R)); seg(V3(xr, ze + R), V3(xr, ze), V3(CX + W - .005, ze - o));
  add(Br, new THREE.TubeGeometry(path, 240, .019, 16, false), true);
  const bracket = (x, zz, nx, nz) => { const ry = Math.atan2(nx, nz), g = (gg) => add(Br, gg.rotateX(Math.PI / 2).rotateY(ry).translate(x, hy - .05, zz));
    g(lathe([[0, 0], [.024, 0], [.024, .004], [.016, .008], [.008, .012], [.007, .045], [.012, .05], [0, .05]], 24)); }
  for (const zz of [Z1 + .7, ZB - .35]) { bracket(CX - W + .016, zz, 1, 0); bracket(CX + W - .016, zz, -1, 0); }
  for (const xx of [CX - .45, CX + .45]) bracket(xx, ZB - .016, 0, -1);
  // the button panel on the front wall right of the door: a brass plate, a button for each stop (bottom up), its number engraved beside it
  const n = stops.length, ph = .1 + .075 * n, bx = CX + .71, by = 1.15, num = lettering(z, stops.map(s => s.id));
  add(Br, new RoundedBoxGeometry(.15, ph, .012, 2, .004).translate(bx, Y + by + ph / 2 - .05, Z1 + .006));
  for (let i = 0; i < n; i++) { const yy = Y + by + .075 * i, px = bx + .03, [m, q] = num(i, .05, .025);
    add(m, q.translate(bx - .035, yy, Z1 + .0135), true);
    add(Iv, new THREE.CylinderGeometry(.0135, .0135, .008, 32).rotateX(Math.PI / 2).translate(px, yy, Z1 + .016), true);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(.0165, .003, 10, 40).translate(px, yy, Z1 + .0135), Br); ring.castShadow = true; scene.add(ring); ring.userData.br = Br; ring.userData.on = glow;
    rings.push(ring); targets.push({ p: new THREE.Vector3(px, yy, Z1 + .016), cone: .9965, i, cab: true, L }); }
}
// One portal pair a stop, declared at load; each pair's ends share one door state (`door` below), live only at the cabin's floor
const doorOf = stops.map(() => ({ lift: true, f: 0, to: 0, u: 0, meshes: [] }));
const ends = stops.map((s, i) => { const d = s.d; d.labels(stops.map(q => q.id)); if (d.at) targets.push({ p: d.at, cone: .985, i, cab: false, L }); return portal([d.x, d.y, d.zc, d.ry], [CX, Y, Z0, 0], d.w, d.h, doorOf[i], doorOf[i]); }); // [landing end, cabin end] of each stop
car.labels(stops.map(q => q.id));

// ---------- running it ----------
const HOME = Math.max(0, stops.findIndex(s => s.id === 'L')); // it waits at the lobby
const S = { at: HOME, to: HOME, from: HOME, phase: 'idle', t: 0, dur: 0, u: 0, want: 0, hold: 0, called: -1, chosen: -1, pos: HOME, moved: false }; // phase: idle, leave (doors closing to go), travel, arrive
let hum = null;
const doorsAt = i => { const d = stops[i].d; return [[d, d.x, d.y, d.zc], [car, CX, Y, Z0]]; };
function go(i, dur) { S.to = i; S.dur = dur; S.phase = 'leave'; S.want = 0; }
function press(i, cab) {
  const { x, y, z: zz } = targets.find(q => q.L === L && q.i === i && q.cab === cab).p; play('lift.click', x, y, zz, { gain: .7 });
  if (S.phase === 'travel' || S.phase === 'arrive') return; // on its way: the first choice stands
  if (cab) S.chosen = i; else if (i !== S.at) S.called = i;
  if (i === S.at) { S.phase = 'idle'; S.want = 1; S.hold = 0; S.chosen = S.called = -1; } // here already: the doors open (or stay open)
  else if (S.phase === 'idle') go(i, cab ? RIDE : CALL);
}
for (const m of [...car.meshes, ...stops.flatMap(s => s.d.meshes), ...rings]) movers.add(m); // doors, dials, call buttons and floor rings: marked for the temporal pass when they move or light (js/taa.js)
L.reset = () => { hum?.stop(); hum = null; Object.assign(S, { at: HOME, to: HOME, from: HOME, phase: 'idle', t: 0, u: 0, want: 0, hold: 0, called: -1, chosen: -1, pos: HOME, dirWas: -1 }); for (const s of stops) s.d.set(0); car.set(0); };
L.press = press; L.S = S;
L.state = () => ({ at: stops[S.at].id, to: stops[S.to].id, phase: S.phase, open: +ease(S.u).toFixed(3) });
L.step = (dt, p, reshade, sfx) => { // returns the eye's settle
  const [le, ce] = ends[S.at], insideCab = p.x > CX - 1.2 && p.x < CX + 1.2 && p.z > Z0 && p.z < ZB + .1 && p.y < Y + 3 && p.y > Y;
  const inWay = [le, ce].some(e => { const s = side(e, p.x, p.z); return s > -.35 && s < (e === le ? stops[S.at].d.depth : .1) + .55 && Math.abs(across(e, p.x, p.z)) < .55 + .35; });
  if (S.phase === 'idle' && S.want && S.u >= 1) { const s = side(le, p.x, p.z), near = s > -.3 && s < 2 && Math.abs(across(le, p.x, p.z)) < 1.2; S.hold = near || inWay ? 0 : S.hold + dt; if (S.hold > WAIT) S.want = 0; }
  const want = S.want || inWay && S.u > 0 ? 1 : 0, u0 = S.u; // never closing on the body: a body in the doorway opens them again
  S.u = Math.max(0, Math.min(1, S.u + (want ? dt : -dt) / OPEN));
  if (S.u !== u0) { if (S.dirWas !== want) { S.dirWas = want; for (const [, x, y, zz] of doorsAt(S.at)) play(want ? 'lift.open' : 'lift.close', x, y + 1.1, zz); }
    const f = ease(S.u); stops[S.at].d.set(f); car.set(f); for (const [, x, y, zz] of doorsAt(S.at)) reshade?.(x, y + 1.1, zz, 1.6); }
  else S.dirWas = -1;
  if (S.phase === 'leave' && S.u === 0) { S.phase = 'travel'; S.t = 0; S.from = S.at; hum = insideCab ? sfx?.loop('liftHum', CX, Y + 1.3, (Z0 + ZB) / 2, 1) : null; }
  let dy = 0;
  if (S.phase === 'travel') { S.t += dt; const k = Math.min(1, S.t / S.dur), e = k < .5 ? 2 * k * k : 1 - 2 * (1 - k) * (1 - k); S.pos = S.from + (S.to - S.from) * e;
    if (insideCab) dy = .004 * (Math.exp(-(((S.t - .25) / .12) ** 2)) - Math.exp(-(((S.t - S.dur + .15) / .12) ** 2))); // a few millimetres of settle as it starts and stops
    if (k >= 1) { S.at = S.to; S.phase = 'arrive'; S.t = 0; hum?.stop(); hum = null; for (const [d, x, y, zz] of doorsAt(S.at)) play('lift.chime', x, y + 2.4, zz, { gain: d === car ? .8 : 1 }); } }
  else if (S.phase === 'arrive') { S.t += dt; if (S.t > .9) { S.phase = 'idle'; S.want = 1; S.hold = 0; S.called = S.chosen = -1; } }
  // what the rest of the game reads: each pair's door state (build.js live, gap; lights.js), the dials, the call lights and the rings
  for (let i = 0; i < stops.length; i++) { const here = i === S.at && S.phase !== 'travel', q = doorOf[i];
    q.f = here ? ease(S.u) : 0; q.u = here ? S.u : 0; q.to = here && (S.want || S.phase === 'arrive') ? 1 : 0;
    stops[i].d.needle(S.phase === 'travel' ? S.pos : S.at); stops[i].d.call(S.called === i); rings[i].material = S.chosen === i ? rings[i].userData.on : rings[i].userData.br; }
  car.needle(S.phase === 'travel' ? S.pos : S.at); return dy;
};
return L;
}
// One lift a shaft (build.js stop()'s shaft): 0 the hotel lobby's east doors, its cabin lC at x 420; 1 its west doors, cabin lD at x 480
const cars = ['lC', 'lD'].map((id, n) => cabin(id, 420 + 60 * n, all.filter(s => s.shaft === n)));
lift.aim = (p, f, reach) => { let best = null, bc = 0; // the call plate or floor button looked at within reach, nearest the middle of the view
  for (const q of targets) { const dx = q.p.x - p.x, dy = q.p.y - p.y, dz = q.p.z - p.z, r = Math.hypot(dx, dy, dz); if (r > reach || r < .05) continue;
    const c = (dx * f.x + dy * f.y + dz * f.z) / r; if (c > q.cone && c > bc) { bc = c; best = q; } }
  return best && (best.use ??= () => best.L.press(best.i, best.cab), best.tip ??= () => best.cab ? t('floor').replace('%', t(best.L.stops[best.i].name)) : t('call'), best);
};
lift.cars = cars;
lift.press = cars[0].press; lift.state = cars[0].state; // for the tests: as E on stop i's call plate (cab false) or its button in the cabin, the east lift; the others are lift.cars[n]
lift.reset = () => { for (const c of cars) c.reset(); lift.dy = 0; };
lift.step = (dt, p, reshade, sfx) => { sfxNow = sfx; lift.dy = cars.reduce((a, c) => a + c.step(dt, p, reshade, sfx), 0); };
const liftState = cars[0].S;
export { liftState };
