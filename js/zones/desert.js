// The oasis at golden hour: a hollow among high dunes, a spring pool ringed by date palms, and a rammed-earth rest house raised on a pale
// stone plinth, whose deep shaded veranda looks down over the water. The lift (js/zones/lift.js, stop T) opens in the middle of the house's
// back wall; from its door you look out between the veranda's posts, down a broad stair and a short flagstone path to a stone landing on
// the pool's near shore. It stands far out at x 0, z -2400, under its own sky ('oasis'): the pool lies on the one plane WY. Local frame: x
// across (+x is the left seen from the door), z forward from the back wall's face. The walkable sand is one height function, ground(),
// drawn by one mesh and walked on as a flat; the dunes past 92 m and the far ranges and mesas to the horizon are one skyOnly mesh lit in
// sky.js dunes().
import * as THREE from 'three';
import { WY, zones, defZone, scene } from '../core.js';
import { M, tileFX } from '../mat.js';
import { flats, pools, skyOnly, add, box, block, solid, round, turned, stop, fixture, boxUV, RoundedBoxGeometry } from '../build.js';
import { liftDoor } from '../props/metalwork.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { daybed, datePalms, spring, timber, rng } from '../props/garden.js';
import { lantern } from '../props/lights.js';

const PI = Math.PI, AX = 0, DZ = -2401.5, F0 = DZ + .3; // the lift's doorway plane; the back wall's face (local z 0)
// the veranda's floor, 1.4 m over the sand; the house's half-width, walls' thickness, the veranda's depth, the roof's underside at the back
// wall (3.2 m clear) and at the front beam (3.6 m: a lean-to rising toward the view), the walls' top (the parapet's); the pool's middle
// (local z) and half axes: its near shore 6 m from the stair's foot
const FL = 1.52, HW = 7, WT = .6, VD = 4.2, CH = FL + 3.2, CF = FL + 3.6, WH = CF + 1, PCZ = 18.5, PA = 12, PB = 7.5;
const SL = Math.atan2(CF - CH, VD - .55), rise = zl => (CF - CH) * zl / (VD - .55); // the roof's slope; how far it has risen over the back wall's line at zl
const RS = .16, RT = .35, NS = 8, SW = 3.4, SZ = VD + NS * RT; // the stair: risers, treads, the treads below the floor (nine risers), its half width, its foot (local z)
defZone('dA', { music: 'pool', step: 'gravel', amb: { wind: .3, water: .1 }, sky: 'oasis', grp: 'dA', curve: 'neutral', lampBase: 'neutral', white: 0, k: 1.6, exp: .4, fog: [.95, .72, .5, .0012], bloom: .06,
  shaft: 0, hum: 0, water: 1, air: 1, wet: .2, box: [AX - 33, DZ - .1, AX + 33, F0 + 56], probe: [AX, 2, F0 + 12], band: -99, bandCol: [1, 1, 1], shimmer: .25, caus: 1,
  nook: { probe: new THREE.Vector3(AX, FL + 1.6, F0 + 2.2), k: .6, mats: [] } }); // the veranda's own materials take their ambient from under its roof
const z = zones.dA;
const B = (m, x1, y1, z1, x2, y2, z2) => box(m, AX + x1, y1, F0 + z1, AX + x2, y2, F0 + z2), Bk = (m, x1, y1, z1, x2, y2, z2) => block(m, AX + x1, y1, F0 + z1, AX + x2, y2, F0 + z2);
const S = (x1, y1, z1, x2, y2, z2) => solid(AX + x1, y1, F0 + z1, AX + x2, y2, F0 + z2);
const A = (m, g, own) => add(m, g.translate(AX, 0, F0), own);
// each stone its own tone: a colour on every vertex (the materials made with vertexColors), warm or cool by a few per cent
// and its own stretch of the set: UVs in metres by the face's axis, shifted at random (a box's own 0-1 UVs gave every stone the same face)
const tone = (g, R, k0 = .84, k1 = .22) => { const k = k0 + k1 * R(), w = .07 * (R() - .5), n = g.attributes.position.count, c = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) c.set([k * (1 + w), k, k * (1 - 1.3 * w)], i * 3); g.setAttribute('color', new THREE.BufferAttribute(c, 3));
  boxUV(g); const uv = g.attributes.uv, ou = R() * 40, ov = R() * 40; for (let i = 0; i < n; i++) uv.setXY(i, uv.getX(i) + ou, uv.getY(i) + ov); return g; };
// a stone settled a little out of true: tipped a few mm over its length, sunk or proud by a few mm
const settle = (g, R) => g.rotateX((R() - .5) * .008).rotateZ((R() - .5) * .008).translate(0, (R() - .5) * .006, 0);
const RB = (w, h, d, r = .015) => new RoundedBoxGeometry(w, h, d, 2, r);

// ---------- the ground ----------
const hs = (x, y) => { const v = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return v - Math.floor(v); };
const vn = (x, y) => { const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, u = f * f * (3 - 2 * f), w = g * g * (3 - 2 * g);
  return (hs(i, j) * (1 - u) + hs(i + 1, j) * u) * (1 - w) + (hs(i, j + 1) * (1 - u) + hs(i + 1, j + 1) * u) * w; };
const sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
// a dune across the wind, t in periods of P metres: a long windward slope (straight, a little concave at its foot) to a knife-edge crest, then
// a straight slip face at the angle of repose (tan .65) easing into its toe; H its height
const dune = (t, H, P) => { const s = (t - Math.floor(t)) * P, Ls = Math.min(H / .65, P * .45), Lw = P - Ls;
  if (s < Lw) return H * (s / Lw) ** 1.3; const u = (P - s) / Ls; return H * (u < .15 ? u * u / .3 : u - .075) / .925; };
// the pool's outline, metres from its edge (under 0 inside): an oval about 24 x 15 m, its shore wandering a little
const edge = (x, zl) => { const u = x / PA, w = (zl - PCZ) / PB, q = Math.hypot(u, w), a = Math.atan2(u, w); if (q < 1e-6) return -PB; // the middle itself (0 / 0 gave 0: the sand's centre vertex at the water's level, a spike in the pool)
  const qq = q / (1 + .045 * Math.sin(2 * a + 1.9) + .03 * Math.sin(3 * a - .4) + .02 * Math.sin(5 * a + 2.2));
  return (qq - 1) * q / Math.max(Math.hypot(u / PA, w / PB), 1e-3); };
let NZ = PCZ - PB; while (edge(0, NZ - .01) < 0) NZ -= .01; while (edge(0, NZ) > 0) NZ += .01; // the near shore on the axis: the landing's front
const LZ = NZ - 2.4; // the landing's back edge, where the path meets it
const SUN = new THREE.Vector3(-.8203, .2079, .5327).normalize().toArray(), DPH = .95, SUNA = Math.atan2(-.8203, .5327); // the sun's azimuth from ahead (sky.js oasis): the dunes that side stay low, so their shadows end at the hollow's rim
function ground(x, zl) { // the sand's height at local (x, zl)
  const r = Math.hypot(x, zl - PCZ), th = Math.atan2(x, zl - PCZ);
  let h = .08 + .1 * (vn(x / 7 + 3, zl / 7) - .5) + .05 * (vn(x / 2.5, zl / 2.5 + 7) - .5); // the hollow's floor, level to within 15 cm
  const sad = Math.exp(-((th / .42) ** 2)) * (1 - sm(150, 260, r)), sun = Math.exp(-(((th - SUNA) / .7) ** 2)) * (1 - sm(120, 200, r)); // a low saddle ahead; lower crests toward the sun
  const w = 16 * (vn(x / 60 + 4, zl / 60) - .5) + 7 * (vn(x / 23 + 1, zl / 23 + 8) - .5); // the crests' meander
  const rise = 1.1 * sm(21, 29, r) + 3 * sm(29, 60, r); // the hollow's rim: a gentle rise to the unseen barrier at 28.6 m, then the dunes' feet
  // the dunes: crests across a wind from the sun's side, so each splits into a lit windward face and a slip face in shade; 11-20 m high
  const rid = dune((x * .9 + zl * .44 + w) / 85 + DPH, 10 + 9 * vn(x / 70 + 2, zl / 70), 85) * sm(29, 44, r);
  h += (rise + rid) * (1 - .7 * sad) * (1 - .75 * sun);
  const hx = Math.max(Math.abs(x) - HW - .3, 0), hz = Math.max(-WT - .3 - zl, zl - SZ - 1, 0); h *= sm(0, 4, Math.hypot(hx, hz)); // level sand round the house and its stair
  // sand drifted against the plinth's foot (none in front of the stair), and over the path's margins in tongues
  const dP = Math.hypot(Math.max(Math.abs(x) - HW - .25, 0), Math.max(-WT - .25 - zl, zl - VD - .15, 0));
  h += .32 * (1 - sm(0, 1.5 + .6 * vn(x / 2, zl / 2), dP)) * sm(SW + .7, SW + 1.8, Math.abs(x));
  h += .07 * sm(2.95, 3.4, Math.abs(x)) * (1 - sm(3.6, 4.5, Math.abs(x))) * sm(.35, .75, vn(x / 1.3 + 4, zl / 1.1)) * sm(SZ + .3, SZ + 1, zl) * (1 - sm(LZ - .5, LZ, zl));
  h += .16 * (1 - sm(0, .9 + .5 * vn(x / 1.5, zl / 1.5 + 3), Math.abs(x) - 3.4)) * sm(LZ - .6, LZ + .4, zl) * sm(3.39, 3.42, Math.abs(x)); // and against the landing's sides
  const d = edge(x, zl), sh = d >= 0 ? WY + .16 * sm(0, 1.8, d) : WY - 1.6 * sm(0, 3.4, -d), k = sm(1.4, 3.6, d); // the pool: a sand beach shelving to 1.6 m
  return sh * (1 - k) + h * k;
}
// the walkable sand: the same function, everywhere inside the barrier (the house's floors, steps, flags and landing are solids standing on it)
flats.push([AX - 32, F0 - 6, AX + 32, F0 + 56, (x, zz) => ground(x - AX, zz - F0)]);
flats.push([AX - HW + WT, F0 - WT, AX + HW - WT, F0 + VD - .02, () => FL]); // the veranda's floor (a later flat overrides the sand)
// the mesh: rings round the pool's middle, 30 cm apart to 30 m (the walk), then widening to 92 m; damp sand darker in a band above the water.
// Its UVs (metres) bent by two scales of slow noise, so the 2 m ripple set wanders in direction and spacing and never shows its tile
const Sd = tileFX(M(z, 'sand', { vertexColors: true, macro: .25, grime: 0 }), z); Sd.color.setRGB(1.86, 1.3, .6); // the pool's light falls on it (water.js); desert sand, golden ochre, never cream
const ruv = (x, zl) => [x + 2.2 * (vn(x / 17 + 5, zl / 17) - .5) + .8 * (vn(x / 5.5 + 9, zl / 5.5 + 2) - .5) + .25 * (vn(x / 1.9, zl / 1.9 + 4) - .5),
  zl + 2.6 * (vn(x / 14 + 1, zl / 14 + 6) - .5) + .9 * (vn(x / 4.5 + 3, zl / 4.5 + 8) - .5) + .3 * (vn(x / 1.7 + 6, zl / 1.7) - .5)];
{ const rings = [0]; for (let s = .3; s < 30; s += .3) rings.push(s); for (let s = 30; s < 92; s *= 1.035) rings.push(s); rings.push(92);
  const NA = 512, pos = [], col = [], uv = [], idx = [];
  for (const s of rings) for (let i = 0; i < NA; i++) { const a = 2 * PI * i / NA, x = s * Math.sin(a), zl = PCZ + s * Math.cos(a), d = edge(x, zl);
    const damp = .28 * sm(-.5, .05, d) * (1 - sm(.3, 1.8, d)); pos.push(AX + x, ground(x, zl), F0 + zl); col.push(1 - damp, 1 - damp * 1.1, 1 - damp * 1.25); uv.push(...ruv(x, zl)); }
  for (let r = 0; r < rings.length - 1; r++) for (let i = 0; i < NA; i++) { const a = r * NA + i, b = r * NA + (i + 1) % NA, c = a + NA, e = b + NA; idx.push(a, c, b, b, c, e); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  // the faces turned full to the low sun take four times the light the floor does: there the sand is a little deeper ochre, so they glow
  // gold at the top of the curve instead of clipping to cream (the floor and the lee faces as they were)
  const nr = g.attributes.normal, cl = g.attributes.color; for (let i = 0; i < nr.count; i++) { const f = sm(.25, .85, nr.getX(i) * SUN[0] + nr.getY(i) * SUN[1] + nr.getZ(i) * SUN[2]);
    cl.setXYZ(i, cl.getX(i) * (1 - .48 * f), cl.getY(i) * (1 - .57 * f), cl.getZ(i) * (1 - .7 * f)); }
  add(Sd, g, true); }
pools.push([AX - PA - .8, F0 + PCZ - PB - .8, AX + PA + .8, F0 + PCZ + PB + .8, WY - 1.62, 'dA', ['dA']]);

// ---------- the unseen barrier: a ring 28.6 m round the pool's middle where the slopes steepen, closed along the back wall's line ----------
{ const R = 28.6, t1 = Math.acos(-(PCZ + WT) / R), n = 64;
  for (let i = 0; i < n; i++) { const a0 = -t1 + 2 * t1 * i / n, a1 = a0 + 2 * t1 / n, am = (a0 + a1) / 2, hl = R * Math.sin(t1 / n) + .1;
    turned(AX + R * Math.sin(am), F0 + PCZ + R * Math.cos(am), hl, .05, am, -3, 40); }
  const xe = R * Math.sin(t1) + .2; for (const s of [-1, 1]) solid(AX + Math.min(s * HW, s * xe), -3, F0 - WT - .05, AX + Math.max(s * HW, s * xe), 40, F0 - WT + .05); }

// ---------- the rest house: a dressed stone plinth, rammed-earth walls, a deep veranda on timber posts ----------
const Eo = M(z, 'rammedEarth', { macro: .2, color: 0xe6ceb0 }), Ei = M(z, 'rammedEarth', { macro: .2, color: 0xe6ceb0, nook: 1 }); // the walls outside, and their faces under the roof (lit from under it)
const DU = { wear: .7, edgeCol: [.6, .48, .33] }; // the stones' arrises softly worn and dusted with sand, never a bright bevel line
const Ps = M(z, 'flagstone', { vertexColors: true, color: 0xd8c09c, ...DU }), Fl = M(z, 'flagstone', { vertexColors: true, color: 0xe6d8c0, nook: 1, wear: .6, edgeCol: [.5, .44, .36] }); // pale stone in the sun; the veranda's flags
const Pf = M(z, 'flagstone', { vertexColors: true, ...DU }); Pf.color.setRGB(1.2, 1.06, .7); // the apron's and landing's flags: lying flat they take little of the low sun and much blue sky, so warmer to read as the plinth's stone (as the sand is)
const Cp = M(z, 'flagstone', { color: 0xcdb592, ...DU }), Jt = M(z, 'sand', { color: 0xc8a878, nook: 1 }), Js = M(z, 'sand', { color: 0xe0b070 }); // copings, pads; the sand in the floor's and the landing's joints
const Cw = M(z, 'stoneWall', { tri: 1, color: 0xe0c49a, wear: .6, edgeCol: [.6, .48, .33] }); // the stair's cheeks: coursed dressed blocks // copings, pads, cheeks; the sand in the floor's joints
const Tb = M(z, 'weatheredWood', { color: 0xa08468, nook: 1 }), To = M(z, 'weatheredWood', { color: 0xa08468 }), Rd = M(z, 'reedMat', { nook: 1 });
const R = rng(11);
// the plinth: four courses of dressed blocks, each set back 2.5 cm on the one below (the batter), their joints staggered; a coping
// of long stones round its top, 6 cm proud, the stair's top step
{ const C = [[-.3, .2], [.2, .58], [.58, .98], [.98, FL - .12]];
  C.forEach(([y1, y2], k) => { const o = .25 - .025 * k, xo = HW + o, zf = VD + o - .2, zb = -WT - o; // this course's outer faces
    const row = (a, b, put) => { for (let u = a; u < b - .05;) { let L = .75 + .6 * R(); if (b - u - L < .5) L = b - u; put(u, Math.min(u + L, b)); u += L; } };
    row(-xo, xo, (u1, u2) => A(Ps, tone(RB(u2 - u1 - .012, y2 - y1 - .012, .5).translate((u1 + u2) / 2, (y1 + y2) / 2, zf - .25), R))); // the front
    for (const s of [-1, 1]) row(zb, zf - .5, (u1, u2) => A(Ps, tone(RB(.5, y2 - y1 - .012, u2 - u1 - .012).translate(s * (xo - .25), (y1 + y2) / 2, (u1 + u2) / 2), R))); // the sides
    Bk(Cp, -xo, y1, zb, xo, y2, zb + .5); }); // the back (never seen)
  S(-HW - .25, -.3, -WT - .25, HW + .25, FL - .12, VD + .05); Bk(Cp, -HW - .1, -.3, -WT, HW + .1, FL - .12, VD - .1); // the core
  const cop = (x1, z1, x2, z2, along) => { const n = Math.max(1, Math.round((along ? x2 - x1 : z2 - z1) / 1.2)); for (let i = 0; i < n; i++) {
    const [a, b] = along ? [x1 + (x2 - x1) * i / n, x1 + (x2 - x1) * (i + 1) / n] : [z1 + (z2 - z1) * i / n, z1 + (z2 - z1) * (i + 1) / n];
    A(Ps, tone(along ? RB(b - a - .01, .12, z2 - z1).translate((a + b) / 2, FL - .06, (z1 + z2) / 2) : RB(x2 - x1, .12, b - a - .01).translate((x1 + x2) / 2, FL - .06, (a + b) / 2), R, .9, .14)); } };
  cop(-HW - .16, VD - .35, HW + .16, VD + .06, true); for (const s of [-1, 1]) cop(Math.min(s * (HW - WT), s * (HW + .16)), -WT - .16, Math.max(s * (HW - WT), s * (HW + .16)), VD - .35, false);
  cop(-HW + WT, -WT - .16, HW - WT, 0, true); S(-HW - .16, FL - .12, -WT - .16, HW + .16, FL, VD + .06); }
// the veranda's floor: pale honed flags in rows of mixed depth, each of its own length and tone, on a bed of sand that shows in the joints
{ let zz = 0; while (zz < VD - .36) { let d = .55 + .4 * R(); if (VD - .35 - zz - d < .4) d = VD - .35 - zz;
    for (let x = -HW + WT; x < HW - WT - .02;) { let w = .6 + .7 * R(); if (HW - WT - x - w < .45) w = HW - WT - x;
      A(Fl, tone(RB(w - .014, .1, d - .014, .012).translate(x + w / 2, FL - .05 + .003 * (R() - .5), zz + d / 2), R, .74 + .1 * (1 - sm(.6, 2.4, Math.abs(x + w / 2))), .36)); x += w; } // each flag its own tone, wide apart; a paler, smoother worn way down the middle from the lift to the stair
    zz += d; }
  Bk(Jt, -HW + WT, FL - .1, 0, HW - WT, FL - .012, VD - .35); }
// the stair: nine risers of 16 cm and treads of 35 cm, the full width of the three middle bays, each step three long stones on a core;
// a stone cheek each side, its top falling with the flight
for (let i = 1; i <= NS; i++) { const y = FL - i * RS, z1 = VD + (i - 1) * RT, z2 = z1 + RT;
  for (let j = 0; j < 3; j++) { const x1 = -SW + 2 * SW * j / 3, x2 = x1 + 2 * SW / 3; A(Ps, tone(RB(x2 - x1 - .012, .22, RT + .05, .02).translate((x1 + x2) / 2, y - .11, z1 + (RT - .05) / 2), R)); }
  Bk(Cp, -SW + .02, -.3, z1, SW - .02, y - .2, z2 - .02); S(-SW, -.3, z1, SW, y, z2); }
const cheekTop = zl => FL + .45 - RS * NS * Math.min(1, Math.max(0, (zl - VD) / (SZ - VD))); // falling with the flight from the parapet to 45 cm over the last tread
for (const s of [-1, 1]) { const x1 = Math.min(s * SW, s * (SW + .42)), x2 = Math.max(s * SW, s * (SW + .42));
  const g = new THREE.BoxGeometry(x2 - x1, 1, SZ + .1 - VD + .3).translate((x1 + x2) / 2, .5, (VD - .3 + SZ + .1) / 2), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) > .5 ? cheekTop(Math.max(p.getZ(i), VD)) : -.3);
  g.computeVertexNormals(); A(Cw, g);
  const c = new THREE.BoxGeometry(x2 - x1 + .06, .08, SZ + .13 - VD + .3).translate((x1 + x2) / 2, 0, (VD - .3 + SZ + .13) / 2), q = c.attributes.position; // its coping, sloped
  for (let i = 0; i < q.count; i++) q.setY(i, cheekTop(Math.max(Math.min(q.getZ(i), SZ + .1), VD)) + (q.getY(i) > 0 ? .07 : -.01));
  c.computeVertexNormals(); A(Cp, boxUV(c));
  for (let i = 0; i <= NS; i++) { const za = VD - .3 + i * RT, zb = Math.min(za + RT, SZ + .1); S(x1, -.3, za, x2, cheekTop(za) + .07, zb); } }
// a low parapet on the plinth's edge from each cheek to the side wall, a stone coping on it
for (const s of [-1, 1]) { const x1 = Math.min(s * (SW + .42), s * (HW - WT)), x2 = Math.max(s * (SW + .42), s * (HW - WT));
  B(Ei, x1, FL, VD - .32, x2, FL + .38, VD); A(Cp, RB(x2 - x1, .08, .38, .012).translate((x1 + x2) / 2, FL + .42, VD - .15)); S(x1, FL, VD - .34, x2, FL + .46, VD + .04); }
// the walls: the back wall's outer half full width, its inner half (under the roof) between the side walls, both cut by the lift's doorway
// (1.1 x 2.25 m); rising past the roof to a parapet
for (const [m, z1, z2, x1] of [[Eo, -WT, -.28, -HW], [Ei, -.3, 0, -HW + WT]]) { const x2 = -x1;
  B(m, x1, FL, z1, -.55, WH, z2); B(m, .55, FL, z1, x2, WH, z2); B(m, -.55, FL + 2.25, z1, .55, WH, z2); }
for (const s of [-1, 1]) { const xo = s * HW, xi = s * (HW - WT), xm = s * (HW - .28); // the side walls: outer half, inner half (overlapping 2 cm, no face shared), the front end
  B(Eo, Math.min(xo, xm), FL, -.3, Math.max(xo, xm), WH, VD); B(Ei, Math.min(xi, s * (HW - .3)), FL, 0, Math.max(xi, s * (HW - .3)), WH, VD - .3); B(Eo, Math.min(xi, s * (HW - .27)), FL, VD - .3, Math.max(xi, s * (HW - .27)), WH, VD); }
// the roof: four squared posts on stone pads, a carved bracket on each carrying the front beam; a ledger on the back wall; squared rafters
// from it over the beam, their ends out past the eaves; a reed mat on them; a rammed-earth roof, its front a parapet over the eaves; stone copings
const PX = [-4.35, -2.3, 2.3, 4.35], PZ = VD - .55;
const corbel = new THREE.Shape(); corbel.moveTo(-.5, 0); corbel.lineTo(.5, 0); corbel.lineTo(.5, -.09); corbel.quadraticCurveTo(.47, -.13, .4, -.13);
corbel.quadraticCurveTo(.28, -.13, .26, -.2); corbel.quadraticCurveTo(.24, -.3, .15, -.3); corbel.lineTo(-.15, -.3); corbel.quadraticCurveTo(-.24, -.3, -.26, -.2);
corbel.quadraticCurveTo(-.28, -.13, -.4, -.13); corbel.quadraticCurveTo(-.47, -.13, -.5, -.09); corbel.lineTo(-.5, 0);
const corbelG = new THREE.ExtrudeGeometry(corbel, { depth: .24, bevelEnabled: true, bevelThickness: .01, bevelSize: .008, bevelSegments: 2, curveSegments: 8 }).translate(0, 0, -.12);
for (const px of PX) { A(Tb, timber(.3, CF - .3 - FL - .1, .3, R, 'y', .025).translate(px, (CF - .3 + FL + .1) / 2, PZ), true);
  A(Cp, RB(.46, .1, .46, .02).translate(px, FL + .05, PZ)); A(Tb, corbelG.clone().translate(px, CF, PZ));
  round(AX + px, F0 + PZ, .2, FL, CF); }
A(Tb, timber(2 * HW - .2, .32, .3, R, 'x', .02).translate(0, CF + .16, PZ), true); // the front beam
A(Tb, timber(2 * (HW - WT), .2, .18, R, 'x', .015).translate(0, CH + .22, .09), true); // the ledger on the back wall
// the light the sunlit floor, stair and sand throw up under the roof (the zone's own bounce darkened this open site's shade): two warm
// washes low over the front of the floor, aimed up and back at the ceiling
for (const s of [-1, 1]) fixture(z, AX + s * 3.3, FL + .25, F0 + VD - .5, 90, [2.6, 0, 0], new THREE.Color(1, .74, .45), { dir: [0, 1, -.5], cone: 1.25, p: 1, back: 0 });
const RL = (VD + 1.05) / Math.cos(SL), RZ = (VD + .75 - .3) / 2; // the rafters' length along the slope, their middle
for (let i = 0; i < 22; i++) { const x = -HW + WT + .3 + i * (2 * (HW - WT) - .6) / 21; A(To, timber(.11, .14, RL, R, 'z', .012).rotateX(-SL).translate(x, CH + .39 + rise(RZ), RZ), true); }
{ const w = 2 * (HW - WT), L = (VD + .42) / Math.cos(SL), zm = (VD + .4 - .02) / 2, g = new THREE.BoxGeometry(w, .03, L), uv = g.attributes.uv; // the reed mat, its reeds across the rafters
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * w, uv.getY(i) * L);
  A(Rd, g.rotateX(-SL).translate(0, CH + .475 + rise(zm), zm));
  A(Eo, new THREE.BoxGeometry(w, .36, L).rotateX(-SL).translate(0, CH + .67 + rise(zm), zm)); } // the roof
B(Eo, -HW, CF + .49, VD, HW, WH, VD + .4); // its front edge rising to the parapet
const cp = (x1, z1, x2, z2) => A(Cp, RB(x2 - x1, .08, z2 - z1, .012).translate((x1 + x2) / 2, WH + .04, (z1 + z2) / 2));
cp(-HW - .05, VD - .05, HW + .05, VD + .45); for (const s of [-1, 1]) cp(Math.min(s * (HW - WT - .05), s * (HW + .05)), -WT - .05, Math.max(s * (HW - WT - .05), s * (HW + .05)), VD - .05); cp(-HW + WT + .05, -WT - .05, HW - WT - .05, .05);
// ---------- the lift's doorway ----------
stop('T', 'dA', liftDoor(z, AX, FL, DZ, 0));

// ---------- the path, the landing and its steps into the water ----------
// the path: a short broad apron of large irregular flags, as wide as the landing (a cell each round points about 85 cm apart), softly worn, their joints in sand, the sand drifting over their margins
{ const x0 = -3.4, x1 = 3.4, z0 = SZ + .02, z1 = LZ - .02, pts = [], P = .85;
  for (let i = 0; i * P < x1 - x0 + P; i++) for (let j = 0; j * P < z1 - z0 + P; j++) pts.push([x0 + (i + .5) * P + .5 * P * (R() - .5), z0 + (j + .5) * P + .55 * P * (R() - .5)]);
  const clip = (poly, nx, nz, c) => { const out = []; for (let i = 0; i < poly.length; i++) { const a = poly[i], b = poly[(i + 1) % poly.length], da = a[0] * nx + a[1] * nz - c, db = b[0] * nx + b[1] * nz - c;
    if (da <= 0) out.push(a); if (da * db < 0) { const t = da / (da - db); out.push([a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])]); } } return out; };
  const gap = .035, bv = .02;
  for (const p of pts) { let poly = [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
    poly = clip(clip(clip(clip(poly, -1, 0, -x0 - gap / 2 - bv), 1, 0, x1 - gap / 2 - bv), 0, -1, -z0 - bv), 0, 1, z1 - bv);
    for (const q of pts) { if (q === p) continue; const nx = q[0] - p[0], nz = q[1] - p[1], L = Math.hypot(nx, nz); if (L > 3 * P) continue;
      poly = clip(poly, nx / L, nz / L, ((q[0] * q[0] + q[1] * q[1] - p[0] * p[0] - p[1] * p[1]) / 2) / L - gap / 2 - bv); if (poly.length < 3) break; }
    if (poly.length < 3) continue;
    const cx = poly.reduce((s, v) => s + v[0], 0) / poly.length, cz = poly.reduce((s, v) => s + v[1], 0) / poly.length, top = ground(cx, cz) + .018;
    const sh = new THREE.Shape(poly.map(([x, y]) => new THREE.Vector2(x, -y)));
    const g = new THREE.ExtrudeGeometry(sh, { depth: .1, bevelEnabled: true, bevelThickness: .018, bevelSize: bv, bevelSegments: 2, curveSegments: 1 }).rotateX(-PI / 2).translate(0, top - .118, 0);
    A(Pf, tone(settle(g.translate(-cx, 0, -cz), R).translate(cx, 0, cz), R, .76, .3)); const xs = poly.map(v => v[0]), zs = poly.map(v => v[1]); S(Math.min(...xs), -.3, Math.min(...zs), Math.max(...xs), top, Math.max(...zs)); } }
// the landing: dressed slabs on a stone platform reaching a metre over the water, a step just above the water and one under it
const LT = .16, LW = 3.4;
{ let zz = LZ; while (zz < NZ + .95) { let d = .7 + .35 * R(); if (NZ + 1 - zz - d < .5) d = NZ + 1 - zz;
    for (let x = -LW; x < LW - .02;) { let w = .8 + .5 * R(); if (LW - x - w < .6) w = LW - x; A(Pf, tone(settle(RB(w - .016, .16, d - .016, .02), R).translate(x + w / 2, LT - .08, zz + d / 2), R, .78, .3)); x += w; }
    zz += d; }
  Bk(Cp, -LW + .02, -1.9, LZ, LW - .02, LT - .14, NZ + .98); Bk(Js, -LW + .02, LT - .14, LZ + .01, LW - .02, LT - .025, NZ + .99); S(-LW, -1.9, LZ, LW, LT, NZ + 1);
  for (const [y, z1] of [[-.02, NZ + 1], [-.34, NZ + 1.45]]) { for (let j = 0; j < 3; j++) { const x1 = -LW + 2 * LW * j / 3, x2 = x1 + 2 * LW / 3;
      A(Pf, tone(RB(x2 - x1 - .012, .2, .5, .02).translate((x1 + x2) / 2, y - .1, z1 + .2), R)); }
    Bk(Cp, -LW + .02, -1.9, z1, LW - .02, y - .18, z1 + .43); S(-LW, -1.9, z1, LW, y, z1 + .45); } }

// ---------- the palms: eleven date palms: one each side of the view near the house, groups on the left and far banks, the axis open ----------
const palms = [[8.4, 8.2, 8.8], [-9.3, 7.4, 10.4], // framing the view from the veranda
  [15.4, 13.3, 9.6], [16.8, 18.1, 7.2], [15.8, 22.9, 10.9], [12.6, 28.1, 6.6], // the left bank
  [5.8, 30.1, 9.3], [9.2, 28.6, 7.6], [-5.6, 30.9, 8.4], // the far bank, either side of the axis
  [-15.6, 15.9, 8.2], [-14.8, 23.1, 9.9]]; // the right
// ---------- the spring's growth: reeds in clusters along the far and left banks, grass tufts behind them, at the apron's corners and at
// some palms' feet, dry fronds fallen under the palms; none on the near shore by the landing, nothing solid
const reeds = [], tufts = [], fallen = [], Rs = rng(23), W = (x, zl) => [AX + x, ground(x, zl), F0 + zl];
for (const a of [-.62, -.33, .27, .5, 1.12, 1.38, 1.7, 2.02]) { let s = 0; while (edge(s * Math.sin(a), PCZ + s * Math.cos(a)) < 0) s += .05; // the shore along a
  const n = 10 + Math.floor(Rs() * 5), tx = Math.cos(a), tz = -Math.sin(a);
  for (let i = 0; i < n; i++) { const t = (Rs() - .5) * 3, r = s + .15 + 1.4 * Rs() * Rs(), x = r * Math.sin(a) + t * tx, zl = PCZ + r * Math.cos(a) + t * tz;
    reeds.push([...W(x, zl), .75 + .55 * Rs(), Rs() * 6.28]); if (Rs() < .5) tufts.push([...W(x + Rs() - .5, zl + Rs() - .5), .6 + .4 * Rs(), Rs() * 6.28]); }
  for (let i = 0; i < 4; i++) { const t = (Rs() - .5) * 4, r = s + .9 + 1.6 * Rs(); tufts.push([...W(r * Math.sin(a) + t * tx, PCZ + r * Math.cos(a) + t * tz), .6 + .5 * Rs(), Rs() * 6.28]); } }
for (const sx of [-1, 1]) for (const [x, zl] of [[3.95, SZ + .25], [4.25, SZ + .7], [3.9, NZ + .2]]) tufts.push([...W(sx * x, zl), .55 + .4 * Rs(), Rs() * 6.28]);
for (const k of [0, 1, 3, 6, 9]) { const [px, pz] = palms[k]; for (let i = 0; i < 5; i++) { const a = Rs() * 6.28, r = .55 + .6 * Rs(); tufts.push([...W(px + r * Math.sin(a), pz + r * Math.cos(a)), .5 + .4 * Rs(), Rs() * 6.28]); } }
for (const [px, pz] of palms) for (let i = 0, n = 1 + Math.floor(Rs() * 3); i < n; i++) { const a = Rs() * 6.28, r = .8 + 1.2 * Rs(), x = px + r * Math.sin(a), zl = pz + r * Math.cos(a);
  if (edge(x, zl) < 1 || edge(x + 2.9 * Math.sin(a), zl + 2.9 * Math.cos(a)) < 1 || zl < SZ + 1 || (Math.abs(x) < 5 && zl < NZ + 2)) continue; // off the water's edge, the stair and the path
  fallen.push([...W(x, zl), a + (Rs() - .5) * .6]); }
datePalms(z, palms.map(([x, zl, H], i) => { const dx = -x, dz = PCZ - zl, d = Math.hypot(dx, dz), l = .05 + .05 * ((i * 7) % 5) / 4; return [AX + x, ground(x, zl), F0 + zl, H, dx / d * l, dz / d * l]; }), { fallen });
spring(z, reeds, tufts);

// ---------- the veranda: a daybed, a rug and a low brass table at each side, the middle clear; lanterns hanging and on the floor ----------
const Fr = M(z, 'loomCotton', { nook: 1, color: 0xf0e4cc }), Wn = M(z, 'hardwood', { color: 0x5a3d26, roughness: .6, nook: 1 }), Rg = M(z, 'kilim', { nook: 1 }), Gl = M(z, 'glass', { nook: 1 }), Te = M(z, 'glass', { color: 0x8a3208, opacity: .93, nook: 1 }), Br = M(z, 'brass', { color: 0xb08a4a, roughness: .35, nook: 1 });
for (const s of [-1, 1]) { const xs = s * 5.7;
  daybed(z, AX + xs, FL, F0 + 2.1, 0, { soft: true, throw: s > 0, wood: 0x8a6440, cloth: 'loomCotton', nook: 1 });
  { const g = new THREE.BoxGeometry(1.6, .01, 2.6, 48, 1, 80), p = g.attributes.position, Rr = rng(s + 40); // the rug, the set once over its top; a wrinkle and a turned corner
    const wa = Rr() * 2 - 1, wz = .5 + .3 * Rr(), cx = s * .8, cz = 1.3;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), zz = p.getZ(i), q = zz * s - wz - .25 * wa * x, wr = .013 * Math.exp(-((q / .07) ** 2)) * (1 - sm(.55, .8, Math.abs(x))), cr = Math.max(0, .2 - Math.hypot(x - cx, zz - cz) * .9), ed = .002 * (1 - sm(0, .03, Math.min(.8 - Math.abs(x), 1.3 - Math.abs(zz))));
      p.setY(i, p.getY(i) + .005 + wr + .12 * cr * cr * 4 + ed); }
    g.attributes.uv.array.forEach((v, i, u) => { u[i] = i & 1 ? (p.getZ(i >> 1) + 1.3) / 2.6 : (p.getX(i >> 1) + .8) / 1.6; }); g.computeVertexNormals();
    A(Rg, g.translate(s * 4.1, FL, 2.1), true);
    const fr = []; for (const ez of [-1, 1]) for (let k = 0; k < 64; k++) { const fx = -.78 + 1.56 * k / 63, L = .06 + .02 * Rr(), cz2 = ez * 1.3; if (k % 4 === 0) fr.push(new THREE.SphereGeometry(.006, 6, 4).translate(fx + .009, .006, cz2 + ez * .012)); // a knot every four
      fr.push(new THREE.BoxGeometry(.0035, .0025, L).rotateY((Rr() - .5) * .35).translate(fx + (Rr() - .5) * .004, .002, cz2 + ez * (L / 2 + .005))); }
    A(Fr, mergeGeometries(fr).translate(s * 4.1, FL, 2.1)); }
  { const tx = s * 4.1, tz = 2.1, ty = FL + .43, L = (pts, n = 24) => new THREE.LatheGeometry(pts.map(([a, b]) => new THREE.Vector2(a, b)), n); // the tea set on the tray: a brass pot and four glasses of tea
    A(Br, L([[0, 0], [.045, 0], [.05, .01], [.075, .05], [.07, .085], [.045, .1], [.04, .11], [.045, .12], [0, .125]], 32).translate(tx - .08, ty, tz - .05)); // the pot, its lid
    A(Br, new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(new THREE.Vector3(.06, .04, 0), new THREE.Vector3(.13, .06, 0), new THREE.Vector3(.14, .12, 0)), 10, .008, 8).translate(tx - .08, ty, tz - .05)); // its spout
    A(Br, new THREE.TorusGeometry(.04, .006, 8, 20, Math.PI).rotateZ(-Math.PI / 2).translate(tx - .155, ty + .07, tz - .05)); // its handle
    A(Br, new THREE.SphereGeometry(.01, 10, 6).translate(tx - .08, ty + .13, tz - .05));
    for (let k = 0; k < 4; k++) { const gx = tx + .1 + .1 * Math.cos(k * 1.6 + s), gz = tz + .1 * Math.sin(k * 1.6 + s) + .05;
      A(Gl, L([[0, 0], [.024, 0], [.026, .006], [.02, .035], [.024, .07], [.03, .095], [.028, .096], [.022, .07], [.017, .035], [.021, .008], [0, .008]]).translate(gx, ty, gz)); // a tulip tea glass
      A(Te, L([[0, .009], [.02, .009], [.016, .035], [.021, .07], [0, .07]], 16).translate(gx, ty, gz)); A(Br, new THREE.TorusGeometry(.0295, .0012, 4, 24).rotateX(PI / 2).translate(gx, ty + .09, gz)); } } // the tea in it, a gilt band under the lip
  const tx = s * 4.1; A(Br, new THREE.CylinderGeometry(.36, .36, .02, 48).translate(tx, FL + .42, 2.1)); A(Br, new THREE.TorusGeometry(.355, .012, 8, 64).rotateX(PI / 2).translate(tx, FL + .43, 2.1));
  for (const [hx, rx] of [[.2, 1], [.155, -1]]) { const Rt = rng(hx * 100 + s), lg = Math.hypot(.41, .5), an = Math.atan2(.5, .41); // the stand: two frames crossing, pinned where they cross, a turned stretcher low in each
    for (const sx of [-1, 1]) { A(Wn, timber(.032, lg, .04, Rt, 'y', .007).rotateX(rx * an).translate(tx + sx * hx, FL + .205, 2.1), true); A(Br, new THREE.SphereGeometry(.009, 10, 6).scale(1, 1, 1).translate(tx + sx * (hx + .017), FL + .205, 2.1)); }
    A(Wn, new THREE.CylinderGeometry(.011, .011, 2 * hx, 10).rotateZ(PI / 2).translate(tx, FL + .06, 2.1 - rx * .177));
    A(Wn, timber(2 * hx + .03, .045, .03, Rt, 'x', .006).translate(tx, FL + .388, 2.1 + rx * .215), true); }
  round(AX + tx, F0 + 2.1, .37, FL, FL + .44);
  for (const lx of [s * 2.93, s * 5.06]) { lantern(z, AX + lx, CH - .75 + rise(2.2), F0 + 2.2, 0, { power: 4, size: 1.3 }); A(Br, new THREE.CylinderGeometry(.005, .005, .44, 8).translate(lx, CH + .1 + rise(2.2), 2.2), true); } // hanging from a rafter on a brass rod
  lantern(z, AX + s * 6.05, FL, F0 + .75, 0, { power: 3.5, size: 1.5 }); }
for (const m of [Rg, Br, Gl, Te, Fr, Wn]) if (!z.nook.mats.includes(m)) z.nook.mats.push(m);

// ---------- the dunes past the walk to the horizon: the far ranges, and pale mesas ahead ----------
const far = (x, zl, r) => { let h = ground(x, zl); const w2 = 60 * (vn(x / 500 + 7, zl / 500) - .5), th = Math.atan2(x, zl - PCZ);
  h += dune((x * .9 + zl * .44 + w2) / 260, 14 * (.5 + .7 * vn(x / 400, zl / 400 + 5)), 260) * sm(80, 300, r) + dune((x * .95 + zl * .3 + 2 * w2) / 900, 26 * (.5 + .7 * vn(x / 1400 + 9, zl / 1400)), 900) * sm(300, 1400, r);
  const mesa = sm(.48, .53, vn(x / 600 + 2, zl / 600 + 1)) * Math.exp(-((th / .5) ** 2)) * sm(2200, 2600, r) * (1 - sm(3300, 3500, r)); // flat tops on cliffs
  return h + 150 * mesa; };
{ const NA = 512, rings = [86, 89, 92.5]; for (let s = 96; s < 3600; s = s * 1.04 + .5) rings.push(s); rings.push(3600);
  const pos = new Float32Array(rings.length * NA * 3), idx = [];
  rings.forEach((s, r) => { for (let i = 0; i < NA; i++) { const a = 2 * PI * i / NA, x = s * Math.sin(a), zl = PCZ + s * Math.cos(a);
    pos.set([AX + x, r < 2 ? ground(x, zl) - .3 : r === rings.length - 1 ? Math.max(far(x, zl, s), 30) : far(x, zl, s), F0 + zl], (r * NA + i) * 3); } });
  for (let r = 0; r < rings.length - 1; r++) for (let i = 0; i < NA; i++) { const a = r * NA + i, b = r * NA + (i + 1) % NA, c = a + NA, d = b + NA; idx.push(a, c, b, b, c, d); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial()); m.userData.sand = { box: [AX - HW - .3, -.3, F0 - WT - .3, AX + HW + .3, WH + .1, F0 + VD + .8] }; m.frustumCulled = false;
  scene.add(m); skyOnly.oasis.push(m); }
export { ground, edge, palms, PCZ, F0, AX, NZ, FL };
