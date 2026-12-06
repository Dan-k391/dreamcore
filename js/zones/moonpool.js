// The moon pool: a quiet indoor pool at night. The water glows teal from lamps in its walls and throws its moving light on pale
// sea-green plaster; a great round window, deep in a thick wall, holds a violet night with pink-lit cumulus and the full moon (sky
// 'moon'). The lift (js/zones/lift.js, stop P) opens at the far end of an arched corridor lit by warm globe pendants, which runs into
// the hall at the west end of its south deck, so the first sight from its mouth is the window across the water.
// It stands at ground level far out at x -2000, z 2000 (local x 0..15, z 0..9 from there; the corridor x -9..0 at z 0.5..2.5), under
// its own sky, as the lido and the lounge do: every pool lies on the one plane WY, so a pool room cannot stand 200 m down.
import * as THREE from 'three';
import { dark, dry, zones, defZone } from '../core.js';
import { M, poolMats, tileFX } from '../mat.js';
import { flats, pools, add, box, slab, solid, round, lit, stop, fixture, RoundedBoxGeometry } from '../build.js';
import { liftDoor, poolLadder } from '../props/metalwork.js';
import { poolLight, volume } from '../props/lights.js';
import { palmPlanter } from '../props/garden.js';

const PI = Math.PI, X0 = -2000, Z0 = 2000, L = 15, D = 9, H = 4; // the hall's corner, length (x), depth (z), height
const PX1 = 2, PX2 = 13, PZ1 = 3.2, PZ2 = 8.2, PF = -1.25; // the pool, its floor (1.13 m of water)
const WX = 8.5, WC = 2.1, WR = 1.6, WT = .6; // the round window in the north wall: middle, radius, the wall's depth
const CL = 9, CZ = 1.5, CS = 2; // the corridor: length, axis, spring of its round vault (crown at CS + 1)
defZone('mP', { music: 'night', ...dark, sky: 'moon', grp: 'mp', k: .7, exp: .2, bloom: .34, wet: .8, band: -.14, bandCol: [.5, 1, .96], shimmer: .6, net: [.55, 1.2, 1.1, .8], caus: .45, fixCol: 0xd2ece8,
  fog: [.01, .025, .03, .004], box: [X0 - .3, Z0 - .3, X0 + L + .3, Z0 + D + WT], probe: [X0 + 7.5, 1.6, Z0 + 5.7], env: [[X0, PF, Z0], [X0 + L, H, Z0 + D]] });
defZone('mQ', { music: 'night', ...dry, sky: 'moon', step: 'tile', fixCol: 0xffc496, grp: 'mp', k: .8, exp: .3, fog: [.3, .2, .12, .004], bloom: .32, wet: .5, hum: .1,
  box: [X0 - CL - .3, Z0 + CZ - 1.3, X0 - .3, Z0 + CZ + 1.3], probe: [X0 - 4.5, 1.5, Z0 + CZ], env: [[X0 - CL, 0, Z0 + CZ - 1], [X0 - .3, CS + 1, Z0 + CZ + 1]] });
const z = zones.mP, q = zones.mQ;
poolMats(z);
flats.push([X0 + PX1, Z0 + PZ1, X0 + PX2, Z0 + PZ2, () => PF]);
pools.push([X0 + PX1, Z0 + PZ1, X0 + PX2, Z0 + PZ2, PF, 'mP', ['mP', 'mQ'], [.004, .016, .014]]);
// the water's circulation: a faint disturbance each step somewhere over the pool, so its light moves on the walls and ceiling as it would
let n = 0; const hs = k => { const v = Math.sin(n * 12.9898 + k * 78.233) * 43758.5453; return v - Math.floor(v); };
z.stir = () => { n++; return [[X0 + PX1 + .3 + hs(1) * (PX2 - PX1 - .6), Z0 + PZ1 + .3 + hs(2) * (PZ2 - PZ1 - .6), .0035 + .003 * hs(3)]]; };

// ---------- materials ----------
const T = z.tile, Pl = tileFX(M(z, 'plaster', { color: 0xdcdfd8, macro: .08, grime: 0 }), z); // pale grey-sage plaster that takes the water's moving light
const Pq = M(q, 'plaster', { color: 0xf2d6d0, macro: .08, grime: 0 }); // the corridor's: blush pink
const tile = zz => M(zz, 'poolTile', { color: 0xf0e6d8, roughness: .05, macro: .1 }), Dk = tile(z), Dq = tile(q); // the deck's and the corridor's floor: big square glazed tiles
const Cp = M(z, 'poolTile', { color: 0xd2ddd6, roughness: .1 }); // the coping: pale glazed tile
const Brs = M(q, 'brass', { roughness: .3 }), Rub = M(q, 'rubber', { color: 0x1a1816 }), Glow = volume(M(null, 'frostedGlobe', { uv: [.1, .1] }));
const A = (m, g, own) => add(m, g.translate(X0, 0, Z0), own), B = (m, x1, y1, z1, x2, y2, z2) => box(m, X0 + x1, y1, Z0 + z1, X0 + x2, y2, Z0 + z2);
const floor = (m, x1, z1, x2, z2, y = .002) => { // a floor in 30 cm tiles: the set's 10 cm cells at 3x (own UVs, metres / 3)
  const g = new THREE.PlaneGeometry(x2 - x1, z2 - z1).rotateX(-PI / 2).translate(X0 + (x1 + x2) / 2, y, Z0 + (z1 + z2) / 2), p = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / 3, -p.getZ(i) / 3);
  add(m, g, true); };

// ---------- the hall ----------
B(T, 0, -1.4, 0, L, 0, PZ1); B(T, 0, -1.4, PZ2, L, 0, D); B(T, 0, -1.4, PZ1, PX1, 0, PZ2); B(T, PX2, -1.4, PZ1, L, 0, PZ2); // the deck round the basin
B(T, PX1, -1.45, PZ1, PX2, PF, PZ2); // the basin's floor
floor(Dk, 0, 0, L, PZ1 - .3); floor(Dk, 0, PZ2 + .3, L, D); floor(Dk, 0, PZ1 - .3, PX1 - .3, PZ2 + .3); floor(Dk, PX2 + .3, PZ1 - .3, L, PZ2 + .3); floor(Dk, -.3, CZ - 1, 0, CZ + 1);
{ // the coping: rounded pale tiles 32 cm square, laid 3 mm apart (the joints catch the light on every rounded edge), their nose 2 cm over the water
  const run = (x1, z1, x2, z2) => { const n = Math.round(Math.max(x2 - x1, z2 - z1) / .3), sx = (x2 - x1) / n, sz = (z2 - z1) / n;
    for (let i = 0; i < n; i++) A(Cp, new RoundedBoxGeometry(sx ? sx - .003 : .32, .05, sz ? sz - .003 : .32, 2, .012).translate(x1 + sx * (i + .5), -.005, z1 + sz * (i + .5))); };
  run(PX1 - .3, PZ1 - .14, PX2 + .3, PZ1 - .14); run(PX1 - .3, PZ2 + .14, PX2 + .3, PZ2 + .14); run(PX1 - .14, PZ1 + .02, PX1 - .14, PZ2 - .02); run(PX2 + .14, PZ1 + .02, PX2 + .14, PZ2 - .02); }
B(Pl, -.3, 0, -.3, L + .3, H, 0); B(Pl, L, 0, 0, L + .3, H, D); B(Pl, -.3, H, -.3, L + .3, H + .2, D + WT); // south and east walls, the ceiling
slab(Pl, 'z', X0 - .3, .3, Z0, Z0 + D, 0, H, [['arch', Z0 + CZ, 2, CS + 1]], true); // west wall: the corridor's round arch
{ // north wall: the round window, its reveal turned smooth through the wall's 60 cm; the wall is solid whole (nothing is out there)
  const sh = new THREE.Shape().moveTo(-.3, 0).lineTo(L + .3, 0).lineTo(L + .3, H).lineTo(-.3, H).closePath(), hole = new THREE.Path().absarc(WX, WC, WR, 0, 2 * PI, true);
  sh.holes.push(hole); A(Pl, new THREE.ExtrudeGeometry(sh, { depth: WT, bevelEnabled: false, curveSegments: 120 }).translate(0, 0, D));
  solid(X0 - .3, 0, Z0 + D, X0 + L + .3, H, Z0 + D + WT); }
// underwater lights: three in each long wall, one in each end, half way down. The room's main light (teal-white, fixCol) is the lit water itself:
// fixtures a little over the surface, so the deck's edge casts no shadow up the walls (from the lamps' own faces it did: a ragged dark band at every wall's foot)
const pl = { emit: [0xa8f0e4, 1.6] }; // the lenses a soft teal glow, not bare white points
for (const x of [4.5, 7.5, 10.5]) { poolLight(z, X0 + x, -.62, Z0 + PZ1, 0, pl); poolLight(z, X0 + x, -.62, Z0 + PZ2, PI, pl); }
poolLight(z, X0 + PX1, -.62, Z0 + 5.7, PI / 2, pl); poolLight(z, X0 + PX2, -.62, Z0 + 5.7, -PI / 2, pl);
for (const x of [4, 7.5, 11]) for (const zz of [4.4, 7]) fixture(z, X0 + x, .3, Z0 + zz, 9);
fixture(z, X0 + 2.8, .3, Z0 + 5.7, 7); fixture(z, X0 + 12.2, .3, Z0 + 5.7, 7);
poolLadder(z, X0 + 4, 0, Z0 + PZ1, 0); poolLadder(z, X0 + PX2, 0, Z0 + 4.4, -PI / 2);
{ // a slim warm strip light on the south wall by the arch, low: a glow down the wall and across the wet deck toward the arch
  const sx = 1.3; A(volume(M(null, 'neonTube', { emit: [0xffb478, 3] })), new RoundedBoxGeometry(.035, 1.5, .03, 2, .012).translate(sx, 1.35, .016));
  A(M(z, 'brass', { roughness: .35 }), new THREE.BoxGeometry(.06, 1.56, .012).translate(sx, 1.35, .006));
  lit(z, X0 + sx, 1.35, Z0 + .12, 9, [X0 + sx, 0, Z0 + 1.6], 1.4, 6, 0xffc08a); }
palmPlanter(z, X0 + .62, 0, Z0 + 5.4, 0, { radius: .27, height: .5, trunk: .75, fronds: 14, frondScale: .5, lean: 1.2, planter: 'lacquer', planterColor: 0xf4f1ea, planterRough: .12 }); // a palm in a white glazed pot by the west wall beside the arch
lit(z, X0 + 4.2, 2.3, Z0 + 6.4, 7, [X0 + .3, 1.3, Z0 + 5], .5, 9, 0xffbe86); // a warm light over the water's far side: the palm's soft shadow on the wall
lit(z, X0 + WX, 2.4, Z0 + D - .2, 10, [X0 + WX, 0, Z0 + 4.5], .8, 13, 0x9a88ff); // the night through the window: violet on its reveal, the wall and deck beside it

// ---------- the corridor: a round vault 2 m wide, the lift at its end ----------
floor(Dq, -CL, CZ - 1, -.3, CZ + 1); B(Pq, -CL - .3, -.2, CZ - 1.3, -.3, 0, CZ + 1.3);
B(Pq, -CL, 0, CZ - 1.3, -.3, CS, CZ - 1); B(Pq, -CL, 0, CZ + 1, -.3, CS, CZ + 1.3); B(Pq, -CL - .3, CS + 1, CZ - 1.3, -.3, CS + 1.3, CZ + 1.3); // side walls, the slab over the vault
{ const N = 64, pos = [], idx = []; // the vault: a half cylinder seen from inside
  for (let i = 0; i <= N; i++) { const a = PI * i / N; for (const x of [-CL, -.3]) pos.push(x, CS + Math.sin(a), CZ + Math.cos(a)); }
  for (let i = 0; i < N; i++) { const a0 = 2 * i, b0 = a0 + 1, a1 = a0 + 2, b1 = a0 + 3; idx.push(a0, a1, b0, a1, b1, b0); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(pos.length / 3 * 2, 2)); g.setIndex(idx); g.computeVertexNormals(); A(Pq, g.toNonIndexed());
  for (let i = 0; i < 8; i++) { const u = Math.max(Math.abs(i / 4 - 1), Math.abs((i + 1) / 4 - 1)); solid(X0 - CL, CS + Math.sqrt(Math.max(0, 1 - u * u)), Z0 + CZ - 1 + i / 4, X0 - .3, CS + 1.3, Z0 + CZ - 1 + (i + 1) / 4); } } // stops a jump under the curve
B(Pq, -CL - .3, 0, CZ - 1.3, -CL, CS + 1, CZ - .55); B(Pq, -CL - .3, 0, CZ + .55, -CL, CS + 1, CZ + 1.3); B(Pq, -CL - .3, 2.25, CZ - .55, -CL, CS + 1, CZ + .55); // the end wall round the lift's doorway
for (const x of [-2.25, -4.95, -7.65]) fixture(q, X0 + x, 2, Z0 + CZ, 1.1); // the globes' glow up into the vault (between them: a fixture by a globe printed its gallery's shadow on the curve)
fixture(q, X0 - CL + .5, 2.3, Z0 + CZ, 1.6); // a glow at the far end, on the lift's brass doorway
stop('P', 'mP', liftDoor(q, X0 - CL - .3, 0, Z0 + CZ, PI / 2));
// three warm globe pendants on the vault's axis
const lathe = (pts, s = 32) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), s);
for (const x of [-.9, -3.6, -6.3]) { const y = 2.4, top = CS + 1;
  A(Brs, lathe([[0, -.02], [.05, -.02], [.055, -.012], [.055, .02], [0, .02]]).translate(x, top - .004, CZ)); // the ceiling rose, let into the curve
  A(Rub, new THREE.CylinderGeometry(.0028, .0028, top - y - .19, 6).translate(x, (top + y + .19) / 2, CZ));
  A(Brs, lathe([[0, 0], [.045, 0], [.05, .02], [.02, .05], [.008, .06], [0, .06]]).translate(x, y + .13, CZ)); // the gallery holding the globe
  A(Glow, new THREE.SphereGeometry(.15, 40, 20).translate(x, y, CZ));
  round(X0 + x, Z0 + CZ, .16, y - .16, top);
  lit(q, X0 + x, y - .05, Z0 + CZ, x > -1 ? 22 : 12, [X0 + x + (x > -1 ? .8 : 0), 0, Z0 + CZ], 1.45, x > -1 ? 10 : 7, 0xffcfa6); } // the last, by the mouth, leans its light out over the hall's deck
