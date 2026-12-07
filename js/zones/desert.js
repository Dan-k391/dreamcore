// The sunset arcade: a broad still pool down the axis of a sandstone arcade, open at its far end onto an endless desert at sunset. Five
// round-shouldered, softly pointed transverse arches on massive square piers, each a deep flat soffit, 5.5 m apart, one behind another, a
// low vault recessed between them, a tall lancet onto the dunes in each bay's side wall; the far arch frames the sun, half set on the dunes,
// on the nave's axis. Pale stone decks each side, the water flush to a vanishing edge at the far opening. The lift (js/zones/lift.js, stop T)
// opens on the axis in a deep pointed recess in the near end wall. It stands at ground level far out at x 0, z -2400 (local x -10.7..10.7
// about the axis, z -1.5..33 from the near wall's face), under its own sky ('desert'): every pool lies on the one plane WY. The dunes are one
// mesh to the horizon (skyOnly, lit in sky.js dunes()).
import * as THREE from 'three';
import { WY, zones, defZone, scene } from '../core.js';
import { M, poolMats, tileFX } from '../mat.js';
import { flats, pools, skyOnly, add, box, solid, fixture, stop } from '../build.js';
import { liftDoor } from '../props/metalwork.js';
import { oliveUrn, daybed } from '../props/garden.js';
import { lantern } from '../props/lights.js';

const PI = Math.PI, AX = 0, Z0 = -2400; // the nave's axis (x) and the near wall's face (z); the nave runs toward +z, the sun ahead
// The proportions are the reference's drawing, measured (art/scenes/sunset-arcade.md, "Proportion record") and refitted for the game's eye
// (1.62 m, 72 degree field) at the lift's door: each ring's springing .6 and crown 1.6 of the nave's half-width above the eye, rings
// stepping down at 5.5 m bays (the drawing's 4.4 m is under the owner's floor), the far opening 31 m off, the pool most of the nave.
const HW = 7, OW = 9.2, BW = 8.6, WT = OW - BW, RX = 10.7, PD = .8; // half-widths: the piers' faces (14 m of nave), their outer faces (2.2 m piers), the side arcades' inner faces (60 cm walls flush with the piers' backs), the ledge outside; the rings' half-depth (1.6 m: sky between them from the door)
const SP = 8.5, CR = SP + 1.25 * HW, XT = 1.3; // the rings spring at 8.5 m and rise 1.25 their half-span to 17.25 m: round shoulders, a clear point; the ring's depth over its crown (2.2 m at the springing, the pier's width)
const NF = 8, FZ = k => 5 + 5.5 * k, ZE = FZ(NF - 1) + PD; // eight free-standing rings 5.5 m apart, the first 5 m off the end wall; the far face (44.3)
const PW = 5, PZ = 1, PF = -1.7, CW = .3; // the pool: half-width (10 m of water), near end (2.5 m from the lift's door), floor; the coping's width
const WS = .45, SS = 5.2, SWT = SP - .36; // the side arcades between the piers: a parapet to the sill, a pointed arch springing at 5.2 m pier to pier, the wall's top under the rings' impost
defZone('dA', { music: 'pool', step: 'stone', amb: { wind: .35, water: .15 }, sky: 'desert', grp: 'dA', curve: 'neutral', lampBase: 'neutral', bounce: true, k: 1, exp: 1.08, fog: [.5, .32, .2, .00002], bloom: .05,
  shaft: 0 /* the shafts are a grey airlight: round the setting sun they washed the far sky pale */, hum: 0, water: 1, air: 1, wet: .7, box: [AX - RX - .1, Z0 - 1.6, AX + RX + .1, Z0 + ZE + 1.1], probe: [AX, 2, Z0 + ZE / 2], band: -99, bandCol: [1, 1, 1], shimmer: .25, caus: 1,
  env: [[AX - BW, PF - .2, Z0], [AX + BW, CR + XT, Z0 + ZE]] });
const z = zones.dA;
poolMats(z); const Bs = tileFX(M(z, 'honed', { color: 0xa2dcdc, roughness: .45, macro: .1, grime: 0 }), z); // the basin: large honed slabs in a pale turquoise finish, as such a reflecting pool is lined: the near water reads turquoise, the slabs' joints visible but quiet (a small tile grid showed through the mirror as a contrasting net)
const As = M(z, 'limestone', { uv: [.3, .45], wear: .12, dirt: .05, macro: .1, detail: .35, grime: 0 }); As.color.setRGB(1.38, 1.06, .62); // pale cream ashlar: great smooth blocks 1.33 x .67 m, fine pits, faint eased joints, each block its own tone (the travertine set's bands and voids read as wood grain on the walls)
const Dk = M(z, 'limestone', { uv: [.27, .4], roughness: .42, dirt: .04, wear: 0, macro: .06, grime: 0 }); Dk.color.setRGB(1.75, 1.55, 1.24); // the decks: big honed pale slabs, 1.5 x .75 m, softly glossy (the travertine set's bands read as planks along the decks)
const Kb = M(z, 'travertine', { uv: [.5, .75], roughness: .4, dirt: .05, wear: 0, macro: .05, grime: 0 }); Kb.color.setRGB(1.32, 1.27, 1.15); // the coping: pale honed travertine, flush with the deck
const Hs = M(z, 'honed', { color: 0xf0d6a8, roughness: .5, macro: .1, grime: 0 }); // the side openings' sills: one large honed slab each (the travertine's bands read as planks there)
const T = Bs, A = (m, g, own) => add(m, g.translate(AX, 0, Z0), own), B = (m, x1, y1, z1, x2, y2, z2) => box(m, AX + x1, y1, Z0 + z1, AX + x2, y2, Z0 + z2);
const S = (x1, y1, z1, x2, y2, z2) => solid(AX + x1, y1, Z0 + z1, AX + x2, y2, Z0 + z2);
// a two-centred arch, softly pointed when its rise is a little over its half-span (centres close to the middle: broad shoulders, a small point), from (-a, ys) over the crown at yc to (a, ys), n points a side
const arch = (a, ys, yc, n = 32) => { const h = yc - ys, R = (a + h * h / a) / 2, c = R - a, t1 = Math.acos(c / R), p = [];
  for (let i = 0; i <= n; i++) { const t = t1 * i / n; p.push([-(-c + R * Math.cos(t)), ys + R * Math.sin(t)]); }
  for (let i = n - 1; i >= 0; i--) { const t = t1 * i / n; p.push([-c + R * Math.cos(t), ys + R * Math.sin(t)]); } return p; };
const shape = pts => { const s = new THREE.Shape(); pts.forEach(([x, y], i) => i ? s.lineTo(x, y) : s.moveTo(x, y)); return s; };
const ext = (s, d) => new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false });
// an outline open at the bottom (an arch through a wall): the wall [-w, w] x [y0, y1] with the opening's points run in from its foot
const portalWall = (w, y0, y1, open) => shape([[-w, y0], [open[0][0], y0], ...open, [open.at(-1)[0], y0], [w, y0], [w, y1], [-w, y1]]);

// ---------- the platform, the decks, the pool ----------
B(As, -RX, -2.2, -1.5, -BW, -.2, ZE + 1); B(As, BW, -2.2, -1.5, RX, -.2, ZE + 1); // the platform's sides under the bay walls and the ledges outside
B(Dk, -RX, -.2, -1.5, -BW - WT, 0, ZE + 1); B(Dk, BW + WT, -.2, -1.5, RX, 0, ZE + 1); // the ledges outside the side openings
B(T, -BW, PF - .2, -1.5, BW, -.2, PZ); B(T, -BW, PF - .2, PZ, -PW, -.2, ZE); B(T, PW, PF - .2, PZ, BW, -.2, ZE); // the masses under the decks: their faces are the basin's walls
B(T, -PW, PF - .3, PZ, PW, PF, ZE + .3); // the basin's floor
{ const st = [-.28, -.56, -.84, -1.12, -1.4]; st.forEach((y, i) => B(T, -PW, PF, PZ + .4 * i, PW, y, PZ + .4 * (i + 1))); // steps down across the near end, under water from the coping down
  flats.push([AX - PW, Z0 + PZ, AX + PW, Z0 + ZE + .3, (x, zz) => st[Math.floor((zz - Z0 - PZ) / .4)] ?? PF]); }
pools.push([AX - PW, Z0 + PZ, AX + PW, Z0 + ZE + .3, PF, 'dA', ['dA']]);
B(Dk, -BW, -.2, -1.5, BW, 0, PZ - CW); B(Dk, -BW, -.2, PZ - CW, -PW - CW, 0, ZE); B(Dk, PW + CW, -.2, PZ - CW, BW, 0, ZE); // the decks
B(Kb, -PW - CW, -.2, PZ - CW, PW + CW, 0, PZ); B(Kb, -PW - CW, -.2, PZ, -PW, 0, ZE); B(Kb, PW, -.2, PZ, PW + CW, 0, ZE); // the coping round the water, flush with the deck
// the vanishing edge: a stone weir across the far end 5 mm under the surface, the water running over it into a dark trough below
B(As, -PW, PF, ZE, PW, WY - .005, ZE + .3); B(As, -PW, -2.2, ZE + .3, PW, -.75, ZE + 1); B(As, -BW, -2.2, ZE, -PW, -.2, ZE + 1); B(As, PW, -2.2, ZE, BW, -.2, ZE + 1);
// the decks end at the far opening: the terrace beyond under the paving
B(Dk, -BW - WT, -.2, ZE, -PW, 0, ZE + 1); B(Dk, PW, -.2, ZE, BW + WT, 0, ZE + 1);

// ---------- the arcade: eight free-standing rings over the open nave, a side arcade from pier to pier, open to the sky ----------
// a curved band of masonry between two arch outlines (as many points each) from z0 to z1: its two faces (voussoirs: joints radiate, own UVs
// radial x along the curve, metres), its soffit and its back (courses along the curve); the feet stand on the piers' tops, unseen
const band = (inn, out, z0, z1) => { const pos = [], uv = [], idx = [], quad = (P, U) => { const o = pos.length / 3; P.forEach(p => pos.push(...p)); U.forEach(u => uv.push(...u)); idx.push(o, o + 2, o + 1, o, o + 3, o + 2); };
  const n = inn.length, L = [0]; for (let i = 1; i < n; i++) L.push(L[i - 1] + Math.hypot((inn[i][0] + out[i][0] - inn[i - 1][0] - out[i - 1][0]) / 2, (inn[i][1] + out[i][1] - inn[i - 1][1] - out[i - 1][1]) / 2));
  const r = i => Math.hypot(out[i][0] - inn[i][0], out[i][1] - inn[i][1]);
  for (let i = 0; i < n - 1; i++) { const j = i + 1, P = (p, zz) => [p[0], p[1], zz];
    quad([P(inn[i], z0), P(inn[j], z0), P(out[j], z0), P(out[i], z0)], [[0, L[i]], [0, L[j]], [r(j), L[j]], [r(i), L[i]]]); // the face toward the lift
    quad([P(inn[j], z1), P(inn[i], z1), P(out[i], z1), P(out[j], z1)], [[0, L[j]], [0, L[i]], [r(i), L[i]], [r(j), L[j]]]); // the face toward the sun
    quad([P(inn[i], z1), P(inn[j], z1), P(inn[j], z0), P(inn[i], z0)], [[z1, L[i]], [z1, L[j]], [z0, L[j]], [z0, L[i]]]); // the soffit
    quad([P(out[i], z0), P(out[j], z0), P(out[j], z1), P(out[i], z1)], [[z0, L[i]], [z0, L[j]], [z1, L[j]], [z1, L[i]]]); } // the back, under its coping
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g; };
const Ws = M(z, 'limestone', { uv: [.3, .45], wear: .45, dirt: .22, macro: .2, detail: .5, grime: 0 }); Ws.color.setRGB(1.3, 1.02, .64); // the copings: the same stone weathered where the rain and sand strike
const intra = arch(HW, SP, CR), extra = arch(OW, SP, CR + XT), cope = arch(OW + .1, SP - .02, CR + XT + .16); // the ring 2.2 m deep at its springing, 1.3 at its crown (thicker at the haunches, as a thrust line wants); its coping 10-16 cm over
for (let k = 0; k < NF; k++) { const z1 = FZ(k) - PD, z2 = FZ(k) + PD;
  A(As, band(intra, extra, z1, z2), true); A(Ws, band(extra, cope, z1 - .07, z2 + .07), true);
  for (const sx of [-1, 1]) { B(As, sx > 0 ? HW : -OW, -.2, z1, sx > 0 ? OW : -HW, SP, z2); S(sx > 0 ? HW : -OW, -.2, z1, sx > 0 ? OW : -HW, CR, z2); // the pier
    B(As, sx > 0 ? HW - .28 : -HW - .02, SP - .36, z1 - .02, sx > 0 ? HW + .02 : .28 - HW, SP - .08, z2 + .02); // the impost at the springing: a plain stone band 28 cm proud across the pier's face that hides the wash's lamp from the walk below
    B(As, sx > 0 ? OW - .02 : -OW - .1, SP - .36, z1 - .02, sx > 0 ? OW + .1 : .02 - OW, SP - .08, z2 + .02); // and round its back
    B(As, sx > 0 ? HW - .12 : -OW - .12, -.2, z1 - .12, sx > 0 ? OW + .12 : .12 - HW, .35, z2 + .12); } } // a plinth course at its foot
// the bays: between the piers each side a side arcade 60 cm thick, a parapet to the sill, a pointed arch from pier to pier springing at 5.2 m, its spandrel to a coping under the rings' imposts: the row tied lengthwise, the desert framed from the decks
const bays = [[0, FZ(0) - PD]]; for (let k = 1; k < NF; k++) bays.push([FZ(k - 1) + PD, FZ(k) - PD]);
bays.forEach(([a, b]) => { const w = (b - a) / 2, m = (a + b) / 2, op = arch(w, SS, SS + 1.25 * w);
  const s = shape([[-w, SWT], ...op, [w, SWT]]);
  for (const sx of [-1, 1]) { const x1 = sx > 0 ? BW : -OW, x2 = sx > 0 ? OW : -BW;
    A(As, ext(s, WT).rotateY(-PI / 2).translate(sx > 0 ? OW : -BW, 0, m)); B(As, x1, -.2, a, x2, WS - .02, b); // the spandrel, the parapet
    B(Hs, x1 - .04, WS - .02, a + .002, x2 + .04, WS + .01, b - .002); // a honed stone sill slab with a nosing each side
    B(Ws, x1 - .08, SWT, a, x2 + .08, SWT + .16, b); } }); // the wall's coping
// keeping you in: an unseen wall the length of each side arcade, in the middle of its depth, from the deck to far over any jump, and an unseen pane across the far opening
for (const sx of [-1, 1]) S(sx * (BW + WT / 2) - .05, -.2, -1.5, sx * (BW + WT / 2) + .05, 40, ZE + 1);
S(-OW, PF - .2, ZE - .05, OW, 40, ZE);

// ---------- the near wall: a free-standing stone gate with a deep pointed recess, the lift's doorway at its back ----------
const EH = 11.4, rec = arch(1.3, 3, 4.4); // the gate's height: under the first ring's springing seen from the far end, over the archivolt
A(As, ext(portalWall(OW, -.2, EH, rec), 1.2).translate(0, 0, -1.2));
A(As, ext(portalWall(1.32, -.2, 4.5, [[-.55, 2.25], [.55, 2.25]]), .3).translate(0, 0, -1.5));
B(Ws, -OW - .12, EH, -1.62, OW + .12, EH + .22, .12); B(As, -OW - .12, -.2, -1.62, OW + .12, .35, .12); // its coping and plinth
S(-OW, -.2, -1.5, -1.3, 40, 0); S(1.3, -.2, -1.5, OW, 40, 0); S(-1.3, 2.9, -1.5, 1.3, 40, 0); S(-1.3, -.2, -1.5, -.55, 2.9, -1.2); S(.55, -.2, -1.5, 1.3, 2.9, -1.2);
// a pointed archivolt round the recess, 25 cm proud of the wall: the doorway framed in depth, a second order as the rings have
{ const o = arch(1.75, 3.2, 5.1); A(As, ext(shape([[-2.6, -.2], [-1.75, -.2], ...o, [1.75, -.2], [2.6, -.2], ...arch(2.6, 3.4, 6.8).reverse()]), .3)); S(-2.6, -.2, 0, -1.75, 6.8, .3); S(1.75, -.2, 0, 2.6, 6.8, .3); } // its opening stepped back 45 cm from the recess's, clear of the first sight from the door
stop('T', 'dA', liftDoor(z, AX, 0, Z0 - 1.5, 0));

const GOLD = new THREE.Color(1, .6, .25); // the pier lights a warm gold (about 2700 K): honey on the stone, not orange
// ---------- light: each pier's foot an uplight in the deck washing its face up from the deck, its head a line on the impost's top lighting the ring's soffit from its springing (32 fixtures) ----------
const pierLights = (z, sx, fz) => { fixture(z, AX + sx * (HW - .24), SP - .05, Z0 + fz, 20, [0, 0, PD - .15], GOLD, { dir: [-.7 * sx, 1, 0], cone: 1.5, p: 1.3 }); // a line along the impost's top, aimed up the soffit and in over the nave: the springing glows, the soffit bright near it and darker toward the crown
  fixture(z, AX + sx * (HW - .8), .03, Z0 + fz, 32, undefined, GOLD, { dir: [.12 * sx, 1, 0], cone: 1.5, p: 3, back: 0 }); }; // a broad soft beam half a metre off the face: no cone's edge on the stone, a warm wash brightest low that climbs the pier and fades
const Gl = M(null, 'opalPanel', { emit: [0xffa24a, .45] }), Br = M(z, 'brass', { roughness: .4, dirt: .5 });
for (let k = 0; k < NF; k++) for (const sx of [-1, 1]) { pierLights(z, sx, FZ(k));
  A(Br, new THREE.CylinderGeometry(.075, .075, .006, 32).translate(sx * (HW - .8), .003, FZ(k))); A(Gl, new THREE.CylinderGeometry(.052, .052, .006, 32).translate(sx * (HW - .8), .0035, FZ(k))); } // the uplight's lens in its brass ring, flush in the deck

// ---------- on the decks, in symmetry, one group in each bay against its side arcade, the walk along the water clear: an olive in a
// stone urn by the nearer pier, a daybed before the opening (its head toward the lift), a pierced lantern on a stone block at its foot ----------
const Bl = M(z, 'travertine', { uv: [.5, .5], wear: .4, roughness: .7 }); Bl.color.setRGB(1.3, 1.18, 1);
bays.forEach(([a, b], i) => { const m = a + 2.15, u = a + .65, lz = b - .35;
  for (const sx of [-1, 1]) {
    oliveUrn(z, AX + sx * 7.75, 0, Z0 + u, sx * 1.1, { height: 3.2, leaves: 9000, urn: 1.1, girth: 1.2, trunk: 1.8, spread: .82, leaf: 3, urnStone: 'limestone', bark: 0xb3ab9c, urnColor: 0xf3e7d2, dirt: .2 }); // a dense rounded silver-green crown on a sturdy trunk, in a big round pale stone urn
    daybed(z, AX + sx * 7.75, 0, Z0 + m, 0, { throw: true, wood: 0xe2cfae }); // pale limed oak under the cream cushions
    const lx = sx * 6.95; // at the daybed's foot by the farther pier's corner
    B(Bl, lx - .22, 0, lz - .22, lx + .22, .34, lz + .22); B(Bl, lx - .25, .34, lz - .25, lx + .25, .42, lz + .25); // a dressed block, its cap proud
    lantern(z, AX + lx, .42, Z0 + lz, sx * .3, { power: i < 4 ? 6 : 0, size: 1.5 }); } }); // the nearer four bays' lanterns light the deck round them (the zone's last 8 of 40 fixtures), the farther ones glow

// ---------- the desert: dunes from the platform's foot to the horizon ----------
// Heights in the place's own frame (x about the axis, z from the near wall). Soft asymmetric ridges at three sizes, rising with the
// distance from the platform; inside a low valley along the axis ahead their crests stay under the sun's line from the deck, so the
// sun sits half set on the far crests. The mesh: rings round the platform's rectangle, close-set near it, a few km out to the rim.
const hs = (x, y) => { const v = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return v - Math.floor(v); };
const vn = (x, y) => { const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, u = f * f * (3 - 2 * f), w = g * g * (3 - 2 * g);
  return (hs(i, j) * (1 - u) + hs(i + 1, j) * u) * (1 - w) + (hs(i, j + 1) * (1 - u) + hs(i + 1, j + 1) * u) * w; };
const ridge = t => { const f = t - Math.floor(t), g = f < .72 ? f / .72 : (1 - f) / .28; return g * g * (3 - 2 * g); }; // a long windward slope, a short steep lee (a sharp crest staircased on the mesh's facets seen from the lancets)
const sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const RZ1 = -1.5, RZ2 = ZE + 1, CZ = (RZ1 + RZ2) / 2, HZ = (RZ2 - RZ1) / 2, SY = -.8; // the platform's rectangle; the sand at its foot
const SUN = .0155; // the sun's line from the deck's eye: its dir [0, .0155, 1] in sky.js
function dune(x, zz, s) { // s: distance from the platform
  const w = 18 * (vn(x / 140, zz / 140) - .5) + 22 * (vn(x / 55 + 4, zz / 55 + 2) - .5), w2 = 60 * (vn(x / 500 + 7, zz / 500) - .5); // warped: no two crests alike
  // the long windward slopes face the sun (+z), so from the side openings they are lit and the short lee faces shaded; crests run on the diagonal, stacked to either side
  let h0 = 3.2 * ridge((x * .68 - zz * .73 + w) / 26) * (.25 + 1.1 * vn(x / 40 + 6, zz / 40));
  const h1 = 11 * ridge((x * .62 - zz * .78 + w) / 70) * (.5 + vn(x / 90 + 3, zz / 90)), h2 = 16 * ridge((x * .55 - zz * .83 + w2) / 260) * (.4 + .8 * vn(x / 400, zz / 400 + 5));
  const h3 = 20 * ridge((x * .95 + zz * .3 + 2 * w2) / 900) * (.5 + .7 * vn(x / 1400 + 9, zz / 1400));
  const h4 = 26 * ridge((x * .99 + zz * .15 + 3 * w2) / 1900 + .3) * (.4 + .8 * vn(x / 2600 + 2, zz / 2600 + 4)); // the great far ranges, overlapping along the skyline
  let h = SY + .25 * (vn(x / 9, zz / 9) - .5) + h1 * sm(20, 140, s) + 1.4 * h2 * sm(20, 200, s) + h3 * sm(200, 1300, s) + h4 * sm(900, 2800, s);
  const dz = zz - ZE; if (dz > 0) { const c = 1 - sm(.05, .3, Math.abs(x) / (dz + 30)), cap = (1.2 + SUN * (dz + ZE) * (.55 + .45 * sm(40, 1600, dz))) * (1 - .75 * vn(x / (40 + dz * .12) + 1, dz / 90) * sm(.006, .03, Math.abs(x) / (dz + 30))); // the skyline rolls: crests dip across the opening (never over the sun's line, seen from either end), full height only on the axis where the sun sets
    const hv = 1.05 * cap * ridge((x * .3 + w) / 40 - 4 * Math.log(1 + dz / 120)) * (.45 + .55 * vn(x / 70 + 3, zz / 70)); // layered swells across the line of sight, their period growing with distance (30 m near, 4 times that 360 m out) as a phase in z alone: divided by the distance it turned angular, rays toward the sun
    const v = .3 * Math.max(h - SY, 0) + hv, k = .25 * cap, q = Math.min(1, Math.max(0, .5 + .5 * (cap - v) / k));
    h = h * (1 - c) + (SY + cap + (v - cap) * q - k * q * (1 - q)) * c; h0 *= 1 - .6 * c; } // the valley toward the sun: its own swells under the sun's line, the near crests further under it than the far, so they stand in layers (a min() to the line made a plain)
  return h + h0 * sm(1.5, 9, s); }
{
  const NA = 512, rings = [0]; for (let s = .6; s < 3600; s = s * 1.04 + .5) rings.push(s); // close enough that a swell of 30 m is not faceted into rays
  const corners = [[RX, HZ], [-RX, HZ], [-RX, -HZ], [RX, -HZ]].map(([x, y]) => Math.atan2(y, x));
  const angs = Array.from({ length: NA }, (_, i) => -PI + 2 * PI * i / NA).concat(corners).sort((a, b) => a - b);
  const n = angs.length, pos = new Float32Array(rings.length * n * 3), idx = [];
  rings.forEach((s, r) => angs.forEach((a, i) => { const c = Math.cos(a), sn = Math.sin(a), e = Math.min(RX / Math.abs(c || 1e-9), HZ / Math.abs(sn || 1e-9)); // to the rectangle's edge along a
    const x = (e + s) * c, zz = CZ + (e + s) * sn, last = r === rings.length - 1;
    pos.set([AX + x, last ? Math.max(dune(x, zz, s), 30) : dune(x, zz, s), Z0 + zz], (r * n + i) * 3); }));
  for (let r = 0; r < rings.length - 1; r++) for (let i = 0; i < n; i++) { const a = r * n + i, b = r * n + (i + 1) % n, c = a + n, d = b + n; idx.push(a, b, c, b, d, c); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial()); m.userData.sand = { box: [AX - OW, -2.2, Z0 - 1.5, AX + OW, CR + XT + .2, Z0 + ZE + 1] }; m.frustumCulled = false;
  scene.add(m); skyOnly.desert.push(m);
}
