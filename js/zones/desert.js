// The oasis at golden hour: open desert all round, gently rolling sand to the horizon, and in a shallow dip a spring pool ringed by date
// palms and reeds. The lift (js/zones/lift.js, stop T) opens out of a lone brushed-steel casing standing straight out of the sand 25 m
// back from the water, nothing else man-made in sight. It stands far out at x 0, z -2400, under its own sky ('oasis'): the pool lies on
// the one plane WY. Local frame: x across (+x is the left seen from the door), z forward (toward the water) from F0. The sand is one height
// function, ground(), drawn by one tiled mesh to RJ m round the pool and walked on as a flat; the rolling sand past it and the far ranges to
// the horizon are one skyOnly mesh lit in sky.js dunes(). No edge: 150 m out the picture fades into haze and you walk back in from the far
// side (the zone's wrap, js/player.js).
import * as THREE from 'three';
import { WY, zones, defZone, scene, camera } from '../core.js';
import { M, P, tileFX, noLamps } from '../mat.js';
import { flats, pools, skyOnly, add, solid, stop, onMerged, RoundedBoxGeometry } from '../build.js';
import { liftDoor } from '../props/metalwork.js';
import { datePalms, spring, rng } from '../props/garden.js';

const PI = Math.PI, AX = 0, F0 = -2401.2, DL = -14; // local z 0; the lift's doorway plane (local z), 25 m from the water's near shore
const PCZ = 18.5, PA = 12, PB = 7.5, RJ = 226, WRAP = 150; // the pool's middle (local z) and half axes; where the far mesh takes over; the walk's reach
const hs = (x, y) => { const v = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return v - Math.floor(v); };
const vn = (x, y) => { const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, u = f * f * (3 - 2 * f), w = g * g * (3 - 2 * g);
  return (hs(i, j) * (1 - u) + hs(i + 1, j) * u) * (1 - w) + (hs(i, j + 1) * (1 - u) + hs(i + 1, j + 1) * u) * w; };
const sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
// a dune across the wind, t in periods of about P metres: a long windward slope to a knife-edge crest, then a slip face of slope k (the angle
// of repose, tan .65, less where it lies on a swell's lee, so the two never sum past it) easing into its toe; H its height
const dune = (t, H, P, k = .65) => { const s = (t - Math.floor(t)) * P, Ls = Math.min(H / k, P * .45), Lw = P - Ls;
  if (s < Lw) return H * (s / Lw) ** 1.3; const u = (P - s) / Ls; return H * (u < .15 ? u * u / .3 : u - .075) / .925; };
const S3 = t => t * t * (3 - 2 * t), fb = (x, y) => .62 * vn(x, y) + .38 * vn(2.1 * x + 13.7, 2.1 * y + 5.3);
// the open desert: broad swells 100 to 200 m apart and 3 to 8 m high, soft, a little steeper downwind, carrying dunes 20 to 40 m apart and 1
// to 3 m high, the wind (toward +WU) from the sun's side so every crest splits into a lit windward face and a slip face in shade. Two families
// of slightly different spacing and heading, the higher of the two kept: where they cross the crests fork and join; their phase warped by
// slow noise so no crest runs straight, their height by more so crests fade out into flat firm pans
const WU = [.88, -.47];
// each family's phase (in periods), warped; the slip face's slope divided by how much the warp crowds the crests there, so it stays at k
const pa = (x, zl) => (x * WU[0] + zl * WU[1]) / 27 + 2.2 * (fb(x / 170 + 4, zl / 170 + 2) - .5) + .9 * (fb(x / 60 + 1, zl / 60 + 9) - .5) + .35 * (vn(x / 24 + 4, zl / 24) - .5);
const pb = (x, zl) => (x * .996 + zl * .087) / 34 + 2 * (fb(x / 190 + 6, zl / 190 + 7) - .5) + 1 * (fb(x / 70 + 8, zl / 70 + 3) - .5) + .37;
const swell = (x, zl) => { const ps = (x * WU[0] + zl * WU[1]) / 150 + .9 * (fb(x / 330 + 3, zl / 330 + 1) - .5) + 2.5, ts = ps - Math.floor(ps);
  return (3 + 5 * fb(x / 450 + 7, zl / 450 + 2)) * (ts < .7 ? S3(ts / .7) : S3((1 - ts) / .3)); };
function sea(x, zl, m = 1) { // m: all its heights scaled (the slopes of its slip faces kept)
  const sw = m * swell(x, zl), lee = m * (swell(x - WU[0], zl - WU[1]) - swell(x + WU[0], zl + WU[1])) / 2, k = Math.max(.35, .62 - Math.max(lee, 0));
  const A = pa(x, zl), B = pb(x, zl), ga = Math.hypot(pa(x + .5, zl) - pa(x - .5, zl), pa(x, zl + .5) - pa(x, zl - .5)) * 27, gb = Math.hypot(pb(x + .5, zl) - pb(x - .5, zl), pb(x, zl + .5) - pb(x, zl - .5)) * 34;
  return sw + Math.max(dune(A, m * (.7 + 2.5 * fb(x / 120 + 5, zl / 120 + 2)) * sm(.25, .6, fb(x / 65 + 2, zl / 65 + 7)), 27, k / ga),
    dune(B, m * (.5 + 1.9 * fb(x / 140 + 6, zl / 140 + 8)) * sm(.3, .65, fb(x / 80 + 9, zl / 80 + 1)), 34, k / gb));
}
// the pool's outline, metres from its edge (under 0 inside): an oval about 24 x 15 m, its shore wandering a little
const edge = (x, zl) => { const u = x / PA, w = (zl - PCZ) / PB, q = Math.hypot(u, w), a = Math.atan2(u, w); if (q < 1e-6) return -PB;
  const qq = q / (1 + .045 * Math.sin(2 * a + 1.9) + .03 * Math.sin(3 * a - .4) + .02 * Math.sin(5 * a + 2.2));
  return (qq - 1) * q / Math.max(Math.hypot(u / PA, w / PB), 1e-3); };
let NZ = PCZ - PB; while (edge(0, NZ - .01) < 0) NZ -= .01; while (edge(0, NZ) > 0) NZ += .01; // the near shore on the axis
const SUN = new THREE.Vector3(-.8203, .2079, .5327).normalize().toArray(); // sky.js oasis
// the sand with no door: the dip's level floor; round it, from 16 m out, a gentle rise of 1.4 m to the open desert (sea), calmer toward the
// door and taller behind the pool (a backdrop of lit crests from the door); the door on a low rise 2 m over the water, so the pool shows from it
const ang = a => Math.atan2(Math.sin(a), Math.cos(a));
function ground0(x, zl) {
  const r = Math.hypot(x, zl - PCZ), th = Math.atan2(x, zl - PCZ);
  let h = .08 + .1 * (vn(x / 7 + 3, zl / 7) - .5) + .05 * (vn(x / 2.5, zl / 2.5 + 7) - .5);
  if (r > 16) { const lane = Math.exp(-((ang(th - PI) / .55) ** 2)) * (1 - sm(40, 85, r)), back = Math.exp(-((ang(th) / .9) ** 2)) * sm(30, 70, r) * (1 - sm(120, 170, r));
    h += 1.4 * sm(16, 50, r) + sea(x, zl, sm(18, 60, r) * (1 - .8 * lane) * (1 + .45 * back)) + 1.8 * Math.exp(-((x / 13) ** 2 + ((zl - DL) / 15) ** 2)) * sm(16, 26, r); }
  const d = edge(x, zl), sh = d >= 0 ? WY + .16 * sm(0, 1.8, d) : WY - 1.6 * sm(0, 3.4, -d), k = sm(1.4, 3.6, d); // the pool: a sand beach shelving to 1.6 m
  return sh * (1 - k) + h * k;
}
// the casing (local, round the doorway's plane DL): 2.3 m wide, 2.65 high, its front 0.3 m before the plane, its back 6.5 cm behind
const CW = 1.15, CT = 2.65, CF = .3, CK = -.015, CBK = -.065, Y0 = ground0(0, DL + .6);
// the sand: level round the casing so its sill is the sand's height, a little drifted against its foot (none before the opening) with a
// short tail in its lee
function ground(x, zl) {
  const h = ground0(x, zl), dC = Math.hypot(Math.max(Math.abs(x) - CW, 0), Math.max(DL + CBK - zl, zl - DL - CF, 0)); if (dC > 5) return h;
  const open = (1 - sm(.62, 1, Math.abs(x))) * sm(DL - .2, DL + .15, zl), u = (x * .9 + (zl - DL) * .44) / 1.004, v = (-x * .44 + (zl - DL) * .9) / 1.004;
  const drift = .15 * (1 - sm(0, .55 + .35 * vn(x * 2.3, zl * 2.3), dC)) + .07 * sm(.8, 1.6, u) * (1 - sm(1.6, 4.5, u)) * Math.exp(-((v / 1.4) ** 2));
  return Y0 + (h - Y0) * sm(1.5, 5, dC) + drift * (1 - open);
}
defZone('dA', { music: 'pool', step: 'gravel', amb: { wind: .3, water: .1 }, sky: 'oasis', grp: 'dA', curve: 'neutral', lampBase: 'neutral', white: 0, k: 1.6, exp: .4, fog: [.95, .72, .5, .0012], bloom: .06,
  shaft: 0, hum: 0, water: 1, air: 1, wet: .2, box: [AX - 172, F0 + PCZ - 172, AX + 172, F0 + PCZ + 172], probe: [AX, 2.5, F0 + 4], band: -99, bandCol: [1, 1, 1], shimmer: .25, caus: 1,
  wrap: [AX, F0 + PCZ, WRAP, 135] }); // js/player.js: past 150 m from the pool's middle, a fade to haze and back in 135 m out the far side
const z = zones.dA;
flats.push([AX - 172, F0 + PCZ - 172, AX + 172, F0 + PCZ + 172, (x, zz) => ground(x - AX, zz - F0)]);

// ---------- the sand: square tiles 48 m on a side (culled one by one), a vertex every 0.5 m wherever you can stand, 1.5 m past 172 m
// (skirted, so no crack shows where the two meet), cut round at RJ. Normals from the height grid itself, so tiles meet without a seam.
// Its UVs (metres) turned to the wind (the ripples run across it), bent by three scales of slow noise so the 2 m ripple set wanders in
// direction and spacing and never shows its tile, and by the height itself, so the ripples swing round a dune's flanks as real ones do.
// The pool's pictures (water.js mirror and lens) draw a copy at a 2 to 4 m step of each tile away from the pool, the eye only the fine one.
const Sd = tileFX(M(z, 'sand', { vertexColors: true, macro: .25, grime: 0 }), z); Sd.color.setRGB(1.64, 1.28, .62); // the pool's light falls on it (water.js); desert sand, golden ochre, never cream
const ruv = (x, zl) => [x + 2.2 * (vn(x / 17 + 5, zl / 17) - .5) + .8 * (vn(x / 5.5 + 9, zl / 5.5 + 2) - .5) + .25 * (vn(x / 1.9, zl / 1.9 + 4) - .5),
  zl + 2.6 * (vn(x / 14 + 1, zl / 14 + 6) - .5) + .9 * (vn(x / 4.5 + 3, zl / 4.5 + 8) - .5) + .3 * (vn(x / 1.7 + 6, zl / 1.7) - .5)];
const sandMeshes = [], TS = 48, eye = c => c === camera || !!c.userData.portal;
function tile(x0, z0, st, coarse) {
  const n = Math.round(TS / st), N = n + 3, hg = new Float32Array(N * N);
  for (let i = 0; i < N; i++) for (let k = 0; k < N; k++) hg[i * N + k] = ground(x0 + (k - 1) * st, z0 + (i - 1) * st);
  const nv = (n + 1) ** 2, pos = new Float32Array(nv * 3), nrm = new Float32Array(nv * 3), col = new Float32Array(nv * 3), uv = new Float32Array(nv * 2), far = new Uint8Array(nv), idx = [];
  for (let i = 0; i <= n; i++) for (let k = 0; k <= n; k++) { const v = i * (n + 1) + k, c = (i + 1) * N + k + 1; let x = x0 + k * st, zl = z0 + i * st, y = hg[c];
    const r = Math.hypot(x, zl - PCZ); if (r > RJ) { far[v] = 1; x *= RJ / r; zl = PCZ + (zl - PCZ) * RJ / r; y = ground(x, zl); } // past the cut: onto its circle
    const nx = -(hg[c + 1] - hg[c - 1]) / (2 * st), nz = -(hg[c + N] - hg[c - N]) / (2 * st), l = Math.hypot(nx, 1, nz), dd = edge(x, zl);
    pos.set([AX + x, y, F0 + zl], v * 3); nrm.set([nx / l, 1 / l, nz / l], v * 3); uv.set(ruv(zl * WU[0] - x * WU[1], x * WU[0] + zl * WU[1] + .6 * y), v * 2);
    // damp sand darker in a band above the water; the faces turned full to the low sun a little deeper ochre, so they glow gold at the
    // top of the curve instead of clipping to cream
    const damp = .28 * sm(-.5, .05, dd) * (1 - sm(.3, 1.8, dd)), f = sm(.25, .85, (nx * SUN[0] + SUN[1] + nz * SUN[2]) / l);
    const lee = sm(.12, -.25, (nx * SUN[0] + SUN[1] + nz * SUN[2]) / l); // the faces turned from the sun a dusty violet-rose, as the sky lights them
    col.set([(1 - damp) * (1 - .4 * f) * (1 + .06 * lee), (1 - damp * 1.1) * (1 - .45 * f) * (1 - .07 * lee), (1 - damp * 1.25) * (1 - .56 * f) * (1 + .02 * lee)], v * 3); }
  for (let i = 0; i < n; i++) for (let k = 0; k < n; k++) { const a = i * (n + 1) + k, b = a + 1, c = a + n + 1, e = c + 1; if (far[a] && far[b] && far[c] && far[e]) continue; idx.push(a, c, b, b, c, e); }
  let P = [...pos], Nn = [...nrm], C = [...col], U = [...uv];
  if (coarse) { const ring = []; for (let k = 0; k < n; k++) ring.push(k); for (let i = 0; i < n; i++) ring.push(i * (n + 1) + n); for (let k = n; k > 0; k--) ring.push(n * (n + 1) + k); for (let i = n; i > 0; i--) ring.push(i * (n + 1));
    const b0 = P.length / 3; ring.forEach(v => { P.push(pos[v * 3], pos[v * 3 + 1] - .6, pos[v * 3 + 2]); Nn.push(nrm[v * 3], nrm[v * 3 + 1], nrm[v * 3 + 2]); C.push(col[v * 3], col[v * 3 + 1], col[v * 3 + 2]); U.push(uv[v * 2], uv[v * 2 + 1]); });
    ring.forEach((v, j) => { const w = ring[(j + 1) % ring.length], bv = b0 + j, bw = b0 + (j + 1) % ring.length; idx.push(v, bv, w, w, bv, bw, v, w, bv, w, bw, bv); }); } // both ways round
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(Nn, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(idx); g.computeBoundingSphere();
  const m = new THREE.Mesh(g, Sd); m.receiveShadow = true; scene.add(m); sandMeshes.push(m); return m; }
for (let ti = -5; ti < 5; ti++) for (let tk = -5; tk < 5; tk++) {
  const x0 = ti * TS, z0 = PCZ + tk * TS, dmin = Math.hypot(Math.max(x0, -x0 - TS, 0), Math.max(z0 - PCZ, PCZ - z0 - TS, 0)); if (dmin > RJ) continue;
  const m = tile(x0, z0, dmin > 172 ? 1.5 : .5, dmin > 172); m.castShadow = true; if (dmin < 30) continue; // the pool's own tiles: in its pictures as they are
  const c = tile(x0, z0, dmin > 100 ? 4 : 2, true); // the eye draws the fine tile, the pool's pictures the coarse (a zero draw range otherwise, the fine one whole again after: shadow maps call neither hook)
  m.onBeforeRender = (r, s, cam, g) => g.setDrawRange(0, eye(cam) ? Infinity : 0); m.onAfterRender = (r, s, cam, g) => g.setDrawRange(0, Infinity); c.onBeforeRender = (r, s, cam, g) => g.setDrawRange(0, eye(cam) ? 0 : Infinity); }
onMerged(() => { const own = scene.children.find(c => c.userData.zone === z.id && c.isMesh && !sandMeshes.includes(c)); if (own) for (const m of sandMeshes) { m.layers.mask = own.layers.mask; m.userData.zone = z.id; } });
pools.push([AX - PA - .8, F0 + PCZ - PB - .8, AX + PA + .8, F0 + PCZ + PB + .8, WY - 1.62, 'dA', ['dA']]);

// ---------- the lift's doorway, alone in the sand: a slim brushed-steel casing round the doors, its front one piece folded round the
// opening (its edges softly rounded), a plain back panel of two sheets meeting in one seam; 30 cm of it under the sand ----------
const St = M(z, 'brushedSteel', { color: 0xc9c8c4, roughness: .2 }), BV = .006, DZ = F0 + DL;
{ const s = new THREE.Shape(), o = CW - BV; s.moveTo(-o, -.3); s.lineTo(o, -.3); s.lineTo(o, CT - BV); s.lineTo(-o, CT - BV); s.lineTo(-o, -.3);
  const hl = new THREE.Path(), w = .55 + BV, t = 2.25 + BV; hl.moveTo(-w, -.1); hl.lineTo(-w, t); hl.lineTo(w, t); hl.lineTo(w, -.1); hl.lineTo(-w, -.1); s.holes.push(hl);
  add(St, new THREE.ExtrudeGeometry(s, { depth: CF - CK - 2 * BV, bevelEnabled: true, bevelThickness: BV, bevelSize: BV, bevelSegments: 2, curveSegments: 1 }).translate(AX, Y0, DZ + CK + BV));
  for (const sx of [-1, 1]) add(St, new RoundedBoxGeometry(CW, CT + .3, CK - CBK - .0015, 2, BV).translate(AX + sx * CW / 2, Y0 + (CT - .3) / 2, DZ + (CK + CBK - .0015) / 2)); }
for (const sx of [-1, 1]) solid(AX + Math.min(sx * .55, sx * CW), Y0 - .3, DZ + CBK, AX + Math.max(sx * .55, sx * CW), Y0 + CT, DZ + CF);
solid(AX - .55, Y0 + 2.25, DZ + CBK, AX + .55, Y0 + CT, DZ + CF); solid(AX - .55, Y0 - .3, DZ + CBK, AX + .55, Y0 + 2.25, DZ + CK); // the head; the back, right behind the portal's plane
// its face in five sheets: a jamb either side of the opening and an outer panel past it, the head over them, their joints 3 mm dark seams;
// countersunk fixings along the outer panels and the head; a little sand blown onto the sill's front lip
{ const K = P(z, { color: 0x0b0a09, roughness: .9 }), Fx = M(z, 'brushedSteel', { color: 0xb6b4ae, roughness: .16 }), fz = DZ + CF + BV, H0 = Y0 - .02;
  for (const sx of [-1, 1]) { add(K, new THREE.PlaneGeometry(.003, 2.25 + .02).translate(AX + sx * .86, H0 + 1.135, fz + .0004));
    add(K, new THREE.PlaneGeometry(CW - .86, .003).translate(AX + sx * (.86 + CW) / 2, Y0 + 1.32, fz + .0004));
    for (const y of [.18, 1.18, 1.46, 2.12]) add(Fx, new THREE.CylinderGeometry(.0065, .0075, .003, 16).rotateX(PI / 2).translate(AX + sx * 1.04, Y0 + y, fz + .0012));
    for (const x of [.35, .78]) add(Fx, new THREE.CylinderGeometry(.0065, .0075, .003, 16).rotateX(PI / 2).translate(AX + sx * x, Y0 + 2.5, fz + .0012)); }
  add(K, new THREE.PlaneGeometry(2 * CW - .02, .003).translate(AX, Y0 + 2.25 + .02 + .001, fz + .0004)); // the head's joint over the jambs
  const bz = DZ + CBK - .0004; // the back: each sheet's joint across at 1.32 m, fixings round its edges and along the middle seam
  add(K, new THREE.PlaneGeometry(2 * CW - .02, .003).rotateY(PI).translate(AX, Y0 + 1.32, bz));
  for (const x of [-1.07, -.05, .05, 1.07]) for (const y of [.16, 1.2, 1.44, 2.5]) add(Fx, new THREE.CylinderGeometry(.0065, .0075, .003, 16).rotateX(PI / 2).translate(AX + x, Y0 + y, bz - .0008));
  const g = new THREE.PlaneGeometry(1.14, .09, 48, 6).rotateX(-PI / 2), p = g.attributes.position, R = rng(5);
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), w = p.getZ(i) / .09 + .5, e = 1 - Math.abs(x) / .57; // w 0 at the back, 1 at the lip
    p.setY(i, .004 + Math.max(0, .011 * Math.sin(w * PI) * (.35 + .65 * vn(x * 9 + 3, 2)) * Math.min(1, e * 6) - .002 * R())); }
  g.computeVertexNormals(); g.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(p.count * 3).fill(.97), 3));
  const m = new THREE.Mesh(g.translate(AX, Y0, DZ + CF - .04), Sd); m.receiveShadow = true; scene.add(m); sandMeshes.push(m); }
stop('T', 'dA', liftDoor(z, AX, Y0, DZ, 0));

// ---------- the palms: eleven date palms: two either side of the view from the door, groups on the left and far banks, the axis open ----------
const palms = [[8.4, 8.2, 8.8], [-9.3, 7.4, 10.4], // framing the view from the door
  [15.4, 13.3, 9.6], [16.8, 18.1, 7.2], [15.8, 22.9, 10.9], [12.6, 28.1, 6.6], // the left bank
  [5.8, 30.1, 9.3], [9.2, 28.6, 7.6], [-5.6, 30.9, 8.4], // the far bank, either side of the axis
  [-15.6, 15.9, 8.2], [-14.8, 23.1, 9.9]]; // the right
// ---------- the spring's growth: reeds in clusters along the far and left banks, grass tufts behind them and at some palms' feet, dry
// fronds fallen under the palms; none on the near shore, nothing solid
const reeds = [], tufts = [], fallen = [], Rs = rng(23), W = (x, zl) => [AX + x, ground(x, zl), F0 + zl];
for (const a of [-.62, -.33, .27, .5, 1.12, 1.38, -.95, .82]) { let s = 0; while (edge(s * Math.sin(a), PCZ + s * Math.cos(a)) < 0) s += .05; // the shore along a
  const n = 10 + Math.floor(Rs() * 5), tx = Math.cos(a), tz = -Math.sin(a);
  for (let i = 0; i < n; i++) { const t = (Rs() - .5) * 3, r = s + .15 + 1.4 * Rs() * Rs(), x = r * Math.sin(a) + t * tx, zl = PCZ + r * Math.cos(a) + t * tz;
    reeds.push([...W(x, zl), .75 + .55 * Rs(), Rs() * 6.28]); if (Rs() < .5) tufts.push([...W(x + Rs() - .5, zl + Rs() - .5), .6 + .4 * Rs(), Rs() * 6.28]); }
  for (let i = 0; i < 4; i++) { const t = (Rs() - .5) * 4, r = s + .9 + 1.6 * Rs(); tufts.push([...W(r * Math.sin(a) + t * tx, PCZ + r * Math.cos(a) + t * tz), .6 + .5 * Rs(), Rs() * 6.28]); } }
for (const k of [0, 1, 3, 6, 9]) { const [px, pz] = palms[k]; for (let i = 0; i < 5; i++) { const a = Rs() * 6.28, r = .55 + .6 * Rs(); tufts.push([...W(px + r * Math.sin(a), pz + r * Math.cos(a)), .5 + .4 * Rs(), Rs() * 6.28]); } }
for (const [px, pz] of palms) for (let i = 0, n = 1 + Math.floor(Rs() * 3); i < n; i++) { const a = Rs() * 6.28, r = .8 + 1.2 * Rs(), x = px + r * Math.sin(a), zl = pz + r * Math.cos(a);
  if (edge(x, zl) < 1 || edge(x + 2.9 * Math.sin(a), zl + 2.9 * Math.cos(a)) < 1) continue; // off the water's edge
  fallen.push([...W(x, zl), a + (Rs() - .5) * .6]); }
fallen.length = 0; // shortcut: the dry fronds read as flat dark patches on the sand; none until the kit gives them shape
datePalms(z, palms.map(([x, zl, H], i) => { const dx = -x, dz = PCZ - zl, d = Math.hypot(dx, dz), l = .05 + .05 * ((i * 7) % 5) / 4; return [AX + x, ground(x, zl), F0 + zl, H, dx / d * l, dz / d * l]; }), { fallen });
spring(z, reeds, tufts);

// ---------- past the cut to the horizon: the same sand sea (sea(), its swells and dunes) running on, and from RJ out ranges of greater
// dunes rising over it, crest behind crest: transverse ridges 420 m apart and 10 to 26 m high, megadunes 1.1 km apart past 700 m, and three
// star dunes on the skyline (one into the sun, one ahead past the oasis, one behind), none a wall ----------
const STARS = [[-1.05, 2500, 105, 560], [.42, 2900, 80, 470], [2.5, 2300, 90, 520]]; // bearing from the pool (0 ahead), metres out, height, reach
const big = (x, zl, r) => { const w = 1.3 * (fb(x / 900 + 7, zl / 900) - .5) + .7 * (fb(x / 260 + 2, zl / 260 + 6) - .5);
  let h = dune((x * .88 - zl * .47) / 420 + w + .3, 10 + 16 * fb(x / 700, zl / 700 + 5), 420, .6) * sm(.28, .6, fb(x / 450 + 3, zl / 450 + 9)) * sm(RJ, RJ + 280, r)
    + dune((x * .93 - zl * .37) / 1100 + .8 * w + .6, 18 + 26 * fb(x / 1600 + 9, zl / 1600), 1100, .55) * sm(700, 1600, r) * sm(.25, .6, vn(x / 2100 + 1, zl / 2100 + 4));
  for (const [a, d, H, R] of STARS) { const dx = x - d * Math.sin(a), dz = zl - PCZ - d * Math.cos(a), q = Math.hypot(dx, dz) / R; // three sharp arms, concave flanks
    if (q < 1.2) h += H * Math.max(0, 1 - q * (1 + .6 * (1 - Math.abs(Math.cos(1.5 * Math.atan2(dx, dz) + a)) ** 3))) ** 1.9; }
  return h; };
// twice: fine for the eye, a third the vertices each way for the pool's pictures (a zero draw range for the other, as the near tiles)
for (const [NA, gr, mine] of [[1536, 1.013, true], [512, 1.035, false]]) { const rings = [RJ - 4]; for (let s = RJ - 1.5; s < 3600; s = s * gr + .3) rings.push(s); rings.push(3600);
  const pos = new Float32Array(rings.length * NA * 3), idx = [];
  rings.forEach((s, r) => { for (let i = 0; i < NA; i++) { const a = 2 * PI * i / NA, x = s * Math.sin(a), zl = PCZ + s * Math.cos(a), h = ground0(x, zl) + big(x, zl, s);
    pos.set([AX + x, r === rings.length - 1 ? Math.max(h, 30) : h, F0 + zl], (r * NA + i) * 3); } });
  for (let r = 0; r < rings.length - 1; r++) for (let i = 0; i < NA; i++) { const a = r * NA + i, b = r * NA + (i + 1) % NA, c = a + NA, d = b + NA; idx.push(a, c, b, b, c, d); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial()); m.userData.sand = { box: [AX - CW, Y0 - .3, DZ + CBK, AX + CW, Y0 + CT, DZ + CF], under: true }; m.frustumCulled = false; m.onBeforeRender = (r, s, cam, g) => g.setDrawRange(0, eye(cam) === mine ? Infinity : 0); // under: behind the near sand where they overlap
  scene.add(m); skyOnly.oasis.push(m); }
noLamps(z); // no lamp reaches the oasis (it has none; the nearest are far off): its materials drop the lamps' loop (mat.js)
export { ground, edge, palms, PCZ, F0, AX, NZ, DL, Y0, WRAP };
