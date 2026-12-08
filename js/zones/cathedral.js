// The cathedral pool: a secluded pool under the ground, the lift's bottom stop (B). A broad still pool down the axis of a low hall whose
// columns, ribs and vault are one skin of pale lime plaster, as if clay had been smoothed by hand: four pairs of slender columns on soft
// broad feet, each dividing upward like a tree into thick rounded ribs that arch to its neighbours (across the nave, along the row, out to
// the aisle wall); between the ribs the vault's cells, smooth hollows higher than the ribs, a deep dome over each inner bay of the nave.
// The arches along the rows lead to aisles with recesses; on the axis at the far end a tall pointed niche glows from a cove behind its
// stone bench. Lit only by amber half-bowl sconces, the niche's cove, and the turquoise lamps under the water.
// It stands at ground level far out (every pool lies on the one plane WY, so a pool room cannot stand 200 m down), fully enclosed: local
// x across (-12.9..12.9), z along (-3.9 the lift's doorway .. 23.2 the niche's back), from X0, Z0.
// The skin: one field, a smooth union of solids (columns, ribs swept along arches, the walls and a shell of shallow domes over the ribs),
// with the recesses, the domes, the niche and the lift's doorway cut out of it (below). Meshed once at load by dual contouring on a 16 cm
// grid, so the skin is closed by construction (no seams to hide).
// Collision is rasterised from the same field: boxes over what is solid at body height (10 x 20 cm), coarser above for the ambient bake.
import * as THREE from 'three';
import { dark, zones, defZone } from '../core.js';
import { M, poolMats } from '../mat.js';
import { flats, pools, add, box, solid, stop, fixture, put, solidAt, RoundedBoxGeometry, LAMP } from '../build.js';
import { liftDoor, poolLadder } from '../props/metalwork.js';
import { poolLight, bowlSconce } from '../props/lights.js';
import { towelRoll } from '../props/structure.js';

const PI = Math.PI, X0 = -2000, Z0 = 2000;
const PW = 4.4, PZ1 = -1.3, PZ2 = 16.8, PF = -1.42, RN = 2.2, RF = .12, CW = .5; // the pool: half width, near and far ends, floor (1.3 m of water), corner radii near and far, the coping's width
const CX = 7.25, AX = 9.5, COLS = [-.8, 5.4, 11.6, 17.8], BAYS = [2.3, 8.5, 14.7], VZ = -3.9, WZ = VZ + .3, XE = 13.3, ZE = 23.7; // the column rows (x), the aisles' middles, the column pairs (z), the bays between them, the lift doorway's plane, the wall it stands in, the field's reach
defZone('cP', { music: 'vault', ...dark, step: 'stone', grp: 'cp', k: .6, curve: 'neutral', lampBase: 'neutral', bounce: true, exp: .21, bloom: .12, wet: .7, water: .3, band: -9, shimmer: .25,
  fog: [.03, .021, .013, .001], box: [X0 - XE, Z0 + VZ, X0 + XE, Z0 + ZE], probe: [X0, 2, Z0 + 9], env: [[X0 - XE, PF, Z0 + VZ], [X0 + XE, 10.4, Z0 + ZE]] });
const z = zones.cP;
poolMats(z);

// ---------- the field: positive in what is solid ----------
// Built as a structure of ribs, not as holes punched in mass. The solids: each column a slender tapered core on a soft foot; ribs, thick
// round tubes swept along arches, spring from inside each column at YS and divide upward like a tree's branches: a pointed transverse arch
// across the nave from each column to the axis (they meet in a soft junction), a round arch along each column row to the next column, one
// out to the aisle wall, and wall ribs on the walls where the vault meets them; over the ribs a shell of shallow domes, one per cell, whose
// edges run along the ribs' tops, so each cell is a smooth concave hollow higher than the ribs that bound it and every opening is the
// underside of a rib. The aisle walls, the end walls, the recesses, the niche and the lift's doorway as before.
const YS = 1.6, XW = 11.35, ZW = 22.1, ZL = [WZ, COLS[0], COLS[1], COLS[2], COLS[3], ZW], LIFT = .12; // ribs' springing (their arcs' centre height), the aisle walls' plane, the far wall, the cells' lines along z; the shell's edges stand this far over the ribs' axes
const sT = -1, aT = CX - sT, bT = 5.56, aA = (XW - CX) / 2, bA = 3.6, bL = 4.2, bW = 3.6; // the transverse division: from each column an arch rising to meet its twin over the axis at 7.2 m, a shallow point (a tight crossing, no hanging junction); the aisle ribs (5.2 m), the row's (5.8 m) and the walls' (5.2 m)
const BN = 1.8, BA = 1.8; // how far the nave's and the aisles' cells rise over their ribs
const DOMES = [1, 2, 3].map(i => [0, 6, (ZL[i] + ZL[i + 1]) / 2, 4, 3.9, 3.05]); // over each inner bay of the nave a deep central dome whose rim comes down to the junctions
const hyp = (a, b, c = 0) => Math.sqrt(a * a + b * b + c * c); // Math.hypot is several times slower, and the field is evaluated millions of times at load
const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k / 4; };
const arc = (s, a, b) => YS + b * Math.sqrt(Math.max(1 - (s / a) ** 2, 0)); // an arch's height at s from its centre
const sa = ax => (hyp(ax, .8) - .8) * CX / (hyp(CX, .8) - .8), T = ax => arc(sa(ax) - sT, aT, bT), A = ax => arc(ax - CX - aA, aA, bA); // the transverse and aisle ribs' axes by |x|
const bay = zc => { let i = 0; while (i < 4 && zc >= ZL[i + 1]) i++; return i; };
const row = (zc, b) => { const i = bay(zc); return i === 0 ? arc(zc - WZ, COLS[0] - WZ, b) : i === 4 ? arc(zc - ZW, ZW - COLS[3], b) : arc(zc - (ZL[i] + ZL[i + 1]) / 2, (ZL[i + 1] - ZL[i]) / 2, b); }; // the rows' arches; an end bay's half arch crowns at its wall
const ceil = (ax, zc) => { const i = bay(zc), v = Math.min(Math.max((zc - ZL[i]) / (ZL[i + 1] - ZL[i]), 0), 1), sv = Math.sin(PI * v); // the shell's height: per cell the higher of its two pairs of edges interpolated across it, softly, and a dome on top
  if (ax < CX) return -smin(-T(ax), -row(zc, bL), 1.2) + LIFT + BN * Math.cos(PI / 2 * ax / CX) * sv;
  const u = Math.min((ax - CX) / (XW - CX), 1); return -smin(-A(ax), -((1 - u) * row(zc, bL) + u * row(zc, bW)), 1.2) + LIFT + BA * Math.sin(PI * u) * sv; };
const RIBS = []; // [axis the rib's plane is fixed on (0 x, 2 z), its plane, its arc's centre along, half span, rise, range along, radius]
for (const c of ZL) RIBS.push([2, c, sT, aT, bT, 0, CX, .42], [2, c, CX + aA, aA, bA, CX, XW, .36]);
for (let i = 0; i < 5; i++) { const lo = ZL[i], hi = ZL[i + 1], m = i === 0 ? lo : i === 4 ? hi : (lo + hi) / 2, h = i === 0 || i === 4 ? hi - lo : (hi - lo) / 2;
  RIBS.push([0, CX, m, h, bL, lo, hi, .42], [0, XW, m, h, bW, lo, hi, .3]); }
const rib = (r, ax, y, zc) => { const [f, c, s0, a, b, lo, hi, R] = r, al = f ? (s0 === sT ? sa(ax) : ax) : zc, n = f ? zc - c : ax - c, s = al - s0, t = Math.min(Math.max((y - YS) / 3, 0), 1), rr = R * (.5 + .5 * t * t * (3 - 2 * t)); // slender where it gathers into its column, full where it branches
  let e; if (y < YS) { e = 1e9; for (const t of [s0 - a, s0 + a]) if (t >= lo - 1e-6 && t <= hi + 1e-6) e = Math.min(e, hyp(al - t, y - YS)); } // below its springing: the round end inside its column
  else { const dx = s / a, dy = (y - YS) / b, k0 = hyp(dx, dy), k1 = hyp(dx / a, dy / b); e = k1 > 1e-9 ? k0 * (k0 - 1) / k1 : b; }
  const rd = hyp(e, n) - rr; return y < YS ? rd : smin(rd, -smin(rr - .7 * Math.abs(n) + .714 * e, -.7 * rr - e, .22), .12); }; // a keel under the round: its soffit a clean line that catches the light
const col = (ax, y, zc, c) => { const rc = .28 + .12 * Math.max(1 - y / .6, 0) ** 2 + .1 * Math.min(Math.max((y - 1.5) / 2, 0), 1) ** 2; // slender and straight (.56 m), a small soft foot, widening a little where the ribs leave it
  return Math.max(.9 * (hyp(ax - CX, zc - c) - rc), y - 3.6); };
const REC = BAYS.map(b => [11.9, 0, b, 1, 3.2, 1.3]); // the aisles' recesses: ellipsoids into the outer walls
const ellf = (x, y, zc, e) => { const dx = (x - e[0]) / e[3], dy = (y - e[1]) / e[4], dz = (zc - e[2]) / e[5], k0 = hyp(dx, dy, dz), k1 = hyp(dx / e[3], dy / e[4], dz / e[5]); return k1 > 1e-9 ? k0 * (k0 - 1) / k1 : -1; };
const NZ = 22, ND = 1.2, NY = 1.4, NR = 5.8, NDd = 3.7; // the niche: where it starts to close, its depth, a vesica's middle, radius, offset
const niche = (x, y, zc) => { const px = Math.abs(x), py = y - NY, lens = -smin(NR - hyp(px + NDd, py), NR - hyp(px - NDd, py), .06); // the pointed outline, a crisp point
  const dx = x / 3, dy = (y - NY - .2) / 6, dz = (zc - NZ - .2) / 1.3, k0 = hyp(dx, dy, dz), back = k0 * (k0 - 1) / hyp(dx / 3, dy / 6, dz / 1.3); // an ovoid back, 1.4 m deep at the floor, still .5 m at the rim's sides: a real recess
  return Math.max(-smin(-lens, -back, .25), NZ - 2 - zc); }; // the two intersected smoothly
let list = { r: RIBS, c: ZL, e: REC, d: DOMES };
const air = (x, y, zc) => { // > 0 solid, < 0 the hall's air
  y = Math.max(y, 0); const ax = Math.abs(x), h = .02, c0 = ceil(ax, zc), gx = (ceil(ax + h, zc) - c0) / h, gz = (ceil(ax, zc + h) - c0) / h; // under the deck the walls run straight down
  let d = (y - c0) / Math.sqrt(1 + gx * gx + gz * gz); // the shell
  for (const w of [ax - XW, WZ - zc, zc - ZW]) d = -smin(-d, -w, .3); // the walls, the vault meeting them in a soft cove
  for (const e of list.e) d = smin(d, ellf(ax, y, zc, e), .3);
  for (const e of list.d) d = smin(d, ellf(ax, y, zc, e), .22); // a dome keeps a clear rim
  const kr = .15 + .45 * Math.min(Math.max((y - 3) / 2, 0), 1); // ribs kept apart low down (a bundle of four is still a slender waist), webbed where they branch
  let s = 1e9; for (const c of list.c) s = smin(s, col(ax, y, zc, c), .3); { let q = 1e9; for (const r of list.r) q = smin(q, rib(r, ax, y, zc), kr); s = smin(s, q, .3); } // flowing into their columns
  d = -smin(-d, s, .5); // and into the shell, each keeping its round underside
  d += .05 * Math.max(1 - y / .5, 0) ** 2; // a small soft foot to every wall and column
  d = smin(d, Math.max(ax - .55, y - 2.25, VZ - .2 - zc, zc - WZ - .3), .12); // the lift's doorway through its wall
  return zc > NZ - 2.5 ? smin(d, niche(x, y, zc), .05) : d; }; // its opening a clean arris
const near = zc => ({ r: RIBS.filter(r => r[0] ? Math.abs(zc - r[1]) < 1.2 : zc > r[5] - 1.2 && zc < r[6] + 1.2), c: ZL.filter(c => Math.abs(zc - c) < 1.6), e: REC.filter(e => Math.abs(zc - e[2]) < 2), d: DOMES.filter(e => Math.abs(zc - e[2]) < e[5] + .6) }); // what can touch a slice

// ---------- the skin: dual contouring ----------
// Each cell that the surface crosses gets one vertex where the tangent planes at its edges' crossings meet (least squares, pulled a little
// to their middle): on a smooth stretch that is on the surface, at an arris it is on the ridge itself, so a crease is a clean line, not the
// saw-tooth a surface-net's averaged vertex gives. The field is symmetric across the axis: half the cells are worked out, then mirrored.
const t0 = performance.now(), S = .16, nx = 169, ny = 68, nz = 177, ox = -S * (nx - 1) / 2, oy = -.3, oz = VZ - .5, F = new Float32Array(nx * ny * nz), I = (i, j, k) => i + nx * (j + ny * k);
{ const H = (nx - 1) / 2, lo = (q, n) => q - (q & 1), hi = (q, n) => Math.min(q - (q & 1) + 2, n - 1), on = (q, n) => !(q & 1) || q === n - 1, done = new Uint8Array(nx * ny * nz);
  const at = (i, j, k) => { const w = I(i, j, k); if (!done[w]) { if (list.k !== k) { list = near(oz + k * S); list.k = k; } F[w] = air(ox + i * S, oy + j * S, oz + k * S); done[w] = 1; } return F[w]; };
  for (let k = 0; k < nz; k++) if (on(k, nz)) for (let j = 0; j < ny; j++) if (on(j, ny)) for (let i = 0; i <= H; i++) if (on(i, nx)) at(i, j, k); // first every other node
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i <= H; i++) { const w = I(i, j, k); if (done[w]) continue; // then a node between them only near the surface: the field is a distance (slope about 1), so 8 corners all over .8 m from it on one side say this node is too
    let mn = 1e9, mx = -1e9, sm = 0; for (const c of [lo(k), hi(k, nz)]) for (const b of [lo(j), hi(j, ny)]) for (const a of [lo(i), Math.min(hi(i, nx), H)]) { const f = F[I(a, b, c)]; mn = Math.min(mn, f); mx = Math.max(mx, f); sm += f; }
    F[w] = mn > .8 || mx < -.8 ? sm / 8 : at(i, j, k); }
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < H; i++) F[I(nx - 1 - i, j, k)] = F[I(i, j, k)]; }
const vid = new Int32Array((nx - 1) * (ny - 1) * (nz - 1)).fill(-1), pos = [], nor = [], C = (i, j, k) => i + (nx - 1) * (j + (ny - 1) * k);
const grad = (x, y, zc, f0 = air(x, y, zc)) => [air(x + .01, y, zc) - f0, air(x, y + .01, zc) - f0, air(x, y, zc + .01) - f0]; // the bare forward difference over 1 cm (four samples, not six)
const EDGES = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
for (let k = 0; k < nz - 1; k++) { list = near(oz + (k + .5) * S); for (let j = 0; j < ny - 1; j++) for (let i = 0; i < (nx - 1) / 2; i++) {
  const v = []; let m = 0; for (let c = 0; c < 8; c++) { const f = F[I(i + (c & 1), j + (c >> 1 & 1), k + (c >> 2))]; v.push(f); if (f > 0) m |= 1 << c; }
  if (m === 0 || m === 255) continue;
  const x0 = ox + i * S, y0 = oy + j * S, z0 = oz + k * S, A = [0, 0, 0, 0, 0, 0], B = [0, 0, 0], c = [0, 0, 0], N = [0, 0, 0]; let n = 0;
  for (const [a, b] of EDGES) if ((m >> a & 1) !== (m >> b & 1)) { const t = v[a] / (v[a] - v[b]);
    const p = [x0 + ((a & 1) + ((b & 1) - (a & 1)) * t) * S, y0 + ((a >> 1 & 1) + ((b >> 1 & 1) - (a >> 1 & 1)) * t) * S, z0 + ((a >> 2) + ((b >> 2) - (a >> 2)) * t) * S];
    const g = grad(...p), l = hyp(...g) || 1, q = [g[0] / l, g[1] / l, g[2] / l], d = q[0] * p[0] + q[1] * p[1] + q[2] * p[2];
    A[0] += q[0] * q[0]; A[1] += q[0] * q[1]; A[2] += q[0] * q[2]; A[3] += q[1] * q[1]; A[4] += q[1] * q[2]; A[5] += q[2] * q[2];
    for (let t2 = 0; t2 < 3; t2++) { B[t2] += q[t2] * d; c[t2] += p[t2]; N[t2] += q[t2]; } n++; }
  for (let t2 = 0; t2 < 3; t2++) c[t2] /= n;
  const L = .04 * n; A[0] += L; A[3] += L; A[5] += L; for (let t2 = 0; t2 < 3; t2++) B[t2] += L * c[t2]; // pulled toward the crossings' middle where the planes are near parallel
  const det = A[0] * (A[3] * A[5] - A[4] * A[4]) - A[1] * (A[1] * A[5] - A[4] * A[2]) + A[2] * (A[1] * A[4] - A[3] * A[2]);
  let p = [(B[0] * (A[3] * A[5] - A[4] * A[4]) - A[1] * (B[1] * A[5] - A[4] * B[2]) + A[2] * (B[1] * A[4] - A[3] * B[2])) / det,
    (A[0] * (B[1] * A[5] - B[2] * A[4]) - B[0] * (A[1] * A[5] - A[4] * A[2]) + A[2] * (A[1] * B[2] - B[1] * A[2])) / det,
    (A[0] * (A[3] * B[2] - A[4] * B[1]) - A[1] * (A[1] * B[2] - B[1] * A[2]) + B[0] * (A[1] * A[4] - A[3] * A[2])) / det];
  p = [Math.min(Math.max(p[0], x0), x0 + S), Math.min(Math.max(p[1], y0), y0 + S), Math.min(Math.max(p[2], z0), z0 + S)];
  for (let it = 0; it < 2; it++) { const f = air(...p), g = grad(p[0], p[1], p[2], f), gg = g[0] * g[0] + g[1] * g[1] + g[2] * g[2]; if (gg < 1e-10 || Math.abs(f) < 1e-4) break; p = p.map((q, t) => q - .01 * f * g[t] / gg); } // onto the surface (grad is the bare difference over 1 cm): an arris's narrow fillet, not the planes' meeting point beyond it (a spike)
  p = [Math.min(Math.max(p[0], x0), x0 + S), Math.min(Math.max(p[1], y0), y0 + S), Math.min(Math.max(p[2], z0), z0 + S)];
  const l = hyp(...N) || 1, w = C(i, j, k), w2 = C(nx - 2 - i, j, k);
  vid[w] = pos.length / 3; pos.push(...p); nor.push(-N[0] / l, -N[1] / l, -N[2] / l);
  vid[w2] = pos.length / 3; pos.push(-p[0], p[1], p[2]); nor.push(N[0] / l, -N[1] / l, -N[2] / l); } }
const idx = [], quad = (a, b, c, d, ax, sg) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; // a quad of four cells' vertices round a grid edge on axis ax, turned to face the air (sg along it)
  const P = q => [pos[3 * q], pos[3 * q + 1], pos[3 * q + 2]], f = (p, q, r) => { const A = P(p), u = P(q).map((x, t) => x - A[t]), w = P(r).map((x, t) => x - A[t]); // how squarely a triangle faces the air: -1 .. 1
    const cr = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]]; return sg * cr[ax] / (hyp(...cr) || 1); };
  if (f(a, b, d) + f(b, c, d) + f(a, b, c) + f(a, c, d) < 0) [b, d] = [d, b];
  const s1 = Math.min(f(a, b, c), f(a, c, d)), s2 = Math.min(f(a, b, d), f(b, c, d)); // split on the diagonal that keeps both halves facing out (at an arris the other folds one under)
  const tri = (p, q, r) => { const A = P(p), u = P(q).map((x, t) => x - A[t]), w = P(r).map((x, t) => x - A[t]), cr = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
    let dn = 0; for (const v of [p, q, r]) for (let t = 0; t < 3; t++) dn += cr[t] * nor[3 * v + t];
    if (dn < 0) idx.push(p, r, q); else idx.push(p, q, r); }; // a sliver folded under still faces the air (culled, it showed the void behind as a small bright triangle)
  if (s1 >= s2) { tri(a, b, c); tri(a, c, d); } else { tri(a, b, d); tri(b, c, d); } };
for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
  const s0 = F[I(i, j, k)] > 0;
  if (i < nx - 1 && s0 !== F[I(i + 1, j, k)] > 0) quad(vid[C(i, j - 1, k - 1)], vid[C(i, j, k - 1)], vid[C(i, j, k)], vid[C(i, j - 1, k)], 0, s0 ? 1 : -1);
  if (j < ny - 1 && s0 !== F[I(i, j + 1, k)] > 0) quad(vid[C(i - 1, j, k - 1)], vid[C(i, j, k - 1)], vid[C(i, j, k)], vid[C(i - 1, j, k)], 1, s0 ? 1 : -1);
  if (k < nz - 1 && s0 !== F[I(i, j, k + 1)] > 0) quad(vid[C(i - 1, j - 1, k)], vid[C(i, j - 1, k)], vid[C(i, j, k)], vid[C(i - 1, j, k)], 2, s0 ? 1 : -1); }
const Pl = M(z, 'stucco', { color: 0x9c9082, tri: 1, macro: .05, grime: 0, dirt: 0, roughness: .6 }); // pale warm grey-beige lime plaster, hand-trowelled: soft tonal clouds, a faint sheen where light grazes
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
const Dk = M(z, 'honed', { color: 0x8c7c6a, roughness: .12, macro: .12, wear: .2 }), St = M(z, 'honed', { color: 0xc8baa6, tri: 1, roughness: .24, wear: .4 }), Bn = M(z, 'stucco', { color: 0xd4c8b6, tri: 1, roughness: .4, macro: .04, grime: 0, dirt: 0 }); // the deck's pale honed limestone slabs, glossy enough to carry the lamps; the kerb and the benches a paler stone
{ const deck = new THREE.Shape().moveTo(-XE, VZ - 1.2).lineTo(XE, VZ - 1.2).lineTo(XE, ZE).lineTo(-XE, ZE).closePath(); deck.holes.push(outline(new THREE.Path(), .35));
  const g = slab(deck, 0, .3), uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / 2.4 + .25, uv.getY(i) / 2.4); add(Dk, g, true); // honed slabs 1.2 m square, one centred on the axis
  const cop = outline(new THREE.Shape(), CW); cop.holes.push(outline(new THREE.Path(), 0));
  add(St, slab(cop, .015, .12, { bevelEnabled: true, bevelThickness: .035, bevelSize: .035, bevelSegments: 5 })); // the coping: a band of paler stone 5 cm proud of the deck, its bullnose 3.5 cm over the water
  const bas = new THREE.Shape().moveTo(-PW - .8, PZ1 - .8).lineTo(PW + .8, PZ1 - .8).lineTo(PW + .8, PZ2 + .8).lineTo(-PW - .8, PZ2 + .8).closePath(); bas.holes.push(outline(new THREE.Path(), 0));
  const Bs = M(z, 'stucco', { color: 0x6f807a, tri: 1, roughness: .4, macro: .06, grime: 0, dirt: 0 }); /* a seamless dark grey-green render, as such pools are lined (the slabs' joints drew a grid through the water) */ add(Bs, slab(bas, -.1, 1.4)); box(Bs, X0 - PW - .1, -1.6, Z0 + PZ1 - .1, X0 + PW + .1, PF, Z0 + PZ2 + .1); } // a dark basin: the water nearly black in the middle, turquoise only round each lamp, a mirror of the lit vault
const inPool = (x, zc) => { const dx = Math.abs(x) - (PW - RN), dz = PZ1 + RN - zc; return Math.abs(x) < PW && zc > PZ1 && zc < PZ2 && (dx <= 0 || dz <= 0 || hyp(dx, dz) < RN); };
const rim = (x, zc) => { const r = zc < PZ1 + RN ? RN : RF, qx = Math.abs(x) - PW + r, qz = Math.abs(zc - (PZ1 + PZ2) / 2) - (PZ2 - PZ1) / 2 + r; return hyp(Math.max(qx, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qz), 0) - r; }; // how far out of the pool's edge
flats.push([X0 - PW - CW - .04, Z0 + PZ1 - CW - .04, X0 + PW + CW + .04, Z0 + PZ2 + CW + .04, (x, zc) => inPool(x - X0, zc - Z0) ? PF : rim(x - X0, zc - Z0) < CW + .035 ? .05 : 0]); // the coping's top underfoot
pools.push([X0 - PW, Z0 + PZ1, X0 + PW, Z0 + PZ2, PF, 'cP', ['cP'], [.003, .01, .009]]);
solid(X0 - XE, -1.7, Z0 + VZ, X0 + XE, 0, Z0 + PZ1); solid(X0 - XE, -1.7, Z0 + PZ2, X0 + XE, 0, Z0 + ZE); // the deck round the basin
solid(X0 - XE, -1.7, Z0 + PZ1, X0 - PW, 0, Z0 + PZ2); solid(X0 + PW, -1.7, Z0 + PZ1, X0 + XE, 0, Z0 + PZ2);
for (let zc = PZ1; zc < PZ1 + RN - 1e-6; zc += .1) { const dz = PZ1 + RN - (zc + .05), h = PW - RN + Math.sqrt(Math.max(RN * RN - dz * dz, 0)); // the rounded corners, in 10 cm strips
  solid(X0 - PW, -1.7, Z0 + zc, X0 - h, 0, Z0 + zc + .1); solid(X0 + h, -1.7, Z0 + zc, X0 + PW, 0, Z0 + zc + .1); }

// ---------- the lift's doorway: cut through the skin's end wall; behind its plane solid, so no eye stands in the closed end ----------
box(Pl, X0 - 2, 0, Z0 + VZ - 1.5, X0 + 2, 4, Z0 + VZ - .04);
stop('B', 'cP', liftDoor(z, X0, 0, Z0 + VZ, 0));

// ---------- light ----------
const AMB = new THREE.Color(1, .55, .22), COVE = new THREE.Color(1, .58, .25); // the sconces' lamps and the coves' strips amber, about 2400 K under the zone's neutral base: amber light on a near-neutral plaster reads cream, not sepia
const faceAt = (x0, y, zc, dir) => { list = near(zc); let x = x0; while (air(x, y, zc) < 0 && Math.abs(x) < XE) x += dir * .01; return x; }; // the skin's face, going out from x0
const SR = .24, SG = 5, FAN = { off: .8, r: SR, shape: { cone: 1.6, p: 1, back: .12 } }; // the lamp low in the bowl close to the wall, its fan tight: bright at the cup, gone within a metre or so, a faint glow below
for (const c of COLS) for (const s of [-1, 1]) { const x = faceAt(s * 6, 2.5, c, s); bowlSconce(z, X0 + x + s * .012, 2.5, Z0 + c, -s * PI / 2, { power: 380, r: SR, col: AMB, off: .8, glow: SG, shape: { dir: [-s * .9, 1, 0], cone: 1.35, p: .7, back: .06 } }); } // on every column's nave face, its fan leaning out over the nave: up the column's face and out along the undersides of the ribs that leave it
for (const c of COLS.slice(1)) for (const s of [-1, 1]) { const x = faceAt(s * AX, 1.9, c, s); bowlSconce(z, X0 + x + s * .012, 1.9, Z0 + c, -s * PI / 2, { power: 70, col: AMB, glow: SG, ...FAN }); } // on the aisles' outer walls, between the recesses
const aqua = new THREE.Color(.06, 1, .72); // turquoise LED lamps
for (let i = 0; i < 5; i++) { const c = 1.2 + i * 3.6; for (const s of [-1, 1]) { poolLight(z, X0 + s * PW, -.62, Z0 + c, -s * PI / 2, { emit: [0x40f0d8, 28], d: .22 }); fixture(z, X0 + s * (PW - .14), -.62, Z0 + c, 26, undefined, aqua, { dir: [-s, 0, 0], cone: 1.4, p: 1.2, back: .7 }); } } // under the water, ten small lenses evenly down the long walls, each a bright point with a soft spill round it on the dark basin
for (const zc of [COLS[0], COLS[1], COLS[2]]) fixture(z, X0, 7.4, Z0 + zc + 1.2, 30, [.5, 0, 0], COVE, { dir: [0, .45, 1], cone: 1.3, p: 1, back: 0 }); // a strip hidden on top of each junction where the transverse ribs meet over the axis, washing the dome behind it: the warm glow over the junction
fixture(z, X0, .3, Z0 + 23.36, 80, [1, 0, 0], COVE, { dir: [0, 1, .25], cone: 1.3, p: .6, back: .03 }); // the niche's cove: a strip hidden low behind its bench, washing up the back: brightest at the foot, fading up the curve (main's at 200 clipped to a white bar)


// ---------- the things in it ----------
for (const s of [-1, 1]) poolLadder(z, X0 + s * PW, .05, Z0 + PZ1 + RN + .7, -s * PI / 2, { r: .025, mirror: true, h: 1.02, bend: .26 }); // the grab rails on the long sides just past the near end's curves, facing across the water: in the first sight's foreground; set on the coping
const shaft = y => .28 + .12 * Math.max(1 - y / .6, 0) ** 2 + .05 / .9 * Math.max(1 - y / .5, 0) ** 2, FT = .56; // the shaft's radius as col() and the field's foot make it; the foot's top
const footR = y => { const t = Math.min(Math.max((y - .25) / .25, 0), 1); return shaft(y) + .01 + .02 * t * t * (3 - 2 * t) + .13 * Math.max(1 - y / .32, 0) ** 2; }; // a column's foot in its own plaster: a sleeve over the shaft flaring in a concave cove to 14 cm beyond it at the deck, 3 cm proud at its top
const FOOT = [[footR(0) - .014, -.01], [footR(0) - .005, .004]]; for (let i = 1; i <= 20; i++) { const y = .012 + (FT - .032) * (i / 20) ** 1.6; FOOT.push([footR(y), y]); } // an eased toe (a fine shadow line on the deck), the cove
for (let k = 0; k <= 7; k++) { const a = k / 7 * 2.44; FOOT.push([shaft(FT) + .01 + .02 * Math.cos(a), FT - .02 + .02 * Math.sin(a)]); } FOOT.push([shaft(FT) - .05, FT - .07]); // its own rounded lip (2 cm), its inner face falling steeply into the shaft, so the skin's ragged line where they meet lies below the lip's sight line
const FG = new THREE.LatheGeometry(FOOT.map(([r, y]) => new THREE.Vector2(r, y)), 64);
for (const c of COLS) for (const s of [-1, 1]) { add(Pl, FG.clone().translate(X0 + s * CX, 0, Z0 + c)); solid(X0 + s * CX - .42, 0, Z0 + c - .42, X0 + s * CX + .42, .1, Z0 + c + .42); }
const TW = { length: .42, r: .075 }; // a bath towel rolled
const bench = (x, zc, ry, L) => { add(Bn, put(new RoundedBoxGeometry(L, .46, .62, 6, .1).translate(0, .23, 0), x, 0, zc, ry)); solidAt(x, 0, zc, ry, 0, .23, 0, L, .46, .62); }; // a chunky plinth of honed stone, 46 cm high, every edge rounded 10 cm
add(Bn, put(new RoundedBoxGeometry(2.4, .44, .5, 6, .07).translate(0, .22, 0), X0, 0, Z0 + 23, PI)); solidAt(X0, 0, Z0 + 23, PI, 0, .22, 0, 2.4, .44, .5); towelRoll(z, X0 - .95, .45, Z0 + 23, .05); towelRoll(z, X0 + .95, .45, Z0 + 23, -.04); // in the niche, against its back: main's block and towels
for (const b of BAYS) for (const s of [-1, 1]) { const x = s * 12.2, t = b - s * .45; bench(X0 + x, Z0 + b, -s * PI / 2, 2); // one in each aisle recess, against its back, towels at one end, a sconce over it
  towelRoll(z, X0 + x - .08, .535, Z0 + t, s * PI / 2, TW); towelRoll(z, X0 + x + .08, .535, Z0 + t + .02, s * PI / 2 + .03, TW); if (b === 8.5) towelRoll(z, X0 + x, .66, Z0 + t, s * PI / 2 - .02, TW);
  const w = faceAt(s * 12, 1.75, b, s); bowlSconce(z, X0 + w + s * .012, 1.75, Z0 + b, -s * PI / 2, { power: 40, col: AMB, glow: SG, off: .8, r: SR, shape: { ...FAN.shape, back: .3 } }); }
