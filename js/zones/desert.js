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
const HW = 7, NW = HW, OW = 9.2, BW = 8.2, WT = .4, RX = 10.7, PD = 1.1; // half-widths: the piers' faces (14 m of nave), their outer faces (2.2 m piers, 2.2 deep: each ring a deep flat soffit), the bay walls' inner faces (a 1.2 m recess a bay) and their thickness (40 cm: a lancet seen aslant from the door keeps its sky; the piers stand out past them as buttresses), the ledge outside; the piers' half-depth
const SP = 6, CR = SP + 1.09 * HW, TOP = 16.6; // the arches spring at 6 m and rise 1.09 their half-span to 13.6 m: round shoulders, a soft point; the masonry's top
const NF = 5, FZ = k => k ? 8.95 + 5.5 * k : 7.9, ZE = FZ(NF - 1) + PD; // the transverse frames' middles, 5.5 m apart (6.55 from the first to the second, whose bay's lancet shows beside the first ring in the first sight; a 6.8 m bay at the lift); the far face (32.05)
const PW = 5, PZ = 1, PF = -1.7, CW = .3; // the pool: half-width (10 m of water), near end (2.5 m from the lift's door), floor; the coping's width
const VS = 10.6, VC = 15.2; // the vault over each bay: a recessed strip springing from the bay walls' tops over the side openings, its crown 1.6 m over the rings'
const WA = 1, WS = .45, WC = 10.1, WP = WC - 1.45 * WA; // the side openings, tall slender lancets: half-width (2 m), sill, crown just under the vault
defZone('dA', { music: 'pool', step: 'stone', amb: { wind: .35, water: .15 }, sky: 'desert', grp: 'dA', curve: 'neutral', lampBase: 'neutral', bounce: true, k: 1, exp: 1.06, fog: [.5, .32, .2, .00002], bloom: .05,
  shaft: 0 /* the shafts are a grey airlight: round the setting sun they washed the far sky pale */, hum: 0, water: 1, air: 1, wet: .7, box: [AX - RX - .1, Z0 - 1.6, AX + RX + .1, Z0 + ZE + 1.1], probe: [AX, 2, Z0 + 23], band: -99, bandCol: [1, 1, 1], shimmer: .25, caus: 1,
  env: [[AX - BW, PF - .2, Z0], [AX + BW, VC, Z0 + ZE]] });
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
pools.push([AX - PW, Z0 + PZ, AX + PW, Z0 + ZE + .3, PF, 'dA', ['dA'], [.06, .17, .17]]);
B(Dk, -BW, -.2, -1.5, BW, 0, PZ - CW); B(Dk, -BW, -.2, PZ - CW, -PW - CW, 0, ZE); B(Dk, PW + CW, -.2, PZ - CW, BW, 0, ZE); // the decks
B(Kb, -PW - CW, -.2, PZ - CW, PW + CW, 0, PZ); B(Kb, -PW - CW, -.2, PZ, -PW, 0, ZE); B(Kb, PW, -.2, PZ, PW + CW, 0, ZE); // the coping round the water, flush with the deck
// the vanishing edge: a stone weir across the far end 5 mm under the surface, the water running over it into a dark trough below
B(As, -PW, PF, ZE, PW, WY - .005, ZE + .3); B(As, -PW, -2.2, ZE + .3, PW, -.75, ZE + 1); B(As, -BW, -2.2, ZE, -PW, -.2, ZE + 1); B(As, PW, -2.2, ZE, BW, -.2, ZE + 1);
// the decks end at the far opening: the terrace beyond under the paving
B(Dk, -BW - WT, -.2, ZE, -PW, 0, ZE + 1); B(Dk, PW, -.2, ZE, BW + WT, 0, ZE + 1);

// ---------- the arcade ----------
const opening = arch(HW, SP, CR);
for (let k = 0; k < NF; k++) A(As, ext(portalWall(OW, -.2, TOP, opening), 2 * PD).translate(0, 0, FZ(k) - PD));
for (let k = 0; k < NF; k++) { S(-OW, -.2, FZ(k) - PD, -HW, TOP, FZ(k) + PD); S(HW, -.2, FZ(k) - PD, OW, TOP, FZ(k) + PD); } // the piers
// the bays: the side walls between the piers, a tall lancet onto the desert in each (the long first bay's in its middle, before the lift), the vault over them
const win = arch(WA, WP, WC), bays = [[0, FZ(0) - PD]]; for (let k = 1; k < NF; k++) bays.push([FZ(k - 1) + PD, FZ(k) - PD]);
bays.forEach(([a, b], i) => {
  const w = (b - a) / 2, s = shape([[-w, -.2], [w, -.2], [w, VS], [-w, VS]]);
  s.holes.push(new THREE.Path([[-WA, WS], [WA, WS], ...win.slice().reverse()].map(([x, y]) => new THREE.Vector2(x, y))));
  for (const sx of [-1, 1]) { const g = ext(s, WT).rotateY(-PI / 2).translate(sx > 0 ? BW + WT : -BW, 0, (a + b) / 2); A(As, g); }
  for (const sx of [-1, 1]) { const x1 = sx > 0 ? BW : -BW - WT, x2 = sx > 0 ? BW + WT : -BW, m = (a + b) / 2;
    S(x1, -.2, a, x2, VS, m - WA); S(x1, -.2, m + WA, x2, VS, b); S(x1, -.2, m - WA, x2, WS, m + WA); S(x1, WC, m - WA, x2, VS, m + WA);
    S(x1 + WT / 2 - .05, WS, m - WA, x1 + WT / 2 + .05, WC, m + WA); // the opening: its sill, its head, and an unseen pane in the middle of its depth
    B(Hs, x1 - .04, WS - .02, m - WA + .002, x2 + .04, WS + .01, m + WA - .002); } // a honed stone sill slab with a nosing each side (the wall's own faces there took its blocks sideways, as planks)
  // the vault: a low elliptical barrel from the bay walls' tops to its crown, a recessed strip seen from below between the rings; its courses run along the curve (own UVs, metres)
  const vp = Array.from({ length: 49 }, (_, j) => { const t = PI * j / 48; return [BW * Math.cos(t), VS + (VC - VS) * Math.sin(t)]; }), N = vp.length - 1, pos = [], uv = [], idx = []; let L = 0;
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

const GOLD = new THREE.Color(1, .6, .25); // the pier lights a warm gold (about 2700 K): honey on the stone, not orange
// ---------- light: each pier's foot an uplight in the deck washing its face up from the deck, its head a line on the impost's top lighting the arch's soffit from its springing ----------
const pierLights = (z, sx, fz) => { fixture(z, AX + sx * (HW - .24), SP - .05, Z0 + fz, 16, [0, 0, PD - .15], GOLD, { dir: [-.7 * sx, 1, 0], cone: 1.5, p: 1.3 }); // a line along the impost's top, aimed up the soffit and in over the nave: the springing glows, the soffit bright near it and darker toward the crown
  fixture(z, AX + sx * (HW - .5), .03, Z0 + fz, 45, undefined, GOLD, { dir: [0, 1, 0], cone: 1.5, p: 3, back: 0 }); }; // a broad soft beam half a metre off the face: no cone's edge on the stone, a warm wash brightest low that climbs the pier and fades
const Gl = M(null, 'opalPanel', { emit: [0xffa24a, .45] }), Br = M(z, 'brass', { roughness: .4, dirt: .5 });
for (let k = 0; k < NF; k++) for (const sx of [-1, 1]) { pierLights(z, sx, FZ(k));
  B(As, sx > 0 ? HW - .28 : -HW - .02, SP - .36, FZ(k) - PD - .02, sx > 0 ? HW + .02 : .28 - HW, SP - .08, FZ(k) + PD + .02); // the impost at the springing: a plain stone band 28 cm proud across the pier's face that hides the wash's lamp from the walk below
  A(Br, new THREE.CylinderGeometry(.075, .075, .006, 32).translate(sx * (HW - .5), .003, FZ(k))); A(Gl, new THREE.CylinderGeometry(.052, .052, .006, 32).translate(sx * (HW - .5), .0035, FZ(k))); } // the uplight's lens in its brass ring, flush in the deck

// a moulded ledge along the top of each bay's side walls where the vault springs (its cove lamps went for the sixth arch's fixtures: the vault glows by the slots and the bounce)
for (const [a, b] of bays) for (const sx of [-1, 1]) { const x0 = sx > 0 ? BW - .3 : -BW, x1 = sx > 0 ? BW : .3 - BW;
  B(As, x0, VS - .32, a, x1, VS - .12, b); B(As, sx > 0 ? BW - .3 : .22 - BW, VS - .12, a, sx > 0 ? BW - .22 : .3 - BW, VS + .04, b); // the ledge and its upstand lip
}

// ---------- on the decks, in symmetry, one group in each bay's recess against its side wall, the walk along the water clear: an olive in a
// stone urn by the nearer pier, a daybed before the opening (its head toward the lift), a pierced lantern on a stone block at its foot ----------
const Bl = M(z, 'travertine', { uv: [.5, .5], wear: .4, roughness: .7 }); Bl.color.setRGB(1.3, 1.18, 1);
bays.forEach(([a, b], i) => { const m = i ? a + 2.15 : 3.9, u = i ? a + .6 : 1.3, lz = i ? b - .35 : 6.1; // the long first bay's olive by the lift, out of the first sight (at the frame's edge its crown was cut)
  for (const sx of [-1, 1]) {
    oliveUrn(z, AX + sx * 7.7, 0, Z0 + u, sx * 1.1, { height: 3.2, leaves: 6000, urn: 1.1, girth: 1.2, trunk: 1.8, spread: .62, leaf: 2.6, urnStone: 'limestone', bark: 0xb3ab9c, urnColor: 0xf3e7d2, dirt: .2 }); // a dense rounded silver-green crown on a sturdy trunk, in a big round pale stone urn
    daybed(z, AX + sx * 7.7, 0, Z0 + m, 0, { throw: true, wood: 0xe2cfae }); // pale limed oak under the cream cushions
    const lx = sx * (i ? 6.95 : 7.7); // at the daybed's foot by the farther pier's corner (the long first bay: against its wall past the bed's foot)
    B(Bl, lx - .22, 0, lz - .22, lx + .22, .34, lz + .22); B(Bl, lx - .25, .34, lz - .25, lx + .25, .42, lz + .25); // a dressed block, its cap proud
    lantern(z, AX + lx, .42, Z0 + lz, sx * .3, { power: 6, size: 1.5 }); } }); // every lantern lights the deck round it (the zone's last 10 of 30 fixtures)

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
  const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial()); m.userData.sand = { box: [AX - OW, -2.2, Z0 - 1.5, AX + OW, TOP + .5, Z0 + ZE + 1] }; m.frustumCulled = false;
  scene.add(m); skyOnly.desert.push(m);
}
