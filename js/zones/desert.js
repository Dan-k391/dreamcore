// The sunset arcade: a broad still pool down the axis of a monumental sandstone arcade, open at its far end onto an endless desert at
// sunset. Six softly pointed transverse arches on massive square piers, 6.46 m apart, one behind another, a plain ashlar vault between
// them, a broad arched opening onto the dunes in each bay's side wall; the far arch frames the sun, half set on the dunes, on the nave's
// axis. Pale stone decks each side, the water flush to a vanishing edge at the far opening. The lift (js/zones/lift.js, stop T) opens on
// the axis in a deep pointed recess in the near end wall. It stands at ground level far out at x 0, z -2400 (local x -12.6..12.6 about
// the axis, z -1.5..36.7 from the near wall's face), under its own sky ('desert'): every pool lies on the one plane WY. The dunes are one
// mesh to the horizon (skyOnly, lit in sky.js dunes()).
import * as THREE from 'three';
import { WY, zones, defZone, scene } from '../core.js';
import { M, poolMats, tileFX } from '../mat.js';
import { flats, pools, skyOnly, add, box, solid, fixture, stop } from '../build.js';
import { liftDoor } from '../props/metalwork.js';
import { oliveUrn, daybed } from '../props/garden.js';
import { lantern } from '../props/lights.js';

const PI = Math.PI, AX = 0, Z0 = -2400; // the nave's axis (x) and the near wall's face (z); the nave runs toward +z, the sun ahead
const NW = 8.5, HW = 8.9, OW = 10.6, BW = 9.6, RX = 12.1, PD = .95; // half-widths: the pilasters' faces (17 m of nave), the piers' faces, their outer faces (2.1 m piers with their pilasters, 1.9 deep; the bay walls 1 m thick), the bay walls' inner faces, the ledge outside; the piers' half-depth
const CR = 22, SP = CR - 1.15 * HW, TOP = 25.2; // the outer arch's crown (1.24 its span) and spring at 11.8 m (its rise 1.15 its half-span: broad shoulders and a soft point, between round and Gothic; 1.05 read round, 1.2 Gothic), the masonry's top
const NF = 8, FZ = k => 2.45 + 6.2 * k, ZE = FZ(NF - 1) + PD; // the transverse frames' middles, 6.2 m apart (seven bays: eight rings nest down to a small far arch in the first sight, each bay still broad); the far face (46.8)
const PW = 5.2, PZ = 1, PF = -1.7, CW = .3; // the pool: half-width (10.4 m of water), near end (2.5 m from the lift's door), floor; the coping's width
const VS = SP, VC = CR + 1.2; // the vault between the frames: springs from the bay walls' tops at the arches' springing, its crown over theirs
const WA = 1.5, WS = .45, WC = SP - .55, WP = WC - 1.45 * WA; // the side openings, tall narrow lancets with a soft point: half-width (3 m), sill, spring, crown just under the arches' springing
defZone('dA', { music: 'pool', step: 'stone', amb: { wind: .35, water: .15 }, sky: 'desert', grp: 'dA', curve: 'neutral', lampBase: 'neutral', bounce: true, k: 1, exp: 1.1, fog: [.5, .32, .2, .00002], bloom: .05,
  shaft: 0 /* the shafts are a grey airlight: round the setting sun they washed the far sky pale */, hum: 0, water: 1, air: 1, wet: .7, box: [AX - RX - .1, Z0 - 1.6, AX + RX + .1, Z0 + ZE + 1.1], probe: [AX, 2, Z0 + 23], band: -99, bandCol: [1, 1, 1], shimmer: .25, caus: 1,
  env: [[AX - BW, PF - .2, Z0], [AX + BW, VC, Z0 + ZE]] });
const z = zones.dA;
poolMats(z); const Bs = tileFX(M(z, 'honed', { color: 0xa2dcdc, roughness: .45, macro: .1, grime: 0 }), z); // the basin: large honed slabs in a pale turquoise finish, as such a reflecting pool is lined: the near water reads turquoise, the slabs' joints visible but quiet (a small tile grid showed through the mirror as a contrasting net)
const As = M(z, 'limestone', { uv: [.3, .45], wear: .3, dirt: .08, macro: .25, detail: .5, grime: 0 }); As.color.setRGB(1.34, 1.08, .7); // pale cream ashlar: great smooth blocks 1.33 x .67 m, fine pits, faint eased joints, each block its own tone (the travertine set's bands and voids read as wood grain on the walls)
const Dk = M(z, 'limestone', { uv: [.27, .4], roughness: .55, dirt: .06, wear: 0, macro: .08, grime: 0 }); Dk.color.setRGB(1.55, 1.38, 1.12); // the decks: big honed pale slabs, 1.5 x .75 m, softly glossy (the travertine set's bands read as planks along the decks)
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
B(Dk, -RX, -.2, -1.5, -OW, 0, ZE + 1); B(Dk, OW, -.2, -1.5, RX, 0, ZE + 1); // the ledges outside the side openings
B(T, -BW, PF - .2, -1.5, BW, -.2, PZ); B(T, -BW, PF - .2, PZ, -PW, -.2, ZE); B(T, PW, PF - .2, PZ, BW, -.2, ZE); // the masses under the decks: their faces are the basin's walls
B(T, -PW, PF - .3, PZ, PW, PF, ZE + .3); // the basin's floor
{ const st = [-.28, -.56, -.84, -1.12, -1.4]; st.forEach((y, i) => B(T, -PW, PF, PZ + .4 * i, PW, y, PZ + .4 * (i + 1))); // steps down across the near end, under water from the coping down
  flats.push([AX - PW, Z0 + PZ, AX + PW, Z0 + ZE + .3, (x, zz) => st[Math.floor((zz - Z0 - PZ) / .4)] ?? PF]); }
pools.push([AX - PW, Z0 + PZ, AX + PW, Z0 + ZE + .3, PF, 'dA', ['dA'], [.06, .17, .17]]);
B(Dk, -BW, -.2, -1.5, BW, 0, PZ - CW); B(Dk, -BW, -.2, PZ - CW, -PW - CW, 0, ZE); B(Dk, PW + CW, -.2, PZ - CW, BW, 0, ZE); // the decks
B(Kb, -PW - CW, -.2, PZ - CW, PW + CW, 0, PZ); B(Kb, -PW - CW, -.2, PZ, -PW, 0, ZE); B(Kb, PW, -.2, PZ, PW + CW, 0, ZE); // the coping round the water, flush with the deck
// the vanishing edge: a stone weir across the far end 5 mm under the surface, the water running over it into a dark trough below
B(As, -PW, PF, ZE, PW, WY - .005, ZE + .3); B(As, -PW, -2.2, ZE + .3, PW, -.75, ZE + 1); B(As, -BW, -2.2, ZE, -PW, -.2, ZE + 1); B(As, PW, -2.2, ZE, BW, -.2, ZE + 1);
// the decks end at the far opening: the terrace beyond under the paving
B(Dk, -OW, -.2, ZE, -PW, 0, ZE + 1); B(Dk, PW, -.2, ZE, OW, 0, ZE + 1);

// ---------- the arcade ----------
const opening = arch(HW, SP, CR);
for (let k = 0; k < NF; k++) A(As, ext(portalWall(OW, -.2, TOP, opening), 2 * PD).translate(0, 0, FZ(k) - PD));
// a second, inner order: a flat-faced pilaster 40 cm proud of each pier, carried up into a rib under its arch (its top hidden in the outer order)
const inner = arch(NW, SP, CR - .5);
for (let k = 0; k < NF; k++) { A(As, ext(portalWall(HW, -.2, CR, inner), 2 * PD - .6).translate(0, 0, FZ(k) - PD + .3));
  S(-HW, -.2, FZ(k) - PD + .3, -NW, TOP, FZ(k) + PD - .3); S(NW, -.2, FZ(k) - PD + .3, HW, TOP, FZ(k) + PD - .3); }
for (let k = 0; k < NF; k++) { S(-OW, -.2, FZ(k) - PD, -HW, TOP, FZ(k) + PD); S(HW, -.2, FZ(k) - PD, OW, TOP, FZ(k) + PD); } // the piers
// the bays: the side walls between the piers, a broad arched opening onto the desert in each (none in the first, by the lift), the vault over them
const win = arch(WA, WP, WC), bays = [[0, FZ(0) - PD]]; for (let k = 1; k < NF; k++) bays.push([FZ(k - 1) + PD, FZ(k) - PD]);
bays.forEach(([a, b], i) => {
  const w = (b - a) / 2, s = shape([[-w, -.2], [w, -.2], [w, VS], [-w, VS]]);
  if (i) s.holes.push(new THREE.Path([[-WA, WS], [WA, WS], ...win.slice().reverse()].map(([x, y]) => new THREE.Vector2(x, y))));
  for (const sx of [-1, 1]) { const g = ext(s, OW - BW).rotateY(-PI / 2).translate(sx > 0 ? OW : -BW, 0, (a + b) / 2); A(As, g); }
  if (!i) { S(-OW, -.2, a, -BW, VS, b); S(BW, -.2, a, OW, VS, b); }
  else for (const sx of [-1, 1]) { const x1 = sx > 0 ? BW : -OW, x2 = sx > 0 ? OW : -BW, m = (a + b) / 2;
    S(x1, -.2, a, x2, VS, m - WA); S(x1, -.2, m + WA, x2, VS, b); S(x1, -.2, m - WA, x2, WS, m + WA); S(x1, WC, m - WA, x2, VS, m + WA);
    S(x1 + (OW - BW) / 2 - .05, WS, m - WA, x1 + (OW - BW) / 2 + .05, WC, m + WA); // the opening: its sill, its head, and an unseen pane in the middle of its depth
    B(Hs, x1 - .04, WS - .02, m - WA + .002, x2 + .04, WS + .01, m + WA - .002); } // a honed stone sill slab with a nosing each side (the wall's own faces there took its blocks sideways, as planks)
  // the vault: the arches' own softly pointed curve from the bay walls' tops to the crown, seen from below; its courses run along the curve (own UVs, metres)
  const vp = arch(BW, VS, VC).reverse(), N = vp.length - 1, pos = [], uv = [], idx = []; let L = 0;
  vp.forEach(([x, y], j) => { if (j) L += Math.hypot(x - vp[j - 1][0], y - vp[j - 1][1]);
    for (const zz of [a, b]) { pos.push(x, y, zz); uv.push(zz, L); } });
  for (let j = 0; j < N; j++) { const p = 2 * j; idx.push(p, p + 1, p + 2, p + 1, p + 3, p + 2); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  A(As, g, true);
});
B(As, -OW, TOP, -1.5, OW, TOP + .5, ZE); // the roof over it all
for (const sx of [-1, 1]) B(As, sx > 0 ? BW : .01 - OW, VS, 0, sx > 0 ? OW - .01 : -BW, TOP, ZE); // the masonry over the bay walls (hidden behind the vault)

// ---------- the near wall: a deep pointed recess, the lift's doorway at its back ----------
const rec = arch(1.3, 3, 4.4);
A(As, ext(portalWall(OW, -.2, TOP, rec), 1.2).translate(0, 0, -1.2));
A(As, ext(portalWall(1.32, -.2, 4.5, [[-.55, 2.25], [.55, 2.25]]), .3).translate(0, 0, -1.5));
S(-OW, -.2, -1.5, -1.3, TOP, 0); S(1.3, -.2, -1.5, OW, TOP, 0); S(-1.3, 2.9, -1.5, 1.3, TOP, 0); S(-1.3, -.2, -1.5, -.55, 2.9, -1.2); S(.55, -.2, -1.5, 1.3, 2.9, -1.2);
// a pointed archivolt round the recess, 25 cm proud of the wall: the doorway framed in depth, a second order as the nave's arches have
{ const o = arch(1.75, 3.2, 5.1); A(As, ext(shape([[-2.6, -.2], [-1.75, -.2], ...o, [1.75, -.2], [2.6, -.2], ...arch(2.6, 3.4, 6.8).reverse()]), .3)); S(-2.6, -.2, 0, -1.75, 6.8, .3); S(1.75, -.2, 0, 2.6, 6.8, .3); } // its opening stepped back 45 cm from the recess's, clear of the first sight from the door
stop('T', 'dA', liftDoor(z, AX, 0, Z0 - 1.5, 0));

// ---------- keeping you in: an unseen pane across the far opening, from under the water to the arch ----------
S(-HW, PF - .2, ZE - .05, HW, CR, ZE);

const AMBER = new THREE.Color(1, .55, .18); // the pier lights amber-gold (about 2400 K), warmer than the sky-lit stone
// ---------- light: each pier's foot an uplight in the deck grazing the pilaster's face, its head a slot at the springing washing the arch up and over the walk ----------
const pierLights = (z, sx, fz) => { fixture(z, AX + sx * (NW - .2), SP - .2, Z0 + fz, 70, [0, 0, .55], AMBER, { dir: [-1 * sx, 1, 0], cone: 1.05, p: 1.6 }); // a line along the impost's top, behind its lip, aimed up the arch's soffit
  fixture(z, AX + sx * (NW - .25), .03, Z0 + fz, 38, undefined, AMBER, { dir: [.08 * sx, 1, 0], cone: .75, p: 1.2, back: 0 }); }; // a narrow beam 16 cm off the face: a tall graze, brightest low, the stone's relief readable at the foot (it meets the face at a glancing angle)
const Gl = M(null, 'opalPanel', { emit: [0xffa24a, .45] }), Br = M(z, 'brass', { roughness: .4, dirt: .5 });
for (let k = 0; k < NF; k++) for (const sx of [-1, 1]) { pierLights(z, sx, FZ(k));
  B(As, sx > 0 ? NW - .3 : -NW - .05, SP - .44, FZ(k) - .72, sx > 0 ? NW + .05 : .3 - NW, SP - .3, FZ(k) + .72); // the impost at the springing: a plain stone band 16 cm proud that hides the wash's lamp from the walk below
  A(Br, new THREE.CylinderGeometry(.075, .075, .006, 32).translate(sx * (NW - .25), .003, FZ(k))); A(Gl, new THREE.CylinderGeometry(.052, .052, .006, 32).translate(sx * (NW - .25), .0035, FZ(k))); } // the uplight's lens in its brass ring, flush in the deck

// a moulded ledge along the top of each bay's side walls where the vault springs (its cove lamps went for the sixth arch's fixtures: the vault glows by the slots and the bounce)
for (const [a, b] of bays.slice(1)) for (const sx of [-1, 1]) { const x0 = sx > 0 ? BW - .3 : -BW, x1 = sx > 0 ? BW : .3 - BW;
  B(As, x0, VS - .32, a, x1, VS - .12, b); B(As, sx > 0 ? BW - .3 : .22 - BW, VS - .12, a, sx > 0 ? BW - .22 : .3 - BW, VS + .04, b); // the ledge and its upstand lip
}

// ---------- on the decks, in symmetry, one group in each bay against its side wall, a clear 2 m walk along the water: an olive in a
// stone urn by the nearer pier, a daybed before the opening (its head toward the lift), a pierced lantern on a stone block by the farther pier ----------
const Bl = M(z, 'travertine', { uv: [.5, .5], wear: .4, roughness: .7 }); Bl.color.setRGB(1.3, 1.18, 1);
bays.forEach(([a, b], i) => { if (!i) return; const m = (a + b) / 2;
  for (const sx of [-1, 1]) {
    oliveUrn(z, AX + sx * 8.75, 0, Z0 + a + .75, sx * 1.1, { height: 3.4, leaves: 10000, urn: 1.05, spread: .85, leaf: 2.2, urnStone: 'limestone', bark: 0xb3ab9c, urnColor: 0xf3e7d2, dirt: .2 }); // a full rounded silver-green crown that reads from the door, in a pale rough stone urn
    daybed(z, AX + sx * 8.55, 0, Z0 + m + .15, 0, { throw: true, wood: 0xe2cfae }); // pale limed oak under the cream cushions
    const lx = sx * 8.1, lz = b - 1.5; // by the farther pier's side, toward the walk: its light reaches the side opening's reveal only edge-on (beside the jamb its 128-texel shadow drew a stepped streak down the wall)
    B(Bl, lx - .22, 0, lz - .22, lx + .22, .34, lz + .22); B(Bl, lx - .25, .34, lz - .25, lx + .25, .42, lz + .25); // a dressed block, its cap proud
    lantern(z, AX + lx, .42, Z0 + lz, sx * .3, { power: i < 5 ? 6 : 0, size: 1.5 }); } }); // the lanterns of the first four bays light the deck round them (the zone's last 8 of 40 fixtures); the farther ones glow unseen as lamps

// ---------- the desert: dunes from the platform's foot to the horizon ----------
// Heights in the place's own frame (x about the axis, z from the near wall). Soft asymmetric ridges at three sizes, rising with the
// distance from the platform; inside a low valley along the axis ahead their crests stay under the sun's line from the deck, so the
// sun sits half set on the far crests. The mesh: rings round the platform's rectangle, close-set near it, a few km out to the rim.
const hs = (x, y) => { const v = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return v - Math.floor(v); };
const vn = (x, y) => { const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, u = f * f * (3 - 2 * f), w = g * g * (3 - 2 * g);
  return (hs(i, j) * (1 - u) + hs(i + 1, j) * u) * (1 - w) + (hs(i, j + 1) * (1 - u) + hs(i + 1, j + 1) * u) * w; };
const ridge = t => { const f = t - Math.floor(t), g = f < .72 ? f / .72 : (1 - f) / .28; return g * g * (3 - 2 * g); }; // a long windward slope, a short steep lee
const sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const RZ1 = -1.5, RZ2 = ZE + 1, CZ = (RZ1 + RZ2) / 2, HZ = (RZ2 - RZ1) / 2, SY = -.8; // the platform's rectangle; the sand at its foot
const SUN = .0155; // the sun's line from the deck's eye: its dir [0, .0155, 1] in sky.js
function dune(x, zz, s) { // s: distance from the platform
  const w = 18 * (vn(x / 140, zz / 140) - .5) + 22 * (vn(x / 55 + 4, zz / 55 + 2) - .5), w2 = 60 * (vn(x / 500 + 7, zz / 500) - .5); // warped: no two crests alike
  // the long windward slopes face the sun (+z), so from the side openings they are lit and the short lee faces shaded; crests run on the diagonal, stacked to either side
  let h0 = 3.2 * ridge((x * .68 - zz * .73 + w) / 26) * (.25 + 1.1 * vn(x / 40 + 6, zz / 40));
  const h1 = 11 * ridge((x * .62 - zz * .78 + w) / 70) * (.5 + vn(x / 90 + 3, zz / 90)), h2 = 16 * ridge((x * .55 - zz * .83 + w2) / 260) * (.4 + .8 * vn(x / 400, zz / 400 + 5));
  const h3 = 30 * ridge((x * .95 + zz * .3 + 2 * w2) / 900) * (.5 + .7 * vn(x / 1400 + 9, zz / 1400));
  const h4 = 45 * ridge((x * .99 + zz * .15 + 3 * w2) / 1900 + .3) * (.4 + .8 * vn(x / 2600 + 2, zz / 2600 + 4)); // the great far ranges, overlapping along the skyline
  let h = SY + .25 * (vn(x / 9, zz / 9) - .5) + h1 * sm(20, 140, s) + 1.4 * h2 * sm(20, 200, s) + h3 * sm(200, 1300, s) + h4 * sm(900, 2800, s);
  const dz = zz - ZE; if (dz > 0) { const c = 1 - sm(.25, .7, Math.abs(x) / (dz + 30)), cap = (1.2 + SUN * (dz + ZE) * (.55 + .45 * sm(40, 1600, dz))) * (1 - .75 * vn(x / (40 + dz * .12) + 1, dz / 90) * sm(.006, .03, Math.abs(x) / (dz + 30))); // the skyline rolls: crests dip across the opening (never over the sun's line, seen from either end), full height only on the axis where the sun sets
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
  const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial()); m.userData.sand = { box: [AX - OW, -2.2, Z0 - 1.5, AX + OW, TOP + .5, Z0 + ZE + 1] }; m.frustumCulled = false;
  scene.add(m); skyOnly.desert.push(m);
}
