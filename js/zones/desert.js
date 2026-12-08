// The oasis at golden hour: a hollow among high dunes, a spring pool ringed by date palms, and a small rammed-earth rest house whose deep
// shaded veranda looks out over it. The lift (js/zones/lift.js, stop T) opens in the middle of the house's back wall; from its door you look
// out between the veranda's posts down a flagstone path to a stone landing on the pool's near shore. It stands at ground level far out at
// x 0, z -2400, under its own sky ('oasis'): the pool lies on the one plane WY. Local frame: x across (+x is the left seen from the door),
// z forward from the back wall's face. The walkable sand is one height function, ground(), drawn by one mesh and walked on as a flat; the
// dunes past 92 m and the far ranges and mesas to the horizon are one skyOnly mesh lit in sky.js dunes().
import * as THREE from 'three';
import { WY, zones, defZone, scene } from '../core.js';
import { M, tileFX } from '../mat.js';
import { flats, pools, skyOnly, add, box, block, solid, round, turned, fixture, stop } from '../build.js';
import { liftDoor } from '../props/metalwork.js';
import { daybed, datePalms } from '../props/garden.js';
import { lantern } from '../props/lights.js';

const PI = Math.PI, AX = 0, DZ = -2401.5, F0 = DZ + .3; // the lift's doorway plane; the back wall's face (local z 0)
const FL = .3, HW = 7, WT = .6, VD = 6, WH = 4.5, CH = 3.5, PCZ = 24; // the veranda's floor; the house's half-width, walls' thickness, the veranda's depth, the walls' top, the beam's underside (3.2 m clear); the pool's middle (local z)
defZone('dA', { music: 'pool', step: 'gravel', amb: { wind: .3, water: .1 }, sky: 'oasis', grp: 'dA', curve: 'neutral', lampBase: 'neutral', k: .75, exp: .5, fog: [.95, .72, .5, .0012], bloom: .06,
  shaft: 0, hum: 0, water: 1, air: 1, wet: .2, box: [AX - 33, DZ - .1, AX + 33, F0 + 56], probe: [AX, 2, F0 + 16], band: -99, bandCol: [1, 1, 1], shimmer: .25, caus: 1,
  nook: { probe: new THREE.Vector3(AX, 1.9, F0 + 3), k: .35, mats: [] } }); // the veranda's own materials take their ambient from under its roof
const z = zones.dA;
const B = (m, x1, y1, z1, x2, y2, z2) => box(m, AX + x1, y1, F0 + z1, AX + x2, y2, F0 + z2), Bk = (m, x1, y1, z1, x2, y2, z2) => block(m, AX + x1, y1, F0 + z1, AX + x2, y2, F0 + z2);
const A = (m, g, own) => add(m, g.translate(AX, 0, F0), own);

// ---------- the ground ----------
const hs = (x, y) => { const v = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return v - Math.floor(v); };
const vn = (x, y) => { const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, u = f * f * (3 - 2 * f), w = g * g * (3 - 2 * g);
  return (hs(i, j) * (1 - u) + hs(i + 1, j) * u) * (1 - w) + (hs(i, j + 1) * (1 - u) + hs(i + 1, j + 1) * u) * w; };
const sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
// a dune across the wind, t in periods of P metres: a long windward slope (straight, a little concave at its foot) to a knife-edge crest, then
// a straight slip face at the angle of repose (tan .65) easing into its toe; H its height
const dune = (t, H, P) => { const s = (t - Math.floor(t)) * P, Ls = Math.min(H / .65, P * .45), Lw = P - Ls;
  if (s < Lw) return H * (s / Lw) ** 1.3; const u = (P - s) / Ls; return H * (u < .15 ? u * u / .3 : u - .075) / .925; };
const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k / 4; };
// the pool's outline, metres from its edge (under 0 inside): a kidney about 16 x 10 m, two lobes with a waist on the far side and the near
// shore filled out round the landing
const edge = (x, zl) => smin(smin(Math.hypot(x + 3.5, zl - 24.6) - 4.7, Math.hypot(x - 3.9, zl - 23.8) - 4.2, 2.2), (Math.hypot(x / 5.4, (zl - 21.4) / 2.6) - 1) * 2.6, 1.2);
const DPH = .95, SUNA = Math.atan2(-.8203, .5327); // the sun's azimuth from ahead (sky.js oasis): the dunes that side stay low, so their shadows end at the hollow's rim
function ground(x, zl) { // the sand's height at local (x, zl)
  const r = Math.hypot(x, zl - PCZ), th = Math.atan2(x, zl - PCZ);
  let h = .08 + .1 * (vn(x / 7 + 3, zl / 7) - .5) + .05 * (vn(x / 2.5, zl / 2.5 + 7) - .5); // the hollow's floor, level to within 15 cm
  const sad = Math.exp(-((th / .42) ** 2)) * (1 - sm(150, 260, r)), sun = Math.exp(-(((th - SUNA) / .7) ** 2)) * (1 - sm(120, 200, r)); // a low saddle ahead; lower crests toward the sun
  const w = 16 * (vn(x / 60 + 4, zl / 60) - .5) + 7 * (vn(x / 23 + 1, zl / 23 + 8) - .5); // the crests' meander
  const rise = 1.1 * sm(21, 29, r) + 3 * sm(29, 60, r); // the hollow's rim: a gentle rise to the unseen barrier at 28.6 m, then the dunes' feet
  // the dunes: crests across a wind from the sun's side, so each splits into a lit windward face and a slip face in shade; 11-20 m high
  const rid = dune((x * .9 + zl * .44 + w) / 85 + DPH, 10 + 9 * vn(x / 70 + 2, zl / 70), 85) * sm(29, 44, r);
  h += (rise + rid) * (1 - .7 * sad) * (1 - .75 * sun);
  const hx = Math.max(Math.abs(x) - HW - .2, 0), hz = Math.max(-WT - .2 - zl, zl - VD - 1, 0); h *= sm(0, 4, Math.hypot(hx, hz)); // level sand round the house
  const d = edge(x, zl), sh = d >= 0 ? WY + .16 * sm(0, 1.8, d) : WY - 1.6 * sm(0, 3.4, -d), k = sm(1.4, 3.6, d); // the pool: a sand beach shelving to 1.6 m
  return sh * (1 - k) + h * k;
}
// the walkable sand: the same function, everywhere inside the barrier (the house's floors, steps, flags and landing are solids standing on it)
flats.push([AX - 32, F0 - 6, AX + 32, F0 + 56, (x, zz) => ground(x - AX, zz - F0)]);
// the mesh: rings round the pool's middle, 30 cm apart to 30 m (the walk), then widening to 92 m; damp sand darker in a band above the water
const Sd = tileFX(M(z, 'sand', { vertexColors: true, macro: .25, grime: 0 }), z); Sd.color.setRGB(1.8, 1.48, .94); // the pool's light falls on it (water.js); pale desert sand, about twice the set's albedo, golden
{ const rings = [0]; for (let s = .3; s < 30; s += .3) rings.push(s); for (let s = 30; s < 92; s *= 1.035) rings.push(s); rings.push(92);
  const NA = 512, pos = [], col = [], idx = [];
  for (const s of rings) for (let i = 0; i < NA; i++) { const a = 2 * PI * i / NA, x = s * Math.sin(a), zl = PCZ + s * Math.cos(a), d = edge(x, zl);
    const damp = .28 * sm(-.5, .05, d) * (1 - sm(.3, 1.8, d)); pos.push(AX + x, ground(x, zl), F0 + zl); col.push(1 - damp, 1 - damp * 1.1, 1 - damp * 1.25); }
  for (let r = 0; r < rings.length - 1; r++) for (let i = 0; i < NA; i++) { const a = r * NA + i, b = r * NA + (i + 1) % NA, c = a + NA, e = b + NA; idx.push(a, c, b, b, c, e); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(pos.length / 3 * 2), 2)); g.setIndex(idx); g.computeVertexNormals(); add(Sd, g); }
pools.push([AX - 8.6, F0 + 18.4, AX + 8.6, F0 + 29.8, WY - 1.62, 'dA', ['dA']]);

// ---------- the unseen barrier: a ring 28.6 m round the pool's middle where the slopes steepen, closed along the back wall's line ----------
{ const R = 28.6, t1 = Math.acos(-(PCZ + WT) / R), n = 64;
  for (let i = 0; i < n; i++) { const a0 = -t1 + 2 * t1 * i / n, a1 = a0 + 2 * t1 / n, am = (a0 + a1) / 2, hl = R * Math.sin(t1 / n) + .1;
    turned(AX + R * Math.sin(am), F0 + PCZ + R * Math.cos(am), hl, .05, am, -3, 40); }
  const xe = R * Math.sin(t1) + .2; for (const s of [-1, 1]) solid(AX + Math.min(s * HW, s * xe), -3, F0 - WT - .05, AX + Math.max(s * HW, s * xe), 40, F0 - WT + .05); }

// ---------- the rest house: rammed-earth walls, a deep veranda on timber posts ----------
const Eo = M(z, 'rammedEarth', { macro: .2 }), Ei = M(z, 'rammedEarth', { macro: .2, nook: 1 }); // the walls outside, and their faces under the roof (lit from under it)
const Ft = M(z, 'limestone', { color: 0xd8c4a0, dirt: .5 }), Fl = M(z, 'honed', { color: 0xefe2c8, nook: 1 }), St = M(z, 'honed', { color: 0xefe2c8 });
const Tb = M(z, 'weatheredWood', { color: 0x9a7a5a, nook: 1 }), Rd = M(z, 'reedMat', { nook: 1 });
// the back wall: its outer half full width, its inner half (under the roof) between the side walls, both cut by the lift's doorway (1.1 x 2.25 m)
for (const [m, z1, z2, x1] of [[Eo, -WT, -.28, -HW], [Ei, -.3, 0, -HW + WT]]) { const x2 = -x1;
  B(m, x1, -.3, z1, -.55, WH, z2); B(m, .55, -.3, z1, x2, WH, z2); B(m, -.55, FL + 2.25, z1, .55, WH, z2); B(m, -.55, -.3, z1, .55, FL, z2); }
for (const s of [-1, 1]) { const xo = s * HW, xi = s * (HW - WT), xm = s * (HW - .28); // the side walls: outer half, inner half (overlapping 2 cm, no face shared), the front end
  B(Eo, Math.min(xo, xm), -.3, -.3, Math.max(xo, xm), WH, VD); B(Ei, Math.min(xi, s * (HW - .3)), -.3, 0, Math.max(xi, s * (HW - .3)), WH, VD - .3); B(Eo, Math.min(xi, s * (HW - .27)), -.3, VD - .3, Math.max(xi, s * (HW - .27)), WH, VD); }
// the footing course: dressed stone 3 cm proud of the walls' outer faces, to 35 cm
B(Ft, -HW - .03, -.3, -WT - .03, HW + .03, .35, -.31); for (const s of [-1, 1]) B(Ft, Math.min(s * (HW + .03), s * (HW - .33)), -.3, -.31, Math.max(s * (HW + .03), s * (HW - .33)), .35, VD + .03);
// the veranda's floor and the two broad steps along its front
B(Fl, -HW + WT, -.3, 0, HW - WT, FL, VD); B(St, -HW - .03, -.3, VD - .05, HW + .03, .2, VD + .45); B(St, -HW - .03, -.3, VD + .45, HW + .03, .1, VD + .9);
// the roof: four round posts on stone pads (a wide middle bay: the view from the door), a bolster on each under the front beam, rafters on
// the beam from the back wall, a reed mat over them, a rammed-earth roof over that, its parapets the walls' tops
const PX = [-4.35, -2.3, 2.3, 4.35], PZ = VD - .4;
const cyl = (r, h, n = 24) => { const g = new THREE.CylinderGeometry(r, r, h, n, 1, true), uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 2 * PI * r, uv.getY(i) * h); return g; };
for (const px of PX) { A(Tb, cyl(.14, CH - .22 - FL).translate(px, (CH - .22 + FL) / 2, PZ), true); B(Ft, px - .22, FL, PZ - .22, px + .22, FL + .07, PZ + .22); B(Tb, px - .3, CH - .22, PZ - .13, px + .3, CH, PZ + .13);
  round(AX + px, F0 + PZ, .16, FL, CH); }
B(Tb, -HW + .1, CH, PZ - .15, HW - .1, CH + .28, PZ + .15); // the front beam
for (let i = 0; i < 24; i++) { const x = -HW + WT + .27 + i * (2 * (HW - WT) - .54) / 23; A(Tb, cyl(.065, VD + .35, 12).rotateX(PI / 2).translate(x, CH + .28 + .065, (VD + .35) / 2 - .05), true); }
B(Rd, -HW + WT, CH + .41, -.02, HW - WT, CH + .44, VD + .3); B(Eo, -HW, CH + .44, -.3, HW, CH + .74, VD + .3); // the reed mat; the roof
// ---------- the lift's doorway ----------
stop('T', 'dA', liftDoor(z, AX, FL, DZ, 0));

// ---------- the path, the landing and its steps into the water ----------
const Ps = M(z, 'limestone', { color: 0xf2e6cc, dirt: .3, macro: .15 });
{ let zz = VD + .95, row = 0; const R = (s => () => (s = (s * 16807) % 2147483647) / 2147483647)(7);
  while (zz < 15.2) { const len = Math.min(.55 + .35 * R(), 15.25 - zz); let x = -1.25; const cuts = row % 2 ? [.9 + .3 * R()] : [.6 + .3 * R(), 1.5 + .3 * R()];
    for (const c of [...cuts.map(c => c - 1.25), 1.25]) { const x2 = c, gx = x2 < 1.2 ? .025 : 0, y = ground((x + x2) / 2, zz + len / 2) + .04;
      B(Ps, x + .012, y - .12, zz + .012, x2 - gx / 2, y, zz + len - .013); x = x2 + gx / 2; }
    zz += len; row++; } }
const LT = .14; B(Ps, -2.5, -1.9, 15.3, 2.5, LT, 18.5); B(Ps, -2.5, -1.9, 18.45, 2.5, -.04, 18.95); B(Ps, -2.5, -1.9, 18.9, 2.5, -.32, 19.4); // the landing, a step at the water's edge, one under it

// ---------- the palms: eleven date palms in three groups, leaning a little toward the water ----------
const palms = [[11.4, 20, 9.4], [12.6, 24.2, 7.2], [10.6, 27.6, 10.6], [13.9, 29.8, 6.4], // the left bank
  [-3.2, 33.1, 8.6], [1.4, 31.6, 10.9], [5.3, 33.4, 7.6], [-.6, 36.2, 6.8], // the far bank, in the kidney's waist
  [-11.6, 21, 8.1], [-12.9, 25.6, 10.1], [-10.4, 28.9, 6.3]]; // the right
datePalms(z, palms.map(([x, zl, H], i) => { const dx = -x, dz = PCZ - zl, d = Math.hypot(dx, dz), l = .05 + .05 * ((i * 7) % 5) / 4; return [AX + x, ground(x, zl), F0 + zl, H, dx / d * l, dz / d * l]; }));

// ---------- the veranda: a daybed, a rug and a low brass table at each side, the middle clear; lanterns hanging and on the floor ----------
const Rg = M(z, 'hotelCarpet', { color: 0xb0603a, nook: 1 }), Br = M(z, 'brass', { color: 0xb08a4a, roughness: .35, nook: 1 });
for (const s of [-1, 1]) { const xs = s * 5.7;
  daybed(z, AX + xs, FL, F0 + 3.1, 0, { soft: true, throw: s > 0, wood: 0x8a6440 });
  Bk(Rg, Math.min(s * 3.1, s * 5.1), FL - .005, 1.6, Math.max(s * 3.1, s * 5.1), FL + .012, 4.6); // the rug
  const tx = s * 4.1; A(Br, new THREE.CylinderGeometry(.36, .36, .02, 48).translate(tx, FL + .42, 3.1)); A(Br, new THREE.TorusGeometry(.355, .012, 8, 64).rotateX(PI / 2).translate(tx, FL + .43, 3.1));
  for (let k = 0; k < 3; k++) { const a = k * 2 * PI / 3; A(Br, new THREE.CylinderGeometry(.012, .016, .42, 10).translate(tx + .24 * Math.cos(a), FL + .21, 3.1 + .24 * Math.sin(a))); }
  round(AX + tx, F0 + 3.1, .37, FL, FL + .44);
  for (const lx of [s * 2.93, s * 5.06]) { lantern(z, AX + lx, CH - .75, F0 + 2.6, 0, { power: 3, size: 1.3 }); A(Br, new THREE.CylinderGeometry(.005, .005, .4, 8).translate(lx, CH + .085, 2.6), true); } // hanging from a rafter on a brass rod
  lantern(z, AX + s * 6.05, FL, F0 + .75, 0, { power: 2.5, size: 1.5 }); }
for (const m of [Rg, Br]) if (!z.nook.mats.includes(m)) z.nook.mats.push(m);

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
  const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial()); m.userData.sand = { box: [AX - HW, -.3, F0 - WT, AX + HW, WH, F0 + VD + .3] }; m.frustumCulled = false;
  scene.add(m); skyOnly.oasis.push(m); }
export { ground, edge, palms, PCZ, F0, AX };
