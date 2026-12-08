// The sunset arcade: a broad still pool down the axis of a row of free-standing sandstone arches open to the sky, ending in an endless desert at
// sunset. Eight round-shouldered, pointed rings on massive square piers, 5.5 m apart, one behind another, tied lengthwise by a lower side
// arcade from pier to pier; no vault or roof: the sky lights it all. The far ring frames the sun, half set on the dunes, on the nave's axis.
// Pale stone decks each side, the water flush to a vanishing edge at the far opening. The lift (js/zones/lift.js, stop T) opens on the axis
// in a deep pointed recess in a free-standing gate. It stands at ground level far out at x 0, z -2400 (local x -10.7..10.7 about the axis,
// z -1.5..45 from the gate's face), under its own sky ('desert'): every pool lies on the one plane WY. The dunes are one mesh to the
// horizon (skyOnly, lit in sky.js dunes()).
import * as THREE from 'three';
import { WY, zones, defZone, scene } from '../core.js';
import { M, poolMats, tileFX } from '../mat.js';
import { flats, pools, skyOnly, add, box, solid, fixture, stop } from '../build.js';
import { liftDoor } from '../props/metalwork.js';
import { oliveUrn, daybed } from '../props/garden.js';
import { lantern } from '../props/lights.js';

const PI = Math.PI, AX = 0, Z0 = -2400; // the nave's axis (x) and the near wall's face (z); the nave runs toward +z, the sun ahead
// The proportions: the 14 m nave of the fifth pass (the reference's drawing measured, art/scenes/sunset-arcade.md), the rings taller and more
// of them (a blind critic: the repetition of tall arches is what the reference shows), judged at the level first sight from the lift's door.
const HW = 7, OW = 9.2, BW = 8.6, WT = OW - BW, RX = 10.7, PD = .8; // half-widths: the piers' faces (14 m of nave), their outer faces (2.2 m piers), the side arcades' inner faces (60 cm walls flush with the piers' backs), the ledge outside; the rings' half-depth (1.6 m: sky between them from the door)
const SP = 8.5, CR = SP + 1.25 * HW, XT = 3.4; // the rings spring at 8.5 m and rise 1.25 their half-span to 17.25 m: round shoulders, a clear point; from the crown to the cornice's top
const NF = 8, FZ = k => 5 + 5.5 * k, ZE = FZ(NF - 1) + PD; // eight free-standing rings 5.5 m apart, the first 5 m off the end wall; the far face (44.3)
const PW = 5, PZ = 1, PF = -1.7, CW = .3; // the pool: half-width (10 m of water), near end (2.5 m from the lift's door), floor; the coping's width
const WS = .45, SS = 5.2, SWT = SP - .36; // the side arcades between the piers: a parapet to the sill, a pointed arch springing at 5.2 m pier to pier, the wall's top under the rings' impost
defZone('dA', { music: 'pool', step: 'stone', amb: { wind: .35, water: .15 }, sky: 'desert', grp: 'dA', curve: 'neutral', lampBase: 'neutral', bounce: true, k: 1, exp: 1.65, fog: [.5, .32, .2, .00002], bloom: .05,
  shaft: 0 /* the shafts are a grey airlight: round the setting sun they washed the far sky pale */, hum: 0, water: 1, air: 1, wet: .7, box: [AX - RX - .1, Z0 - 1.6, AX + RX + .1, Z0 + ZE + 1.1], probe: [AX, 2, Z0 + ZE / 2], band: -99, bandCol: [1, 1, 1], shimmer: .25, caus: 1,
  env: [[AX - BW, PF - .2, Z0], [AX + BW, CR + XT, Z0 + ZE]] });
const z = zones.dA;
poolMats(z); const Bs = tileFX(M(z, 'honed', { color: 0xa2dcdc, roughness: .45, macro: .1, grime: 0 }), z); // the basin: large honed slabs in a pale turquoise finish, as such a reflecting pool is lined: the near water reads turquoise, the slabs' joints visible but quiet (a small tile grid showed through the mirror as a contrasting net)
const As = M(z, 'sandstone', { dirt: .1, macro: .14, grime: 0 }); As.color.setRGB(1.36, 1.15, .78); // the place's own sandstone, a golden ochre honey (redder, it read brick-red in shade; paler, cream under the lamps): ashlar courses of 600 mm, blocks 1.2 m (world metres on the piers and walls; one block a voussoir on the arches)
const Dk = M(z, 'honed', { uv: [.8, 1.2], roughness: .4, dirt: .04, wear: 0, macro: .16, grime: 0 }); Dk.color.setRGB(1.12, 1, .82); // the decks: honed slabs 1.5 x 1 m, each its own tone, a soft polish that carries the lamps // the decks: big honed pale slabs, 1.5 x .75 m, softly glossy (the travertine set's bands read as planks along the decks)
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

// ---------- the arcade: eight free-standing arched walls over the open nave, a side arcade from pier to pier, open to the sky ----------
// Each ring is a wall of stone 1.6 m deep with a pointed arch through it in two orders: an inner order 1.1 m deep springing from a shaft on the
// pier's face, and an outer order the wall's full depth stepping back over it (a shadow line up the soffit); solid spandrels from the piers to
// a projecting cornice. The arch stones are voussoirs: wedges radiating from the arch's centres, about 50 cm at the soffit, the joints across
// the soffit, a keystone on the point.
// a curved band of masonry between two arch outlines (2n + 1 points each, n odd: a voussoir every two segments, the keystone over the crown) from
// z0 to z1: its two faces, its soffit and its back; each voussoir one block of the sandstone set (UVs in the set's metres, js/tex/sandstone.js)
const OFF = [0, .5, .18, .68]; // the set's courses' joint offsets, in blocks
const band = (inn, out, z0, z1, seed) => { const pos = [], uv = [], idx = [], quad = (P, U) => { const o = pos.length / 3; P.forEach(p => pos.push(...p)); U.forEach(u => uv.push(...u)); idx.push(o, o + 2, o + 1, o, o + 3, o + 2); };
  for (let i = 0; i < inn.length - 1; i++) { const j = i + 1, P = (p, zz) => [p[0], p[1], zz], b = (Math.floor(i / 2) * 3 + seed * 5) % 8, row = b % 4;
    const u0 = ((b >> 2) - OFF[row]) * 1.2 + .06, u1 = u0 + 1.08, v0 = row * .6 + (i % 2) * .3, v1 = v0 + .3; // inside one block: its joints at the voussoir's ends
    quad([P(inn[i], z0), P(inn[j], z0), P(out[j], z0), P(out[i], z0)], [[u0, v0], [u0, v1], [u1, v1], [u1, v0]]); // the face toward the lift
    quad([P(inn[j], z1), P(inn[i], z1), P(out[i], z1), P(out[j], z1)], [[u0, v1], [u0, v0], [u1, v0], [u1, v1]]); // the face toward the sun
    quad([P(inn[i], z1), P(inn[j], z1), P(inn[j], z0), P(inn[i], z0)], [[u1, v0], [u1, v1], [u0, v1], [u0, v0]]); // the soffit
    quad([P(out[i], z0), P(out[j], z0), P(out[j], z1), P(out[i], z1)], [[u0, v0], [u0, v1], [u1, v1], [u1, v0]]); } // the back
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g; };
const Ws = M(z, 'sandstone', { wear: .6, dirt: .25, macro: .25, grime: 0 }); Ws.color.setRGB(1.26, 1.13, .82); // the cornices and copings: the same stone weathered where the rain and sand strike
const IO = .7, ID = .55, NV = 47, HS = SP + 2.4, HC = SP + 1.25 * (OW - .4) + .55; // the inner order's width and half-depth; segments a side (23.5 voussoirs); the haunch's top: plumb from the pier's outer corner to 2.4 m over the springing, then on the arch's curve to 55 cm over the outer order's crown
const intra = arch(HW, SP, CR, NV), mid = arch(HW + IO, SP, SP + 1.25 * (HW + IO), NV), extra = arch(OW - .4, SP, SP + 1.25 * (OW - .4), NV); // inner order 70-88 cm, outer 1.1-1.4 m
const back = arch(OW, HS, HC, 32), haunch = ext(shape([[-OW, SP], ...back, [OW, SP], ...extra.slice().reverse()]), 2 * PD), cop = [back, arch(OW + .02, HS - .02, HC + .3, 32)]; // the open top (the owner: "only the arches"): a modest haunch seats the two orders, the sky pours in between the rings
const Bx = (m, sx, d1, d2, y1, y2, z1, z2) => B(m, Math.min(sx * (HW - d1), sx * (HW - d2)), y1, z1, Math.max(sx * (HW - d1), sx * (HW - d2)), y2, z2); // a box by its distance d out from the pier's face
for (let k = 0; k < NF; k++) { const z1 = FZ(k) - PD, z2 = FZ(k) + PD;
  A(As, band(intra, mid, FZ(k) - ID, FZ(k) + ID, k), true); A(As, band(mid, extra, z1, z2, k + 3), true); A(As, haunch.clone().translate(0, 0, z1)); A(Ws, band(cop[0], cop[1], z1 - .24, z2 + .24, k), true); // a coping 30 cm thick on the arch's curve, 24 cm proud both faces: the shadow line seen from below
  for (const sx of [-1, 1]) { const o = sx > 0 ? [HW + IO, OW] : [-OW, -HW - IO];
    B(As, o[0], -.2, z1, o[1], SP, z2); S(o[0], -.2, z1, o[1], CR, z2); Bx(As, sx, -IO, 0, -.2, SP, FZ(k) - ID, FZ(k) + ID); // the pier: its outer part the wall's depth, a shaft on its face carrying the inner order
    S(Math.min(sx * HW, sx * (HW + IO)), -.2, FZ(k) - ID, Math.max(sx * HW, sx * (HW + IO)), CR, FZ(k) + ID);
    Bx(As, sx, -.05, .22, SP - .62, SP - .4, FZ(k) - ID - .06, FZ(k) + ID + .06); Bx(As, sx, -.05, .5, SP - .4, SP - .12, FZ(k) - ID - .12, FZ(k) + ID + .12); // the impost: a necking and a slab 50 cm proud
    Bx(As, sx, .42, .5, SP - .12, SP + .03, FZ(k) - ID - .12, FZ(k) + ID + .12); // its lip, hiding the springing's lamp from the decks
    B(As, sx > 0 ? HW - .12 : -OW - .12, -.2, z1 - .12, sx > 0 ? OW + .12 : .12 - HW, .35, z2 + .12); } } // a plinth course at its foot
// the bays: between the piers each side a side arcade 60 cm thick, a parapet to the sill, a tall pointed lancet in the middle of the bay rising to
// just under the imposts, the wall to a coping under the rings' imposts: the row tied lengthwise, the desert framed from the decks
const bays = [[0, FZ(0) - PD]]; for (let k = 1; k < NF; k++) bays.push([FZ(k - 1) + PD, FZ(k) - PD]);
const LW = 1, LS = 5.9; // the lancets: 2 m wide, springing at 5.9 m, a crown at 7.4
bays.forEach(([a, b]) => { const w = (b - a) / 2, m = (a + b) / 2, op = arch(LW, LS, LS + 1.5 * LW);
  const s = portalWall(w, WS - .02, SWT, op);
  for (const sx of [-1, 1]) { const x1 = sx > 0 ? BW : -OW, x2 = sx > 0 ? OW : -BW;
    A(As, ext(s, WT).rotateY(-PI / 2).translate(sx > 0 ? OW : -BW, 0, m)); B(As, x1, -.2, a, x2, WS - .02, b); // the wall, the parapet
    B(Hs, x1 - .04, WS - .02, m - LW - .1, x2 + .04, WS + .01, m + LW + .1); // a honed stone sill slab with a nosing each side, its ends in the jambs
    B(Ws, x1 - .08, SWT, a, x2 + .08, SWT + .16, b); } }); // the wall's coping
// keeping you in: an unseen wall the length of each side arcade, in the middle of its depth, from the deck to far over any jump, and an unseen pane across the far opening
for (const sx of [-1, 1]) S(sx * (BW + WT / 2) - .05, -.2, -1.5, sx * (BW + WT / 2) + .05, 40, ZE + 1);
S(-OW, PF - .2, ZE - .05, OW, 40, ZE);

// ---------- the near wall: a free-standing stone gate with a deep pointed recess, the lift's doorway at its back ----------
const EH = 11.4, rec = arch(1.3, 3, 4.4); // the gate's height: under the first ring's springing seen from the far end, over the archivolt
A(As, ext(portalWall(OW, -.2, EH, rec), 1.2).translate(0, 0, -1.2));
A(As, ext(portalWall(1.32, -.2, 4.5, [[-.55, 2.25], [.55, 2.25]]), .3).translate(0, 0, -1.5));
B(As, -OW - .12, -.2, -1.62, OW + .12, .35, .12); // its plinth
B(As, -OW - .1, EH - .2, -1.3, OW + .1, EH, .1); B(Ws, -OW - .4, EH, -1.6, OW + .4, EH + .34, .4); B(Ws, -OW - .25, EH + .34, -1.45, OW + .25, EH + .46, .25); // its cornice: a bed course, a corona 40 cm proud, a cap
for (const sx of [-1, 1]) B(As, sx > 0 ? OW - .75 : -OW - .1, -.2, -1.3, sx > 0 ? OW + .1 : .75 - OW, EH - .2, .3); // a pilaster at each corner, the wall's ends thickened
S(-OW, -.2, -1.5, -1.3, 40, 0); S(1.3, -.2, -1.5, OW, 40, 0); S(-1.3, 2.9, -1.5, 1.3, 40, 0); S(-1.3, -.2, -1.5, -.55, 2.9, -1.2); S(.55, -.2, -1.5, 1.3, 2.9, -1.2);
// a pointed archivolt round the recess in three orders, each stepping forward, as the rings' arches: the doorway framed in depth
{ const ring = (a0, s0, c0, a1, s1, c1, d) => { const o = arch(a0, s0, c0); A(As, ext(shape([[-a1, -.2], [-a0, -.2], ...o, [a0, -.2], [a1, -.2], ...arch(a1, s1, c1).reverse()]), d)); S(-a1, -.2, 0, -a0, c1, d); S(a0, -.2, 0, a1, c1, d); };
  ring(1.75, 3.2, 5.1, 2.6, 3.4, 6.8, .3); ring(2.6, 3.4, 6.8, 3.25, 3.6, 8.1, .55); ring(3.25, 3.6, 8.1, 3.9, 3.8, 9.4, .8);
  B(Ws, -3.95, 3.6, 0, -1.7, 3.8, .85); B(Ws, 1.7, 3.6, 0, 3.95, 3.8, .85); } // the orders' impost band, a line of shadow at the springing
stop('T', 'dA', liftDoor(z, AX, 0, Z0 - 1.5, 0));

const GOLD = new THREE.Color(1, .6, .25), AMBER = new THREE.Color(1, .52, .17); // AMBER: the uplights' warmer core (their cores read pale, near white) // the pier lights a warm gold (about 2700 K): honey on the stone, not orange
// ---------- light: each pier's foot an uplight in the deck washing its face up from the deck, its head a lamp hidden behind the impost's lip washing the soffit above (32 fixtures) ----------
const pierLights = (z, sx, fz) => { fixture(z, AX + sx * (HW - .25), SP - .06, Z0 + fz, 12, [0, 0, ID - .1], GOLD, { dir: [-.3 * sx, 1, 0], cone: 1.2, p: 1.6 }); // a line behind the lip, aimed up the soffit: a soft wash fading up the arch, no emitter seen
  fixture(z, AX + sx * (HW - 1.4), .03, Z0 + fz, 14, undefined, AMBER, { dir: [.28 * sx, 1, 0], cone: 1.1, p: 1.6, back: 0 }); }; // a broad soft beam half a metre off the face: no cone's edge on the stone, a warm wash brightest low that climbs the pier and fades
const Gl = M(null, 'opalPanel', { emit: [0xffa24a, .45] }), Br = M(z, 'brass', { roughness: .4, dirt: .5 });
for (let k = 0; k < NF; k++) for (const sx of [-1, 1]) { pierLights(z, sx, FZ(k));
  A(Br, new THREE.CylinderGeometry(.075, .075, .006, 32).translate(sx * (HW - 1.4), .003, FZ(k))); A(Gl, new THREE.CylinderGeometry(.052, .052, .006, 32).translate(sx * (HW - 1.4), .0035, FZ(k))); } // the uplight's lens in its brass ring, flush in the deck
for (const sx of [-1, 1]) fixture(z, AX + sx * 2.8, 3.86, Z0 + .3, 6, undefined, new THREE.Color(1, .62, .27), { dir: [-.6 * sx, .45, -.4], cone: 1.4, p: 1.4 }); // the gate's recess: a lamp on each side's impost band behind its front edge, washing the orders and the recess warm

// ---------- on the decks, in symmetry, one group in each bay against its side arcade, the walk along the water clear: an olive in a
// stone urn by the nearer pier, a daybed before the opening (its head toward the lift), a pierced lantern on a stone block at its foot ----------
const Bl = M(z, 'travertine', { uv: [.5, .5], wear: .4, roughness: .7 }); Bl.color.setRGB(1.3, 1.18, 1);
bays.forEach(([a, b], i) => { const m = a + 2.15, u = a + .65, lz = b - 1.1; // the lantern 1.1 m off the pier: nearer, its pierced cage printed a dark smear on the pier's corner
  for (const sx of [-1, 1]) {
    oliveUrn(z, AX + sx * 7.75, 0, Z0 + u, sx * 1.1, { height: 3.2, leaves: i < 3 ? 5600 : 2600, urn: 1.1, girth: 1.2, trunk: 2.3, spread: .56, leaf: i < 3 ? 2.2 : 3.1, // the farther bays' crowns fewer, larger leaves: the same mass, a third fewer triangles
      urnStone: 'limestone', bark: 0xb3ab9c, urnColor: 0xf3e7d2, dirt: .2, carved: true, silver: true, fixR: 5.5 }); // a dense rounded silver-green crown on a sturdy trunk, in a big round pale stone urn
    daybed(z, AX + sx * 7.75, 0, Z0 + m, 0, { throw: i % 2 === 0, soft: true, wood: 0xe2cfae }); // pale limed oak under the cream cushions
    const lx = sx * 6.95; // at the daybed's foot by the farther pier's corner
    B(Bl, lx - .22, 0, lz - .22, lx + .22, .34, lz + .22); B(Bl, lx - .25, .34, lz - .25, lx + .25, .42, lz + .25); // a dressed block, its cap proud
    lantern(z, AX + lx, .42, Z0 + lz, sx * .3, { power: i < 2 ? 6 : 0, size: 1.5 }); } }); // the nearer two bays' lanterns light the deck round them (4 of the zone's 40 fixtures), the farther ones glow
// the far deck beyond the last ring: a lens in the deck each side washing the last piers' backs and the terrace (2 fixtures: it read unlit and dark)
for (const sx of [-1, 1]) { fixture(z, AX + sx * (HW - .6), .03, Z0 + ZE + .55, 9, undefined, AMBER, { dir: [.2 * sx, 1, -.35], cone: 1.3, p: 1.4, back: 0 });
  A(Br, new THREE.CylinderGeometry(.075, .075, .006, 32).translate(sx * (HW - .6), .003, ZE + .55)); A(Gl, new THREE.CylinderGeometry(.052, .052, .006, 32).translate(sx * (HW - .6), .0035, ZE + .55)); }

// ---------- the desert: dunes from the platform's foot to the horizon ----------
// Heights in the place's own frame (x about the axis, z from the near wall). Soft asymmetric ridges at three sizes, rising with the
// distance from the platform; inside a low valley along the axis ahead their crests stay under the sun's line from the deck, so the
// sun sits half set on the far crests. The mesh: rings round the platform's rectangle, close-set near it, a few km out to the rim.
const hs = (x, y) => { const v = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return v - Math.floor(v); };
const vn = (x, y) => { const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, u = f * f * (3 - 2 * f), w = g * g * (3 - 2 * g);
  return (hs(i, j) * (1 - u) + hs(i + 1, j) * u) * (1 - w) + (hs(i, j + 1) * (1 - u) + hs(i + 1, j + 1) * u) * w; };
const ridge = t => { const f = t - Math.floor(t); if (f < .72) return (f / .72) ** 1.4; const u = (1 - f) / .28; return u * u * (1.6 - .6 * u); }; // a long windward slope rising to a sharp brink, a straight steep slip face easing into its toe (a smoothstep both sides made rounded shelves)
const sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const RZ1 = -1.5, RZ2 = ZE + 1, CZ = (RZ1 + RZ2) / 2, HZ = (RZ2 - RZ1) / 2, SY = -.8; // the platform's rectangle; the sand at its foot
const SUN = .0155; // the valley's crests stay under this line from the deck's eye (0.9 degrees; the sun itself, sky.js, stands 2.5 degrees up, its disc on the crests)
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
