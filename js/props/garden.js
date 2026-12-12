// Kit: garden and seating (park and mall benches, planters with palms, potted plants, loungers, picnic tables, timber fences).
// Materials: js/tex/wood.js. Convention, the yard and the inventory: docs/props.md.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { M } from '../mat.js';
import { scene, camera, renderer } from '../core.js';
import { add, put, solidAt, round, onMerged, seeThrough, RoundedBoxGeometry } from '../build.js';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { P } from '../mat.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0);
const rng = s => () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const seed = (x, z) => Math.floor(x * 73.1 + z * 19.7 + 7);
const ss = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const lerp = (a, b, t) => a + (b - a) * t;

// A sawn timber w x h x d (along x, y, z), its arrises eased to radius r. Own UVs in metres, the grain along `ax`; each piece is
// cut from its own stretch of one of the six 150 mm boards (v 0-.9) that the wood sets hold, so no two show the same figure; the
// sawn ends go to the sets' end-grain band (v .9-1, one 100 mm end each), scaled down when the end is larger than that.
function timber(w, h, d, R, ax = 'x', r = .004) {
  const g = new RoundedBoxGeometry(w, h, d, r >= .008 ? 2 : 1, r), p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv, S = [w, h, d];
  const A = 'xyz'.indexOf(ax), [o0, o1] = [0, 1, 2].filter(k => k !== A), ou = R() * 8, ov = Math.floor(R() * 6) * .15 + .075 + 3;
  const [e0, e1] = S[o0] >= S[o1] ? [o0, o1] : [o1, o0], ek = Math.min(1, .095 / S[e0], .09 / S[e1]), eu = Math.floor(R() * 10) / 10 + .05 + 8;
  for (let i = 0; i < p.count; i++) {
    const P = [p.getX(i), p.getY(i), p.getZ(i)], N = [n.getX(i), n.getY(i), n.getZ(i)].map(Math.abs);
    if (N[A] > Math.max(N[o0], N[o1])) uv.setXY(i, P[e0] * ek + eu, P[e1] * ek + 3.95); // the end grain
    else uv.setXY(i, P[A] + ou, P[N[o0] > N[o1] ? o1 : o0] + ov);
  }
  return g;
}
// a domed carriage-bolt head (or a rivet, s 8: a screw head), facing +y
const dome = (r = .0095, s = 14) => new THREE.SphereGeometry(r, s, s > 8 ? 4 : 2, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, s > 8 ? .42 : .3, 1);
// a hex nut on its washer, axis along y, seated at y 0
const nut = (r = .0095) => [new THREE.CylinderGeometry(r * 1.6, r * 1.6, .0025, 16).translate(0, .00125, 0), new THREE.CylinderGeometry(r, r, r * .85, 6).translate(0, .0025 + r * .425, 0)];
// A tube swept along pts (Vector3[]). ring(i, L) is the cross-section at point i, [[a, b], ...] counter-clockwise, a along the
// side, b along the normal (side x tangent); L the length run so far. UVs: (L, perimeter metres), or uvf(i, L, f) with f 0..1 round.
function sweep(pts, ring, side, { loop = false, uvf = null } = {}) {
  const n = pts.length, cnt = loop ? n + 1 : n, pos = [], uv = [], idx = []; let L = 0, m = 0;
  for (let i = 0; i < cnt; i++) {
    const k = i % n, a = pts[loop ? (k - 1 + n) % n : Math.max(k - 1, 0)], b = pts[loop ? (k + 1) % n : Math.min(k + 1, n - 1)];
    const T = b.clone().sub(a).normalize(), N = V().crossVectors(side, T).normalize(), B = V().crossVectors(T, N);
    if (i) L += pts[k].distanceTo(pts[(i - 1) % n]);
    const Rg = ring(k, L); m = Rg.length; let per = 0;
    for (let j = 0; j <= m; j++) {
      const [x, y] = Rg[j % m]; if (j) per += Math.hypot(x - Rg[j - 1][0], y - Rg[j - 1][1]);
      const P = pts[k].clone().addScaledVector(B, x).addScaledVector(N, y); pos.push(P.x, P.y, P.z);
      uv.push(...(uvf ? uvf(k, L, j / m) : [L, per]));
    }
  }
  for (let i = 0; i < cnt - 1; i++) for (let j = 0; j < m; j++) { const a = i * (m + 1) + j, b = a + m + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx); g.computeVertexNormals();
  const nn = g.attributes.normal, avg = (p, q) => { const v = V(nn.getX(p) + nn.getX(q), nn.getY(p) + nn.getY(q), nn.getZ(p) + nn.getZ(q)).normalize(); nn.setXYZ(p, v.x, v.y, v.z); nn.setXYZ(q, v.x, v.y, v.z); };
  for (let i = 0; i < cnt; i++) avg(i * (m + 1), i * (m + 1) + m); // the seam round the ring
  if (loop) for (let j = 0; j <= m; j++) avg(j, (cnt - 1) * (m + 1) + j); // and where the path closes
  return g;
}
const ellipse = (a, b, m = 10) => Array.from({ length: m }, (_, j) => [a * Math.cos(2 * Math.PI * j / m), b * Math.sin(2 * Math.PI * j / m)]);
const rrect = (a, b, r, s = 3) => { const o = []; for (const [cx, cy, a0] of [[a - r, b - r, 0], [r - a, b - r, 1], [r - a, r - b, 2], [a - r, r - b, 3]]) for (let k = 0; k <= s; k++) { const t = (a0 + k / s) * Math.PI / 2; o.push([cx + r * Math.cos(t), cy + r * Math.sin(t)]); } return o; };
const lathe = (prof, seg = 64) => new THREE.LatheGeometry(prof.map(([r, y]) => new THREE.Vector2(r, y)), seg);

// ---- park bench: five seat slats and three back slats of varnished hardwood, carriage-bolted to the lugs of two sand-cast iron
// ends (legs, seat rail, raked back upright and arm in one casting, a window under the arm). 1.8 m, seat at 0.465 m.
const BACK = Math.atan(.217); // the back upright's rake: 12 degrees
let benchEnd = null;
onMerged(() => { benchEnd?.dispose(); benchEnd = null; });
function parkBench(z, x, y, zc, ry = 0, o = {}) {
  const R = rng(seed(x, zc)), W = M(z, 'benchWood'), C = M(z, 'castIron', { color: o.iron ?? 0x1f2c25, roughness: .62 }), S = M(z, 'galvanised');
  const L = o.length ?? 1.8, xi = L / 2 - .034, Ls = 2 * xi - .004, P = g => put(g, x, y, zc, ry);
  if (!benchEnd) { // the casting's side profile (z forward, y up), extruded 22 mm with a 6 mm rounded bevel
    const s = new THREE.Shape().moveTo(.3, 0).lineTo(.2, 0).quadraticCurveTo(.205, .2, .215, .3).quadraticCurveTo(.22, .375, .14, .38).lineTo(-.12, .38)
      .quadraticCurveTo(-.19, .375, -.195, .3).quadraticCurveTo(-.2, .2, -.215, 0).lineTo(-.33, 0).quadraticCurveTo(-.3, .2, -.285, .4)
      .quadraticCurveTo(-.33, .62, -.37, .86).quadraticCurveTo(-.378, .925, -.33, .905).lineTo(-.31, .89).lineTo(-.269, .7).lineTo(.24, .7)
      .quadraticCurveTo(.312, .7, .306, .652).quadraticCurveTo(.3, .615, .27, .61).quadraticCurveTo(.262, .5, .275, .43)
      .quadraticCurveTo(.29, .4, .27, .36).quadraticCurveTo(.252, .2, .29, .03).quadraticCurveTo(.302, 0, .3, 0);
    s.holes.push(new THREE.Path().moveTo(.22, .47).lineTo(.22, .62).quadraticCurveTo(.22, .655, .185, .655).lineTo(-.225, .655)
      .quadraticCurveTo(-.255, .655, -.252, .625).lineTo(-.215, .455).quadraticCurveTo(-.21, .43, -.18, .43).lineTo(.19, .43).quadraticCurveTo(.22, .43, .22, .47));
    benchEnd = new THREE.ExtrudeGeometry(s, { depth: .022, bevelEnabled: true, bevelThickness: .006, bevelSize: .005, bevelSegments: 2, curveSegments: 7 }).translate(0, 0, -.011).rotateY(-Math.PI / 2);
  }
  const nz = Math.cos(BACK), ny = Math.sin(BACK), line = yy => -.21 - .217 * (yy - .43); // the back upright's front edge
  for (const sx of [-1, 1]) {
    add(C, P(benchEnd.clone().translate(sx * (L / 2 - .017), 0, 0)));
    add(C, P(new RoundedBoxGeometry(.04, .03, .43, 2, .006).translate(sx * (xi - .02), .415, .013))); // the seat lug, cast on
    add(C, P(new RoundedBoxGeometry(.04, .4, .03, 2, .006).rotateX(-BACK).translate(sx * (xi - .02), .67, line(.67) - nz * .016 + .003)));
  }
  for (let i = 0; i < 5; i++) { // seat slats 72 x 35, the front one with a fuller round where the knees go
    const zz = -.168 + .091 * i; add(W, P(timber(Ls, .035, .072, R, 'x', i === 4 ? .012 : .006).translate(0, .4475, zz)), true);
    for (const sx of [-1, 1]) add(S, P(dome().translate(sx * (xi - .02), .465, zz)));
  }
  for (const yb of [.53, .65, .77]) { // back slats 90 x 28, on the raked upright
    const cy = yb + ny * .0145, cz = line(yb) + nz * .0145; add(W, P(timber(Ls, .09, .028, R, 'x', .006).rotateX(-BACK).translate(0, cy, cz)), true);
    for (const sx of [-1, 1]) add(S, P(dome().rotateX(Math.PI / 2).rotateX(-BACK).translate(sx * (xi - .02), cy + ny * .014, cz + nz * .014)));
  }
  solidAt(x, y, zc, ry, 0, .4225, .014, L, .085, .46); // the seat
  solidAt(x, y, zc, ry, 0, .68, -.27, L, .43, .1); // the back
  for (const sx of [-1, 1]) solidAt(x, y, zc, ry, sx * (L / 2 - .017), .58, .02, .04, .24, .56); // the arms
}

// ---- backless mall bench: eight hardwood battens on edge over two bent rectangular-tube steel frames (a closed loop each:
// legs, top bar and floor runner), joined by a welded spine, on rubber glides. 1.8 x 0.42 m, seat at 0.45 m.
function mallBench(z, x, y, zc, ry = 0, o = {}) {
  const R = rng(seed(x, zc)), W = M(z, 'benchWood'), S = M(z, 'paintedSteel', { color: o.frame ?? 0x2e3031 }), K = M(z, 'rubber'), P = g => put(g, x, y, zc, ry);
  const L = o.length ?? 1.8, n = 8, sw = .046, gap = .008, D = n * sw + (n - 1) * gap, fx = L / 2 - .3;
  for (let i = 0; i < n; i++) {
    const zz = -D / 2 + sw / 2 + i * (sw + gap); add(W, P(timber(L, .05, sw, R, 'x', .006).translate(0, .425, zz)), true);
    for (const sx of [-1, 1]) { // a wood plug over the screw into the frame, its grain across the batten's, a hair proud
      const g = new THREE.CircleGeometry(.0048, 14).rotateX(-Math.PI / 2), pp = g.attributes.position, u = R() * 8, v = Math.floor(R() * 6) * .15 + .075 + 3;
      for (let k = 0; k < pp.count; k++) g.attributes.uv.setXY(k, pp.getZ(k) + u, pp.getX(k) + v);
      add(W, P(g.translate(sx * fx + (R() - .5) * .004, .4503, zz)), true);
    }
  }
  const loop = []; // the frame's centreline: a rounded rectangle 0.34 x 0.36 m, bends of 45 mm
  for (const [cz, cy, a0] of [[.125, .345, 0], [-.125, .345, 1], [-.125, .063, 2], [.125, .063, 3]]) for (let k = 0; k <= 6; k++) { const t = (a0 + k / 6) * Math.PI / 2; loop.push([cz + .045 * Math.cos(t), cy + .045 * Math.sin(t)]); }
  const prof = rrect(.02, .01, .005); // 40 x 20 tube, powder-coated
  for (const sx of [-1, 1]) {
    add(S, P(sweep(loop.map(([zz, yy]) => V(sx * fx, yy, zz)), () => prof, V(1, 0, 0), { loop: true })), true);
    for (const zz of [-.13, .13]) add(K, P(new THREE.CylinderGeometry(.017, .02, .008, 16).translate(sx * fx, .004, zz)));
  }
  add(S, P(timber(2 * fx - .05, .03, .05, R, 'x', .005).translate(0, .385, 0)), true); // the spine, welded between the frames
  solidAt(x, y, zc, ry, 0, .425, 0, L, .05, D);
}

// ---- a palm frond: a curved, tapering rachis (bare petiole for its first 30%), then folded leaflets in sub-opposite pairs, longest
// at mid-length, held up in a shallow V, drooping under their own weight. Adds to the leaf material; ~1.8k triangles at full size.
// base: Vector3, az: compass of its plane, el: elevation at the base, bend: how far it arches over (rad), len: m, R: random.
const _hz = V(), _h = V(), _p = V(), _sd = V(), _T = V(), _Sd = V(), _N = V(), _Pp = V(), _D = V(), _Wv = V(), _Nl = V(), _c = V(), _wv = V(), _nl = V();
function frond(Lf, P, base, az, el, bend, len, R, o = {}) {
  const sc = o.scale ?? 1, nPt = 22, twist = (R() - .5) * .3, pts = [];
  _hz.set(Math.sin(az), 0, Math.cos(az)); _p.copy(base);
  for (let i = 0; i < nPt; i++) { pts.push(_p.clone()); const s = i / (nPt - 1), th = el - bend * Math.pow(s, 1.4); _h.copy(_hz).applyAxisAngle(UP, twist * s);
    _p.addScaledVector(_h, Math.cos(th) * len / (nPt - 1)).addScaledVector(UP, Math.sin(th) * len / (nPt - 1)); }
  const midV = (Math.floor(R() * 12) + .5) / 24; _sd.crossVectors(_hz, UP).normalize();
  const put2 = o.add ?? add; // o.add: collect the geometry instead (an instanced crown, datePalms)
  put2(Lf, P(sweep(pts, i => { const s = i / (nPt - 1), w = sc * lerp(.05, .006, Math.pow(s, .6)) * (1 + (o.flare ?? 1.6) * (1 - ss(0, .12, s))); return ellipse(w / 2, w * .32, 7); }, _sd,
    { uvf: (i, L, f) => [L, midV + f * .002] })), true); // the rachis takes the colour of a leaflet's midrib
  const pos = [], uv = [], idx = [], s0 = o.bare ?? .3, step = (o.pitch ?? .042) / len, e = o.vee ?? .5, age = o.age ?? .5, nk = o.nk ?? 6;
  for (let s = s0, side2 = 1; s < .985; s += step / 2, side2 = -side2) {
    const fi = s * (nPt - 1), i0 = Math.floor(fi), iPrev = i0 > 0 ? i0 - 1 : 0, iNext = i0 + 1 < nPt ? i0 + 1 : nPt - 1;
    _T.subVectors(pts[iNext], pts[iPrev]).normalize(); _Sd.crossVectors(_T, UP).normalize(); _N.crossVectors(_Sd, _T);
    _Pp.copy(pts[i0]).lerp(pts[iNext], fi - i0);
    const q = (s - s0) / (1 - s0), ll = sc * (.14 + .46 * Math.sin(Math.PI * Math.pow(q, .65))) * (.85 + .3 * R()), W = sc * .034 * (o.wide ?? 1) * (.8 + .4 * R());
    const A = lerp(o.fwd0 ?? .95, o.fwd1 ?? .5, q) + (R() - .5) * .2, ee = e + (R() - .5) * .25, dr = ll * (o.droop ?? .3) * (.7 + .6 * R());
    _D.copy(_T).multiplyScalar(Math.cos(A)).addScaledVector(_Sd, side2 * Math.sin(A)).multiplyScalar(Math.cos(ee)).addScaledVector(_N, Math.sin(ee)).normalize();
    _Wv.crossVectors(_D, _N).normalize(); _Nl.crossVectors(_Wv, _D).normalize(); if (_Nl.dot(_N) < 0) _Nl.negate();
    // which leaflet of the palmLeaf set: rows 0-3 yellower (old fronds, the young tips of a frond), 8-11 deep green; rows 3, 7, 11
    // dry toward the tip, so a dry one is placed with its tip at u .985 of the set (wood.js)
    const dryTip = ll < .43 && R() < .02 + .5 * age * age, gs = .55 * age + .45 * q + .3 * (R() - .5), grp = gs > .7 ? 0 : gs > .38 ? 1 : 2;
    const li = grp * 4 + (dryTip ? 3 : Math.floor(R() * 3)), ou = dryTip ? .4925 - ll + 2 : R() * 4, b0 = pos.length / 3;
    const fold = .48 + .2 * R(), tw = (R() - .5) * 1.1, curl = (R() - .5) * .25 * ll; // folded along the midrib, twisting and swept a little sideways
    const v0 = (li + .01) / 24, v1 = (li + .5) / 24, v2 = (li + .99) / 24;
    for (let k = 0; k <= nk; k++) {
      const t = k / nk, hw = W / 2 * Math.min(1, .45 + 3.7 * t) * Math.pow(1 - t, .55);
      _c.copy(_Pp).addScaledVector(_D, ll * t).addScaledVector(UP, -dr * t * t).addScaledVector(_Wv, curl * t * t);
      _wv.copy(_Wv).applyAxisAngle(_D, tw * t); _nl.copy(_Nl).applyAxisAngle(_D, tw * t);
      const fk = fold * (1 - .4 * t), cw = hw * Math.cos(fk), sn = hw * Math.sin(fk), u0 = ll * t + ou;
      pos.push(_c.x - _wv.x * cw + _nl.x * sn, _c.y - _wv.y * cw + _nl.y * sn, _c.z - _wv.z * cw + _nl.z * sn,
        _c.x, _c.y, _c.z,
        _c.x + _wv.x * cw + _nl.x * sn, _c.y + _wv.y * cw + _nl.y * sn, _c.z + _wv.z * cw + _nl.z * sn);
      uv.push(u0, v0, u0, v1, u0, v2);
    }
    for (let k = 0; k < nk; k++) for (let a = 0; a < 2; a++) { const v = b0 + k * 3 + a; idx.push(v, v + 3, v + 1, v + 1, v + 3, v + 4); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx); g.computeVertexNormals(); put2(Lf, P(g), true);
}

// The leaf-scar ring profile the palmTrunk set draws (wood.js), so the stem's silhouette carries the same rings: groove, lip, swell.
const trunkRing = (u, v) => { const rv = v * 24 + .7 * Math.sin(6.2832 * 2 * v + .7) + .25 * Math.sin(6.2832 * 5 * v + 2.1) + .15 * Math.sin(6.2832 * u + 1.3);
  const ri = ((Math.floor(rv) % 24) + 24) % 24, f = rv - Math.floor(rv), dep = .55 + .45 * Math.sin(ri * 2.39 + 1), gw = .09 + .05 * Math.sin(ri * 1.7), lip = .6 + .4 * Math.cos(ri * 3.1);
  return dep * (-1.8 * (1 - ss(0, gw, Math.abs(f - .15))) + 1.6 * lip * ss(.2, .3, f) * (1 - ss(.36, .67, f)) + .8 * Math.sin(Math.PI * f) ** 2); };

// ---- round planter with a palm: a cast terrazzo bowl with a rolled rim, bark mulch, and a palm: a ringed stem with a flared foot,
// leaning a few degrees and curving back, a skirt of cut-off old frond bases under a crown of a dozen fronds.
function palmPlanter(z, x, y, zc, ry = 0, o = {}) {
  const R = rng(seed(x, zc)), Pm = M(z, o.planter ?? 'terrazzo', { tri: 1, ...(o.planterColor ? { color: o.planterColor } : {}) }), So = M(z, 'mulch');
  const Tm = M(z, 'palmTrunk'), Ts = M(z, 'palmTrunk', { color: 0x9c7a5c }), Lf = M(z, 'palmLeaf'), P = g => put(g, x, y, zc, ry), rad = o.radius ?? .66, h = o.height ?? .5;
  add(Pm, P(lathe([[rad - .03, 0], [rad - .005, .006], [rad, .03], [rad + .006, h - .045], [rad + .02, h - .02], [rad + .022, h - .005], [rad + .012, h + .012], [rad - .005, h + .02],
    [rad - .045, h + .02], [rad - .062, h + .008], [rad - .066, h - .01], [rad - .07, h - .08]])));
  const soil = lathe([[rad - .07, h - .075], [rad - .2, h - .06], [rad * .4, h - .045], [rad * .15, h - .035], [0, h - .03]], 48), sp = soil.attributes.position;
  for (let i = 0; i < sp.count; i++) { const sx = sp.getX(i), sz = sp.getZ(i), rr = Math.hypot(sx, sz); if (rr < rad - .08) sp.setY(i, sp.getY(i) + .008 * (Math.sin(sx * 23 + 1) * Math.sin(sz * 19) + .5 * Math.sin(sx * 41 - sz * 37))); }
  soil.computeVertexNormals(); add(So, P(soil));
  // the stem
  const H = o.trunk ?? 3.1, az = o.lean ?? R() * 6.28, lx = Math.sin(az), lz = Math.cos(az), N = Math.round(H / .012), pts = [];
  for (let i = 0; i <= N; i++) { const t = i / N, off = H * (.06 * t + .03 * Math.sin(Math.PI * t)) - H * .05 * t * t; pts.push(V(off * lx, h - .05 + H * t, off * lz)); }
  const Lt = []; { let L = 0; for (let i = 0; i <= N; i++) { if (i) L += pts[i].distanceTo(pts[i - 1]); Lt.push(L); } }
  // the silhouette carries the rings (3.5 mm deep at the most) and the stem is not quite round: flatter on one side, lumpy
  add(Tm, P(sweep(pts, i => { const t = i / N, r0 = .132 + .065 * Math.pow(1 - t, 5) + .014 * ss(.92, 1, t), dm = .0035 * (1 - .8 * ss(.9, 1, t));
    return Array.from({ length: 28 }, (_, j) => { const u = j / 28, r = r0 * (1 + .025 * Math.cos(2 * u * 6.2832 + 3 * t) + .012 * Math.sin(3 * u * 6.2832 + 7 * t)) + dm * trunkRing(u, Lt[i]);
      return [r * Math.cos(u * 6.2832), r * Math.sin(u * 6.2832)]; }); },
    V(1, 0, 0), { uvf: (i, L, f) => [f, L] })), true);
  const top = pts[N], Tt = top.clone().sub(pts[N - 4]).normalize();
  for (let k = 0; k < 26; k++) { // the old frond bases, sawn off, in three staggered rows under the crown: each a curved sheath that
    // grows out of the stem thin and narrow and widens to its cut, wrapping round the stem, its sawn end capped with a small round
    const a = k * 2.39996 + R() * .3, rd = V(Math.sin(a), 0, Math.cos(a)), sd = V().crossVectors(rd, UP).normalize(), yy = -.03 - .07 * (k % 3) - .03 * R();
    const el = 1. + .4 * R(), ln = .1 + .09 * R(), wA = .06 + .03 * R(), d = rd.clone().multiplyScalar(Math.cos(el)).addScaledVector(UP, Math.sin(el));
    const root = top.clone().addScaledVector(Tt, yy - ln * Math.sin(el)).addScaledVector(rd, .12), ou = R() * 3, ov = R() * 3;
    const sp2 = [0, .25, .5, .75, 1].map(t => root.clone().addScaledVector(d, ln * t).addScaledVector(rd, .006 * Math.sin(Math.PI * t))), e = sp2[4];
    sp2.push(e.clone().addScaledVector(d, .002), e.clone().addScaledVector(d, .003));
    const g = sweep(sp2, i => { const t = Math.min(i, 4) / 4, wd = lerp(.3, 1, ss(0, .8, t)) * (i === 5 ? .94 : i === 6 ? .04 : 1), A = wA * wd, B = (.003 + .008 * ss(0, .6, t)) * (i === 6 ? .04 : 1);
      return Array.from({ length: 12 }, (_, j) => { const c = Math.cos(j / 12 * 6.2832), s2 = Math.sin(j / 12 * 6.2832); return [A * c, B * s2 + .02 * wd * c * c]; }); },
      sd, { uvf: (i, L, f) => [f * .25 + ou, L * .5 + ov] });
    // the saw went through at a slant: the outer face shorter, the cut facing out and up, and a little skewed across
    const gp = g.attributes.position, sk = (R() - .5) * 1.2, Q = V();
    for (let v = 4 * 13; v < gp.count; v++) { Q.fromBufferAttribute(gp, v).sub(e); Q.addScaledVector(d, -1.6 * Q.dot(rd) - sk * Q.dot(sd)).add(e); gp.setXYZ(v, Q.x, Q.y, Q.z); }
    g.computeVertexNormals(); add(Ts, P(g), true);
  }
  const nf = o.fronds ?? 12;
  for (let k = 0; k < nf; k++) { // youngest (a spear, nearly upright) to oldest (low, arched right over)
    const a = k / (nf - 1), az2 = k * 2.39996 + R() * .25, rd = V(Math.sin(az2), 0, Math.cos(az2));
    const b = top.clone().addScaledVector(Tt, .06 - .12 * a).addScaledVector(rd, .03 + .05 * a);
    frond(Lf, P, b, az2, lerp(1.25, -.05, a) + (R() - .5) * .15 + (k === 0 ? .25 : 0), lerp(.45, 1.5, a) + (R() - .5) * .2, (k === 0 ? 1.5 : 2.1 + .5 * R()), R,
      k === 0 ? { fwd0: .3, fwd1: .2, vee: .9, droop: .05, age: 0 } : { droop: .2 + .25 * a, age: a });
  }
  round(x, zc, rad + .02, y, y + h + .02); // the bowl (the rim and the mulch are standable)
  round(x, zc, .16, y + h, y + h + H); // the stem
}

// ---- smaller potted plant: a moulded pot with a rolled lip, mulch, and a clump of three slender palm canes, each with a few fronds.
function pottedPlant(z, x, y, zc, ry = 0, o = {}) {
  // the pot: unglazed terracotta, matte, on a matching drip saucer; o.pot tints it
  const R = rng(seed(x, zc)), Pm = M(z, 'limestone', { color: o.pot ?? 0xc8805a, tri: 1, roughness: .85 }), So = M(z, 'mulch'), Lf = M(z, 'palmLeaf'), Tm = M(z, 'palmTrunk', { color: 0x9c7a5c }), P = g => put(g, x, y, zc, ry);
  add(Pm, P(lathe([[.13, 0], [.145, .004], [.15, .02], [.19, .345], [.198, .352], [.205, .37], [.203, .39], [.195, .4], [.18, .4], [.175, .39], [.172, .36]], 48)));
  add(Pm, P(lathe([[0, .001], [.152, .001], [.168, .004], [.177, .012], [.18, .026], [.176, .03], [.172, .027], [.168, .011], [.158, .006], [0, .006]], 48)));
  add(So, P(lathe([[.175, .345], [.1, .355], [0, .362]], 32)));
  for (let c = 0; c < 3; c++) { // a cane: tapering, ringed with nodes 40-60 mm apart, papery sheath remnants at the lowest, fronds splitting from its top
    const a = c * 2.1 + R() * .5, rd = V(Math.sin(a), 0, Math.cos(a)), hh = .45 + .3 * R(), base = rd.clone().multiplyScalar(.04).setY(.35), midV = (Math.floor(R() * 12) + .5) / 24;
    const at = hh2 => base.clone().addScaledVector(rd, .08 * (hh2 / hh) ** 2 * hh).setY(.35 + hh2), nodes = [];
    for (let s = .012 + .02 * R(); s < hh - .02; s += .04 + .02 * R()) nodes.push(s);
    const hs = [0]; for (let i = 0; i < nodes.length; i++) { const n0 = nodes[i], n1 = nodes[i + 1] ?? hh; hs.push(n0 - .004, n0, n0 + .004, (n0 + n1) / 2); } hs.push(hh);
    const rad = hv => { const t = hv / hh, nd = Math.min(...nodes.map(n => Math.abs(hv - n))); return (.0115 - .0045 * t) * (1 + .09 * Math.exp(-((nd / .0025) ** 2))); };
    add(Lf, P(sweep(hs.map(at), i => ellipse(rad(hs[i]), rad(hs[i]), 10), V(1, 0, 0), { uvf: (i, L, f) => [L * .3, midV + f * .002] })), true);
    for (const n0 of nodes.slice(0, 2)) { const r0 = rad(n0) / 1.09, ou = R() * 3; // the sheath left at a node, split and flaring
      add(Tm, P(sweep([0, .5, 1].map(t => at(n0 + .03 * t)), i => ellipse(r0 * (1.12 + .35 * i * i), r0 * (1.12 + .3 * i * i), 10), V(1, 0, 0), { uvf: (i, L, f) => [f * .08 + ou, L + ou] })), true);
    }
    for (let k = 0; k < 3; k++) { const az = a + k * 2.2 + R() * .4, ag = k / 2;
      frond(Lf, P, at(hh - .018 * k), az, lerp(1.1, .35, ag), lerp(.5, 1.3, ag), .55 + .25 * R(), R, { scale: .38, pitch: .045, bare: .22, droop: .25, vee: .45, flare: .2, age: .2 + .4 * ag }); }
  }
  round(x, zc, .2, y, y + .4);
}

// ---- poolside lounger: hardwood side rails on four legs (wheels at the head), a slatted bed and a raised slatted backrest on a strut.
function lounger(z, x, y, zc, ry = 0, o = {}) {
  const R = rng(seed(x, zc)), W = M(z, 'benchWood'), S = M(z, 'galvanised'), K = M(z, 'rubber'), H = M(z, 'brushedSteel'), P = g => put(g, x, y, zc, ry), Wd = g => add(W, P(g), true);
  for (const sx of [-1, 1]) {
    Wd(timber(.04, .11, 1.96, R, 'z', .006).translate(sx * .305, .265, 0)); // side rails, head toward -z
    Wd(timber(.045, .29, .045, R, 'y', .005).translate(sx * .26, .145, .86)); // foot legs
    Wd(timber(.045, .22, .06, R, 'y', .005).translate(sx * .26, .18, -.86)); // head legs carrying the axle
    for (const zz of [.86, -.86]) for (const yy of [.24, .29]) add(S, P(dome().rotateZ(-sx * Math.PI / 2).translate(sx * .325, yy, zz)));
    // wheels: a 40 mm rubber tyre with a rounded tread on a pressed hub, an axle nut on its washer outside
    add(K, P(lathe([[.052, -.02], [.066, -.02], [.072, -.017], [.075, -.01], [.0755, 0], [.075, .01], [.072, .017], [.066, .02], [.052, .02]], 36).rotateZ(Math.PI / 2).translate(sx * .345, .075, -.86)));
    add(S, P(lathe([[0, -.016], [.03, -.016], [.042, -.012], [.053, -.013], [.053, .013], [.042, .012], [.03, .016], [0, .016]], 24).rotateZ(Math.PI / 2).translate(sx * .345, .075, -.86)));
    for (const g of nut(.007)) add(S, P(g.rotateZ(-sx * Math.PI / 2).translate(sx * .361, .075, -.86)));
    // the backrest pivot: a stainless strap on the rail's inside, bolted through it, the backrest's rail turning on a bolt at its top
    add(H, P(new RoundedBoxGeometry(.003, .075, .04, 1, .0012).translate(sx * .2835, .3, -.245)));
    add(S, P(dome(.007, 8).rotateZ(sx * Math.PI / 2).translate(sx * .282, .325, -.245)));
    add(S, P(dome(.0085).rotateZ(-sx * Math.PI / 2).translate(sx * .325, .265, -.245)));
  }
  add(S, P(new THREE.CylinderGeometry(.008, .008, .74, 8).rotateZ(Math.PI / 2).translate(0, .075, -.86)));
  for (const zz of [-.6, .35]) Wd(timber(.57, .035, .045, R, 'x', .005).translate(0, .3, zz)); // cross bearers
  for (let i = 0; i < 14; i++) Wd(timber(.65, .02, .065, R, 'x', .005).translate(0, .33, -.215 + i * .084)); // bed slats
  const bt = .75, back = []; // backrest, built flat from its hinge toward -z, then raised
  for (const sx of [-1, 1]) back.push(timber(.035, .03, .7, R, 'z', .005).translate(sx * .27, .015, -.35));
  for (let i = 0; i < 7; i++) back.push(timber(.6, .02, .065, R, 'x', .005).translate(0, .04, -.05 - i * .093));
  for (const g of back) Wd(g.rotateX(bt).translate(0, .335, -.245));
  const ty = .335 + .45 * Math.sin(bt), tz = -.245 - .45 * Math.cos(bt), by = .32, bz = -.75, sl = Math.hypot(ty - by, tz - bz);
  for (const sx of [-1, 1]) Wd(timber(.03, sl, .035, R, 'y', .005).rotateX(Math.atan2(tz - bz, ty - by)).translate(sx * .235, (ty + by) / 2, (tz + bz) / 2)); // the strut
  solidAt(x, y, zc, ry, 0, .27, .35, .66, .14, 1.2); // the bed
  solidAt(x, y, zc, ry, 0, .45, -.62, .66, .5, .66); // under and behind the backrest
}

// ---- picnic table: five top boards and two seat boards each side on bearers, splayed legs and a brace each end, bolted; weathered.
function picnicTable(z, x, y, zc, ry = 0, o = {}) {
  const R = rng(seed(x, zc)), W = M(z, 'weatheredWood'), S = M(z, 'galvanised'), P = g => put(g, x, y, zc, ry), Wd = g => add(W, P(g), true), L = o.length ?? 1.8;
  const bxs = [-1, 1].map(sx => sx * (L / 2 - .3)), screw = (bx, yt, zz) => { for (const dz of [-.03, .03]) add(S, P(dome(.0045, 8).translate(bx + (R() - .5) * .01, yt, zz + dz))); };
  for (let i = 0; i < 5; i++) { const zz = -.304 + i * .152; Wd(timber(L, .038, .138, R, 'x', .008).translate(0, .731, zz)); for (const bx of bxs) screw(bx, .7498, zz); }
  for (const sz of [-1, 1]) for (let i = 0; i < 2; i++) { const zz = sz * (.56 + i * .128); Wd(timber(L, .038, .118, R, 'x', .008).translate(0, .431, zz)); for (const bx of bxs) screw(bx, .4498, zz); }
  const lg = Math.hypot(.24, .71), la = Math.atan2(.24, .71);
  for (const sx of [-1, 1]) {
    const bx = sx * (L / 2 - .3);
    Wd(timber(.045, .09, .72, R, 'z', .006).translate(bx, .667, 0)); // top bearer
    Wd(timber(.045, .1, 1.62, R, 'z', .006).translate(bx, .362, 0)); // seat bearer
    for (const sz of [-1, 1]) {
      Wd(timber(.045, lg, .11, R, 'y', .006).rotateX(-sz * la).translate(bx + sx * .045, .355, sz * .26)); // legs, splayed
      for (const yy of [.362, .667]) { const zz = sz * (yy < .5 ? .258 : .155); // a carriage bolt through leg and bearer, its nut inside
        add(S, P(dome(.011).rotateZ(-sx * Math.PI / 2).translate(bx + sx * .0675, yy, zz)));
        for (const g of nut(.008)) add(S, P(g.rotateZ(sx * Math.PI / 2).translate(bx - sx * .0225, yy, zz)));
      }
    }
    // the brace: from the middle of the seat bearer up and inward to the underside of the middle top board, bolted at its foot
    Wd(timber(.04, Math.hypot(.35, .3), .07, R, 'y', .006).rotateZ(sx * Math.atan2(.35, .3)).translate(bx - sx * .175, .562, 0));
    add(S, P(dome(.011).rotateZ(-sx * Math.PI / 2).translate(bx + sx * .0225, .385, 0)));
  }
  solidAt(x, y, zc, ry, 0, .7, 0, L, .1, .76); solidAt(x, y, zc, ry, 0, .4, -.62, L, .1, .26); solidAt(x, y, zc, ry, 0, .4, .62, L, .1, .26);
}

// ---- low timber post-and-rail fence along [[x, y, z], ...]: 90 mm posts at most `span` apart with pyramid caps, two rails between.
function fence(z, pts, o = {}) {
  const W = M(z, 'weatheredWood'), S = M(z, 'galvanised'), H = o.height ?? .9, span = o.span ?? 1.8;
  for (let s = 0; s < pts.length - 1; s++) {
    const [x0, y0, z0] = pts[s], [x1, , z1] = pts[s + 1], dx = x1 - x0, dz = z1 - z0, len = Math.hypot(dx, dz), ry = Math.atan2(-dz, dx), n = Math.ceil(len / span), bay = len / n;
    const R = rng(seed(x0, z0)), P = g => put(g, x0, y0, z0, ry);
    for (let i = 0; i <= n; i++) { // each post leaning its own degree or less, a weathered cap board on top, pinned through at each rail
      if (i === 0 && s > 0) continue;
      const ax = (R() - .5) * .024, az = (R() - .5) * .024, T = g => g.rotateX(ax).rotateZ(az).translate(i * bay, 0, 0);
      add(W, P(T(timber(.09, H + .1, .09, R, 'y', .012).translate(0, (H - .1) / 2, 0))), true);
      add(W, P(T(timber(.12, .024, .12, R, 'x', .008).translate(0, H + .012, 0))), true);
      for (const yy of [.32, H - .17]) for (const sz of [-1, 1]) for (const ox of [-.022, .022]) if (!(i === 0 && ox < 0 || i === n && ox > 0))
        add(S, P(T(dome(.0065, 8).rotateX(sz * Math.PI / 2).translate(ox, yy + ox * .4, sz * .045))));
    }
    // rails, their tenons run into mortises in the posts
    for (let i = 0; i < n; i++) for (const yy of [.32, H - .17]) add(W, P(timber(bay - .06, .095, .045, R, 'x', .01).translate((i + .5) * bay, yy, 0)), true);
    solidAt(x0, y0, z0, ry, len / 2, H / 2, 0, len + .09, H, .09);
  }
}

// ---- olive tree in a stone urn: a rough-hewn ovoid urn with a rolled lip, soil, and a small olive: a gnarled twisting trunk that splits
// into a few limbs and many fine twigs, an airy crown of narrow leaves, grey-green above and silvery below (each leaf its own mix).
// About 1 m of urn and 2.1 m of tree; the crown is ~2600 leaves of 2 triangles (o: height, leaves, urnColor, urnStone (its set, default travertine), dirt: the urn's, spread: each twig's leaf cloud, leaf: the leaves' size, bark, girth: the urn's width, trunk: the stems' and limbs' thickness).
function oliveUrn(z, x, y, zc, ry = 0, o = {}) {
  const R = rng(seed(x, zc) + 11), P = g => put(g, x, y, zc, ry), uh = o.urn ?? .95;
  const St = M(z, o.urnStone ?? 'travertine', { tri: 1, color: o.urnColor ?? 0xeedcbc, roughness: 1, wear: .6, dirt: o.dirt ?? .7, macro: .3, grime: .3 }), So = M(z, 'mulch'), Bk = M(z, 'weatheredWood', { color: o.bark ?? 0x8c877c, roughness: .85 });
  const LS = { macro: 0, grime: 0, detail: .1, back: 2, side: THREE.DoubleSide, fixR: o.fixR, crown: true }, Lf = o.silver ? [M(z, 'plaster', { color: 0x7d8a62, roughness: .55, ...LS }), M(z, 'plaster', { color: 0xc6ccb4, roughness: .5, ...LS }), M(z, 'plaster', { color: 0x9ba586, roughness: .55, ...LS })] // (o.silver) true olive leaves, both sides drawn (single-sided, half the crown was missing): a grey-green top in two tones, a silver underside
    : [M(z, 'palmLeaf', { color: 0xc4cba6, roughness: .6 }), M(z, 'palmLeaf', { color: 0xe8ecdc, roughness: .5 })]; // silver-green tops, silvery undersides: a light crown that the low sun lights through
  // the urn: an egg on a short foot, chiselled (each vertex pushed in by a few mm of tool marks and broad dents)
  // (o.carved) a turned urn: a moulded foot, a necked base, gadroons round the lower body, a raised band at the shoulder, a fillet and a rolled rim
  const gi = o.girth ?? 1, prof = (o.carved ? [[.25, 0], [.262, .01], [.262, .055], [.25, .066], [.205, .08], [.19, .11], [.24, .14], [.34, .24], [.405, .38], [.42, .5], [.4, .62], [.35, .74], [.3, .82], [.272, uh - .13], [.292, uh - .115], [.292, uh - .09], [.272, uh - .078], [.3, uh - .045], [.328, uh - .012], [.328, uh + .012], [.305, uh + .026], [.26, uh + .02], [.25, uh - .05]] : [[.17, 0], [.2, .015], [.21, .05], [.3, .14], [.39, .3], [.42, .46], [.4, .62], [.35, .76], [.29, .85], [.27, uh - .07], [.3, uh - .03], [.315, uh], [.3, uh + .02], [.26, uh + .015], [.25, uh - .05]]).map(([r, y]) => [r * gi, y]);
  const g = lathe(prof, 96), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const px = p.getX(i), py = p.getY(i), pz = p.getZ(i), a = Math.atan2(pz, px), r = Math.hypot(px, pz); if (r < .01) continue;
    const k = 1 - .022 * (Math.sin(a * 7 + py * 9) * Math.sin(a * 3 - py * 23) * .5 + .5) - .012 * Math.sin(a * 23 + py * 41) * Math.sin(py * 57 + a * 5) * ss(.04, .2, py) * (1 - ss(uh - .1, uh, py));
    const kc = o.carved ? 1 - .03 * (1 - Math.abs(Math.cos(a * 9))) * ss(.15, .2, py) * (1 - ss(.38, .46, py)) + .012 * ss(.6, .615, py) * (1 - ss(.645, .66, py)) : k; // gadroons, the shoulder's band; no random dents on a turned urn
    p.setX(i, px * kc); p.setZ(i, pz * kc); }
  g.computeVertexNormals(); add(St, P(g));
  add(So, P(lathe([[.26 * gi, uh - .06], [.12 * gi, uh - .045], [0, uh - .04]], 32)));
  // the tree: a trunk of two twisting stems fused, then limbs, then twigs; each a swept tube
  const H = o.height ?? 2.1, tk = o.trunk ?? 1, lean = R() * 6.28, tips = [], tube = (pts, r0, r1, sides = 9) => { const n = pts.length - 1; r0 *= tk; r1 *= tk;
    const lu = Array.from({ length: n + 1 }, () => [R() - .5, R() - .5]); // gnarled: each section its own bulge and flattening (a sine of the index made even bands)
    add(Bk, P(sweep(pts, i => { const t = i / n, r = lerp(r0, r1, t); return ellipse(r * (1 + .26 * lu[i][0]), r * (1 + .22 * lu[i][1]), sides); }, V(1, 0, 0).applyAxisAngle(UP, R() * 3), { uvf: (i, L, f) => [L, f * .3] })), true); }; // the wood's grain along the stem: fissured bark, not rings
  const grow = (a, dir, len, r0, depth) => { const pts = [a.clone()], n = depth >= 3 ? 3 : 6, d = dir.clone(); // the fine twigs, hidden in the leaves, cheaper
    for (let i = 1; i <= n; i++) { d.add(V(R() - .5, R() * .3 - .1, R() - .5).multiplyScalar(.35)).normalize(); pts.push(pts[i - 1].clone().addScaledVector(d, len / n)); }
    const r1 = r0 * (depth ? .45 : .6); tube(pts, r0, r1, depth >= 3 ? 5 : depth >= 2 ? 7 : 9); const e = pts[n];
    if (depth >= 4) { tips.push([e, d]); return; }
    const k = depth === 0 ? 3 : 2 + (R() < .5 ? 1 : 0);
    for (let j = 0; j < k; j++) { const az = j / k * 6.28 + R(), nd = d.clone().multiplyScalar(.9).add(V(Math.cos(az), .15, Math.sin(az)).multiplyScalar(.7 + .3 * depth)).normalize(); nd.y = Math.max(nd.y, .1 + .15 * (3 - depth)); nd.normalize();
      grow(e.clone().addScaledVector(d, -.01), nd, len * (depth ? .72 : .6), r1, depth + 1); } };
  const base = V(0, uh - .14, 0), up = V(Math.cos(lean) * .18, 1, Math.sin(lean) * .18).normalize(); // the stems rise out of the soil (at its surface their open ends showed as dark dashes)
  for (const s of [-1, 1]) { // the two stems, winding round each other
    const pts = []; for (let i = 0; i <= 8; i++) { const t = i / 8, a = s * 1.6 * t + lean; pts.push(base.clone().addScaledVector(up, H * .34 * t).add(V(Math.cos(a) * .035 * s, 0, Math.sin(a) * .035 * s))); }
    tube(pts, .085, .06); if (s > 0) grow(pts[8], up.clone().add(V(.3, 0, .1)).normalize(), H * .36, .05, 0); else grow(pts[8], up.clone().add(V(-.3, 0, -.15)).normalize(), H * .3, .045, 1); }
  // the leaves: narrow lances 6-10 cm in a rounded cloud round the last 35 cm of every twig, turned every way: a full crown, still broken by gaps
  const pos = [[], [], []], uvs = [[], [], []], nrm = [[], [], []], nl = o.leaves ?? 4200, per = Math.ceil(nl / tips.length), mid = V();
  for (const [e] of tips) mid.addScaledVector(e, 1 / tips.length); mid.y -= .25; // the crown's middle, a little low: its leaves are shaded as one rounded mass
  const sp0 = V(), spd = V(), spp = V(); // (o.silver) the current spray: its start, its twiglet's direction, its side
  for (const [e, d] of tips) for (let i = 0; i < per; i++) {
    let c, ax;
    if (o.silver) { const j = i % 8, ls = o.leaf ?? 1; // sprays of eight leaves in opposite pairs along a twiglet, each angled forward from it
      if (!j) { sp0.copy(e).addScaledVector(d, -R() * .3).add(V(R() - .5, R() * .8 - .35, R() - .5).multiplyScalar(o.spread ?? .46)); spd.copy(sp0).sub(mid).normalize().multiplyScalar(.7).add(V(R() - .5, R() * .5 - .35, R() - .5)).normalize(); spp.crossVectors(spd, V(R() - .5, 1, R() - .5)).normalize(); }
      c = sp0.clone().addScaledVector(spd, (j >> 1) * .028 * ls); ax = spd.clone().multiplyScalar(.75).addScaledVector(spp, j & 1 ? .65 : -.65).add(V(0, -.15 - .2 * R(), 0)).normalize();
    } else { c = e.clone().addScaledVector(d, -R() * .3).add(V(R() - .5, R() * .8 - .35, R() - .5).multiplyScalar(o.spread ?? .46)); ax = V(R() - .5, R() * .6 - .45, R() - .5).normalize(); } // a full rounded crown: each twig's cloud overlapping its neighbours'
    const on = c.clone().sub(mid).normalize();
    const L = (.06 + .04 * R()) * (o.leaf ?? 1), W = (o.silver ? .007 + .0035 * R() : .009 + .005 * R()) * (o.leaf ?? 1), sd = V().crossVectors(ax, V(R() - .5, 1, R() - .5)).normalize(); // olive leaves lances, six times as long as wide
    const a = c, b = c.clone().addScaledVector(ax, L), m1 = c.clone().addScaledVector(ax, L * .45).addScaledVector(sd, W), m2 = c.clone().addScaledVector(ax, L * .45).addScaledVector(sd, -W);
    m1.y -= .004; m2.y -= .004; // a little fold along the midrib
    const s = o.silver ? (R() < .3 ? 1 : R() < .5 ? 0 : 2) : R() < .62 ? 0 : 1, u = .3 + .2 * R(), v = (8.5 + 2 * R()) / 12; // a deep green leaflet's middle in the palm set
    if (o.silver && V().crossVectors(m1.clone().sub(a), b.clone().sub(a)).dot(on) < 0) { const t = m1.clone(); m1.copy(m2); m2.copy(t); } // drawn both sides: its front face outward, so a leaf seen through the crown from behind takes the crown's inner shade
    const fn = V().crossVectors(b.clone().sub(a), m1.clone().sub(a)).normalize(); if (fn.dot(on) < 0) fn.negate();
    const n = fn.multiplyScalar(.4).addScaledVector(on, .6).normalize(); // each leaf lit partly as its own plane, mostly as part of the crown's rounded mass (a face normal alone left a crown of random dark facets)
    for (const q of [a, m1, b, a, b, m2]) { pos[s].push(q.x, q.y, q.z); uvs[s].push(u + .02 * (q === b ? 1 : 0), v); nrm[s].push(n.x, n.y, n.z); } }
  for (const s of o.silver ? [0, 1, 2] : [0, 1]) { const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute(pos[s], 3)); lg.setAttribute('uv', new THREE.Float32BufferAttribute(uvs[s], 2)); lg.setAttribute('normal', new THREE.Float32BufferAttribute(nrm[s], 3)); add(Lf[s], P(lg), true); }
  round(x, zc, .42 * gi, y, y + uh); round(x, zc, .09, y + uh, y + uh + H * .4);
}

// ---- daybed: a low teak frame on block feet, a thick cream mattress cushion, a raked back cushion against a low back rail at the
// head (-z), a small bolster, and (o.throw) a throw folded across the foot with one end hanging over the side. Seat at .42 m.
// o.wood: the frame's colour.
function daybed(z, x, y, zc, ry = 0, o = {}) {
  const R = rng(seed(x, zc) + 5), Wd = M(z, 'hardwood', { color: o.wood ?? 0xc9a57a, roughness: .55 }), Cu = o.soft ? M(z, 'velvet', { color: 0xf4e8d4, sheen: .35, macro: .03, grime: 0 }) : M(z, 'plaster', { color: 0xf6eedf, macro: .04, grime: 0, roughness: .95 }), Th = M(z, 'loopCarpet', { color: 0xffeccc, macro: .05, grime: 0 }); // cream canvas cushions (matte, soft), a looped oatmeal throw
  const P = g => put(g, x, y, zc, ry), Wa = g => add(Wd, P(g), true), C = (m, w, h, d, r, px, py, pz, rx = 0) => add(m, P(new RoundedBoxGeometry(w, h, d, 4, r).rotateX(rx).translate(px, py, pz)));
  for (const sx of [-1, 1]) { Wa(timber(.06, .14, 2, R, 'z', .008).translate(sx * .4, .19, 0)); for (const sz of [-.93, .93]) Wa(timber(.09, .12, .09, R, 'y', .01).translate(sx * .37, .06, sz)); }
  for (const sz of [-.97, .97]) Wa(timber(.74, .14, .06, R, 'x', .008).translate(0, .19, sz));
  Wa(timber(.86, .2, .06, R, 'x', .01).translate(0, .36, -.99)); // the back rail
  if (o.soft) { const cush = (d, pz) => { const g = new RoundedBoxGeometry(.8, .2, d, 8, .09), q = g.attributes.position, cx = (R() - .5) * .3, cz = (R() - .5) * d * .4, ph = R() * 6; // (o.soft) two seat cushions, their tops crowned where they are filled, a dip where they were sat on, soft creases running from it; piping round the top
      for (let i = 0; i < q.count; i++) { const X = q.getX(i), Z = q.getZ(i), Y = q.getY(i); if (Y > .03) { const ex = 1 - (X / .4) ** 2, ez = 1 - (Z / (d / 2)) ** 2;
        q.setY(i, Y + .035 * ex * ez - .028 * Math.exp(-((X - cx) ** 2 + (Z - cz) ** 2) / .03) + .0035 * ex * ez * Math.sin(X * 31 + Z * 17 + ph) * Math.sin(Z * 23 - X * 9)); }
        if (Math.abs(Y) < .07) { const k = 1 + .025 * (1 - (Y / .07) ** 2); q.setX(i, X * k); q.setZ(i, Z * (1 + (k - 1) * .4 / d)); } } // the sides bulging
      g.computeVertexNormals(); add(Cu, P(g.translate(0, .36, pz)));
      const loop = rrect(.4 - .022, d / 2 - .022, .075, 4).map(([a, b]) => V(a, .434, b + pz)); // the piping along the top seam
      add(Cu, P(sweep(loop, () => ellipse(.0055, .0055, 6), UP, { loop: true, uvf: (i, L, f) => [L, f * .02] })), true); };
    cush(.97, -.475); cush(.97, .495); C(Cu, .42, .3, .12, .055, -.12 + .1 * (R() - .5), .62, -.42, -.35); } // and a second pillow
  else C(Cu, .8, .2, 1.94, .08, 0, .36, .01); // the mattress, thick, its edges well rounded
  C(Cu, .74, .5, .16, .07, 0, .62, -.78, -.42); // the back cushion, raked
  add(Cu, P(lathe([[0, -.33], [.05, -.33], [.078, -.325], [.088, -.31], [.092, -.25], [.094, 0], [.092, .25], [.088, .31], [.078, .325], [.05, .33], [0, .33]], 24).rotateZ(Math.PI / 2).translate(0, .52, -.62))); // the bolster, its ends gathered
  C(Cu, .46, .32, .11, .05, .1 * (R() - .5), .64, -.5, -.5); // a square pillow leant on the back cushion
  if (o.throw) { C(Th, .84, .035, .46, .015, .01, .475, .62); C(Th, .035, .33, .44, .015, .425, .32, .62); C(Th, .8, .02, .4, .01, 0, .502, .62 + .02 * R()); } // folded over the foot, one fold hanging over the side
  solidAt(x, y, zc, ry, 0, .21, 0, .86, .42, 2.04); solidAt(x, y, zc, ry, 0, .6, -.82, .8, .4, .3);
}

// ---- date palms, instanced (one InstancedMesh a shape and material for every palm in the list): list [[x, y, zc, height, leanX, leanZ]],
// 6-11 m, leaning toward (leanX, leanZ) by its length in radians. Three stems (6, 8.2, 10.4 m, stretched to the height asked): a core of
// dark woven fibre about 23 cm in radius, swollen at the foot with root nubs round it, curving a little, clad in the cut-off bases of old
// fronds (boots): each its own size and tilt, set round it in the leaves' spiral (the golden angle, 4.5 cm up each), overlapping, some
// broken low or gone, small and worn near the ground. The crown: 92-108 fronds from the spear, nearly upright, to the oldest arched
// below level, and a skirt of 16-25 dead ones hanging, each a card (the dateFrond set: real leaflets and gaps, cut out, light through
// them) arched along its rachis, folded up in a V each side, with a thin stalk for its petiole: about 110 triangles a frond.
// o.bark, o.leaf: material options.
const _T2 = V(), _S2 = V(), _N2 = V();
function frondCard(len, el, bend, vee, droop, twist) {
  const n = 12, pts = [], pos = [], uv = [], idx = [], ao = [], W = .45 * len / 4, p = V();
  for (let i = 0; i <= n; i++) { pts.push(p.clone()); const th = el - bend * Math.pow(i / n, 1.4); p.z += Math.cos(th) * len / n; p.y += Math.sin(th) * len / n; }
  const frame = s => { const f = s * n, i = Math.min(n - 1, Math.floor(f)), P = pts[i].clone().lerp(pts[i + 1], f - i);
    _T2.subVectors(pts[i + 1], pts[i]).normalize(); _S2.crossVectors(_T2, UP).normalize(); _N2.crossVectors(_S2, _T2);
    _S2.applyAxisAngle(_T2, twist * s); _N2.applyAxisAngle(_T2, twist * s); return P; };
  for (const [a, b, r0] of [[0, 6, 0], [6, 12, .5]]) { const b0 = pos.length / 3; // the base half on the set's first row, the tip half on its second
    for (let i = a; i <= b; i++) { const s = i / n, P = frame(s), wf = Math.min(1, .3 + 3.5 * Math.max(0, s - .1), .25 + 3 * (1 - s)), U = Math.min(.999, Math.max(.001, 2 * s - 2 * r0));
      for (let k = -2; k <= 2; k++) { const q = Math.sign(k), w = W * wf / 2, v2 = vee - droop * (.4 + .6 * s), Q = P.clone();
        if (k) Q.addScaledVector(_S2, q * w * Math.cos(vee)).addScaledVector(_N2, w * Math.sin(vee));
        if (Math.abs(k) === 2) Q.addScaledVector(_S2, q * w * Math.cos(v2)).addScaledVector(_N2, w * Math.sin(v2));
        pos.push(Q.x, Q.y, Q.z); uv.push(U, r0 + (.5 + k / 4 * wf) * .5); ao.push(lerp(.38, 1, ss(0, .6, s)) * (Math.abs(k) === 2 ? 1 : .9)); } }
    for (let i = 0; i < b - a; i++) for (let k = 0; k < 4; k++) { const v = b0 + i * 5 + k; idx.push(v, v + 5, v + 1, v + 1, v + 5, v + 6); } }
  const nCard = pos.length / 3;
  for (const [a, b, r0] of [[0, 6, 0], [6, 12, .5]]) { const b0 = pos.length / 3; // the rachis, its whole length: a stalk flat above, keeled below, standing proud of the leaflets' V, tapering to the tip
    for (let i = a; i <= b; i++) { const s = i / n, P = frame(s), tp = Math.pow(1 - s, .8), pb = Math.pow(1 - ss(0, .22, s), 1.5), w = (.006 + .022 * tp + .024 * pb) * len / 4, d = (.004 + .014 * tp + .02 * pb) * len / 4, U = Math.min(.999, Math.max(.001, 2 * s - 2 * r0));
      for (const [x, y] of [[1, .3], [0, 1], [-1, .3], [0, -1]]) { const Q = P.clone().addScaledVector(_S2, x * w).addScaledVector(_N2, y * d + .3 * d); pos.push(Q.x, Q.y, Q.z); uv.push(U, r0 + .25); ao.push(lerp(.45, 1, ss(0, .6, s))); } }
    for (let i = 0; i < b - a; i++) for (let k = 0; k < 4; k++) { const p = b0 + i * 4 + k, q = b0 + i * 4 + (k + 1) % 4; idx.push(p, q, p + 4, q, q + 4, p + 4); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('color', new THREE.Float32BufferAttribute(ao.flatMap(k => [k, k, k]), 3)); // the crown's own shade: a frond darker toward its base, deep in the crown
  g.setIndex(idx); g.computeVertexNormals();
  // the leaflets' normals bent further the way their face already turns, up or down: a frond's underside, seen from below, takes the
  // warm light off the sand instead of the blue sky at a grazing angle (it went blue-black)
  const nr = g.attributes.normal, fn = V();
  for (let i = 0; i < nCard; i++) { fn.fromBufferAttribute(nr, i); fn.y += .7 * Math.sign(fn.y) * Math.min(1, 3 * Math.abs(fn.y)); fn.normalize(); nr.setXYZ(i, fn.x, fn.y, fn.z); }
  return g;
}
// The same frond (frondCard's arguments, its rachis on the same curve) built leaflet by leaflet for the crowns near the eye: a rachis
// tapering from round to a keeled triangle; along it, 0.9 m of stiff yellow spines, then 2 x 60-90 leaflets (the dateLeaflet set), each a
// strip folded into a V, 2-3 cm wide and 20-45 cm long, pointed, in threes set in three planes (up, level, down), swept forward, drooping;
// shorter at the tip. age: how many have dry tips. About 3k triangles.
function frondLeaf(len, el, bend, vee, droop, twist, age, R) {
  const n = 12, pts = [], pos = [], uv = [], col = [], idx = [], p = V(), k4 = len / 4;
  for (let i = 0; i <= n; i++) { pts.push(p.clone()); const th = el - bend * Math.pow(i / n, 1.4); p.z += Math.cos(th) * len / n; p.y += Math.sin(th) * len / n; }
  const T = V(), S = V(), N = V(), frame = s => { const f = Math.min(s, 1) * n, i = Math.min(n - 1, Math.floor(f)), P = pts[i].clone().lerp(pts[i + 1], f - i);
    T.subVectors(pts[i + 1], pts[i]).normalize(); S.crossVectors(T, UP).normalize(); N.crossVectors(S, T); S.applyAxisAngle(T, twist * s); N.applyAxisAngle(T, twist * s); return P; };
  const ao = s => lerp(.62, 1, ss(0, .6, s)), vtx = (Q, u, v, k, tint) => { pos.push(Q.x, Q.y, Q.z); uv.push(u, v); col.push(k * tint[0], k * tint[1], k * tint[2]); };
  // the rachis: 6 round, its top flattening and its keel standing out past a sixth of its length; straw at its base, greener out along it
  const RS = 24, RA = [90, 30, -30, -90, -150, 150].map(d => d * Math.PI / 180), r0 = pos.length / 3;
  for (let i = 0; i <= RS; i++) { const s = i / RS, P = frame(s), tp = Math.pow(1 - s, .8), w = (.006 + .022 * tp + .024 * Math.pow(1 - ss(0, .22, s), 1.5)) * k4, tri = ss(.1, .4, s), tint = [lerp(1.12, .95, ss(0, .5, s)), lerp(1.1, 1, ss(0, .5, s)), lerp(.85, .95, ss(0, .5, s))];
    RA.forEach((a, j) => { const rr = w * (j === 0 ? lerp(1, .5, tri) : j === 3 ? lerp(1, 1.15, tri) : 1), Q = P.clone().addScaledVector(S, Math.cos(a) * rr).addScaledVector(N, Math.sin(a) * rr * .8 + .3 * w);
      vtx(Q, .05 + s * .1, .16, ao(s), tint); }); }
  for (let i = 0; i < RS; i++) for (let j = 0; j < 6; j++) { const a = r0 + i * 6 + j, b = r0 + i * 6 + (j + 1) % 6; idx.push(a, b, a + 6, b, b + 6, a + 6); }
  // a leaflet (or a spine): from P along D, its face toward Nl, folded up fold rad, half width hw, length ll, drooping dr; nk segments
  const D = V(), Wv = V(), Nl = V(), c = V(), w2 = V(), Q = V();
  const blade = (P, ll, hw, fold, dr, nk, s, row, tint) => { const b0 = pos.length / 3;
    for (let k = 0; k <= nk; k++) { const t = k / nk, w = hw * Math.min(1, .3 + 6 * t) * Math.pow(1 - t, .6);
      c.copy(P).addScaledVector(D, ll * t).addScaledVector(UP, -dr * t * t); const f = fold * (1 - .3 * t);
      for (const q of [-1, 0, 1]) { Q.copy(c); if (q) Q.addScaledVector(Wv, q * w * Math.cos(f)).addScaledVector(Nl, w * Math.sin(f)); vtx(Q, t, row * .5 + (.5 + q * .49) * .5, ao(s), tint); } }
    for (let k = 0; k < nk; k++) for (let a = 0; a < 2; a++) { const v = b0 + k * 3 + a; idx.push(v, v + 3, v + 1, v + 1, v + 3, v + 4); } };
  const aim = (s, side, fwd, up) => { const P = frame(s); D.copy(T).multiplyScalar(Math.cos(fwd)).addScaledVector(S, side * Math.sin(fwd)).multiplyScalar(Math.cos(up)).addScaledVector(N, Math.sin(up)).normalize();
    Wv.crossVectors(D, N).normalize(); Nl.crossVectors(Wv, D).normalize(); if (Nl.dot(N) < 0) Nl.negate(); return P; };
  const sB = .9 / 4, sp = .085 / len; // where the leaflets start (0.9 m of a 4 m frond); the spines' spacing
  for (let s = .3 / 4, side = 1; s < sB; s += sp / 2, side = -side) { const q = (s - .3 / 4) / (sB - .3 / 4), P = aim(s, side, .55 + .2 * (R() - .5), vee * .6);
    blade(P.addScaledVector(S, side * .012 * k4), (.05 + .08 * q + .02 * R()) * k4, .003, .2, 0, 2, s, 0, [1.7, 1.5, .85]); }
  const NL = Math.round(78 * k4);
  for (let side = -1; side <= 1; side += 2) for (let i = 0; i < NL; i++) { const q = Math.min(1, Math.max(0, (i + (side > 0 ? .5 : 0) + .35 * (R() - .5)) / NL)), s = sB + (.985 - sB) * q, g = i % 3;
    const fwd = lerp(.9, .45, q) + .14 * (g - 1) + .12 * (R() - .5), up = vee * .8 + [.5, .02, -.4][g] + .12 * (R() - .5);
    const ll = k4 * (.16 + .3 * Math.sin(Math.PI * Math.min(1, Math.pow(q, .62)) * .92 + .08)) * (.85 + .3 * R()) * (R() < .04 ? .5 + .3 * R() : 1), hw = (.011 + .004 * R()) * Math.min(1, .6 + 2 * q);
    const P = aim(s, side, fwd, up), wr = (.022 - .02 * Math.pow(1 - s, .8)) * k4; P.addScaledVector(S, side * wr * .5);
    blade(P, ll, hw, .5 + .2 * R(), ll * droop * (.35 + .3 * R()), 4, s, R() < .03 + .5 * age * age ? 1 : 0, [1, 1, 1]); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals(); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(pos.length / 3 * 2), 2));
  const nr = g.attributes.normal, fn = V(); // bent mostly up (or down): seen from below a leaflet takes the sand's warm light and the sun through it (facing out from the crown, a shaded one went black)
  for (let i = 0; i < nr.count; i++) { fn.fromBufferAttribute(nr, i); fn.y += 1.6 * (fn.y < -.05 ? -1 : 1); fn.normalize(); nr.setXYZ(i, fn.x, fn.y, fn.z); }
  return g;
}
// the near crowns' swap: a palm whose trunk stands within LF1 m of the eye draws its fronds leaf by leaf, its cards dithered out over LF0-LF1
// (vFd: 0 near, 1 far; a 4 x 4 ordered dither, which the temporal pass smooths). Their shadows in the sun's maps switch whole, palm by palm (aNear),
// as the near set changes, and those maps are drawn again then; the sand's (the oasis's own map, desert.js PS) are every crown's leaflets, always.
const LF0 = 14, LF1 = 18, uEye = { value: V(0, -1e5, 0) };
const fadeIn = (m, near, key) => { const f = m.onBeforeCompile, k = m.customProgramCacheKey;
  m.onBeforeCompile = function (s, r) { f?.call(this, s, r); s.uniforms.uEye = uEye; if (!s.vertexShader.includes('#include <begin_vertex>') || !s.fragmentShader.includes('void main() {')) throw new Error('datePalms: the shader changed');
    s.vertexShader = 'uniform vec3 uEye; varying float vFd;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>\n#ifdef USE_INSTANCING\nvFd = smoothstep(${LF0}., ${LF1}., length((modelMatrix * instanceMatrix * vec4(0., 0., 0., 1.)).xz - uEye.xz));\n#else\nvFd = 1.;\n#endif`);
    s.fragmentShader = 'varying float vFd;\n' + s.fragmentShader.replace('void main() {', `void main() { { ivec2 b = ivec2(gl_FragCoord.xy) & 3; const float BYR[16] = float[16](0., 8., 2., 10., 12., 4., 14., 6., 3., 11., 1., 9., 15., 7., 13., 5.); if (vFd ${near ? '>' : '<='} (BYR[b.x + 4 * b.y] + .5) / 16.) discard; }`); };
  m.customProgramCacheKey = () => (k ? k.call(m) : '') + key; m.needsUpdate = true; };
// a crown's shade: the sky's and sand's light warmed, as the crown's own fronds and the lit sand round it would warm it (the deep blue alone
// turned a shaded frond navy and the undersides slate): the blue drawn most of the way to its own brightness in a soft olive-warm grey.
// And the light through a leaf (mat.js leaf) taken by its true face, not its bent normal (bent up, every underside took the low sun and the
// crown went gold): only a leaflet with the sun behind it, the most when the eye looks toward the sun through it.
const warmShade = (m, tr) => { const f = m.onBeforeCompile, k = m.customProgramCacheKey; m.onBeforeCompile = function (s, r) { f?.call(this, s, r);
    const LT = 'LEAF * lLeaf * saturate(-dot(geometryNormal, directLight.direction))';
    if (!s.fragmentShader.includes('#include <lights_fragment_end>') || !s.fragmentShader.includes(LT) || !s.fragmentShader.includes('#include <lights_fragment_begin>')) throw new Error('datePalms: the shader changed');
    s.fragmentShader = 'vec3 gFaceN = vec3(0., 1., 0.);\n' + s.fragmentShader.replace(LT, `${tr.toFixed(3)} * lLeaf * saturate(-dot(gFaceN, directLight.direction)) * (.08 + 1.25 * pow(saturate(-dot(geometryViewDir, directLight.direction)), 4.))`)
      .replace('#include <lights_fragment_begin>', '{ vec3 fn = normalize(cross(dFdx(vViewPosition), dFdy(vViewPosition))); gFaceN = dot(fn, vViewPosition) < 0. ? -fn : fn; }\n#include <lights_fragment_begin>')
      .replace('#include <lights_fragment_end>', '{ float l = dot(iblIrradiance, vec3(.3, .5, .2)); iblIrradiance = mix(iblIrradiance, l * vec3(1.12, 1.04, .78), .7) * 1.6; float lr = dot(radiance, vec3(.3, .5, .2)); radiance = mix(radiance, lr * vec3(1.1, 1.02, .85), .75) * .75; } // its sheen of sky too: a grazing leaflet mirrored it teal\n#include <lights_fragment_end>'); };
  m.customProgramCacheKey = () => (k ? k.call(m) : '') + 'warm' + tr; m.needsUpdate = true; };
const nearOff = m => { const f = m.onBeforeCompile, k = m.customProgramCacheKey; // a card's shadow left out where its palm draws leaflets
  m.onBeforeCompile = function (s, r) { f?.call(this, s, r); s.vertexShader = 'attribute float aNear; varying float vNr;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvNr = aNear;');
    s.fragmentShader = 'varying float vNr;\n' + s.fragmentShader.replace('void main() {', 'void main() { if (vNr > .5) discard;'); };
  m.customProgramCacheKey = () => (k ? k.call(m) : '') + 'nearOff'; m.needsUpdate = true; };
// the boots, as the dateTrunk set draws them (js/tex/earth.js, bootField: keep the two the same): 17 round, a row every 7.5 cm, each row
// turned 17/40 of a boot (the leaves' spiral), but every boot its own: nudged a third of a boot either way, its own width, length and
// stand-out, its cut slanted its own way, one in four snapped short and one in eight gone; the spiral itself wandering up the stem.
// Periodic over 17 round and 3 m up (the set tiles there); each stem starts its own stretch of it (datePalms).
// stubH(f, y): how far the boots stand out at f of the way round and y m up: 0 deep between them, to about 1.3 at a big boot's cut
const md = (a, n) => ((a % n) + n) % n, fr = x => x - Math.floor(x);
const bh3 = (a, b, k) => { let x = fr(a * .1031), y = fr(b * .103), z = fr(k * .0973); const d = x * (z + 31.32) + y * (y + 31.32) + z * (x + 31.32); x += d; y += d; z += d; return fr((x + y) * z); }; // = the set's bh3
// y0: below it the boots worn and fallen away
function stubH(f, y, y0 = -9) {
  const yr = y / .075, uc = f * 17 + .35 * Math.sin(6.2832 * yr / 15 + 1.3) + .2 * Math.sin(6.2832 * yr / 6 + .4); let bh = 0;
  for (let j = Math.ceil(yr - 1); j <= yr + 2.9; j++) for (let ii = -1; ii <= 1; ii++) {
    const i = Math.floor(uc - j * 17 / 40 + .5) + ii, im = md(i, 17), jm = md(j, 40), r = k => bh3(im, jm, k);
    const dx = uc - j * 17 / 40 - i - .85 * (r(1) - .5), lf = .45 + 1.1 * r(4), dy = yr - j - .9 * (r(2) - .5) - 1.5 * (r(7) - .5) * dx, L = 1.7 * lf;
    const hw = (.22 + .32 * Math.min(1, Math.max(0, (dy + L) / L))) * (.5 + .95 * r(3)), ac = 1 - dx * dx / (hw * hw); if (ac <= 0 || dy <= -L) continue;
    const a = dy < 0 ? (dy + L) / L : Math.max(0, 1 - dy / .3), st = r(6), sh = (.45 + .85 * r(5)) * (st < .2 ? 0 : st < .5 ? .2 + .3 * r(8) : 1);
    bh = Math.max(bh, sh * a * Math.min(1, 2.4 * (1 - Math.sqrt(1 - ac))) * (.12 + .88 * ss(y0, y0 + .9, y + .3 * (r(9) - .5)))); }
  return bh;
}
function datePalms(z, list, o = {}) {
  const Tm = M(z, 'dateTrunk', { vertexColors: true, ...(o.bark ?? {}) }), Lf = M(z, 'dateFrond', { vertexColors: true, ...(o.leaf ?? {}) }), Ld = M(z, 'dateFrond', { vertexColors: true, roughness: .62, ...(o.leaf ?? {}) });
  const Dt = M(z, 'plaster', { color: 0x7d5530, roughness: .8, macro: 0, grime: 0, detail: .05 }), Ds = M(z, 'plaster', { color: 0x8a6a3c, roughness: .85, macro: 0, grime: 0 }); // dates (ripening, dull amber-brown, matt) and their strands
  const R = rng(o.seed ?? 31), HV = [6, 8.2, 10.4], tops = [], r0 = t => .23 + .1 * Math.pow(1 - t, 8) + .03 * ss(.85, 1, t);
  Lf.color.setRGB(.74, .92, .5); Ld.color.setRGB(2.5, 1.7, .98); // the green a warm mid-green, not the set's dusty grey-olive (the sun bleached that pale); the dead weathered tan-brown straw (paler read as cream cards)
  const curve = (H, t) => V(H * (.035 * Math.sin(Math.PI * t) - .02 * t), H * t, 0);
  // the stems: a core of fibre with the boots standing out of it (stubH), worn small near the foot, longest under the crown; rings
  // 2.5 cm apart to 2.2 m (seen at arm's length), 6 cm above; 78 round (6 to a boot: 4 showed facets)
  // each stem its own (o.own: one per palm): its girth, how far up the boots have weathered off to a grey fibre core, its boots' sizes, nudges and breaks
  const Rt = rng(17), own = o.own, trunkLod = [], trunks = (own ? list.map(e => e[3]) : HV).map((H, n) => {
    const ov = own ? 3 * Rt() : 0, gw = own ? .88 + .24 * Rt() : 1, y0 = own ? .55 + (H - 3.5) * Rt() * .5 : -9; // ov: where in the set's 3 m of boots this stem starts
    // twice: as above for an eye within LOD m, and with half the points round and rings 4 and 10 cm apart for everything else (the eye farther
    // off, the shadow maps, the pool's pictures): a quarter of the triangles, the boots' silhouette still there
    const lod = [[.015, .05, 104], [.04, .1, 52]].map(([s0, s1, NR], q) => { const ys = []; for (let y = 0; y < H - .01; y += y < 2.2 ? s0 : s1) ys.push(y); ys.push(H); const pts = ys.map(y => curve(H, y / H)); if (!q) tops.push(pts[pts.length - 1]);
    const g = sweep(pts, i => { const y = ys[i], t = y / H, D = .09 * (.25 + .75 * ss(.25, 2.2, y)) * (1 + .3 * ss(H - 2, H - .4, y) + (own ? .3 * ss(H - 2.8, H - .3, y) : 0));
      return Array.from({ length: NR }, (_, j) => { const f = j / NR, r = (r0(t) - .075 + .11 * Math.exp(-y / .28) * (1 + .25 * Math.sin(5 * f * 6.2832 + 1.7 * n))) * gw + D * stubH(f, y + ov, y0 + ov); return [r * Math.cos(f * 6.2832), r * Math.sin(f * 6.2832)]; }); },
    V(1, 0, 0), { uvf: (i, L, f) => [3 * f, ys[i] + ov] }), p = g.attributes.position, c = new Float32Array(p.count * 3);
    const tv = own ? [fr(n * .6180 + .21), fr(n * .7548 + .57)] : [.5, .5], kt = .9 + .2 * tv[0], wm = .06 * (tv[1] - .5); // each stem its own tone: lighter or darker, warmer or greyer
    for (let i = 0; i < p.count; i++) { const y = p.getY(i), w = own ? 1 - ss(y0 - .4, y0 + 1.4, y) : 0, k = (1 - .1 * w) * kt, d = own ? .12 * (1 - ss(.1, .7, y)) : 0; // sun-bleached grey low down; sand dust at the foot
      c.set([k * (1 - .14 * w + wm) + .1 * w + d * 1.1, k * (1 - .08 * w) + .08 * w + d * .85, k * (1 - wm) + .1 * w + d * .5], i * 3); }
    g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g; }); trunkLod.push(lod[1]); return lod[0]; });
  const nub = new THREE.SphereGeometry(1, 8, 5).scale(.17, .07, .075).translate(.14, 0, 0), mn = []; nub.setAttribute('color', new THREE.BufferAttribute(new Float32Array(nub.attributes.position.count * 3).fill(.9), 3));
  // a bunch of dates: a stout stalk arching out from under the crown and hanging, a broom of strands from its end, dates along them
  const dates = [], strands = []; { const Rd = rng(5), e = V(.42, -.75, 0);
    strands.push(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(V(0, 0, 0), V(.38, -.05, 0), e), 10, .016, 6));
    for (let k = 0; k < 22; k++) { const d = V(Rd() - .5, -1 - .4 * Rd(), Rd() - .5).normalize(), L = .3 + .25 * Rd(), b = e.clone().addScaledVector(d, L);
      strands.push(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(e.clone(), e.clone().addScaledVector(d, L * .5).add(V(0, .03, 0)), b), 4, .0035, 4));
      for (let m = 0; m < 6; m++) { const t = .3 + .7 * m / 5, c = e.clone().lerp(b, t).add(V((Rd() - .5) * .04, (Rd() - .5) * .02, (Rd() - .5) * .04));
        dates.push(new THREE.IcosahedronGeometry(1, 0).scale(.017 + .004 * Rd(), .025 + .005 * Rd(), .017 + .004 * Rd()).rotateX((Rd() - .5) * .6).rotateZ((Rd() - .5) * .6).translate(c.x, c.y - .018, c.z)); } } }
  const dateG = mergeGeometries(dates), strandG = mergeGeometries(strands), mdt = [];
  // the crown's fronds: 8 ages, 3 shapes each, from the spear (nearly upright) to the oldest green (arched below level), 3.3-4.5 m; and 3
  // dead ones for the skirt hanging under the crown, their leaflets still folded up
  const NC = 8, fronds = [];
  const leafy = []; // each green shape again leaflet by leaflet (frondLeaf), for the near crowns
  for (let c = 0; c < NC; c++) for (let v = 0; v < 3; v++) { const a = c / (NC - 1), Rf = rng(c * 7 + v * 131 + 5);
    const args = [(c === 0 ? 3.3 : 3.6 + .9 * Math.sin(Math.PI * Math.min(1, a * 1.15))) * (.94 + .12 * Rf()), c === 0 ? 1.4 : lerp(1.25, -.6, a) + .25 * (Rf() - .5), c === 0 ? .22 : lerp(.35, 1.25, a) * (.75 + .5 * Rf()),
      .62 - .25 * a + .1 * (Rf() - .5), .35 + .35 * a, (Rf() - .5) * .5];
    fronds.push(frondCard(...args)); leafy.push(frondLeaf(...args, a, rng(c * 11 + v * 97 + 3))); }
  for (let v = 0; v < 3; v++) fronds.push(frondCard(2.3 + .4 * v, -.8 - .14 * v, .1, .75, .45, (v - 1) * .9)); // hanging down the stem and flaring a little, leaflets half folded and curled
  const NF = fronds.length; fronds.push(frondCard(2.9, .07, .14, .06, .25, .4)); // a dry frond fallen flat on the sand (o.fallen: [x, y, z, turn])
  const mt = trunks.map(() => []), mf = fronds.map(() => []), cf = fronds.map(() => []), pf = fronds.map(() => []), up = V(0, 1, 0), X = V(1, 0, 0), Q = (ax, a) => new THREE.Quaternion().setFromAxisAngle(ax, a), col = new THREE.Color();
  list.forEach(([x, y, zc, H, lx, lz], pi) => {
    const v = own ? pi : H < 7.1 ? 0 : H < 9.3 ? 1 : 2, ln = Math.hypot(lx, lz), lean = Q(ln > 1e-6 ? V(lz / ln, 0, -lx / ln) : X, ln);
    const T = new THREE.Matrix4().compose(V(x, y - .15, zc), lean.clone().multiply(Q(up, R() * 6.2832)), V(1, own ? 1 : H / HV[v], 1)); mt[v].push(T);
    for (let i = 0; i < 22; i++) { const a = i / 22 * 6.2832 + R() * .3; mn.push(new THREE.Matrix4().compose(V(x + .24 * Math.cos(a), y - .03 - .04 * R(), zc - .24 * Math.sin(a)), Q(up, a).multiply(Q(V(0, 0, 1), -.25 - .2 * R())), V(1, 1, 1).multiplyScalar(.7 + .6 * R()))); }
    const top = tops[v].clone().applyMatrix4(T), full = own ? R() : .5, nf = own ? 78 + Math.floor(full * 56) : 112 + Math.floor(R() * 18), nd = own ? (R() < .2 ? 8 + Math.floor(R() * 8) : 30 + Math.floor(R() * 26)) : 26 + Math.floor(R() * 12), hue = R() - .5;
    const cs = own ? .8 + .4 * R() : 1, dr = own ? (R() - .35) * 2.2 : 0; // each crown its own size, fullness, droop and skirt of dead fronds
    for (let k = 0, n = 2 + Math.floor(R() * 2); k < n; k++) { const a = R() * 6.2832; // the bunches, hanging among the oldest green fronds' stalks
      mdt.push(new THREE.Matrix4().compose(top.clone().add(V(.26 * Math.cos(a), -.5 - .2 * R(), -.26 * Math.sin(a))), Q(up, a).multiply(Q(V(0, 0, 1), (R() - .5) * .3)), V(1, 1, 1).multiplyScalar(1.35 + .3 * R()))); }
    for (let k = 0; k < nf + nd; k++) { const dead = k >= nf, a = dead ? 1 : k / (nf - 1), fa = k * 2.39996 + R() * .3;
      const c = dead ? NC * 3 + Math.floor(R() * 3) : Math.min(NC - 1, Math.max(0, Math.round(a * (NC - 1) + (R() - .5) * 1.2 + dr * a))) * 3 + Math.floor(R() * 3);
      const off = V(Math.sin(fa) * (dead ? .4 : .05 + .17 * a), dead ? -.75 - 1.1 * Math.pow(R(), .7) : .25 - .95 * a, Math.cos(fa) * (dead ? .4 : .05 + .17 * a)).applyQuaternion(lean);
      pf[c].push(pi); mf[c].push(new THREE.Matrix4().compose(top.clone().add(off), lean.clone().multiply(Q(up, fa)).multiply(Q(X, (R() - .5) * (dead ? .4 : .36))), V(1, 1, 1).multiplyScalar((dead ? .9 + .2 * R() : .74 + .44 * R()) * cs * (dead ? .8 + .4 * R() : 1))));
      // the spear and young fronds in the heart darker and deeper green, the oldest green yellowing toward straw (more on some), some grey-green;
      // the dead each its own tan, grey-brown or pale straw
      const g0 = R(), k2 = (.86 + .24 * R()) * (dead ? .75 + .35 * R() : .8 + .2 * ss(0, .45, a)), yl = dead ? .3 * (R() - .5) : .05 * a * a + .04 * hue + ss(.7, 1, a) * (.12 + .3 * R() * R());
      col.setRGB(k2 * (1 + yl), k2 * (1 + .4 * yl), k2 * (1 - yl)); if (!dead && g0 < .2) col.lerp(new THREE.Color(1, 1, 1).multiplyScalar(col.r * .3 + col.g * .5 + col.b * .2), .2); cf[c].push(col.clone()); }
    round(x + lx * .9, zc + lz * .9, .36, y, y + 3.2); // the stem, leaning: round its middle over the first 3 m
  });
  for (const [x, y, zc, a] of o.fallen ?? []) { mf[NF].push(new THREE.Matrix4().compose(V(x, y + .015, zc), Q(up, a).multiply(Q(V(0, 0, 1), (R() - .5) * .3)), V(1, 1, 1).multiplyScalar(.8 + .3 * R()))); cf[NF].push(col.setRGB(1.9 + .3 * R(), 1.45 + .2 * R(), .8 + .15 * R()).clone()); }
  const meshes = [], inst = (g, m, ms, cs) => { if (!ms.length) return; const im = new THREE.InstancedMesh(g, m, ms.length); ms.forEach((M4, i) => { im.setMatrixAt(i, M4); if (cs) im.setColorAt(i, cs[i]); });
    im.castShadow = im.receiveShadow = true; if (m.userData.depth) { im.customDepthMaterial = m.userData.depth; seeThrough.push(im); } // cut-out cards: out of the AO pass's override (it would draw them whole); post.js draws them there cut out
    im.computeBoundingSphere(); scene.add(im); meshes.push(im); };
  const LOD = 11, lodPairs = []; trunks.forEach((g, i) => { if (!mt[i].length) return; inst(g, Tm, mt[i]); const fine = meshes[meshes.length - 1]; inst(trunkLod[i], Tm, mt[i]); const mid = meshes[meshes.length - 1];
    fine.castShadow = false; lodPairs.push([fine, V().setFromMatrixPosition(mt[i][0])]); // (o.own: one stem a mesh; shared stems switch by their first)
    fine.onBeforeRender = (r, sc, cam, g) => g.setDrawRange(0, cam === camera && fine.userData.near ? Infinity : 0); fine.onAfterRender = (r, sc, cam, g) => g.setDrawRange(0, Infinity);
    mid.onBeforeRender = (r, sc, cam, g) => g.setDrawRange(0, cam === camera && fine.userData.near ? 0 : Infinity); mid.onAfterRender = (r, sc, cam, g) => g.setDrawRange(0, Infinity); }); // shadow maps call neither hook: the mid level casts
  inst(nub, Tm, mn); inst(dateG, Dt, mdt); inst(strandG, Ds, mdt);
  const cards = fronds.map((g, i) => { if (i < NC * 3 && mf[i].length) g.setAttribute('aNear', new THREE.InstancedBufferAttribute(new Float32Array(mf[i].length), 1)); inst(g, i < NC * 3 ? Lf : Ld, mf[i], cf[i]); return meshes[meshes.length - 1]; });
  // the near crowns' leaflets: an instanced mesh a shape holding only the fronds of palms within LF1 + 1 m, refilled as that set changes
  const Ll = M(z, 'dateLeaflet', { vertexColors: true, ...(o.leaf ?? {}), leaf: (o.leaf?.leaf ?? .7) / 2 }); // half the cards' light through: every underside took it, sun behind or not, and the crown went gold
  Ll.color.setRGB(.66, .9, .52); // a touch cooler than the cards: the leaflets' own faces read khaki in the low sun
  warmShade(Lf, .6); warmShade(Ll, .7); warmShade(Ld, .5); fadeIn(Lf, false, 'fadeCard'); fadeIn(Lf.userData.normal, false, 'fadeCard'); nearOff(Lf.userData.depth); fadeIn(Ll, true, 'fadeLeaf'); fadeIn(Ll.userData.normal, true, 'fadeLeaf');
  const lm = leafy.map((g, c) => { if (!mf[c].length) return null; const im = new THREE.InstancedMesh(g, Ll, mf[c].length); im.count = 0; im.visible = false; im.setColorAt(0, col.setRGB(1, 1, 1));
    im.castShadow = im.receiveShadow = true; im.customDepthMaterial = Ll.userData.depth; seeThrough.push(im); scene.add(im); meshes.push(im); im.userData.psNot = true; return im; });
  // and every crown leaf by leaf for the oasis's own caster map (desert.js PS, the sand's shadows; psOnly: drawn there alone), the
  // green cards and the near set left out of it (psNot): the cards' flat picture and the folded leaflets throw different shadows, and a palm crossing LF1 switched
  // one for the other on the sand in a frame. The map is then the same wherever the eye is, drawn once.
  cards.forEach((im, c) => { if (im && c < NC * 3) im.userData.psNot = true; });
  leafy.forEach((g, c) => { if (!mf[c].length) return; const im = new THREE.InstancedMesh(g, Ll, mf[c].length); mf[c].forEach((M4, j) => im.setMatrixAt(j, M4));
    im.castShadow = false; im.customDepthMaterial = Ll.userData.depth; im.userData.psOnly = true; im.computeBoundingSphere(); meshes.push(im); }); // not in the scene: drawPS draws its own list
  const _e = V(); let mask = -1, sky = null;
  const near = () => { _e.setFromMatrixPosition(camera.matrixWorld); uEye.value.copy(_e); let m = 0; for (const [f, at] of lodPairs) f.userData.near = Math.hypot(at.x - _e.x, at.z - _e.z) < LOD;
    list.forEach(([x, , zc], i) => { if (Math.hypot(x - _e.x, zc - _e.z) < LF1 + 1) m |= 1 << i; });
    if (m === mask) return; mask = m;
    lm.forEach((im, c) => { if (!im) return; let n = 0; const an = cards[c].geometry.attributes.aNear;
      mf[c].forEach((M4, j) => { const on = m >> pf[c][j] & 1; an.array[j] = on; if (on) { im.setMatrixAt(n, M4); im.setColorAt(n, cf[c][j]); n++; } });
      an.needsUpdate = true; im.count = n; im.visible = n > 0; im.instanceMatrix.needsUpdate = true; im.instanceColor.needsUpdate = true; if (n) im.computeBoundingSphere(); });
    const redraw = k => { sky = k; k.sun.shadow.needsUpdate = k.nearSun.needsUpdate = renderer.shadowMap.needsUpdate = true; }; if (sky) redraw(sky); else import('../sky.js').then(redraw); }; // their shadows: drawn again with the new set
  onMerged(() => { const own = scene.children.find(c => c.userData.zone === z.id && c.isMesh && !c.isInstancedMesh); // drawn only from where its place is seen, as its merged meshes are
    if (own) for (const m of meshes) { m.layers.mask = own.layers.mask; m.userData.zone = z.id; }
    const was = scene.onBeforeRender; scene.onBeforeRender = function (...a) { was.apply(this, a); near(); }; });
  return meshes;
}

function yard(plot) { // the garden plot in the dev yard (js/zones/yard.js)
  const { zone, x, z } = plot;
  parkBench(zone, x + 5, 0, z + 5.5);
  mallBench(zone, x + 9, 0, z + 5.5);
  palmPlanter(zone, x + 11.5, 0, z + 3, 0, { lean: 2.2 });
  pottedPlant(zone, x + 4.5, 0, z + 2.5);
  lounger(zone, x + 8, 0, z + 2.4, Math.PI / 2);
  picnicTable(zone, x + 2, 0, z + 6);
  oliveUrn(zone, x + 12.5, 0, z + 6.5);
  daybed(zone, x + 6.5, 0, z + 6.8, Math.PI / 2, { throw: true });
  fence(zone, [[x + 4, 0, z + .7], [x + 9.4, 0, z + .7]]);
}

// A spring's growth, non-solid (you walk through it): reed clumps, grass tufts. reeds, tufts: lists of [x, y, z, scale, turn, tilt?, dry?, [across, up]?]; each three
// crossed cut-out cards of the reeds set (its left half the reeds, its right the grass), leaning out a little, each instance its own tone.
function spring(z, reeds, tufts) {
  const Md = M(z, 'reeds', { vertexColors: true }), R = rng(77), meshes = [], col = new THREE.Color();
  // eight cards a clump, each its own width, height, offset, turn and tilt, so the clump has depth and its stems stand at several heights: the
  // inner three narrow and darker (the clump's own shade), every card darker toward its foot, and two bowed far over (bent and broken stems)
  const clump = u0 => { const gs = [], Rc = rng(u0 ? 9 : 4); for (let k = 0; k < 8; k++) { const g = new THREE.PlaneGeometry(1, 1, 2, 6).translate(0, .5, 0), p = g.attributes.position, uv = g.attributes.uv, inner = k < 3, b = (k & 1 ? 1 : -1) * (k > 5 ? .45 + .2 * Rc() : .08 + .04 * k), c = new Float32Array(p.count * 3);
      for (let i = 0; i < p.count; i++) { const yy = p.getY(i), v = (inner ? .6 : 1) * (.38 + .62 * ss(0, .55, yy)); p.setZ(i, b * yy * yy + .03 * Math.sin(p.getX(i) * 5 + k)); uv.setX(i, u0 + .002 + (k & 1 ? 1 - uv.getX(i) : uv.getX(i)) * .496); c.set([v, v, v * .95], i * 3); } // each card bowed out, every other one mirrored
      g.setAttribute('color', new THREE.BufferAttribute(c, 3));
      g.scale((inner ? .35 : .5) + .5 * Rc(), k ? .45 + .65 * Rc() : 1, 1).rotateX((Rc() - .5) * .35).translate((Rc() - .5) * (inner ? .1 : .35), 0, (Rc() - .5) * (inner ? .1 : .35)).rotateY(k * Math.PI / 8 * 2.4 + .6 * Rc()); g.computeVertexNormals(); gs.push(g); } return mergeGeometries(gs); };
  for (const [list, g, wh] of [[reeds, clump(0), [1.1, 2.1]], [tufts, clump(.5), [1.1, 1]]]) { if (!list.length) continue;
    const im = new THREE.InstancedMesh(g, Md, list.length);
    // each clump leaning its own way, narrower one way than the other, a few gone dry and straw-brown among the green
    list.forEach(([x, y, zc, s, a, tl, dr, sh = [1, 1]], i) => { const la = R() * 6.2832, lt = tl ?? .2 * R() * R(), q = new THREE.Quaternion().setFromAxisAngle(V(Math.cos(la), 0, Math.sin(la)), lt).multiply(new THREE.Quaternion().setFromAxisAngle(UP, a));
      im.setMatrixAt(i, new THREE.Matrix4().compose(V(x, y - .03, zc), q, V(wh[0] * s * sh[0] * (.55 + .5 * R()), wh[1] * s * sh[1] * (.55 + .8 * R()), wh[0] * s * sh[0] * (.4 + .4 * R()))));
      const k = .85 + .3 * R(), y2 = .1 * (R() - .5), dry = R() < .15 || dr; im.setColorAt(i, dry ? col.setRGB(1.3 * k, 1.02 * k, .72 * k) : col.setRGB(k * (.94 + y2), k * 1.04, k * (.94 - y2))); }); // the dead a dull buff-brown, the green a touch greener
    im.castShadow = im.receiveShadow = true; im.customDepthMaterial = Md.userData.depth; seeThrough.push(im); im.computeBoundingSphere(); scene.add(im); meshes.push(im); }
  onMerged(() => { const own = scene.children.find(c => c.userData.zone === z.id && c.isMesh && !c.isInstancedMesh);
    if (own) for (const m of meshes) { m.layers.mask = own.layers.mask; m.userData.zone = z.id; } });
  return meshes;
}

// ---------- a lump of weathered desert sandstone, about 2 across (x, y, z within -1..1), for boulders and the rock lamps' stones: the hull of a dozen
// fracture planes at their own angles (broad flat faces, the edges between them worn round over k), roughened by noise, the bedding cut across it in
// shallow grooves (beds of slightly different tone), sand dusted into its hollows and up-facing ledges and round its foot (vertex colours: multiply the
// stone's). o: det (the sphere's subdivision), k (edge wear), bed (bed spacing in units), back (a flat back plane: a lamp's stone), hollow (a basin
// worn into its top), cracks (joints running part way across it, default 3); softer beds weather back into ledges. Returns the geometry, normals and colours set.
const rockSand = [1.13, 1.03, .86];
function rockGeo(sd, o = {}) {
  const Rn = rng(sd * 7919 + 13), P = [], k = o.k ?? .05, bed = o.bed ?? .12, hs = (a, b, c) => { const v = Math.sin(a * 12.9898 + b * 78.233 + c * 37.719 + sd * 11.31) * 43758.5453; return v - Math.floor(v); };
  const vn3 = (px, py, pz) => { const i = Math.floor(px), j = Math.floor(py), l = Math.floor(pz), f = px - i, g = py - j, h = pz - l, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g), w = h * h * (3 - 2 * h);
    const L = (a, b, t) => a + (b - a) * t, c = (di, dj, dk) => hs(i + di, j + dj, l + dk);
    return L(L(L(c(0, 0, 0), c(1, 0, 0), u), L(c(0, 1, 0), c(1, 1, 0), u), v), L(L(c(0, 0, 1), c(1, 0, 1), u), L(c(0, 1, 1), c(1, 1, 1), u), v), w); };
  const n = 7 + Math.floor(5 * Rn()), dir = () => { const y = 2 * Rn() - 1, a = 6.2832 * Rn(), r = Math.sqrt(1 - y * y); return [r * Math.cos(a), y, r * Math.sin(a)]; };
  for (let i = 0; i < n; i++) P.push([...dir(), .55 + .4 * Rn()]); // the big fracture faces
  for (let i = 0; i < 8; i++) P.push([...dir(), .74 + .18 * Rn()]); // chips off the corners
  { const tx = .7 * (Rn() - .5), tz = .7 * (Rn() - .5), l = Math.hypot(tx, 1, tz); P.push([tx / l, 1 / l, tz / l, .62 + .25 * Rn()], [0, -1, 0, .6]); } // a bed's face on top, sloping (not a lid), the foot it broke off at
  if (o.back) P.push([0, 0, -1, .55]);
  const CR = []; for (let i = 0; i < (o.cracks ?? 3); i++) { const [a, b, c] = dir(); CR.push([a, .35 * b, c, .5 * (Rn() - .5), Rn() * 9]); } // cracks: near-vertical joints across the beds, each running part way
  const soft = j => hs(j, 5, 2) > .55; // the softer beds weather back a little: ledges you can count
  const g = mergeVertices(new THREE.IcosahedronGeometry(1, o.det ?? 16).deleteAttribute('normal').deleteAttribute('uv')), p = g.attributes.position, sink = new Float32Array(p.count);
  const tilt = .25 * (Rn() - .5), ph = 10 * Rn(); // the beds a little off level
  for (let i = 0; i < p.count; i++) { const dx = p.getX(i), dy = p.getY(i), dz = p.getZ(i); let s = Math.exp(-1.3 / k);
    for (const [nx, ny, nz, h] of P) { const dn = dx * nx + dy * ny + dz * nz; if (dn > .02) s += Math.exp(-h / dn / k); }
    let t = -k * Math.log(s); if (o.back && dz < 0) t = Math.min(t, .55 / -dz); const lo = vn3(dx * 2.2 + 5, dy * 2.2, dz * 2.2) - .5, mid = vn3(dx * 6, dy * 6 + 3, dz * 6) - .5, fine = vn3(dx * 17, dy * 17, dz * 17 + 7) - .5;
    t *= 1 + (o.lump ?? 1) * (.06 * lo + .03 * mid) + .014 * fine - .02 * Math.pow(Math.max(0, -fine) * 2, 3); // lumps, chips, pits
    const yb = (dy * t + tilt * dx * t) / bed + ph + .35 * vn3(dx * 3, dy * 3, dz * 3), f = yb - Math.floor(yb), groove = Math.pow(Math.max(0, 1 - Math.abs(f - .5) * 2 / .22), 2); // a soft groove where two beds meet
    const side = (1 - Math.abs(dy)) * ss(.3, .7, vn3(dx * 1.3 + 9, dy * .5, dz * 1.3)), sb = soft(Math.floor(yb)) ? ss(0, .12, f) * ss(1, .88, f) : 0; t *= 1 - side * (.05 * groove + .03 * sb); let crk = 0;
    for (const [cx, cy, cz, co, cs] of CR) { const d = (dx * cx + dy * cy + dz * cz) / Math.hypot(cx, cy, cz) - co + .05 * (vn3(dx * 4 + cs, dy * 4, dz * 4) - .5), m = ss(.38, .55, vn3(dx * 1.4 + cs, dy * 1.4 + 2, dz * 1.4)); crk = Math.max(crk, m * Math.exp(-((d / .022) ** 2))); }
    t *= 1 - .06 * crk; sink[i] = .6 * lo + .5 * mid + groove * .5 + 1.5 * crk; // where dust settles: hollows, grooves, cracks
    let x = dx * t, y = dy * t, z = dz * t;
    if (o.back && z < -.55) z = -.55; // sawn flat to the wall
    if (o.hollow) { const q = Math.hypot(x / .95 + .08 * Math.sin(3 * Math.atan2(z, x) + sd), z) * (1 + .18 * (vn3(dx * 3 + 1, 0, dz * 3) - .5)), d = (1 - ss(.15, .62, q)) * ss(.05, .5, y); if (y > .36) y += (.36 - y) * d; sink[i] += 2 * d; } // a hollow worn in the top, off round, its rim uneven
    p.setXYZ(i, x, y, z); }
  g.computeVertexNormals(); const nm = g.attributes.normal, col = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) { const y = p.getY(i), up = nm.getY(i), yb = (y + tilt * p.getX(i)) / bed + ph, tone = (1 + .24 * (hs(Math.floor(yb), 3, 1) - .5)) * (.92 + .16 * vn3(p.getX(i) * 1.5 + 2, y * 1.5, p.getZ(i) * 1.5)); // each bed its own tone
    const dust = Math.min(1, ss(.45, .9, up) * ss(-.1, .5, sink[i] + .3 * (vn3(p.getX(i) * 9, y * 9, p.getZ(i) * 9) - .5)) + (1 - ss(-.98, -.75, y)) * .9);
    for (let c = 0; c < 3; c++) col[3 * i + c] = tone * (1 + (rockSand[c] - 1) * dust); }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return g;
}
const rockMat = (z, color) => { const m = M(z, 'sandstone', { tri: 1, color, rock: 1 }); m.vertexColors = true; return m; }; // (rock: its own copy, the one taking vertex colours)

// ---------- a weathered sandstone boulder: an angular lump of pale buff sandstone (rockGeo), sunk a few centimetres into the paving with sand drifted
// round its foot; hollow: a natural hollow worn in its top holding dark soil (a planter, for dryTuft). Origin under its middle. o: r (radius), s
// ([x, y, z] stretch), seed, hollow, mat. Solid: a post a little inside its girth, to its top; returns the top's height over y.
function boulder(z, x, y, zc, ry = 0, o = {}) {
  const R = o.r ?? .4, [sx, sy, sz] = o.s ?? [1, .8, 1], sd = o.seed ?? 1, hollow = !!o.hollow, Rn = rng(sd * 31 + 7);
  const g = rockGeo(sd, { hollow, bed: .09 / (R * sy), det: R > .5 ? 40 : 28, k: .01 + .012 * Rn(), lump: R > .5 ? 1.3 : .9, cracks: 2 + Math.floor(2 * Rn()) });
  g.translate(0, .6, 0).scale(R * sx, R * sy, R * sz).translate(0, -.03, 0); // its foot (y -.6) 3 cm under the paving
  g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
  add(o.mat ?? rockMat(z, 0xf0e4d4), put(g, x, y, zc, ry));
  // sand blown against its foot: a thin drift fading out over the paving, its edge ragged
  const dr = new THREE.CircleGeometry(1, 40, 0, 6.2832), dp = dr.attributes.position, dc = new Float32Array(dp.count * 4);
  for (let i = 0; i < dp.count; i++) { const a = Math.atan2(dp.getY(i), dp.getX(i)), e = Math.hypot(dp.getX(i), dp.getY(i)), w = 1 + .25 * Math.sin(3 * a + sd) + .15 * Math.sin(7 * a + 2 * sd);
    dp.setXY(i, dp.getX(i) * (.9 + .35 * w) * R * sx, dp.getY(i) * (.9 + .35 * w) * R * sz); dc.set([.80, .66, .50, .85 * (1 - ss(.45, 1, e))], 4 * i); }
  dr.setAttribute('color', new THREE.BufferAttribute(dc, 4)); dr.rotateX(-Math.PI / 2).translate(0, .004, 0);
  add(sandDrift(z), put(dr, x, y, zc, ry));
  const top = (hollow ? .95 : 1.25) * R * sy;
  if (hollow) add(M(z, 'mulch', { color: 0x4a3828, macro: 0 }), put(new THREE.CircleGeometry(R * .42, 24).rotateX(-Math.PI / 2).scale(sx, 1, sz), x, y + R * sy * .93, zc, ry)); // the soil in the hollow
  round(x, zc, .8 * R * Math.min(sx, sz), y, y + top);
  return top;
}
const drifts = new Map(), sandDrift = z => { drifts.has(z) || drifts.set(z, P(z, { vertexColors: true, transparent: true, depthWrite: false, roughness: .95, color: 0xffffff, polygonOffset: true, polygonOffsetFactor: -2 })); return drifts.get(z); };

// ---------- a tuft of dry desert grass: a full round mop of fine blades from one crown, the inner ones near upright, the outer ones arching out and
// over, drooping at the ends; golden straw, paler toward the tips, dark at the base, a few old grey ones. Each blade a thin tapering strip; its normal
// leans out from the mop's middle so the mop lights as one soft volume, not as a thousand edges. Not solid (you brush through it). Origin at its root.
// o: r (the mop's radius, default .3), n (blades), w (the blades' width, times; default 1), seed.
// dry straw lit from behind: a blade a fraction of a millimetre thick lets light through, deepened to gold by the straw it crosses; strongest looking
// toward the light through the mop (the tips glow), a little everywhere on the side away from it. One shared program for every tuft.
const STRAW = `
void RE_Direct_Straw(const in IncidentLight dl, const in vec3 p, const in vec3 n, const in vec3 v, const in vec3 cn, const in PhysicalMaterial m, inout ReflectedLight r) {
  RE_Direct_Physical(dl, p, n, v, cn, m, r);
  float fwd = pow(saturate(-dot(v, dl.direction)), 4.), thru = .25 * saturate(-dot(n, dl.direction)) + .5 * fwd;
  r.directDiffuse += dl.color * BRDF_Lambert(m.diffuseColor) * m.diffuseColor * vec3(.95, .78, .42) * thru; } // as a lambert (/pi): never brighter than the blade's lit face; deepened toward gold, not red
#undef RE_Direct
#define RE_Direct RE_Direct_Straw
#define STRAW
`;
const straws = new Map(), strawMat = z => { let m = straws.get(z); if (!m) { m = P(z, { vertexColors: true, roughness: .75, color: 0xffffff }); const env = m.onBeforeCompile;
  m.onBeforeCompile = function (sh, r) { env.call(this, sh, r); sh.fragmentShader = sh.fragmentShader.replace('#include <lights_physical_pars_fragment>', '#include <lights_physical_pars_fragment>' + STRAW); };
  m.customProgramCacheKey = () => 'straw'; straws.set(z, m); } return m; };
function dryTuft(z, x, y, zc, ry = 0, o = {}) {
  const Rn = rng(o.seed ?? 5), vR = .85 + .3 * Rn(), vN = .75 + .4 * Rn(), hue = Rn() - .5, lx = .18 * (Rn() - .5), lz = .18 * (Rn() - .5); // each tuft its own size, fullness, colour and lean
  const R = (o.r ?? .3) * vR, n = Math.round((o.n ?? 260) * vN), pos = [], nor = [], col = [], idx = [], S = 6, cy = .35 * R;
  for (let b = 0; b < n; b++) { const a = Rn() * 6.2832, out = Math.pow(Rn(), .7), e0 = .04 + .95 * out, L = R * (.8 + .45 * Rn()) * (1.05 + .1 * out), bend = (.4 + .8 * Rn()) * (.3 + .9 * out), w0 = (.0018 + .0022 * Rn()) * (o.w ?? 1), ca = Math.cos(a), sa = Math.sin(a);
    const r0 = (.03 + .16 * R) * Math.sqrt(Rn()) * (.4 + .6 * out), x0 = r0 * ca, z0 = r0 * sa, old = Rn() < .12, tone = .82 + .3 * Rn(), base = pos.length / 3, tw = (Rn() - .5) * 1.4; let px = x0, py = 0, pz = z0;
    for (let k = 0; k <= S; k++) { const t = k / S, th = Math.min(e0 + bend * t * t, 1.95), w = w0 * (1 - .85 * t), ct = Math.cos(a + tw * t), st = Math.sin(a + tw * t);
      if (k) { const dl = L / S; px += (Math.sin(th) * ct + lx * t) * dl; py += Math.cos(th) * dl; pz += (Math.sin(th) * st + lz * t) * dl; }
      pos.push(px - st * w, py, pz + ct * w, px + st * w, py, pz - ct * w);
      const nx = px, ny = py - cy + .25 * R, nz = pz, nl = Math.hypot(nx, ny, nz) || 1; nor.push(nx / nl, ny / nl, nz / nl, nx / nl, ny / nl, nz / nl); // out from the mop's middle
      const q = Math.sqrt(t), c = old ? [.46 + .2 * q, .4 + .18 * q, .3 + .13 * q] : t < .3 ? [.2 + 1.2 * q, .12 + .86 * q, .04 + .3 * q] : [.86 + .14 * (t - .3), .62 + .26 * (t - .3), .24 + .18 * (t - .3)]; // straw gold, paler at the tips
      for (let j = 0; j < 2; j++) col.push(c[0] * tone * (1 + .1 * hue), c[1] * tone, c[2] * tone * (1 - .25 * hue));
      if (k) { const i = base + 2 * k; idx.push(i - 2, i - 1, i, i - 1, i + 1, i, i - 2, i, i - 1, i - 1, i, i + 1); } } } // both windings, one-sided: a double-sided face would turn its normal to the viewer
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx);
  add(strawMat(z), put(g, x, y, zc, ry), true);
}

export { boulder, dryTuft, rockGeo, rockMat, spring, timber, rng, parkBench, mallBench, palmPlanter, pottedPlant, lounger, picnicTable, oliveUrn, daybed, datePalms, fence, yard };
