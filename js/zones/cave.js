// The cenote: a limestone cavern whose roof has fallen in at one place, the lift's bottom stop (B). A rough oval chamber, about 34 m
// forward from the lift's door by 27 m across, its ceiling 6-7 m over the door rising to 10 m round a ragged opening about 13 m across
// (15.5 m forward, 3 m left), its lip 3 m of rock hung with roots; the high sun (sky 'cenote', from behind the door, a little left)
// drops a shaft through it onto a lagoon of clear water over pale sand that fills the left and middle from 4 m past the landing to a
// pale shore under the far wall, where ferns grow in the light. The walls are bedded limestone, stepped in ledges and overhangs, a talus
// of fallen roof blocks in the water under the opening's left side. A weathered timber boardwalk on posts runs from a framed landing at
// the door along the water's right edge to a deck with two benches facing the sunlit patch and two steps down to the beach (the right
// side and behind the deck); brass lanterns on posts along it. Directions below are from the door looking in: forward +z, left +x.
// It stands at ground level far out (every pool lies on the one plane WY), local x across (-15.75..15.75), z forward (-3.9 the lift's
// doorway .. 33), y up, from X0, Z0. The rock: one field (positive in rock), meshed once at load on a 25 cm grid, each cell's vertex
// at its crossings' mean pulled onto the field's surface, normals from the field's gradient (no faceting). Collision, the sand's
// edge and the water's shore come from the same grid.
import * as THREE from 'three';
import { WY, zones, defZone, scene, uTime } from '../core.js';
import { M, libMat, poolMats, tileFX, noLamps, noCast, bakeFix } from '../mat.js';
import { flats, pools, add, box, solid, round, turned, colliders, stop, put, solidAt, RoundedBoxGeometry, seeThrough, onMerged } from '../build.js';
import { liftDoor } from '../props/metalwork.js';
import { lantern } from '../props/lights.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { breathe } from '../boot.js';

const PI = Math.PI, X0 = -2000, Z0 = 2000, VZ = -3.9, YB = .4; // the lift's doorway plane, the timber's top (the door's sill)
defZone('cP', { music: 'vault', grain: .4, sky: 'cenote', step: 'stone', amb: { water: .3, drips: .45 }, grp: 'cp', curve: 'neutral', fringe: .25, fixMin: 3.5 /* the lanterns reach every wall: their faintest far light (under a level on screen) left out, and with it 9 shadow lookups a pixel */, lampBase: 'neutral', bounce: .8 /* its grid at .8 (the bake gathers with it too): the sunlit patch's light falls off across the room, warm, never black */, k: .15, exp: .56, bloom: .18,
  fog: [.018, .016, .014, .0008], shaft: 13, shaftC: [1.3, .86, .42], shaftS: 1, shaftG: .01 /* a strong beam seen side-on without the glare toward the sun clipping the sky */, wet: .8, water: .25, band: -99, bandCol: [1, 1, 1], shimmer: .25, caus: 1,
  box: [X0 - 15.75, Z0 + VZ, X0 + 15.75, Z0 + 33], probe: [X0 - 2, 2.5, Z0 + 8], env: [[X0 - 14, -2.4, Z0 + VZ], [X0 + 14, 15, Z0 + 32]] });
const z = zones.cP;
poolMats(z);

// ---------- the field: positive in rock ----------
const hyp = (a, b, c = 0) => Math.sqrt(a * a + b * b + c * c), ss = (a, b, x) => { const t = Math.min(Math.max((x - a) / (b - a), 0), 1); return t * t * (3 - 2 * t); };
const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k / 4; }, smax = (a, b, k) => -smin(-a, -b, k);
const hash = (i, j, k) => { let h = Math.imul(i, 374761393) + Math.imul(j, 668265263) + Math.imul(k, 1274126177) | 0; h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) & 0xffff) / 32767.5 - 1; };
const hs = (a, b, c) => { let h = a + b + c | 0; h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) & 0xffff) / 32767.5 - 1; }; // hash from its three products
const vn3 = (x, y, zc) => { const i = Math.floor(x), j = Math.floor(y), k = Math.floor(zc), a = x - i, b = y - j, c = zc - k, u = a * a * (3 - 2 * a), v = b * b * (3 - 2 * b), w = c * c * (3 - 2 * c);
  const a0 = Math.imul(i, 374761393), a1 = a0 + 374761393 | 0, b0 = Math.imul(j, 668265263), b1 = b0 + 668265263 | 0, c0 = Math.imul(k, 1274126177), c1 = c0 + 1274126177 | 0; // hash's products, each once
  let p = hs(a0, b0, c0), e00 = p + (hs(a1, b0, c0) - p) * u; p = hs(a0, b0, c1); const e01 = p + (hs(a1, b0, c1) - p) * u;
  if (v === 0) return e00 + (e01 - e00) * w; // many of the stains sample a fixed horizontal lattice plane
  p = hs(a0, b1, c0); const e10 = p + (hs(a1, b1, c0) - p) * u; p = hs(a0, b1, c1); const e11 = p + (hs(a1, b1, c1) - p) * u;
  e00 = e00 + (e10 - e00) * v; const f1 = e01 + (e11 - e01) * v; return e00 + (f1 - e00) * w; }; // value noise, -1..1 (no closures: it runs half a million times at load)
const RX = 13.5, RZ = 17.2, CX = .5, CZ = 13; // the chamber's half sizes and middle
const SUN = [-.928, 1.428, -.371]; // toward the sun (sky.js skies.cenote.dir: a zone cannot import sky.js)
const HX = 3, HZ = 15.5, HR = 6.5, TOP = 13; // the opening's middle and radius, the ground up there
const ceilAt = (x, zc) => { const q = hyp((x - CX) / RX, (zc - CZ) / RZ); return 7.5 + 2.5 * ss(-3, 9, zc) - 2.2 * q * q; }; // 6-7 m by the door, 10 round the opening, lower toward the walls
const shore = (x, zc) => 2.3 - hyp(Math.max(Math.abs(x - 5.3) - 4.8, 0), Math.max(Math.abs(zc - 13.6) - 7.6, 0)) + .7 * vn3(x * .35, 5, zc * .35); // > 0 in the lagoon: left and middle, z 3.5..23.5, its right edge under the boardwalk
const sand0 = (x, zc) => { const s = shore(x, zc); return s > 0 ? Math.max(WY - .07 * s - 2.16 * ss(0, 9, s), WY - 2.23) : WY + .55 * (1 - Math.exp(s / 2.5)) + .03 * vn3(x * .7, 0, zc * .7) + .018 * ss(-.4, -1, s) * vn3(x * 1.9, 3, zc * 1.9); }; // softly lumpy // shelving 7 cm a metre either side of the water's edge, 1.8 m deep in the middle
const COLS = [[-9.6, 26.6, 1.3], [11.4, 25.6, 1.2]], BOULD = [[-11, .1, 5, 1.7, 1.1, 1.4], [-10.6, .2, 20, 1.5, 1.2, 1.8], [8.6, .2, 2.6, 1.3, .9, 1.5]];
const TALUS = [[9.3, -.2, 14, 2, 1.4, 1.6, .4], [7.3, -.9, 17.6, 1.6, 1.1, 1.9, -.3], [10.4, .9, 18.2, 1.7, 1.7, 1.4, .9], [6.9, -1.2, 12, 1.3, 1, 1.2, 1.2], [11.4, 2, 15.2, 1.4, 1.2, 1.7, .2], [8.6, -1, 21, 1.2, .9, 1.3, .7], [5.6, -1.5, 15, 1.1, .9, 1, .5], [8.2, .9, 16, 1.1, .8, 1.2, 2.1]]; // in the sun's patch // fallen roof slabs under the opening's left side: x, y, z, half sizes, turn
const DRAPES = [[-13.1, 5.6, 12, 0, 1.8, 3.4, .9], [6, 5.2, 29.2, 1, 1.9, 3.2, .9], [-5.6, 8.3, 13, 0, 2.2, 1.5, .7]]; // flowstone: x, y, z, along (0 z, 1 x), half width, half height, depth
const TITES = []; for (const [cx, cz, n] of [[-5.8, 8.6, 5], [-6.4, 21.8, 4], [10.6, 7.4, 4], [10.8, 23.4, 5], [-1.4, 26, 3], [4.6, 5, 3]]) // groups of short blunt stalactites, each its own length
  for (let i = 0; i < n; i++) TITES.push([cx + 1.3 * hash(i, cx * 7 | 0, 1), cz + 1.3 * hash(i, cz * 7 | 0, 2), .55 + .45 * (1 + hash(i, 3, cx | 0)), .3 + .09 * (1 + hash(i, 4, cz | 0))]);
const rbox = (x, y, zc, [cx, cy, cz, hx, hy, hz, ry]) => { const c = Math.cos(ry), s = Math.sin(ry), t = .45 * Math.sin(ry * 3.7), ct = Math.cos(t), st = Math.sin(t), dx = x - cx, dy = y - cy, dz = zc - cz, u = c * dx - s * dz, w0 = s * dx + c * dz, v = ct * dy - st * w0, w = st * dy + ct * w0; // turned, then tipped
  const qx = Math.abs(u) - hx + .22, qy = Math.abs(v) - hy + .22, qz = Math.abs(w) - hz + .22; return hyp(Math.max(qx, 0), Math.max(qy, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qy, qz), 0) - .22; }; // a block rounded 22 cm, < 0 inside
// what of the field depends on x and z alone, worked out once a column (the grid asks each column 40 to 90 times), the same arithmetic
const TC = TITES.map(([cx, cz]) => ceilAt(cx, cz)), TB = TITES.map(([, , L], i) => TC[i] - .2 - L);
const rockCol = (x, zc) => { const th = Math.atan2(zc - HZ, x - HX);
  const td = [];
  for (let i = 0; i < TITES.length; i++) { const [cx, cz, L, R] = TITES[i], d = hyp(x - cx, zc - cz);
    if (d < R + 1) td.push(d, L, R, TB[i]); }
  return { q: hyp((x - CX) / RX, (zc - CZ) / RZ), door: ss(2, 7, hyp(x, zc - VZ)), yA: .9 * vn3(x / 9, 0, zc / 9), yB: .25 * vn3(x / 3, 2, zc / 3), yC: 1.55 + .5 * vn3(x / 14, 7, zc / 14),
    wet: shore(x, zc) > -2, ce: ceilAt(x, zc), r: hyp(x - HX, zc - HZ), c1: Math.cos(th) * 1.6, s1: Math.sin(th) * 1.6, c5: Math.cos(th) * 5, s5: Math.sin(th) * 5,
    cd: COLS.map(([cx, cz]) => hyp(x - cx, zc - cz)), rb: hyp((x - 9.2) / 3.4, (zc - 16.2) / 6.5),
    du: DRAPES.map(([cx, , cz, al, hw]) => (al ? x - cx : zc - cz) / hw), dc: DRAPES.map(([cx, , cz, al]) => Math.cos((al ? x - cx : zc - cz) * 6.5)), dd: DRAPES.map(([cx, , cz, al, , , dp]) => (al ? zc - cz : x - cx) / dp),
    td }; };
const rock = (x, y, zc, C = rockCol(x, zc)) => {
  const q = C.q, door = C.door; // rougher away from the door's dressed stone
  const n = door ? door * (.7 * vn3(x / 6.5, y / 5, zc / 6.5) + .3 * vn3(x / 2.4 + 7, y / 2.4, zc / 2.4) + .12 * vn3(x / 1.1, y / 1.1 + 3, zc / 1.1) - .2 * Math.abs(vn3(x / 1.7 + 4, y / 3.4, zc / 1.7)) // broad forms, runnels worn down the rock,
    - .2 * ss(.2, .75, vn3(x / 1.2 + 2, y / 1.3, zc / 1.2))) : 0; // solution hollows a metre or two across
  const yb = (y + C.yA + C.yB) / C.yC, l = Math.floor(yb), fr = yb - l; // the bedding: beds 1.55 m thick, each standing out 0.3-1 m from the one above, overhung below and shelving on top
  const ledge = door && fr > 0 && fr < .86 && y > WY + .6
    ? (1.2 * ss(-.15, .5, vn3(x / 4.5 + l * 1.7, l * 3.1, zc / 4.5))) * ss(0, .1, fr) * (1 - ss(.7, .86, fr)) * ss(WY + .6, WY + 1.5, y) * door : 0;
  let wall = (q - 1) * 13 + ledge;
  if (C.wet) wall -= .45 * Math.exp(-(((y - WY - .1) / .35) ** 2)); // a notch worn at the water's line
  let a = smax(wall, y - C.ce, 3); // air < 0: the chamber, its vault rounding into the walls
  a = smax(a, -(zc + 3.3), 1.2); // the end wall the door is set in
  { const dx = Math.abs(x) - 1.85, dy = Math.abs(y - YB - 1.55) - 1.75, dz = Math.abs(zc + 1.5) - 2.6; // the door's niche, its rounded box cut back to the dressed stone
    a = smin(a, hyp(Math.max(dx, 0), Math.max(dy, 0), Math.max(dz, 0)) + Math.min(Math.max(dx, dy, dz), 0) - .5, .8); }
  // the opening: a ragged shaft 3 m deep through the roof, and the ground's bowl round it above
  if (Math.max(C.r - HR - 1.21, C.ce - 1.5 - y) < a + 1.4) a = smin(a, smax(C.r - HR - .9 * vn3(C.c1, y * .3, C.s1) - .3 * vn3(C.c5, y * .6, C.s5), C.ce - 1.5 - y, 1), 1.4); // only where it can matter: elsewhere the shaft's field (at least max(r - HR - 1.21, the roof's): vn3 reaches 1.00002) stands 1.4 above a and smin returns a exactly
  a = smin(a, TOP - y, 1.2); // the ground up there level: from below the lip stands against the sky (a bowl rising from it showed over the lip)
  let f = a + n;
  for (let i = 0; i < COLS.length; i++) { const [cx, , cr] = COLS[i], d = C.cd[i]; if (d < cr + 5) f = smax(f, Math.min(cr + .2 * Math.sin(y * .9 + cx) - d + .4 * n, C.ce + 2 - y), 2.4); } // flaring into floor and roof, ending in the roof's body
  { const d = C.rb; if (d < 2.6) f = smax(f, -.9 + 1.9 * (1 - d) - y, 1); } // the rubble bank under them, sinking under the lagoon's bed by its edge
  for (let i = 0; i < DRAPES.length; i++) { const [, cy, , , , hh, dp] = DRAPES[i], d = hyp(C.du[i], (y - cy) / hh, C.dd[i]);
    if (d < 2.5) f = smax(f, (1 - d) * dp + .09 * C.dc[i] * Math.max(1 - d, 0), .7); } // fluted curtains
  for (let i = 0; i < C.td.length; i += 4) { const d = C.td[i], L = C.td[i + 1], R = C.td[i + 2], tb = C.td[i + 3];
    if (y > tb - .4) f = smax(f, Math.min(R * ss(tb - .05, tb + L * .9, y) - d + .07, tb + L + 1.5 - y), .25); } // each ends in the roof's body
  return f; };

// ---------- the grid, then the shell (one vertex a cell) ----------
const CUT = 8, t0 = performance.now(), S = .25, nx = 127, ny = 89, nz = 153, ox = -15.75, oy = -3, oz = -5, F = new Float32Array(nx * ny * nz), I = (i, j, k) => i + nx * (j + ny * k);
await (async () => { const cols = [], at = (i, j, k) => rock(ox + i * S, oy + j * S, oz + k * S, cols[i + nx * k] ||= rockCol(ox + i * S, oz + k * S));
  for (let k = 0; k < nz; k += 2) {
    if (k % 8 === 0) await breathe();
    for (let j = 0; j < ny; j += 2) for (let i = 0; i < nx; i += 2) F[I(i, j, k)] = at(i, j, k); // every other node first
  }
  // The seven in-between nodes of a coarse cell all use its same eight corners.
  for (let k = 0; k < nz; k += 2) {
    if (k % 8 === 0) await breathe();
    for (let j = 0; j < ny; j += 2) for (let i = 0; i < nx; i += 2) {
      const i1 = Math.min(i + 2, nx - 1), j1 = Math.min(j + 2, ny - 1), k1 = Math.min(k + 2, nz - 1);
      let mn = 1e9, mx = -1e9, sm = 0;
      for (let q = 0; q < 8; q++) { const f = F[I(q & 1 ? i1 : i, q & 2 ? j1 : j, q & 4 ? k1 : k)]; mn = Math.min(mn, f); mx = Math.max(mx, f); sm += f; }
      const avg = mn > 1 || mx < -1, mean = sm / 8;
      const di = Math.min(i + 1, i1), dj = Math.min(j + 1, j1), dk = Math.min(k + 1, k1);
      for (let z = k; z <= dk; z++) for (let y = j; y <= dj; y++) for (let x = i; x <= di; x++)
        if (x !== i || y !== j || z !== k) F[I(x, y, z)] = avg ? mean : at(x, y, z);
    }
  }
})();
const tA = [performance.now() - t0], cl = (v, n) => Math.min(Math.max(v, 0), n - 1);
const Fg = (x, y, zc) => { const gx = (x - ox) / S, gy = (y - oy) / S, gz = (zc - oz) / S, i = cl(Math.floor(gx), nx - 2), j = cl(Math.floor(gy), ny - 2), k = cl(Math.floor(gz), nz - 2), a = gx - i, b = gy - j, c = gz - k; // the field, trilinear from the grid
  const w = I(i, j, k), dj = nx, dk = nx * ny; let p = F[w], e00 = p + (F[w + 1] - p) * a; p = F[w + dj]; const e10 = p + (F[w + dj + 1] - p) * a; // (no closures: it runs millions of times at load)
  p = F[w + dk]; const e01 = p + (F[w + dk + 1] - p) * a; p = F[w + dj + dk]; const e11 = p + (F[w + dj + dk + 1] - p) * a; e00 = e00 + (e10 - e00) * b; const f1 = e01 + (e11 - e01) * b; return e00 + (f1 - e00) * c; };
const grad = (x, y, zc) => { const h = .06; return [Fg(x + h, y, zc) - Fg(x - h, y, zc), Fg(x, y + h, zc) - Fg(x, y - h, zc), Fg(x, y, zc + h) - Fg(x, y, zc - h)]; };
const gN = (i, j, k, t) => t === 0 ? F[I(Math.min(i + 1, nx - 1), j, k)] - F[I(Math.max(i - 1, 0), j, k)] : t === 1 ? F[I(i, Math.min(j + 1, ny - 1), k)] - F[I(i, Math.max(j - 1, 0), k)] : F[I(i, j, Math.min(k + 1, nz - 1))] - F[I(i, j, Math.max(k - 1, 0))];
const normal = (x, y, zc) => { const gx = (x - ox) / S, gy = (y - oy) / S, gz = (zc - oz) / S, i = cl(Math.floor(gx), nx - 2), j = cl(Math.floor(gy), ny - 2), k = cl(Math.floor(gz), nz - 2), a = gx - i, b = gy - j, c = gz - k, g = [0, 0, 0];
  for (let q = 0; q < 8; q++) { const w = (q & 1 ? a : 1 - a) * (q & 2 ? b : 1 - b) * (q & 4 ? c : 1 - c); if (w) for (let t = 0; t < 3; t++) g[t] += w * gN(i + (q & 1), j + (q >> 1 & 1), k + (q >> 2), t); }
  const l = hyp(...g) || 1; return [-g[0] / l, -g[1] / l, -g[2] / l]; }; // the field's gradient at the nodes, blended: smooth across cells (the trilinear field's own gradient steps at each cell's face)
let vid = new Int32Array((nx - 1) * (ny - 1) * (nz - 1)).fill(-1);
const pos = [], nor = [], col = [], C = (i, j, k) => i + (nx - 1) * (j + (ny - 1) * k);
const EDGES = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
const tint = (x, y, zc, nY, algae = 1) => { // the shell's colour over the library's, at the scale of the walls (a tiled set cannot): cream and buff beds, grey-black water
  // stains down from the rim and the ledges, rust and ochre streaks, a dark damp band and a pale tide band at the water's line, algae and moss where daylight reaches
  const k = 1 + .1 * Math.sin(y * 4.05 + 1.5 * vn3(x / 5, y / 8, zc / 5)), buff = ss(-.25, .55, vn3(x / 9 + 3, y / 3.2, zc / 9));
  let c = [k * (1 + .04 * buff), k * (1 - .02 * buff), k * (1 - .1 * buff)];
  const rimD = hyp(x - HX, zc - HZ) - HR, wl = y - WY, nearW = ss(-2, -.6, shore(x, zc)), fr = ((y + .35 * vn3(x / 7, 0, zc / 7)) / 1.55) % 1;
  const steep = ss(-.85, -.45, nY), cy = ceilAt(x, zc); // streaks run down steep faces only: on a roof the same noise lay in blotches
  // a few long thin streaks, each from a drip point at a ledge's lip or the rim straight down, narrowing and fading as it goes (no blotches, no repeat:
  // a streak only where a sparse gate a few metres across lets one start)
  const rimS = ss(8, 1, rimD) * ss(cy - 8, cy - 1.2, y) * ss(1.5, 3, y), lipS = ss(1.2, 2.5, y) * ss(.05, .95, fr), run = Math.max(rimS * ss(cy - 9, cy - 1.5, y), lipS);
  const line = w => ss(w, w + .06, vn3(x * 7.5, y * .028 + 20, zc * 7.5)), gate = ss(.35, .7, vn3(x * .42 + 13, 3, zc * .42 + 5)) * ss(.2, .6, vn3(x * 1.6 + 2, 7, zc * 1.6));
  const stain = steep * gate * Math.max(rimS, .8 * lipS) * line(.86 - .2 * run) * (1 - .6 * ss(.4, .8, nY));
  const rust = .7 * ss(.55, .8, vn3(x * 1.1 + 7, 1, zc * 1.1 + 3)) * line(.82 - .14 * lipS) * ss(1, 3, y) * steep * lipS, ochre = ss(.3, .75, vn3(x * .7 + 1, y * .5, zc * .7)) * .5;
  const dark = nearW * ss(-.35, .02, wl) * (1 - ss(.45, .9, wl + .15 * vn3(x * 1.3, 1, zc * 1.3))), pale = nearW * ss(.5, .56, wl) * (1 - ss(.6, .68, wl)) * ss(-.2, .3, vn3(x * .9, 2, zc * .9)), wet = nearW * ss(.1, -.3, wl); // a dark wet base half a metre up, a thin broken line of mineral over it
  const day = Math.max(ss(3.5, .5, Math.abs(rimD + .6)) * ss(ceilAt(x, zc) - 2.5, ceilAt(x, zc) - .5, y), ss(10, 5, hyp(x - 2.3, zc - 21)) * ss(3, .5, wl) * ss(.25, .7, nY), .7 * ss(.55, .9, nY) * ss(12, 7, hyp(x - 2.3, zc - 19)) * ss(8, 5, y));
  const alg = day * ss(-.3, .35, vn3(x * .9, y * .9 + 4, zc * .9));
  const mul = (m, t) => { for (let i = 0; i < 3; i++) c[i] *= 1 + (m[i] - 1) * t; };
  mul([.95, .82, .62], .55 * ochre); mul([.92, .66, .42], .6 * rust); mul([.3, .28, .26], .8 * stain); mul([.42, .41, .38], .85 * dark); mul([1.1, 1.09, 1.05], pale); mul([.62, .64, .6], .6 * wet);
  const um = ss(-.45, .45, vn3(x / 6 + 11, y / 4.5, zc / 6)); mul([.8, .75, .68], .6 * (1 - um)); mul([1.1, 1.09, 1.05], um); // whole stretches of wall deep umber, others pale cream
  let cal = 0; for (const [cx, cy, cz, al, hw, hh, dp] of DRAPES) cal = Math.max(cal, ss(1.6, .9, hyp((al ? x - cx : zc - cz) / hw, (y - cy) / hh, (al ? zc - cz : x - cx) / (dp + .6))));
  for (let i = 0; i < TITES.length; i++) { const [cx, cz] = TITES[i], d = hyp(x - cx, zc - cz); if (d < .7) cal = Math.max(cal, ss(.7, .3, d) * ss(TC[i] - 2.5, TC[i] - 1, y)); }
  mul([1.3, 1.27, 1.2], cal * (1 - .5 * stain)); // pale calcite on the draperies and the drips
  mul([.5, .68, .32], .8 * algae * alg); mul([.8, .7, .58], Math.max(-nY, 0) * .5);
  mul([.66, .6, .52], .75 * ss(.65, .05, y - sand0(x, zc)) * (1 - nearW)); // the foot damp and mineral-stained where the sand meets it (by the water its own bands)
  // dry above, damp below: the upper walls and the rock by the rim paler and greyer, the lower courses a deeper damp ochre-brown, slowly with height
  { const hU = Math.max(ss(WY + .8, cy - 1.2, y + .9 * vn3(x / 6, 4, zc / 6)), .7 * ss(4, 1, rimD) * ss(cy - 4, cy - 1, y)), g = (c[0] + c[1] + c[2]) / 3;
    for (let i = 0; i < 3; i++) c[i] = (c[i] + (g - c[i]) * .55 * hU) * (1.16 * hU + (1 - hU) * [.92, .78, .58][i]); }
  // rain off the opening's rim: a few broad grey-black streaks down the steep faces below it, soft-edged, narrowing and fading as they go, each its own length
  { const sL = 10 + 7 * (.5 + .5 * vn3(x * .3 + 5, 2, zc * .3)), dp = Math.min(Math.max((TOP - .4 - y) / sL, 0), 1), sv = vn3(x * .55 + 31, y * .04, zc * .55 + 17) + .15 * vn3(x * 2.2, y * .2, zc * 2.2);
    const st = steep * ss(10, 2.5, rimD) * ss(-.3, .2, vn3(x * .17 + 7, 1, zc * .17 + 3)) * ss(-.2 + .45 * dp, .25 + .4 * dp, sv) * (1 - dp) ** .4;
    mul([.1, .1, .11], st); }
  // the tide line: a hand's height of dark green-black where the rock meets the lagoon, uneven
  { const td = nearW * ss(-.05, .01, wl) * (1 - ss(.06, .14, wl - .05 * vn3(x * 2.1, 6, zc * 2.1))) * (.55 + .45 * ss(-.4, .3, vn3(x * .8, 7, zc * .8))); mul([.28, .34, .24], .8 * td); }
  { const t = (y - WY) / 1.428, sun = ss(1.7, .8, hyp((x + .928 * t - 9) / 4.8, (zc + .371 * t - 16.5) / 7.5)); mul([.76, .77, .79], .9 * sun); } // where the beam falls (its footprint traced back up the sun): the stone a little darker and less warm, so the lit faces keep their mid-tones
  return c; };
// the rock's own occlusion, from the field (the screen's AO reaches 50 cm at most): along the normal and four ways tilted from it, at 0.4, 1.2 and
// 3 m, how much rock stands where open air would be. A recess or an undercut darkens; an open face stays as it is
const OCD = [[0, 0], [.8, 0], [-.8, 0], [0, .8], [0, -.8]], OCR = [[.3, 1], [.9, .7], [2.2, .35]];
const occl = (p, n) => { const t = Math.abs(n[1]) < .9 ? [n[2], 0, -n[0]] : [1, 0, 0], tl = hyp(...t), u = t.map(v => v / tl), b = [n[1] * u[2] - n[2] * u[1], n[2] * u[0] - n[0] * u[2], n[0] * u[1] - n[1] * u[0]]; let o = 0, wsum = 0;
  for (const [a, c] of OCD) { const d0x = n[0] + a * u[0] + c * b[0], d0y = n[1] + a * u[1] + c * b[1], d0z = n[2] + a * u[2] + c * b[2], l = hyp(d0x, d0y, d0z);
    for (const [d, w] of OCR) { o += w * Math.min(Math.max((Fg(p[0] + d0x / l * d, p[1] + d0y / l * d, p[2] + d0z / l * d) + d) / d, 0), 1); wsum += w; } }
  const v = 1 - o / wsum; return .4 + .6 * v ** 1.3; };
for (let k = 0; k < nz - 1; k++) {
  if (k % 4 === 0) await breathe();
  for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let m = 0; for (let c = 0; c < 8; c++) if (F[I(i + (c & 1), j + (c >> 1 & 1), k + (c >> 2))] > 0) m |= 1 << c;
    if (m === 0 || m === 255) continue; const v = []; for (let c = 0; c < 8; c++) v.push(F[I(i + (c & 1), j + (c >> 1 & 1), k + (c >> 2))]);
    const x0 = ox + i * S, y0 = oy + j * S, z0 = oz + k * S; let p = [0, 0, 0], n = 0;
    for (const [a, b] of EDGES) if ((m >> a & 1) !== (m >> b & 1)) { const t = v[a] / (v[a] - v[b]);
      p[0] += x0 + ((a & 1) + ((b & 1) - (a & 1)) * t) * S; p[1] += y0 + ((a >> 1 & 1) + ((b >> 1 & 1) - (a >> 1 & 1)) * t) * S; p[2] += z0 + ((a >> 2) + ((b >> 2) - (a >> 2)) * t) * S; n++; }
    p = p.map(q => q / n);
    for (let it = 0; it < 3; it++) { const f = Fg(...p), g = grad(...p).map(q => q / .12), gg = g[0] * g[0] + g[1] * g[1] + g[2] * g[2]; if (gg < 1e-8 || Math.abs(f) < 1e-4) break; // onto the surface
      p = p.map((q, t) => q - f * g[t] / gg); p = [Math.min(Math.max(p[0], x0), x0 + S), Math.min(Math.max(p[1], y0), y0 + S), Math.min(Math.max(p[2], z0), z0 + S)]; }
    const nn = normal(...p), tc = tint(p[0], p[1], p[2], nn[1]), ao = occl(p, nn); vid[C(i, j, k)] = pos.length / 3; pos.push(...p); nor.push(...nn); col.push(tc[0] * ao, tc[1] * ao, tc[2] * ao);
  }
}
tA.push(performance.now() - t0); const idx = [];
const faceScore = (a, b, c) => {
  const i = 3 * a, j = 3 * b, k = 3 * c, ux = pos[j] - pos[i], uy = pos[j + 1] - pos[i + 1], uz = pos[j + 2] - pos[i + 2],
    vx = pos[k] - pos[i], vy = pos[k + 1] - pos[i + 1], vz = pos[k + 2] - pos[i + 2],
    x = uy * vz - uz * vy, y = uz * vx - ux * vz, zc = ux * vy - uy * vx;
  const dn = 0 + x * nor[i] + y * nor[i + 1] + zc * nor[i + 2] + x * nor[j] + y * nor[j + 1] + zc * nor[j + 2] + x * nor[k] + y * nor[k + 1] + zc * nor[k + 2];
  return dn / (hyp(x, y, zc) || 1); };
const tri = (a, b, c, score) => { if (score < 0) idx.push(a, c, b); else idx.push(a, b, c); };
const quad = (a, b, c, d) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; // two triangles wound toward the air, along the diagonal that keeps both facing it
  const abc = faceScore(a, b, c), acd = faceScore(a, c, d), abd = faceScore(a, b, d), bcd = faceScore(b, c, d);
  if (Math.min(Math.abs(abc), Math.abs(acd)) >= Math.min(Math.abs(abd), Math.abs(bcd))) { tri(a, b, c, abc); tri(a, c, d, acd); }
  else { tri(a, b, d, abd); tri(b, c, d, bcd); } };
(() => { for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) { const s0 = F[I(i, j, k)] > 0;
  if (s0 !== F[I(i + 1, j, k)] > 0) quad(vid[C(i, j - 1, k - 1)], vid[C(i, j, k - 1)], vid[C(i, j, k)], vid[C(i, j - 1, k)]);
  if (s0 !== F[I(i, j + 1, k)] > 0) quad(vid[C(i - 1, j, k - 1)], vid[C(i, j, k - 1)], vid[C(i, j, k)], vid[C(i - 1, j, k)]);
  if (s0 !== F[I(i, j, k + 1)] > 0) quad(vid[C(i - 1, j - 1, k)], vid[C(i, j - 1, k)], vid[C(i, j, k)], vid[C(i - 1, j, k)]); } })();
vid = null;
await breathe();
tA.push(performance.now() - t0); const Rk = M(z, 'caveRock', { color: 0xeeebe7, tri: 1, vertexColors: true, triSkip: true }); // one-sided: a triangle folded over where the surface turns tightly (a ledge's lip) is turned back to face the air below
// the pits gathered, per pixel in the stone's colour and normal only (the shell's vertices stay as they are)
// Rc: the same stone for the pool's pictures (the mirror, the lens and the deep picture, below): without the fine layers (the pits, laminations, drip
// streaks, the sun's broken faces) or the sun's disc, none of which a rippled reflection or the water's lens shows
const Rc = libMat('caveRock', { color: 0xeeebe7, tri: 1, vertexColors: true, triSkip: true }); z.mats.push(Rc);
const Rb = M(z, 'caveBoulder', { color: 0xeeebe7, tri: 1, vertexColors: true, triSkip: true }); // the fallen blocks: the same stone at arm's length (js/tex/cave.js), taking the shell's patches
for (const [Rm, pic] of [[Rk, false], [Rc, true], [Rb, false]]) { const prev = Rm.onBeforeCompile, A = 'diffuseColor.rgb = lC * (gl_FrontFacing ? 1. : uL3.y);', GL = `
vec3 ckH(vec3 p) { p = fract(p * vec3(.1031, .103, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.xxy + p.yxx) * p.zyx); }
float ckN(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(ckH(vec3(i, 7.)).x, ckH(vec3(i + vec2(1, 0), 7.)).x, f.x), mix(ckH(vec3(i + vec2(0, 1), 7.)).x, ckH(vec3(i + vec2(1), 7.)).x, f.x), f.y); }
float ckN3(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); float a = 0.;
  for (int k = 0; k < 8; k++) { vec3 o = vec3(float(k & 1), float((k >> 1) & 1), float(k >> 2)), w = mix(1. - f, f, o); a += w.x * w.y * w.z * ckH(i + o).x; } return a; }
float lamL(float y, vec2 xz, float L, float sd) { // one family of laminations L thick: going up, a short underside out to a crisp lip, then the face sloping back to the next; some runs absent
  float b = y / L + 1.2 * ckN(xz / 1.3 + sd), bi = floor(b), f = b - bi, a = smoothstep(.55, .8, ckN(xz / .55 + vec2(bi * 1.7 + sd, bi * 3.1)));
  return a * smoothstep(0., .4, f) * (1. - f); }
float lamH(vec3 p) { // the fine relief, metres: laminations 1.5-5 cm along the beds, wandering and breaking off; a few hairline fractures crossing them
  float y = p.y + .03 * ckN(p.xz / .45 + 2.), cr = 1. - smoothstep(.0, .012, abs(ckN3(vec3(p.x / .4, p.y / 1.4, p.z / .4)) - .5)); cr *= smoothstep(.55, .75, ckN3(p / 2.3 + 9.));
  return .007 * lamL(y, p.xz, .043, 0.) + .003 * lamL(y + .011, p.xz, .017, 5.) - .0015 * cr; }
vec4 ckQ(vec3 p) { vec3 b = floor(p - .5), q1 = vec3(0), h1 = vec3(0); float d1 = 1e9; // the nearest of a jittered lattice's points: [offset to it, its hash]
  for (int i = 0; i < 8; i++) { vec3 c = b + vec3(float(i & 1), float((i >> 1) & 1), float(i >> 2)), h = ckH(c + 41.), q = c + .5 + .6 * (h - .5); float d = dot(p - q, p - q); if (d < d1) { d1 = d; q1 = q; h1 = h; } }
  return vec4(q1 - p, h1.x * .5 + h1.y * .5); }
`, B = `
    {
      // the pits gathered: the set's pits and cups (its tint mask) kept in clusters a metre or two across and in bands along the beds, filled flush
      // between them (large bare stretches); in the clusters a few pockets 5-12 cm across deep enough to hold shadow, no rim drawn round them
      float pkP = clamp(1. - la.a, 0., 1.), pkM = 0., pkCoarse = .75 * ckN3(vEW / 1.8);
      if (pkCoarse + .25 > .6) { // the second octave can add at most .25
        pkM = smoothstep(.6, .78, pkCoarse + .25 * ckN3(vEW / .6 + 3.));
        if (pkM > 0.) { float ckY = vEW.y + .3 * (ckN(vEW.xz / 3.) - .5) + .08 * (ckN(vEW.xz / .9 + 5.) - .5);
          pkM *= smoothstep(.5, .78, ckN(vec2(ckY / .35, 9.) + .25 * ckN(vEW.xz / 2.5))); } }
      diffuseColor.rgb *= mix(1. / (1. - .22 * pkP), 1. - .3 * pkP, pkM); lNW = normalize(mix(lNW, lN, clamp(2.5 * pkP, 0., 1.) * (1. - pkM)));
      { float lmPx = length(fwidth(vEW)), lmF = (1. - smoothstep(.004, .01, lmPx)) * (1. - smoothstep(.6, .85, abs(lN.y))); // held to about 4 m, gone before it shimmers; faces, not tops
        if (lmF > 0.) { float e = max(.0015, .6 * lmPx), h0 = lamH(vEW); vec3 lmG = vec3(lamH(vEW + vec3(e, 0, 0)), lamH(vEW + vec3(0, e, 0)), lamH(vEW + vec3(0, 0, e))) - h0;
          lmG /= e; lNW = normalize(lNW - lmF * (lmG - dot(lmG, lN) * lN)); diffuseColor.rgb *= 1. - lmF * .07 * smoothstep(.3, 2., -lmG.y); } } // the grooves' own occlusion, only there
      float dpH = 1. - smoothstep(.45, .75, abs(lN.y)); // none on a ledge's top or underside: there the streak's noise ran on unchanged as long parallel lines
      if (vDp > .02 && dpH > 0.) { vec2 dpW = pow(abs(lN.xz) + 1e-3, vec2(8.)); dpW /= dpW.x + dpW.y; // along the wall: z on a face looking along x, x on one looking along z (a curve of the normal bent the streaks into scribbles)
        float dpZ = vEW.z + .025 * ckN(vec2(vEW.y / .4, 3.)), dpX = vEW.x + .025 * ckN(vec2(vEW.y / .4, 7.)); // a little wander, never ruled
        float dpS = dpW.x * smoothstep(.5, .9, ckN(vec2(dpZ / .07, vEW.y / 1.8 + 3.))) * smoothstep(.55, .8, ckN(vec2(dpZ / 1.3, 17.)))
                  + dpW.y * smoothstep(.5, .9, ckN(vec2(dpX / .07, vEW.y / 1.8 + 5.))) * smoothstep(.55, .8, ckN(vec2(dpX / 1.3, 19.)));
        diffuseColor.rgb *= 1. - .38 * dpS * dpH * vDp * vDp * vec3(.97, 1., 1.03); }
      if (pkM > 0.) { vec3 pkP3 = vEW / .3, pkB = max(abs(fract(pkP3) - .5) - .301, 0.); // the distance to the nearest box that can hold a pocket centre
        if (dot(pkB, pkB) < (.22 * pkM) * (.22 * pkM)) {
          vec4 pkQ = ckQ(pkP3); float pkR = (.1 + .12 * pkQ.w) * pkM, pkD = length(pkQ.xyz);
          if (pkQ.w >= .55 && pkD < pkR) { float pkIn = 1. - smoothstep(pkR * .55, pkR, pkD); vec3 pkV = pkQ.xyz - dot(pkQ.xyz, lN) * lN;
            lNW = normalize(lNW + 2.2 * pkIn * pkV / max(pkR, 1e-3) * (1. - smoothstep(.5, 1., pkD / pkR))); diffuseColor.rgb *= 1. - .55 * pkIn * (1. - .6 * pkD / pkR); } } }
    }`;
  // the wall's foot: the bounce grid's light near the floor is pale sky blue, from below most (the bake sees no floor under the sand: it is a walkable
  // flat, not a solid), so every foot and undercut down there showed a pale blue band. There the foot takes the grid's light from 70 cm up, and for
  // the part of it that looks down the light the floor sends up: what falls on the floor from above, times the damp sand's colour
  const G0 = 'vec4 ag = agBounce(vEW, inverseTransformDirection(normal, viewMatrix));', G1 = G0 + `
        { vec3 fN = inverseTransformDirection(normal, viewMatrix); float fF = 1. - smoothstep(${(WY + 1.2).toFixed(2)}, ${(WY + 1.8).toFixed(2)}, vEW.y), fD = fN.y < 0. ? fN.y * fN.y : 0.;
          if (fF > 0. && ag.a > 0.) { vec3 fP = vec3(vEW.x, max(vEW.y, ${(WY + .7).toFixed(2)}), vEW.z); vec4 fS = agBounce(fP, normalize(vec3(fN.x, max(fN.y, 0.), fN.z) + vec3(0., .01, 0.)));
            if (fD > 0. && fS.a > 0.) fS.rgb = mix(fS.rgb, agBounce(fP, vec3(0., 1., 0.)).rgb * vec3(.34, .29, .21), fD);
            ag.rgb = mix(ag.rgb, fS.rgb, fF * fS.a); }
          // every ledge's underside and undercut above it: the grid's light from below there is the sky's, pale and blue. What reaches a face looking
          // down is what the floor and the lit wall send up, the colour of warm sand and limestone, dimmer than what falls from above
          float uD = (1. - fF) * smoothstep(.05, .6, -fN.y);
          if (uD > 0. && ag.a > 0.) ag.rgb = mix(ag.rgb, dot(ag.rgb, vec3(.3, .59, .11)) * vec3(.62, .5, .34), uD);
          // the rest of the wall: light that reached it in the cave came mostly off warm limestone, not straight from the patch of sky (the grid's
          // colour is the sky's): half its blue taken back, so a ledge's nose seen from below shows no pale blue lip
          if (ag.a > 0.) ag.rgb = mix(ag.rgb, dot(ag.rgb, vec3(.3, .59, .11)) * vec3(1.1, .98, .8), .5 * (1. - uD) * step(ag.r, ag.b)); }`;
  // the set's projections: blended by the surface's direction over a narrow band only (two sets half and half over a broad slope read as a blur), and the
  // one seen from above or below (a ledge's top, an overhang's underside) taken twice, the second turned a right angle, at the same texel size: the set's
  // beds are its one direction, and there they drew long parallel lines; crossed and halved they read as a bedding plane's two faint joint sets
  const P = [['vec3 n2 = lN * lN; vec3 lW3 = n2 * n2; lW3 /= lW3.x + lW3.y + lW3.z;', 'vec3 lW3 = max(abs(lN) - .42, 0.); lW3 *= lW3; lW3 /= lW3.x + lW3.y + lW3.z;'],
    ['if (w.y > 0.) lTap(vEW.xz * uL0.x, ay, by);', `if (w.y > 0.) { vec2 tp = vEW.xz * uL0.x; vec4 a2, b2; lTap(tp, ay, by); lTap(vec2(tp.y, -tp.x) + .37, a2, b2);
      ay = mix(ay, a2, .5); by = mix(by, vec4(1. - b2.y, b2.x, b2.ba), .5); }`]];
  // the sun on the shell lit by the stone's own breakage, on its direct light only (the lamps, the bounce, the reflections and the occlusion see the
  // shell as it was): broad quiet faces 50-90 cm long laid along the beds, in stretches broken into smaller pieces, each a plane a few cm proud of or
  // sunk behind its neighbours and turned a little its own way; the sun cut off where a neighbour stands higher between a point and the sun
  const FC = `
    float ckSunK = 1.;
    #if NUM_DIR_LIGHTS > 0
    if (jt > 0.) { vec3 fcL = inverseTransformDirection(directionalLights[0].direction, viewMatrix); float fcNL = dot(lN, fcL);
      float fcA = (1. - smoothstep(.02, .045, fcPx)) * (1. - smoothstep(.55, .8, abs(lN.y))) * smoothstep(.02, .15, fcNL) * step(1e-4, vCkJ.x);
      if (fcA > 0.) { vec3 fcT = fcL - fcNL * lN; float fcTl = length(fcT); fcT /= max(fcTl, 1e-4); float fcRise = fcNL / max(fcTl, .05);
        float fcBr = smoothstep(.5, .7, ckN3(vEW / 2.4 + 4.)) * (1. - smoothstep(.009, .02, fcPx)); // the broken stretches, their small pieces gone before they speckle
        vec3 fcS; float H0 = fcH(vEW, lN, fcBr, fcS), sh = 0.; vec3 dmy;
        for (int k = 0; k < 3; k++) { float d = .03 * float(k * k + k + 1); sh = max(sh, smoothstep(.0, .01, fcH(vEW + fcT * d, lN, fcBr, dmy) - H0 - d * fcRise)); }
        vec3 fcN = normalize(lNW - fcA * fcS); float nl0 = dot(lNW, fcL);
        ckSunK = clamp(max(dot(fcN, fcL), 0.) / max(nl0, .05), 0., 1.6) * (1. - .9 * fcA * sh); if (nl0 <= 0.) ckSunK = 1.; } }
    #endif`, FG = `
float fcP(vec3 p, vec3 sc, float sd, float tl, vec3 n, out vec3 s) { vec3 u = p / sc; vec4 q = ckQ(u + sd); vec3 h = ckH(floor((u + sd + q.xyz) * 8.) + 17.); // one layer of faces: [its height at p, its slope]
  s = (h - .5) * tl; s -= dot(s, n) * n; return .045 * h.x - dot(s, q.xyz * sc); }
float fcH(vec3 p, vec3 n, float br, out vec3 s) { vec3 s2; float y = p.y + .25 * ckN(p.xz / 1.7); // the beds' faces, long and low; the broken pieces on them
  float h = fcP(vec3(p.x, y, p.z), vec3(.75, .32, .75), 0., .35, n, s); if (br > 0.) { h += br * fcP(p, vec3(.2, .14, .2), 31., .5, n, s2); s += br * s2; } return h; }
`;
  // the patch's rim: the sun a disc, not a point. The shell's lookup into the sun's maps taken at four points of a disc as wide as the sun's disc seen
  // from the roof's edge (the patch's outline is the opening's, 7-12 m up the beam), the pattern turned per pixel and per frame (the temporal pass
  // smooths it; a single frame shows a fine four-step rim): a rim 10-15 cm soft, each point taken one radius toward the sun (the plane's correction
  // alone shaded a curved wall). Where the first point is wholly lit or wholly shaded the disc is taken as that (only the rim pays for four). The fallen blocks (uv.y 0) keep one sharp lookup, their leaf shadows as they were
  const J0 = 'vec4 c = vDirectionalShadowCoord[ i ];', J9 = 'directLight.color *= t; }';
  if (pic) Rm.customProgramCacheKey = () => 'cavePic|' + prev.toString();
  Rm.onBeforeCompile = function (s, r) { prev.call(this, s, r); if (!s.fragmentShader.includes(A) || !s.fragmentShader.includes(G0) || P.some(([a]) => !s.fragmentShader.includes(a))) throw new Error('cave rock: pits, foot, projections');
    s.uniforms.ckT = uTime; let f = s.fragmentShader.replace('#include <lights_fragment_begin>', THREE.ShaderChunk.lights_fragment_begin);
    const i0 = f.indexOf(J0), i1 = f.indexOf(J9, i0); if (i0 < 0 || i1 < 0) throw new Error('cave rock: the sun lookup');
    f = f.slice(0, i0) + `vec2 jz = shadowDz; float jt = 0.; int jK = ${pic ? 1 : 'vCkJ.x > 0. ? 4 : 1'}; float ja = 6.2832 * fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715))) + .618 * floor(ckT * 60.));
      for (int jk = 0; jk < 4; jk++) { if (jk >= jK) break; shadowDz = jz; ${J0} float jr = sqrt((float(jk) + .5) / 4.), jb = ja + 2.39996 * float(jk);
        vec2 jo = vCkJ.x * jr * vec2(cos(jb), sin(jb)) * vCkJ.yz; c.xy += jo; c.z += (dot(jz, jo) - vCkJ.x * vCkJ.w) * c.w;` + f.slice(i0 + J0.length, i1) + `jt += t; if (jk == 0 && (t <= 0. || t >= 1.)) { jK = 1; break; } }
      ${pic ? '' : FC}
      directLight.color *= jt / float(jK)${pic ? '' : ' * ckSunK'}; }` + f.slice(i1 + J9.length);
    s.fragmentShader = 'varying float vDp; varying vec4 vCkJ; uniform float ckT;\n' + GL + FG + P.reduce((t, [a, b]) => t.replace(a, b), f).replace(A, pic ? A : A + B + '\nfloat fcPx = length(fwidth(vEW));').replace(G0, G1);
    s.vertexShader = 'varying float vDp; varying vec4 vCkJ;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvDp = uv.x;').replace('#include <shadowmap_vertex>', `#include <shadowmap_vertex>
      vCkJ = vec4(0.);
      #if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0
      { mat4 jM = directionalShadowMatrix[0]; vec3 jw = (modelMatrix * vec4(transformed, 1.)).xyz; // the disc's radius (0.3 degrees, the sun's own 0.27 and the sky round it) times the way up the sun to the roof's edge
        vCkJ = vec4(uv.y * clamp(.0048 * (10.6 - jw.y) / .84, .012, .055), length(vec3(jM[0][0], jM[1][0], jM[2][0])), length(vec3(jM[0][1], jM[1][1], jM[2][1])), length(vec3(jM[0][2], jM[1][2], jM[2][2]))); }
      #endif`); }; }
// ---------- the shell's relief: each triangle split once (12 cm) or twice (6 cm) where it is seen, the new vertices put on the field's surface, then every
// vertex pushed into the rock (never out: the colliders and the eye stay where they were) by the bedding, joints and pockets, and round the opening by the
// fracture: flat broken planes, one a 1.3 m cell, each cut in 8-38 cm. A triangle whose edge a neighbour split is cut through the new vertex (no T-junction, no crack).
const bedD = (x, y, zc, nx, ny, nz) => { // [push (m, < 0), cavity, hard 0/1, bed index]
  const hb = y + .35 * vn3(x / 7, 0, zc / 7) + .12 * vn3(x / 2.2, 1, zc / 2.2), bv = hb / .46, bi = Math.floor(bv), bf = bv - bi, hd = b => hash(b, 7, 3) > -.15, hard = hd(bi);
  let d, cav = 0;
  if (hard) { d = -.02 * ss(.75, 1, bf) - (hd(bi - 1) ? .012 * (1 - ss(0, .18, bf)) : 0); // a rounded top shoulder, a parting from the hard bed under it
    if (Math.abs(ny) < .65) { const b3 = Math.floor(bi / 3), tz = Math.abs(nx) > Math.abs(nz), s = tz ? zc : x, Lj = 1.2 + 2.2 * (.5 + .5 * hash(b3, 9, 2)), u = (s + .1 * vn3(x * 2, y * 2, zc * 2) + 3 * hash(b3, 10, 3)) / Lj, f = u - Math.floor(u), dist = Math.min(f, 1 - f) * Lj; // vertical joints through a few beds at a time, wandering a little
      if (hash(b3, Math.round(u), 4) > .2) { const j = 1 - ss(.02, .09, dist); d -= .05 * j; cav = Math.max(cav, .4 * j); } } } // (a joint's grime light: full, its row of dark dashes read as stains repeated down the walls)
  else { const A = (.035 + .065 * (.5 + .5 * hash(bi, 8, 1))) * (.35 + .65 * ss(-.5, .2, vn3(x / 3.5 + bi, bi * .7, zc / 3.5))); // how far a soft bed is worn back, dying out along the wall
    d = -Math.max(A * (.45 * ss(0, .14, bf) + .55 * ss(.15, .8, bf)) * (1 - ss(.8, 1, bf)), .02 * (1 - ss(0, .14, bf))) - .028 * ss(.3, .7, vn3(x / .13, y / .13, zc / .13)); cav = ss(.4, .9, bf) * (1 - ss(.85, 1, bf)) * A / .1; } // worn back deepest under the hard lip above, rounding into it over 7 cm (a step the 6 cm grid cannot hold tore into a saw), pitted
  d *= 1 - .75 * ss(.45, .8, Math.abs(ny)); // the beds' steps on the faces, not across a ledge's top or underside (there they cut slabs out of the lip)
  const pk = ss(.5, .85, vn3(x / .5 + 3, y / .5, zc / .5)); d -= .08 * pk; // solution pockets (their grime drawn round them read as dirt sprayed on: the shape alone shades them)
  return [d, Math.min(cav, 1), hard ? 1 : 0, bi]; };
await (async () => { const P = pos, N = nor, B = col, key = (a, b) => a < b ? a * 4194304 + b : b * 4194304 + a, rimW = (x, y, zc) => ss(HR + 3.5, HR + 1.2, hyp(x - HX, zc - HZ)) * ss(ceilAt(x, zc) - 3.5, ceilAt(x, zc) - 2, y);
  const scars = new Map(), neighbours = new Map(), S3 = 1.3, scarKey = (i, j, k) => i + 4096 * (j + 4096 * k);
  const fracD = (x, y, zc, n) => { // the collapse scar: the most a flat broken plane of this cell cuts in along -n
    const gi = Math.floor(x / S3), gj = Math.floor(y / S3), gk = Math.floor(zc / S3), key = scarKey(gi, gj, gk);
    let cells = neighbours.get(key);
    // Shared by all the refined vertices in these cells, and released with the refinement.
    if (!cells) { cells = [];
      for (let i = gi - 1; i <= gi + 1; i++) for (let j = gj - 1; j <= gj + 1; j++) for (let k = gk - 1; k <= gk + 1; k++) {
        const cell = scarKey(i, j, k); let s = scars.get(cell);
        if (!s) { const p = [(i + .5 + .4 * hash(i, j, k)) * S3, (j + .5 + .4 * hash(j, k, i)) * S3, (k + .5 + .4 * hash(k, i, j)) * S3];
          s = { p, i, j, k, plane: null }; scars.set(cell, s); }
        cells.push(s); }
      neighbours.set(key, cells); }
    let best = 1e9, best2 = best * best, nearest;
    for (const s of cells) { const dx = s.p[0] - x, dy = s.p[1] - y, dz = s.p[2] - zc, dd = dx * dx + dy * dy + dz * dz;
      if (dd < best2) { const d = Math.sqrt(dd); if (d < best) { best = d; best2 = dd; nearest = s; } } }
    if (!nearest.plane) { const { p, i, j, k } = nearest, nf = normal(...p);
      const m0 = [nf[0] + .5 * hash(i, j, 21), nf[1] + .5 * hash(j, k, 22), nf[2] + .5 * hash(k, i, 23)], ml = hyp(...m0);
      const f0 = Fg(...p), dep = S3 * (.06 + .23 * (.5 + .5 * hash(i, j, k)));
      nearest.plane = [p.map((v, t) => v + nf[t] * (f0 - dep)), m0.map(v => v / ml)]; }
    const [q0, m] = nearest.plane, h = (x - q0[0]) * m[0] + (y - q0[1]) * m[1] + (zc - q0[2]) * m[2], dn = n[0] * m[0] + n[1] * m[1] + n[2] * m[2];
    return h > 0 && dn > .25 ? Math.min(h / dn, .5) : 0; };
  const level = (x, y, zc) => { if (y > TOP - .25) return 0; // twice on the walls within reach, round the opening and on the sunlit left wall;
    return rimW(x, y, zc) > 0 || x > 3 && zc > 6 && zc < 26 && y < 8 || y < WY + 3.2 ? 2 : 1; }; // once on the walls above and the roof
  const buried = new Uint8Array(P.length / 3);
  const under = q => { if (!buried[q]) { const x = P[3 * q], y = P[3 * q + 1], zc = P[3 * q + 2], s = sand0(x, zc);
      buried[q] = y < s - .06 && Fg(x, s + .05, zc) < .35 ? 2 : 1; } return buried[q] === 2; }; // under drawn sand
  let I0 = [], lv = [];
  for (let t = 0; t < idx.length; t += 3) { const [a, b, c] = [idx[t], idx[t + 1], idx[t + 2]], cx = (P[3 * a] + P[3 * b] + P[3 * c]) / 3, cy = (P[3 * a + 1] + P[3 * b + 1] + P[3 * c + 1]) / 3, cz = (P[3 * a + 2] + P[3 * b + 2] + P[3 * c + 2]) / 3;
    if (t % 12000 === 0) await breathe();
    if (cy > TOP - .25 && hyp(cx - HX, cz - HZ) > HR + 5 || under(a) && under(b) && under(c)) continue; // the ground far up there and the floor under the sand: never seen
    I0.push(a, b, c); lv.push(level(cx, cy, cz)); }
  idx.length = 0;
  const amp = (x, y, zc) => ss(2, 5, hyp(x, zc - VZ)) * (1 - ss(TOP - .6, TOP - .3, y)); // the door's dressed niche and the ground up top stay as they are
  const dispAt = (x, y, zc, n) => { const a = amp(x, y, zc); if (a <= 0) return [0, 0, 0, 0]; const [d, cav, hard, bi] = bedD(x, y, zc, ...n), w = Math.max(rimW(x, y, zc), ss(-.35, -.65, n[1]) * ss(4, 5.5, y)); // the roof's breakdown out of reach (on a ledge's underside within it the cut slabs left steps and gaps) // the scar round the opening, the roof's breakdown (flat bedding slabs fallen out), the fallen boulders
    const fr = Math.max(w > 0 ? w * fracD(x, y, zc, n) : 0, 0);
    let push = Math.max(a * (d * (1 - .5 * w) - fr), -3);
    // A thin lip can move in by at most a third of the rock behind. Once a sample cannot tighten the limit, neither can any farther one.
    for (let t = .06; t < .69 && -t / 3 > push; t += .06) if (Fg(x - n[0] * t, y - n[1] * t, zc - n[2] * t) < 0) { push = -t / 3; break; }
    return [push, a * cav, a * (hard + 2 * Math.min(fr / .1, 1)), bi]; };
  const Dv = [], dOf = q => Dv[q] || (Dv[q] = dispAt(P[3 * q], P[3 * q + 1], P[3 * q + 2], [N[3 * q], N[3 * q + 1], N[3 * q + 2]]));
  const cand = new Map(), candOf = (a, b) => { const k = key(a, b); let c = cand.get(k); if (c) return c;
    let x = (P[3 * a] + P[3 * b]) / 2, y = (P[3 * a + 1] + P[3 * b + 1]) / 2, zc = (P[3 * a + 2] + P[3 * b + 2]) / 2;
    for (let it = 0; it < 2; it++) { const f = Fg(x, y, zc), h = .06, gx = (Fg(x + h, y, zc) - Fg(x - h, y, zc)) / .12, gy = (Fg(x, y + h, zc) - Fg(x, y - h, zc)) / .12, gz = (Fg(x, y, zc + h) - Fg(x, y, zc - h)) / .12, gg = gx * gx + gy * gy + gz * gz;
      if (gg < 1e-8) break; x -= f * gx / gg; y -= f * gy / gg; zc -= f * gz / gg; } // onto the surface
    const n = normal(x, y, zc), d = dispAt(x, y, zc, n); c = { p: [x, y, zc], n, d, err: Math.abs(d[0] - (dOf(a)[0] + dOf(b)[0]) / 2) }; cand.set(k, c); return c; };
  const d2 = (p, q) => (P[3 * p] - P[3 * q]) ** 2 + (P[3 * p + 1] - P[3 * q + 1]) ** 2 + (P[3 * p + 2] - P[3 * q + 2]) ** 2;
  for (let pass = 1; pass <= 2; pass++) { const mids = new Map(), I1 = [], l1 = [], split = [];
    for (let t = 0; t < lv.length; t++) { const a = I0[3 * t], b = I0[3 * t + 1], c = I0[3 * t + 2]; // split only where the relief bends between the corners: the steps, joints, pockets and breaks
      if (t % 4096 === 0) await breathe();
      split[t] = lv[t] >= pass && Math.max(candOf(a, b).err, candOf(b, c).err, candOf(c, a).err) > .018; }
    const mid = (a, b) => { const k = key(a, b); let m = mids.get(k); if (m !== undefined) return m; m = P.length / 3; mids.set(k, m); const c = candOf(a, b);
      P.push(...c.p); N.push(...c.n); Dv[m] = c.d; for (let t = 0; t < 3; t++) B.push((B[3 * a + t] + B[3 * b + t]) / 2); return m; };
    for (let t = 0; t < lv.length; t++) if (split[t]) { const a = I0[3 * t], b = I0[3 * t + 1], c = I0[3 * t + 2]; mid(a, b); mid(b, c); mid(c, a); }
    for (let t = 0; t < lv.length; t++) { const a = I0[3 * t], b = I0[3 * t + 1], c = I0[3 * t + 2];
      if (t % 4096 === 0) await breathe();
      const ab = mids.get(key(a, b)), bc = mids.get(key(b, c)), ca = mids.get(key(c, a));
      const nm = (ab !== undefined) + (bc !== undefined) + (ca !== undefined), L = Math.min(lv[t], pass - 1);
      if (split[t] || nm === 3) { I1.push(a, ab, ca, ab, b, bc, ca, bc, c, ab, bc, ca); const next = split[t] ? lv[t] : L; l1.push(next, next, next, next); continue; }
      if (!nm) { I1.push(a, b, c); l1.push(L); continue; } // not split now, never later
      // a neighbour split its edge: cut through the new vertex (no T-junction, no hairline crack), never split again
      const v = [a, b, c], m = [ab, bc, ca];
      if (nm === 1) { const e = m.findIndex(q => q !== undefined), [p, q, r] = [v[e], v[(e + 1) % 3], v[(e + 2) % 3]]; I1.push(p, m[e], r, m[e], q, r); l1.push(L, L); continue; }
      const e = m.findIndex(q => q === undefined), [p, q, r] = [v[e], v[(e + 1) % 3], v[(e + 2) % 3]], m1 = m[(e + 1) % 3], m2 = m[(e + 2) % 3];
      I1.push(m1, r, m2); if (d2(p, m1) < d2(q, m2)) I1.push(p, q, m1, p, m1, m2); else I1.push(p, q, m2, q, m1, m2); l1.push(L, L, L); }
    I0 = I1; lv = l1; }
  tA.push(performance.now() - t0); const nv = P.length / 3, DP = new Float32Array(nv * 2), info = new Float32Array(nv * 3), used = new Uint8Array(nv); for (const q of I0) used[q] = 1;
  for (let q = 0; q < nv; q++) { if (!used[q]) continue; const d = dOf(q); for (let t = 0; t < 3; t++) { P[3 * q + t] += N[3 * q + t] * d[0]; info[3 * q + t] = d[t + 1]; } }
  Dv.length = 0; cand.clear(); neighbours.clear(); scars.clear();
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I0); g.computeVertexNormals(); const gn = g.attributes.normal;
  // The shell is drawn one-sided (its back faces, shaded in full, cost a millisecond), but some triangles are seen from behind: one folded over (a lip's
  // turn, or pushed past its neighbour), a lip thinner than the grid's cell (one sheet, air both sides) seen from below, one whose smooth normal turned
  // against its face (lit as if it faced into the rock: blue specks under the ledges). Those and every triangle touching one get two one-sided copies,
  // each with the normal of the side it faces (the smooth one where it agrees)
  const G = gn.array, bad = new Uint8Array(nv), FI = [], OI = [], fnA = new Float64Array(I0.length); let nb = 0;
  for (let t = 0; t < I0.length; t += 3) {
    if (t % 12000 === 0) await breathe();
    const a = I0[t], b = I0[t + 1], c = I0[t + 2], i = 3 * a, j = 3 * b, k = 3 * c;
    const ux = P[j] - P[i], uy = P[j + 1] - P[i + 1], uz = P[j + 2] - P[i + 2];
    const wx = P[k] - P[i], wy = P[k + 1] - P[i + 1], wz = P[k + 2] - P[i + 2];
    const cx = uy * wz - uz * wy, cy = uz * wx - ux * wz, cz = ux * wy - uy * wx, l = hyp(cx, cy, cz) || 1;
    const fx = cx / l, fy = cy / l, fz = cz / l;
    fnA[t] = fx; fnA[t + 1] = fy; fnA[t + 2] = fz;
    let dn = 0, vb = false;
    for (let corner = t; corner < t + 3; corner++) {
      const q = 3 * I0[corner];
      dn += fx * N[q]; dn += fy * N[q + 1]; dn += fz * N[q + 2];
      let d = 0;
      d += fx * G[q]; d += fy * G[q + 1]; d += fz * G[q + 2];
      if (d < .1) vb = true;
    }
    let thin = false;
    if (!vb && dn >= 0) {
      const x = (P[i] + P[j] + P[k]) / 3, y = (P[i + 1] + P[j + 1] + P[k + 1]) / 3, zc = (P[i + 2] + P[j + 2] + P[k + 2]) / 3;
      for (let d = .05; d <= .45 && !thin; d += .05) thin = Fg(x - fx * d, y - fy * d, zc - fz * d) < -.01;
    }
    if (dn < 0 || vb || thin) { bad[a] = bad[b] = bad[c] = 1; nb++; }
  }
  for (let t = 0; t < I0.length; t += 3) if (bad[I0[t]] || bad[I0[t + 1]] || bad[I0[t + 2]]) FI.push(t); else OI.push(I0[t], I0[t + 1], I0[t + 2]);
  z.shellFlips = [nb, FI.length];
  for (let q = 0; q < nv; q++) { const cav = info[3 * q], hf = info[3 * q + 1], hard = Math.min(hf, 1), fresh = Math.max(hf - 1, 0) / 2, bi = info[3 * q + 2], up = gn.getY(q); // the relief in the colour: hollows grimy, hard beds paler, their tops paler still, fresh breaks clean
    if (q % 4096 === 0) await breathe();
    const k = (1 - .38 * cav) * (1 + .06 * hard + .1 * hard * ss(.3, .8, up)) * (1 + .1 * hash(bi, 11, 5)) * (1 + .14 * fresh), warm = .05 * hash(bi, 12, 6);
    B[3 * q] *= k * (1 + warm); B[3 * q + 1] *= k; B[3 * q + 2] *= k * (1 - 1.6 * warm) * (1 - .06 * cav);
    // the shelves' shadow lines: a ledge's underside dark, and the first half metre of face under its lip near black and warm, so each reads as a hard shelf
    if (used[q]) { let sh = .5 * ss(-.2, -.75, up); if (Math.abs(up) < .75) { const hx = gn.getX(q), hz = gn.getZ(q), hl = hyp(hx, hz) || 1;
      for (const u of [.12, .3, .55, .85]) if (Fg(P[3 * q] + hx / hl * .3, P[3 * q + 1] + u, P[3 * q + 2] + hz / hl * .3) > 0) { sh = Math.max(sh, .8 * ss(1, .25, u) * ss(.75, .35, Math.abs(up))); break; } }
      B[3 * q] *= 1 - .78 * sh; B[3 * q + 1] *= 1 - .81 * sh; B[3 * q + 2] *= 1 - .85 * sh; }
    // under a lip: rock overhanging this face a little out and up. Its drip streaks (the shader draws them) start there and fade 2.2 m down
    if (used[q] && Math.abs(up) < .75) { const hx = gn.getX(q), hz = gn.getZ(q), hl = hyp(hx, hz) || 1; for (const u of [.25, .6, 1.1, 1.7]) if (Fg(P[3 * q] + hx / hl * .3, P[3 * q + 1] + u, P[3 * q + 2] + hz / hl * .3) > 0) { DP[2 * q] = (1 - u / 2.2) * ss(.6, .3, Math.abs(up)); break; } } }
  for (let q = 0; q < nv; q++) DP[2 * q + 1] = 1; g.setAttribute('color', new THREE.Float32BufferAttribute(B, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(DP, 2)); g.translate(X0, 0, Z0);
  const count = FI.length * 6, p2 = new Float32Array(3 * count), n2 = new Float32Array(3 * count), c2 = new Float32Array(3 * count), u2 = new Float32Array(2 * count), gp = g.attributes.position.array;
  let cursor = 0; // Each flagged triangle has a front and a back, in that order.
  for (const t of FI) {
    const fx = fnA[t], fy = fnA[t + 1], fz = fnA[t + 2];
    for (const side of [1, -1]) {
      const front = side > 0;
      for (let corner = 0; corner < 3; corner++, cursor++) {
        // The back copy reverses the winding and uses the reversed face normal.
        const q = I0[t + (front || corner === 0 ? corner : 3 - corner)], i = 3 * q, dst = 3 * cursor;
        const nx = G[i], ny = G[i + 1], nz = G[i + 2], smooth = front && nx * fx + ny * fy + nz * fz > .1;
        p2[dst] = gp[i]; p2[dst + 1] = gp[i + 1]; p2[dst + 2] = gp[i + 2];
        n2[dst] = smooth ? nx : fx * side; n2[dst + 1] = smooth ? ny : fy * side; n2[dst + 2] = smooth ? nz : fz * side;
        c2[dst] = B[i]; c2[dst + 1] = B[i + 1]; c2[dst + 2] = B[i + 2];
        u2[2 * cursor] = DP[2 * q]; u2[2 * cursor + 1] = 1;
      }
    }
  }
  const g2 = new THREE.BufferGeometry(); g2.setAttribute('position', new THREE.BufferAttribute(p2, 3)); g2.setAttribute('normal', new THREE.BufferAttribute(n2, 3)); g2.setAttribute('color', new THREE.BufferAttribute(c2, 3)); g2.setAttribute('uv', new THREE.BufferAttribute(u2, 2));
  // the roof above CUT casts no sun shadow of its own: its relief, cast 15 m down onto the sunlit wall through a 2.5 cm filter, drew a fringe of teeth
  // where the sun's disc gives 15 cm. An unseen smoothed stand-in casts it instead (after the talus, below)
  const byCut = (geo, tr) => { const y = geo.attributes.position.array, lo = [], hi = [], count = tr?.length ?? y.length / 3;
    for (let t = 0; t < count; t += 3) {
      const a = tr ? tr[t] : t, b = tr ? tr[t + 1] : t + 1, c = tr ? tr[t + 2] : t + 2;
      (y[3 * a + 1] + y[3 * b + 1] + y[3 * c + 1] > 3 * CUT ? hi : lo).push(a, b, c);
    }
    return [lo, hi]; };
  const up = []; for (const [geo, tr] of [[g, OI], [g2, null]]) { const [lo, hi] = byCut(geo, tr); geo.setIndex(lo); add(Rk, geo, true); geo.setIndex(hi); up.push(geo.toNonIndexed()); }
  const um = new THREE.Mesh(mergeGeometries(up), Rk); um.receiveShadow = true; scene.add(um);
  // the load's warm-up (lights.js) compiles Rc with the scene, not on the pool's first picture (a hitch): a mesh with the shell's attributes and no
  // vertices (shown or hidden, it draws nothing: sharing the shell's geometry, it drew over it wherever a sky's change showed it)
  { const e = new THREE.BufferGeometry(); for (const k in um.geometry.attributes) e.setAttribute(k, new THREE.BufferAttribute(new Float32Array(0), um.geometry.attributes[k].itemSize)); const pc = new THREE.Mesh(e, Rc); pc.visible = false; scene.add(pc); } z.shellTris = I0.length / 3; })();
pos.length = nor.length = col.length = 0;
await breathe();

// ---------- the sand: one height field over the floor, the beach and the lagoon's bed; under the rock's edge it runs on hidden ----------
const Sd = tileFX(M(z, 'caveSand', { color: 0xdde2ea, macro: .15, grime: .05, vertexColors: true }), z); // pale limestone sand, sheltered (no wind ripples); under the water it takes the caustics
const ROUTE = [[-6.9, 17.3], [-6.5, 20.5], [-4.6, 23.4], [-1.5, 24.8], [1.5, 25.2]]; // trodden: off the deck's steps, round behind it to the far shore
const segD = (x, zc, P) => { let d = 9; for (let i = 0; i < P.length - 1; i++) { const [ax, az] = P[i], [bx, bz] = P[i + 1], ux = bx - ax, uz = bz - az, t = Math.min(Math.max(((x - ax) * ux + (zc - az) * uz) / (ux * ux + uz * uz), 0), 1); d = Math.min(d, hyp(x - ax - t * ux, zc - az - t * uz)); } return d; };
// ---------- the floor's form: over the sand as it was (sand0: the rock's colliders, the shell's hidden underside and the fallen blocks keep it), hummocks
// and hollows of a few cm, drifts banked against the rock's foot and the blocks, the trodden ways worn in, damp hollows where ferns root; at the water's
// line and under it the shore's slope as it was ----------
const TRAIL = [[-3.3, 1], [-5, 4], [-7, 10], [-7.3, 16.5], ...ROUTE]; // the trodden way: from the landing's foot down the beach to the deck's steps, then round behind it
const WALK = [[[-.6, .3], [-1.5, 13.6], [-3.4, 16.5], [-7.3, 16.5], [-6, 22], [3, 26.5]], [[-6, 22], [-7, 10], [-5, 4], [.8, 9], [3, 16]], [[1.5, 2.2], [-.6, .3], [-4, 6], [-3.3, 1], [0, -3]], ROUTE]; // every way a walker takes (tools/test.mjs walks them)
const onTimber = (x, zc) => [[-3.05, -3.9, 2.15, .85], [-3.05, .6, .05, 14.2], [-6.65, 13.75, -.15, 19.25], [-7.6, 14.75, -6.4, 18.25]].some(([a, b, c, d]) => x > a && x < c && zc > b && zc < d); // the landing, the boardwalk, the deck, its steps, 25 cm round
const clearOf = (x, zc, r = 0) => !(zc < 3.5 && x > -5.5) && !onTimber(x, zc) && WALK.every(P => segD(x, zc, P) > 1.25 + r); // 2.5 m clear round every way, 4 m at the door, off the timber
const BL = BOULD.map(([x, , zc, ax, , az], i) => [x, zc, ax * .85, az * .8, .7 + 1.3 * i]); // the three blocks on the floor (TAL's footprints)
const blockD = (x, zc) => { let d = 9; for (const [bx, bz, hx, hz, ry] of BL) { const c = Math.cos(ry), s = Math.sin(ry), u = c * (x - bx) - s * (zc - bz), w = s * (x - bx) + c * (zc - bz); d = Math.min(d, hyp(Math.max(Math.abs(u) - hx, 0), Math.max(Math.abs(w) - hz, 0))); } return d; };
const footAt = (x, zc, y0) => ss(-1.1, -.2, Fg(x, y0 + .25, zc)); // within a metre of the rock's foot
const apron = (x, zc, y0) => Math.max(footAt(x, zc, y0) * ss(-.15, .45, vn3(x * .35 + 5, 2, zc * .35)), ss(1.5, .2, blockD(x, zc))); // where fallen rubble lies: below the walls in stretches, round the blocks
const HOL = []; for (let i = 0; i < 3000 && HOL.length < 28; i++) { const x = -12.5 + 25.5 * (.5 + .5 * hash(i, 31, 7)), zc = 3 + 27.5 * (.5 + .5 * hash(i, 32, 8)), y = sand0(x, zc); // damp hollows: against the rock's foot and at the shore
  if (y < WY + .06 || !clearOf(x, zc, .2) || Fg(x, y + .4, zc) > -.05 || Fg(x, y + .05, zc) > .05 || HOL.some(h => hyp(h[0] - x, h[1] - zc) < 1.5)) continue;
  const sh = y < WY + .28; if (!(sh || Fg(x, y + .4, zc) > -.7) || hyp(x - HX, zc - HZ) > 12 && hash(i, 33, 9) > -.4) continue; HOL.push([x, zc, .5 + .35 * (.5 + .5 * hash(i, 34, 1)), sh, y]); } // most in the daylight
const holAt = (x, zc) => { let h = 0; for (const [hx, hz, r] of HOL) { const d = hyp(x - hx, zc - hz) / r; if (d < 1.6) h = Math.max(h, Math.exp(-d * d * 2)); } return h; };
const sandF = (x, zc) => { const dIn = Math.min(x + 3.2, 14.5 - x, zc - 2.3, 25.5 - zc), s0 = dIn < .6 ? Math.max(sand0(x, zc), WY + .02 + .015 * vn3(x * 1.3, 11, zc * 1.3) - .09 * Math.max(dIn, 0)) : sand0(x, zc); // [height but its finest lumps, how dry]; the beach out of the water inside the water's own edge
  const y0 = s0 + ss(.22, .02, Math.abs(s0 - WY)) * (.05 * vn3(x * .8 + 4, 12, zc * .8) + .02 * vn3(x * 2.3, 13, zc * 2.3)), dry = ss(WY + .02, WY + .3, y0); if (dry <= 0) return [y0, 0]; // the water's line wanders in bays and spits a stride across (the shore's broad curve drew it straight)
  let h = .034 * vn3(x * 1.1 + 3, 7, zc * 1.1) + .025 * vn3(x * .45 + 1, 6, zc * .45) + (.07 + .05 * vn3(x * .8, 9, zc * .8)) * footAt(x, zc, y0) + .07 * ss(1.1, .05, blockD(x, zc)) - .022 * ss(.85, .2, segD(x, zc, TRAIL));
  h *= dry; for (const [hx, hz, r, sh, hy] of HOL) { const d = hyp(x - hx, zc - hz) / r; if (d < 1.6) h -= (sh ? Math.max(Math.min(.05, hy - WY - .012), 0) : .05) * Math.exp(-d * d * 2.2); } // a shore hollow's floor just above the water: wet and glossy, a puddle's look
  return [y0 + h, dry]; };
const ST = new Float32Array(125 * 148 * 2); for (let k = 0; k < 148; k++) for (let i = 0; i < 125; i++) ST.set(sandF(-15.5 + i * .25, -4.25 + k * .25), 2 * (i + 125 * k)); // worked out once on a 25 cm grid
const sandAt = (x, zc) => { const gx = (x + 15.5) * 4, gz = (zc + 4.25) * 4; if (!(gx >= 0 && gz >= 0 && gx < 124 && gz < 147)) return sandF(x, zc)[0];
  const i = Math.floor(gx), k = Math.floor(gz), a = gx - i, b = gz - k, w = 2 * (i + 125 * k), L = o => (ST[w + o] * (1 - a) + ST[w + 2 + o] * a) * (1 - b) + (ST[w + 250 + o] * (1 - a) + ST[w + 252 + o] * a) * b;
  return L(0) + .015 * L(1) * vn3(x * 2.7, 8, zc * 2.7); }; // the finest lumps on the way
const sandCol = (x, y, zc) => { const wl = y - WY, damp = wl > 0 ? ss(.5, .04, wl) : .35 * ss(-.3, 0, wl), tr = ss(.9, .25, segD(x, zc, TRAIL) + .25 * vn3(x * 2, 1, zc * 2)) * (wl > .03), wall = ss(-.9, -.15, Fg(x, y + .3, zc) + .18 * vn3(x * 3.3, 3, zc * 3.3) + .08 * vn3(x * 9, 5, zc * 9)); // the water's damp, a trodden way, grit at the rock's foot
  let drip = 0;
  if (wl > 0) { let near = Infinity; for (const [cx, cz] of TITES) near = Math.min(near, hyp(x - cx, zc - cz));
    drip = ss(.5, .12, near + .15 * vn3(x * 3, 2, zc * 3)); } // wet spots under the drips
  const hol = holAt(x, zc), ap = apron(x, zc, y), dry = ss(.15, .55, wl), edge = ss(.14, 0, wl) * ss(-.08, 0, wl), silt = ss(.2, .05, wl) * ss(-.25, -.05, wl); // a damp hollow's humus, grit under the rubble, the beach dry up top, the wet margin, a film of silt
  const k = (1 - .45 * damp) * (1 - .1 * tr) * (1 - .32 * wall) * (1 - .2 * drip * (wl > 0)) * (1 + .04 * ss(HR + 1, HR - 2, hyp(x - HX, zc - HZ))) * (1 + .05 * vn3(x * .8, 4, zc * .8) + .05 * vn3(x * 3.1, 6, zc * 3.1))
    * (1 - .5 * hol) * (1 - .14 * ap) * (1 + .12 * dry) * (1 - .22 * edge);
  return [k * (1 + .02 * tr - .06 * silt - .04 * ap), k * (1 - .05 * damp - .1 * hol - .03 * ap), k * (1 - .14 * damp - .03 * wall - .2 * hol + .03 * silt)]; }; // damp sand a deeper brown, a hollow's humus darker still, silt and grit greyer
(() => { const sx = .125, x1 = -15.5, z1 = -4.25, cx = 248, cz = 294, h = [], nm = [], keep = [], cl = [], ys = [];
  for (let k = 0; k <= cz; k++) for (let i = 0; i <= cx; i++) ys.push(sandAt(x1 + i * sx, z1 + k * sx));
  const Y = (i, k) => ys[Math.min(Math.max(i, 0), cx) + (cx + 1) * Math.min(Math.max(k, 0), cz)];
  const CC = []; for (let k = 0; k <= cz; k += 2) for (let i = 0; i <= cx; i += 2) CC[i + (cx + 1) * k] = sandCol(x1 + i * sx, Y(i, k), z1 + k * sx); // the colour on every other node, the rest between them
  const col = (i, k) => { const i0 = i & ~1, k0 = k & ~1, i1 = Math.min(i0 + 2, cx), k1 = Math.min(k0 + 2, cz), a = (i - i0) / 2, b = (k - k0) / 2, A = CC[i0 + (cx + 1) * k0], B = CC[i1 + (cx + 1) * k0], Cq = CC[i0 + (cx + 1) * k1], D = CC[i1 + (cx + 1) * k1];
    return [0, 1, 2].map(t => (A[t] * (1 - a) + B[t] * a) * (1 - b) + (Cq[t] * (1 - a) + D[t] * a) * b); };
  for (let k = 0; k <= cz; k++) for (let i = 0; i <= cx; i++) { const x = x1 + i * sx, zc = z1 + k * sx, y = Y(i, k);
    h.push(x, y, zc); cl.push(...col(i, k)); const gx = (Y(i + 1, k) - Y(i - 1, k)) / (2 * sx), gz = (Y(i, k + 1) - Y(i, k - 1)) / (2 * sx), l = hyp(gx, 1, gz); nm.push(-gx / l, 1 / l, -gz / l); keep.push(Fg(x, y + .05, zc) < .35); }
  const id = []; for (let k = 0; k < cz; k++) for (let i = 0; i < cx; i++) { const a = i + (cx + 1) * k, b = a + 1, c = a + cx + 1, d = c + 1; if (keep[a] || keep[b] || keep[c] || keep[d]) id.push(a, c, b, b, c, d); }
  // the water's picture of what lies under it is cut at its plane: where the beach leaves the water its cut edge let the picture's empty
  // beyond through as a bright hairline. A skirt of the same sand held 12 mm under the water's line along the shore fills it (unseen from above the water)
  const n0 = h.length / 3; for (let q = 0; q < n0; q++) { h.push(h[3 * q], Math.min(h[3 * q + 1], WY - .012), h[3 * q + 2]); nm.push(0, 1, 0); cl.push(cl[3 * q], cl[3 * q + 1], cl[3 * q + 2]); }
  for (let k = 0; k < cz; k++) for (let i = 0; i < cx; i++) { const a = i + (cx + 1) * k, b = a + 1, c = a + cx + 1, d = c + 1, q = [a, b, c, d].map(v => h[3 * v + 1] - WY);
    if ((keep[a] || keep[b] || keep[c] || keep[d]) && Math.max(...q) > -.012 && Math.min(...q) < .3) id.push(n0 + a, n0 + c, n0 + b, n0 + b, n0 + c, n0 + d); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(h, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nm, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(cl, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(h.length / 3 * 2, 2)); g.setIndex(id); add(Sd, g.translate(X0, 0, Z0)); })();
// the sand's life finer than its 12.5 cm mesh, worked out per pixel from the world position (the shader's own, this material only): footprints both ways
// along the trodden way (scuffed over by many walkers), water-laid ripples at the shore and under the shallows, and the wet margin glossy; each bends the normal and shades its hollows
{ const tl = [0]; for (let i = 1; i < TRAIL.length; i++) tl.push(tl[i - 1] + hyp(TRAIL[i][0] - TRAIL[i - 1][0], TRAIL[i][1] - TRAIL[i - 1][1]));
  const NT = TRAIL.length, f3 = v => v.toFixed(3), GL = `
float cvH(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float cvN(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(cvH(i), cvH(i + vec2(1, 0)), f.x), mix(cvH(i + vec2(0, 1)), cvH(i + vec2(1, 1)), f.x), f.y); }
const vec2 cvTP[${NT}] = vec2[${NT}](${TRAIL.map(([x, zc]) => `vec2(${f3(x)}, ${f3(zc)})`).join(', ')});
const float cvTS[${NT}] = float[${NT}](${tl.map(f3).join(', ')});
void cvTrail(vec2 p, out float s, out float lat, out vec2 dir) { float bd = 1e9; s = 0.; lat = 9.; dir = vec2(1, 0);
  for (int i = 0; i < ${NT - 1}; i++) { vec2 a = cvTP[i], u = cvTP[i + 1] - a; float L = length(u); vec2 d = u / L; float t = clamp(dot(p - a, d), 0., L), dd = length(p - a - d * t);
    if (dd < bd) { bd = dd; s = cvTS[i] + t; lat = d.x * (p.y - a.y) - d.y * (p.x - a.x); dir = d; } } }
float cvFeet(float s, float lat) { float h = 0., dn = 0.; vec2 q = vec2(s, lat) / .13, i0 = floor(q); // a trodden way: scuffs and part prints of many walkers, overlapping, each its own heading, depth and blur, thick down the middle, thinning to the sides
  for (int a = -1; a <= 1; a++) for (int b = -1; b <= 1; b++) { vec2 c = i0 + vec2(a, b); float r = cvH(c), r2 = cvH(c + 3.7), r3 = cvH(c + 8.1), r4 = cvH(c + 12.9);
    vec2 ct = (c + .15 + .7 * vec2(r2, r3)) * .13; float dens = exp(-pow(ct.y / (.2 + .08 * cvN(vec2(ct.x * 1.3, 4.))), 2.)); if (r > .2 + .75 * dens) continue;
    float t = (r4 - .5) * 1.1 + (r3 > .5 ? 3.1416 : 0.), cs = cos(t), sn = sin(t); vec2 d = vec2(s, lat) - ct; d = vec2(cs * d.x + sn * d.y, -sn * d.x + cs * d.y);
    float L = .08 + .07 * r2, W = .035 + .02 * fract(r * 7.3), e = length(d / vec2(L, W)) + .35 * (cvN((vec2(s, lat) + c) * 22.) - .5);
    float pr = 1. - smoothstep(.25 + .3 * r4, 1.2, e), dp = (.0025 + .0065 * r3 * r3) * (.45 + .55 * dens); h -= dp * pr; dn = max(dn, dp * pr); }
  h += .25 * dn - .0015 * (cvN(vec2(s, lat) * 9.) - .5) * exp(-lat * lat / .09); // the overlaps not stacked to holes; the churned ground between
  return max(h, -.011); }
float cvHgt(vec2 p, float wl, float s, float lat) { float h = 0.;
  float rA = (1. - smoothstep(.03, .14, wl)) * smoothstep(-.35, -.05, wl) * smoothstep(.3, .55, cvN(p * .6 + 3.)), ph = dot(p, vec2(.55, .835)) / .075 + 1.8 * cvN(p * 1.1) + .6 * cvN(p * 3.7);
  h += .0032 * rA * (pow(.5 + .5 * sin(6.2832 * ph + .8 * sin(6.2832 * ph)), 1.6) - .4); // ripples, their lee faces steeper
  if (abs(lat) < .6 && wl > .025) h += cvFeet(s, lat) * smoothstep(.025, .06, wl);
  return h; }`;
  const prev = Sd.onBeforeCompile; Sd.onBeforeCompile = function (s, r) { prev.call(this, s, r); // (its own source keys its program: noLamps reads it)
    for (const k of ['#include <color_fragment>', '#include <roughnessmap_fragment>', '#include <emissivemap_fragment>', '#include <opaque_fragment>']) if (!s.fragmentShader.includes(k)) throw new Error('cave sand: ' + k);
    s.fragmentShader = GL + s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      vec2 cvP = vEW.xz - vec2(${f3(X0)}, ${f3(Z0)}); float cvWl = vEW.y - ${f3(WY)}, cvS, cvLat; vec2 cvD; cvTrail(cvP, cvS, cvLat, cvD);
      const float cvE = .006; float cvH0 = cvHgt(cvP, cvWl, cvS, cvLat), cvHx = cvHgt(cvP + vec2(cvE, 0), cvWl, cvS + cvD.x * cvE, cvLat - cvD.y * cvE), cvHz = cvHgt(cvP + vec2(0, cvE), cvWl, cvS + cvD.y * cvE, cvLat + cvD.x * cvE);
      vec2 cvG = vec2(cvHx - cvH0, cvHz - cvH0) / cvE;
      diffuseColor.rgb *= (1. - 7. * clamp(-cvH0, 0., .012)) * (1. + 9. * clamp(cvH0, 0., .004));`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
      roughnessFactor *= 1. - .55 * (1. - smoothstep(.006, .045, cvWl)) * smoothstep(-.03, 0., cvWl);`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      normal = normalize(normal + (viewMatrix * vec4(-cvG.x, 0., -cvG.y, 0.)).xyz);`)
      // the sand's cool cast (it parts it from the rock) only where light falls on it: in shade, lit only by the warm rock and pool round it, it stays a deep warm brown, not wet grey concrete
      .replace('#include <opaque_fragment>', `float cvI = dot(outgoingLight, vec3(.3, .5, .2)) / max(dot(diffuseColor.rgb, vec3(.3, .5, .2)), .02);
      outgoingLight *= mix(vec3(1.18, 1., .74), vec3(1.), smoothstep(.12, 1., cvI));
      #include <opaque_fragment>`); }; }
const wallAt = (x, zc) => Fg(x, WY + .3, zc) > 0; // rock at the water's line: dry to the waves
flats.push([X0 - 15.75, Z0 + VZ, X0 + 15.75, Z0 + 33, (x, zc) => { x -= X0; zc -= Z0; return wallAt(x, zc) ? WY + .5 : sandAt(x, zc); }]);
pools.push([X0 - 3.2, Z0 + 2.3, X0 + 14.5, Z0 + 25.5, WY - 2.23, 'cP', ['cP']]);

tA.push(performance.now() - t0);
// ---------- solids from the same grid: over every 10 x 20 cm column where rock stands at body height, to its top ----------
(() => { const rows = [];
  for (let zc = -3.6; zc < 32.8; zc += .2) { const r = []; let a = null, top = 0;
    for (let x = -15.6; x <= 15.6; x += .1) { const fl = sand0(x, zc + .1); let t = -1; for (let y = fl + 3.2; y > fl - .05; y -= .1) if (Fg(x, y, zc + .1) > -.03) { t = y; break; } // the highest rock under head height
      const tq = t < 0 ? -1 : Math.min(Math.round(t * 10) / 10 + .1, fl + 3.4);
      if (tq !== top || tq < 0) { if (a !== null && top >= 0) r.push([a, x, top]); a = tq < 0 ? null : x; top = tq; } }
    if (a !== null && top >= 0) r.push([a, 15.65, top]); rows.push([zc, r]); }
  let from = 0; for (let i = 1; i <= rows.length; i++) if (i === rows.length || JSON.stringify(rows[i][1]) !== JSON.stringify(rows[from][1])) { // equal rows merged along z
    for (const [a, b, t] of rows[from][1]) solid(X0 + a - .05, -3, Z0 + rows[from][0], X0 + b - .05, t, Z0 + (i === rows.length ? 33 : rows[i][0])); from = i; } })();
// above head height the rock's body, in coarse boxes solid only where the whole box is: the bounce grid takes its solid cells from colliders,
// and cells inside the rock left open gathered light of their own (bright slashes on the walls where a lookup reached them)
await (async () => { for (let y = 3; y < 19; y += .5) { let prev = null, from = -5; const flush = to => { if (prev) for (const [a, b] of prev) solid(X0 + a, y, Z0 + from, X0 + b, y + .5, Z0 + to); };
  if (Number.isInteger(y)) await breathe();
  for (let zc = -5; zc < 33 - 1e-6; zc += .5) { const r = []; let a = null;
    for (let x = -15.75; x < 15.75 - 1e-6; x += .25) { let s = true; for (const dy of [.05, .45]) for (const dz of [.05, .45]) for (const dx of [.02, .23]) if (s && Fg(x + dx, y + dy, zc + dz) < .02) s = false;
      if (s && a === null) a = x; if (!s && a !== null) { r.push([a, x]); a = null; } }
    if (a !== null) r.push([a, 15.75]); const key = JSON.stringify(r); if (key !== JSON.stringify(prev)) { flush(zc); prev = r; from = zc; } }
  flush(33); } })();
z.skin = { tris: z.shellTris, ms: Math.round(performance.now() - t0), at: tA.map(Math.round) }; z.field = { rock, Fg, sandAt, Rk }; // for the tools (the eye-in-rock walk in reports)

// ---------- the dressed stone round the lift's door: a smooth ashlar wall in the rock's niche, a lugged surround, a corbel and lantern each side ----------
const Ls = M(z, 'limestone', { color: 0xe2d2b4, wear: .6 }), Lt = M(z, 'limestone', { color: 0xd6c4a2, wear: .8 });
box(Ls, X0 - 2.7, YB - .8, Z0 + VZ - .3, X0 - .55, YB + 4, Z0 + VZ + .3); box(Ls, X0 + .55, YB - .8, Z0 + VZ - .3, X0 + 2.7, YB + 4, Z0 + VZ + .3); box(Ls, X0 - .55, YB + 2.25, Z0 + VZ - .3, X0 + .55, YB + 4, Z0 + VZ + .3); // the wall, the doorway through it
for (const s of [-1, 1]) add(Lt, new RoundedBoxGeometry(.5, 2.62, .24, 4, .03).translate(X0 + s * .92, YB + 1.31, Z0 + VZ + .4)); // the jambs, standing 22 cm proud
add(Lt, new RoundedBoxGeometry(2.6, .5, .28, 4, .035).translate(X0, YB + 2.86, Z0 + VZ + .42)); // the lintel, its lugs past the jambs
solid(X0 - 1.18, YB, Z0 + VZ + .3, X0 - .66, YB + 2.62, Z0 + VZ + .52); solid(X0 + .66, YB, Z0 + VZ + .3, X0 + 1.18, YB + 2.62, Z0 + VZ + .52); solid(X0 - 1.3, YB + 2.61, Z0 + VZ + .3, X0 + 1.3, YB + 3.11, Z0 + VZ + .56);
stop('C', 'cP', liftDoor(z, X0, YB, Z0 + VZ, 0, { plate: [-.205, .22] })); // the call plate on the left jamb's face: at the wall's own face the jamb's stone buried it
for (const s of [-1, 1]) { add(Lt, new RoundedBoxGeometry(.34, .16, .32, 3, .03).translate(X0 + s * 1.75, YB + 1.72, Z0 + VZ + .44)); solid(X0 + s * 1.75 - .17, YB + 1.64, Z0 + VZ + .3, X0 + s * 1.75 + .17, YB + 1.8, Z0 + VZ + .6);
  lantern(z, X0 + s * 1.75, YB + 1.8, Z0 + VZ + .46, 0, { power: 9, aged: true, flame: true }); } // its wash on the pale stone a hand off kept warm stone, never white (20 blew it out)


// ---------- the timber: a framed landing at the door, the boardwalk, the deck; weathered boards nailed to joists, rim boards round the edges, posts ----------
const Wd = M(z, 'caveTimber', { color: 0xe2e6ee }), Wv = M(z, 'caveTimber', { color: 0xe2e6ee, vertexColors: true }), Nr = M(z, 'castIron', { color: 0xc8743a, roughness: .95 }), Wk = M(z, 'caveTimber', { color: 0xc4c6c8, dirt: .5 }), Nl = M(z, 'castIron', { color: 0x3c3632, roughness: .5 }); // boards silver grey, worn warmer down the middle; joists, rims and posts a little darker, damp
let seed = 1; const rnd = () => (seed = Math.imul(seed, 48271) % 2147483647) / 2147483647;
// UVs in the timber's set (one unit the set, js/tex/cenote.js): the grain along local axis ax, each piece its own row. A deck board (deck) has its length
// over the whole of a board row (both ends checked, the middle worn); anything else runs at true scale along a plain row; a face across the grain takes
// a cell of end grain (no face of any piece is stretched across its grain)
const grain = (g, ax, deck = 0) => { if (g.index) g = g.toNonIndexed(); g.computeBoundingBox(); const bb = g.boundingBox, mn = bb.min.toArray(), ext = bb.max.toArray().map((v, q) => v - mn[q] || 1);
  const p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv, row = deck ? Math.floor(Math.abs(rnd()) * 8) : 8 + Math.floor(Math.abs(rnd()) * 7), ou = rnd(), ec = Math.floor(Math.abs(rnd()) * 15), fl = rnd() < 0; // (rnd runs -1..1)
  for (let i = 0; i < p.count; i++) { const v = [p.getX(i), p.getY(i), p.getZ(i)], nn = [Math.abs(n.getX(i)), Math.abs(n.getY(i)), Math.abs(n.getZ(i))], f = nn.indexOf(Math.max(...nn)), r = q => (v[q] - mn[q]) / ext[q];
    if (f === ax) { const [a, b] = [0, 1, 2].filter(q => q !== ax).map(r); uv.setXY(i, (ec + .1 + .8 * a) / 15, (15.1 + .8 * b) / 16); }
    else { const o = [0, 1, 2].find(q => q !== ax && q !== f), b = fl ? 1 - r(o) : r(o); uv.setXY(i, deck ? r(ax) : ou + (v[ax] - mn[ax]) / 3, (row + .03 + .94 * b) / 16); } } return g; };
const board = (L, W, T, ax, r = .008, deck = 0) => grain(new RoundedBoxGeometry(ax === 0 ? L : W, ax === 1 ? L : T, ax === 2 ? L : W, 2, r), ax, deck);
const chamfer = (w, h) => { const g = new THREE.CylinderGeometry(w * .3 * Math.SQRT2, w * .5 * Math.SQRT2, h, 4, 1).rotateY(PI / 4).toNonIndexed(), p = g.attributes.position, ec = Math.floor(Math.abs(rnd()) * 15); g.computeVertexNormals(); // a post's top cut to a low pyramid: end grain
  for (let i = 0; i < p.count; i++) g.attributes.uv.setXY(i, (ec + .5 + .8 * p.getX(i) / w) / 15, (15.5 + .8 * p.getZ(i) / w) / 16); return g; };
const nails = [], rust = [];
const frame = (cx, cz, hw, hd, ends = [1, 1], skirt = []) => { // a platform of half sizes hw x hd, boards across x, each nailed twice to each of three joists; rim boards round it (ends: at its near and far ends), posts about every 1.6 m
  const P = (m, g, x, y, zz) => add(m, g.translate(X0 + cx + x, y, Z0 + cz + zz), true), n = Math.round(2 * hd / .146);
  const H = (i, k) => .5 + .5 * hash(Math.round(cx * 100) + 7 * i, Math.round(cz * 100), k), ws = []; for (let i = 0; i < n; i++) ws.push(.9 + .2 * H(i, 1)); const wk = 2 * hd / ws.reduce((a, b) => a + b); // widths from mixed stock, a centimetre or two apart
  let z0 = -hd; for (let i = 0; i < n; i++) { const ww = ws[i] * wk, zz = z0 + ww / 2, w = ww - .005 - .003 * rnd(); z0 += ww; // gaps of 5-8 mm
    const tn = H(i, 2), wet = Math.max(0, .4 * H(i, 3) - .25) + (sandAt(cx, cz + zz) < WY + .1 ? .15 * H(i, 4) : 0), // each board its own: silvered, browner, a few dark and damp (more over the water)
      col = (tn < .35 ? [1.02, .95, .88] : tn < .75 ? [.99, .97, .95] : [1.04, 1.03, 1.02]).map(v => v * (.9 + .14 * H(i, 5)) * (1 - 1.6 * wet)),
      paint = g => { const q = new Float32Array(g.attributes.position.count * 3); for (let k = 0; k < q.length; k++) q[k] = col[k % 3]; g.setAttribute('color', new THREE.BufferAttribute(q, 3)); return g; };
    const jt = H(i, 6) < .18 ? (H(i, 7) - .5) * .06 : null, L0 = 2 * hw - .03 * rnd(), sk = (rnd() - .5) * .01, sy = (rnd() - .5) * .006, ox = (rnd() - .5) * .02, oy = YB + (rnd() - .5) * .004; // some boards in two, butted on the middle joist
    for (const [a, b] of jt === null ? [[-L0 / 2, L0 / 2]] : [[-L0 / 2, jt - .002], [jt + .002, L0 / 2]]) P(Wv, paint(board(b - a, w, .045, 0, .006 + .004 * H(i, 8), 1).translate((a + b) / 2, -.0225, 0).rotateX(sk).rotateY(sy)), ox, oy, zz); // each board a little skewed, proud, its ends not in line
    for (const xx of [-hw + .12, 0, hw - .12]) { const jx = (rnd() - .5) * .012; for (const s of [-1, 1]) { const h = rnd(); if (h > .96) continue; // a pair across the board over each joist's line, a little off true, the odd screw lost
      const nx = X0 + cx + xx + jx + (rnd() - .5) * .007, nz = Z0 + cz + zz + s * w * (.28 + .03 * rnd()), hk = .5 + .5 * hash(Math.round(nx * 1000), Math.round(nz * 1000), 3), y = YB + .0005 + .001 * h - .0016 * (hk > .7);
      nails.push(new THREE.CylinderGeometry(.0042, .0045, .004, 10).rotateX((rnd() - .5) * .12).rotateZ((hk - .5) * .12).translate(nx, y, nz)); // a round head, some sunk below the face
      if (hk < .35) rust.push(new THREE.CircleGeometry(.0062 + .004 * hk, 12).rotateX(-PI / 2).scale(1.25 + hk, 1, 1).translate(nx + (hk - .17) * .006, YB + .0008, nz)); } } } // a small rust halo round some, drawn a little along the grain
  for (const xx of [-hw + .12, 0, hw - .12]) P(Wk, board(2 * hd, .09, .19, 2, .01), xx, YB - .14, 0); // the joists
  for (const s of [-1, 1]) P(Wk, board(2 * hd + .09, .045, .25, 2, .008), s * (hw + .0225), YB - .115, 0); // the rim boards along the sides, their tops flush
  const sh = YB - .235 - (WY - .08); // the skirt: a board under the rim down into the water, so the water meets timber, never an open edge of its own
  for (const sk of skirt) { if (sk === 'x') P(Wk, board(2 * hd + .09, .04, sh, 2, .008), hw + .02, YB - .235 - sh / 2, 0); else P(Wk, board(2 * hw + .08, .04, sh, 0, .008), 0, YB - .235 - sh / 2, hd + .02); }
  ends.forEach((e, k) => { if (e) { const [a, b] = e === 1 ? [-hw, hw] : e; P(Wk, board(b - a, .045, .25, 0, .008).translate((a + b) / 2, 0, 0), 0, YB - .115, (k ? 1 : -1) * (hd + .0225)); } }); // an end rim: whole, or only from a to b
  for (const s of [-1, 1]) { const m = Math.max(1, Math.round((2 * hd - .4) / 1.6)); for (let i = 0; i <= m; i++) { const zz = -hd + .2 + i * (2 * hd - .4) / m, xx = s * (hw - .12), fl = sandAt(cx + xx, cz + zz) - .3, L = YB - .235 - fl; // posts down into the sand or the lagoon's bed
    P(Wk, board(L, .15, .15, 1, .014).translate(0, fl + L / 2, 0), xx, 0, zz); P(Wk, board(.5, .05, .17, 1, .006).translate(0, YB - .29, 0), xx - s * .1, 0, zz); } } // and a cleat bolted up the joist's side
  turned(X0 + cx, Z0 + cz, hw, hd, 0, -2.5, YB); };
frame(-.45, -1.5, 2.35, 2.1, [0, [.25, 2.35]]); // the landing: 4.7 x 4.2 m, from the door's stone forward
frame(-1.5, 7.3, 1.3, 6.7, [0, 0], ['x']); // the boardwalk: 2.6 m wide, 13.4 m on to the deck, the water on its left
frame(-3.4, 16.5, 3, 2.5, [1, 1], ['x', 'z']); // the deck: 6 x 5 m, its left side over the shallows
add(Nl, mergeGeometries(nails)); add(Nr, mergeGeometries(rust));
for (let i = 0; i < 2; i++) { const y = YB - .17 * (i + 1), x = -6.45 - .42 * (i + .5); // two broad steps down to the beach off the deck's right side
  for (let b = 0; b < 3; b++) add(Wd, put(board(3 - .03 * rnd(), .135, .045, 2, .007, 1), X0 + x + (b - 1) * .14, y + .1475, Z0 + 16.5 + (rnd() - .5) * .02, 0), true); // three boards on a riser
  add(Wk, put(board(3, .4, .125, 2, .01), X0 + x, y + .0625, Z0 + 16.5, 0), true); solid(X0 + x - .21, -1, Z0 + 15, X0 + x + .21, y + .17, Z0 + 18); }

// ---------- benches, the rail over the water, the lantern posts ----------
const bench = (x, zc, ry) => { const P = (g, ax) => add(Wd, put(grain(g, ax), X0 + x, YB, Z0 + zc, ry), true);
  for (let i = -1; i <= 1; i++) { add(Wd, put(board(1.5 - .02 * rnd(), .14, .06, 0, .02, 1).translate((rnd() - .5) * .015, .43, i * .152), X0 + x, YB, Z0 + zc, ry), true); // three seat boards, their arrises worn round, ends not quite in line
    for (const s of [-1, 1]) for (const d of [-.035, .035]) add(Nl, put(new THREE.CylinderGeometry(.006, .006, .003, 8).translate(s * .58 + (rnd() - .5) * .01, .4615, i * .152 + d), X0 + x, YB, Z0 + zc, ry)); } // two screws a board into each trestle's head
  for (const s of [-1, 1]) { P(new RoundedBoxGeometry(.1, .4, .42, 2, .015).translate(s * .58, .2, 0), 1); P(new RoundedBoxGeometry(.12, .06, .46, 2, .02).translate(s * .58, .37, 0), 2);
    for (const e of [-1, 1]) add(Nl, put(new THREE.CylinderGeometry(.011, .012, .006, 10).rotateZ(PI / 2).translate(s * .58 + e * .062, .25, 0), X0 + x, YB, Z0 + zc, ry)); } // a carriage bolt through each leg's tenon, head and nut // trestle legs and their heads
  P(new RoundedBoxGeometry(1.06, .08, .06, 2, .018).translate(0, .14, 0), 0); // the stretcher, through-tenoned into the legs (its wedged ends below)
  for (const s of [-1, 1]) P(new RoundedBoxGeometry(.03, .07, .05, 2, .008).translate(s * .645, .14, 0), 0);
  solidAt(X0 + x, YB, Z0 + zc, ry, 0, .23, 0, 1.5, .46, .46); };
bench(-1.5, 15.95, PI / 2); bench(-1.5, 18.05, PI / 2); // by the rail, along z, facing over the water at the sunlit patch; the deck behind them stays clear
const Rp = M(z, 'velvet', { color: 0x7a7264, sheen: .08, roughness: 1, detail: .8, fine: .0005, vertexColors: true }), Ir = M(z, 'castIron', { roughness: .6 }), Wp = M(z, 'caveTimber', { color: 0xbdae9a, dirt: .8 }); // hemp gone grey-tan; the posts' timber browner than the joists
const mount = (x, y, zc, w) => { // under a lantern: a plain thick iron plate no wider than its foot, held by four flat bars bolted up the post's faces
  add(Ir, new RoundedBoxGeometry(.25, .024, .25, 1, .003).translate(X0 + x, y, Z0 + zc));
  for (const s of [-1, 1]) for (const ax of [0, 1]) { const o = w / 2 + .0025, dx = .115 - o, th = Math.atan2(dx, .15), L = Math.hypot(dx, .15), b = new THREE.BoxGeometry(.005, L, .028);
    if (ax) b.rotateY(PI / 2).rotateX(s * th); else b.rotateZ(-s * th); const mx = s * (o + dx / 2), my = y - .075;
    add(Ir, b.translate(X0 + x + (ax ? 0 : mx), my, Z0 + zc + (ax ? mx : 0)));
    const bolt = new THREE.SphereGeometry(.0085, 10, 4, 0, 2 * PI, 0, PI / 2).scale(1, .4, 1); if (ax) bolt.rotateX(s * PI / 2); else bolt.rotateZ(-s * PI / 2);
    add(Ir, bolt.translate(X0 + x + (ax ? 0 : s * (o + .002)), y - .14, Z0 + zc + (ax ? s * (o + .002) : 0))); } };
const post = (x, zc, h, cap) => { // a rail post: its top chamfered, or capped with a lantern's mount
  add(Wp, put(grain(new RoundedBoxGeometry(.12, cap ? h : h - .03, .12, 2, .02), 1), X0 + x, YB + (cap ? h : h - .03) / 2, Z0 + zc, 0), true);
  if (cap) mount(x, YB + h, zc, .12); else add(Wp, chamfer(.118, .03).translate(X0 + x, YB + h - .015, Z0 + zc), true); };
const RAIL = [[-.5, 14.08], [-.5, 15.7], [-.5, 17.3], [-.5, 18.92], [-2.25, 18.92], [-4, 18.92]]; // the deck's water side and the near end of its far side
for (const [i, [x, zc]] of RAIL.entries()) { post(x, zc, 1, i === 0 || i === 5); solid(X0 + x - .06, YB, Z0 + zc - .06, X0 + x + .06, YB + 1, Z0 + zc + .06); }
const tone = (g, f) => { const n = g.attributes.position.count, c = new Float32Array(3 * n); for (let i = 0; i < n; i++) { const v = f(i); c.set([v, v * .97, v * .93], 3 * i); } g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g; };
for (let i = 0; i < RAIL.length - 1; i++) { const [ax, az] = RAIL[i], [bx, bz] = RAIL[i + 1], L = hyp(bx - ax, bz - az), dx = (bx - ax) / L, dz = (bz - az) / L; // a hemp rope, three strands laid, sagging 10 cm between posts
  const h0 = .15 + .5 * Math.abs(rnd()), h1 = h0 + .15 + .2 * Math.abs(rnd()), at = u => new THREE.Vector3(X0 + ax + (bx - ax) * u, YB + .86 - .4 * u * (1 - u), Z0 + az + (bz - az) * u); // a stretch darkened by hands
  for (let s = 0; s < 3; s++) { const pts = [], st = .9 + .12 * rnd(); for (let t = 0; t <= 48; t++) { const u = t / 48, a = s * 2.094 + u * L / .05 * 1.2, r = .006;
      pts.push(at(u).add(new THREE.Vector3(-dz * r * Math.cos(a), r * Math.sin(a), dx * r * Math.cos(a)))); }
    add(Rp, tone(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 96, .0057, 6, false), q => { const u = Math.floor(q / 7) / 96; return st * (1 - .38 * ss(h0 - .06, h0, u) * ss(h1 + .06, h1, u)) * (.86 + .1 * Math.sin(u * 40 + s) + .08 * hash(q, s, i)); })); }
  for (let f = 0; f < 18; f++) { const u = Math.abs(rnd()), d = new THREE.Vector3(rnd(), rnd() * .6, rnd()).normalize(), l = .012 + .02 * Math.abs(rnd()); // loose fibres standing out of the lay
    add(Rp, tone(new THREE.CylinderGeometry(.0003, .0008, l, 3).translate(0, l / 2 + .009, 0).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d)).translate(...at(u).toArray()), () => 1.15)); }
  solid(Math.min(ax, bx) + X0 - .05, YB, Math.min(az, bz) + Z0 - .05, Math.max(ax, bx) + X0 + .05, YB + .95, Math.max(az, bz) + Z0 + .05); }
for (const [x, zc] of RAIL) for (const dy of [-.012, .01]) add(Rp, tone(new THREE.TorusGeometry(.088, .0095, 6, 24).rotateX(PI / 2).rotateZ((rnd() - .5) * .12).translate(X0 + x, YB + .86 + dy, Z0 + zc), () => .8)); // two turns round each post
const LAMP = { power: 24, size: 1.3, aged: true, flame: true };
for (const [x, zc] of [[-3.25, 2.8], [-3.25, 10.8], [-4.6, 23.4], [3.6, 26.4]]) { const fl = sandAt(x, zc) - .2, h = YB + .75 - fl; // on the sand: by the boardwalk's right side, and on the shore behind the deck
  add(Wp, put(grain(new RoundedBoxGeometry(.14, h, .14, 2, .022), 1), X0 + x, fl + h / 2, Z0 + zc, 0), true); mount(x, fl + h, zc, .14);
  solid(X0 + x - .08, fl, Z0 + zc - .08, X0 + x + .08, fl + h, Z0 + zc + .08); lantern(z, X0 + x, fl + h + .012, Z0 + zc, 0, zc > 20 ? { power: 40, size: 1.5, aged: true, flame: true } : LAMP); } // the far shore's: the corner it lights has no other lamp and only the sunlit patch's bounce
for (const [x, zc] of [[-.32, 6.8], RAIL[0], RAIL[5], [-6.32, 18.92]]) { if (x < -6 || zc < 10) { post(x, zc, 1, true); solid(X0 + x - .06, YB, Z0 + zc - .06, X0 + x + .06, YB + 1, Z0 + zc + .06); } // on the boardwalk's water edge and the deck's corners
  lantern(z, X0 + x, YB + 1.012, Z0 + zc, 0, LAMP); }

// ---------- what grows in the light: roots and vines hung from the rim (some reaching toward the water), ferns along the rim, on the talus and on the far shore ----------
seed = 608476847; // the draw the timber before this round left off at: the rim's growth stays as it was
const Rt = M(z, 'palmTrunk', { color: 0xd6bc94 }), Lf = M(z, 'palmLeaf', { color: 0xa8b484 }), V = (a = 0, b = 0, c = 0) => new THREE.Vector3(a, b, c);
const leafG = (pos, uv, idx, nrm) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); if (nrm) g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3)); else g.computeVertexNormals(); return g; };
const blade = (L, B, D, N, ln, wd, dr, fold, li) => { const Wv = V().crossVectors(D, N).normalize(), b0 = L.pos.length / 3; // a leaflet of the palm's set from B along D, its face N, drooping dr, folded by fold; row li
  if (wd < .012) { const W = wd * Math.cos(fold); for (const [t, a] of [[0, 0], [.45, -1], [.45, 1], [1, 0]]) { const q = B.clone().addScaledVector(D, ln * t).addScaledVector(V(0, 1, 0), -dr * t * t).addScaledVector(Wv, a * W).addScaledVector(N, Math.abs(a) * wd * Math.sin(fold)); L.pos.push(q.x, q.y, q.z); L.uv.push(ln * t + rnd(), (li + .01 + .49 * (a + 1)) / 24); }
    L.idx.push(b0, b0 + 1, b0 + 3, b0, b0 + 3, b0 + 2); return; } // a small pinna: a two-triangle lozenge (eight triangles each made the ferns a fifth of the place)
  for (let k = 0; k <= 2; k++) { const t = k / 2, hw = wd * Math.min(1, .3 + 3 * t) * Math.pow(1 - t, .6), c = B.clone().addScaledVector(D, ln * t).addScaledVector(V(0, 1, 0), -dr * t * t);
    for (const a of [-1, 0, 1]) { const q = c.clone().addScaledVector(Wv, a * hw * Math.cos(fold)).addScaledVector(N, Math.abs(a) * hw * Math.sin(fold)); L.pos.push(q.x, q.y, q.z); L.uv.push(ln * t + rnd(), (li + .01 + .49 * (a + 1)) / 24); } }
  for (let k = 0; k < 2; k++) for (let a = 0; a < 2; a++) { const v = b0 + k * 3 + a; L.idx.push(v, v + 3, v + 1, v + 1, v + 3, v + 4); } };
const strandAngles = new Map();
const strand = (T, pts, r0, r1, seg = .12, ns = 5, tp = 1.6, rid = 0) => { // rid: lengthwise bark ridges, a fraction of the radius, slowly twisting // a round tube tapering from r0 to r1 along pts (world), ns sides, UVs in metres; its frame carried along without twisting (Frenet's flipped: a tube pinched to a tape)
  const cv = new THREE.CatmullRomCurve3(pts, false, 'centripetal'), p = V(), p1 = V(), p2 = V();
  // Curve.getLengths uses this same subdivision and sum. Use two scratch vectors for the table.
  const divisions = cv.arcLengthDivisions, lengths = [0]; let len = 0;
  cv.getPoint(0, p1);
  for (let i = 1; i <= divisions; i++) { cv.getPoint(i / divisions, p); len += p.distanceTo(p1); lengths.push(len); p1.copy(p); }
  cv.cacheArcLengths = lengths;
  const m = Math.max(4, Math.round(len / seg)), b0 = T.pos.length / 3, o = b0 * .618 % 1, nm = V(), bn = V(), tg = V(), nn = V(), bend = V(), sn = V();
  let angles = strandAngles.get(ns);
  if (!angles) { angles = Array.from({ length: ns + 1 }, (_, k) => { const a = k / ns * 2 * PI; return [a, Math.cos(a), Math.sin(a)]; }); strandAngles.set(ns, angles); }
  for (let i = 0; i <= m; i++) { const t = i / m, u = cv.getUtoTmapping(t), r = r0 + (r1 - r0) * t ** tp;
    cv.getPoint(u, p); cv.getPoint(Math.max(0, u - .0001), p1); cv.getPoint(Math.min(1, u + .0001), p2); tg.copy(p2).sub(p1).normalize();
    if (i === 0) nm.crossVectors(Math.abs(tg.y) < .9 ? V(0, 1, 0) : V(1, 0, 0), tg); else nm.addScaledVector(tg, -nm.dot(tg)); nm.normalize(); bn.crossVectors(tg, nm);
    const age = T.col ? t ** 2.2 : 0;
    for (let k = 0; k <= ns; k++) { const [a, ca, sa] = angles[k], ra = a * 5 + t * len * 1.3 + o * 9, wave = rid ? Math.cos(ra) : 0, rr = r * (1 + rid * wave);
      nn.copy(nm).multiplyScalar(ca).addScaledVector(bn, sa); sn.copy(nn);
      if (rid) sn.addScaledVector(bend.copy(nm).multiplyScalar(-sa).addScaledVector(bn, ca), 3 * rid * Math.sin(ra)).normalize();
      T.pos.push(p.x + nn.x * rr, p.y + nn.y * rr, p.z + nn.z * rr); T.nrm.push(sn.x, sn.y, sn.z); T.uv.push(t * len + o, k / ns * (rid ? .45 : .15) + o);
      if (T.col) { const l = rid ? (.8 + .17 * age) * (1 + .14 * wave) : .42 + .5 * age; T.col.push(l * 1.04, l, l * .92); } } } // a root's bark grey-brown, its ridges paler, its young tip pale // the bark's set turned: its rings run along the strand as fissures; a root's bark dark, its young tip pale
  for (let i = 0; i < m; i++) for (let k = 0; k < ns; k++) { const a = b0 + i * (ns + 1) + k; T.idx.push(a, a + 1, a + ns + 1, a + 1, a + ns + 2, a + ns + 1); }
  return cv; };
const T = { pos: [], nrm: [], uv: [], idx: [] }, T2 = { pos: [], nrm: [], uv: [], idx: [], col: [] }, Lv = { pos: [], uv: [], idx: [] };
const tuft = (e, k, id) => { for (let f = 0; f < 24; f++) { const a = f * 2.4 + hash(id, f, 94), l = k * (.06 + .16 * Math.abs(hash(id, f, 95))), o = l * (.04 + .06 * Math.abs(hash(id, f, 98))); // hair-thin rootlets, a little out and then hanging
  strand(T2, [e, V(e.x + Math.cos(a) * o, e.y - l * .3, e.z + Math.sin(a) * o), V(e.x + Math.cos(a) * o * 1.3, e.y - l * .65, e.z + Math.sin(a) * o * 1.3), V(e.x + Math.cos(a + .3) * o * 1.2, e.y - l, e.z + Math.sin(a + .3) * o * 1.2)], .0026, .0007, .04, 3); } };
const wallR = (th, y, r0 = HR - 3) => { for (let r = r0; r < HR + 2.6; r += .05) if (Fg(HX + r * Math.cos(th), y, HZ + r * Math.sin(th)) > 0) return r; return null; }; // the shaft's face at height y, out from the middle
const groundY = (x, zc, y0 = TOP + 4) => { for (let y = y0; y > -3; y -= .04) if (Fg(x, y, zc) > 0) return y; return null; };
const Lc = { pos: [], nrm: [], col: [], uv: [], idx: [] }; // sprays of leaves on cut-out cards (caveLeaf), drawn with the crown option: each lit partly as its own plane, mostly as part of its crown's rounded mass
let sunGap = 0; // while set: a leaf whose shadow would fall on the sunlit patch (the talus and its shallows) is mostly left out: the crowns dapple it, never put it out
// a card's corners: its spray (and its mip levels' spread) never reaches past .7 of the card's half-width, so the card stops at .78 of it, the same plane
// and the same texture on what is left (a fifth fewer pixels shaded only to be cut away)
const SPR = [[0, -.78], [0, 0], [0, .78], [1, -.78], [1, 0], [1, .78]];
const leaf = (c, ax0, up, L, mid, tone, S = 0) => { if (sunGap) { const t = (c.y - WY) / 1.428, u = (c.x - X0 + .928 * t - 9) / 4.8, w = (c.z - Z0 + .371 * t - 16.5) / 7.5; if (u * u + w * w < 1 && rnd() > sunGap) return; }
  const ax = V(ax0.x, ax0.y * .35 - .08, ax0.z).normalize(), sd = V().crossVectors(ax, up).normalize(), fu = V().crossVectors(sd, ax).normalize(), W = L * (.34 + .1 * rnd()), on = c.clone().sub(mid).normalize(); // (W: a draw kept so the rest of the place stays as it was)
  if (fu.dot(on) < 0) fu.negate(); const n = fu.clone().multiplyScalar(.35).addScaledVector(on, .65).normalize(), g = .8 + .4 * rnd(); if (!S || !W) return; // S: a card S long (a spray), else only the draws
  const cell = tone > .86 ? 5 : tone < .05 ? 6 : Math.min(4, Math.floor(tone * 5.2)), cu = cell % 4 / 4, cv = Math.floor(cell / 4) / 4, h = S / 2, b0 = Lc.pos.length / 3, tn = tone > .7 ? [1.08, 1.06, .9] : tone > .3 ? [1, 1, 1] : [.84, .9, .92];
  for (const [a, s] of SPR) { const p = c.clone().addScaledVector(ax, S * a).addScaledVector(sd, s * h * .7).addScaledVector(fu, -Math.abs(s) * h * .16 - a * S * .06); // its sides and tip drooping
    Lc.pos.push(p.x, p.y, p.z); Lc.nrm.push(n.x, n.y, n.z); Lc.col.push(tn[0] * g, tn[1] * g, tn[2] * g); Lc.uv.push(cu + .25 * (.005 + .99 * a), cv + .25 * (.5 + .35 * s)); }
  Lc.idx.push(b0, b0 + 3, b0 + 1, b0 + 1, b0 + 3, b0 + 4, b0 + 1, b0 + 4, b0 + 2, b0 + 2, b0 + 4, b0 + 5);
  { const b1 = Lc.pos.length / 3, lt = S < .35 ? 1.35 : 1.08; // a second card crossed on the first, so seen edge-on it never thins to a dark dash or a paper-thin plane; a vine's small spray its green lifted
    for (const [a, s] of SPR) { const p = c.clone().addScaledVector(ax, S * a).addScaledVector(fu, s * h * .7).addScaledVector(sd, Math.abs(s) * h * .16 - a * S * .04);
      Lc.pos.push(p.x, p.y, p.z); Lc.nrm.push(n.x, n.y, n.z); Lc.col.push(tn[0] * g * lt, tn[1] * g * lt, tn[2] * g * lt); Lc.uv.push(cu + .25 * (.005 + .99 * a), cv + .25 * (.5 + .35 * s)); }
    Lc.idx.push(b1, b1 + 3, b1 + 1, b1 + 1, b1 + 3, b1 + 4, b1 + 1, b1 + 4, b1 + 2, b1 + 2, b1 + 4, b1 + 5);
    for (let q = b0; q < b1; q++) for (let t = 0; t < 3; t++) Lc.col[3 * q + t] *= lt; } };
const foliage = (tips, mid, n, Lm, spread) => { const per = Math.ceil(n / tips.length), sp0 = V(), spd = V(), spp = V(); // sprays of six leaves in pairs along a hidden twiglet round each twig's end
  for (const [e] of tips) for (let j = 0; j < per; j++) { if (j % 6 === 0) { sp0.copy(e).add(V(rnd() - .5, rnd() - .4, rnd() - .5).multiplyScalar(2 * spread)); spd.copy(sp0).sub(mid).normalize().multiplyScalar(.8).add(V(rnd() - .5, rnd() * .6 - .2, rnd() - .5)).normalize(); spp.crossVectors(spd, V(rnd() - .5, 1, rnd() - .5)).normalize(); }
    const c = sp0.clone().addScaledVector(spd, (j % 6 >> 1) * Lm * .45), ax = spd.clone().multiplyScalar(.7).addScaledVector(spp, j & 1 ? .7 : -.7).add(V(0, -.25 * rnd(), 0)).normalize();
    leaf(c, ax, V(rnd() - .5, 1.5, rnd() - .5).addScaledVector(c.clone().sub(mid).normalize(), .6).normalize(), Lm * (.75 + .5 * rnd()), mid, rnd(), j % 6 ? 0 : Lm * 2.4); } }; // one card a spray of six
const RS = []; // the roots' solids, kept until every other solid is placed
for (let i = 0; i < 72; i++) { const th = i * 2.39996 + .3 * rnd(), r1 = wallR(th, TOP - .5); if (r1 === null || Math.sin(th) < -.3 && rnd() < .75) continue; // most on the far and side faces, in the sun // each root comes over the rim from the ground outside, down the shaft's face, then hangs free
  const c = Math.cos(th), s = Math.sin(th), pts = [], o = (r, y) => V(X0 + HX + r * c, y, Z0 + HZ + r * s), gy = groundY(HX + (r1 + .5) * c, HZ + (r1 + .5) * s);
  const ov = rnd() > -.4; if (gy !== null && ov) { const q0 = o(r1 + .35 + 1.3 * Math.abs(rnd()), gy - .12).addScaledVector(V(-s, 0, c), .9 * rnd()), d1 = .04 + .2 * Math.abs(rnd()), y1 = gy - .05 - .1 * Math.abs(rnd()); pts.push(q0, o(r1 + d1 + .25, y1 + .02), o(r1 + d1 * .5, y1 - .12)); } // over the rim in one smooth roll (from under the ground outside, out over the lip and down), or out of a crack lower down
  let y = TOP - .5 - (ov ? .4 * Math.abs(rnd()) : 1.2 + 3 * Math.abs(rnd())), r = r1, rp = r1; for (; y > 5; y -= .35) { const w = wallR(th, y, r - 1.2); if (w === null) break; r = w; rp = Math.min(rp, r - .09 - .04 * rnd()); pts.push(o(rp, y)); } // hung taut: pressed in by a bulge, never back into a recess (hugging each step bent it in right angles)
  if (!pts.length) continue;
  const p = pts[pts.length - 1].clone(), reach = i % 6 === 1 && (sandAt(p.x - X0, p.z - Z0) < WY + .05 || Fg(p.x - X0, Math.max(sandAt(p.x - X0, p.z - Z0), WY) + 1, p.z - Z0) > -1.2), // a root reaching down does so into the water or close by the rock, never standing out on the open sand like a post
    L = reach ? 14 : .8 + 7.5 * rnd() ** 2.2, dx = (rnd() - .5) * .1, dz = (rnd() - .5) * .1; // free: straight down, swaying a little
  for (let d = .4; d <= L; d += .4) { const q = V(p.x + dx * d + .05 * Math.sin(d * 1.7 + i), p.y - d, p.z + dz * d + .05 * Math.cos(d * 1.3 + i)); if (q.y < Math.max(sandAt(q.x - X0, q.z - Z0), WY) + (reach && !onTimber(q.x - X0, q.z - Z0) ? .03 : 2.7)) break; pts.push(q); } // a few reach the water or the sand; the rest end well over head height
  if (pts.length < 3) continue;
  for (let it = 0; it < 3; it++) pts.splice(0, pts.length, ...pts.map((q, k) => k && k < pts.length - 1 ? q.clone().multiplyScalar(.5).addScaledVector(pts[k - 1], .25).addScaledVector(pts[k + 1], .25) : q)); // smooth curves, no kinks
  for (let k = Math.ceil(pts.length * .3); k < pts.length - 1; k++) { const big = hash(i, k, 302) > .4 ? 1 : .35; pts[k] = pts[k].clone().add(V(.045 * big * hash(i, k, 301), 0, .045 * big * hash(i, k, 303))); } // a slight kink here and there, never even
  const eP = pts[pts.length - 1], rooted = eP.y < Math.max(sandAt(eP.x - X0, eP.z - Z0), WY) + .3;
  if (rooted) pts.push(V(eP.x + .03 * hash(i, 1, 304), Math.max(sandAt(eP.x - X0, eP.z - Z0), WY) - .3, eP.z + .03 * hash(i, 2, 304))); // into the water or the sand, not stood on it
  const r0 = .05 + .085 * rnd() ** 2, cv = strand(T2, pts, r0, rooted ? r0 * .3 : .003, .1, 12, 1.5, .1), tg = V(-s, 0, c), inw = V(-c, 0, -s); // a woody bundle: two or three strands braided round the main one, thinning as they go down
  { const r1 = rooted ? r0 * .3 : .003, len = cv.getLength(), m = Math.ceil(len / .25); let q0 = null, w0 = 0; // its solid where a body reaches it: a chain of short upright cylinders down its line (its braid within 1 cm), only where over 4 cm thick
    for (let k = m; k >= 0; k--) { const t = k / m, q = cv.getPointAt(t), w = r0 + (r1 - r0) * t ** 1.5, fl = Math.max(sandAt(q.x - X0, q.z - Z0), WY);
      if (q0 && w > .02 && w0 > .02 && Math.min(q.y, q0.y) < fl + 2.5) RS.push([(q.x + q0.x) / 2, (q.z + q0.z) / 2, Math.max(w, w0) + .01 + Math.hypot(q.x - q0.x, q.z - q0.z) / 2, Math.min(q.y, q0.y) - (k === m - 1 ? .5 : 0), Math.max(q.y, q0.y), i, fl]);
      if (q.y > fl + 2.5) break; q0 = q; w0 = w; } }
  for (let b = 0, nb = 2 + (rnd() < .5); b < nb; b++) { const rr = r0 * (.9 + .5 * rnd()), ph = b * 2.4 + rnd() * 6, bt = r0 * (.6 + .25 * rnd());
    strand(T2, pts.slice(0, Math.max(3, Math.round(pts.length * (.6 + .2 * hash(i, b, 305))))).map((q, k) => { const f = 1 - .6 * k / pts.length, a = ph + k * .8; return q.clone().addScaledVector(tg, .8 * Math.cos(a) * rr * f).addScaledVector(inw, .8 * Math.sin(a) * rr * f); }), bt, .002, .12, 9, 1.3, .08); } // each wound strand thinning out and merging before the tip // wound round the main one: a round bundle, not strands side by side (a flat strap)
  if (pts.length > 6) for (let fk = 0; fk < 1 + (rnd() < .4); fk++) { const m = Math.max(1, Math.floor(pts.length * (.3 + .4 * Math.abs(rnd())))), sd = (rnd() < .5 ? -1 : 1) * (.25 + .35 * rnd()), q0 = pts[m], fp = [q0]; // forks: rootlets leaving the bundle
    for (let d = .35; d < 2 + 4 * rnd(); d += .35) { const q = V(q0.x + tg.x * sd * Math.min(d, 1.2) - c * .06 * d, q0.y - d, q0.z + tg.z * sd * Math.min(d, 1.2) - s * .06 * d); if (q.y < Math.max(sandAt(q.x - X0, q.z - Z0), WY) + .9) break; if (q.y > Math.max(sandAt(q.x - X0, q.z - Z0), WY) + 2.7) fp.push(q); }
    if (fp.length > 2) { strand(T2, fp, .03, .002, .12, 8, 1.3, .08); tuft(fp[fp.length - 1], .6, i * 7 + fk); tuft(q0, .35, i * 7 + fk + 300); } }
  for (let fk = 0; fk < 3 && pts.length > 5; fk++) { if (hash(i, fk, 306) < -.2) continue; const m = Math.floor(pts.length * (.25 + .5 * (.5 + .5 * hash(i, fk, 307)))), q0 = pts[m], sd = hash(i, fk, 308), fp = [q0]; // side roots at uneven heights, thin, kinked, ending in a brush
    for (let d = .3; d < 1.2 + 2 * (.5 + .5 * hash(i, fk, 309)); d += .3) { const q = V(q0.x + tg.x * sd * Math.min(d, .8) - c * .05 * d + .04 * hash(i, fk * 9 + Math.round(d * 10), 310), q0.y - d, q0.z + tg.z * sd * Math.min(d, .8) - s * .05 * d + .04 * hash(i, fk * 9 + Math.round(d * 10), 311)); if (q.y < Math.max(sandAt(q.x - X0, q.z - Z0), WY) + 2.7) break; fp.push(q); }
    if (fp.length > 2) { strand(T2, fp, .016 + .01 * (.5 + .5 * hash(i, fk, 312)), .0015, .12, 6, 1.2); tuft(fp[fp.length - 1], .45, i * 11 + fk + 500); } }
  if (!rooted) tuft(eP, 1, i); // a soft tuft of fine rootlets at the tip
  if (i % 3 === 0) { const back = V(c, 0, s); for (let t = .04; t < .5; t += .025 + .03 * rnd()) { const P0 = cv.getPointAt(t), mid = P0.clone().addScaledVector(back, .6); // a few carry small leaves where the light reaches them
    leaf(P0.clone().addScaledVector(inw, .1 + .08 * Math.abs(rnd())), V(rnd() - .5, -.6 - .4 * rnd(), rnd() - .5).addScaledVector(inw, .6).normalize(), V(0, 1, 0).addScaledVector(inw, .8).normalize(), .05 + .04 * rnd(), mid, rnd() * .8, (vn3(t * 40, i, 3) > .1) * .2); } } }
const Fn = { pos: [], uv: [], col: [], idx: [] }; // fern fronds, cut-out cards (their colour: each frond its own green, darker toward the crown)
const DL = { pos: [], uv: [], col: [], idx: [] }; // fallen leaves, modelled: each a pointed oval 4-11 cm on the sand, its sides curled up, its midrib arched, its tip lifted
const dryLeaf = (x, zc, S, a, curl, tone, id) => { const ax = [Math.cos(a), Math.sin(a)], sd = [-ax[1], ax[0]], b0 = DL.pos.length / 3, h = q => .5 + .5 * hash(id, q, 77), arch = .12 * h(1), tip = .15 * h(2) * S, ro = curl > .2 ? 1.6 : 1; // a few rolled half shut
  const c = [.62 - .26 * tone, .47 - .24 * tone, .3 - .17 * tone].map(v => v * (.9 + .2 * h(3))), gr = h(4) < .25 ? .35 : 0, gm = (c[0] + c[1] + c[2]) / 3; // tan to dark brown, a few old and grey
  for (let i = 0; i <= 4; i++) { const t = i / 4, hw = S * .23 * Math.pow(Math.sin(PI * Math.min(t * .95 + .03, 1)), .75), mx = x + ax[0] * S * (t - .5), mz = zc + ax[1] * S * (t - .5), my = sandAt(mx, mz) + .003 + arch * S * Math.sin(PI * t) + tip * t ** 3;
    for (const w of [-1, 0, 1]) { const th = Math.max(curl * ro * 2.2, 1e-4), lat = w * hw * Math.sin(th) / th, lift = Math.abs(w) * hw * (1 - Math.cos(th)) / th; // the side rolled up on an arc of th
      DL.pos.push(mx + sd[0] * lat, my + lift, mz + sd[1] * lat); DL.uv.push(t * S * 6, w * hw * 6); const k = w ? 1 : .86 + .1 * tone; DL.col.push(...c.map(v => (v * (1 - gr) + gm * gr) * k)); } }
  for (let i = 0; i < 4; i++) { const v = b0 + 3 * i; DL.idx.push(v, v + 3, v + 1, v + 1, v + 3, v + 4, v + 1, v + 4, v + 2, v + 2, v + 4, v + 5); } };
const fern = (x, y, zc, n = 13, Lm = .7) => { const onS = Math.abs(sandAt(x, zc) - y) < .3; // arching fronds from one crown (local x, y, z), the outer ones longer and lower, the young ones upright
  for (let k = 0; k < n; k++) { let az = k * 2.39996 + rnd() * .4, a = k / n, hz = V(Math.sin(az), 0, Math.cos(az)), ln = Lm * (.65 + .35 * rnd()) * (1.15 - .4 * a), el = 1.25 - .8 * a + (rnd() - .5) * .25, bend = 1 + 1.1 * a, fi = rnd() < .3 + .4 * a ? 1 : 0, tw = (rnd() - .5) * .5;
    // a frond that would lie along the sand arches less: flat on the ground its fine pinnae, seen grazing, kept only part of each pixel and read as a
    // faded second outline of the fern
    if (onS) for (let it = 0; it < 8; it++) { let q = V(X0 + x, y, Z0 + zc), low = false; for (let i = 0; i < 9 && !low; i++) { const t = el - bend * Math.pow(i / 9, 1.3);
      q = q.addScaledVector(hz, Math.cos(t) * ln / 9).addScaledVector(V(0, 1, 0), Math.sin(t) * ln / 9); low = q.y < sandAt(q.x - X0, q.z - Z0) + .045; } if (!low) break; bend *= .85; if (it > 3) el = Math.min(el + .08, 1.4); }
    const hv = .5 + .5 * hash(k, x * 41 | 0, zc * 43 | 0), old = a < .45 && hv > .3, dead = old && hv > .78; // the outer fronds old: yellowing, a few dead brown, drooping and curled under at the tip, their leaflets on
    if (old) { bend *= dead ? 1.3 : 1.15; el -= .1; }
    const sd = V().crossVectors(hz, V(0, 1, 0)).normalize(), hw = ln * .125, b0 = Fn.pos.length / 3; let p = V(X0 + x, y, Z0 + zc).addScaledVector(hz, .02);
    let tn = [.66 + .3 * (.5 + .5 * hash(k, x * 97 | 0, 1)), .62 + .14 * hv, .36 + .2 * (.5 + .5 * hash(k, 3, (x + zc) * 61 | 0))]; // dark olive greens (in shade the frond goes dark, no lime glow)
    if (old) { const yb = dead ? [1.8, .9, 1] : [1.9, 1.2, .9], f = dead ? .85 : .2 + .5 * ss(.3, .75, hv); tn = tn.map((v, q) => v + (yb[q] - v) * f); } else if (a > .7) tn = [tn[0] * 1.06, tn[1] * 1.16, tn[2]]; // yellow to brown, the young heart a fresher green
    for (let i = 0; i < 10; i++) { const t = el - bend * Math.pow(i / 9, old ? 1.9 : 1.3), d = V().addScaledVector(hz, Math.cos(t)).addScaledVector(V(0, 1, 0), Math.sin(t)), nu = V().crossVectors(sd, d).normalize(), r = Math.cos(tw * i / 9);
      for (const s of [-1, 0, 1]) { const q = p.clone().addScaledVector(sd, s * hw * .96 * r).addScaledVector(nu, Math.abs(s) * hw * (.28 - .5 * (i / 9) ** 2) + s * hw * Math.sin(tw * i / 9)); if (onS) q.y = Math.max(q.y, sandAt(q.x - X0, q.z - Z0) + .02 + .01 * Math.abs(s)); /* a tip that reached the ground rests on it (sunk into the sand it drew a pale smear) */ Fn.pos.push(q.x, q.y, q.z); Fn.uv.push(i / 9, .5 + .25 * fi + .125 * (1 + .98 * s)); const dk = .8 * (.15 + .85 * ss(.05, .55, i / 9)), br = 1 - ss(0, .3, i / 9); Fn.col.push(tn[0] * dk * (1 + .9 * br), tn[1] * dk * (1 - .2 * br), tn[2] * dk * (1 - .5 * br)); } // the pinnae lifted, then dropping at the tip; dark in the crown's shade, the glow held down
      if (i < 9) { const v = b0 + 3 * i; Fn.idx.push(v, v + 3, v + 1, v + 1, v + 3, v + 4, v + 1, v + 4, v + 2, v + 2, v + 4, v + 5); }
      p = p.clone().addScaledVector(d, ln / 9); } }
  for (let j = 0; j < 7; j++) { const a = j * .7 + 3 * hash(j, x * 53 | 0, zc * 53 | 0), rr = Lm * (.08 + .3 * (.5 + .5 * hash(j, 5, x * 31 | 0))), h1 = .5 + .5 * hash(j, 6, zc * 31 | 0); // dead pinnae and old leaves at its foot
    const lx = x + rr * Math.cos(a * 1.7), lz = zc + rr * Math.sin(a * 1.7), s0 = sandAt(lx, lz); if (Math.abs(s0 - y) < .4) dryLeaf(lx, lz, .05 + .05 * h1, a * 2.3, .25 * h1, .3 + .6 * h1, j * 13 + (x * 71 | 0)); } };
for (let i = 0; i < 26; i++) { const th = i * 2.39996 + 1, r0 = wallR(th, TOP - .3); if (r0 === null) continue; const r = r0 + .35 + 1.1 * rnd(), x = HX + r * Math.cos(th), zc = HZ + r * Math.sin(th), y = groundY(x, zc); // along the rim, hanging over its edge against the sky
  if (y !== null && y > TOP - 1) fern(x, y - .02, zc, 12, .6 + .4 * rnd()); }
seed = 2040546255; // the draw the rim's ferns before this round left off at: the trees and the rest of the rim stay as they were
// the rim's growth seen from below against the sky, thick as a cenote's lip is: four trees leaning in over the opening (a trunk, limbs, branches, twigs,
// full crowns of oval leaves in sprays; the near one in the sun's path dapples the fallen blocks), and all round the lip a fringe of shrubs, long grass
// and broad-leaved plants hanging over the edge, leafy vines trailing down the scar
const rimAt = (th, out = .5) => { const r0 = wallR(th, TOP - .3); if (r0 === null) return null; const x = HX + (r0 + out) * Math.cos(th), zc = HZ + (r0 + out) * Math.sin(th), y = groundY(x, zc); return y !== null && y > TOP - 1 ? [x, y, zc, r0] : null; };
sunGap = .3; for (const [th, Ln, lean, nl] of [[-3.05, 5, 1.1, 9000], [1.35, 5.6, .75, 16000], [.45, 4.8, .8, 13000], [2.4, 5, .85, 13000]]) { const at = rimAt(th, 1); if (!at) continue; // the trunk leans out over the hole, curving back up toward the light
  const [x, y, zc] = at, ix = -Math.cos(th), iz = -Math.sin(th), pts = []; let p = V(X0 + x, y - .15, Z0 + zc);
  for (let k = 0; k <= 10; k++) { pts.push(p.clone()); const a = lean * (1 - .6 * k / 10), w = .12 * Math.sin(k * .9 + th); p = p.clone().add(V(ix * Math.sin(a) + w * iz, Math.cos(a), iz * Math.sin(a) - w * ix).multiplyScalar(Ln / 10)); }
  const cv = strand(T, pts, .22, .06, .2), tips = [[cv.getPointAt(1)]];
  for (let b = 0; b < 10; b++) { const t = .3 + .7 * b / 9, B0 = cv.getPointAt(t), az = b * 2.4 + rnd(), bl = (1.8 + .8 * rnd()) * (1.25 - .45 * t), D = V(Math.cos(az) + ix * .7, .15 + .35 * rnd(), Math.sin(az) + iz * .7).normalize(), E = B0.clone().addScaledVector(D, bl);
    strand(T, [B0, B0.clone().addScaledVector(D, bl * .5).add(V(0, .08, 0)), E], .06 * (1.2 - .5 * t), .022, .2); // a limb
    for (let k = 0; k < 3; k++) { const D2 = D.clone().add(V(rnd() - .5, rnd() * .5 - .1, rnd() - .5)).normalize(), E2 = E.clone().addScaledVector(D2, .8 + .5 * rnd()); strand(T, [E, E.clone().lerp(E2, .5).add(V(0, .04, 0)), E2], .024, .01, .25); // branches
      for (let j = 0; j < 3; j++) { const D3 = D2.clone().add(V(rnd() - .5, rnd() * .4 - .25, rnd() - .5)).normalize(), E3 = E2.clone().addScaledVector(D3, .4 + .3 * rnd()); strand(T, [E2, E3], .01, .005, .3); tips.push([E3]); } } } // twigs
  const mid = V(); for (const [e] of tips) mid.addScaledVector(e, 1 / tips.length); mid.y -= .2; foliage(tips, mid, nl * .8, .28, .42); }
for (let i = 0; i < 150; i++) { const th = i * 2.39996 + .4, at = rimAt(th, -.1 + .3 * rnd()); if (!at) continue; const [x, y, zc] = at, ix = -Math.cos(th), iz = -Math.sin(th), B = V(X0 + x, y, Z0 + zc), kind = [0, 1, 0, 2][i % 4];
  if (kind === 0) { const tips = []; for (let k = 0; k < 9; k++) { const D = V(ix + (rnd() - .5) * 1.6, .25 + .5 * rnd(), iz + (rnd() - .5) * 1.6).normalize(), l = .8 + .8 * rnd(), E = B.clone().addScaledVector(D, l).add(V(0, -.35 * l, 0)); // a shrub: stems out and down over the lip, a leafy mound
      strand(T, [B, B.clone().addScaledVector(D, l * .5).add(V(0, .05, 0)), E], .016, .006, .15); tips.push([E], [B.clone().addScaledVector(D, l * .55)]); }
    foliage(tips, B.clone().add(V(ix * .4, 0, iz * .4)), 600, .15, .3); }
  else if (kind === 1) for (let k = 0; k < 34; k++) { const az = Math.atan2(iz, ix) + (rnd() - .5) * 2.4, D = V(Math.cos(az), .8 + .6 * rnd(), Math.sin(az)).normalize(); // long grass: blades up, then over and down past the lip
    blade(Lv, B.clone().add(V((rnd() - .5) * .3, 0, (rnd() - .5) * .3)), D, V(-D.x * D.y, 1 - D.y * D.y, -D.z * D.y).normalize(), .9 + 1.2 * rnd(), .02 + .012 * rnd(), 1.2 + 1 * rnd(), .25, 8 + Math.floor(Math.abs(rnd()) * 4)); }
  else { const mid = B.clone().add(V(0, .2, 0)); for (let k = 0; k < 9; k++) { const az = Math.atan2(iz, ix) + (rnd() - .5) * 2.6, l = .35 + .45 * rnd(), D = V(Math.cos(az), .7 + .5 * rnd(), Math.sin(az)).normalize(), E = B.clone().addScaledVector(D, l).add(V(0, -.1, 0)); // a broad-leaved plant: stalks arching out, each a big drooping leaf
      strand(T, [B, B.clone().addScaledVector(D, l * .6).add(V(0, .08, 0)), E], .009, .006, .15); leaf(E, V(D.x, -.6 - .5 * rnd(), D.z).normalize(), V(-D.x * .3, 1, -D.z * .3).normalize(), .32 + .3 * rnd(), mid, .3 + .7 * rnd(), .5 + .3 * hash(i, k, 7)); } }
  if (kind !== 1 && rnd() < .7) { const c = -ix, s = -iz, pv = [], len = 2.5 + 4.5 * rnd(); let r = wallR(th, TOP - .4); for (let yy = TOP - .4; yy > TOP - .4 - len && r !== null; yy -= .3) { const tw = th + .05 * Math.sin(yy * 1.1 + i) + .015 * Math.sin(yy * 3.7 + 2 * i), ro = r - .06 - .05 * (1 + Math.sin(yy * 2.3 + i)); pv.push(V(X0 + HX + ro * Math.cos(tw), yy, Z0 + HZ + ro * Math.sin(tw))); r = wallR(tw, yy - .3, r - 1) ?? r; } // a vine down the face
    if (pv.length > 2) { const vc = strand(T2, pv, .013, .006, .15), back = V(c, 0, s); for (let t = 0; t < 1; t += Math.abs(rnd()) < .6 ? .004 + .006 * Math.abs(rnd()) : .04 + .07 * Math.abs(rnd())) { const P0 = vc.getPointAt(t).addScaledVector(V(rnd(), 0, rnd()), .08).addScaledVector(back, -.06 - .1 * Math.abs(rnd())); const onRock = Fg(P0.x - X0 + c * .45, P0.y, P0.z - Z0 + s * .45) > 0; // no leaves where the vine hangs free of the face: seen from below against the sky they were black dashes (drawn at 0 size, the draw's sequence kept)
      leaf(P0, V(rnd() - .5, -.5, rnd() - .5).addScaledVector(back, -.5).normalize(), V(0, .5, 0).addScaledVector(back, -1).normalize(), (.09 + .07 * rnd()) * onRock, P0.clone().addScaledVector(back, .5), rnd(), hash(i, t * 1e3 | 0, 9) > .2 ? .3 : 0); } } } }
sunGap = 0; seed = 1740461391; // the draw the rim's growth and the shore's old ferns left off at: the talus after them stays as it was (the ferns now grow from the floor's hollows, below)
// ---------- the talus: fallen roof slabs, modelled (the 25 cm field cannot hold a fracture's arris). Each its own small field meshed on a 3-6 cm grid: a box of
// broken planes (its faces tilted, its edges and corners knocked off), its beds in steps along the slab (the roof's bedding, it fell flat), softer beds worn
// back, chips and pits; the grid's own bevel is the arris's chipped edge. Big ones on the rubble bank and half in the water, rubble between ----------
const TAL = [...TALUS.filter(b => b[0] > 6).map(b => [b[0], b[2], b[3] * .8, b[4] * .72, b[5] * .8, b[6]]), ...BOULD.map(([x, , zc, ax, ay, az], i) => [x, zc, ax * .85, ay * .7, az * .8, .7 + 1.3 * i, 1]), // the three big blocks on the floor (a lumpy field before: a crumpled bag up close)
  [8.3, 12.6, .32, .25, .4, .9], [10.9, 13, .38, .3, .3, 2.2], [6.3, 18.9, .35, .28, .42, 1.3], [9.6, 20.2, .45, .32, .35, .4], [12.1, 17.4, .4, .35, .5, 1.8], [7.9, 15.2, .28, .22, .3, .2]];
{ let n = 0; for (let i = 0; i < 2400 && n < 170; i++) { const x = -14.5 + 29 * Math.abs(rnd()), zc = -1 + 32.5 * Math.abs(rnd()), y = sand0(x, zc), wall = Fg(x, y + .3, zc), op = hyp(x - HX, zc - HZ); // chips and stones: at the rock's foot, and fallen under the opening
  if (y < WY + .03 || x > -6.9 && x < .4 && zc < 19.4 || segD(x, zc, ROUTE) < .5 || Fg(x, y + .12, zc) > -.03 || !(wall > -.9 || op < HR + .5 && Math.abs(rnd()) < .5 || Math.abs(rnd()) < .12)) continue; // and a few strewn over the open floor, off the ways
  const q = .022 + .06 * rnd() ** 2; TAL.push([x, zc, q * (1 + .4 * Math.abs(rnd())), q * (.45 + .3 * Math.abs(rnd())), q * (1 + .4 * Math.abs(rnd())), rnd() * PI, 2]); n++; } }
seed = -492938015; // the draw the shore's ferns before this round left off at: the rubble stays as it was
for (let i = 0; i < 46; i++) { const a = rnd() * 2 * PI, r = Math.sqrt(rnd()), s = .07 + .14 * rnd() ** 2; TAL.push([9.2 + 3.6 * r * Math.cos(a), 16.2 + 6.4 * r * Math.sin(a), s * (1 + .5 * rnd()), s * (.5 + .4 * rnd()), s * (1 + .5 * rnd()), rnd() * PI]); } // rubble
const slab = (hx, hy, hz, sd) => { // the slab's field, < 0 inside: [value, cavity]
  const pl = [], R = () => rnd() - .5, h = [hx, hy, hz];
  for (let t = 0; t < 3; t++) for (const s of [-1, 1]) { const n = [R() * .22, R() * .22, R() * .22]; n[t] = s; const l = hyp(...n); pl.push([n[0] / l, n[1] / l, n[2] / l, h[t] * (.9 + .1 * rnd())]); } // the faces, each a little off square
  for (const a of [-1, 1]) for (const b of [-1, 1]) for (const c of [-1, 1]) { const n = [a / hx, b / hy, c / hz], l = hyp(...n); pl.push([n[0] / l, n[1] / l, n[2] / l, (.72 + .14 * rnd()) * 3 / l]); } // corners knocked off
  for (let t = 0; t < 3; t++) for (const a of [-1, 1]) for (const b of [-1, 1]) if (rnd() < .7) { const n = [0, 0, 0], u = (t + 1) % 3, v = (t + 2) % 3; n[u] = a / h[u]; n[v] = b / h[v]; const l = hyp(...n); pl.push([n[0] / l, n[1] / l, n[2] / l, (.86 + .1 * rnd()) * 2 / l]); } // edges broken
  const lt = .12 + .14 * rnd(), lo = rnd() * 3, chip = Math.min(hx, hy, hz), Q = Float64Array.from(pl.flat()), nq = Q.length; // the planes flat (half the place's load went into this loop)
  const wa = Math.min(.035, chip * .15), pa = Math.min(.022, chip * .1), ca = Math.min(.05, chip * .2), maxWear = wa + pa + ca + 1e-8;
  return (x, y, zc, signOnly = false) => { let f = -1e9;
    for (let i = 0; i < nq; i += 4) { const d = Q[i] * x + Q[i + 1] * y + Q[i + 2] * zc - Q[i + 3];
      if (signOnly && d >= 0) return [d, NaN]; // outside one plane means outside the slab
      f = Math.max(f, d); }
    if (signOnly && f < -maxWear) return [f, NaN]; // the wear is too shallow to change the sign deep within
    const bv = (y + lo + .03 * vn3(x * 3 + sd, 1, zc * 3)) / lt, bi = Math.floor(bv), bf = bv - bi, soft = hash(bi, sd, 31) > .1 ? 1 : 0;
    const wear = soft * wa * ss(.1, .5, bf) * (1 - ss(.8, 1, bf)), pit = ss(.5, .85, vn3(x / .07 + sd, y / .07, zc / .07)), ch = ss(.55, .9, vn3(x / .3 + sd, y / .3, zc / .3));
    return [f + wear + pa * pit + ca * ch, Math.min(1, wear / .02 + .7 * pit)]; }; };
const nets = (fn, hx, hy, hz, cs, sc = 1.15, open = false) => { // surface nets over the slab's box: one vertex a cell at its crossings' mean, quads round each crossed edge turned to face out
  const m = [hx, hy, hz].map(v => Math.ceil(v * sc / cs) + 1), n = m.map(v => 2 * v + 1), F = new Float32Array(n[0] * n[1] * n[2]), Cv = new Float32Array(F.length), I3 = (i, j, k) => i + n[0] * (j + n[1] * k);
  const fill = (w, i, j, k, signOnly) => { const [f, c] = fn((i - m[0]) * cs, (j - m[1]) * cs, (k - m[2]) * cs, signOnly); F[w] = f; Cv[w] = c; };
  for (let k = 0; k < n[2]; k++) for (let j = 0; j < n[1]; j++) for (let i = 0; i < n[0]; i++) fill(I3(i, j, k), i, j, k, true);
  // a face tilted on a thin slab reaches past the box: rock in its outer two layers would leave the skin open there (a hole into the hollow inside), so the box grows (the shadow proxy below is cut by its box on purpose: open)
  if (!open) for (let k = 0; k < n[2]; k++) for (let j = 0; j < n[1]; j++) for (let i = 0; i < n[0]; i++) if ((i < 2 || j < 2 || k < 2 || i > n[0] - 3 || j > n[1] - 3 || k > n[2] - 3) && F[I3(i, j, k)] < 0) return nets(fn, hx, hy, hz, cs, sc * 1.3);
  const vid = new Int32Array(F.length).fill(-1), pos = [], cav = [], idx = [], corners = Array.from({ length: 8 }, (_, e) => I3(e & 1, e >> 1 & 1, e >> 2));
  for (let k = 0; k < n[2] - 1; k++) for (let j = 0; j < n[1] - 1; j++) for (let i = 0; i < n[0] - 1; i++) {
    const w = I3(i, j, k); let ins = 0;
    for (let e = 0; e < 8; e++) if (F[w + corners[e]] < 0) ins++;
    if (!ins || ins === 8) continue;
    let px = 0, py = 0, pz = 0, c = 0, q = 0;
    for (const [a, b] of EDGES) {
      const ia = w + corners[a], ib = w + corners[b]; if (F[ia] < 0 === F[ib] < 0) continue;
      const ax = a & 1, ay = a >> 1 & 1, az = a >> 2, bx = b & 1, by = b >> 1 & 1, bz = b >> 2;
      if (Number.isNaN(Cv[ia])) fill(ia, i + ax, j + ay, k + az, false);
      if (Number.isNaN(Cv[ib])) fill(ib, i + bx, j + by, k + bz, false);
      const fa = F[ia], t = fa / (fa - F[ib]);
      px += (i + ax + (bx - ax) * t - m[0]) * cs;
      py += (j + ay + (by - ay) * t - m[1]) * cs;
      pz += (k + az + (bz - az) * t - m[2]) * cs;
      c += Cv[ia] + (Cv[ib] - Cv[ia]) * t; q++; }
    let x = px / q, y = py / q, zc = pz / q;
    const lx = (i - m[0]) * cs, ly = (j - m[1]) * cs, lz = (k - m[2]) * cs, e = cs * .1; // onto the broken planes, kept in the cell
    for (let it = 0; it < 2; it++) {
      const f = fn(x, y, zc)[0], gx = (fn(x + e, y, zc)[0] - fn(x - e, y, zc)[0]) / (2 * e), gy = (fn(x, y + e, zc)[0] - fn(x, y - e, zc)[0]) / (2 * e), gz = (fn(x, y, zc + e)[0] - fn(x, y, zc - e)[0]) / (2 * e);
      const gg = gx * gx + gy * gy + gz * gz; if (gg < 1e-8) break;
      x = Math.min(Math.max(x - f * gx / gg, lx), lx + cs); y = Math.min(Math.max(y - f * gy / gg, ly), ly + cs); zc = Math.min(Math.max(zc - f * gz / gg, lz), lz + cs);
    }
    vid[w] = pos.length / 3; pos.push(x, y, zc); cav.push(c / q); }
  const quad = (a, b, c, d, flip) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; if (flip) idx.push(a, c, b, a, d, c); else idx.push(a, b, c, a, c, d); };
  for (let k = 1; k < n[2] - 1; k++) for (let j = 1; j < n[1] - 1; j++) for (let i = 1; i < n[0] - 1; i++) { const s0 = F[I3(i, j, k)] < 0;
    if (s0 !== F[I3(i + 1, j, k)] < 0) quad(vid[I3(i, j - 1, k - 1)], vid[I3(i, j, k - 1)], vid[I3(i, j, k)], vid[I3(i, j - 1, k)], !s0);
    if (s0 !== F[I3(i, j + 1, k)] < 0) quad(vid[I3(i - 1, j, k - 1)], vid[I3(i, j, k - 1)], vid[I3(i, j, k)], vid[I3(i - 1, j, k)], s0);
    if (s0 !== F[I3(i, j, k + 1)] < 0) quad(vid[I3(i - 1, j - 1, k)], vid[I3(i, j - 1, k)], vid[I3(i, j, k)], vid[I3(i - 1, j, k)], !s0); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('cav', new THREE.Float32BufferAttribute(cav, 1)); g.setIndex(idx); return g; };
await (async () => { const gs = [], tops = [];
  for (const [bn, [bx, bz, hx, hy, hz, ry, fl]] of TAL.entries()) {
    await breathe();
    const g0 = fl ? sand0(bx, bz) - (fl > 1 ? hy * .9 : .25) : groundY(bx, bz, 4); if (g0 === null) continue; // a block on the floor: from the sand (an overhang above it is not its ground)
    const big = hy > .2, sz = Math.min(hx, hy, hz);
    const g = nets(slab(hx, hy, hz, bn + 1), hx, hy, hz, big ? Math.min(.08, Math.max(.055, sz / 6)) : Math.max(.018, sz / 2.5));
    const tx = (rnd() - .5) * .6, tz = (rnd() - .5) * .6, y = Math.max(g0, WY - 1.6) + hy * (.45 + .3 * rnd()); // tipped, sunk a quarter to a half
    g.rotateX(tx).rotateZ(tz).rotateY(ry).translate(bx, y, bz); g.computeVertexNormals(); g.computeBoundingBox(); gs.push(g);
    if (big) { const q = g.boundingBox; solid(X0 + q.min.x, q.min.y, Z0 + q.min.z, X0 + q.max.x, q.max.y, Z0 + q.max.z); if (hy > .4 && q.max.y > WY + .3) tops.push([bx, y + hy * .92, bz]); } }
  const g = mergeGeometries(gs), p = g.attributes.position, n = g.attributes.normal, cv = g.attributes.cav, c = [];
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), zc = p.getZ(i), ny = n.getY(i), t = tint(x, y, zc, ny, 0), wl = y - WY; // the walls' colour (their algae left off: on a block's top it lay as a flat green wash), then the slab's own: pits (grimy in clusters, faint between) and worn beds grimy,
    if (i % 4096 === 0) await breathe();
    const ao = occl([x, y, zc], [n.getX(i), ny, n.getZ(i)]), fresh = ss(-.2, .5, vn3(x * 2.2, y * 2.2, zc * 2.2)); // a fresh face pale,
    let k = ao * (1 - .4 * cv.getX(i) * (.2 + .8 * ss(.05, .5, vn3(x / 2.2 + 7, y / 2.2, zc / 2.2)))) * (1 + .12 * fresh) * (1 - .45 * ss(.25, -.05, wl)) * (1 - .25 * ss(.6, .05, wl)); // a dark wet foot where the water reaches
    c.push(t[0] * k, t[1] * k, t[2] * k); }
  g.deleteAttribute('cav'); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(p.count * 2, 2)); add(Rb, g.translate(X0, 0, Z0), true); z.skin.talus = g.index.count / 3;
  for (const [x, y, zc] of tops) fern(x, y - .03, zc, 10, .45 + .2 * rnd()); })(); // on the fallen blocks
// ---------- the floor's stone: bedrock breaking through the sand along the walls' feet as low ledges, aprons of fallen rubble below the walls and round the
// blocks (fist size to half a metre), gravel and pebbles in patches. Each a slab like the talus's (its own small field), the loose pieces drawn from four
// shapes of each size, turned, stretched and sunk a third to a half; coloured as the walls are where each lies, darker where it meets the sand. Their own
// material (the rock's digest stays the shell's and the talus's); anything bigger than a pebble stays clear of the ways, the bigger ones solid ----------
{ seed = 770011; const Rf = M(z, 'caveRock', { color: 0xece9e4, tri: 1, vertexColors: true, triSkip: true }), gs = [], gsS = [], at = [], R = () => Math.abs(rnd()), CO = { pos: [], col: [], idx: [] };
  const place = (g0, x, zc, y, big, small) => { const g = g0.index ? g0.toNonIndexed() : g0; g.computeVertexNormals(); const t = tint(x, big ? y : y + .7, zc, 1), ao = occl([x, y + .15, zc], [0, 1, 0]) ** (big ? 1 : .5), p = g.attributes.position, n = g.attributes.normal, cv = g.attributes.cav, c = [], tn = big ? .9 : (.72 + .3 * R()) * 1.45, gr = big ? .3 * R() ** 2 : .15 * R() ** 2, gm = (t[0] + t[1] + t[2]) / 3; // each stone its own: some darker, some greyer
    for (let i = 0; i < p.count; i++) { const py = p.getY(i), ny = n.getY(i), wl = py - WY, sy = sandAt(p.getX(i), p.getZ(i));
      const k = ao * (1 - .4 * cv.getX(i)) * (.86 + .16 * ss(-.3, .8, ny)) * (big ? 1 - .5 * ss(.07, 0, py - sy) : 1 - .55 * ss(.012, 0, py - sy)) * (1 - .45 * ss(.25, -.05, wl)) * (1 - .2 * ss(.6, .05, wl)); // pits grimy, tops lit paler, a dark seat in the sand, a wet foot by the water
      c.push((t[0] * (1 - gr) + gm * gr) * k * tn, (t[1] * (1 - gr) + gm * gr) * k * tn * (big ? .99 : .96), (t[2] * (1 - gr) + gm * gr) * k * tn * (big ? .97 : .88)); } // the small ones the wall's warm tan
    g.deleteAttribute('cav'); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(p.count * 2, 2)); (small ? gsS : gs).push(g);
    if (big) { g.computeBoundingBox(); const q = g.boundingBox; solid(X0 + q.min.x, q.min.y, Z0 + q.min.z, X0 + q.max.x, q.max.y, Z0 + q.max.z); } };
  let nl = 0; for (let i = 0; i < 4000 && nl < 11; i++) { const x = -14 + 28 * R(), zc = 1 + 30 * R(), y = sandAt(x, zc), f = Fg(x, y + .3, zc); // the ledges: low beds of the wall's foot running out under the sand
    if (y < WY + .12 || f > -.08 || f < -.55 || !clearOf(x, zc, 1.3) || at.some(([ax, az]) => hyp(ax - x, az - zc) < 3)) continue;
    const e = .1, gx = Fg(x + e, y + .3, zc) - Fg(x - e, y + .3, zc), gz = Fg(x, y + .3, zc + e) - Fg(x, y + .3, zc - e), ry = Math.atan2(gx, -gz), hx = .6 + .8 * R(), hy = .26, hz = .35 + .3 * R(), up = .07 + .14 * R(); // its length along the wall
    const g = nets(slab(hx, hy, hz, 900 + nl), hx, hy, hz, .07); g.rotateX((R() - .5) * .08).rotateZ((R() - .5) * .08).rotateY(ry).translate(x, y + up - hy, zc); at.push([x, zc]); place(g, x, zc, y, true); nl++; }
  const PR = [.022, .034, .055, .09, .14, .2, .27].map((s, si) => [0, 1, 2, 3].map(k => { const hx = s * (.9 + .4 * R()), hy = s * (.45 + .35 * R()), hz = s * (.9 + .4 * R()); if (si < 2) { const g = new THREE.IcosahedronGeometry(1, 0).scale(hx, hy, hz); g.setAttribute('cav', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count), 1)); return [g, hy]; } // the smallest: twenty facets, a chip of gravel
    return [nets(slab(hx, hy, hz, 600 + 10 * si + k), hx, hy, hz, s / (si < 3 ? 1.5 : 2.1)), hy, s]; }));
  const collar = (x, zc, y, r, hy) => { const b0 = CO.pos.length / 3, n = 9, ph = R() * 6; // the sand banked against a stone: a low ring from under its flank out onto the sand, higher on one side, darker in the crease
    for (let k = 0; k < n; k++) { const a = k / n * 2 * PI, bank = .5 + .5 * Math.sin(a + ph), c = Math.cos(a), s = Math.sin(a);
      for (const [rr, up, dk] of [[.78 * r, (.22 + .3 * bank) * hy, .78], [r * (1.45 + .6 * bank), -.002, 1]]) { const px = x + rr * c, pz = zc + rr * s, py = sandAt(px, pz) + up; CO.pos.push(px, py, pz); CO.col.push(...sandCol(px, py, pz).map(v => v * dk)); } }
    for (let k = 0; k < n; k++) { const i0 = b0 + 2 * k, i1 = b0 + 2 * ((k + 1) % n); CO.idx.push(i0, i1, i0 + 1, i1, i1 + 1, i0 + 1); } };
  const piece = (x, zc, si, sink) => { const [g0, hy, s] = PR[si][Math.floor(4 * R()) % 4], g = g0.clone(), y = sandAt(x, zc), sc = .8 + .45 * R();
    g.scale(sc * (.85 + .3 * R()), sc, sc * (.85 + .3 * R())).rotateX((R() - .5) * .5).rotateZ((R() - .5) * .5).rotateY(rnd() * PI).translate(x, y + hy * sc * (1 - 2 * sink), zc); place(g, x, zc, y, si >= 5, si <= 2);
    if (si >= 2) collar(x, zc, y, s * 1.05 * sc, hy * sc); };
  let nr = 0; for (let i = 0; i < 9000 && nr < 300; i++) { const x = -14.5 + 29 * R(), zc = 1 + 31 * R(), y = sandAt(x, zc), ap = apron(x, zc, y); // the aprons: bigger pieces nearer the rock
    if (y < WY - .25 || R() > ap * .9 || Fg(x, y + .1, zc) > -.02) continue; const si = Math.min(6, 2 + Math.floor(5 * R() ** 1.6 * (.5 + .7 * ap)));
    if (!clearOf(x, zc, .15 + .3 * (si > 3))) continue; piece(x, zc, si, .3 + .25 * R()); nr++; }
  // gravel and pebbles in drifts, none between: against the ledges, in the hollows, along the strand line, below the walls; the biggest at each drift's heart
  const CLU = [], addC = (x, zc, r, w) => CLU.push([x, zc, r, w]), far = (x, zc, d) => CLU.every(c => hyp(c[0] - x, c[1] - zc) > d);
  for (const [x, zc] of at) addC(x, zc, 1.1, 1); for (const [hx, hz, r] of HOL) if (far(hx, hz, 1.2)) addC(hx, hz, r * 1.3, .7);
  for (let i = 0, n = 0; i < 6000 && n < 9; i++) { const x = -14.5 + 29 * R(), zc = 1 + 31 * R(), y = sandAt(x, zc); if (Math.abs(y - WY - .06) < .025 && clearOf(x, zc, .2) && far(x, zc, 3)) { addC(x, zc, .6 + .4 * R(), .9); n++; } }
  for (let i = 0, n = 0; i < 6000 && n < 10; i++) { const x = -14.5 + 29 * R(), zc = 1 + 31 * R(), y = sandAt(x, zc); if (y > WY + .1 && footAt(x, zc, y) > .6 && clearOf(x, zc, .2) && far(x, zc, 3)) { addC(x, zc, .8 + .6 * R(), 1); n++; } }
  const clu = (x, zc) => { let d = 0; for (const [cx, cz, r, w] of CLU) { const q = hyp(x - cx, zc - cz) / r; if (q < 2) d = Math.max(d, w * Math.exp(-q * q * 1.6)); } return d * (.6 + .4 * vn3(x * 2, 5, zc * 2)); };
  let np = 0; for (let i = 0; i < 40000 && np < 760; i++) { const x = -14.5 + 29 * R(), zc = 1 + 31 * R(), y = sandAt(x, zc), d = clu(x, zc);
    if (d < .04 || R() > d || y < WY - .1 || Fg(x, y + .06, zc) > -.02 || onTimber(x, zc) || zc < 3.5 && x > -5.5) continue; const si = Math.min(4, Math.floor(5 * R() ** (2.8 - 1.6 * d)));
    if (si > 2 ? !clearOf(x, zc, .1) : segD(x, zc, TRAIL) < .45) continue; piece(x, zc, si, .45 + .2 * R()); np++; }
  // fallen fragments 2-15 cm off the walls, thick at their foot and thinning out over the floor, sunk half into the sand (no ring of sand round them);
  // the walls' own colour where each lies, the bigger ones casting the sun's shadow
  let nf = 0; for (let i = 0; i < 300000 && nf < 7000; i++) { const x = -14.5 + 29 * R(), zc = 1 + 31 * R(), y = sandAt(x, zc), f = Fg(x, y + .25, zc), d = (ss(-1.6, -.12, f) ** 1.5 + .06 * ss(-3.5, -1, f)) * (.45 + .55 * ss(-.3, .5, vn3(x * .7 + 2, 9, zc * .7)));
    if (i % 4096 === 0) await breathe();
    if (R() > d || y < WY + .02 || Fg(x, y + .05, zc) > -.02 || onTimber(x, zc) || zc < 3.5 && x > -5.5 || segD(x, zc, TRAIL) < .55 || !WALK.every(P => segD(x, zc, P) > .7)) continue;
    const si = R() < .35 ? 0 : R() < .45 ? 1 : 2, [g0, hy] = PR[si][Math.floor(4 * R()) % 4], g = g0.clone(), sc = (.6 + .8 * R()) * (.7 + .4 * d) * (R() < .3 ? .4 : 1);
    g.scale(sc * (.8 + .4 * R()), sc * (.6 + .4 * R()), sc * (.8 + .4 * R())).rotateX((R() - .5) * .6).rotateZ((R() - .5) * .6).rotateY(rnd() * PI).translate(x, y + hy * sc * (.35 - .45 * R()), zc); place(g, x, zc, y, false, si < 2); nf++; }
  const g = mergeGeometries(gs); gs.length = 0; add(Rf, g.translate(X0, 0, Z0), true); z.skin.floor = [nl, nr, np, g.attributes.position.count / 3];
  const Rs = M(z, 'caveRock', { color: 0xece9e4, tri: 1, vertexColors: true, triSkip: true }), gS = mergeGeometries(gsS); gsS.length = 0; noCast.add(Rs); add(Rs, gS.translate(X0, 0, Z0), true); z.skin.floor.push(gS.attributes.position.count / 3); // the gravel: too small to cast the sun's shadow
  const gc = new THREE.BufferGeometry(); gc.setAttribute('position', new THREE.Float32BufferAttribute(CO.pos, 3)); gc.setAttribute('color', new THREE.Float32BufferAttribute(CO.col, 3)); gc.setAttribute('uv', new THREE.Float32BufferAttribute(CO.pos.length / 3 * 2, 2)); gc.setIndex(CO.idx); gc.computeVertexNormals(); add(Sd, gc.translate(X0, 0, Z0), true); }
// ferns in clumps of mixed size, rooted in the damp hollows against the rock's foot and at the shore: one or two grown, a few young round them
// only the dampest hollows hold them (by the water, under the drips, in a block's lee), the same number of ferns gathered there, bare stretches between
seed = 41077; { const sc = HOL.map(([hx, hz, , sh], i) => [(sh ? 1 : 0) + 1.2 * Math.max(0, ...TITES.map(([tx, tz]) => ss(1.6, .4, hyp(hx - tx, hz - tz)))) + .8 * ss(1.4, .3, blockD(hx, hz)) + .6 * (.5 + .5 * hash(i, 41, 5)), i]).sort((p, q) => q[0] - p[0]).slice(0, 12).map(p => HOL[p[1]]);
  const T = HOL.reduce((t, h) => t + (h[3] ? 9 : 5), 0), W = sc.reduce((t, h) => t + (h[3] ? 9 : 5), 0);
  for (const [hx, hz, r, sh] of sc) { const m = Math.round(T * (sh ? 9 : 5) / W); for (let k = 0, tr = 0; k < m && tr < 5 * m; tr++) { const a = rnd() * PI, d = k ? r * 1.5 * Math.abs(rnd()) ** 1.4 : .08 * rnd(), x = hx + d * Math.cos(a), zc = hz + d * Math.sin(a), y = sandAt(x, zc); // thick at the heart, thinning out
    if (Fg(x, y + .3, zc) > -.08 || y < WY + .015 || !clearOf(x, zc, -.4)) continue; k++; const big = k < 2 + (rnd() > .3), u = Math.abs(rnd()) ** 1.6, Lm = big ? .85 + .3 * Math.abs(rnd()) : .18 + .6 * u; // a grown one or two, the rest from a hand's span to knee high
    fern(x, y - .03, zc, Math.round(big ? 14 + 6 * Math.abs(rnd()) : 5 + 10 * Lm), Lm * (sh ? 1.1 : 1)); } } }
// litter: fallen leaves, dry and tired, lying on the sand's own slope and a little curled; twigs; thickest under the opening and against the rock, a strand
// line along the shore a hand above the water, none on the trodden way
seed = 52021; for (let i = 0, n = 0; i < 6000 && n < 460; i++) { const x = -14.5 + 29 * Math.abs(rnd()), zc = -1 + 32.5 * Math.abs(rnd()), y = sandAt(x, zc), op = hyp(x - HX, zc - HZ), wall = Fg(x, y + .3, zc), sl = Math.exp(-(((y - WY - .06) / .035) ** 2));
  if (y < WY + .015 || onTimber(x, zc) || Fg(x, y + .1, zc) > -.03 || Math.abs(rnd()) > .06 + .7 * ss(HR + 4, HR - 1, op) + .45 * ss(-1.2, -.2, wall) + .9 * sl + .5 * holAt(x, zc) - .7 * ss(.8, .3, segD(x, zc, TRAIL))) continue; n++;
  if (n % (sl > .3 ? 3 : 8) === 0) { const a = rnd() * PI, l = .1 + .32 * Math.abs(rnd()), r0 = .007 + .006 * Math.abs(rnd()), pts = [], b = (rnd() - .5) * .3; // a twig resting on the sand, a little bent, a side shoot on some
    for (const t of [0, .33, .66, 1]) { const aa = a + b * t, px = x + Math.cos(aa) * l * t, pz = zc + Math.sin(aa) * l * t; pts.push(V(X0 + px, sandAt(px, pz) + r0 * .7 + .006 * Math.sin(PI * t), Z0 + pz)); }
    strand(T, pts, r0, r0 * .45, .05); if (rnd() > 0) { const P0 = pts[1], a2 = a + (rnd() < 0 ? -.7 : .7), l2 = l * .35; strand(T, [P0, V(P0.x + Math.cos(a2) * l2, sandAt(P0.x - X0 + Math.cos(a2) * l2, P0.z - Z0 + Math.sin(a2) * l2) + r0 * .4, P0.z + Math.sin(a2) * l2)], r0 * .5, r0 * .3, .05); } continue; }
  dryLeaf(x, zc, .045 + .065 * Math.abs(rnd()), rnd() * PI, Math.abs(rnd()) ** 1.5 * .5, Math.max(Math.abs(rnd()) - .25 * sl, 0), n); }
{ const Dl = M(z, 'velvet', { color: 0xffffff, vertexColors: true, sheen: .08, roughness: .85 }), g = new THREE.BufferGeometry(); Dl.side = THREE.DoubleSide; noCast.add(Dl); // matte, dry; too small to cast the sun's shadow (the screen's occlusion seats them)
  g.setAttribute('position', new THREE.Float32BufferAttribute(DL.pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(DL.uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(DL.col, 3)); g.setIndex(DL.idx); g.computeVertexNormals(); add(Dl, g.translate(X0, 0, Z0), true); z.skin.litter = DL.idx.length / 3; }
add(Rt, leafG(T.pos, T.uv, T.idx, T.nrm), true); { const g2 = leafG(T2.pos, T2.uv, T2.idx, T2.nrm); g2.setAttribute('color', new THREE.Float32BufferAttribute(T2.col, 3)); const me = new THREE.Mesh(g2, M(z, 'palmTrunk', { color: 0xd6bc94, vertexColors: true })); me.receiveShadow = true; scene.add(me); } // the roots and vines: no sun shadow (thin strands 10 m up drew hard stripes in the beam's edge)
{ // the roof's stand-in for the sun: the field above CUT blurred over 75 cm (a box of three nodes each way), sunk 15 cm into the rock, meshed on a 50 cm grid; drawn only into the shadow maps
  const A = new Float32Array(F), Bf = new Float32Array(F.length), dims = [[1, nx, 0], [nx, ny, 1], [nx * ny, nz, 2]];
  for (const [d, n, ax] of dims) { const [src, dst] = ax === 1 ? [Bf, A] : [A, Bf];
    for (let base = 0; base < src.length; base += d * n) for (let c = 0; c < n; c++) {
      const from = base + c * d, to = from + d, lo = c > 0 ? d : 0, hi = c < n - 1 ? d : 0;
      for (let w = from; w < to; w++) dst[w] = (src[w - lo] + src[w] + src[w + hi]) / 3;
    } }
  const fb = (x, y, zc) => { const gx = (x - ox) / S, gy = (y - oy) / S, gz = (zc - oz) / S, i = cl(Math.floor(gx), nx - 2), j = cl(Math.floor(gy), ny - 2), k = cl(Math.floor(gz), nz - 2), a = gx - i, b = gy - j, c = gz - k;
    const w = I(i, j, k), back = w + nx * ny, u = 1 - a, v = 1 - b, t = 1 - c;
    // Keep the original accumulation order and recombine the neighbouring addresses by their strides.
    return 0 + u * v * t * Bf[w] + a * v * t * Bf[w + 1] + u * b * t * Bf[w + nx] + a * b * t * Bf[w + nx + 1]
      + u * v * c * Bf[back] + a * v * c * Bf[back + 1] + u * b * c * Bf[back + nx] + a * b * c * Bf[back + nx + 1]; };
  const cy = (CUT - .5 + 19) / 2, cz = 14, pg = nets((x, y, zc) => [Math.max(.15 - fb(x, y + cy, zc + cz), CUT - y - cy), 0], 15.75, 19 - cy, 19, .5, 1.15, true);
  pg.deleteAttribute('cav'); pg.translate(X0, cy, Z0 + cz); const pm = new THREE.Mesh(pg, new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, shadowSide: THREE.DoubleSide })); pm.castShadow = true; seeThrough.push(pm); scene.add(pm); z.skin.proxy = pg.index.count / 3;
  // the sun's reach (mat.js SUNREACH): every line along the sun, by where it crosses y = 0 on a 50 cm grid, marched down from the sky to the first
  // rock of this stand-in, the roof that shades the cavern (the walls below CUT also cast; left out, they only make the map say "maybe" more).
  // Each cell keeps the least such height within a metre round it (the stand-in's 50 cm mesh, the filters' and the disc's spread, the leaves'
  // soft edges all lie inside that), less half a metre: below it every lookup into the sun's maps is shade, so the shader skips them
  const kx = -SUN[0] / SUN[1], kz = -SUN[2] / SUN[1], G = .5, W = 96, H = 92, qx0 = -18.5, qz0 = -6.5, h = new Float32Array(W * H), R = new Float32Array(W * H).fill(-1e4);
  // past the sky's map (skies.cenote at and r: 11 m round local (8, 2, 17), across the sun) the sun counts as shade as well: its lines are never
  const dl = hyp(...SUN), ax = [-SUN[2] / dl, 0, SUN[0] / dl], al = hyp(...ax), ux = ax.map(v => v / al), dz = SUN.map(v => v / dl), vy = [dz[1] * ux[2] - dz[2] * ux[1], dz[2] * ux[0] - dz[0] * ux[2], dz[0] * ux[1] - dz[1] * ux[0]];
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const qx = qx0 + (i + .5) * G, qz = qz0 + (j + .5) * G; let top = -1e4;
    const px = qx - 8, py = -2, pz = qz - 17; if (Math.abs(px * ux[0] + pz * ux[2]) > 11 || Math.abs(px * vy[0] + py * vy[1] + pz * vy[2]) > 11) { h[i + W * j] = 1e4; continue; }
    for (let y = 19; y >= CUT; y -= .1) { const x = qx - kx * y, zc = qz - kz * y; if (Math.abs(x) <= 15.75 && zc >= -5 && zc <= 33 && fb(x, y, zc) > .15) { top = y; break; } }
    h[i + W * j] = top; }
  for (let j = 2; j < H - 2; j++) for (let i = 2; i < W - 2; i++) { let m = 1e4; for (let b = -2; b <= 2; b++) for (let a = -2; a <= 2; a++) m = Math.min(m, h[i + a + W * (j + b)]); R[i + W * j] = m - .5; }
  const t = new THREE.DataTexture(R, W, H, THREE.RedFormat, THREE.FloatType); t.needsUpdate = true;
  z.sunReach = { tSunR: { value: t }, uSunR0: { value: new THREE.Vector4(kx / (G * W), kz / (G * H), -(X0 + qx0) / (G * W), -(Z0 + qz0) / (G * H)) }, uSunR1: { value: new THREE.Vector2(1 / (G * W), 1 / (G * H)) } }; }
add(Lf, leafG(Lv.pos, Lv.uv, Lv.idx), true);
const cards = (m, o, nrm) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(o.pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(o.uv, 2)); g.setIndex(o.idx);
  if (nrm) g.setAttribute('normal', new THREE.Float32BufferAttribute(o.nrm, 3)); else g.computeVertexNormals(); if (o.col) g.setAttribute('color', new THREE.Float32BufferAttribute(o.col, 3));
  const me = new THREE.Mesh(g, m); me.castShadow = me.receiveShadow = true; me.customDepthMaterial = m.userData.depth; seeThrough.push(me); scene.add(me); return o.idx.length / 3; };
const Cw = M(z, 'caveLeaf', { roughness: .55, fixR: 4, crown: true, vertexColors: true, leafSoft: 3 }), Fe = M(z, 'caveLeaf', { vertexColors: true });
z.skin.broad = cards(Cw, Lc, true); // the crowns, vines and the rim's plants: lit as their crowns, their shadow soft (leaves metres up)
z.skin.ferns = cards(Fe, Fn); z.skin.wood = T.idx.length / 3; z.skin.leaves = Lv.idx.length / 3;
// the roots' solids: a stretch within 45 cm of rock, a post or a root already solid is left passable, so a body is never caught between them
{ const n0 = colliders.length, gap = (k, x, zc) => Math.hypot(Math.max(k[0] - x, 0, x - k[2]), Math.max(k[1] - zc, 0, zc - k[3]));
  for (const [x, zc, r, y1, y2, i, fl] of RS) if (colliders.every((k, j) => k[5] < fl + .35 || k[4] > y2 || (j >= n0 ? k.id === i : 0) || (j >= n0 ? Math.hypot(x - (k[0] + k[2]) / 2, zc - (k[1] + k[3]) / 2) - k[6] : gap(k, x, zc)) - r > .45)) round(x, zc, r, y1, y2), colliders[colliders.length - 1].id = i;
  z.skin.rootSolids = colliders.length - n0; }
// the shell and the sand overlap on screen and shade dearly, and the boardwalk, posts and benches stand over them: depth first (post.js
// pre-pass), so a pixel shades only the nearest (every opaque one-sided material without a cut-out)
for (const m of z.mats) if (!m.transparent && m.side === THREE.FrontSide && !m.alphaTest) m.userData.prepass = true;
// the pool's pictures (water.js: the mirror, the lens and the deep picture) draw the cavern again: their cameras (known by the targets they draw
// into) take the shell in Rc for the length of their render; the mirror leaves out the small things (screws, nails, bolts, rope, the dry leaves,
// the gravel), the lens and the deep picture all that stands wholly above the water
onMerged(() => { const kind = new Map(), zm = scene.children.filter(m => m.isMesh && m.userData.zone === z.id), shell = zm.filter(m => m.material === Rk || m.material === Rb), back = shell.map(m => m.material), st = [], was = scene.onBeforeRender, wa = scene.onAfterRender;
  const small = zm.filter(m => ['castIron', 'velvet'].includes(m.material.userData?.lib) || (m.material.userData?.lib === 'caveRock' && noCast.has(m.material)));
  const above = zm.filter(m => new THREE.Box3().setFromObject(m).min.y > WY + .05), bx = new THREE.Box3();
  let pm; scene.onBeforeRender = function (r, s, cam, rt, ...a) { was.call(this, r, s, cam, rt, ...a);
    if (!kind.has(cam) && rt) { if (!pm) scene.traverse(o => { pm ||= o.material?.uniforms?.tMirror && o.material.uniforms; }); if (pm?.tMirror.value === rt.texture) kind.set(cam, small); else if ([pm?.tUnder, pm?.tDeep].some(u => u?.value === rt.texture)) kind.set(cam, above); }
    const on = kind.get(cam)?.filter(m => m.visible); st.push(on); if (on) { for (const m of shell) m.material = Rc; for (const m of on) m.visible = false; } };
  scene.onAfterRender = function (...a) { const on = st.pop(); if (on) { shell.forEach((m, i) => m.material = back[i]); for (const m of on) m.visible = true; } wa.apply(this, a); }; });
// the lanterns' shadows only where their light is over six times their range's threshold (mat.js FIXS, 3 elsewhere): fainter, a shadow is a level or two at most
for (const m of z.mats) if (m.userData.envU) m.defines = { ...m.defines, FIXS: '6.' };
// the sun only where it can reach (z.sunReach, above; mat.js SUNREACH): most of the cavern never sees it, and every pixel filtered two sun maps to learn that
for (const m of z.mats) if (m.userData.envU) { m.defines = { ...m.defines, SUNREACH: '' }; Object.assign(m.userData.envU, z.sunReach); }
// the leaves' light at what a leaf a few pixels across is worth (mat.js; the same picture): one raw tap of the sun's shadow (SUN1), the bounce grid at the
// vertices (AGV), the probe's reflection as its diffuse light (IBLR). The crowns and the rim's plants hang over 4 m above every lantern, past their
// reach (fixR 4): no lanterns' loop (NOFIX), and the vertex normal (FLATN). The ferns keep the lanterns, a shadow only from one close by (FIXS 24: over 24 times its range's threshold)
if (Lc.pos.some((y, i) => i % 3 === 1 && y < Math.max(...z.fix.map(f => f.y)) + 4)) throw new Error('cave.js: a crown leaf within a lantern\'s reach (NOFIX)');
for (const scratch of [T, T2, Lv, Lc, Fn, DL]) for (const data of Object.values(scratch)) data.length = 0;
RS.length = 0;
Cw.defines = { ...Cw.defines, NOFIX: '', SUN1: '', AGV: '', IBLR: '', FLATN: '' }; Fe.defines = { ...Fe.defines, SUN1: '', AGV: '', IBLR: '', FIXS: '24.' };
// the lanterns' light on the rock and the floor's stone and gravel worked out once at their vertices (the sand stays live: wet by the water, it shows each lantern's own glint) (mat.js bakeFix): nothing there moves,
// and the live loop ran its ten lanterns (eight reaching, four with a shadow lookup) for every pixel of them every frame
{ const Rf = M(z, 'caveRock', { color: 0xece9e4, tri: 1, vertexColors: true, triSkip: true }); for (const m of [Rk, Rc, Rf, Rb]) m.defines = { ...m.defines, FIXB: '' }; z.afterFix = () => bakeFix(z, [Rk, Rf, Rb]); }
// Preserve triangle order, and store each bit-identical corner only once.
// Bake the lantern light on the unique vertices too; it depends only on position and normal.
function compact(g) {
  const n = g.attributes.position.count, attrs = Object.values(g.attributes);
  if (attrs.some(a => !(a.array instanceof Float32Array) || a.count !== n)) return;
  const words = attrs.map(a => new Uint32Array(a.array.buffer, a.array.byteOffset, a.array.length));
  const positions = words[attrs.indexOf(g.attributes.position)], stride = g.attributes.position.itemSize;
  const size = 1 << Math.ceil(Math.log2(n * 2)), mask = size - 1;
  const table = new Uint32Array(size), source = new Uint32Array(n);
  const equal = (a, b) => {
    for (let j = 0; j < attrs.length; j++) {
      const width = attrs[j].itemSize, data = words[j];
      for (let k = 0; k < width; k++) if (data[a * width + k] !== data[b * width + k]) return false;
    }
    return true;
  };
  let count = 0;
  for (let i = 0; i < n; i++) {
    let hash = 0;
    for (let k = 0; k < stride; k++) hash = Math.imul(hash ^ positions[i * stride + k], 0x9e3779b1);
    hash = Math.imul(hash ^ (hash >>> 16), 0x85ebca6b); hash ^= hash >>> 13;
    let slot = hash & mask;
    while (table[slot] && !equal(table[slot] - 1, i)) slot = (slot + 1) & mask;
    if (!table[slot]) { table[slot] = i + 1; count++; }
    source[i] = table[slot] - 1;
  }
  if (count === n) return;
  let vertex = 0;
  for (let i = 0; i < n; i++) if (source[i] === i) table[i] = vertex++; // reuse the hash table as the dense index map
  for (let j = 0; j < attrs.length; j++) {
    const a = attrs[j], width = a.itemSize, data = words[j], packed = new Uint32Array(count * width);
    for (let i = 0; i < n; i++) if (source[i] === i) {
      const from = i * width, to = table[i] * width;
      for (let k = 0; k < width; k++) packed[to + k] = data[from + k];
    }
    a.array = new Float32Array(packed.buffer);
    a.count = count;
  }
  const index = count <= 65535 ? new Uint16Array(n) : source;
  for (let i = 0; i < n; i++) index[i] = table[source[i]];
  g.setIndex(new THREE.BufferAttribute(index, 1));
}
onMerged(() => {
  const seen = new Set();
  for (const m of scene.children) {
    const g = m.geometry;
    if (!m.isMesh || m.isInstancedMesh || m.userData.zone !== z.id || g.index || seen.has(g) || g.attributes.position.count < 3e4) continue;
    seen.add(g);
    compact(g);
  }
});
noLamps(z); // no lamp reaches the cenote (the nearest are hundreds of metres off): its materials drop the lamps' loop (mat.js)
