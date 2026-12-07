// The cathedral pool: a secluded pool under the ground, the lift's bottom stop (B). A broad still pool down the axis of a low hall whose
// columns, arches and vault are one skin of pale lime plaster, as if clay had been smoothed by hand: four pairs of columns, each slender at
// its waist (a third of its height) on a soft broad foot, flaring in a long concave sweep into the vault with no capital; where two hollows
// meet, a crisp curved arris runs from the flares up and over like the ribs of a leaf. The whole vault is cells packed against each other,
// no flat web: a deep cell over each bay of the nave, a large ovoid hollow over each side arch; each column's flare is where four cells
// meet and splits upward into their arrises like a tree's branches; over the pool's middle a great dome on a rim, its cove's strips hidden
// on the ledge behind the rim; the side arches (tall half-ovals)
// lead to aisles with recesses; on the axis at the far end a tall pointed niche glows from a cove behind its stone bench. Lit only by amber
// half-bowl sconces, the domes' and niche's coves, and the turquoise lamps under the water.
// It stands at ground level far out (every pool lies on the one plane WY, so a pool room cannot stand 200 m down), fully enclosed: local
// x across (-12.9..12.9), z along (-3.9 the lift's doorway .. 23.2 the niche's back), from X0, Z0.
// The skin: the hall's air is a union of ellipsoids (the nave's cells, side arches and the hollows over them, aisle bays, recesses, the dome on its ledge;
// the nave's and aisles' runs stretched along z) and a pointed niche, cut flat by the wall the lift's doorway stands in; the solid left
// between them is the columns and vault. The union is soft low down and crisp in the vault. Meshed once at load by dual contouring on a 16 cm
// grid (below), so the skin is closed by construction (no seams to hide) and holds its arrises as clean lines.
// Collision is rasterised from the same field: boxes over what is solid at body height (10 x 20 cm), coarser above for the ambient bake.
import * as THREE from 'three';
import { dark, zones, defZone } from '../core.js';
import { M, poolMats } from '../mat.js';
import { flats, pools, add, box, solid, stop, fixture, put, solidAt, RoundedBoxGeometry, LAMP } from '../build.js';
import { liftDoor, poolLadder } from '../props/metalwork.js';
import { poolLight, bowlSconce } from '../props/lights.js';
import { towelRoll } from '../props/structure.js';

const PI = Math.PI, X0 = -2000, Z0 = 2000;
const PW = 4.4, PZ1 = -1.3, PZ2 = 16.8, PF = -1.42, RN = 2.2, RF = .12; // the pool: half width, near and far ends, floor (1.3 m of water), corner radii near and far
const CX = 7.25, AX = 9.5, COLS = [-.8, 5.4, 11.6, 17.8], BAYS = [2.3, 8.5, 14.7], VZ = -3.9, WZ = VZ + .3, XE = 13.3, ZE = 23.7; // the column rows (x), the aisles' middles, the column pairs (z), the bays between them, the lift doorway's plane, the wall it stands in, the field's reach
defZone('cP', { music: 'vault', ...dark, step: 'stone', grp: 'cp', k: .6, curve: 'neutral', lampBase: 'neutral', bounce: true, exp: .44, bloom: .12, wet: .7, water: .3, band: -9, shimmer: .25,
  fog: [.03, .021, .013, .002], box: [X0 - XE, Z0 + VZ, X0 + XE, Z0 + ZE], probe: [X0, 2, Z0 + 9], env: [[X0 - XE, PF, Z0 + VZ], [X0 + XE, 10.4, Z0 + ZE]] });
const z = zones.cP;
poolMats(z);

// ---------- the field: negative in the hall's air ----------
const E = []; // ellipsoids [x, y, z, rx, ry, rz, h, rim]: h stretches one along z (a run); rim: a dome, cut flat below that height (its cove's ledge); mirrored across the axis
const ell = (x, y, zc, a, b, c, h = 0, rim) => { E.push([x, y, zc, a, b, c, h, rim]); if (x) E.push([-x, y, zc, a, b, c, h, rim]); };
const HR = 6.5, RZ = (WZ + 22.1) / 2, RH = (22.1 - WZ) / 2, YC = 1.7, RIM = 8.4; // every arch's hollow is widest at YC: the columns' waist, a third of their height; the domes' rims
ell(0, YC, RZ, 6.85, 3.9, 1.2, RH - 1.2); ell(AX, YC, RZ, 1.85, 3.6, 1.2, RH - 1.2); // the nave's run, low (5.6 m): it shapes the columns' nave faces; above it the bays meet; each aisle's run (5.3 m)
const NV = [0, 3.5, 6.2, 5.5], SV = [CX, .8, 2.3, 6], HV = [7.4, 6, 3.3, 3], DOME = [8.5, 3.5, 1.7, 2.7]; // the cells (x, centre height, half width, half height): the nave's (crown 9 m), the side arches' (6.8 m), the hollows over them (9 m); the great dome's bay and size
const cells = (b, rz, rs) => { ell(NV[0], NV[1], b, NV[2], NV[3], rz); ell(SV[0], SV[1], b, SV[2], SV[3], rs); ell(HV[0], HV[1], b, HV[2], HV[3], rs + .15); }; // packed: where neighbours meet, an arris; what no cell reaches is the columns (the hollows stop .4 m short of each other over a column: a rib, not a window)
for (const b of BAYS) { cells(b, 4.3, 2.7); ell(AX, .6, b, 1.9, 5, 2.8); ell(11.9, 0, b, 1, 3.2, 1.3); } // each bay: its cells (the nave's neighbours meet over the column pairs at 7.3 m), the aisles' bays (5.6 m), their recesses
ell(0, RIM, DOME[0], DOME[1], DOME[2], DOME[3], 0, RIM); // the great dome over the pool's middle, on its ledge
for (const [b, c, r] of [[-2.4, -3.5, 2.4], [20, 20.2, 2.6]]) { ell(NV[0], NV[1], b, NV[2], NV[3] - .6, r); ell(SV[0], SV[1], c, SV[2], SV[3] - .6, 1.9); ell(HV[0], HV[1] - .5, c, HV[2] - .6, HV[3] - .3, 2.4); ell(AX, .6, c, 1.9, 5, 1.9); } // the end bays, the same smaller
const NZ = 22, ND = 1.2, NY = 1.4, NR = 5.8, NDd = 3.7; // the niche: where it starts to close, its depth, a vesica's middle, radius, offset
const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k / 4; };
const blend = y => { const t = Math.min(Math.max((y - 1.8) / 2, 0), 1); return .55 - .33 * t * t * (3 - 2 * t); }; // the union soft at the columns' feet and waists (.55), crisp from 3.8 m up (.22, about a cell and a half: a narrow round ridge the mesh holds without fraying): the arrises
const niche = (x, y, zc) => { const px = Math.abs(x), py = y - NY, lens = -smin(NR - Math.hypot(px + NDd, py), NR - Math.hypot(px - NDd, py), .3); // the pointed outline, its crease softened
  const dx = x / 3, dy = (y - NY - .2) / 6, dz = (zc - NZ - .2) / 1.3, k0 = Math.hypot(dx, dy, dz), back = k0 * (k0 - 1) / Math.hypot(dx / 3, dy / 6, dz / 1.3); // an ovoid back, 1.4 m deep at the floor, still .5 m at the rim's sides: a real recess
  return Math.max(-smin(-lens, -back, .25), NZ - 2 - zc); }; // the two intersected smoothly
let list = E;
const air = (x, y, zc) => {
  y = Math.max(y, 0); let d = 1e9; const K = blend(y); // under the deck the walls run straight down
  for (let i = 0; i < list.length; i++) { const e = list[i], dx = (x - e[0]) / e[3], dy = (y - e[1]) / e[4], dz = Math.max(Math.abs(zc - e[2]) - e[6], 0) / e[5];
    const k0 = Math.sqrt(dx * dx + dy * dy + dz * dz), k1 = Math.sqrt((dx / e[3]) ** 2 + (dy / e[4]) ** 2 + (dz / e[5]) ** 2);
    let f = k1 > 1e-9 ? k0 * (k0 - 1) / k1 : -1; if (e[7] !== undefined) f = -smin(-f, y - e[7], .2); // a dome stands on its ledge
    d = smin(d, f, K); }
  d += .13 * Math.max(1 - y / .8, 0) ** 2; // a soft broad foot to every wall and column
  d = -smin(-d, zc - WZ, .5); // cut flat by the wall the lift's doorway stands in
  d = smin(d, Math.max(Math.abs(x) - .55, y - 2.25, VZ - .2 - zc, zc - WZ - .3), .12); // and the doorway through it
  return zc > NZ - 2.5 ? smin(d, niche(x, y, zc), .06) : d; };
const near = zc => E.filter(e => Math.abs(zc - e[2]) < e[5] + e[6] + 1.3); // what can touch a slice (a farther ellipsoid is more than the blend away)

// ---------- the skin: dual contouring ----------
// Each cell that the surface crosses gets one vertex where the tangent planes at its edges' crossings meet (least squares, pulled a little
// to their middle): on a smooth stretch that is on the surface, at an arris it is on the ridge itself, so a crease is a clean line, not the
// saw-tooth a surface-net's averaged vertex gives. The field is symmetric across the axis: half the cells are worked out, then mirrored.
const t0 = performance.now(), S = .16, nx = 169, ny = 68, nz = 177, ox = -S * (nx - 1) / 2, oy = -.3, oz = VZ - .5, F = new Float32Array(nx * ny * nz), I = (i, j, k) => i + nx * (j + ny * k);
for (let k = 0; k < nz; k++) { list = near(oz + k * S); for (let j = 0; j < ny; j++) for (let i = 0; i <= (nx - 1) / 2; i++) F[I(i, j, k)] = F[I(nx - 1 - i, j, k)] = air(ox + i * S, oy + j * S, oz + k * S); }
const vid = new Int32Array((nx - 1) * (ny - 1) * (nz - 1)).fill(-1), pos = [], nor = [], C = (i, j, k) => i + (nx - 1) * (j + (ny - 1) * k);
const grad = (x, y, zc) => { const e = .005; return [air(x + e, y, zc) - air(x - e, y, zc), air(x, y + e, zc) - air(x, y - e, zc), air(x, y, zc + e) - air(x, y, zc - e)]; };
const EDGES = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
for (let k = 0; k < nz - 1; k++) { list = near(oz + (k + .5) * S); for (let j = 0; j < ny - 1; j++) for (let i = 0; i < (nx - 1) / 2; i++) {
  const v = []; let m = 0; for (let c = 0; c < 8; c++) { const f = F[I(i + (c & 1), j + (c >> 1 & 1), k + (c >> 2))]; v.push(f); if (f > 0) m |= 1 << c; }
  if (m === 0 || m === 255) continue;
  const x0 = ox + i * S, y0 = oy + j * S, z0 = oz + k * S, A = [0, 0, 0, 0, 0, 0], B = [0, 0, 0], c = [0, 0, 0], N = [0, 0, 0]; let n = 0;
  for (const [a, b] of EDGES) if ((m >> a & 1) !== (m >> b & 1)) { const t = v[a] / (v[a] - v[b]);
    const p = [x0 + ((a & 1) + ((b & 1) - (a & 1)) * t) * S, y0 + ((a >> 1 & 1) + ((b >> 1 & 1) - (a >> 1 & 1)) * t) * S, z0 + ((a >> 2) + ((b >> 2) - (a >> 2)) * t) * S];
    const g = grad(...p), l = Math.hypot(...g) || 1, q = [g[0] / l, g[1] / l, g[2] / l], d = q[0] * p[0] + q[1] * p[1] + q[2] * p[2];
    A[0] += q[0] * q[0]; A[1] += q[0] * q[1]; A[2] += q[0] * q[2]; A[3] += q[1] * q[1]; A[4] += q[1] * q[2]; A[5] += q[2] * q[2];
    for (let t2 = 0; t2 < 3; t2++) { B[t2] += q[t2] * d; c[t2] += p[t2]; N[t2] += q[t2]; } n++; }
  for (let t2 = 0; t2 < 3; t2++) c[t2] /= n;
  const L = .04 * n; A[0] += L; A[3] += L; A[5] += L; for (let t2 = 0; t2 < 3; t2++) B[t2] += L * c[t2]; // pulled toward the crossings' middle where the planes are near parallel
  const det = A[0] * (A[3] * A[5] - A[4] * A[4]) - A[1] * (A[1] * A[5] - A[4] * A[2]) + A[2] * (A[1] * A[4] - A[3] * A[2]);
  let p = [(B[0] * (A[3] * A[5] - A[4] * A[4]) - A[1] * (B[1] * A[5] - A[4] * B[2]) + A[2] * (B[1] * A[4] - A[3] * B[2])) / det,
    (A[0] * (B[1] * A[5] - B[2] * A[4]) - B[0] * (A[1] * A[5] - A[4] * A[2]) + A[2] * (A[1] * B[2] - B[1] * A[2])) / det,
    (A[0] * (A[3] * B[2] - A[4] * B[1]) - A[1] * (A[1] * B[2] - B[1] * A[2]) + B[0] * (A[1] * A[4] - A[3] * A[2])) / det];
  p = [Math.min(Math.max(p[0], x0), x0 + S), Math.min(Math.max(p[1], y0), y0 + S), Math.min(Math.max(p[2], z0), z0 + S)];
  for (let it = 0; it < 2; it++) { const f = air(...p), g = grad(...p), gg = g[0] * g[0] + g[1] * g[1] + g[2] * g[2]; if (gg < 1e-10 || Math.abs(f) < 1e-4) break; p = p.map((q, t) => q - .01 * f * g[t] / gg); } // onto the surface (grad is the bare difference over 1 cm): an arris's narrow fillet, not the planes' meeting point beyond it (a spike)
  p = [Math.min(Math.max(p[0], x0), x0 + S), Math.min(Math.max(p[1], y0), y0 + S), Math.min(Math.max(p[2], z0), z0 + S)];
  const l = Math.hypot(...N) || 1, w = C(i, j, k), w2 = C(nx - 2 - i, j, k);
  vid[w] = pos.length / 3; pos.push(...p); nor.push(-N[0] / l, -N[1] / l, -N[2] / l);
  vid[w2] = pos.length / 3; pos.push(-p[0], p[1], p[2]); nor.push(N[0] / l, -N[1] / l, -N[2] / l); } }
const idx = [], quad = (a, b, c, d, ax, sg) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; // a quad of four cells' vertices round a grid edge on axis ax, turned to face the air (sg along it)
  const P = q => [pos[3 * q], pos[3 * q + 1], pos[3 * q + 2]], f = (p, q, r) => { const A = P(p), u = P(q).map((x, t) => x - A[t]), w = P(r).map((x, t) => x - A[t]); // how squarely a triangle faces the air: -1 .. 1
    const cr = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]]; return sg * cr[ax] / (Math.hypot(...cr) || 1); };
  if (f(a, b, d) + f(b, c, d) + f(a, b, c) + f(a, c, d) < 0) [b, d] = [d, b];
  const s1 = Math.min(f(a, b, c), f(a, c, d)), s2 = Math.min(f(a, b, d), f(b, c, d)); // split on the diagonal that keeps both halves facing out (at an arris the other folds one under)
  if (s1 >= s2) idx.push(a, b, c, a, c, d); else idx.push(a, b, d, b, c, d); };
for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
  const s0 = F[I(i, j, k)] > 0;
  if (i < nx - 1 && s0 !== F[I(i + 1, j, k)] > 0) quad(vid[C(i, j - 1, k - 1)], vid[C(i, j, k - 1)], vid[C(i, j, k)], vid[C(i, j - 1, k)], 0, s0 ? 1 : -1);
  if (j < ny - 1 && s0 !== F[I(i, j + 1, k)] > 0) quad(vid[C(i - 1, j, k - 1)], vid[C(i, j, k - 1)], vid[C(i, j, k)], vid[C(i - 1, j, k)], 1, s0 ? 1 : -1);
  if (k < nz - 1 && s0 !== F[I(i, j, k + 1)] > 0) quad(vid[C(i - 1, j - 1, k)], vid[C(i, j - 1, k)], vid[C(i, j, k)], vid[C(i - 1, j, k)], 2, s0 ? 1 : -1); }
const Pl = M(z, 'stucco', { color: 0xbcb0a0, tri: 1, macro: .12, grime: .05, dirt: .1, roughness: .66 }); // pale warm grey-beige lime plaster, hand-trowelled: soft tonal clouds, a faint sheen where light grazes
{ const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(pos.length / 3 * 2, 2)); g.setIndex(idx);
  add(Pl, g.translate(X0, 0, Z0)); z.skin = { tris: idx.length / 3, ms: Math.round(performance.now() - t0) }; }

// ---------- solids from the same field ----------
{ const run = (zs, y, dx, all) => { const r = []; let a = null; for (let x = ox; x <= -ox + 1e-6; x += dx) { const s = all ? zs.every(zc => y.every(h => air(x, h, zc) > 0)) : zs.some(zc => y.some(h => air(x, h, zc) > 0)); if (s && a === null) a = x; if (!s && a !== null) { r.push([a, x]); a = null; } } if (a !== null) r.push([a, -ox]); return r; };
  const layer = (z1, z2, dz, dx, ys, y1, y2, all) => { let prev = null, from = z1;
    const flush = to => { if (prev) for (const [a, b] of prev) solid(X0 + a - dx / 2, y1, Z0 + from, X0 + b - dx / 2, y2, Z0 + to); };
    for (let zc = z1; zc < z2 - 1e-6; zc += dz) { list = near(zc + dz / 2); const r = run([zc + .01, zc + dz / 2, zc + dz - .01], ys, dx, all), key = JSON.stringify(r);
      if (key !== JSON.stringify(prev)) { flush(zc); prev = r; from = zc; } }
    flush(z2); };
  layer(VZ, ZE, .2, .1, [.4, .9, 1.4, 1.9], 0, 2.3); // body height
  for (let y = 2.3; y < 10.1; y += .7) layer(VZ, ZE, .5, .25, [y + .05, y + .35, y + .65], y, y + .7, true); } // above: for the bounce light and a jump's head: solid only where the whole box is (a box that took any solid sample stood in a ledged hollow's air: the bounce drew its cells as dark steps)

// ---------- the floor, the pool ----------
const outline = (p, d) => { // the pool's edge grown by d: its near end's corners rounded RN, the far end's RF
  const rn = RN + d, rf = RF + d, x1 = -PW - d, x2 = PW + d, z1 = PZ1 - d, z2 = PZ2 + d;
  p.moveTo(x1 + rn, z1); p.lineTo(x2 - rn, z1); p.absarc(x2 - rn, z1 + rn, rn, -PI / 2, 0, false); p.lineTo(x2, z2 - rf); p.absarc(x2 - rf, z2 - rf, rf, 0, PI / 2, false);
  p.lineTo(x1 + rf, z2); p.absarc(x1 + rf, z2 - rf, rf, PI / 2, PI, false); p.lineTo(x1, z1 + rn); p.absarc(x1 + rn, z1 + rn, rn, PI, 1.5 * PI, false); return p; };
const slab = (sh, y, depth, o = {}) => new THREE.ExtrudeGeometry(sh, { depth, bevelEnabled: false, curveSegments: 24, ...o }).rotateX(PI / 2).translate(X0, y, Z0); // a plan (x, z) extruded down from y
const Dk = M(z, 'honed', { color: 0x8c7c6a, roughness: .12, macro: .12, wear: .2 }), St = M(z, 'honed', { color: 0xc8baa6, tri: 1, roughness: .24, wear: .4 }), Bn = M(z, 'honed', { color: 0xc8baa6, tri: 1, roughness: .26, wear: .45 }); // the deck's large pale honed slabs, the kerb and the benches of the same stone
{ const deck = new THREE.Shape().moveTo(-XE, VZ - 1.2).lineTo(XE, VZ - 1.2).lineTo(XE, ZE).lineTo(-XE, ZE).closePath(); deck.holes.push(outline(new THREE.Path(), .35));
  const g = slab(deck, 0, .3), uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / 2.4 + .25, uv.getY(i) / 2.4); add(Dk, g, true); // honed slabs 1.2 m square, one centred on the axis
  const cop = outline(new THREE.Shape(), .35); cop.holes.push(outline(new THREE.Path(), 0));
  add(St, slab(cop, -.005, .1, { bevelEnabled: true, bevelThickness: .028, bevelSize: .028, bevelSegments: 4 })); // the coping: a rounded stone kerb 2.3 cm proud, its nose over the water
  const bas = new THREE.Shape().moveTo(-PW - .8, PZ1 - .8).lineTo(PW + .8, PZ1 - .8).lineTo(PW + .8, PZ2 + .8).lineTo(-PW - .8, PZ2 + .8).closePath(); bas.holes.push(outline(new THREE.Path(), 0));
  const Bs = M(z, 'stucco', { color: 0x8a9893, tri: 1, roughness: .4, macro: .06, grime: 0, dirt: 0 }); /* a seamless pale grey-green render (the slabs' joints drew a grid through the water) */ add(Bs, slab(bas, -.1, 1.4)); box(Bs, X0 - PW - .1, -1.6, Z0 + PZ1 - .1, X0 + PW + .1, PF, Z0 + PZ2 + .1); } // the basin lined in the same pale honed stone, a little greyer: the turquoise comes from clear water over a pale lit floor
const inPool = (x, zc) => { const dx = Math.abs(x) - (PW - RN), dz = PZ1 + RN - zc; return Math.abs(x) < PW && zc > PZ1 && zc < PZ2 && (dx <= 0 || dz <= 0 || Math.hypot(dx, dz) < RN); };
flats.push([X0 - PW, Z0 + PZ1, X0 + PW, Z0 + PZ2, (x, zc) => inPool(x - X0, zc - Z0) ? PF : 0]);
pools.push([X0 - PW, Z0 + PZ1, X0 + PW, Z0 + PZ2, PF, 'cP', ['cP'], [.06, .17, .17]]);
solid(X0 - XE, -1.7, Z0 + VZ, X0 + XE, 0, Z0 + PZ1); solid(X0 - XE, -1.7, Z0 + PZ2, X0 + XE, 0, Z0 + ZE); // the deck round the basin
solid(X0 - XE, -1.7, Z0 + PZ1, X0 - PW, 0, Z0 + PZ2); solid(X0 + PW, -1.7, Z0 + PZ1, X0 + XE, 0, Z0 + PZ2);
for (let zc = PZ1; zc < PZ1 + RN - 1e-6; zc += .1) { const dz = PZ1 + RN - (zc + .05), h = PW - RN + Math.sqrt(Math.max(RN * RN - dz * dz, 0)); // the rounded corners, in 10 cm strips
  solid(X0 - PW, -1.7, Z0 + zc, X0 - h, 0, Z0 + zc + .1); solid(X0 + h, -1.7, Z0 + zc, X0 + PW, 0, Z0 + zc + .1); }

// ---------- the lift's doorway: cut through the skin's end wall; behind its plane solid, so no eye stands in the closed end ----------
box(Pl, X0 - 2, 0, Z0 + VZ - 1.5, X0 + 2, 4, Z0 + VZ - .04);
stop('B', 'cP', liftDoor(z, X0, 0, Z0 + VZ, 0));

// ---------- light ----------
const AMB = new THREE.Color(1, .47, .16), COVE = new THREE.Color(1, .52, .21); // the sconces' lamps amber, about 2300 K under the zone's neutral base; the coves' strips a little paler, about 2500 K
const faceAt = (x0, y, zc, dir) => { list = near(zc); let x = x0; while (air(x, y, zc) < 0 && Math.abs(x) < XE) x += dir * .01; return x; }; // the skin's face, going out from x0
for (const c of COLS) for (const s of [-1, 1]) { const x = faceAt(s * 6, 2.1, c, s); bowlSconce(z, X0 + x + s * .012, 2.1, Z0 + c, -s * PI / 2, { power: 55, col: AMB }); } // on every column's nave face
for (const c of COLS.slice(1)) for (const s of [-1, 1]) { const x = faceAt(s * AX, 1.9, c, s); bowlSconce(z, X0 + x + s * .012, 1.9, Z0 + c, -s * PI / 2, { power: 40, col: AMB }); } // on the aisles' outer walls, between the recesses
const aqua = new THREE.Color(.06, 1, .72); // turquoise LED lamps
for (let i = 0; i < 5; i++) { const c = 2 + i * 3.5, lamp = true; for (const s of [-1, 1]) { poolLight(z, X0 + s * PW, -.62, Z0 + c, -s * PI / 2, { emit: [0x40f0d8, 6] }); if (lamp) fixture(z, X0 + s * (PW - .25), -.62, Z0 + c, 14, undefined, aqua, { dir: [-s, 0, 0], cone: 1.4, p: 1.2, back: .7 }); } } // under the water, ten lenses evenly down the long walls, each with its lamp: a forward beam, most of it the glow scattered round the lens
fixture(z, X0, .4, Z0 + 23.36, 70, [.8, 0, 0], COVE, { dir: [0, 1, .4], cone: 1.5, p: .8, back: .1 }); // the niche's cove: a strip hidden low behind its bench, washing up the back: brightest at the foot, fading up the curve
const cove = COVE, RA = 3.4, RB = 2.55; // each dome's cove: four strips on the ledge behind its rim (the ledge's middle, a .3 m shelf the rim hides from below), on the diagonals, washing the dome
for (const b of [DOME[0]]) for (const q of [PI / 4, 3 * PI / 4, 5 * PI / 4, 7 * PI / 4]) { const tx = -RA * Math.sin(q), tz = RB * Math.cos(q), l = .7 / Math.hypot(tx, tz);
  fixture(z, X0 + RA * Math.cos(q), RIM + .06, Z0 + b + RB * Math.sin(q), 10, [tx * l, 0, tz * l], cove, { dir: [0, 1, 0], cone: 1.2, p: .8, back: 0 }); }


// ---------- the things in it ----------
for (const s of [-1, 1]) poolLadder(z, X0 + s * PW, 0, Z0 + PZ1 + RN + .7, -s * PI / 2); // the grab rails at the near end
const bench = (x, zc, ry, L) => { add(Bn, put(new RoundedBoxGeometry(L, .13, .52, 4, .03).translate(0, .385, 0), x, 0, zc, ry)); add(Bn, put(new RoundedBoxGeometry(L - .16, .34, .4, 3, .02).translate(0, .17, -.05), x, 0, zc, ry)); solidAt(x, 0, zc, ry, 0, .225, 0, L, .45, .52); }; // a thick top of the deck's stone, edges eased 3 cm, on a plinth set 11 cm back: a shadow under its front edge
bench(X0, Z0 + 23, PI, 2.4); towelRoll(z, X0 - .95, .45, Z0 + 23, .05); towelRoll(z, X0 + .95, .45, Z0 + 23, -.04); // in the niche, against its back
for (const b of BAYS) for (const s of [-1, 1]) { const x = s * 12.25, t = b - s * .45; bench(X0 + x, Z0 + b, -s * PI / 2, 1.6); // one in each aisle recess, against its back, a stack of towels at one end, a sconce over it
  towelRoll(z, X0 + x - .06, .45, Z0 + t, s * PI / 2); towelRoll(z, X0 + x + .06, .45, Z0 + t + .02, s * PI / 2 + .03); if (b === 8.5) towelRoll(z, X0 + x, .55, Z0 + t, s * PI / 2 - .02);
  const w = faceAt(s * 12, 1.75, b, s); bowlSconce(z, X0 + w + s * .012, 1.75, Z0 + b, -s * PI / 2, { power: 16, col: AMB }); }
