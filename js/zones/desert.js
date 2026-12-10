// The oasis at golden hour: open desert all round, gently rolling sand to the horizon, and in a shallow dip a spring pool ringed by date
// palms and reeds. The lift (js/zones/lift.js, stop O) opens out of a lone brushed-steel casing standing straight out of the sand 25 m
// back from the water, nothing else man-made in sight. It stands far out at x 0, z -2400, under its own sky ('oasis'): the pool lies on
// the one plane WY. Local frame: x across (+x is the left seen from the door), z forward (toward the water) from F0. The sand is one height
// function, ground(), drawn by one tiled mesh to RJ m round the pool and walked on as a flat; the rolling sand past it and the far ranges to
// the horizon are one skyOnly mesh lit in sky.js dunes(). No edge: 150 m out the picture fades into haze and you walk back in from the far
// side (the zone's wrap, js/player.js).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { WY, zones, defZone, scene, camera, renderer, uTime } from '../core.js';
import { M, P, tileFX, noLamps } from '../mat.js';
import { flats, pools, skyOnly, add, solid, stop, onMerged, boxUV, RoundedBoxGeometry } from '../build.js';
import { liftDoor } from '../props/metalwork.js';
import { datePalms, spring, rng } from '../props/garden.js';

const PI = Math.PI, AX = 0, F0 = -2401.2, DL = -14; // local z 0; the lift's doorway plane (local z), 25 m from the water's near shore
const PCZ = 18.5, PA = 12, PB = 7.5, RJ = 226, WRAP = 150; // the pool's middle (local z) and half axes; where the far mesh takes over; the walk's reach
const hs = (x, y) => { const v = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return v - Math.floor(v); };
const HASH_R = 128, HASH_W = 2 * HASH_R;
// The terrain bake revisits these lattice points through many noise scales. Keep the hash doubles and the interpolation order.
let hashes = new Float64Array(HASH_W * HASH_W);
for (let y = -HASH_R; y < HASH_R; y++) for (let x = -HASH_R; x < HASH_R; x++) hashes[(y + HASH_R) * HASH_W + x + HASH_R] = hs(x, y);
const vn = (x, y) => { const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, u = f * f * (3 - 2 * f), w = g * g * (3 - 2 * g);
  if (hashes && i >= -HASH_R && i < HASH_R - 1 && j >= -HASH_R && j < HASH_R - 1) { const a = (j + HASH_R) * HASH_W + i + HASH_R;
    return (hashes[a] * (1 - u) + hashes[a + 1] * u) * (1 - w) + (hashes[a + HASH_W] * (1 - u) + hashes[a + HASH_W + 1] * u) * w; }
  return (hs(i, j) * (1 - u) + hs(i + 1, j) * u) * (1 - w) + (hs(i, j + 1) * (1 - u) + hs(i + 1, j + 1) * u) * w; };
const sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
// a dune across the wind, t in periods of about P metres: a long windward slope to a knife-edge crest, then a slip face of slope k (the angle
// of repose, tan .65, less where it lies on a swell's lee, so the two never sum past it) easing into its toe; H its height
// The two sides meet in a smooth minimum over a metre or two: a crest sharp at ten metres, soft-edged at one (a knife edge drew the lit
// rim as a dashed line in the shadow map, and far off every crest as a thin hard bright line)
// rb (the far ranges): the windward back rounded, eased in at its toe and flattening to the brink (an S, not a ramp: a ramp drew every far
// crest as a pointed triangle against the sky)
const S3 = t => t * t * (3 - 2 * t);
let RRf = 0; // set only while the far mesh is built (below): its crests rounded over its ring step
const dune = (t, H, P, k = .65, rb = 0) => { if (!(H > 0)) return 0; H = Math.min(H, .45 * P * k); const s = (t - Math.floor(t)) * P, Ls = H / k, Lw = P - Ls, u = (P - s) / Ls;
  const a = rb ? H * ((1 - rb) * s / Lw + rb * S3(s / Lw)) : H * (s / Lw) ** 1.1, b = H * (u < .15 ? u * u / .3 : u - .075) / .925, r = Math.max(Math.min(1.1, .45 * H), Math.min(RRf, .5 * H)) + 1e-6, q = Math.max(r - Math.abs(a - b), 0) / r;
  return Math.min(a, b) - r * q * q / 4; };
const fb = (x, y) => .62 * vn(x, y) + .38 * vn(2.1 * x + 13.7, 2.1 * y + 5.3);
// the open desert: broad swells 100 to 200 m apart and 3 to 8 m high, soft, a little steeper downwind, carrying dunes 20 to 40 m apart and 1
// to 3 m high, the wind (toward +WU) from the sun's side so every crest splits into a lit windward face and a slip face in shade. Two families
// of slightly different spacing and heading, the higher of the two kept: where they cross the crests fork and join; their phase warped by
// slow noise so no crest runs straight, their height by more so crests fade out into flat firm pans
const WU = [.88, -.47];
// each family's phase (in periods), warped; the slip face's slope divided by how much the warp crowds the crests there, so it stays at k
// the period itself stretched and squeezed by a quarter over a couple of hundred metres, so neighbouring crests never run at one spacing
// each family's heading itself swinging by up to 25 degrees over a few hundred metres, and the second family's 50 degrees off the first's,
// so their slip faces never stack into parallel bands
const hd = (x, zl, a0, s, k) => { const a = a0 + .9 * (fb(x / s + k, zl / s + 2 * k) - .5); return x * Math.cos(a) - zl * Math.sin(a); };
// Rebuilt (round 14): the dunes were 1 to 2.5 m steps 27 m apart on 6 m swells, their windward sides 3 degrees: from afar flat benches
// with a ruler-edged step at each lip (a staircase). Now they are the form: 55 and 75 m apart, 2.5 to 10 m high, so a windward face
// climbs at 8 to 14 degrees to the crest and drops at repose; the swells only a low roll under them, the height mask never to nothing.
const PA1 = 55, PB1 = 75;
const pa = (x, zl) => hd(x, zl, .49, 520, 3) / PA1 * (1 + .45 * (fb(x / 230 + 9, zl / 230 + 4) - .5)) + 1.5 * (fb(x / 170 + 4, zl / 170 + 2) - .5) + .5 * (fb(x / 75 + 1, zl / 75 + 9) - .5); // no warp finer than this: its crowding changes fast and tipped the slip faces' toes past 45 degrees
const pb = (x, zl) => hd(x, zl, -.38, 430, 7) / PB1 + 1.3 * (fb(x / 190 + 6, zl / 190 + 7) - .5) + .45 * (fb(x / 70 + 8, zl / 70 + 3) - .5) + .37;
const swell = (x, zl) => { const ps = (x * WU[0] + zl * WU[1]) / 260 + .9 * (fb(x / 330 + 3, zl / 330 + 1) - .5) + 2.5, ts = ps - Math.floor(ps);
  const c = -x * WU[1] + zl * WU[0], p = ts < .65 ? S3(ts / .65) : S3((1 - ts) / .35), v = .5 * (fb(c / 24 + 5, ps * .7 + 1) - .5) + .25 * (vn(c / 9 + 2, ps * 1.3 + 4) - .5);
  return (1.5 + 2.5 * fb(x / 450 + 7, zl / 450 + 2)) * p * (1 + v * p); }; // the crest rising and falling along its length (level, 21 m of it seen side-on read as a table top)
// Round 15, for openness: within about 70 m of the door and the pool (hm) every dune a low one, 1 to 3 m, so the eye runs out over them to
// the horizon; past it the dunes 2 to 5 m, and only in scattered patches (tall) rising to 8 to 10 m, landmarks with open sand between
const hm = (x, zl) => (.75 + .7 * sm(70, 170, Math.hypot(x, zl - Math.min(Math.max(zl, DL), PCZ)))) * (.45 + .55 * sm(.32, .62, fb(x / 85 + 21, zl / 85 + 13))) + .4 * Math.exp(-((Math.atan2(x - 20, zl - PCZ) / .5) ** 2)) * sm(35, 70, Math.hypot(x, zl - PCZ)); // and behind the pool, left of the axis, seen from the door, a backdrop of a few lit crests
function sea1(x, zl, m = 1) {
  const sw = m * swell(x, zl), lee = (swell(x - WU[0], zl - WU[1]) - swell(x + WU[0], zl + WU[1])) / 2, k = Math.max(.42, .62 - Math.max(lee, 0));
  const A = pa(x, zl), B = pb(x, zl), ga = Math.hypot(pa(x + .5, zl) - pa(x - .5, zl), pa(x, zl + .5) - pa(x, zl - .5)) * PA1, gb = Math.hypot(pb(x + .5, zl) - pb(x - .5, zl), pb(x, zl + .5) - pb(x, zl - .5)) * PB1;
  const c = -x * WU[1] + zl * WU[0], tg = 1 + .12 * (fb(c / 9 + A * .3, A * .5 + 3) - .5) + .05 * (vn(c / 3.5, A * .8) - .5); // avalanche tongues: the slip face's slope wandering along the crest (slowly: on a 10 m face a fast wander tipped the toe past 45 degrees)
  const ca = .6 + .8 * fb(c / 40 + 3 * Math.floor(A), Math.floor(A) * 1.7 + 2), cb = .6 + .8 * fb(c / 50 + 5 * Math.floor(B), Math.floor(B) * 2.3 + 6); // each crest rising and falling along its length
  const tall = sm(.52, .74, fb(x / 240 + 11, zl / 240 + 3)) * sm(.25, .6, ca - .6) * sm(90, 150, Math.hypot(x, zl - PCZ)); // the landmarks: a patch of the noise, and only where the crest itself is high
  // a dune under about a metre tapering out along its crest, so its lee face is a short curved crescent, not a long straight strip (edge-on a seam)
  // the tall ones eased toward 10 m, never cut there (a hard cap ran a crest level for tens of metres: a table top with a hard rim)
  const cap = h => h < 6 ? h : 6 + 4 * Math.tanh((h - 6) / 4);
  const tp = (H, F) => { const e = sm(.3, .7, vn(c / 11 + 3.1 * F, 2.3 * F + .5)); return H * (e + (1 - e) * sm(.7, 1.4, H)); };
  return sw + Math.max(dune(A, tp(m * cap(ca * (2.2 + 3 * fb(x / 160 + 5, zl / 160 + 2)) * (.6 + .4 * sm(.2, .6, fb(x / 90 + 2, zl / 90 + 7))) * (1 + 1.6 * tall)), Math.floor(A)), PA1, k * tg / ga),
    dune(B, tp(m * cb * (1.2 + 2.6 * fb(x / 180 + 6, zl / 180 + 8)) * (.4 + .6 * sm(.25, .65, fb(x / 110 + 9, zl / 110 + 1))), Math.floor(B) + 40), PB1, k * tg / gb)); // the second family lower: smaller dunes crossing the first's troughs
}
const sea = (x, zl, m = 1) => m * sea1(x, zl, hm(x, zl)); // m: the whole form scaled (near the pool a gentle roll, not little steps)
// the pool's outline, metres from its edge (under 0 inside): an oval about 24 x 15 m, its shore wandering a little
const edge = (x, zl) => { const u = x / PA, w = (zl - PCZ) / PB, q = Math.hypot(u, w), a = Math.atan2(u, w); if (q < 1e-6) return -PB;
  const qq = q / (1 + .045 * Math.sin(2 * a + 1.9) + .03 * Math.sin(3 * a - .4) + .02 * Math.sin(5 * a + 2.2) + .026 * Math.sin(9 * a + .8) + .016 * Math.sin(6 * a + 2.6)); // and small bays and points
  return (qq - 1) * q / Math.max(Math.hypot(u / PA, w / PB), 1e-9); }; // (a floor of 1e-3 read the shore 1.3 m off within 10 cm of the middle: a needle of sand at the deepest point)
let NZ = PCZ - PB; while (edge(0, NZ - .01) < 0) NZ -= .01; while (edge(0, NZ) > 0) NZ += .01; // the near shore on the axis
const SUN = new THREE.Vector3(-.8203, .2079, .5327).normalize().toArray(); // sky.js oasis
// the sand with no door: the dip's level floor; round it, from 16 m out, a gentle rise of 1.4 m to the open desert (sea), calmer toward the
// door and taller behind the pool (a backdrop of lit crests from the door); the door on a low rise 2 m over the water, so the pool shows from it
const ang = a => Math.atan2(Math.sin(a), Math.cos(a));
// the landmark framing the first view: one dune behind and left of the oasis seen from the door, its crest across the wind bending
// downwind at its horns and wandering in height, a long windward face lit toward the door, a slip face at repose behind
const LM = [55, 50, 8, 40];
function land(x, zl) { const dx = x - LM[0], dz = zl - LM[1], u = dx * WU[0] + dz * WU[1], v = -dx * WU[1] + dz * WU[0];
  if (Math.abs(v) > 2.4 * LM[3] || u < -70 || u > 60) return 0; // (beyond its reach: most of the sand, skipped cheaply)
  const H = LM[2] * Math.exp(-((v / LM[3]) ** 2)) * (1 + .3 * (vn(v / 14 + 3, 1.7) - .5)) * sm(30, 52, Math.hypot(x, zl - PCZ)); if (H < .05) return 0;
  const s = u - .005 * v * v - 3 * (vn(v / 18 + 8, 4.1) - .5), Lw = H / .17, a = H * Math.max(0, 1 + s / Lw) ** 1.3, b = H - .54 * s, r = Math.min(1.1, .45 * H), q = Math.max(r - Math.abs(a - b), 0) / r;
  return Math.max(0, Math.min(a, b) - r * q * q / 4); }
const BD = 1.6; // the pool's depth at its middle: wadeable but for its middle (player.js FLOAT), as the cenote's lagoon
function ground0(x, zl) {
  const r = Math.hypot(x, zl - PCZ);
  let h = .08 + .1 * (vn(x / 7 + 3, zl / 7) - .5) + .05 * (vn(x / 2.5, zl / 2.5 + 7) - .5);
  if (r > 16) { const th = r < 170 ? Math.atan2(x, zl - PCZ) : 0;
    const lane = r < 85 ? Math.exp(-((ang(th - PI) / .55) ** 2)) * (1 - sm(40, 85, r)) : 0;
    const back = r < 170 ? Math.exp(-((ang(th) / .9) ** 2)) * sm(30, 70, r) * (1 - sm(120, 170, r)) : 0;
    h += 1.4 * sm(16, 50, r) + 1.8 * Math.exp(-((x / 13) ** 2 + ((zl - DL) / 15) ** 2)) * sm(16, 26, r);
    h = Math.max(h + (r > 18 ? sea(x, zl, sm(18, 60, r) * (1 - .55 * lane) * (1 - .25 * back)) : 0), h + land(x, zl)); }
  // With the maximum shore warp (1.137), r >= 21 implies edge >= (21 / (12 * 1.137) - 1) * 7.5 > 3.6.
  if (r >= 21) return h;
  // the pool: a sand beach shelving evenly to BD m at the middle (u metres in from the shore, PB at most), leaving the water's plane at a slope
  // of .15 (level there, the water cut the 0.5 m facets into a jagged polygon) and levelling out at the middle (no crease along its long axis)
  const d = edge(x, zl), u = Math.min(-d, PB), sh = d >= 0 ? WY + .16 * (1 - (1 - Math.min(d / 1.8, 1)) ** 2) : WY - u * (.15 + u * (3 * BD / PB ** 2 - .3 / PB - u * (2 * BD - .15 * PB) / PB ** 3)), k = sm(1.4, 3.6, d);
  return sh * (1 - k) + h * k;
}
// the casing (local, round the doorway's plane DL): 2.3 m wide, 2.65 high, 2.05 m deep, its front 0.3 m before the plane, its back 1.75 m behind:
// the cabin's own depth (js/zones/lift.js: 1.5 m inside and a wall each end), so the box out here could hold the room in there
const CW = 1.15, CT = 2.65, CF = .3, CK = -.015, CBK = -1.75, Y0 = ground0(0, DL + .6);
// the sand: level round the casing so its threshold plate sits on it, drifted against its foot (none before the opening, where sand blown
// up to the plate's edge), scoured into hollows at the two corners the wind (WU) meets first, and a tail drifted out in its lee
const dCas = (x, zl) => Math.hypot(Math.max(Math.abs(x) - CW, 0), Math.max(DL + CBK - zl, zl - DL - CF, 0)); // metres from the casing's foot
const SL = [.55 + .01, DL - .035, DL + .17, .008]; // the sill: half width (the reveal's), back and front (local z), height of its top over Y0
// the sand lying in the sill's grooves: wind-drawn streaks along them, fuller toward its front edge and at its two ends, here and there
// heaped over the ribs' tops (its height over Y0; the ribs' feet at .004, their tops at .008)
const grooveSand = (x, zl) => { const f = (zl - SL[1]) / (SL[2] - SL[1]), end = sm(.36, .55, Math.abs(x));
  const st = sm(.3, .85, .65 * vn(x * 24 + 3, zl * 40) + .35 * vn(x * 60, zl * 90 + 4) + .25 * f * f + .35 * end - .3); // patchy, not streaked: long streaks read as a smeared texture
  return .0025 + .0072 * st; };
function ground(x, zl) {
  const h = ground0(x, zl), dC = dCas(x, zl); if (dC > 5) return h;
  if (Math.abs(x) < SL[0] && zl > SL[1] && zl < SL[2]) return Y0 + grooveSand(x, zl);
  const open = (1 - sm(.62, 1, Math.abs(x))) * sm(DL - .35, DL - .1, zl), u = x * WU[0] + (zl - DL - .12) * WU[1], v = -x * WU[1] + (zl - DL - .12) * WU[0];
  let drift = (.085 + .03 * vn(x * 1.6 + zl * 1.6, 5)) * (1 - sm(0, .55, dC)) + .03 * (1 - sm(0, .1, dC)) + .13 * sm(.9, 1.7, u) * (1 - sm(1.7, 6, u)) * Math.exp(-((v / (1.1 + .25 * u)) ** 2));
  for (const cz of [DL + CF + .2, DL + CBK - .2]) drift -= .09 * Math.exp(-(((x + CW + .35) ** 2 + (zl - cz) ** 2) / .6)); // the scour at the upwind corners
  // in the opening and before it, sand blown up against the sill's front edge, about level with its top (a wavering line where the two
  // meet, the sill's nosing showing in places, buried in others), rising softly out to the casing's face and the drift beyond
  const lane = (1 - sm(.5, .75, Math.abs(x))) * sm(DL - .1, DL, zl), bank = .006 + .0024 * (2 * vn(x * 6 + 2, zl * 2.5) - 1) + .02 * sm(SL[2], DL + CF + .5, zl);
  return Y0 + (h - Y0) * sm(1.5, 5, dC) + drift * (1 - open) + bank * lane;
}
defZone('dA', { music: 'pool', step: 'gravel', amb: { wind: .3, water: .1 }, sky: 'oasis', grp: 'dA', curve: 'neutral', lampBase: 'neutral', white: 0, fringe: .25, grain: .5, k: .7, nook: { probe: new THREE.Vector3(AX, Y0 + 3.3, F0 + DL + .1), k: 1.5, mats: [] }, exp: .4, fog: [.95, .72, .5, .0012], bloom: .06,
  shaft: 0, hum: 0, water: 1, air: 1, wet: .2, box: [AX - 172, F0 + PCZ - 172, AX + 172, F0 + PCZ + 172], probe: [AX, 6, F0 + DL + 2.5], band: -99, bandCol: [1, 1, 1], shimmer: .25, caus: 1,
  wrap: [AX, F0 + PCZ, WRAP, 135] }); // js/player.js: past 150 m from the pool's middle, a fade to haze and back in 135 m out the far side
const z = zones.dA;
flats.push([AX - 172, F0 + PCZ - 172, AX + 172, F0 + PCZ + 172, (x, zz) => ground(x - AX, zz - F0)]);

// ---------- past the cut to the horizon: the same sand sea (sea(), its swells and dunes) running on, and from RJ out ranges of greater
// dunes rising over it, crest behind crest: transverse ridges 420 m apart and 10 to 26 m high, megadunes 1.1 km apart past 700 m, and three
// star dunes on the skyline (one into the sun, one ahead past the oasis, one behind), none a wall ----------
const STARS = [[-1.05, 2500, 105, 560], [.42, 2900, 80, 470], [2.5, 2300, 90, 520]].map(([a, d, H, R]) => [a, d * Math.sin(a), d * Math.cos(a), H, R]); // bearing from the pool (0 ahead), centre, height, reach
const big = (x, zl, r) => { const w = 1.3 * (fb(x / 900 + 7, zl / 900) - .5) + .7 * (fb(x / 260 + 2, zl / 260 + 6) - .5);
  let h = (r > RJ ? dune((x * .88 - zl * .47) / 420 + w + .3 + .3 * (fb(x / 110 + 1, zl / 110 + 3) - .5), (10 + 16 * fb(x / 700, zl / 700 + 5)) * (.55 + .9 * fb(x / 170 + 4, zl / 170 + 8)), 420, .6, .8) * sm(.28, .6, fb(x / 450 + 3, zl / 450 + 9)) * sm(RJ, RJ + 280, r) : 0)
    + (r > 700 ? dune((x * .93 - zl * .37) / 1100 + .8 * w + .6 + .2 * (fb(x / 240 + 5, zl / 240 + 1) - .5), (18 + 26 * fb(x / 1600 + 9, zl / 1600)) * (.6 + .8 * fb(x / 380 + 2, zl / 380 + 6)), 1100, .55, .8) * sm(700, 1600, r) * sm(.25, .6, vn(x / 2100 + 1, zl / 2100 + 4)) : 0);
  h += dune((x * .9 - zl * .43) / 190 + .8 * w + .2 * (fb(x / 80 + 3, zl / 80 + 7) - .5), (4 + 7 * fb(x / 300 + 2, zl / 300 + 4)) * (.6 + .8 * fb(zl / 60 + 2 * x / 190, x / 260 + 5)), 190, .6, .8) * sm(RJ - 10, RJ + 170, r) * sm(.3, .62, fb(x / 350 + 8, zl / 350 + 2)); // a middle range 190 m apart, so ridge stands behind ridge from the walk's rim to the great ranges
  for (const [a, X, Z, H, R] of STARS) { const dx = x - X, dz = zl - PCZ - Z, q = Math.hypot(dx, dz) / R; // three arms, concave flanks
    if (q < 1.2) { const u = Math.max(0, 1 - q * (1 + .6 * (1 - Math.abs(Math.cos(1.5 * Math.atan2(dx, dz) + a)) ** 3))); h += H * (.65 * S3(u) + .35 * u ** 1.9); } } // the summit rounded (the bare cone stood on the skyline as a rocky pinnacle)
  return h; };
// The far sand has no shadow map: past RJ only its slip faces went dark (thin lines) where the near sand showed each crest's whole cast
// shadow, a change of character at the cut. So its shadows are cast here once: the height of the sun's grazing line over a 3 m grid out to
// SG m round the pool (the highest of the ground upwind toward the sun, less the sun's slope times the distance), compared per pixel with the
// pixel's own height in sky.js dunes() (a height, not a lit/shade bit, so the edge stays sharp between the grid's nodes)
const SG = 720, GS = 3, GN = 2 * SG / GS + 1, shade = (() => { const hz = Math.hypot(SUN[0], SUN[2]), sx = SUN[0] / hz, sz = SUN[2] / hz, tn = SUN[1] / hz, Hg = new Float32Array(GN * GN);
  for (let i = 0; i < GN; i++) for (let k = 0; k < GN; k++) { const x = -SG + k * GS, zl = PCZ - SG + i * GS, r = Math.hypot(x, zl - PCZ); Hg[i * GN + k] = ground0(x, zl) + (r > RJ - 10 ? big(x, zl, r) : 0); }
  const at = (x, zl, G = Hg) => { const u = Math.min(Math.max((x + SG) / GS, 0), GN - 1.001), w = Math.min(Math.max((zl - PCZ + SG) / GS, 0), GN - 1.001), k = Math.floor(u), i = Math.floor(w), f = u - k, g = w - i, o = i * GN + k;
    return (G[o] * (1 - f) + G[o + 1] * f) * (1 - g) + (G[o + GN] * (1 - f) + G[o + GN + 1] * f) * g; };
  const L = new Uint16Array(GN * GN), Lf = new Float32Array(GN * GN);
  for (let i = 0; i < GN; i++) for (let k = 0; k < GN; k++) { const x = -SG + k * GS, zl = PCZ - SG + i * GS; let m = -1e3;
    for (let d = 2; d < 200; d += d < 40 ? 1 : 2.5) m = Math.max(m, at(x + d * sx, zl + d * sz) - d * tn);
    L[i * GN + k] = THREE.DataUtils.toHalfFloat(m); Lf[i * GN + k] = m; }
  const t = new THREE.DataTexture(L, GN, GN, THREE.RedFormat, THREE.HalfFloatType); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true;
  return { tex: t, at: [AX - SG, F0 + PCZ - SG, 2 * SG + GS], h: (x, zl) => at(x, zl, Lf) }; })(); // h: the grazing line's height at local x, zl (the near sand's foot, below)
// ---------- the sand: square tiles 48 m on a side (culled one by one), a vertex every 0.5 m wherever you can stand, 1.5 m past 172 m
// (skirted, so no crack shows where the two meet), cut round at RJ. Normals from the height grid itself, so tiles meet without a seam.
// Its UVs (metres) turned to the wind (the ripples run across it), bent by three scales of slow noise so the 2 m ripple set wanders in
// direction and spacing and never shows its tile, and by the height itself, so the ripples swing round a dune's flanks as real ones do.
// The pool's pictures (water.js mirror and lens) draw a copy at a 2 to 4 m step of each tile away from the pool, the eye only the fine one.
// The shade is the sand lit (its own albedo kept): the sky's light on it (id) at SHK[0], and the lit sand's bounce at SHK[1] and more toward the
// foot and on faces tipped down, coloured as sunlight (1, .46, .32: the lit sand over its albedo) reflected by the sand twice: red-brown
const SHK = [.7, .73], SHG = 2, SHB = 2.2, SHR = 3.2, SHT = ['1.3', '.58', '.36'], SHW = ['1.0', '.6', '.3'], SHF = 2.0; // the shade's gain: the sky's light, and the lit sand's bounce onto faces tipped toward it
// z.tile marks a pool place (player.js, sound.js): wading, a splash and a wake stir the shared water, as in the cenote (poolMats)
const Sd = z.tile = tileFX(M(z, 'sand', { vertexColors: true, macro: 0, grime: 0 }), z); Sd.color.setRGB(1.64, 1.4, .42); // the pool's light falls on it (water.js); desert sand, golden ochre, never cream; no macro field (its 6 m blobs lit at a grazing angle read as frost on the far faces)
// rip (a vertex attribute, 1 on the gentle sand, 0 on a slip face): the ripples' and grain's relief there faded, since avalanching sand lies smooth
{ const fx = Sd.onBeforeCompile; Sd.onBeforeCompile = function (sh, r) { fx.call(this, sh, r); const XY = 'xy *= min(1., .98 / max(length(xy), 1e-4));';
  const LC = 'vec3 lC = la.rgb *'; if (!sh.fragmentShader.includes(XY) || !sh.fragmentShader.includes(LC)) throw new Error('desert sand: the library normal changed');
  if (!sh.fragmentShader.includes('#include <color_fragment>') || !sh.fragmentShader.includes('#include <aomap_fragment>')) throw new Error('desert sand: the shader changed');
  sh.fragmentShader = sh.fragmentShader.replace('#include <aomap_fragment>', '{ float cw = smoothstep(.08, .2, length(fwidth(nonPerturbedNormal)) / max(length(fwidth(vViewPosition)), 1e-4)), nd = dot(nonPerturbedNormal, normalize((viewMatrix * vec4(' + SUN.map(v => v.toFixed(4)).join(', ') + ', 0.)).xyz));'
  + ' reflectedLight.directDiffuse *= mix(1., clamp(.2 / max(nd, .02), 1., 3.) * smoothstep(-.005, .04, nd), cw); reflectedLight.directSpecular *= mix(.2, 1., kWet); if (nd > .35) reflectedLight.directDiffuse *= (.35 + (nd - .35) / (1. + 2.5 * (nd - .35))) / nd; }'
  + ' { vec3 wn = inverseTransformDirection(normal, viewMatrix), id = reflectedLight.indirectDiffuse, L = vec3(.2126, .7152, .0722), sv = normalize((viewMatrix * vec4(' + SUN.map(v => v.toFixed(4)).join(', ') + ', 0.)).xyz);'
  + ' float l = dot(id, L), up = clamp(1. - wn.y, 0., 1.), ld = dot(reflectedLight.directDiffuse, L), rl = max(1. + ' + SHR.toFixed(2) + ' * dot(normal - nonPerturbedNormal, sv), .3); vec3 g = vec3(' + SHT.join(', ') + ') * ' + SHG.toFixed(3) + ' + vec3(' + SHW.join(', ') + ') * (' + SHB.toFixed(3) + ' * up + ' + SHF.toFixed(3) + ' * vFoot); float t = ld / (ld + 2. * l * dot(g, L) + 1e-6);'
  + ' vec3 an = diffuseColor.rgb * diffuseColor.rgb * vec3(1., .46, .32); an /= max(dot(an, L), 1e-5); reflectedLight.indirectDiffuse = mix(l * (id / max(l, 1e-6) * ' + SHK[0].toFixed(3) + ' + an * (' + SHK[1].toFixed(3) + ' + ' + SHW.reduce((a, v, i) => a + v * [.2126, .7152, .0722][i], 0).toFixed(3) + ' * (' + SHB.toFixed(3) + ' * up + ' + SHF.toFixed(3) + ' * vFoot))) * rl, id * vec3(.8, .74, .78), t); }' + String.fromCharCode(10) + '#include <aomap_fragment>'); // the shade lit by the blue sky (violet-blue in the open, warmed by the lit sand's bounce on faces tipped toward it), its ripples modelled by the bright sky toward the sun
  sh.vertexShader = 'attribute vec2 rip; varying float vRip, vFoot; varying vec2 vSL;' + String.fromCharCode(10) + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>' + String.fromCharCode(10) + 'vRip = rip.x; vFoot = rip.y; vSL = (modelMatrix * vec4(transformed, 1.)).xz - vec2(' + AX.toFixed(2) + ', ' + F0.toFixed(2) + ');');
  sh.fragmentShader = 'varying float vRip, vFoot; varying vec2 vSL; float kWet = 0., kDamp = 0.;' + String.fromCharCode(10) + SHORE + sh.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>' + String.fromCharCode(10) + 'if (length((vSL - vec2(0., ' + PCZ.toFixed(2) + ')) / vec2(' + (PA + 5).toFixed(1) + ', ' + (PB + 5).toFixed(1) + ')) < 1.) { float a, dd = shoreD(vSL, a), n1 = mgN(vSL * .45 + 3.), n2 = mgN(vSL * 1.7 + 9.), n3 = mgN(vSL * 3.3 + 1.), in0 = smoothstep(-.5, .05, dd);' + ' float W = .7 + 1.5 * smoothstep(.2, .8, .55 * n1 + .45 * (.5 + .3 * sin(2. * a + .7) + .2 * sin(5. * a + 2.9)));' + ' kWet = in0 * (1. - smoothstep(.05 + .15 * n2, .3 + .25 * n2, dd)); kDamp = in0 * (1. - smoothstep(W - .15, W + .9, dd + .25 * (n3 - .5)));' + ' float e = dd - W - .1 * (n2 - .5), cr = smoothstep(-.18, -.02, e) * (1. - smoothstep(.02, .22, e)) * smoothstep(.35, .55, n3), sl = smoothstep(.55, .72, .5 * n1 + .5 * n2) * kDamp * (1. - kWet);' + ' float ck = (1. - smoothstep(0., .035, abs(mgN(vSL * 2.6 + 4.) - .5))) * smoothstep(.3, .1, abs(e + .35)) * smoothstep(.4, .6, n2) * (1. - smoothstep(.05, .2, length(fwidth(vSL))));' + ' float dm = .6 * kDamp + .12 * kWet + .1 * ck; vec3 L3 = vec3(.2126, .7152, .0722), c = diffuseColor.rgb * vec3(1. - dm, 1. - 1.05 * dm, 1. - 1.12 * dm);' + ' c = mix(c, vec3(dot(c, L3)) * vec3(1.05, 1., .93), .55 * sl); c = mix(c, mix(vec3(dot(diffuseColor.rgb, L3)), diffuseColor.rgb, .7) * 1.12, .7 * cr); diffuseColor.rgb = c; }')
    .replace(XY, XY + ' xy *= mix(.5, 1., vRip) * (1. - .9 * max(kWet, kDamp)); ' + XY).replace(LC, 'vec3 lC = mix(vec3(.43, .36, .24), la.rgb, mix(.6, 1., vRip * (1. - kWet))) *').replace('roughnessFactor *= lR;', 'roughnessFactor *= lR; roughnessFactor = mix(max(roughnessFactor, mix(.93, .85, kDamp)), .62, kWet);'); }; } // and their dark troughs eased to the sand's mean; dry sand everywhere but the wet band by the water, darker, smooth, a little glossier
// Wind forms between the ripples and the dunes (per pixel, in the normal only): megaripples 1.4 and 2.6 m apart and 2 to 3 cm high, their
// crests sinuous, breaking into segments and forking where the two sets meet, in patches; fullest on gentle windward sand, none on a slip
// face. They fade in from 8 m (the 10 cm ripples carry the near ground) and out by 150 m, and each set fades where its crests come closer
// than a few pixels, so the low sun gives each a lit rim toward it and a soft shade away without aliasing
{ const fx = Sd.onBeforeCompile, k = Sd.customProgramCacheKey; Sd.onBeforeCompile = function (sh, r) { fx.call(this, sh, r);
  const E = '#include <emissivemap_fragment>'; if (!sh.fragmentShader.includes(E)) throw new Error('desert sand: the shader changed');
  const W = WU.map(v => v.toFixed(3)).join(', ');
  const F = 'float mgN(vec2 p) { vec2 i = floor(p), f = fract(p), u = f * f * (3. - 2. * f); float a = fract(sin(dot(i, vec2(127.1, 311.7))) * 43758.5453), b = fract(sin(dot(i + vec2(1., 0.), vec2(127.1, 311.7))) * 43758.5453),'
    + ' c = fract(sin(dot(i + vec2(0., 1.), vec2(127.1, 311.7))) * 43758.5453), d = fract(sin(dot(i + 1., vec2(127.1, 311.7))) * 43758.5453); return mix(mix(a, b, u.x), mix(c, d, u.x), u.y); }' + String.fromCharCode(10)
    + 'float mgP(float ph) { float f = fract(ph); return f < .72 ? smoothstep(0., .72, f) : smoothstep(1., .72, f); }' + String.fromCharCode(10)
    + 'vec2 mgPh(vec2 p) { vec2 w = vec2(' + W + '); float a = dot(p, w), b = dot(p, vec2(-w.y, w.x)), n2 = mgN(p / 23. + 7.);'
    + ' return vec2(a / 1.4 + 2.4 * mgN(p / 9.) + .9 * mgN(p / 3.7 + 2.) + 1.6 * n2 + .7 * sin(b / 5.3 + 3. * n2), a / 2.6 + 2. * mgN(p / 11. + 3.) + .7 * mgN(p / 4.3 + 6.) + 1.3 * n2 + .5 * sin(b / 7.1 + 1.7)); }' + String.fromCharCode(10)
    + 'float mgH(vec2 p, vec2 am) { vec2 ph = mgPh(p), w = vec2(' + W + '); float a = dot(p, w), b = dot(p, vec2(-w.y, w.x)), fk = smoothstep(.35, .65, mgN(p / 14. + 11.));'
    + ' float br = smoothstep(.3, .7, mgN(vec2(a / 1.8, b / 2.6) + 17.)), pt = .1 + .9 * smoothstep(.4, .75, mgN(p / 17. + 5.));'
    + ' return pt * (.3 + .7 * br) * mix(.02 * am.x * mgP(ph.x), .028 * am.y * mgP(ph.y), fk); }';
  sh.fragmentShader = F + String.fromCharCode(10) + sh.fragmentShader.replace(E, '{ float dv = length(vViewPosition); vec2 fw = fwidth(mgPh(vSL));'
    + ' vec2 am = (1. - smoothstep(.12, .3, fw)) * smoothstep(6., 12., dv) * (1. - smoothstep(120., 155., dv)) * smoothstep(.35, .85, vRip) * (1. - max(kWet, kDamp));'
    + ' if (am.x + am.y > .001) { float h0 = mgH(vSL, am), e = .08; vec2 g = vec2(mgH(vSL + vec2(e, 0.), am) - h0, mgH(vSL + vec2(0., e), am) - h0) / e;'
    + ' normal = normalize(normal + mat3(viewMatrix) * vec3(-g.x, 0., -g.y)); } }' + String.fromCharCode(10) + E); };
  Sd.customProgramCacheKey = () => (k ? k.call(Sd) : '') + 'mg'; }
// Warm dust in the air past DUST[0] metres (as sky.js dunes() o.dust on the far mesh): the near sand's far reach going over to the oasis sky just
// above the horizon behind it (sky.js skyCol at that height: uHor, the aureole toward the sun, the glow's wide term), so the two meet at the rim
const DUST = [100, 260];
{ const fx = Sd.onBeforeCompile, k = Sd.customProgramCacheKey; Sd.onBeforeCompile = function (sh, r) { fx.call(this, sh, r); if (!sh.fragmentShader.includes('#include <opaque_fragment>')) throw new Error('desert sand: the shader changed');
  sh.fragmentShader = sh.fragmentShader.replace('#include <opaque_fragment>', '#include <opaque_fragment>' + String.fromCharCode(10) + '{ vec3 dv = inverseTransformDirection(-vViewPosition, viewMatrix), su = vec3(' + SUN.map(v => v.toFixed(4)).join(', ') + ');'
    + ' dv = normalize(vec3(dv.x, max(dv.y, 0.) + .015 * length(dv.xz), dv.z)); float az = .5 + .5 * dot(normalize(dv.xz), normalize(su.xz)), sd = max(dot(dv, su), 0.);'
    + ' vec3 hz = vec3(1.5, 1.08, .74) + vec3(.75, .34, -.04) * pow(az, 3.) * exp(-11. * dv.y) + vec3(2.3, 1.6, .45) * .22 * pow(sd, 5.);'
    + ' gl_FragColor.rgb = mix(gl_FragColor.rgb, hz, 1. - exp(-max(length(vViewPosition) - ' + DUST[0].toFixed(1) + ', 0.) / ' + DUST[1].toFixed(1) + ')); }'); };
  Sd.customProgramCacheKey = () => (k ? k.call(Sd) : '') + 'dust'; }
// The ripples' strength by place (after the hook above): patches of smooth sand between ripple fields (rpP, two noises 23 m and 7 m), faded on
// faces steeper than about 25 degrees and over crests (the smoothed normal turning fast), and their troughs' dark in the set eased toward the
// sand's mean, so a trough at the low sun reads as warm shade, not an ink line
{ const fx = Sd.onBeforeCompile, k = Sd.customProgramCacheKey; Sd.onBeforeCompile = function (sh, r) { fx.call(this, sh, r);
  const A = 'xy *= mix(.5, 1., vRip)', B = 'la.rgb, mix(.6, 1., vRip'; if (!sh.fragmentShader.includes(A) || !sh.fragmentShader.includes(B)) throw new Error('desert sand: the ripple hook changed');
  const N = 'float rpH(vec2 i) { return fract(sin(dot(i, vec2(127.1, 311.7))) * 43758.5453); } float rpN(vec2 p) { vec2 i = floor(p), f = fract(p), u = f * f * (3. - 2. * f); return mix(mix(rpH(i), rpH(i + vec2(1., 0.)), u.x), mix(rpH(i + vec2(0., 1.)), rpH(i + 1.), u.x), u.y); }'
    + ' float rpP(vec2 p) { return smoothstep(.28, .62, .65 * rpN(p / 23.) + .35 * rpN(p / 7. + 5.)); }';
  sh.fragmentShader = N + String.fromCharCode(10) + sh.fragmentShader.replace(B, 'la.rgb, (.5 + .3 * rpP(vSL)) * mix(.6, 1., vRip')
    .replace(A, '{ float ny = inverseTransformDirection(nonPerturbedNormal, viewMatrix).y, cv = length(fwidth(nonPerturbedNormal)) / max(length(fwidth(vViewPosition)), 1e-4);'
      + ' xy *= .72 * mix(.2, 1., rpP(vSL)) * mix(.25, 1., smoothstep(.86, .95, ny)) * mix(.35, 1., 1. - smoothstep(.04, .14, cv)); } ' + A); };
  Sd.customProgramCacheKey = () => (k ? k.call(Sd) : '') + 'rpA'; }
// At a crest (the smoothed normal turning fast for the metres a pixel spans) the lit side keeps its slope's light right up to the fold and the
// sun leaves it there in a crisp line, where the vertex step's normals had rounded it off into a soft band (facet normals drew a sawtooth)
// (the set's damp patches and shell bits caught the low sun as white blobs, like spilled paint)
// (the 8 m warp over 45 m: the ripples' spacing and heading drift by a fifth and ten degrees from place to place)
const ruv = (x, zl) => [x + 8 * (vn(x / 45 + 2, zl / 45 + 7) - .5) + 2.2 * (vn(x / 17 + 5, zl / 17) - .5) + .8 * (vn(x / 5.5 + 9, zl / 5.5 + 2) - .5) + .25 * (vn(x / 1.9, zl / 1.9 + 4) - .5),
  zl + 8 * (vn(x / 45 + 11, zl / 45 + 3) - .5) + 2.6 * (vn(x / 14 + 1, zl / 14 + 6) - .5) + .9 * (vn(x / 4.5 + 3, zl / 4.5 + 8) - .5) + .3 * (vn(x / 1.7 + 6, zl / 1.7) - .5)];
// edge() in the shader, per pixel: the damp band 20 cm to 1 m wide along the shore, fading softly into the dry sand, the ripples gone smooth
// under it (the 0.5 m tiles' vertices are too coarse to carry it; a strip laid over them was hidden under their chords)
const SHORE = `float shoreD(vec2 p, out float a) { float u = p.x / ${PA.toFixed(1)}, w = (p.y - ${PCZ.toFixed(1)}) / ${PB.toFixed(1)}, q = max(length(vec2(u, w)), 1e-6); a = atan(u, w);
  float qq = q / (1. + .045 * sin(2. * a + 1.9) + .03 * sin(3. * a - .4) + .02 * sin(5. * a + 2.2) + .026 * sin(9. * a + .8) + .016 * sin(6. * a + 2.6));
  return (qq - 1.) * q / max(length(vec2(u / ${PA.toFixed(1)}, w / ${PB.toFixed(1)})), 1e-9); }
`;
const sandMeshes = [], TS = 48, eye = c => c === camera || !!c.userData.portal;
// the sand's vertex colour: the faces turned full to the low sun a little deeper ochre, so they
// glow gold at the top of the curve instead of clipping to cream
// the ripples' relief: none on a slip face, fullest (past 1) on a windward slope rising into the wind (the wet band's in the shader)
const ripK = (nx, nz) => (1 - sm(.3, .5, Math.hypot(nx, nz))) * (1 + .5 * sm(0, .2, -(nx * WU[0] + nz * WU[1])));
function sandCol(nx, nz, l, dC) {
  const dm = 0, f = sm(.25, .85, (nx * SUN[0] + SUN[1] + nz * SUN[2]) / l);
  // (no tint on the faces turned from the sun: under the cast shadows it drew the slip faces khaki against grey, two shades of shade)
  return [(1 - dm) * (1 - .4 * f), (1 - dm * 1.1) * (1 - .45 * f), (1 - dm * 1.25) * (1 - .56 * f)].map(c => c * (1 - .38 * (1 - sm(0, .5, dC)))); } // darker where the casing shuts out the sky
function tile(x0, z0, st, coarse, w = TS, snap = 0, sides = [1, 1, 1, 1], out = null) { // sides: which edges (z0, +x, +z, x0) get a skirt // snap: the boundary's heights put on the straight lines between the snap-metre grid's nodes (no crack against it)
  const n = Math.round(w / st), N = n + 3, hg = new Float32Array(N * N);
  for (let i = 0; i < N; i++) for (let k = 0; k < N; k++) hg[i * N + k] = ground(x0 + (k - 1) * st, z0 + (i - 1) * st);
  const nv = (n + 1) ** 2, pos = new Float32Array(nv * 3), nrm = new Float32Array(nv * 3), col = new Float32Array(nv * 3), uv = new Float32Array(nv * 2), rip = new Float32Array(nv * 2), far = new Uint8Array(nv), idx = [];
  for (let i = 0; i <= n; i++) for (let k = 0; k <= n; k++) { const v = i * (n + 1) + k, c = (i + 1) * N + k + 1; let x = x0 + k * st, zl = z0 + i * st, y = hg[c];
    if (snap && (i === 0 || k === 0 || i === n || k === n)) { const t = (i === 0 || i === n ? x : zl) / snap, a = Math.floor(t + 1e-6), f = t - a;
      y = i === 0 || i === n ? ground(a * snap, zl) * (1 - f) + ground((a + 1) * snap, zl) * f : ground(x, a * snap) * (1 - f) + ground(x, (a + 1) * snap) * f; }
    const r = Math.hypot(x, zl - PCZ); if (r > RJ) { far[v] = 1; x *= RJ / r; zl = PCZ + (zl - PCZ) * RJ / r; y = ground(x, zl); } // past the cut: onto its circle
    const nx = -(hg[c + 1] - hg[c - 1]) / (2 * st), nz = -(hg[c + N] - hg[c - N]) / (2 * st), l = Math.hypot(nx, 1, nz);
    pos.set([AX + x, y, F0 + zl], v * 3); nrm.set([nx / l, 1 / l, nz / l], v * 3); const dC = dCas(x, zl); uv.set(ruv(zl * WU[0] - x * WU[1], x * WU[0] + zl * WU[1] - .7 * y + .7 * Math.exp(-dC / 1.1)), v * 2); // the ripples swing round the casing
    // damp sand darker in a band 30 to 60 cm wide above the water, its edge soft and wandering; the faces turned full to the low sun a little deeper ochre, so they glow gold at the
    // top of the curve instead of clipping to cream
    col.set(sandCol(nx, nz, l, dC), v * 3);
    const lap = (hg[c + 1] + hg[c - 1] + hg[c + N] + hg[c - N] - 4 * hg[c]) / (st * st); // a crest's rounding: the ripples soften over it, as wind-scoured sand does
    rip[v * 2] = ripK(nx, nz) * sm(.05, .45, dC) * (1 - .75 * sm(.1, .5, -lap));
    rip[v * 2 + 1] = sm(.3, 4, shade.h(x, zl) - y) * (.7 + .3 * sm(0, .05, lap)); } // the foot: how deep under the sun's grazing line, lower down a slip face or a cast shadow, where it sees more lit sand (more still in a hollow) // the drift at its foot smooth
  for (let i = 0; i < n; i++) for (let k = 0; k < n; k++) { const a = i * (n + 1) + k, b = a + 1, c = a + n + 1, e = c + 1; if (far[a] && far[b] && far[c] && far[e]) continue; const cx = x0 + (k + .5) * st, cz = z0 + (i + .5) * st; if (w === TS && Math.abs(cx) < 4 && Math.abs(cz - DL) < 4 || w === 8 && Math.abs(cx) < .7 && cz > DL - .1 && cz < DL + 1.3) continue; idx.push(a, c, b, b, c, e); } // the casing's ground: its own finer patch
  const P = coarse ? [...pos] : pos, Nn = coarse ? [...nrm] : nrm, C = coarse ? [...col] : col, U = coarse ? [...uv] : uv, Rp = coarse ? [...rip] : rip;
  if (coarse) { const ring = []; for (let k = 0; k < n; k++) ring.push(k); for (let i = 0; i < n; i++) ring.push(i * (n + 1) + n); for (let k = n; k > 0; k--) ring.push(n * (n + 1) + k); for (let i = n; i > 0; i--) ring.push(i * (n + 1));
    const b0 = P.length / 3; ring.forEach(v => { P.push(pos[v * 3], pos[v * 3 + 1] - .6, pos[v * 3 + 2]); Nn.push(nrm[v * 3], nrm[v * 3 + 1], nrm[v * 3 + 2]); C.push(col[v * 3], col[v * 3 + 1], col[v * 3 + 2]); U.push(uv[v * 2], uv[v * 2 + 1]); Rp.push(rip[v * 2], rip[v * 2 + 1]); });
    ring.forEach((v, j) => { const w = ring[(j + 1) % ring.length], bv = b0 + j, bw = b0 + (j + 1) % ring.length; if (sides[Math.floor(j / n)]) idx.push(v, bv, w, w, bv, bw, v, w, bv, w, bw, bv); }); } // both ways round
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(Nn, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setAttribute('rip', new THREE.Float32BufferAttribute(Rp, 2)); g.setIndex(idx); if (out) out(hg, N); return g; }
const sandMesh = (gs, cast) => { const g = mergeGeometries(gs); g.computeBoundingSphere(); const m = new THREE.Mesh(g, Sd); m.receiveShadow = false; m.castShadow = cast; scene.add(m); sandMeshes.push(m); return m; }; // the casters' shadows from their own map (PS, below), not the sun's
// Drawn as a few merged meshes, each for its own cameras (sight(), below): the eye's fine sand in 96 m chunks (culled whole, and the near sun
// map's redraw takes only the chunk or two under it), the casing's fine patches with its chunk; the mirror's coarse copy (2 to 4 m a vertex,
// the pool's own tiles at 0.5 m) one mesh; and the lens and deep pictures, which see only the water's bed, one 36 m patch of it
const chunks = new Map(), pic = [];
// the eye tiles' own heights (bilinear between their vertices) on a NS m grid out to NR m round the pool, for the near shade (below)
const NR = 240, NS = .5, NN = 2 * NR / NS + 1, NH = new Float32Array(NN * NN);
const toNH = (x0, z0, st, hg, N) => { const oz = Math.round((z0 - PCZ + NR) / NS), ox = Math.round((x0 + NR) / NS);
  for (let j = 0; j <= TS / NS; j++) for (let k = 0; k <= TS / NS; k++) { const u = k * NS / st + 1, v = j * NS / st + 1, a = Math.min(Math.floor(u), N - 2), i = Math.min(Math.floor(v), N - 2), f = u - a, g = v - i, o = i * N + a;
    NH[(oz + j) * NN + ox + k] = (hg[o] * (1 - f) + hg[o + 1] * f) * (1 - g) + (hg[o + N] * (1 - f) + hg[o + N + 1] * f) * g; } };
// a tile's vertex step by its nearest distance from the pool (0: no tile); a skirt only where the neighbour's differs or there is none (between
// equal steps the skirt is not needed, and seen edge-on from a camera in its plane it drew a thin dark line up a dune)
const stepAt = (ti, tk) => { const x0 = ti * TS, z0 = PCZ + tk * TS, dmin = Math.hypot(Math.max(x0, -x0 - TS, 0), Math.max(z0 - PCZ, PCZ - z0 - TS, 0)); return dmin > RJ ? 0 : dmin > 110 ? 1.5 : dmin > 55 ? 1 : .5; };
for (let ti = -5; ti < 5; ti++) for (let tk = -5; tk < 5; tk++) {
  const x0 = ti * TS, z0 = PCZ + tk * TS, dmin = Math.hypot(Math.max(x0, -x0 - TS, 0), Math.max(z0 - PCZ, PCZ - z0 - TS, 0)); if (dmin > RJ) continue;
  const st = stepAt(ti, tk), key = (ti >> 1) + ',' + (tk >> 1), g = tile(x0, z0, st, st > .5, TS, 0, [[0, -1], [1, 0], [0, 1], [-1, 0]].map(([a, b]) => +(stepAt(ti + a, tk + b) !== st)), (hg, N) => toNH(x0, z0, st, hg, N)); // coarser with distance (skirted: no crack where two steps meet)
  chunks.has(key) || chunks.set(key, []); chunks.get(key).push(g); pic.push(dmin < 30 ? g : tile(x0, z0, dmin > 100 ? 4 : 2, true)); } // the pool's own tiles: in its pictures as they are
chunks.get('-1,-1').push(tile(-4, DL - 4, .05, false, 8, .5), // round the casing a vertex every 5 cm, for the drift, scour and shade at its foot
  tile(-.7, DL - .1, .01, false, 1.4, .05)); // in and before the opening every centimetre: the sand in the sill's grooves and banked to its edge
const sandEye = [...chunks.values()].map(gs => sandMesh(gs, false)), sandPic = sandMesh([...pic, tile(-4, DL - 4, .5, false, 8, .5)], false), sandBed = sandMesh([tile(-18, PCZ - 18, .5, false, 36)], false);
// The mirror's copy keeps the sun's maps (the casters' map is never drawn for a camera under the water's plane, below). The bed's copy, seen
// through the water from above, takes the casters' map as the eye's sand does: from the sun's distant map, whose texels this low sun stretches
// five times along the ground, the palms' shadows on the bed were hard dark blocks that broke off at the shore
sandPic.receiveShadow = true;
// The near sand's cast shadows not from the sun's map (whose texels, stretched five times along the ground by the low sun, drew every
// brink's shadow as a staircase) but as the far sand's (shade, above): the sun's grazing line's height on a GS2 m grid turned to the sun (each
// row one march toward it, a step a node), its softness the sun's disc over the distance to the caster. The sand casts nothing into the map;
// the palms, reeds and door do. Each node keeps the grazing line less the ground's own height there, and the shader tests that, interpolated,
// not the mesh's triangles against it: the two disagreed by centimetres at every brink and drew its shadow edge as triangles and steps.
// Past a top the crest is found between the nodes from ground() itself (a crest oblique to the rows otherwise lost a varying part of its
// height row by row: a sawtooth along the edge)
const R2 = 228, GS2 = .5, NG = 2 * R2 / GS2 + 1, SH = Math.hypot(SUN[0], SUN[2]), SX = SUN[0] / SH, SZ = SUN[2] / SH, nearShade = (() => { const tn = SUN[1] / SH, L = new Uint16Array(2 * NG * NG), T = THREE.DataUtils.toHalfFloat;
  const nh = (x, zl) => { const u = Math.min(Math.max((x + NR) / NS, 0), NN - 1.001), w = Math.min(Math.max((zl - PCZ + NR) / NS, 0), NN - 1.001), k = Math.floor(u), i = Math.floor(w), f = u - k, g = w - i, o = i * NN + k;
    return (NH[o] * (1 - f) + NH[o + 1] * f) * (1 - g) + (NH[o + NN] * (1 - f) + NH[o + NN + 1] * f) * g; };
  for (let j = 0; j < NG; j++) { const b = (j - (NG - 1) / 2) * GS2; let G = -1e3, d = 0, hp = -1e3, hq = -1e3;
    for (let i = NG - 1; i >= 0; i--) { const a = (i - (NG - 1) / 2) * GS2, x = a * SX - b * SZ, zl = PCZ + a * SZ + b * SX;
      if (hp > G) { G = hp; d = 0; } G -= tn * GS2; d += GS2;
      if (Math.hypot(a, b) > RJ - 10) { const f = shade.h(x, zl); if (f > G + .05) { G = f; d = 20; } } // past the tiles' reach, the far grid's line (the ranges' shadows)
      const h0 = nh(x, zl); if (hp - h0 > 1.5 * tn * GS2 && hp >= hq && hp > G - .05 && Math.hypot(a, b) < RJ) for (let f = GS2 / 4; f < 2 * GS2; f += GS2 / 4) if (f !== GS2) { const hf = ground(x + f * SX, zl + f * SZ) - tn * f; if (hf > G) { G = hf; d = f; } }
      hq = hp; hp = h0; L[2 * (j * NG + i)] = T(G - h0); L[2 * (j * NG + i) + 1] = T(d); } }
  const t = new THREE.DataTexture(L, NG, NG, THREE.RGFormat, THREE.HalfFloatType); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; return t; })();
{ const fx = Sd.onBeforeCompile, k = Sd.customProgramCacheKey; Sd.onBeforeCompile = function (sh, r) { fx.call(this, sh, r); sh.uniforms.tNG = { value: nearShade };
  if (!sh.fragmentShader.includes('#include <lights_fragment_end>')) throw new Error('desert sand: the shader changed');
  sh.fragmentShader = 'uniform sampler2D tNG;' + String.fromCharCode(10) + sh.fragmentShader.replace('#include <lights_fragment_end>', '#include <lights_fragment_end>' + String.fromCharCode(10)
    + '{ vec2 q = vSL - vec2(0., ' + PCZ.toFixed(2) + '), u = (vec2(dot(q, vec2(' + SX.toFixed(5) + ', ' + SZ.toFixed(5) + ')), dot(q, vec2(' + (-SZ).toFixed(5) + ', ' + SX.toFixed(5) + '))) / ' + GS2.toFixed(2) + ' + ' + ((NG - 1) / 2 + .5).toFixed(1) + ') / ' + NG.toFixed(1) + ';'
    + ' vec2 gd = texture2D(tNG, u).rg; float e = .02 - gd.r, w = max(.006 + .0047 * gd.g, fwidth(e)), c = smoothstep(-w, w, e);'
    + ' reflectedLight.directDiffuse *= c; reflectedLight.directSpecular *= c; causSun *= c; }'); };
  Sd.customProgramCacheKey = () => (k ? k.call(Sd) : '') + 'ng'; }
// Past 50 m the tiles are 1 to 1.5 m a vertex, and a crest oblique to them drew its lit edge as a staircase (the normals interpolated along
// each triangle). There the shading normal is the gradient of a cubic B-spline through the tiles' heights on a 1.5 m grid (on every tile's
// vertices): a smooth surface, so the brink's terminator is one curve
const HBS = 1.5, HBN = 2 * NR / HBS + 1, HB = new Float32Array(HBN * HBN);
for (let i = 0; i < HBN; i++) for (let k = 0; k < HBN; k++) HB[i * HBN + k] = NH[i * 3 * NN + k * 3];
const hbTex = new THREE.DataTexture(HB, HBN, HBN, THREE.RedFormat, THREE.FloatType); hbTex.needsUpdate = true;
{ const fx = Sd.onBeforeCompile, k = Sd.customProgramCacheKey; Sd.onBeforeCompile = function (sh, r) { fx.call(this, sh, r); sh.uniforms.tHB = { value: hbTex };
  const NM = '#include <normal_fragment_maps>'; if (!sh.fragmentShader.includes(NM)) throw new Error('desert sand: the shader changed');
  sh.fragmentShader = 'uniform sampler2D tHB;' + String.fromCharCode(10) + sh.fragmentShader.replace(NM, '{ float kb = smoothstep(50., 62., length(vSL - vec2(0., ' + PCZ.toFixed(2) + ')));'
    + ' if (kb > 0.) { vec2 g = (vSL - vec2(' + (-NR).toFixed(1) + ', ' + (PCZ - NR).toFixed(2) + ')) / ' + HBS.toFixed(2) + ', f = fract(g); ivec2 i0 = ivec2(floor(g)) - 1;'
    + ' vec2 f2 = f * f, f3 = f2 * f, e = 1. - f; vec2 w0 = e * e * e / 6., w1 = (3. * f3 - 6. * f2 + 4.) / 6., w2 = (-3. * f3 + 3. * f2 + 3. * f + 1.) / 6., w3 = f3 / 6.;'
    + ' vec2 d0 = -.5 * e * e, d1 = 1.5 * f2 - 2. * f, d2 = -1.5 * f2 + f + .5, d3 = .5 * f2; vec4 wx = vec4(w0.x, w1.x, w2.x, w3.x), wz = vec4(w0.y, w1.y, w2.y, w3.y), dx = vec4(d0.x, d1.x, d2.x, d3.x), dz = vec4(d0.y, d1.y, d2.y, d3.y);'
    + ' vec2 gr = vec2(0.); for (int b = 0; b < 4; b++) { vec4 h = vec4(texelFetch(tHB, i0 + ivec2(0, b), 0).r, texelFetch(tHB, i0 + ivec2(1, b), 0).r, texelFetch(tHB, i0 + ivec2(2, b), 0).r, texelFetch(tHB, i0 + ivec2(3, b), 0).r);'
    + ' gr += vec2(dot(dx, h) * wz[b], dot(wx, h) * dz[b]); }'
    + ' normal = normalize(mix(normal, normalize(mat3(viewMatrix) * vec3(-gr.x / ' + HBS.toFixed(2) + ', 1., -gr.y / ' + HBS.toFixed(2) + ')), kb)); nonPerturbedNormal = normal; } }' + String.fromCharCode(10) + NM); };
  Sd.customProgramCacheKey = () => (k ? k.call(Sd) : '') + 'hb'; }
// The oasis's casters (palms, reeds, the door and casing, the stones) shadow the sand from a map of their own, fitted to them and looking
// along the sun (built below, onMerged): about a centimetre a texel where the sun's distant map, stretched five times along the ground by
// this low sun, drew a crown's shadow 30 m off as stair-stepped blocks. Read as the sun's disc would cast (PCSS): the blockers found in a
// disc round the pixel, their mean distance along the sun setting the penumbra, a third of the sun's 0.53 degree disc over it and capped
// at 12 cm across (the full disc smeared a crown's shadow 20 m off into mush: a low sun's palm shadow stays crisp, its fronds readable),
// then the share of that disc that sees the sun. The eye's sand only (receiveShadow off), and never for a camera under the water's plane:
// in the pool's mirror it broke the water's reflection march into pink and white stripes
// Both shadows here also take the sun's share the bed's caustics hook (mat.js tileFX, run after them) takes off under the water, causSun
// (shadowed by three's maps only): left whole, it drove the shaded bed's light negative, which the water drew as pink and white stripes
const PS = { tPS: { value: null }, uPM: { value: new THREE.Matrix4() }, uPS: { value: new THREE.Vector4(1, 1, 1, 0) }, uT: uTime };
{ const fx = Sd.onBeforeCompile, k = Sd.customProgramCacheKey; Sd.onBeforeCompile = function (sh, r) { fx.call(this, sh, r); Object.assign(sh.uniforms, PS);
  if (!sh.fragmentShader.includes('#include <lights_fragment_end>') || !sh.vertexShader.includes('#include <begin_vertex>')) throw new Error('desert sand: the shader changed');
  sh.vertexShader = 'varying vec3 vSW;' + String.fromCharCode(10) + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>' + String.fromCharCode(10) + 'vSW = (modelMatrix * vec4(transformed, 1.)).xyz;');
  sh.fragmentShader = 'uniform sampler2D tPS; uniform mat4 uPM; uniform vec4 uPS; uniform float uT; varying vec3 vSW;' + String.fromCharCode(10) + sh.fragmentShader.replace('#include <lights_fragment_end>', '#include <lights_fragment_end>' + String.fromCharCode(10)
    + '{ vec3 q = (uPM * vec4(vSW, 1.)).xyz * .5 + .5; if (!receiveShadow && cameraPosition.y > ' + WY.toFixed(3) + ' && uPS.w > 0. && dot(reflectedLight.directDiffuse, vec3(1.)) > 0. && q.x > 0. && q.x < 1. && q.y > 0. && q.y < 1. && q.z < 1.) {'
    + ' float zr = q.z - .03 / uPS.z, rn = 6.2832 * fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715))) + .618034 * floor(uT * 60.)), bs = 0., bn = 0.;'
    + ' for (int i = 0; i < 12; i++) { float a = rn + float(i) * 2.39996; vec2 o = sqrt((float(i) + .5) / 12.) * vec2(cos(a), sin(a)) * .14 * uPS.xy; float b = texture2D(tPS, q.xy + o).r; if (b < zr) { bs += b; bn += 1.; } }'
    + ' if (bn > 0.) { float pr = clamp(.0016 * (zr - bs / bn) * uPS.z, 1.5 / uPS.w, .06), s = 0.; vec2 R = pr * uPS.xy;'
    + ' for (int i = 0; i < 16; i++) { float a = rn + 1.3 + float(i) * 2.39996; s += step(zr, texture2D(tPS, q.xy + sqrt((float(i) + .5) / 16.) * vec2(cos(a), sin(a)) * R).r); }'
    + ' s = smoothstep(0., 1., s / 16.); reflectedLight.directDiffuse *= s; reflectedLight.directSpecular *= s; causSun *= s; } } }'); };
  Sd.customProgramCacheKey = () => (k ? k.call(Sd) : '') + 'ps'; }
// its floor the bed's deepest point (the water's pictures are cut to reach no lower)
{ let lo = WY; for (let x = -PA - .8; x <= PA + .8; x += .25) for (let zl = PCZ - PB - .8; zl <= PCZ + PB + .8; zl += .25) lo = Math.min(lo, ground(x, zl));
  pools.push([AX - PA - .8, F0 + PCZ - PB - .8, AX + PA + .8, F0 + PCZ + PB + .8, lo - .02, 'dA', ['dA']]); }

// ---------- the lift's doorway, alone in the sand: a slim brushed-steel casing round the doors, its front one piece folded round the
// opening (its edges softly rounded), behind it a box of two halves meeting in one seam down the back; 30 cm of it under the sand ----------
const St = M(z, 'brushedSteel', { nook: 1, color: 0xb4b3af, roughness: .15, macro: .08, swap: 1, uv: [4, 4], dirt: .25, dirtCol: [.6, .48, .32], floor: Y0 + .1 }), BV = .01, DZ = F0 + DL; // grain upright, 4 times the set's fineness
{ const s = new THREE.Shape(), o = CW - BV; s.moveTo(-o, -.3); s.lineTo(o, -.3); s.lineTo(o, CT - BV); s.lineTo(-o, CT - BV); s.lineTo(-o, -.3);
  const hl = new THREE.Path(), w = .55 + BV, t = 2.25 + BV; hl.moveTo(-w, -.1); hl.lineTo(-w, t); hl.lineTo(w, t); hl.lineTo(w, -.1); hl.lineTo(-w, -.1); s.holes.push(hl);
  add(St, new THREE.ExtrudeGeometry(s, { depth: CF - CK - 2 * BV, bevelEnabled: true, bevelThickness: BV, bevelSize: BV, bevelSegments: 3, curveSegments: 1 }).translate(AX, Y0, DZ + CK + BV));
  for (const sx of [-1, 1]) { const g = new RoundedBoxGeometry(CW, CT + .3, CK - CBK - .0015, 3, .02), p = g.attributes.position, u = g.attributes.uv;
    const n = g.attributes.normal; // UVs in metres as the front's, the grain upright on the sides too: the box's own 0-1 per face stretched it to a plain panel
    for (let i = 0; i < p.count; i++) u.setXY(i, (Math.abs(n.getX(i)) > .5 ? p.getZ(i) : p.getX(i)) + sx * CW / 2 + 7.3 * sx, (Math.abs(n.getY(i)) > .5 ? p.getZ(i) : p.getY(i)) + (CT - .3) / 2);
    add(St, g.translate(AX + sx * CW / 2, Y0 + (CT - .3) / 2, DZ + (CK + CBK - .0015) / 2)); } }
for (const sx of [-1, 1]) solid(AX + Math.min(sx * .55, sx * CW), Y0 - .3, DZ + CBK, AX + Math.max(sx * .55, sx * CW), Y0 + CT, DZ + CF);
solid(AX - .55, Y0 + 2.25, DZ + CBK, AX + .55, Y0 + CT, DZ + CF); solid(AX - .55, Y0 - .3, DZ + CBK, AX + .55, Y0 + 2.25, DZ + CK); // the head; the back, right behind the portal's plane
// its face in five sheets: a jamb either side of the opening and an outer panel past it, the head over them, their joints 3 mm dark seams;
// countersunk fixings along the outer panels and the head; a little sand blown onto the sill's front lip
{ const K = P(z, { color: 0x1c1a17, roughness: .8 }), Fx = M(z, 'brushedSteel', { nook: 1, color: 0xb6b4ae, roughness: .22, swap: 1, uv: [2.5, 2.5] }), fz = DZ + CF + BV, H0 = Y0 - .02;
  for (const sx of [-1, 1]) { add(K, new THREE.PlaneGeometry(.0015, 2.25 + .02).translate(AX + sx * .86, H0 + 1.135, fz + .0004));
    add(K, new THREE.PlaneGeometry(CW - .86, .0015).translate(AX + sx * (.86 + CW) / 2, Y0 + 1.32, fz + .0004));
    for (const y of [.18, 1.18, 1.46, 2.12]) add(Fx, new THREE.CylinderGeometry(.0065, .0075, .003, 16).rotateX(PI / 2).translate(AX + sx * 1.04, Y0 + y, fz + .0012));
    for (const x of [.35, .78]) add(Fx, new THREE.CylinderGeometry(.0065, .0075, .003, 16).rotateX(PI / 2).translate(AX + sx * x, Y0 + 2.5, fz + .0012)); }
  add(K, new THREE.PlaneGeometry(2 * CW - .02, .0015).translate(AX, Y0 + 2.25 + .02 + .001, fz + .0004)); // the head's joint over the jambs
  const bz = DZ + CBK - .0004; // the back: each sheet's joint across at 1.32 m, fixings round its edges and along the middle seam
  add(K, new THREE.PlaneGeometry(2 * CW - .02, .0015).rotateY(PI).translate(AX, Y0 + 1.32, bz));
  for (const x of [-1.07, -.05, .05, 1.07]) for (const y of [.16, 1.2, 1.44, 2.5]) add(Fx, new THREE.CylinderGeometry(.0065, .0075, .003, 16).rotateX(PI / 2).translate(AX + x, Y0 + y, bz - .0008));
  // each side as the back: its sheet's joint across at 1.32 m, fixings along its front and back edges
  for (const sx of [-1, 1]) { const xs = AX + sx * (CW + .0004), zm = DZ + (CK + CBK) / 2, zw = CK - CBK;
    add(K, new THREE.PlaneGeometry(zw - .02, .0015).rotateY(sx * PI / 2).translate(xs, Y0 + 1.32, zm));
    for (const zl of [CBK + .08, CK - .08]) for (const y of [.16, 1.2, 1.44, 2.5]) add(Fx, new THREE.CylinderGeometry(.0065, .0075, .003, 16).rotateZ(PI / 2).translate(xs + sx * .0008, Y0 + y, DZ + zl)); }
  // the sill: an extruded aluminium threshold the doors run in, 20 cm deep, its top ribbed 6 mm apart, its front nosing eased; worn bright
  // and dusty (a part-diffuse dust film over the metal, so the low sun lights it instead of the deep sky darkening it); the sand in its
  // grooves is the ground's own (grooveSand, the 1 cm patch)
  const Al = P(z, { color: 0xb3aa9c, roughness: .5, metalness: .55 }), // plain worn aluminium: the brushed set's streaks smeared over 3 mm ribs
    sw = 2 * SL[0], sd = SL[2] - SL[1];
  add(Al, boxUV(new RoundedBoxGeometry(sw, .03, sd, 2, .003).translate(AX, Y0 + .004 - .015, F0 + SL[1] + sd / 2))); // metre UVs: the box's own 0-1 a face smeared the grain across 3 mm ribs
  for (let zr = SL[1] + .004; zr < SL[2] - .003; zr += .006) add(Al, boxUV(new RoundedBoxGeometry(sw, .0045, .0026, 1, .0008).translate(AX, Y0 + .0058, F0 + zr))); }
// the doors' brass brushed fine and even, upright, as the casing: a soft smear of sky and sand in it, dulled only low in the corners
const bb = (color, roughness) => M(z, 'brushedSteel', { nook: 1, color, roughness, swap: 1, uv: [4, 4], macro: .06, dirt: .35, dirtCol: [.5, .4, .28], floor: Y0 });
stop('O', 'dA', liftDoor(z, AX, Y0, DZ, 0, { brass: [bb(0x9a7449, .15), bb(0x86643f, .17)] }));

// ---------- the palms: eleven date palms: two either side of the view from the door, groups on the left and far banks, the axis open ----------
const palms = [[8.4, 8.2, 8.8], [-9.3, 7.4, 10.4], // framing the view from the door
  [15.4, 13.3, 9.6], [16.8, 18.1, 7.2], [15.8, 22.9, 10.9], [12.6, 28.1, 6.6], // the left bank
  [5.8, 30.1, 9.3], [9.2, 28.6, 7.6], [-5.6, 30.9, 8.4], // the far bank, either side of the axis
  [-15.6, 15.9, 8.2], [-15.6, 21.8, 9.9]]; // the right (this last one off the first's shadow line: their trunks' shadows lay one on the other)
// ---------- the spring's growth: reeds in clusters along the far and left banks, low growth in patches along the damp, dry
// fronds fallen under the palms; none on the near shore, nothing solid
const reeds = [], tufts = [], fallen = [], Rs = rng(23), W = (x, zl) => [AX + x, ground(x, zl), F0 + zl];
const shore = a => { let s = 0; while (edge(s * Math.sin(a), PCZ + s * Math.cos(a)) < 0) s += .05; return s; }, at = (a, r, t) => W(r * Math.sin(a) + t * Math.cos(a), PCZ + r * Math.cos(a) - t * Math.sin(a));
// reeds in a few dense, uneven stands along the far and left banks (angle, metres along the shore), gaps of open sand between, tallest in
// their middles and at the water, shorter outward; a few strays; a few broken stems lying at their feet
for (const [a, L] of [[-1.42, 2.2], [-.88, 4.6], [-.42, 3], [.28, 5.2], [.86, 3.4], [1.32, 2.6]]) { const s = shore(a);
  for (let i = 0, n = Math.round(L * 6); i < n; i++) { const u = (2 * Rs() - 1) * Math.sqrt(Rs()), t = u * L / 2 + .3 * Math.sin(5 * a + 3 * u), r = s + .05 + 1.3 * Rs() * Rs() * (1 - .5 * u * u), mid = 1 - u * u;
    reeds.push([...at(a, r, t), (.6 + .8 * mid) * (1 - .55 * sm(0, 1.2, r - s)) * (.75 + .5 * Rs()), Rs() * 6.28]); }
  for (let i = 0; i < 4; i++) reeds.push([...at(a, s + .2 + 1.6 * Rs(), (Rs() - .5) * (L + 3)), .25 + .2 * Rs(), Rs() * 6.28]);
  for (let i = 0; i < 2; i++) reeds.push([...at(a, s + .1 + .5 * Rs(), (Rs() - .5) * L), .22 + .15 * Rs(), Rs() * 6.28, 1.3 + .25 * Rs(), 1, [1, .6]]); }
// low growth in a few irregular patches along the damp (none on the near shore, the view from the door), thick at the water and thinning
// out over a metre or two, none on the dry sand past it: sedge tufts, creeping ground cover (wide and low), grass seedlings (small, thin),
// each patch with its own dead straw lying at the plants' feet. Kinds by the kit's shape multipliers [across, up].
for (const [a0, L, k0] of [[-1.95, 3, .8], [-1.55, 4.5, 1], [-1.1, 2.6, .7], [-.62, 5, 1], [-.1, 4, .9], [.55, 5, 1], [1.1, 3, .9], [1.55, 4, 1], [1.95, 2.4, .6]]) {
  for (let i = 0, n = Math.round(L * 30 * k0); i < n; i++) { const u = (2 * Rs() - 1), a = a0 + u * L / 2 / 9, s = shore(a), q = Rs(), r = s - .05 + (.4 + 2.2 * (1 - u * u)) * q * q, th = 1 - sm(0, 2, r - s), kd = Rs();
    if (Rs() > .35 + .65 * th) continue;
    const P = at(a, r, (Rs() - .5) * .4);
    if (kd < .5) tufts.push([...P, (.3 + .55 * Rs()) * (.55 + .45 * th), Rs() * 6.28]);
    else if (kd < .7) tufts.push([...P, .35 + .5 * Rs(), Rs() * 6.28, .05, 0, [1.4 + .5 * Rs(), .32 + .12 * Rs()]]);
    else if (kd < .9) tufts.push([...P, .14 + .16 * Rs(), Rs() * 6.28, .15 * Rs(), 0, [.6, 1.4]]);
    else tufts.push([...P, .25 + .3 * Rs(), Rs() * 6.28, .1, 1, [1.4, .3]]); } }
// dry fronds dropped from the palms by the water lying on the damp bank, along it, clear of the water; dates dropped round them
for (const [px, pz] of palms) { if (edge(px, pz) > 5) continue;
  for (let i = 0, n = 1 + Math.floor(Rs() * 2), t = 0; i < n && t < 40; t++) { const a = Rs() * 6.28, r = .6 + 2.2 * Rs(), x = px + r * Math.sin(a), zl = pz + r * Math.cos(a), b = a + 1.57 * (Rs() < .5 ? 1 : -1) + (Rs() - .5) * .8, L = 2.4;
    if (edge(x, zl) < .4 || edge(x, zl) > 2.2 || edge(x + L * Math.sin(b), zl + L * Math.cos(b)) < .4) continue;
    fallen.push([...W(x, zl), b]); i++; } }
{ const Dg = [], Dm = M(z, 'plaster', { color: 0x5c3519, roughness: .55, macro: 0, grime: 0, detail: .05 });
  for (const [px, pz] of palms) for (let i = 0, n = 2 + Math.floor(Rs() * 5); i < n; i++) { const a = Rs() * 6.28, r = .5 + 2.4 * Math.sqrt(Rs()), x = px + r * Math.sin(a), zl = pz + r * Math.cos(a); if (edge(x, zl) < .15) continue;
    Dg.push(new THREE.IcosahedronGeometry(1, 1).scale(.016 + .003 * Rs(), .013 + .002 * Rs(), .025 + .005 * Rs()).rotateY(Rs() * 6.28).translate(...W(x, zl)).translate(0, .008, 0)); }
  add(Dm, mergeGeometries(Dg)); }
const palmMeshes = datePalms(z, palms.map(([x, zl, H], i) => { const dx = -x, dz = PCZ - zl, d = Math.hypot(dx, dz), l = .05 + .05 * ((i * 7) % 5) / 4; return [AX + x, ground(x, zl), F0 + zl, H, dx / d * l, dz / d * l]; }), { fallen, own: true, leaf: { color: 0x7d9262, leaf: .08 } }); // the fronds grey-green toward olive (the set's blue-grey went mint under this sky); the low sun let through them at a fraction of a lit face's light (mat.js adds it undivided by pi: at .7 the backlit crowns glowed lime, brighter than the sun on their tops)
spring(z, reeds, tufts);
// the bank: a few stones half sunk at the water's edge (the cracked mud plates read as pasted on; none)
{   const St2 = M(z, 'limestone', { color: 0xa89480, macro: .2 }), Rk = rng(41);
  for (const a of [-.45, -.2, .02, .19, .38, .7, 1.0, 1.55, -.8, 2.9, 3.4, -2.6]) { let s = 0; while (edge(s * Math.sin(a), PCZ + s * Math.cos(a)) < 0) s += .05;
    for (let n = 1 + Math.floor(Rk() * 2), j = 0; j < n; j++) { const r = s - .1 + .9 * Rk(), x = r * Math.sin(a) + (Rk() - .5) * .8, zl = PCZ + r * Math.cos(a) + (Rk() - .5) * .8, sc = .04 + .1 * Rk() * Rk();
      const sg = new THREE.IcosahedronGeometry(1, 2), sp = sg.attributes.position;
      for (let i = 0; i < sp.count; i++) { const v = new THREE.Vector3().fromBufferAttribute(sp, i), k = 1 + .22 * (vn(v.x * 2 + 9 * j + a * 7, v.y * 2 + v.z * 1.7) - .5) + .12 * (vn(v.x * 5 + 3, v.z * 5 + v.y * 3) - .5); sp.setXYZ(i, v.x * k, v.y * k, v.z * k); }
      sg.scale(sc * (1 + .5 * Rk()), sc * (.45 + .25 * Rk()), sc).rotateY(Rk() * 6.28).computeVertexNormals(); sg.translate(AX + x, Math.max(ground(x, zl), WY - .05) - .3 * sc * .5, F0 + zl); add(St2, sg); } } }

// (RRf: a crest rounded over less than the ring step was cut into a sawtooth where it crosses the rings at a slant)
// twice: fine for the eye, a third the vertices each way for the pool's pictures (a zero draw range for the other, as the near tiles)
for (const [NA, gr, mine] of [[1536, 1.013, true], [512, 1.035, false]]) { const rings = [RJ - 4]; for (let s = RJ - 1.5; s < 3600; s = s * gr + .3) rings.push(s); rings.push(3600);
  const pos = new Float32Array(rings.length * NA * 3), idx = [];
  rings.forEach((s, r) => { for (let i = 0; i < NA; i++) { const a = 2 * PI * i / NA, x = s * Math.sin(a), zl = PCZ + s * Math.cos(a), h = (RRf = 1.4 * (s * (gr - 1) + .3), ground0(x, zl) + big(x, zl, s)); RRf = 0;
    pos.set([AX + x, r === rings.length - 1 ? Math.max(h, 30) : h, F0 + zl], (r * NA + i) * 3); } });
  for (let r = 0; r < rings.length - 1; r++) for (let i = 0; i < NA; i++) { const a = r * NA + i, b = r * NA + (i + 1) % NA, c = a + NA, d = b + NA; idx.push(a, c, b, b, c, d); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial()); m.userData.sand = { box: [AX - CW, Y0 - .3, DZ + CBK, AX + CW, Y0 + CT, DZ + CF], under: true, shade, amb: [2.6, 1.75, 1.6], ambLit: [.4, .33, .1], foot: [.4, 8, 1.8, 1, .55, .3], air: [2000, .64, .95, .8, .62], dust: DUST, knee: [.2, 3], sunTint: [.6, .66, .42] }; m.frustumCulled = false; m.onBeforeRender = (r, s, cam, g) => g.setDrawRange(0, eye(cam) === mine ? Infinity : 0); // amb: its shade's sky light toward the near sand's (sky.js gave it a redder brown); under: behind the near sand where they overlap
  scene.add(m); skyOnly.oasis.push(m); }
hashes = null; // the runtime terrain queries use the hash directly after the meshes and height fields are built
// What each camera draws of the oasis, by layers (a hidden mesh costs no draw call, where a zero draw range still cost one): the eye (a
// portal's, the AO and override passes) the fine sand and all; the pool's mirror (under the water's plane) and the ambient bake the coarse
// sand, palms, reeds and door; the lens and deep pictures (above it) the bed, the bank's stones and the reeds only. The eye's set keeps the
// zone's bit (so a mesh drawn on its own with the eye's camera, post.js's cut-out cards, still is); the mirror's and the lens's are bits of
// their own (29, 30, above the zones'), the meshes keeping theirs for good; a mirror or lens camera that sees the zone's bit trades it for
// its kind's for the length of its render, an eye drops the other two (its mask back after). Shadow maps draw every layer (shadow-pass.js), so they always see the eye's casters (the
// coarse sand, the bed and the fine stems cast nothing), however they are drawn. A camera that does not see the zone is left alone.
onMerged(() => {
  const zm = scene.children.filter(m => m.isMesh && m.userData.zone === z.id && !sandMeshes.includes(m)), Z = zm.find(m => !m.isInstancedMesh)?.layers.mask ?? 1;
  const Mi = 1 << 29, L = 1 << 30, K = Mi | L;
  console.assert(!scene.children.some(m => m.layers.mask !== -1 && m.layers.mask & K), 'desert.js: a zone took the oasis layer bits 29-30');
  for (const m of sandMeshes) m.userData.zone = z.id;
  const bed = new Set([sandBed, ...zm.filter(m => /^(limestone|reeds)$/.test(m.material?.userData?.lib))]);
  for (const m of new Set([...zm, ...sandMeshes, ...palmMeshes])) m.layers.mask = m === sandBed ? L : m === sandPic ? Mi : sandEye.includes(m) ? Z : Z | Mi | (bed.has(m) ? L : 0);
  for (const m of palmMeshes) if (m.material?.transparent && m.material.alphaTest > 0) m.material.forceSinglePass = true; // the crowns' cut-out leaves, unblended, depth written: one pass draws both faces as two did (not the reeds: their back faces darkened)
  // each stem's two levels (datePalms, in pairs: fine, mid): the fine for the eye within its reach, else the mid, which alone casts
  const tr = palmMeshes.filter(m => m.material?.userData?.lib === 'dateTrunk'), pairs = []; for (let i = 0; i + 1 < tr.length; i += 2) pairs.push([tr[i], tr[i + 1]]);
  const st = [], was = scene.onBeforeRender, wa = scene.onAfterRender; scene.onBeforeRender = function (r, s, cam, ...a) { was.call(this, r, s, cam, ...a);
    const m0 = cam.layers.mask; if (!(m0 & Z)) { st.push(null); return; } st.push([cam, m0]);
    for (const [f, m] of pairs) { f.layers.mask = f.userData.near ? Z : 0; m.layers.mask = f.userData.near ? Mi : Z | Mi; } // garden.js near(), just run: which stems the eye holds within reach
    cam.layers.mask = eye(cam) || !cam.isPerspectiveCamera ? m0 & ~K : m0 & ~(Z | K) | (cam.parent?.type === 'CubeCamera' || cam.matrixWorld.elements[13] < WY ? Mi : L); };
  // the casters' own shadow map (PS, above): its camera along the sun, fitted to their bounds in its view, a square centimetre or so a texel;
  // drawn again (after the frame, so no draw nests inside another's traversal) whenever what they draw changes (the near crowns' leaflets)
  const cast = [...new Set([...zm, ...palmMeshes])].filter(m => m.castShadow && !sandMeshes.includes(m)), lc = new THREE.OrthographicCamera(), c0 = new THREE.Vector3(AX, WY, F0 + PCZ - 8);
  lc.position.copy(c0).addScaledVector(new THREE.Vector3(...SUN), 300); lc.lookAt(c0); lc.updateMatrixWorld(); lc.layers.enableAll();
  const bx = [1e9, 1e9, -1e9, -1e9], sp = new THREE.Sphere();
  const M4 = new THREE.Matrix4(), fit = () => { const p = sp.center.applyMatrix4(lc.matrixWorldInverse); bx[0] = Math.min(bx[0], p.x - sp.radius); bx[1] = Math.min(bx[1], p.y - sp.radius); bx[2] = Math.max(bx[2], p.x + sp.radius); bx[3] = Math.max(bx[3], p.y + sp.radius); };
  for (const m of cast) { m.geometry.boundingSphere || m.geometry.computeBoundingSphere(); // each instance's own sphere (the whole mesh's spans the grove; the near leaflets are a subset of the cards)
    if (m.isInstancedMesh) for (let i = 0; i < m.count; i++) { m.getMatrixAt(i, M4); sp.copy(m.geometry.boundingSphere).applyMatrix4(M4.premultiply(m.matrixWorld)); fit(); }
    else { sp.copy(m.geometry.boundingSphere).applyMatrix4(m.matrixWorld); fit(); } }
  const tx = Math.max(bx[2] - bx[0], bx[3] - bx[1]) / 4096, Wt = Math.ceil((bx[2] - bx[0]) / tx), Ht = Math.ceil((bx[3] - bx[1]) / tx);
  Object.assign(lc, { left: bx[0], right: bx[0] + Wt * tx, bottom: bx[1], top: bx[1] + Ht * tx, near: 1, far: 520 }); lc.updateProjectionMatrix();
  const rt = new THREE.WebGLRenderTarget(Wt, Ht, { format: THREE.RedFormat, depthTexture: new THREE.DepthTexture(Wt, Ht, THREE.UnsignedIntType) }), ss = new THREE.Scene(), DM = new THREE.MeshDepthMaterial({ side: THREE.DoubleSide });
  ss.matrixWorldAutoUpdate = false; ss.children = cast; // (their parent stays the scene: a list to draw, nothing moved)
  PS.tPS.value = rt.depthTexture; PS.uPM.value.multiplyMatrices(lc.projectionMatrix, lc.matrixWorldInverse); PS.uPS.value.set(1 / (Wt * tx), 1 / (Ht * tx), lc.far - lc.near, 1 / tx);
  let sig = '';
  const drawPS = () => { const s = cast.map(m => (m.count ?? 0) + ':' + (m.instanceMatrix?.version ?? 0)).join(); if (s === sig) return; sig = s; // (not their visibility: post.js hides the cut-out ones for the AO pass)
    const mats = cast.map(m => m.material), vis = cast.map(m => m.visible), t = renderer.getRenderTarget(), f = renderer.getActiveCubeFace(), l = renderer.getActiveMipmapLevel(), en = renderer.shadowMap.enabled;
    cast.forEach(m => { const d = m.customDepthMaterial ?? DM; if (d !== DM) Object.assign(d, { map: m.material.map, alphaMap: m.material.alphaMap, alphaTest: m.material.alphaTest }); m.material = d; m.visible = true; }); renderer.shadowMap.enabled = false; // the map, as three's shadow pass gives a custom depth material (its uv declared only with a map)
    try { renderer.setRenderTarget(rt); renderer.clear(); renderer.render(ss, lc); } finally { cast.forEach((m, i) => { m.material = mats[i]; m.visible = vis[i]; }); renderer.shadowMap.enabled = en; renderer.setRenderTarget(t, f, l); } };
  drawPS(); // now, outside any render, so no picture reads it undrawn
  scene.onAfterRender = function (...a) { const e = st.pop(); if (e) e[0].layers.mask = e[1]; wa.apply(this, a); drawPS(); }; });
noLamps(z); // no lamp reaches the oasis (it has none; the nearest are far off): its materials drop the lamps' loop (mat.js)
export { ground, edge, palms, PCZ, F0, AX, NZ, DL, Y0, WRAP };
