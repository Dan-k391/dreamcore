// The cenote: a limestone cavern whose roof has fallen in at one place, the lift's bottom stop (B). A rough oval chamber, about 35 m
// forward from the lift's door by 27 m across, its ceiling 8 m over the door rising to 15 m under an irregular round opening about 8 m
// across (22 m forward, a little left), its lip 3 m of rock; the high sun (sky 'cenote', from the front right) drops a shaft through
// it onto a lagoon of clear water over pale sand and a pale beach, half and half. The lagoon fills the far and left part and shelves
// from the beach to 2.2 m; the beach is a crescent on the near and right side. A weathered timber boardwalk on short posts runs from
// a landing at the door to a deck at the water's edge with two benches facing the sunlit patch and two steps down to the beach;
// iron-and-brass lanterns on posts along it. Two massive columns near the back, a few boulders, two flowstone drapes, sparse blunt
// stalactites high up. Directions below are from the door looking in: forward +z, left +x.
// It stands at ground level far out (every pool lies on the one plane WY), local x across (-15.75..15.75), z forward (-3.9 the lift's
// doorway .. 33), y up, from X0, Z0. The rock: one field (positive in rock), meshed once at load on a 25 cm grid, each cell's vertex
// at its crossings' mean pulled onto the field's surface, normals from the field's gradient (no faceting). Collision, the sand's
// edge and the water's shore come from the same grid.
import * as THREE from 'three';
import { WY, zones, defZone } from '../core.js';
import { M, poolMats, tileFX } from '../mat.js';
import { flats, pools, add, box, solid, turned, stop, put, solidAt, RoundedBoxGeometry } from '../build.js';
import { liftDoor } from '../props/metalwork.js';
import { lantern } from '../props/lights.js';

const PI = Math.PI, X0 = -2000, Z0 = 2000, VZ = -3.9, YB = .4; // the lift's doorway plane, the timber's top (the door's sill)
defZone('cP', { music: 'vault', sky: 'cenote', step: 'stone', amb: { water: .3, drips: .45 }, grp: 'cp', curve: 'neutral', lampBase: 'neutral', bounce: true, k: .3, exp: .5, bloom: .12,
  fog: [.11, .085, .055, .0015], shaft: 1.4, wet: .8, water: .25, band: -99, bandCol: [1, 1, 1], shimmer: .25, caus: 1,
  box: [X0 - 15.75, Z0 + VZ, X0 + 15.75, Z0 + 33], probe: [X0 - 2, 2.5, Z0 + 8], env: [[X0 - 14, -2.4, Z0 + VZ], [X0 + 14, 15, Z0 + 32]] });
const z = zones.cP;
poolMats(z);

// ---------- the field: positive in rock ----------
const hyp = (a, b, c = 0) => Math.sqrt(a * a + b * b + c * c), ss = (a, b, x) => { const t = Math.min(Math.max((x - a) / (b - a), 0), 1); return t * t * (3 - 2 * t); };
const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k / 4; }, smax = (a, b, k) => -smin(-a, -b, k);
const hash = (i, j, k) => { let h = Math.imul(i, 374761393) + Math.imul(j, 668265263) + Math.imul(k, 1274126177) | 0; h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) & 0xffff) / 32767.5 - 1; };
const vn3 = (x, y, zc) => { const i = Math.floor(x), j = Math.floor(y), k = Math.floor(zc), a = x - i, b = y - j, c = zc - k, u = a * a * (3 - 2 * a), v = b * b * (3 - 2 * b), w = c * c * (3 - 2 * c);
  const l = (p, q, t) => p + (q - p) * t, e = (dj, dk) => l(hash(i, j + dj, k + dk), hash(i + 1, j + dj, k + dk), u);
  return l(l(e(0, 0), e(1, 0), v), l(e(0, 1), e(1, 1), v), w); }; // value noise, -1..1
const RX = 13.5, RZ = 17.5, CZ = 13.5; // the chamber's half sizes and middle
const HX = 1.5, HZ = 22, TOP = 17.5; // the opening's middle, the ground up there
const ceilAt = (x, zc) => { const q = hyp(x / RX, (zc - CZ) / RZ); return 8 + 7 * ss(-3, 20, zc) - 2.5 * q * q; }; // 8 m by the door, 15 under the opening, lower toward the walls
const shore = (x, zc) => 12 - hyp(x - 8, zc - 24); // > 0 in the lagoon: a disc far and left; the beach a crescent round it
const sandAt = (x, zc) => { const s = shore(x, zc); return s > 0 ? Math.max(WY - .07 * s - 2.16 * ss(0, 9, s), WY - 2.23) : WY + .46 * (1 - Math.exp(s / 4.5)) + .03 * vn3(x * .7, 0, zc * .7); }; // shelving 7 cm a metre either side of the water's edge, 2.2 m deep in the middle
const COLS = [[-6, 26.5, 1.3], [9, 27, 1.2]], BOULD = [[-11, .1, 5, 1.7, 1.1, 1.4], [-10.6, .2, 21, 1.5, 1.2, 1.8], [8.6, .2, 2.8, 1.3, .9, 1.5], [11.3, -.9, 14, 1.6, 1.4, 1.5]];
const DRAPES = [[-13.1, 5.6, 12, 0, 1.8, 3.4, .9], [6, 5.2, 29.2, 1, 1.9, 3.2, .9]]; // flowstone: x, y, z, along (0 z, 1 x), half width, half height, depth
const TITES = [[-7.5, 8], [8.5, 8.5], [-2.5, 29], [10.5, 21], [-9.5, 17.5], [4.5, 12]]; // short blunt stalactites
const rock = (x, y, zc) => {
  const q = hyp(x / RX, (zc - CZ) / RZ), door = ss(2, 7, hyp(x, zc - VZ)); // rougher away from the door's dressed stone
  const n = door * (.85 * vn3(x / 6.5, y / 5, zc / 6.5) + .35 * vn3(x / 2.4 + 7, y / 2.4, zc / 2.4) + .14 * vn3(x / 1.1, y / 1.1 + 3, zc / 1.1) - .22 * Math.abs(vn3(x / 1.7 + 4, y / 3.4, zc / 1.7))); // broad forms, then runnels worn down the rock
  let wall = (q - 1) * 13 + .55 * Math.exp(-(((y - 3.2) / 1.8) ** 2)); // the walls bulge in a little at shoulder height
  if (shore(x, zc) > -2) wall -= .35 * Math.exp(-(((y - WY - .15) / .35) ** 2)); // a notch worn at the water's line
  let a = smax(wall, y - ceilAt(x, zc), 3); // air < 0: the chamber, its vault rounding into the walls
  a = smax(a, -(zc + 3.3), 1.2); // the end wall the door is set in
  { const dx = Math.abs(x) - 1.85, dy = Math.abs(y - YB - 1.55) - 1.75, dz = Math.abs(zc + 1.5) - 2.6; // the door's niche, its rounded box cut back to the dressed stone
    a = smin(a, hyp(Math.max(dx, 0), Math.max(dy, 0), Math.max(dz, 0)) + Math.min(Math.max(dx, dy, dz), 0) - .5, .8); }
  const r = hyp(x - HX, zc - HZ), th = Math.atan2(zc - HZ, x - HX); // the opening: an irregular round shaft through the roof, and the ground's bowl round it above
  a = smin(a, smax(r - 4.8 - .7 * vn3(Math.cos(th) * 1.4, y * .25, Math.sin(th) * 1.4), ceilAt(x, zc) - 1.5 - y, 1), 1.6);
  a = smin(a, TOP + .12 * Math.max(r - 4.8, 0) ** 2 - y, 1.2);
  let f = a + n; // no relief finer than about a metre: a thin pocket under a small ledge lets the sun's map leak (lit dashes); bedding is the shell's colour
  for (const [cx, cz, cr] of COLS) { const d = hyp(x - cx, zc - cz); if (d < cr + 5) f = smax(f, cr + .2 * Math.sin(y * .9 + cx) - d + .4 * n, 2.4); } // flaring into floor and roof
  for (const [cx, cy, cz, ax, ay, az] of BOULD) { const d = hyp((x - cx) / ax, (y - cy) / ay, (zc - cz) / az); if (d < 3) f = smax(f, (1 - d) * Math.min(ax, ay, az) + .25 * n, .5); }
  for (const [cx, cy, cz, al, hw, hh, dp] of DRAPES) { const u = al ? x - cx : zc - cz, o = al ? zc - cz : x - cx, d = hyp(u / hw, (y - cy) / hh, o / dp);
    if (d < 2.5) f = smax(f, (1 - d) * dp + .09 * Math.cos(u * 6.5) * Math.max(1 - d, 0), .7); } // fluted curtains
  for (const [cx, cz] of TITES) { const ty = ceilAt(cx, cz) - 1.9, d = hyp(x - cx, zc - cz); if (d < 1.5 && y > ty - .5) f = smax(f, .42 * ss(ty - .1, ty + 1.4, y) - d + .1, .35); }
  return f; };

// ---------- the grid, then the shell (one vertex a cell) ----------
const t0 = performance.now(), S = .25, nx = 127, ny = 89, nz = 153, ox = -15.75, oy = -3, oz = -5, F = new Float32Array(nx * ny * nz), I = (i, j, k) => i + nx * (j + ny * k);
{ const lo = q => q - (q & 1), hi = (q, n) => Math.min(q - (q & 1) + 2, n - 1), on = (q, n) => !(q & 1) || q === n - 1, done = new Uint8Array(nx * ny * nz);
  const at = (i, j, k) => { const w = I(i, j, k); if (!done[w]) { F[w] = rock(ox + i * S, oy + j * S, oz + k * S); done[w] = 1; } return F[w]; };
  for (let k = 0; k < nz; k++) if (on(k, nz)) for (let j = 0; j < ny; j++) if (on(j, ny)) for (let i = 0; i < nx; i++) if (on(i, nx)) at(i, j, k); // every other node first
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const w = I(i, j, k); if (done[w]) continue; // then the rest only near the surface (the field is about a distance)
    let mn = 1e9, mx = -1e9, sm = 0; for (const c of [lo(k), hi(k, nz)]) for (const b of [lo(j), hi(j, ny)]) for (const a of [lo(i), hi(i, nx)]) { const f = F[I(a, b, c)]; mn = Math.min(mn, f); mx = Math.max(mx, f); sm += f; }
    F[w] = mn > 1 || mx < -1 ? sm / 8 : at(i, j, k); } }
const cl = (v, n) => Math.min(Math.max(v, 0), n - 1);
const Fg = (x, y, zc) => { const gx = (x - ox) / S, gy = (y - oy) / S, gz = (zc - oz) / S, i = cl(Math.floor(gx), nx - 2), j = cl(Math.floor(gy), ny - 2), k = cl(Math.floor(gz), nz - 2), a = gx - i, b = gy - j, c = gz - k; // the field, trilinear from the grid
  const l = (p, q, t) => p + (q - p) * t, e = (dj, dk) => l(F[I(i, j + dj, k + dk)], F[I(i + 1, j + dj, k + dk)], a);
  return l(l(e(0, 0), e(1, 0), b), l(e(0, 1), e(1, 1), b), c); };
const grad = (x, y, zc) => { const h = .06; return [Fg(x + h, y, zc) - Fg(x - h, y, zc), Fg(x, y + h, zc) - Fg(x, y - h, zc), Fg(x, y, zc + h) - Fg(x, y, zc - h)]; };
const gN = (i, j, k, t) => { const a = [i, j, k], n = [nx, ny, nz], b = a.slice(), c = a.slice(); b[t] = Math.max(a[t] - 1, 0); c[t] = Math.min(a[t] + 1, n[t] - 1); return F[I(...c)] - F[I(...b)]; };
const normal = (x, y, zc) => { const gx = (x - ox) / S, gy = (y - oy) / S, gz = (zc - oz) / S, i = cl(Math.floor(gx), nx - 2), j = cl(Math.floor(gy), ny - 2), k = cl(Math.floor(gz), nz - 2), a = gx - i, b = gy - j, c = gz - k, g = [0, 0, 0];
  for (let q = 0; q < 8; q++) { const w = (q & 1 ? a : 1 - a) * (q & 2 ? b : 1 - b) * (q & 4 ? c : 1 - c); if (w) for (let t = 0; t < 3; t++) g[t] += w * gN(i + (q & 1), j + (q >> 1 & 1), k + (q >> 2), t); }
  const l = hyp(...g) || 1; return [-g[0] / l, -g[1] / l, -g[2] / l]; }; // the field's gradient at the nodes, blended: smooth across cells (the trilinear field's own gradient steps at each cell's face)
const vid = new Int32Array((nx - 1) * (ny - 1) * (nz - 1)).fill(-1), pos = [], nor = [], col = [], C = (i, j, k) => i + (nx - 1) * (j + (ny - 1) * k);
const EDGES = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
const tint = (x, y, zc, nY) => { // the shell's colour over the library's: bedding, damp toward the water and under the opening, streaks, darker hollows overhead
  let k = 1 + .07 * Math.sin(y * 2.3 + 1.2 * vn3(x / 4, y / 6, zc / 4)) + .05 * vn3(x / 1.5, y / 9, zc / 1.5);
  const damp = Math.max(ss(1.2, -.1, y - WY), .55 * ss(9, 3, hyp(x - HX, zc - HZ)) * ss(.1, .5, vn3(x * 1.8, y * .12, zc * 1.8))); // the water's line and below; streaks down from the opening's drip
  const streak = ss(.45, .75, vn3(x * 1.3, y * .08 + 11, zc * 1.3)) * ss(1.5, 4, y); // a few long damp streaks down the walls
  k *= 1 - .3 * damp - .18 * streak - .1 * Math.max(-nY, 0); return [k * (1 - .06 * damp), k * (1 - .1 * damp), k * (1 - .16 * damp)]; };
for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
  let m = 0; const v = []; for (let c = 0; c < 8; c++) { const f = F[I(i + (c & 1), j + (c >> 1 & 1), k + (c >> 2))]; v.push(f); if (f > 0) m |= 1 << c; }
  if (m === 0 || m === 255) continue;
  const x0 = ox + i * S, y0 = oy + j * S, z0 = oz + k * S; let p = [0, 0, 0], n = 0;
  for (const [a, b] of EDGES) if ((m >> a & 1) !== (m >> b & 1)) { const t = v[a] / (v[a] - v[b]);
    p[0] += x0 + ((a & 1) + ((b & 1) - (a & 1)) * t) * S; p[1] += y0 + ((a >> 1 & 1) + ((b >> 1 & 1) - (a >> 1 & 1)) * t) * S; p[2] += z0 + ((a >> 2) + ((b >> 2) - (a >> 2)) * t) * S; n++; }
  p = p.map(q => q / n);
  for (let it = 0; it < 3; it++) { const f = Fg(...p), g = grad(...p).map(q => q / .12), gg = g[0] * g[0] + g[1] * g[1] + g[2] * g[2]; if (gg < 1e-8 || Math.abs(f) < 1e-4) break; // onto the surface
    p = p.map((q, t) => q - f * g[t] / gg); p = [Math.min(Math.max(p[0], x0), x0 + S), Math.min(Math.max(p[1], y0), y0 + S), Math.min(Math.max(p[2], z0), z0 + S)]; }
  const nn = normal(...p); vid[C(i, j, k)] = pos.length / 3; pos.push(...p); nor.push(...nn); col.push(...tint(p[0], p[1], p[2], nn[1])); }
const idx = [], quad = (a, b, c, d) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; // four cells' vertices round a crossed edge: two triangles, each turned to face the air, split on the diagonal that keeps both facing it
  const P = q => [pos[3 * q], pos[3 * q + 1], pos[3 * q + 2]], fc = (p, q, r) => { const A = P(p), u = P(q).map((x, t) => x - A[t]), w = P(r).map((x, t) => x - A[t]), cr = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
    let dn = 0; for (const vv of [p, q, r]) for (let t = 0; t < 3; t++) dn += cr[t] * nor[3 * vv + t]; return [dn, hyp(...cr) || 1]; };
  const tri = (p, q, r) => { const [dn] = fc(p, q, r); if (dn < 0) idx.push(p, r, q); else idx.push(p, q, r); };
  const sc = (p, q, r) => { const [dn, l] = fc(p, q, r); return Math.abs(dn) / l; };
  if (Math.min(sc(a, b, c), sc(a, c, d)) >= Math.min(sc(a, b, d), sc(b, c, d))) { tri(a, b, c); tri(a, c, d); } else { tri(a, b, d); tri(b, c, d); } };
for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) { const s0 = F[I(i, j, k)] > 0;
  if (s0 !== F[I(i + 1, j, k)] > 0) quad(vid[C(i, j - 1, k - 1)], vid[C(i, j, k - 1)], vid[C(i, j, k)], vid[C(i, j - 1, k)]);
  if (s0 !== F[I(i, j + 1, k)] > 0) quad(vid[C(i - 1, j, k - 1)], vid[C(i, j, k - 1)], vid[C(i, j, k)], vid[C(i - 1, j, k)]);
  if (s0 !== F[I(i, j, k + 1)] > 0) quad(vid[C(i - 1, j - 1, k)], vid[C(i, j - 1, k)], vid[C(i, j, k)], vid[C(i - 1, j, k)]); }
const Rk = M(z, 'caveRock', { color: 0xf2ece4, tri: 1, vertexColors: true });
{ const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(pos.length / 3 * 2, 2)); g.setIndex(idx); add(Rk, g.translate(X0, 0, Z0), true); }

// ---------- the sand: one height field over the floor, the beach and the lagoon's bed; under the rock's edge it runs on hidden ----------
const Sd = tileFX(M(z, 'sand', { color: 0xf0e2c8, macro: .15, grime: .05 }), z); // pale limestone sand; under the water it takes the caustics
{ const sx = .25, x1 = -15.5, z1 = -4.25, cx = 124, cz = 147, h = [], nm = [], keep = [];
  for (let k = 0; k <= cz; k++) for (let i = 0; i <= cx; i++) { const x = x1 + i * sx, zc = z1 + k * sx, y = sandAt(x, zc), e = .05;
    h.push(x, y, zc); const gx = (sandAt(x + e, zc) - sandAt(x - e, zc)) / (2 * e), gz = (sandAt(x, zc + e) - sandAt(x, zc - e)) / (2 * e), l = hyp(gx, 1, gz); nm.push(-gx / l, 1 / l, -gz / l); keep.push(Fg(x, y + .05, zc) < .35); }
  const id = []; for (let k = 0; k < cz; k++) for (let i = 0; i < cx; i++) { const a = i + (cx + 1) * k, b = a + 1, c = a + cx + 1, d = c + 1; if (keep[a] || keep[b] || keep[c] || keep[d]) id.push(a, c, b, b, c, d); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(h, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nm, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(h.length / 3 * 2, 2)); g.setIndex(id); add(Sd, g.translate(X0, 0, Z0)); }
const wallAt = (x, zc) => Fg(x, WY + .3, zc) > 0; // rock at the water's line: dry to the waves
flats.push([X0 - 15.75, Z0 + VZ, X0 + 15.75, Z0 + 33, (x, zc) => { x -= X0; zc -= Z0; return wallAt(x, zc) ? WY + .5 : sandAt(x, zc); }]);
pools.push([X0 - 4.5, Z0 + 11.5, X0 + 14.5, Z0 + 32, WY - 2.23, 'cP', ['cP']]);

// ---------- solids from the same grid: over every 10 x 20 cm column where rock stands at body height, to its top ----------
{ const rows = [];
  for (let zc = -3.6; zc < 32.8; zc += .2) { const r = []; let a = null, top = 0;
    for (let x = -15.6; x <= 15.6; x += .1) { const fl = sandAt(x, zc + .1); let t = -1; for (let y = fl + 3.2; y > fl - .05; y -= .1) if (Fg(x, y, zc + .1) > -.03) { t = y; break; } // the highest rock under head height
      const tq = t < 0 ? -1 : Math.min(Math.round(t * 10) / 10 + .1, fl + 3.4);
      if (tq !== top || tq < 0) { if (a !== null && top >= 0) r.push([a, x, top]); a = tq < 0 ? null : x; top = tq; } }
    if (a !== null && top >= 0) r.push([a, 15.65, top]); rows.push([zc, r]); }
  let from = 0; for (let i = 1; i <= rows.length; i++) if (i === rows.length || JSON.stringify(rows[i][1]) !== JSON.stringify(rows[from][1])) { // equal rows merged along z
    for (const [a, b, t] of rows[from][1]) solid(X0 + a - .05, -3, Z0 + rows[from][0], X0 + b - .05, t, Z0 + (i === rows.length ? 33 : rows[i][0])); from = i; } }
// above head height the rock's body, in coarse boxes solid only where the whole box is: the bounce grid takes its solid cells from colliders,
// and cells inside the rock left open gathered light of their own (bright slashes on the walls where a lookup reached them)
for (let y = 3; y < 19; y += .5) { let prev = null, from = -5; const flush = to => { if (prev) for (const [a, b] of prev) solid(X0 + a, y, Z0 + from, X0 + b, y + .5, Z0 + to); };
  for (let zc = -5; zc < 33 - 1e-6; zc += .5) { const r = []; let a = null;
    for (let x = -15.75; x < 15.75 - 1e-6; x += .25) { let s = true; for (const dy of [.05, .45]) for (const dz of [.05, .45]) for (const dx of [.02, .23]) if (s && Fg(x + dx, y + dy, zc + dz) < .02) s = false;
      if (s && a === null) a = x; if (!s && a !== null) { r.push([a, x]); a = null; } }
    if (a !== null) r.push([a, 15.75]); const key = JSON.stringify(r); if (key !== JSON.stringify(prev)) { flush(zc); prev = r; from = zc; } }
  flush(33); }
z.skin = { tris: idx.length / 3, ms: Math.round(performance.now() - t0) }; z.field = { rock, Fg, sandAt }; // for the tools (the eye-in-rock walk in reports)

// ---------- the dressed stone round the lift's door: a smooth ashlar wall in the rock's niche, a lugged surround, a corbel and lantern each side ----------
const Ls = M(z, 'limestone', { color: 0xe2d2b4, wear: .6 }), Lt = M(z, 'limestone', { color: 0xd6c4a2, wear: .8 });
box(Ls, X0 - 2.7, YB - .8, Z0 + VZ - .3, X0 - .55, YB + 4, Z0 + VZ + .3); box(Ls, X0 + .55, YB - .8, Z0 + VZ - .3, X0 + 2.7, YB + 4, Z0 + VZ + .3); box(Ls, X0 - .55, YB + 2.25, Z0 + VZ - .3, X0 + .55, YB + 4, Z0 + VZ + .3); // the wall, the doorway through it
for (const s of [-1, 1]) add(Lt, new RoundedBoxGeometry(.5, 2.62, .24, 4, .03).translate(X0 + s * .92, YB + 1.31, Z0 + VZ + .4)); // the jambs, standing 22 cm proud
add(Lt, new RoundedBoxGeometry(2.6, .5, .28, 4, .035).translate(X0, YB + 2.86, Z0 + VZ + .42)); // the lintel, its lugs past the jambs
solid(X0 - 1.18, YB, Z0 + VZ + .3, X0 - .66, YB + 2.62, Z0 + VZ + .52); solid(X0 + .66, YB, Z0 + VZ + .3, X0 + 1.18, YB + 2.62, Z0 + VZ + .52); solid(X0 - 1.3, YB + 2.61, Z0 + VZ + .3, X0 + 1.3, YB + 3.11, Z0 + VZ + .56);
stop('B', 'cP', liftDoor(z, X0, YB, Z0 + VZ, 0));
for (const s of [-1, 1]) { add(Lt, new RoundedBoxGeometry(.34, .16, .32, 3, .03).translate(X0 + s * 1.75, YB + 1.72, Z0 + VZ + .44)); solid(X0 + s * 1.75 - .17, YB + 1.64, Z0 + VZ + .3, X0 + s * 1.75 + .17, YB + 1.8, Z0 + VZ + .6);
  lantern(z, X0 + s * 1.75, YB + 1.8, Z0 + VZ + .46, 0, { power: 8 }); }

// ---------- the timber: a landing at the door, the boardwalk, the deck; weathered boards on bearers and short posts ----------
const Wd = M(z, 'weatheredWood', { color: 0xc8b49a, uv: [1, 1] }), Wk = M(z, 'weatheredWood', { color: 0x9a8670, uv: [1, 1] }); // boards silver-buff; bearers and posts darker, damp
let seed = 1; const rnd = () => (seed = Math.imul(seed, 48271) % 2147483647) / 2147483647;
const grain = (g, ax) => { const p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv, ou = rnd() * 7, ov = rnd() * 7; // UVs in metres, the grain along local axis ax
  for (let i = 0; i < p.count; i++) { const v = [p.getX(i), p.getY(i), p.getZ(i)], nn = [Math.abs(n.getX(i)), Math.abs(n.getY(i)), Math.abs(n.getZ(i))], f = nn.indexOf(Math.max(...nn)), o = [0, 1, 2].filter(q => q !== ax && q !== f);
    uv.setXY(i, ou + (f === ax ? v[o[0]] : v[ax]), ov + (f === ax ? v[o[1]] : v[o[0]])); } return g; };
const board = (m, L, W, T, ax, r = .006) => grain(new RoundedBoxGeometry(ax === 0 ? L : W, ax === 1 ? L : T, ax === 2 ? L : W, 2, r).toNonIndexed(), ax);
const frame = (cx, cz, ry, hw, hd, x1 = -hw, x2 = hw) => { // a platform hw x hd half sizes, boards across x, from x1 to x2 along its local x; bearers under each edge and every 1.2 m, posts at 1.6 m
  const P = (g, x, y, zz) => add(Wd, put(g, X0 + cx + x * Math.cos(ry) + zz * Math.sin(ry), y, Z0 + cz - x * Math.sin(ry) + zz * Math.cos(ry), ry), true);
  const Q = (g, x, y, zz) => add(Wk, put(g, X0 + cx + x * Math.cos(ry) + zz * Math.sin(ry), y, Z0 + cz - x * Math.sin(ry) + zz * Math.cos(ry), ry), true);
  const n = Math.round(2 * hd / .155); for (let i = 0; i < n; i++) { const zz = -hd + (i + .5) * 2 * hd / n, L = x2 - x1 - .01 * rnd(); P(board(Wd, L, .145, .045, 0).translate(0, -.0225, 0).rotateY((rnd() - .5) * .006), (x1 + x2) / 2 + (rnd() - .5) * .01, YB + (rnd() - .5) * .004, zz); }
  for (const xx of [x1 + .12, (x1 + x2) / 2, x2 - .12]) Q(board(Wk, 2 * hd, .09, .16, 2).translate(0, -.08, 0), xx, YB - .046, 0); // bearers along z
  for (const xx of [x1 + .12, (x1 + x2) / 2, x2 - .12]) for (let zz = -hd + .2; zz <= hd - .19; zz += (2 * hd - .4) / Math.max(1, Math.round((2 * hd - .4) / 1.6))) { // posts down into the sand or the water's bed
    const wx = cx + xx * Math.cos(ry) + zz * Math.sin(ry), wz = cz - xx * Math.sin(ry) + zz * Math.cos(ry), fl = sandAt(wx, wz) - .25, L = YB - .206 - fl;
    Q(board(Wk, L, .14, .14, 1, .012).translate(0, fl + L / 2 - YB, 0), xx, YB, zz); }
  turned(X0 + cx + (x1 + x2) / 2 * Math.cos(ry), Z0 + cz - (x1 + x2) / 2 * Math.sin(ry), (x2 - x1) / 2, hd, ry, -2.5, YB); };
frame(-.3, -1.5, 0, 2.2, 2.1); // the landing: 4.4 x 4.2 m, from the door's stone forward
frame(-1.1, 7.3, 0, 1.3, 6.7); // the boardwalk: 2.6 m wide, 13.4 m on to the deck, right of the axis
frame(-2.4, 16.5, 0, 3, 2.5); // the deck: 6 x 5 m at the water's edge, its left side over the shallows
for (let i = 0; i < 2; i++) { const y = YB - .17 * (i + 1), x = -5.4 - .42 * (i + .5); // two broad steps down to the beach off the deck's right side
  add(Wd, put(grain(new RoundedBoxGeometry(.42, .17, 3, 2, .008).toNonIndexed(), 2), X0 + x, y + .085, Z0 + 16.5, 0), true); solid(X0 + x - .21, -1, Z0 + 15, X0 + x + .21, y + .17, Z0 + 18); }

// ---------- benches, the rail over the water, the lantern posts ----------
const bench = (x, zc, ry) => { const P = (g, ax) => add(Wd, put(grain(g.toNonIndexed(), ax), X0 + x, YB, Z0 + zc, ry), true);
  for (let i = -1; i <= 1; i++) P(new RoundedBoxGeometry(1.5, .06, .14, 2, .012).translate(0, .43, i * .152), 0); // three seat boards
  for (const s of [-1, 1]) { P(new RoundedBoxGeometry(.1, .4, .42, 2, .015).translate(s * .58, .2, 0), 1); P(new RoundedBoxGeometry(.12, .06, .46, 2, .012).translate(s * .58, .37, 0), 2); } // trestle legs and their heads
  P(new RoundedBoxGeometry(1.06, .08, .06, 2, .012).translate(0, .14, 0), 0); // the stretcher
  solidAt(X0 + x, YB, Z0 + zc, ry, 0, .23, 0, 1.5, .46, .46); };
bench(-.5, 15.95, PI / 2); bench(-.5, 18.05, PI / 2); // by the rail, along z, facing over the water at the sunlit patch; the deck behind them stays clear, 4.7 m
const Rp = M(z, 'velvet', { color: 0x8f7a58, sheen: .25, roughness: .9 }), Ir = M(z, 'castIron', { roughness: .6 });
const post = (x, zc, h) => { add(Wk, put(grain(new RoundedBoxGeometry(.12, h, .12, 2, .015).toNonIndexed(), 1), X0 + x, YB + h / 2, Z0 + zc, 0), true); add(Ir, new THREE.BoxGeometry(.14, .012, .14).translate(X0 + x, YB + h + .006, Z0 + zc)); };
const RAIL = [[.52, 14.08], [.52, 15.7], [.52, 17.3], [.52, 18.92], [-1.25, 18.92], [-3, 18.92]]; // the deck's water side and the near end of its far side
for (const [x, zc] of RAIL) { post(x, zc, 1); solid(X0 + x - .06, YB, Z0 + zc - .06, X0 + x + .06, YB + 1, Z0 + zc + .06); }
for (let i = 0; i < RAIL.length - 1; i++) { const [ax, az] = RAIL[i], [bx, bz] = RAIL[i + 1], L = hyp(bx - ax, bz - az); // a hemp rope, three strands laid, sagging 6 cm between posts
  for (let s = 0; s < 3; s++) { const pts = []; for (let t = 0; t <= 48; t++) { const u = t / 48, a = s * 2.094 + u * L / .05 * 1.2, sag = .06 * 4 * u * (1 - u), r = .009;
      const dx = (bx - ax) / L, dz = (bz - az) / L; pts.push(new THREE.Vector3(X0 + ax + (bx - ax) * u - dz * r * Math.cos(a), YB + .86 - sag + r * Math.sin(a), Z0 + az + (bz - az) * u + dx * r * Math.cos(a))); }
    add(Rp, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 96, .0085, 6, false)); }
  solid(Math.min(ax, bx) + X0 - .05, YB, Math.min(az, bz) + Z0 - .05, Math.max(ax, bx) + X0 + .05, YB + .95, Math.max(az, bz) + Z0 + .05); }
for (const [x, zc] of [[-2.6, 2.8], [.4, 6.8], [-2.6, 10.8]]) { const fl = sandAt(x, zc) - .2, h = YB + .75 - fl; // along the boardwalk about every 4 m, alternate sides, just off its edges on the sand
  add(Wk, put(grain(new RoundedBoxGeometry(.14, h, .14, 2, .015).toNonIndexed(), 1), X0 + x, fl + h / 2, Z0 + zc, 0), true); add(Ir, new THREE.BoxGeometry(.18, .014, .18).translate(X0 + x, fl + h + .007, Z0 + zc));
  solid(X0 + x - .08, fl, Z0 + zc - .08, X0 + x + .08, fl + h, Z0 + zc + .08); lantern(z, X0 + x, fl + h + .014, Z0 + zc, 0, { power: 8 }); }
for (const [x, zc] of [RAIL[0], RAIL[3], [-5.32, 18.92]]) { if (x < -5) { post(x, zc, 1); solid(X0 + x - .06, YB, Z0 + zc - .06, X0 + x + .06, YB + 1, Z0 + zc + .06); }
  lantern(z, X0 + x, YB + 1.012, Z0 + zc, 0, { power: 8 }); } // three round the deck, on its corner posts
