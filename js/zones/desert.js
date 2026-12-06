// The sunset arcade: a long still pool down the axis of a monumental sandstone arcade, open at its far end onto an endless desert at
// sunset. Eight pointed transverse arches on square piers, one behind another, a plain ashlar vault between them, tall pointed windows
// in every bay; the far arch frames the sun, half set on the dunes, on the nave's axis. Pale stone decks each side, the water flush to a
// vanishing edge at the far opening. The lift (js/zones/lift.js, stop T) opens on the axis in a deep pointed recess in the near end wall.
// It stands at ground level far out at x 0, z -2400 (local x -8.6..8.6 about the axis, z -1.5..39.8 from the near wall's face), under
// its own sky ('desert'): every pool lies on the one plane WY. The dunes are one mesh to the horizon (skyOnly, lit in sky.js dunes()).
import * as THREE from 'three';
import { WY, zones, defZone, scene } from '../core.js';
import { M, poolMats } from '../mat.js';
import { flats, pools, skyOnly, add, box, solid, fixture, stop } from '../build.js';
import { liftDoor } from '../props/metalwork.js';
import { oliveUrn, daybed } from '../props/garden.js';
import { lantern } from '../props/lights.js';

const PI = Math.PI, AX = 0, Z0 = -2400; // the nave's axis (x) and the near wall's face (z); the nave runs toward +z, the sun ahead
const HW = 5, PD = .8, OW = 6.6, BW = 5.6, SP = 4.5, CR = 11, TOP = 13.2; // pier face, pier half-depth, outer face, bay wall's inner face, arch spring and crown, masonry top
const NF = 8, FZ = k => 3 + 5 * k, ZE = FZ(NF - 1) + PD; // the transverse frames' middles; the far face (38.8)
const PW = 2, PZ = 4, PF = -1.4; // the pool: half-width, near end, floor
const VS = 8.5, VC = 12.1; // the vault between the frames: springs from the bay walls' tops, crown
defZone('dA', { music: 'pool', step: 'stone', amb: { wind: .35, water: .15 }, sky: 'desert', grp: 'dA', k: 1.5, exp: .3, fog: [.5, .32, .2, .00002], tint: [1, .98, .96], sat: .9, bloom: .05,
  shaft: .02, hum: 0, water: 1, air: 1, wet: .7, box: [AX - 8.7, Z0 - 1.6, AX + 8.7, Z0 + ZE + 1.1], probe: [AX, 2, Z0 + 20], band: -99, bandCol: [1, 1, 1], shimmer: .15, caus: .6,
  env: [[AX - BW, PF, Z0], [AX + BW, VC, Z0 + ZE]] });
const z = zones.dA;
poolMats(z); z.tile.color.set(0x3a82a6); // a deep blue glaze: the water reads deep under the sky's reflection
const As = M(z, 'limestone', { uv: [.4, .4], wear: .3, dirt: .3, macro: .22, grime: .1 }); As.color.setRGB(1.12, .98, .84); // honey sandstone ashlar, blocks about 1 x .75 m
const Dk = M(z, 'limestone', { uv: [.6, .6], roughness: .68, dirt: .2, wear: 0, macro: .08, grime: .05 }); Dk.color.setRGB(1.42, 1.34, 1.2); // the decks: big honed pale slabs
const Kb = M(z, 'limestone', { color: 0x3a3632, roughness: .65, wear: 0, dirt: 0 }); // the kerb: a dark band along the water
const T = z.tile, A = (m, g, own) => add(m, g.translate(AX, 0, Z0), own), B = (m, x1, y1, z1, x2, y2, z2) => box(m, AX + x1, y1, Z0 + z1, AX + x2, y2, Z0 + z2);
const S = (x1, y1, z1, x2, y2, z2) => solid(AX + x1, y1, Z0 + z1, AX + x2, y2, Z0 + z2);
// a two-centred pointed arch from (-a, ys) over the crown at yc to (a, ys), n points a side
const arch = (a, ys, yc, n = 24) => { const h = yc - ys, R = (a + h * h / a) / 2, c = R - a, t1 = Math.acos(c / R), p = [];
  for (let i = 0; i <= n; i++) { const t = t1 * i / n; p.push([-(-c + R * Math.cos(t)), ys + R * Math.sin(t)]); }
  for (let i = n - 1; i >= 0; i--) { const t = t1 * i / n; p.push([-c + R * Math.cos(t), ys + R * Math.sin(t)]); } return p; };
const shape = pts => { const s = new THREE.Shape(); pts.forEach(([x, y], i) => i ? s.lineTo(x, y) : s.moveTo(x, y)); return s; };
const ext = (s, d) => new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false });
// an outline open at the bottom (an arch through a wall): the wall [-w, w] x [y0, y1] with the opening's points run in from its foot
const portalWall = (w, y0, y1, open) => shape([[-w, y0], [open[0][0], y0], ...open, [open.at(-1)[0], y0], [w, y0], [w, y1], [-w, y1]]);

// ---------- the platform, the decks, the pool ----------
B(As, -8.6, -2.2, -1.5, -BW, -.2, ZE + 1); B(As, BW, -2.2, -1.5, 8.6, -.2, ZE + 1); // the platform's sides under the bay walls and the ledges outside
B(Dk, -8.6, -.2, -1.5, -OW, 0, ZE + 1); B(Dk, OW, -.2, -1.5, 8.6, 0, ZE + 1); // the ledges outside the windows
B(T, -BW, -1.6, -1.5, BW, -.2, PZ); B(T, -BW, -1.6, PZ, -PW, -.2, ZE); B(T, PW, -1.6, PZ, BW, -.2, ZE); // the masses under the decks: their faces are the basin's walls
B(T, -PW, -1.7, PZ, PW, PF, ZE + .3); // the basin's floor
{ const st = [-.28, -.56, -.84, -1.12]; st.forEach((y, i) => B(T, -PW, PF, PZ + .4 * i, PW, y, PZ + .4 * (i + 1))); // steps down across the near end
  flats.push([AX - PW, Z0 + PZ, AX + PW, Z0 + ZE + .3, (x, zz) => st[Math.floor((zz - Z0 - PZ) / .4)] ?? PF]); }
pools.push([AX - PW, Z0 + PZ, AX + PW, Z0 + ZE + .3, PF, 'dA', ['dA'], [.02, .1, .14]]);
B(Dk, -BW, -.2, -1.5, BW, 0, PZ - .1); B(Dk, -BW, -.2, PZ - .1, -PW - .1, 0, ZE); B(Dk, PW + .1, -.2, PZ - .1, BW, 0, ZE); // the decks
B(Kb, -PW - .1, -.2, PZ - .1, PW + .1, 0, PZ); B(Kb, -PW - .1, -.2, PZ, -PW, 0, ZE); B(Kb, PW, -.2, PZ, PW + .1, 0, ZE); // the kerb round the water
// the vanishing edge: a stone weir across the far end 5 mm under the surface, the water running over it into a dark trough below
B(As, -PW, PF, ZE, PW, WY - .005, ZE + .3); B(As, -PW, -2.2, ZE + .3, PW, -.75, ZE + 1); B(As, -BW, -2.2, ZE, -PW, -.2, ZE + 1); B(As, PW, -2.2, ZE, BW, -.2, ZE + 1);
// the decks end at the far opening: the terrace beyond under the paving
B(Dk, -OW, -.2, ZE, -PW, 0, ZE + 1); B(Dk, PW, -.2, ZE, OW, 0, ZE + 1);

// ---------- the arcade ----------
const opening = arch(HW, SP, CR);
for (let k = 0; k < NF; k++) A(As, ext(portalWall(OW, -.2, TOP, opening), 2 * PD).translate(0, 0, FZ(k) - PD));
for (let k = 0; k < NF; k++) { S(-OW, -.2, FZ(k) - PD, -HW, TOP, FZ(k) + PD); S(HW, -.2, FZ(k) - PD, OW, TOP, FZ(k) + PD); } // the piers
// the bays: the side walls between the piers, a tall pointed window in each (none in the first, by the lift), the vault over them
const win = arch(1, 6.2, 7.9), bays = [[0, FZ(0) - PD]]; for (let k = 1; k < NF; k++) bays.push([FZ(k - 1) + PD, FZ(k) - PD]);
bays.forEach(([a, b], i) => {
  const w = (b - a) / 2, s = shape([[-w, -.2], [w, -.2], [w, VS], [-w, VS]]);
  if (i) s.holes.push(new THREE.Path([[-1, .5], [1, .5], ...win.slice().reverse()].map(([x, y]) => new THREE.Vector2(x, y))));
  for (const sx of [-1, 1]) { const g = ext(s, OW - BW).rotateY(-PI / 2).translate(sx > 0 ? OW : -BW, 0, (a + b) / 2); A(As, g); }
  if (!i) { S(-OW, -.2, a, -BW, VS, b); S(BW, -.2, a, OW, VS, b); }
  else for (const sx of [-1, 1]) { const x1 = sx > 0 ? BW : -OW, x2 = sx > 0 ? OW : -BW, m = (a + b) / 2;
    S(x1, -.2, a, x2, VS, m - 1); S(x1, -.2, m + 1, x2, VS, b); S(x1, -.2, m - 1, x2, .5, m + 1); S(x1, 7.9, m - 1, x2, VS, m + 1);
    S(x1 + (OW - BW) / 2 - .05, .5, m - 1, x1 + (OW - BW) / 2 + .05, 7.9, m + 1); } // the window: its sill, its head, and an unseen pane in the middle of its depth
  // the vault: a half ellipse from the bay walls' tops to the crown, seen from below; its courses run along the curve (own UVs, metres)
  const N = 48, pos = [], uv = [], idx = []; let L = 0;
  for (let j = 0; j <= N; j++) { const t = PI * j / N, x = BW * Math.cos(t), y = VS + (VC - VS) * Math.sin(t);
    if (j) { const t0 = PI * (j - 1) / N; L += Math.hypot(x - BW * Math.cos(t0), y - VS - (VC - VS) * Math.sin(t0)); }
    for (const zz of [a, b]) { pos.push(x, y, zz); uv.push(zz, L); } }
  for (let j = 0; j < N; j++) { const p = 2 * j; idx.push(p, p + 1, p + 2, p + 1, p + 3, p + 2); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  A(As, g, true);
});
B(As, -OW, TOP, -1.5, OW, TOP + .5, ZE); // the roof over it all
for (const sx of [-1, 1]) B(As, sx > 0 ? BW : .01 - OW, VS, 0, sx > 0 ? OW - .01 : -BW, TOP, ZE); // the masonry over the bay walls (hidden behind the vault)

// ---------- the near wall: a deep pointed recess, the lift's doorway at its back ----------
const rec = arch(1.3, 2.9, 4.4);
A(As, ext(portalWall(OW, -.2, TOP, rec), 1.2).translate(0, 0, -1.2));
A(As, ext(portalWall(1.32, -.2, 4.5, [[-.55, 2.25], [.55, 2.25]]), .3).translate(0, 0, -1.5));
S(-OW, -.2, -1.5, -1.3, TOP, 0); S(1.3, -.2, -1.5, OW, TOP, 0); S(-1.3, 2.9, -1.5, 1.3, TOP, 0); S(-1.3, -.2, -1.5, -.55, 2.9, -1.2); S(.55, -.2, -1.5, 1.3, 2.9, -1.2);
stop('T', 'dA', liftDoor(z, AX, 0, Z0 - 1.5, 0));

// ---------- keeping you in: an unseen pane across the far opening, from under the water to the arch ----------
S(-HW, PF - .2, ZE - .05, HW, CR, ZE);

// ---------- light: a warm slot at each pier's head washing the arch, an uplight at its foot; one line of light up each pier's face ----------
const Gl = M(null, 'opalPanel', { emit: [0xffc27a, 2.2] }), Br = M(z, 'brass', { roughness: .4, dirt: .5 });
for (let k = 0; k < NF; k++) for (const sx of [-1, 1]) { fixture(z, AX + sx * (HW - .25), 2.9, Z0 + FZ(k), 7, [0, 2.7, 0]);
  A(Gl, new THREE.BoxGeometry(.03, .09, 1.1).translate(sx * (HW + .012), SP - .2, FZ(k))); // the slot under the springing, let 3 cm into the pier's face
  A(Br, new THREE.CylinderGeometry(.075, .075, .006, 32).translate(sx * (HW - .2), .003, FZ(k))); A(Gl, new THREE.CylinderGeometry(.052, .052, .006, 32).translate(sx * (HW - .2), .0035, FZ(k))); } // the uplight's lens in its brass ring, flush in the deck

// ---------- on the decks, in symmetry: olives in stone urns in the odd bays, daybeds in the even ones (their heads toward the lift),
// a pierced lantern on a stone block at the foot of the second and sixth bays' daybeds ----------
const Bl = M(z, 'limestone', { uv: [.5, .5], wear: .4, roughness: .8 }); Bl.color.setRGB(1.3, 1.15, .95);
bays.forEach(([a, b], i) => { if (!i) return; const m = Z0 + (a + b) / 2;
  for (const sx of [-1, 1]) {
    if (i % 2) oliveUrn(z, AX + sx * 4.55, 0, m, sx * 1.1);
    else { daybed(z, AX + sx * 3.95, 0, m - .3, 0, { throw: i === 4 });
      if (i !== 4) { B(Bl, sx * 4.6 - .22, 0, m - Z0 + 1.15, sx * 4.6 + .22, .42, m - Z0 + 1.59); lantern(z, AX + sx * 4.6, .42, m + 1.37, sx * .3, { power: 3 }); } } } });

// ---------- the desert: dunes from the platform's foot to the horizon ----------
// Heights in the place's own frame (x about the axis, z from the near wall). Soft asymmetric ridges at three sizes, rising with the
// distance from the platform; inside a low valley along the axis ahead their crests stay under the sun's line from the deck, so the
// sun sits half set on the far crests. The mesh: rings round the platform's rectangle, close-set near it, a few km out to the rim.
const hs = (x, y) => { const v = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return v - Math.floor(v); };
const vn = (x, y) => { const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, u = f * f * (3 - 2 * f), w = g * g * (3 - 2 * g);
  return (hs(i, j) * (1 - u) + hs(i + 1, j) * u) * (1 - w) + (hs(i, j + 1) * (1 - u) + hs(i + 1, j + 1) * u) * w; };
const ridge = t => { const f = t - Math.floor(t), g = f < .72 ? f / .72 : (1 - f) / .28; return g * g * (3 - 2 * g); }; // a long windward slope, a short steep lee
const sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const RX = 8.6, RZ1 = -1.5, RZ2 = ZE + 1, CZ = (RZ1 + RZ2) / 2, HZ = (RZ2 - RZ1) / 2, SY = -.8; // the platform's rectangle; the sand at its foot
const SUN = .0155; // the sun's line from the deck's eye: its dir [0, .0155, 1] in sky.js
function dune(x, zz, s) { // s: distance from the platform
  const w = 18 * (vn(x / 140, zz / 140) - .5), w2 = 60 * (vn(x / 500 + 7, zz / 500) - .5);
  const h1 = 8 * ridge((x * .82 + zz * .57 + w) / 70) * (.5 + vn(x / 90 + 3, zz / 90)), h2 = 16 * ridge((x * .9 + zz * .44 + w2) / 260) * (.4 + .8 * vn(x / 400, zz / 400 + 5));
  const h3 = 38 * ridge((x * .95 + zz * .3 + 2 * w2) / 900) * (.5 + .7 * vn(x / 1400 + 9, zz / 1400));
  let h = SY + .25 * (vn(x / 9, zz / 9) - .5) + h1 * sm(6, 45, s) + h2 * sm(50, 420, s) + h3 * sm(250, 1600, s);
  const dz = zz - ZE; if (dz > 0) { const c = 1 - sm(.18, .55, Math.abs(x) / (dz + 30)), cap = 1.2 + SUN * (dz + ZE); h = Math.min(h, h * (1 - c) + Math.min(h, cap) * c); } // the valley toward the sun
  return h; }
{
  const NA = 512, rings = [0]; for (let s = .6; s < 3600; s = s * 1.065 + .6) rings.push(s);
  const corners = [[RX, HZ], [-RX, HZ], [-RX, -HZ], [RX, -HZ]].map(([x, y]) => Math.atan2(y, x));
  const angs = Array.from({ length: NA }, (_, i) => -PI + 2 * PI * i / NA).concat(corners).sort((a, b) => a - b);
  const n = angs.length, pos = new Float32Array(rings.length * n * 3), idx = [];
  rings.forEach((s, r) => angs.forEach((a, i) => { const c = Math.cos(a), sn = Math.sin(a), e = Math.min(RX / Math.abs(c || 1e-9), HZ / Math.abs(sn || 1e-9)); // to the rectangle's edge along a
    const x = (e + s) * c, zz = CZ + (e + s) * sn, last = r === rings.length - 1;
    pos.set([AX + x, last ? Math.max(dune(x, zz, s), 46) : dune(x, zz, s), Z0 + zz], (r * n + i) * 3); }));
  for (let r = 0; r < rings.length - 1; r++) for (let i = 0; i < n; i++) { const a = r * n + i, b = r * n + (i + 1) % n, c = a + n, d = b + n; idx.push(a, b, c, b, d, c); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial()); m.userData.sand = { box: [AX - OW, -2.2, Z0 - 1.5, AX + OW, TOP + .5, Z0 + ZE + 1] }; m.frustumCulled = false;
  scene.add(m); skyOnly.desert.push(m);
}
