// The cathedral pool: a secluded pool under the ground, the lift's bottom stop (B). A long still pool down the axis of a low hall whose
// columns, arches and vault are one smooth skin of sand-coloured plaster, as if clay had been smoothed by hand: each column rises from the
// deck as a thick trunk, narrows at its waist and flares into the vault with no capital; between the flares the ceiling opens into ovoid
// domes; soft arches lead off to side aisles with dark recesses; on the axis at the far end a tall pointed niche glows from a hidden strip
// over a stone bench. Lit only by alabaster half-bowl sconces, a few concealed warm lights in the hollows and the turquoise lamps under the water.
// It stands at ground level far out (every pool lies on the one plane WY, so a pool room cannot stand 200 m down), fully enclosed: local
// x across (-8.7..8.7), z along (-3.9 the lift's doorway .. 28.4 the niche's back), from X0, Z0.
// The skin: the hall's air is a smooth union of ellipsoids (nave bays, aisle bays, recesses, domes, scoops, the vestibule) and a pointed niche;
// the solid left between them is the columns and vault. Meshed once at load by surface nets on a 15 cm grid, each vertex projected onto the
// surface and shaded by the field's gradient (smooth, no facet on a silhouette), so the skin is closed by construction (no seams to hide).
// Collision is rasterised from the same field: boxes over what is solid at body height (10 x 20 cm), coarser above for the ambient bake.
import * as THREE from 'three';
import { dark, zones, defZone } from '../core.js';
import { M, poolMats } from '../mat.js';
import { flats, pools, add, box, solid, stop, fixture } from '../build.js';
import { liftDoor, poolLadder } from '../props/metalwork.js';
import { poolLight, bowlSconce } from '../props/lights.js';
import { stoneBench, towelRoll } from '../props/structure.js';

const PI = Math.PI, X0 = -2000, Z0 = 2000;
const PW = 2.5, PZ1 = 1, PZ2 = 21, PF = -1.42, RN = 1.6, RF = .12; // the pool: half width, near and far ends, floor (1.3 m of water), corner radii near and far
const COLS = [3, 7, 11, 15, 19, 23], BAYS = [1, 5, 9, 13, 17, 21, 25], VZ = -3.9; // the columns' rows (z), the bays between them, the lift doorway's plane
defZone('cP', { music: 'vault', ...dark, step: 'stone', grp: 'cp', k: .6, exp: .48, tint: [1.03, 1, .93], bloom: .12, sat: .92, wet: .7, water: .3, band: -9, shimmer: 0, caus: .2,
  fog: [.03, .021, .013, .005], box: [X0 - 8.6, Z0 + VZ, X0 + 8.6, Z0 + 28.6], probe: [X0, 2, Z0 + 12], env: [[X0 - 8.6, PF, Z0 + VZ], [X0 + 8.6, 6.3, Z0 + 28.9]] });
const z = zones.cP;
poolMats(z);

// ---------- the field: negative in the hall's air ----------
const E = []; // ellipsoids [x, y, z, rx, ry, rz], mirrored across the axis
const ell = (x, y, zc, a, b, c) => { E.push([x, y, zc, a, b, c]); if (x) E.push([-x, y, zc, a, b, c]); };
for (const b of BAYS) { ell(0, 1.3, b, 4.7, 4.4, 2.8); ell(5.5, 1, b, 1.7, 2.9, 2.6); } // the nave's bays and the aisles' (where the two meet between columns: the side arches)
ell(5.5, .6, 13, 1.1, 2.2, 13.6); ell(0, 1.3, 13, 3, 4, 13.4); // each aisle's run, and the nave's: its barrel under the domes turns the bays' ridges into a web from column to column, so it walks through behind the columns
for (const b of BAYS.slice(1, -1)) { ell(7.2, .9, b, 1, 2.2, 1.1); ell(0, 4.9, b, 1.9, 1.3, 1.5); ell(4.3, 3.6, b, .9, 1, 1.3); } // the recesses, the domes over each bay, the scoops over the side arches
ell(0, .9, -2.5, 1.4, 2.6, 2.2); // the vestibule from the lift
const K = .55, NZ = 27.7, ND = 1.05, NY = 1.1, NR = 3.6, NDd = 2.5, NB = Math.sqrt(NR * NR - NDd * NDd); // blend; the niche: where it starts to close, its depth, a vesica's middle, radius, offset
const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k / 4; };
const niche = (x, y, zc) => { const px = Math.abs(x), py = y - NY, lens = -smin(NR - Math.hypot(px + NDd, py), NR - Math.hypot(px - NDd, py), .3); // the pointed outline, its crease softened
  const dx = x / 1.25, dy = (y - NY - .2) / 3.1, dz = (zc - NZ + .6) / (ND + .6), k0 = Math.hypot(dx, dy, dz), back = k0 * (k0 - 1) / Math.hypot(dx / 1.25, dy / 3.1, dz / (ND + .6)); // an ovoid back
  return Math.max(-smin(-lens, -back, .25), NZ - 2 - zc); }; // the two intersected smoothly
let list = E;
const air = (x, y, zc) => {
  y = Math.max(y, 0); let d = 1e9; // under the deck the walls run straight down
  for (let i = 0; i < list.length; i++) { const e = list[i], dx = (x - e[0]) / e[3], dy = (y - e[1]) / e[4], dz = (zc - e[2]) / e[5];
    const k0 = Math.sqrt(dx * dx + dy * dy + dz * dz), k1 = Math.sqrt((dx / e[3]) ** 2 + (dy / e[4]) ** 2 + (dz / e[5]) ** 2);
    d = smin(d, k1 > 1e-9 ? k0 * (k0 - 1) / k1 : -1, K); }
  return zc > NZ - 2.5 ? smin(d, niche(x, y, zc), .14) : d; };
const near = zc => E.filter(e => Math.abs(zc - e[2]) < e[5] + .9); // what can touch a slice (a farther ellipsoid is more than the blend away)

// ---------- the skin: surface nets ----------
const t0 = performance.now(), S = .15, ox = -8.7, oy = -.3, oz = -5.1, nx = 117, ny = 48, nz = 230, F = new Float32Array(nx * ny * nz), I = (i, j, k) => i + nx * (j + ny * k);
for (let k = 0; k < nz; k++) { list = near(oz + k * S); for (let j = 0; j < ny; j++) for (let i = 0; i <= 58; i++) F[I(i, j, k)] = F[I(nx - 1 - i, j, k)] = air(ox + i * S, oy + j * S, oz + k * S); }
const vid = new Int32Array((nx - 1) * (ny - 1) * (nz - 1)).fill(-1), pos = [], nor = [], C = (i, j, k) => i + (nx - 1) * (j + (ny - 1) * k);
const grad = (x, y, zc) => { const e = .01; return [air(x + e, y, zc) - air(x - e, y, zc), air(x, y + e, zc) - air(x, y - e, zc), air(x, y, zc + e) - air(x, y, zc - e)].map(v => v / (2 * e)); };
const EDGES = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
for (let k = 0; k < nz - 1; k++) { list = near(oz + (k + .5) * S); for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
  const v = []; let m = 0; for (let c = 0; c < 8; c++) { const f = F[I(i + (c & 1), j + (c >> 1 & 1), k + (c >> 2))]; v.push(f); if (f > 0) m |= 1 << c; }
  if (m === 0 || m === 255) continue;
  let px = 0, py = 0, pz = 0, n = 0;
  for (const [a, b] of EDGES) if ((m >> a & 1) !== (m >> b & 1)) { const t = v[a] / (v[a] - v[b]); px += (a & 1) + ((b & 1) - (a & 1)) * t; py += (a >> 1 & 1) + ((b >> 1 & 1) - (a >> 1 & 1)) * t; pz += (a >> 2) + ((b >> 2) - (a >> 2)) * t; n++; }
  let p = [ox + (i + px / n) * S, oy + (j + py / n) * S, oz + (k + pz / n) * S];
  for (let it = 0; it < 2; it++) { const f = air(...p), g = grad(...p), gg = g[0] * g[0] + g[1] * g[1] + g[2] * g[2]; if (gg < 1e-8) break; // onto the surface, within the cell's reach
    p = p.map((c, a) => c - f * g[a] / gg); }
  p[0] = Math.min(Math.max(p[0], ox + (i - .5) * S), ox + (i + 1.5) * S); p[1] = Math.min(Math.max(p[1], oy + (j - .5) * S), oy + (j + 1.5) * S); p[2] = Math.min(Math.max(p[2], oz + (k - .5) * S), oz + (k + 1.5) * S);
  const g = grad(...p), l = Math.hypot(...g) || 1; vid[C(i, j, k)] = pos.length / 3; pos.push(...p); nor.push(-g[0] / l, -g[1] / l, -g[2] / l); } }
const idx = [], quad = (a, b, c, d) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; // a quad of four cells' vertices, turned to face the air, split on its shorter diagonal
  const P = q => [pos[3 * q], pos[3 * q + 1], pos[3 * q + 2]], A = P(a), B = P(b), Cc = P(c), D = P(d), u = B.map((x, t) => x - A[t]), w = D.map((x, t) => x - A[t]);
  const cr = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]], nn = [0, 1, 2].map(t => nor[3 * a + t] + nor[3 * b + t] + nor[3 * c + t] + nor[3 * d + t]);
  if (cr[0] * nn[0] + cr[1] * nn[1] + cr[2] * nn[2] < 0) [b, d] = [d, b];
  const d1 = Math.hypot(...A.map((x, t) => x - Cc[t])), d2 = Math.hypot(...B.map((x, t) => x - D[t]));
  if (d1 <= d2) idx.push(a, b, c, a, c, d); else idx.push(a, b, d, b, c, d); };
for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
  const s0 = F[I(i, j, k)] > 0;
  if (i < nx - 1 && s0 !== F[I(i + 1, j, k)] > 0) quad(vid[C(i, j - 1, k - 1)], vid[C(i, j, k - 1)], vid[C(i, j, k)], vid[C(i, j - 1, k)]);
  if (j < ny - 1 && s0 !== F[I(i, j + 1, k)] > 0) quad(vid[C(i - 1, j, k - 1)], vid[C(i, j, k - 1)], vid[C(i, j, k)], vid[C(i - 1, j, k)]);
  if (k < nz - 1 && s0 !== F[I(i, j, k + 1)] > 0) quad(vid[C(i - 1, j - 1, k)], vid[C(i, j - 1, k)], vid[C(i, j, k)], vid[C(i - 1, j, k)]); }
const Pl = M(z, 'stucco', { color: 0xe4caa4, tri: 1, macro: .22, grime: .12, dirt: .3, roughness: .82 }); // hand-trowelled sand plaster
{ const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(pos.length / 3 * 2, 2)); g.setIndex(idx);
  add(Pl, g.translate(X0, 0, Z0)); z.skin = { tris: idx.length / 3, ms: Math.round(performance.now() - t0) }; }

// ---------- solids from the same field ----------
{ const run = (zs, y, dx) => { const r = []; let a = null; for (let x = ox; x <= -ox + 1e-6; x += dx) { const s = zs.some(zc => y.some(h => air(x, h, zc) > 0)); if (s && a === null) a = x; if (!s && a !== null) { r.push([a, x]); a = null; } } if (a !== null) r.push([a, -ox]); return r; };
  const layer = (z1, z2, dz, dx, ys, y1, y2) => { let prev = null, from = z1;
    const flush = to => { if (prev) for (const [a, b] of prev) solid(X0 + a - dx / 2, y1, Z0 + from, X0 + b - dx / 2, y2, Z0 + to); };
    for (let zc = z1; zc < z2 - 1e-6; zc += dz) { list = near(zc + dz / 2); const r = run([zc + .01, zc + dz / 2, zc + dz - .01], ys, dx), key = JSON.stringify(r);
      if (key !== JSON.stringify(prev)) { flush(zc); prev = r; from = zc; } }
    flush(z2); };
  layer(VZ, 29, .2, .1, [.4, .9, 1.4, 1.9], 0, 2.3); // body height
  for (let y = 2.3; y < 6.3; y += .7) layer(VZ, 29, .5, .25, [y + .05, y + .35, y + .65], y, y + .7); } // above: for the bounce light and a jump's head

// ---------- the floor, the pool ----------
const outline = (p, d) => { // the pool's edge grown by d: its near end's corners rounded RN, the far end's RF
  const rn = RN + d, rf = RF + d, x1 = -PW - d, x2 = PW + d, z1 = PZ1 - d, z2 = PZ2 + d;
  p.moveTo(x1 + rn, z1); p.lineTo(x2 - rn, z1); p.absarc(x2 - rn, z1 + rn, rn, -PI / 2, 0, false); p.lineTo(x2, z2 - rf); p.absarc(x2 - rf, z2 - rf, rf, 0, PI / 2, false);
  p.lineTo(x1 + rf, z2); p.absarc(x1 + rf, z2 - rf, rf, PI / 2, PI, false); p.lineTo(x1, z1 + rn); p.absarc(x1 + rn, z1 + rn, rn, PI, 1.5 * PI, false); return p; };
const slab = (sh, y, depth, o = {}) => new THREE.ExtrudeGeometry(sh, { depth, bevelEnabled: false, curveSegments: 24, ...o }).rotateX(PI / 2).translate(X0, y, Z0); // a plan (x, z) extruded down from y
const Dk = M(z, 'limestone', { color: 0xdcc6a4, roughness: .26, macro: .15, wear: .2 }), St = M(z, 'limestone', { color: 0xe4cfae, roughness: .3, wear: .35 }), Bn = M(z, 'stucco', { color: 0xe6d0ae, tri: 1, roughness: .55, macro: .1, grime: .05 }); // the deck's honed slabs, the coping
{ const deck = new THREE.Shape().moveTo(-8.8, VZ - 1.2).lineTo(8.8, VZ - 1.2).lineTo(8.8, 29).lineTo(-8.8, 29).closePath(); deck.holes.push(outline(new THREE.Path(), .35));
  const g = slab(deck, 0, .3), uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / 3, uv.getY(i) / 3); add(Dk, g, true); // honed slabs 1.2 x .9 m
  const cop = outline(new THREE.Shape(), .35); cop.holes.push(outline(new THREE.Path(), 0));
  add(St, slab(cop, -.005, .1, { bevelEnabled: true, bevelThickness: .028, bevelSize: .028, bevelSegments: 4 })); // the coping: a rounded stone kerb 2.3 cm proud, its nose over the water
  const bas = new THREE.Shape().moveTo(-3.3, .2).lineTo(3.3, .2).lineTo(3.3, 21.8).lineTo(-3.3, 21.8).closePath(); bas.holes.push(outline(new THREE.Path(), 0));
  const Bs = M(z, 'plaster', { color: 0x16201e, roughness: .22, macro: .2, grime: 0, dirt: 0 }); add(Bs, slab(bas, -.1, 1.4)); box(Bs, X0 - PW - .1, -1.6, Z0 + PZ1 - .1, X0 + PW + .1, PF, Z0 + PZ2 + .1); } // the basin's walls and floor: dark polished lime plaster, no tile grid to break the mirror
const inPool = (x, zc) => { const dx = Math.abs(x) - (PW - RN), dz = PZ1 + RN - zc; return Math.abs(x) < PW && zc > PZ1 && zc < PZ2 && (dx <= 0 || dz <= 0 || Math.hypot(dx, dz) < RN); };
flats.push([X0 - PW, Z0 + PZ1, X0 + PW, Z0 + PZ2, (x, zc) => inPool(x - X0, zc - Z0) ? PF : 0]);
pools.push([X0 - PW, Z0 + PZ1, X0 + PW, Z0 + PZ2, PF, 'cP', ['cP'], [.004, .02, .018]]);
solid(X0 - 8.8, -1.7, Z0 + VZ, X0 + 8.8, 0, Z0 + PZ1); solid(X0 - 8.8, -1.7, Z0 + PZ2, X0 + 8.8, 0, Z0 + 29); // the deck round the basin
solid(X0 - 8.8, -1.7, Z0 + PZ1, X0 - PW, 0, Z0 + PZ2); solid(X0 + PW, -1.7, Z0 + PZ1, X0 + 8.8, 0, Z0 + PZ2);
for (let zc = PZ1; zc < PZ1 + RN - 1e-6; zc += .1) { const dz = PZ1 + RN - (zc + .05), h = PW - RN + Math.sqrt(Math.max(RN * RN - dz * dz, 0)); // the rounded corners, in 10 cm strips
  solid(X0 - PW, -1.7, Z0 + zc, X0 - h, 0, Z0 + zc + .1); solid(X0 + h, -1.7, Z0 + zc, X0 + PW, 0, Z0 + zc + .1); }

// ---------- the lift's doorway: a plaster wall across the vestibule's end ----------
box(Pl, X0 - 1.9, 0, Z0 + VZ, X0 - .55, 3.6, Z0 + VZ + .3); box(Pl, X0 + .55, 0, Z0 + VZ, X0 + 1.9, 3.6, Z0 + VZ + .3); box(Pl, X0 - .55, 2.25, Z0 + VZ, X0 + .55, 3.6, Z0 + VZ + .3);
box(Pl, X0 - 2, 0, Z0 + VZ - 1.5, X0 + 2, 4, Z0 + VZ - .04); // behind the doorway's plane (never drawn through it): solid, so no eye stands in the vestibule's closed end
stop('B', 'cP', liftDoor(z, X0, 0, Z0 + VZ, 0));

// ---------- light ----------
const faceAt = (x0, y, zc, dir) => { list = near(zc); let x = x0; while (air(x, y, zc) < 0 && Math.abs(x) < 8.7) x += dir * .01; return x; }; // the skin's face, going out from x0
for (const c of COLS) for (const s of [-1, 1]) { const x = faceAt(s * 2.6, 1.95, c, s); bowlSconce(z, X0 + x + s * .012, 1.95, Z0 + c, -s * PI / 2, { power: 12 }); } // on each column's nave face
for (const c of [7, 19]) for (const s of [-1, 1]) { const x = faceAt(s * 5.5, 1.9, c, s); bowlSconce(z, X0 + x + s * .012, 1.9, Z0 + c, -s * PI / 2, { power: 8 }); } // in the aisles, between recesses
const teal = new THREE.Color(.22, .95, 1.1);
for (const [i, c] of [5, 9, 13, 17].entries()) { fixture(z, X0 + (i % 2 ? 1 : -1) * (PW - .03), -.62, Z0 + c, 4, undefined, teal, { dir: [i % 2 ? -1 : 1, 0, 0], cone: 1.05, p: 1.5 }); for (const s of [-1, 1]) poolLight(z, X0 + s * PW, -.62, Z0 + c, -s * PI / 2, { emit: [0x52e0d4, 3] }); } // under the water: a fixture in front of every other lens, sides alternating (the fixtures' budget), each lens glowing
fixture(z, X0, .5, Z0 + 27.8, 10, [.5, 0, 0], new THREE.Color(1, .82, .6)); fixture(z, X0, 2, Z0 + 27.5, 3, undefined, new THREE.Color(1, .84, .62)); // the niche's hidden strip, behind its bench
for (const c of [9, 17]) fixture(z, X0, 5.5, Z0 + c, 10, undefined, new THREE.Color(1, .84, .62)); // concealed in two of the domes

// ---------- the things in it ----------
for (const s of [-1, 1]) poolLadder(z, X0 + s * PW, 0, Z0 + 3.2, -s * PI / 2); // the grab rails at the near end
stoneBench(z, X0, 0, Z0 + 27.25, PI, { length: 1.9, mat: Bn }); towelRoll(z, X0 - .72, .44, Z0 + 27.27, .05); towelRoll(z, X0 + .72, .44, Z0 + 27.27, -.04); // under the niche
for (const s of [-1, 1]) stoneBench(z, X0 + s * 7.25, 0, Z0 + 9, -s * PI / 2, { length: 1.5, mat: Bn });
towelRoll(z, X0 - 7.36, .44, Z0 + 8.9, PI / 2); towelRoll(z, X0 - 7.243, .44, Z0 + 8.92, PI / 2 + .03); towelRoll(z, X0 - 7.3, .44 + .1, Z0 + 8.9, PI / 2 - .02); // a stack of three in the west aisle
