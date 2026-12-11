// The arcade: a long narrow pool (17 m) on the axis of an open-roofed arcade standing alone in a sea of dunes at sunset. Thick piers in a row
// down each side, each pair joined across the water by a tall round arch in a plain wall slab, every slab's top level at 10.3 m against the
// sky: four cross arches 4.6 m apart, then a narrower plain end arch framing the dunes; between the piers lower round arches open to the sand,
// the side walls level at 8.6 m. No roof. Smooth rammed-earth plaster, pale sandstone paving and coping,
// the basin in deep blue mosaic. Each pier's inner face carries a lamp hidden behind a rough stone and is grazed from its foot by an uplight.
// The lift (js/zones/lift.js) opens on the axis in the near wall. It stands far out at x 2400, z -600 under its own sky ('arcade'): the water
// lies on the one plane WY. Local frame: x across (+x is the left seen from the lift), z forward from the near wall's face (toward the sun).
// The sand, as the oasis's: library tiles to 226 m (a vertex every 0.5 m to 172 m, where you can walk), past them one mesh to the horizon lit in
// sky.js dunes(); level round the building, dunes from 10 m out. No edge: 150 m out from the middle you fade into haze and walk back in 135 m
// out the far side (the zone's wrap, js/player.js).
import * as THREE from 'three';
import { toCreasedNormals, mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { terrainModel } from '../desert-terrain.js';
import { WY, zones, defZone, scene } from '../core.js';
import { M, poolMats, tileFX } from '../mat.js';
import { flats, pools, skyOnly, spots, add, box, solid, stop, fixture, lampCol, RoundedBoxGeometry } from '../build.js';
import { liftDoor } from '../props/metalwork.js';
import { rockLamp, groundUplight, poolLight } from '../props/lights.js';
import { boulder, dryTuft, rockMat } from '../props/garden.js';
import { stoneBench } from '../props/structure.js';

const PI = Math.PI, X0 = 2400, Z0 = -600;
const W = 5.25, HX = 3.85, SW = 4.25, PW = 2, CW = .35, PZ0 = 4, PZ1 = 21, PF = -1.4, END = 24.8; // half-widths: the walls' outer faces, the piers' inner faces, the side walls' inner faces, the water, the coping's reach past it; the water's ends; its floor; the paving's far edge
const ROWS = [4.6, 9.2, 13.8, 18.4, 23.6], PD = .6; // the pier pairs' middles (local z), their half-depth: piers 1 m across and 1.2 m deep (the soffits as deep), four cross arches 4.6 m apart, then the end arch framing the dunes past a 1.6 m apron
const SPG = 5, CROWN = SPG + HX, TOP = 10.3; // the cross arches spring at 5 m, round to a crown at 8.85 (taller than wide); every cross wall's top, and the near wall's
const SA = [[2, 5.6], [2.4, 5.8]], SWH = 8.6, CZ = 12.4; // the side arches (width, crown), the side walls' height; the middle (local z)
defZone('sR', { music: 'pool', step: 'stone', amb: { wind: .3, water: .12 }, sky: 'arcade', grp: 'sR', curve: 'neutral', lampBase: 'neutral', bounce: 1, k: 1, exp: .54, fog: [.95, .62, .45, .0002], bloom: .06,
  shaft: 0, hum: 0, water: 1, air: 1, wet: .3, box: [X0 - 172, Z0 + CZ - 172, X0 + 172, Z0 + CZ + 172], probe: [X0, 2.5, Z0 + CZ], env: [[X0 - W, PF - .2, Z0], [X0 + W, 12, Z0 + END]], band: -99, bandCol: [1, 1, 1], shimmer: .25, caus: 1,
  wrap: [X0, Z0 + CZ, 150, 135] }); // js/player.js: past 150 m from the middle, a fade to haze and back in 135 m out the far side (as the oasis)
const z = zones.sR;
// the sky's sun map spans the walkable sand (464 m across the sun, sky.js); within 40 m of the middle it is aimed at the building alone, 128 m across,
// so the building's shadows keep 3 cm texels across the sun at every height (a near map reaches only a metre or three up with the sun 3 degrees up)
spots.push(['arcade', X0 - 40, Z0 + CZ - 40, X0 + 40, Z0 + CZ + 40, [X0, Z0 + CZ], [64, 16]]);
poolMats(z);
const Bs = z.tile = tileFX(M(z, 'poolMosaic', { color: 0x5a9ae6, roughness: .2, macro: .08, grime: 0 }), z); // the basin: small glazed mosaic in a deep blue, its joints readable through the water
const Wl = M(z, 'rammedEarth', { wear: .1, floor: 0 }); Wl.color.setRGB(.925, .925, .9); // the walls: earthen render, streaked and rain-washed (js/tex/mineral.js, on their own UVs: extUV), a warm grey-brown, orange only where the sun or a lamp strikes; the tint keeps their old brightness
const PV = [[1.3, 1.24, 1.14], [1.24, 1.16, 1.04], [1.36, 1.3, 1.2]].map(c => { const m = M(z, 'sandstonePaving', { roughness: .72, macro: .22, dirt: .15, wear: .25, grime: 0 }); m.color.setRGB(...c); return m; }); // the paving: big pale sandstone slabs, fine joints, three tones of the stone so no slab matches its neighbour
const Cp = M(z, 'sandstonePaving', { roughness: .6, macro: .18, wear: .45, grime: 0 }); Cp.color.setRGB(1.36, 1.29, 1.18); // the coping: the paving's sandstone, a touch paler and more rubbed, its nosing eased
const Lip = M(z, 'poolTile', { color: 0x23292e, roughness: .12, macro: .03, grime: 0 }); // the basin's top course: a dark glazed tile under the nosing, the thin dark line at the water's edge
// a box's UVs in metres inside one 1.2 m slab of the honed set (clear of its joints), the slab and its spot picked by k: each piece its own stone, no joint drawn across it
const cellUV = (g, sx, sz, k) => { const p = g.attributes.position, uv = g.attributes.uv, a = 1.2 * (k % 2) + .01 + .1 * (k % 3), b = 1.2 * (Math.floor(k / 2) % 2) + .01 + .07 * (k % 4), su = Math.min(sx, 1.18 - a % 1.2), sv = Math.min(sz, 1.18 - b % 1.2);
  for (let v = 0; v < p.count; v++) uv.setXY(v, a + su * (p.getX(v) / sx + .5), b + sv * (p.getZ(v) / sz + .5)); return g; };
const B = (m, x1, y1, z1, x2, y2, z2) => box(m, X0 + x1, y1, Z0 + z1, X0 + x2, y2, Z0 + z2), S = (x1, y1, z1, x2, y2, z2) => solid(X0 + x1, y1, Z0 + z1, X0 + x2, y2, Z0 + z2);
// a wall extruded from an outline with its arrises eased 2.5 cm, its normals smoothed across the curves (the bevel inset into the outline, so the faces stay where they are drawn)
// the two big faces keep their own flat normal: creased with the first facet of the eased arris (22.5 degrees off) they leaned up to 9 degrees across
// the whole face (down at a wall's foot, so its bounce-grid lookup reached under the paving and drew a bright line along every foot)
const flatCaps = g => { const p = g.attributes.position.array, n = g.attributes.normal.array; for (let i = 0; i < p.length; i += 9) if (Math.abs(p[i + 2] - p[i + 5]) < 1e-6 && Math.abs(p[i + 2] - p[i + 8]) < 1e-6) {
  const s = Math.sign((p[i + 3] - p[i]) * (p[i + 7] - p[i + 1]) - (p[i + 4] - p[i + 1]) * (p[i + 6] - p[i])); for (let k = 0; k < 9; k += 3) { n[i + k] = n[i + k + 1] = 0; n[i + k + 2] = s; } } return g; };
// The walls' own UVs, in metres: a face by the shape's (x, y), the back face shifted; the sides by depth across and the length round the outline
// along, so the render's vertical streaks run up the piers and jambs and round every soffit's curve (the outline starts and closes below ground).
// Each wall takes its own pick of the set (k), so no two piers look alike.
let extK = 0;
const extUV = sh => { const ep = sh.extractPoints(40), k = extK++, V = (x, y) => new THREE.Vector2(x, y);
  const loops = [ep.shape, ...ep.holes].map((pts, j) => { const cum = [0]; for (let i = 0; i < pts.length; i++) cum.push(cum[i] + pts[i].distanceTo(pts[(i + 1) % pts.length])); return { pts, cum, o: 7.3 * j }; });
  const along = (x, y) => { let best = 1e9, s = 0, L = 1; for (const { pts, cum, o } of loops) for (let i = 0; i < pts.length; i++) {
    const a = pts[i], b = pts[(i + 1) % pts.length], dx = b.x - a.x, dy = b.y - a.y, l2 = dx * dx + dy * dy || 1e-12, t = Math.min(1, Math.max(0, ((x - a.x) * dx + (y - a.y) * dy) / l2));
    const d = (a.x + t * dx - x) ** 2 + (a.y + t * dy - y) ** 2; if (d < best) { best = d; s = o + cum[i] + t * Math.sqrt(l2); L = cum[pts.length]; } } return [s, L]; };
  return { generateTopUV: (g, v, ...ix) => ix.map(i => V(v[i * 3] + .71 * v[i * 3 + 2] + 1.37 * k, v[i * 3 + 1] + .53 * v[i * 3 + 2] + .83 * k)),
    generateSideWallUV: (g, v, ...ix) => { const q = ix.map(i => along(v[i * 3], v[i * 3 + 1])), L = q[0][1], lo = Math.min(...q.map(e => e[0])), hi = Math.max(...q.map(e => e[0]));
      return ix.map((i, n) => V(v[i * 3 + 2] + 1.37 * k, q[n][0] + (hi - lo > L / 2 && q[n][0] - lo < L / 2 ? L : 0) + .83 * k)); } }; }; // a quad across the closing point takes the loop's length onto its low end
const addW = g => add(Wl, g, true); // the walls keep their own UVs (extUV)
const ext = (sh, d, e = .025) => flatCaps(toCreasedNormals(new THREE.ExtrudeGeometry(sh, { depth: d - 2 * e, bevelEnabled: true, bevelThickness: e, bevelSize: e, bevelOffset: -e, bevelSegments: 2, curveSegments: 40, UVGenerator: extUV(sh) }).translate(0, 0, e), .6)); // creased: the arches' curves smooth (a flat normal per segment drew 30 cm stripes and blocky shadow squares round them), the corners kept
const outline = (a1, a2, y1, y2, arch) => { const s = new THREE.Shape().moveTo(a1, y1).lineTo(a1, y2).lineTo(a2, y2).lineTo(a2, y1);
  if (arch) { const [c, w, top] = arch; s.lineTo(c + w / 2, y1).lineTo(c + w / 2, top - w / 2).absarc(c, top - w / 2, w / 2, 0, PI, false).lineTo(c - w / 2, y1); } s.closePath(); return s; };
// the solid of a wall with a walk-through arch (as build.js slab's): the piers, and the head over the arch in eight bands, each as low as the curve over it
const archSolid = (part, a1, a2, y1, y2, [c, w, top]) => { part(a1, c - w / 2, y1, y2); part(c + w / 2, a2, y1, y2);
  for (let i = 0; i < 8; i++) { const u = Math.max(Math.abs(i / 4 - 1), Math.abs((i + 1) / 4 - 1)) * w / 2; part(c - w / 2 + w * i / 8, c - w / 2 + w * (i + 1) / 8, top - w / 2 + Math.sqrt(Math.max(0, w * w / 4 - u * u)) - .02, y2); } };

// ---------- the sand: one mesh to the horizon, level by the building, the oasis's dune sea rising from 15 m out ----------
const T = terrainModel(WY), OX = 1200, OZ = 600, g0c = T.ground0(OX, CZ + OZ);
// the oasis's sea and far ranges (3.5 us a point; smooth at a metre) on a 1 m grid out to GR m round the middle, read bilinear: the 0.5 m tiles
// below ask for 700 000 points, which straight would add 2 s to the load
const GR = 232, GN = 2 * GR + 1, GA = new Float32Array(GN * GN), GB = new Float32Array(GN * GN);
for (let i = 0; i < GN; i++) for (let k = 0; k < GN; k++) { const ox = k - GR + OX, oz = CZ + i - GR + OZ; GA[i * GN + k] = T.ground0(ox, oz) - g0c; GB[i * GN + k] = T.big(ox, oz, Math.hypot(ox, oz - T.PCZ)); }
const grid = (G, x, zl) => { const u = x + GR, w = zl - CZ + GR, k = Math.floor(u), i = Math.floor(w), f = u - k, g = w - i, o = i * GN + k;
  return (G[o] * (1 - f) + G[o + 1] * f) * (1 - g) + (G[o + GN] * (1 - f) + G[o + GN + 1] * f) * g; };
const dRect = (x, zl) => Math.hypot(Math.max(Math.abs(x) - W, 0), Math.max(-1.5 - zl, zl - END, 0)); // metres from the building's foot
// the sand: level by the building; from 10 m out the dunes, the land falling away 2.5 m so from the walks you look out over them to the horizon
function ground(x, zl) { const d = dRect(x, zl), near = -.13 + .04 * (T.vn(x / 3 + 7, zl / 3) - .5) + .02 * (T.vn(x / .9, zl / .9 + 3) - .5) + (.06 + .14 * T.vn(x / 2.3 + zl / 2.1, zl / 2.6 - x / 3.1 + 9)) * Math.exp(-d / 1.3) + .04 * Math.exp(-d / .3); // sand drifted against the walls' and piers' feet and up to the paving's edge, deeper in places, wavering along them
  const b = 1.3 * T.sm(10, 70, d); if (b <= 0) return near; const ox = x + OX, oz = zl + OZ, inG = Math.abs(x) < GR - 1 && Math.abs(zl - CZ) < GR - 1;
  const rel = inG ? grid(GA, x, zl) : T.ground0(ox, oz) - g0c, dz = zl - CZ, fw = T.sm(.25, .8, dz / Math.hypot(x, dz)) * T.sm(3, 30, zl - END); // beyond the far end the land rises in ranges: the building in a shallow hollow, the dunes up behind the end arch
  // many low rolling dunes one behind another, their crests running obliquely away from the lift so the low sun ahead-left rakes their left flanks and the right lie in shade; the crest lines wavering and broken: two sets of soft swells of different spacing, so no one ridge runs across the view
  const sw = (k, s) => { const ph = (zl * .5 + x * .87 + s * Math.sin(x / 19 + zl / 37) + 6 * T.vn(x / 31 + k, zl / 31)) / k; return .5 - .5 * Math.cos(2 * PI * (ph - Math.floor(ph))); };
  const rid = (.5 * sw(15, 4) + .3 * sw(9.5, 3) + .2 * sw(5.5, 2)) * (.55 + .45 * T.vn(x / 45 + 3, zl / 45));
  return near - .5 * T.sm(10, 50, d) + b * rel * (1 - .9 * fw) + fw * (Math.min(.025 * (zl - END), 9) + Math.min(.8 + .02 * (zl - END), 3.4) * rid) + 1.3 * T.sm(60, 400, d) * (inG ? grid(GB, x, zl) : T.big(ox, oz, Math.hypot(ox, oz - T.PCZ))) * (1 - .7 * fw); }
flats.push([X0 - 172, Z0 + CZ - 172, X0 + 172, Z0 + CZ + 172, (x, zz) => dRect(x - X0, zz - Z0) > 0 ? ground(x - X0, zz - Z0) : -.13]); // inside the building's foot the sand lies level under the paving: its drift there stood the body up to 14 cm over the slabs
// the near sand, as the oasis's (js/zones/desert.js): the library's sand, its ripples across the wind and gently wavering, in square tiles
// TS m on a side round the middle (merged in fours, culled whole): a vertex every 0.5 m to RF m out, where you can walk, 1.5 m on to RJ, cut
// round there (past it the far mesh below, drawn behind where the two overlap). Normals from each tile's own height grid with a border, so
// tiles meet without a seam; where a fine tile meets a coarse one both hang a 0.6 m skirt, so no crack shows between them
const RF = 172, RJ = 226, TS = 48, WU = [.88, -.47], Sd = M(z, 'sand', { macro: 0, grime: 0 }); Sd.color.setRGB(2.4, 2.15, 1.75); // pale golden peach
const tileNear = (ti, tk) => Math.hypot(Math.max(Math.abs(tk * TS + TS / 2) - TS / 2, 0), Math.max(Math.abs(ti * TS + TS / 2) - TS / 2, 0)); // tile (ti, tk)'s nearest point to the middle
const stepAt = (ti, tk) => tileNear(ti, tk) < RF ? .5 : tileNear(ti, tk) < RJ ? 1.5 : 0;
function sandTile(ti, tk) { const st = stepAt(ti, tk), x0 = tk * TS, z0 = CZ + ti * TS, n = Math.round(TS / st), N = n + 3, hg = new Float32Array(N * N), nv = (n + 1) ** 2;
  const pos = new Float32Array((nv + 4 * n) * 3), nrm = new Float32Array((nv + 4 * n) * 3), uv = new Float32Array((nv + 4 * n) * 2), idx = [];
  for (let i = 0; i < N; i++) for (let k = 0; k < N; k++) hg[i * N + k] = ground(x0 + (k - 1) * st, z0 + (i - 1) * st);
  for (let i = 0; i <= n; i++) for (let k = 0; k <= n; k++) { const v = i * (n + 1) + k, c = (i + 1) * N + k + 1, x = x0 + k * st, zl = z0 + i * st, a = zl * WU[0] - x * WU[1], b = x * WU[0] + zl * WU[1];
    const nx = -(hg[c + 1] - hg[c - 1]) / (2 * st), nz = -(hg[c + N] - hg[c - N]) / (2 * st), l = Math.hypot(nx, 1, nz);
    pos.set([X0 + x, hg[c], Z0 + zl], v * 3); nrm.set([nx / l, 1 / l, nz / l], v * 3); uv.set([a + 2.2 * (T.vn(a / 17 + 5, b / 17) - .5) + .6 * (T.vn(a / 5.5 + 9, b / 5.5 + 2) - .5), b], v * 2); }
  const out = (x, zl) => Math.hypot(x, zl - CZ) > RJ + st;
  for (let i = 0; i < n; i++) for (let k = 0; k < n; k++) { const x = x0 + (k + .5) * st, zl = z0 + (i + .5) * st; if (Math.abs(x) < W - .3 && zl > -1.2 && zl < END - .3 || out(x, zl)) continue; const a = i * (n + 1) + k; idx.push(a, a + n + 1, a + 1, a + 1, a + n + 1, a + n + 2); }
  const ring = [], sides = [[-1, 0], [0, 1], [1, 0], [0, -1]].map(([a, b]) => stepAt(ti + a, tk + b) !== st); // edges z0, +x, +z, x0
  for (let k = 0; k < n; k++) ring.push(k); for (let i = 0; i < n; i++) ring.push(i * (n + 1) + n); for (let k = n; k > 0; k--) ring.push(n * (n + 1) + k); for (let i = n; i > 0; i--) ring.push(i * (n + 1));
  ring.forEach((v, j) => { const w = ring[(j + 1) % ring.length], bv = nv + j, bw = nv + (j + 1) % ring.length;
    pos.set([pos[3 * v], pos[3 * v + 1] - .6, pos[3 * v + 2]], 3 * bv); nrm.set(nrm.subarray(3 * v, 3 * v + 3), 3 * bv); uv.set(uv.subarray(2 * v, 2 * v + 2), 2 * bv);
    if (sides[Math.floor(j / n)] && !(out(pos[3 * v] - X0, pos[3 * v + 2] - Z0) && out(pos[3 * w] - X0, pos[3 * w + 2] - Z0))) idx.push(v, bv, w, w, bv, bw, v, w, bv, w, bw, bv); });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nrm, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(idx); return g; }
{ const TN = Math.ceil(RJ / TS), chunks = new Map();
  for (let ti = -TN; ti < TN; ti++) for (let tk = -TN; tk < TN; tk++) if (stepAt(ti, tk)) { const key = (ti >> 1) + ',' + (tk >> 1); chunks.has(key) || chunks.set(key, []); chunks.get(key).push(sandTile(ti, tk)); }
  for (const gs of chunks.values()) { const m = new THREE.Mesh(mergeGeometries(gs), Sd); m.receiveShadow = true; scene.add(m); } }
{ const NA = 512, radii = []; for (let s = RJ - .5; s < 3600; s = s * 1.025 + .3) radii.push(s); radii.push(3600);
  const pos = new Float32Array(radii.length * NA * 3), idx = [];
  radii.forEach((s, r) => { for (let i = 0; i < NA; i++) { const a = 2 * PI * i / NA, x = s * Math.sin(a), zl = CZ + s * Math.cos(a), h = ground(x, zl); pos.set([X0 + x, r === radii.length - 1 ? Math.max(h, 30) : h, Z0 + zl], (r * NA + i) * 3); } });
  for (let r = 0; r < radii.length - 1; r++) for (let i = 0; i < NA; i++) { const a = r * NA + i, b = r * NA + (i + 1) % NA, c = a + NA, d = b + NA;
    idx.push(a, c, b, b, c, d); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial()); m.userData.sand = { box: [X0 - W, -.6, Z0 - 1.5, X0 + W, TOP, Z0 + ROWS.at(-1) + PD], amb: [11.5, 10.2, 8.8], ambLit: [.4, .33, .1], air: [1600, .45, .95, .8, .62], dust: [900, 1200], knee: [.2, 3], sunTint: [.5, 1.05, 2.4], under: true };
  m.frustumCulled = false; scene.add(m); skyOnly.arcade.push(m); }

// ---------- the paving, the coping, the pool ----------
const P1 = PW + CW + .001; // the paving stops a millimetre short of the coping
// the paving: slabs about 90 cm laid on a darker bed, 3 mm apart, their arrises eased; each slab its own cell of the stone (its own tone)
const Gt = M(z, 'sand', { macro: 0, grime: 0, roughness: .95 }); Gt.color.setRGB(1.5, 1.3, 1.05); // the bed seen in the joints: blown sand settled between the slabs (its own options: with the near sand's it was the same material, and this colour was the sand's)
const pave = (x1, z1, x2, z2) => { B(Gt, x1, -.6, z1, x2, -.05, z2); const nx = Math.max(1, Math.round((x2 - x1) / .9)), nz = Math.max(1, Math.round((z2 - z1) / .9)), dx = (x2 - x1) / nx, dz = (z2 - z1) / nz;
  for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { const g = cellUV(new RoundedBoxGeometry(dx - .003, .06, dz - .003, 2, .006), dx, dz, i * 7 + j * 5 + Math.round(x1 + z1));
    add(PV[(i * 5 + j * 3 + nz) % 3], g.translate(X0 + x1 + (i + .5) * dx, -.03, Z0 + z1 + (j + .5) * dz), true); }
  S(x1, -.6, z1, x2, 0, z2); };
pave(-W, 0, W, PZ0 - CW); pave(-W, PZ1 + CW, W, END); // the aprons at the near end (3.65 m before the lift) and the far end
pave(-W, PZ0 - CW, -P1, PZ1 + CW); pave(P1, PZ0 - CW, W, PZ1 + CW); // the walks
B(Bs, -PW - CW, PF - .2, PZ0 - CW, -PW, -.101, PZ1 + CW); B(Bs, PW, PF - .2, PZ0 - CW, PW + CW, -.101, PZ1 + CW); // the basin's long walls
B(Bs, -PW, PF - .2, PZ0 - CW, PW, -.101, PZ0); B(Bs, -PW, PF - .2, PZ1, PW, -.101, PZ1 + CW); // its end walls
B(Bs, -PW, PF - .3, PZ0, PW, PF, PZ1); // its floor
B(Lip, -PW, -.28, PZ0, -PW + .006, -.101, PZ1); B(Lip, PW - .006, -.28, PZ0, PW, -.101, PZ1); B(Lip, -PW, -.28, PZ0, PW, -.101, PZ0 + .006); B(Lip, -PW, -.28, PZ1 - .006, PW, -.101, PZ1); // the dark top course round the basin's inside, under the coping's nosing
{ const st = [-.3, -.6, -.9, -1.2]; st.forEach((y, i) => B(Bs, -PW, PF, PZ0 + .35 * i, PW, y, PZ0 + .35 * (i + 1))); // four steps down across the near end, under the water
  flats.push([X0 - PW, Z0 + PZ0, X0 + PW, Z0 + PZ1, (x, zz) => st[Math.floor((zz - Z0 - PZ0) / .35)] ?? PF]); }
pools.push([X0 - PW, Z0 + PZ0, X0 + PW, Z0 + PZ1, PF, 'sR', ['sR']]);
// the basin's own light: three pairs of warm niche lights facing across in its long walls, 50 cm down, so the mosaic reads through the water
// near you (the room's light reaches into a basin at 5 to 20 per cent, lights.js bnWork WT, and the 3 degree sun never does: unlit it was black)
for (const zl of [6.8, 12.5, 18.2]) for (const sx of [-1, 1]) poolLight(z, X0 + sx * PW, -.62, Z0 + zl, -sx * PI / 2, { power: 4.5, col: lampCol(z, undefined, 'warm') });
// the coping: the paving's sandstone 10 cm thick, its arrises eased, its nosing 2 cm out over the water (12 cm over it), its joints every 1.2 m
const cope = (x1, z1, x2, z2) => { const n = Math.max(1, Math.round(Math.max(x2 - x1, z2 - z1) / 1.2)), alongX = x2 - x1 > z2 - z1;
  for (let i = 0; i < n; i++) { const a = i / n, b = (i + 1) / n, [u1, u2, v1, v2] = alongX ? [x1 + (x2 - x1) * a, x1 + (x2 - x1) * b, z1, z2] : [x1, x2, z1 + (z2 - z1) * a, z1 + (z2 - z1) * b];
    add(Cp, cellUV(new RoundedBoxGeometry(u2 - u1 - .003, .1, v2 - v1 - .003, 3, .018), u2 - u1, v2 - v1, i * 5 + Math.round(u1 + v1)).translate(X0 + (u1 + u2) / 2, -.05, Z0 + (v1 + v2) / 2)); }
  S(x1, -.1, z1, x2, 0, z2); };
cope(-PW - CW, PZ0 - CW, -PW + .02, PZ1 + CW); cope(PW - .02, PZ0 - CW, PW + CW, PZ1 + CW); cope(-PW + .02, PZ0 - CW, PW - .02, PZ0 + .02); cope(-PW + .02, PZ1 - .02, PW - .02, PZ1 + CW);

// ---------- the walls: the cross walls over the tall arches, the side walls between the piers with their lower arches, the near wall ----------
const Y0 = -.6; // every wall stands down into the paving and the sand
const ARCH = k => k === ROWS.length - 1 ? [0, 6, 8.6] : [0, 2 * HX, CROWN]; // the plain end arch narrower and taller in proportion, framing the dunes
ROWS.forEach((zc, k) => { addW(ext(outline(-W, W, Y0, TOP, ARCH(k)), 2 * PD).translate(X0, 0, Z0 + zc - PD)); // (outline x runs -W..W: +x the left)
  archSolid((a, b, lo, hi) => S(a, lo, zc - PD, b, hi, zc + PD), -W, W, Y0, TOP, ARCH(k)); });
// the side walls, their tops level at 8.6 m
const side = (sx, za, zb, open) => { const arch = open ? [(za + zb) / 2, ...SA[sx > 0 ? 1 : 0]] : null;
  addW(ext(outline(za, zb, Y0, SWH, arch), W - SW).rotateY(-PI / 2).translate(X0 + (sx > 0 ? W : -SW), 0, Z0)); const part = (a, b, lo, hi) => S(sx > 0 ? SW : -W, lo, a, sx > 0 ? W : -SW, hi, b);
  if (open) archSolid(part, za, zb, Y0, SWH, arch); else part(za, zb, Y0, SWH); };
for (const sx of [-1, 1]) { side(sx, 0, ROWS[0] - PD, false); for (let k = 0; k < ROWS.length - 1; k++) side(sx, ROWS[k] + PD, ROWS[k + 1] - PD, true); }
// the near wall, the lift's doorway on the axis: its face 30 cm deep round the opening, then the wall behind
{ const s = new THREE.Shape().moveTo(-W, Y0).lineTo(-W, TOP).lineTo(W, TOP).lineTo(W, Y0).lineTo(.55, Y0).lineTo(.55, 2.25).lineTo(-.55, 2.25).lineTo(-.55, Y0).closePath();
  addW(ext(s, .3).translate(X0, 0, Z0 - .3)); addW(ext(outline(-W, W, Y0, TOP, null), 1.18, .02).translate(X0, 0, Z0 - 1.5));
  S(-W, Y0, -1.5, -.55, TOP, 0); S(.55, Y0, -1.5, W, TOP, 0); S(-.55, 2.25, -1.5, .55, TOP, 0); S(-.55, Y0, -1.5, .55, 2.25, -.315);
  // the portal: a block 2.9 m wide and 60 cm deep standing out of the wall, a round-arched recess through it 1.9 m wide to a crown at 3.5 m, the door
  // at its back; a threshold of the coping's stone across its floor
  const PA = [0, 1.9, 3.5]; addW(ext(outline(-1.45, 1.45, Y0, 4.5, PA), .6).translate(X0, 0, Z0)); archSolid((a, b, lo, hi) => S(a, lo, 0, b, hi, .6), -1.45, 1.45, Y0, 4.5, PA);
  add(Cp, new RoundedBoxGeometry(1.9, .1, .92, 3, .018).translate(X0, -.045, Z0 + .3)); }
// the doors in brass brushed fine and upright as the oasis's (js/zones/desert.js): a calm smear of the sky and the lamps in it, dulled only low in the corners
const bb = (color, roughness) => M(z, 'brushedSteel', { color, roughness, swap: 1, uv: [4, 4], macro: .06, dirt: .35, dirtCol: [.5, .4, .28], floor: 0 });
stop('A', 'sR', liftDoor(z, X0, 0, Z0 - .3, 0, { brass: [bb(0x9a7449, .3), bb(0x86643f, .34)] }), 1);
for (const sx of [-1, 1]) groundUplight(z, X0 + sx * .84, 0, Z0 + .2, sx * PI / 2, { power: 22, tilt: .28 }); // the recess's own light: an uplight at the foot of each jamb, as the piers', grazing the jambs
fixture(z, X0, 3.32, Z0 + .5, 12, [.3, 0, 0], lampCol(z, undefined, 'warm'), { dir: [0, -1, -.45], cone: 1.25, p: 1.2 }); // and a slot hidden in the arch's soffit at its front edge, washing down over the doors and the threshold

// ---------- light: on each pier's inner face a lamp behind a stone at 2 m, washing the wall up and down; at its foot an uplight in the paving ----------
ROWS.forEach((zc, k) => { const hx = ARCH(k)[1] / 2; for (const sx of [-1, 1]) { rockLamp(z, X0 + sx * hx, 2.05, Z0 + zc, -sx * PI / 2, { power: 60 }); groundUplight(z, X0 + sx * (hx - .11), 0, Z0 + zc, sx * PI / 2, { power: 24 }); } });

// ---------- the dressing: weathered boulders along the left walk and at the far end, some hollowed as planters with dry grass; a stone bench ----------
const Rk = rockMat(z, 0xd2aa84); // the boulders a warm sandstone, mid-toned: lit by the low sun they glow orange, never blown pale
const planter = (x, zl, r, s, seed) => { boulder(z, X0 + x, 0, Z0 + zl, seed, { mat: Rk, r, s, seed, hollow: true }); dryTuft(z, X0 + x, r * s[1] * .93, Z0 + zl, seed, { r: .45 + .65 * r, n: 3200, w: 2.6, seed }); };
planter(3.55, 10.5, .6, [1.1, 1.15, 1], 3); planter(3.2, 14.9, .46, [1, 1.05, 1.1], 5); planter(3.3, 19.6, .4, [1.1, 1, .95], 7); // the near one (as the lift's door sees it) 75 cm high, two more receding down the left walk
boulder(z, X0 + 3.4, 0, Z0 + 6.3, 1.3, { mat: Rk, r: .24, s: [1.2, .8, 1], seed: 11 }); boulder(z, X0 + 3.5, 0, Z0 + 16.6, .4, { mat: Rk, r: .3, s: [1, .85, 1.2], seed: 12 });
boulder(z, X0 + 2.9, 0, Z0 + 22.1, 2, { mat: Rk, r: .32, s: [1.1, .9, 1], seed: 13 }); boulder(z, X0 - .55, 0, Z0 + 22.3, .5, { mat: Rk, r: .62, s: [1.15, 1.45, .95], seed: 4 }); // the big upright one just right of the axis, 1.2 m high, in the water's mirror
stoneBench(z, X0 - SW + .25, 0, Z0 + 1.9, PI / 2, { length: 1.8, depth: .48, mat: M(z, 'honed', { roughness: .5, macro: .1, wear: .3, color: 0xd8b48c }) });

export { X0, Z0, CZ, W, PW, PZ0, PZ1, END, ROWS, ground };
