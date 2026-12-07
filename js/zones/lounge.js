// The sunken lounge: a wide, low room from about 1970 that nobody is in. A carpeted conversation pit, three steps down, with built-in
// upholstered seating round three sides and a low table; one round skylight (an oculus) over the pit lets a single hard shaft of warm sun
// into it, everything else dim and lit by its own lamps. Round the pit on the upper level: a dark timber-slat ceiling, walnut-panelled
// north and south walls and rough plaster east and west, carpet with a terrazzo border, a long low sideboard with a hi-fi and records,
// a hanging hood fireplace on a round hearth, a bar ledge with stools, an arc lamp over the pit, plants in the corners.
// It stands at ground level far out at x 1400, z 1400 (local x 0..22, z 0..18 from there), under its own sky ('lounge'). The one
// doorway is in the south wall at local x 11, facing north into the room: the hotel hallway's west room door 49 opens into it (a portal).
import * as THREE from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { scene, uTime, V, zones, defZone } from '../core.js';
import { changing } from '../taa.js';
import { M, neon } from '../mat.js';
import { flats, seeThrough, portal, via, doors, add, block, box, solid, round, turned, put, solidAt, lit, fixture, RoundedBoxGeometry } from '../build.js';
import { door } from '../props/metalwork.js';
import { volume, stepLight } from '../props/lights.js';
import { palmPlanter, pottedPlant } from '../props/garden.js';

const PI = Math.PI, X0 = 1400, Z0 = 1400, W = 22, D = 18, HC = 3, PY = -.54; // the room's corner, size, the slats' underside, the pit floor
const OX = 11, OZ = 9, OR = 2.45, SUN = [3, 3.94, -2]; // SUN: toward the sun (sky.js lounge.dir, the same) // the oculus: its middle and radius (local)
defZone('lG', { music: 'radio', amb: { hum: .3, vent: .12, ventF: 140 }, step: 'carpet', sky: 'lounge', air: 0, grp: 'lg', k: 1.5, exp: .7, fog: [.14, .09, .05, .004], tint: [1.03, 1, .95], sat: 1.06, bloom: .3,
  shaft: 3, hum: .3, water: 0, wet: .06, box: [X0 - .3, Z0 - .3, X0 + W + .3, Z0 + D + .3], probe: [X0 + 11, 1.4, Z0 + 15.5], env: [[X0, PY, Z0], [X0 + W, HC, Z0 + D]] });
const z = zones.lG;

// ---------- materials ----------
const CarU = M(z, 'loopCarpet', { color: 0x6e3a1e, sheen: .35, macro: .2, grime: .25 }); // the upper level: deep rust-brown pile
const CarP = M(z, 'loopCarpet', { color: 0xa06a2a, sheen: .4, macro: .15, grime: .2 }); // the pit: ochre gold
const Ter = M(z, 'terrazzo', { color: 0xcdb898 }); // the border round the walls
const Wal = M(z, 'veneer', { swap: 1 }), WalH = M(z, 'veneer', {}); // walnut: upright grain (wall boards, fascia), level grain (sideboard, caps, cases)
const WalD = M(z, 'veneer', { color: 0x6a5040 }); // darker stained: plinths, the seats' decks
const Slat = M(z, 'hardwood', { color: 0xa07250, roughness: .5 }); // ceiling slats, oiled dark
const Back = M(z, 'plaster', { color: 0x231710, wear: 0, dirt: 0 }); // the dark behind the slats and the wall boards
const Pl = M(z, 'stucco', { color: 0xe2c69c }); // rough plaster, east and west
const Roof = M(z, 'plaster', { color: 0xead9bc, wear: .2 }); // the roof's underside in the coffer and the oculus's light well
const Brs = M(z, 'brass', { roughness: .28 }), Chr = M(z, 'chrome'), Stl = M(z, 'brushedSteel');
const Trv = M(z, 'travertine', { color: 0xe6d6bc }), TrvR = M(z, 'travertine', { color: 0xb9a58a, roughness: .22 }); // the table's stone; the faint ring a glass left on it
const Mbl = M(z, 'marble', { color: 0xe8e2d8 });
const Vr = M(z, 'velvet', { color: 0x8a3216 }), Vo = M(z, 'velvet', { color: 0xa8681a }), Vb = M(z, 'velvet', { color: 0x4e2c16 }), Vp = M(z, 'velvet', { color: 0x2e170a }); // rust, ochre, brown upholstery; the piping
const Hood = M(z, 'paintedSteel', { color: 0xa8431a, roughness: .32, wear: .15, edgeCol: [.25, .2, .18] }); // the fireplace hood: burnt orange enamel
const Iron = M(z, 'castIron', {}), Log = M(z, 'weatheredWood', { color: 0x4a3828 }), Ember = neon(0xff6a1c, 7), Char = M(z, 'castIron', { color: 0x1a1512, roughness: .9 });
const Rub = M(z, 'rubber', { color: 0x1a1816 }), Vinyl = M(z, 'lacquer', { color: 0x0c0b0a, roughness: .18 }), Label = M(z, 'lacquer', { color: 0xc8782a, roughness: .5 });
const Cer = M(z, 'lacquer', { color: 0xb06a1e, roughness: .15 }); // the table lamp's glazed gourd
const Grl = M(z, 'loopCarpet', { color: 0x2c1e14, sheen: .1, macro: 0 }); // speaker grille cloth
const Sleeve = [0xd8c8a0, 0x2a4a5a, 0x9a3a20, 0x3a3020].map(c => M(z, 'lacquer', { color: c, roughness: .65 })); // record sleeves
const Glow = volume(M(null, 'frostedGlobe', { uv: [.1, .1] })), Dial = neon(0xffa850, 1.2);

// ---------- small geometry helpers (own frame, then at() into the world) ----------
const RB = (w, h, d, r = .004, s = 3) => new RoundedBoxGeometry(w, h, d, s, Math.min(r, w / 2 - 1e-4, h / 2 - 1e-4, d / 2 - 1e-4));
const at = (g, x, y, zc, ry = 0) => put(g, X0 + x, y, Z0 + zc, ry);
const B = (m, x1, y1, z1, x2, y2, z2) => box(m, X0 + x1, y1, Z0 + z1, X0 + x2, y2, Z0 + z2);
const K = (m, x1, y1, z1, x2, y2, z2) => block(m, X0 + x1, y1, Z0 + z1, X0 + x2, y2, Z0 + z2);
const S = (x1, y1, z1, x2, y2, z2) => solid(X0 + x1, y1, Z0 + z1, X0 + x2, y2, Z0 + z2);
const lathe = (pts, seg = 40) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), seg); // listed bottom to top: outward normals
const tube = (pts, r, seg = 24, rad = 8, closed = false) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => V(...p)), closed, 'centripetal'), seg, r, rad, closed);
const uvs = g => { g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2)); return g; }; // add() projects them
const smooth = g => { g.deleteAttribute('normal'); g.deleteAttribute('uv'); g = mergeVertices(g, 1e-5); g.computeVertexNormals(); return uvs(g); };
const hash = k => { const v = Math.sin(k * 127.1 + 311.7) * 43758.5; return v - Math.floor(v); };
// a round-cornered loop at height y, half sizes a, b, corner radius r (cushion piping)
const loop = (a, b, r, y) => { const p = []; for (const [cx, cz, a0] of [[a - r, b - r, 0], [-(a - r), b - r, PI / 2], [-(a - r), -(b - r), PI], [a - r, -(b - r), 1.5 * PI]])
  for (let i = 0; i <= 4; i++) { const t = a0 + i / 4 * PI / 2; p.push([cx + r * Math.cos(t), y, cz + r * Math.sin(t)]); } return p; };
// an upholstered cushion w x h x d about its middle: rounded, its faces crowned (the filling), seams piped all round both faces (cached per size)
const cushCache = new Map();
function cushion(m, w, h, d, k = .018, pipe = true) {
  const key = `${w.toFixed(4)},${h.toFixed(4)},${d.toFixed(4)},${k},${pipe}`;
  let base = cushCache.get(key);
  if (!base) {
    const r = Math.min(.045, h * .45), g = smooth(RB(w, h, d, r, 4)), p = g.attributes.position, seed = hash(w * 7 + d * 13);
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), zz = p.getZ(i), f = Math.max(0, 1 - (2 * x / w) ** 2) * Math.max(0, 1 - (2 * zz / d) ** 2);
      p.setY(i, y + Math.sign(y) * k * Math.pow(f, .7) * Math.min(1, Math.abs(y) / (h / 2)) + .002 * Math.sin(x * 31 + seed * 6) * Math.sin(zz * 27) * f); }
    g.computeVertexNormals();
    const pipes = pipe ? [-1, 1].map(s => uvs(tube(loop(w / 2 - r * .28, d / 2 - r * .28, r * .8, s * (h / 2 - r * .28)), .0048, 48, 6, true))) : [];
    cushCache.set(key, base = [g, pipes]);
  }
  const parts = [[m, base[0].clone()]];
  for (const pg of base[1]) parts.push([Vp, pg.clone()]);
  return parts;
}
const place = (parts, x, y, zc, ry = 0, rx = 0, rz = 0) => { for (const [m, g] of parts) add(m, at(g.clone().rotateX(rx).rotateZ(rz), x, y, zc, ry)); };

// ---------- shell: walls, floors, the pit ----------
// floors: terrazzo border .5 m wide, carpet inside it; the pit's hole x 6..16, z 4..13
B(Ter, 0, -.6, 0, W, 0, .5); B(Ter, 0, -.6, D - .5, W, 0, D); B(Ter, 0, -.6, .5, .5, 0, D - .5); B(Ter, W - .5, -.6, .5, W, 0, D - .5);
B(CarU, .5, -.6, .5, W - .5, 0, 4); B(CarU, .5, -.6, 13, W - .5, 0, D - .5); B(CarU, .5, -.6, 4, 6, 0, 13); B(CarU, 16, -.6, 4, W - .5, 0, 13);
for (const [x1, z1, x2, z2] of [[.497, .497, W - .497, .503], [.497, D - .503, W - .497, D - .497], [.497, .503, .503, D - .503], [W - .503, .503, W - .497, D - .503]]) K(Brs, x1, 0, z1, x2, .0016, z2); // brass divider
B(CarP, 6, -.74, 4, 16, PY, 12.2); B(CarP, 6, -.74, 12.2, 16, -.36, 12.6); B(CarP, 6, -.74, 12.6, 16, -.18, 13); // pit floor, two treads down from the south
flats.push([X0 + 6, Z0 + 4, X0 + 16, Z0 + 13, (x, zz) => { const q = zz - Z0; return q < 12.2 ? PY : q < 12.6 ? -.36 : -.18; }]);
for (const [y, zc, x1, x2] of [[0, 13, 6, 16], [-.18, 12.6, 6, 16], [-.36, 12.2, 6.88, 15.12]]) // brass nosings on each step's edge, 5 mm proud of tread and riser
  add(Brs, at(RB(x2 - x1, .028, .032, .004).translate((x1 + x2) / 2, 0, 0), 0, y - .009, zc + .006));
stepLight(z, X0 + 6, -.1, Z0 + 12.8, PI / 2, { power: 1.6 }); stepLight(z, X0 + 16, -.1, Z0 + 12.8, -PI / 2, { power: 1.6 }); // low lights in the pit's side walls over the treads
fixture(z, X0 + 6.12, -.16, Z0 + 12.8, 1.6); fixture(z, X0 + 15.88, -.16, Z0 + 12.8, 1.6); // (the kit lights a fixture only in pool places)
// walls: north and south (walnut boards over a dark core), east and west rough plaster; 3.5 m to the roof's top
B(Back, -.3, -.6, -.3, W + .3, 3.5, 0); B(Pl, -.3, -.6, 0, 0, 3.5, D); B(Pl, W, -.6, 0, W + .3, 3.5, D);
B(Back, -.3, -.6, D, 10.5, 3.5, D + .3); B(Back, 11.5, -.6, D, W + .3, 3.5, D + .3); B(Back, 10.5, 2.24, D, 11.5, 3.5, D + .3); B(Ter, 10.5, -.6, D, 11.5, 0, D + .3); // the doorway, 1 x 2.24 m clear
for (const [zf, n] of [[0, 1], [D, -1]]) for (let x = 0; x < W - .01; x += .2) { // upright boards, 4 mm joints showing the dark core, a 2 cm shadow gap above the floor
  const x1 = x + .002, x2 = Math.min(W, x + .2) - .002, zm = zf + n * .011, A = 10.38, Bx = 11.62; // A..Bx: the door's frame
  const pcs = n > 0 || x2 <= A || x1 >= Bx ? [[x1, x2, .02]] : [[Math.max(x1, A), Math.min(x2, Bx), 2.36], ...(x1 < A ? [[x1, A, .02]] : []), ...(x2 > Bx ? [[Bx, x2, .02]] : [])];
  for (const [a, b, y1] of pcs) add(Wal, new THREE.BoxGeometry(b - a, HC - y1, .02).translate(X0 + (a + b) / 2, (y1 + HC) / 2, Z0 + zm));
}
// the doorway is the hotel hallway's west room door 49 (zones/hotel.js, found in build.js's doors): a portal from that frame's middle (x 2.55) to this
// wall's back face; the door's copy stands in the reveal (one leaf in both spaces, docs/building.md, Portals), open into the room; a plain frame cased round this face
door(z, X0 + 11, 0, Z0 + D + .065, PI, { leaf: false, pivot: true, frame: 0x4a3426 });
{ const d = doors.find(d => d.zone === zones.hT && d.at[0] < 4 && d.at[1] === 49), [h] = portal([2.55, 0, 49, PI / 2], [X0 + 11, 0, Z0 + D + .3, PI], 1, 2.24, d);
  h.to.door = door(z, ...via(h, 2.55, 0, 49, -PI / 2), { openable: true, leafMat: M(z, 'veneer', { swap: 1 }), frame: 0xd8ccb4, copy: d }); d.u = d.to = 1; d.set(1, -1); }

// ---------- ceiling: dark oiled slats on a dark ground, a square walnut-framed coffer round the oculus ----------
const C1 = [OX - 3, OZ - 3], C2 = [OX + 3, OZ + 3]; // the coffer
for (let i = 0; i < 180; i++) { const zc = .05 + i * .1, inC = zc > C1[1] - .04 && zc < C2[1] + .04;
  for (const [x1, x2] of inC ? [[0, C1[0] - .03], [C2[0] + .03, W]] : [[0, W]]) add(Slat, new THREE.BoxGeometry(x2 - x1, .06, .045).translate(X0 + (x1 + x2) / 2, HC + .03, Z0 + zc)); }
K(Back, 0, 3.062, 0, W, 3.096, C1[1] - .02); K(Back, 0, 3.062, C2[1] + .02, W, 3.096, D); K(Back, 0, 3.062, C1[1] - .02, C1[0] - .02, 3.096, C2[1] + .02); K(Back, C2[0] + .02, 3.062, C1[1] - .02, W, 3.096, C2[1] + .02);
K(WalH, C1[0] - .04, 2.96, C1[1] - .04, C2[0] + .04, 3.098, C1[1]); K(WalH, C1[0] - .04, 2.96, C2[1], C2[0] + .04, 3.098, C2[1] + .04); // the coffer's walnut fascia
K(Wal, C1[0] - .04, 2.96, C1[1], C1[0], 3.098, C2[1]); K(Wal, C2[0], 2.96, C1[1], C2[0] + .04, 3.098, C2[1]);
S(0, HC, 0, W, 3.6, D); // the ceiling stops a jump
{ // the roof slab with the round hole in it (it casts the sun's shadow; its plaster underside is the coffer's ceiling), and the light well's lining
  const s = new THREE.Shape(); s.moveTo(-.3, .3); s.lineTo(W + .3, .3); s.lineTo(W + .3, -D - .3); s.lineTo(-.3, -D - .3); s.lineTo(-.3, .3);
  const h = new THREE.Path(); h.absarc(OX, -OZ, OR, 0, 2 * PI, true); s.holes.push(h);
  add(Roof, new THREE.ExtrudeGeometry(s, { depth: 1.2, bevelEnabled: false, curveSegments: 128 }).rotateX(-PI / 2).translate(X0, 3.1, Z0));
  add(Roof, lathe([[OR, 3.1], [OR - .02, 3.098], [OR - .05, 3.083], [OR - .06, 3.06], [OR + .003, 3.06]], 128).translate(X0 + OX, 0, Z0 + OZ)); // the upstand and the well, the lip rolled at the bottom
}

// ---------- the pit's built-in seating: a low walnut-capped parapet round three sides, banquettes against it ----------
const PZ = 4.1, PX1 = 6.1, PX2 = 15.9, PE = 12.2, SD = .78; // the parapet's pit faces, where the seats end at the steps, seat depth
B(WalD, 5.8, PY, 3.8, 16.2, .38, PZ); B(WalD, 5.8, PY, PZ, PX1, .38, PE); B(WalD, PX2, PY, PZ, 16.2, .38, PE);
for (const [x1, z1, x2, z2, ry] of [[5.77, 3.77, 16.23, 4.14, 0], [5.77, 4.14, 6.14, PE, 1], [15.86, 4.14, 16.23, PE, 1]]) {
  const w = x2 - x1, d = z2 - z1; add(WalH, at(RB(ry ? d : w, .05, ry ? w : d, .012).rotateY(ry ? PI / 2 : 0), (x1 + x2) / 2, .405, (z1 + z2) / 2)); }
S(5.77, PY, 3.77, 16.23, .43, PZ + .04); S(5.77, PY, PZ, PX1 + .04, .43, PE); S(PX2 - .04, PY, PZ, 16.23, .43, PE);
const VC = [Vr, Vo, Vb]; let ci = 0;
function banquette(x, zc, ry, L, n) { // own frame: the parapet's face at z 0, seat front toward +z, the run along x 0..L; y the pit floor
  const s = L / n, P = (g, m) => add(m, put(g, X0 + x, PY, Z0 + zc, ry));
  P(new THREE.BoxGeometry(L, .16, .66).translate(L / 2, .08, .33), WalD); // recessed plinth
  P(RB(L, .05, .74, .006).translate(L / 2, .185, .37), WalD); // the deck
  for (let i = 0; i < n; i++) { const m = VC[(ci++) % 3], cx = s * (i + .5);
    for (const [mm, g] of cushion(m, s - .012, .17, .74)) P(g.translate(cx, .295, .405), mm);
    for (const [mm, g] of cushion(m, s - .012, .2, .5, .022)) P(g.rotateX(PI / 2 - .2).translate(cx, .62, .12), mm); } // the back cushion, leaning on the parapet
  solidAt(X0 + x, PY, Z0 + zc, ry, L / 2, .2, SD / 2, L, .4, SD); solidAt(X0 + x, PY, Z0 + zc, ry, L / 2, .55, .12, L, .7, .24);
}
banquette(PX1, PZ, 0, PX2 - PX1, 10); banquette(PX1, PE, PI / 2, PE - PZ - SD, 8); banquette(PX2, PZ + SD, -PI / 2, PE - PZ - SD, 8);
// loose-looking throw cushions on the seats, two big floor cushions on the pit carpet in the sun, the low table
for (const [x, zc, ry, m, lean] of [[7.6, 4.44, 0, Vo, .35], [8.3, 4.46, .15, Vb, .45], [12.9, 4.44, -.1, Vr, .4], [6.44, 9.4, PI / 2, Vb, .38], [15.56, 6.1, -PI / 2, Vo, .35], [15.56, 10.8, -PI / 2, Vr, .45]])
  for (const [mm, g] of cushion(m, .46, .14, .46, .03)) add(mm, at(g.rotateX(PI / 2 - lean).rotateY(ry), x, PY + .62, zc)); // leaning on the backs
for (const [x, zc, ry, m] of [[10.2, 6.1, .45, Vo], [11.75, 5.6, -.25, Vr]]) { place(cushion(m, .72, .16, .72, .035), x, PY + .08, zc, ry); turned(X0 + x, Z0 + zc, .36, .36, ry, PY, PY + .16); }
{ const tx = 11, tz = 8.1, ty = PY + .36; // the table: a thick travertine slab on a recessed walnut plinth, a faint ring where a glass stood
  add(Trv, at(RB(2.4, .07, 1.3, .012), tx, ty - .035, tz)); add(WalD, at(RB(1.8, .29, .8, .006), tx, PY + .145, tz)); S(tx - 1.2, PY, tz - .65, tx + 1.2, ty, tz + .65);
  add(TrvR, at(new THREE.RingGeometry(.034, .039, 48).rotateX(-PI / 2), tx + .55, ty + .0016, tz - .28));
  for (const [dx, dz, w, d, h, c, ry] of [[-.6, .15, .3, .24, .035, 0xe2d6b8, .2], [-.6, .15, .26, .2, .03, 0x2a4a5a, .5]]) add(M(z, 'lacquer', { color: c, roughness: .7 }), at(RB(w, h, d, .003), tx + dx, ty + (c === 0x2a4a5a ? .035 + .015 : .0175), tz + dz, ry)); // two books
  add(Brs, at(lathe([[0, 0], [.1, .002], [.15, .03], [.16, .06], [.152, .062], [.142, .035], [.095, .01], [0, .008]], 48), tx + .3, ty, tz + .12)); // a brass bowl
}

// ---------- lamps: globe pendants, an arc lamp over the pit, a table lamp, a floor lamp ----------
function pendant(x, zc, y, power) {
  add(Brs, at(lathe([[0, -.02], [.055, -.02], [.06, -.012], [.06, 0], [0, 0]], 32), x, HC - .002, zc));
  add(Rub, at(tube([[0, HC - .02, 0], [0, y + .19, 0]], .0028, 2, 6), x, 0, zc));
  add(Brs, at(lathe([[.0, 0], [.045, 0], [.05, .02], [.02, .05], [.008, .06], [0, .06]], 32), x, y + .15, zc));
  add(Glow, at(new THREE.SphereGeometry(.16, 40, 20), x, y, zc));
  lit(z, X0 + x, y - .05, Z0 + zc, power, [X0 + x, 0, Z0 + zc], 1.45, 8, 0xffc890);
}
pendant(20.9, 6.6, 2.15, 60); pendant(20.9, 9.4, 2.15, 60); pendant(6.5, 15.6, 2.35, 55); pendant(15.5, 15.6, 2.35, 55);
const cord = (pts, sw) => { add(Rub, at(tube(pts, .0032, pts.length * 10, 6), 0, 0, 0)); if (sw) add(M(z, 'hardPlastic', { color: 0xe8dcc4, roughness: .4 }), at(RB(.07, .028, .032, .008).rotateY(sw[3]), sw[0], sw[1], sw[2])); };
{ // the arc lamp: a marble block, a chrome arc over the east seats, a brushed dome shade
  const bx = 17.55, bz = 11.5, sx = 15.6, sy = 1.95;
  add(Mbl, at(RB(.34, .32, .34, .01), bx, .16, bz)); solidAt(X0 + bx, 0, Z0 + bz, 0, 0, .16, 0, .34, .32, .34);
  const arc = []; for (let i = 0; i <= 24; i++) { const t = i / 24, u = 1 - t; arc.push([u * u * bx + 2 * u * t * (bx - .2) + t * t * sx, .32 + (2 * u * t * 2.45 + t * t * (sy - .32)), bz]); }
  add(Chr, at(tube(arc, .014, 72, 10), 0, 0, 0)); add(Chr, at(lathe([[.03, 0], [.03, .04], [.016, .06], [.016, .07]], 24), bx, .32, bz));
  add(Stl, at(lathe([[.23, -.002], [.235, 0], [.225, .06], [.19, .14], [.12, .2], [.04, .23], [0, .235], [0, .225], [.035, .22], [.11, .19], [.18, .135], [.215, .06], [.222, 0]], 48), sx, sy - .23, bz));
  add(Glow, at(new THREE.SphereGeometry(.065, 24, 12), sx, sy - .14, bz)); round(X0 + sx, Z0 + bz, .23, sy - .24, sy + .02);
  lit(z, X0 + sx, sy - .2, Z0 + bz, 90, [X0 + sx - .2, PY, Z0 + bz], 1.05, 7, 0xffc488);
  cord([[bx + .1, .006, bz + .12], [bx + 1.2, .004, bz + .35], [bx + 2.5, .004, bz + .4], [W - .52, .004, bz + .6], [W - .006, .2, bz + .62]], [bx + 1.8, .016, bz + .39, -.1]);
}
{ // the sideboard: low and long against the north wall, walnut, sliding doors, an open bay of records; the hi-fi on top
  const x1 = 9.2, x2 = 12.8, zb = .06, zf = .54, top = .62;
  add(WalD, at(new THREE.BoxGeometry(x2 - x1 - .12, .12, zf - zb - .06), (x1 + x2) / 2, .06, (zb + zf) / 2 - .03)); // recessed plinth
  B(WalH, x1, .12, zb, x2, .14, zf); B(WalH, x1, .14, zb, x1 + .025, top, zf); B(WalH, x2 - .025, .14, zb, x2, top, zf); B(WalH, x1, .14, zb, x2, top, zb + .02);
  add(WalH, at(RB(x2 - x1 + .02, .03, zf - zb + .02, .006), (x1 + x2) / 2, top + .015, (zb + zf) / 2));
  const bay = [x1 + .025, x1 + 1.0]; K(WalH, bay[1], .14, zb + .02, bay[1] + .02, top, zf); // the open bay's divider
  for (let k = 0; k < 4; k++) { const a = bay[1] + .02 + k * (x2 - .025 - bay[1] - .02) / 4, b = a + (x2 - .025 - bay[1] - .02) / 4; // four sliding doors, two tracks
    K(WalH, a + .002, .145, zf - .04 - (k % 2) * .022, b - .002, top - .006, zf - .022 - (k % 2) * .022);
    add(Brs, at(RB(.012, .09, .006, .002), a + .05 + (k % 2) * (b - a - .1), .44, zf - .022 - (k % 2) * .022 + .003)); }
  K(Back, bay[1] + .02, .14, zb + .02, x2 - .025, top, zf - .09);
  for (let i = 0; i < 46; i++) { const x = bay[0] + .02 + i * .0195, lean = i > 40 ? (i - 40) * .05 : 0; // the records, standing, the last few leaning
    add(Sleeve[Math.floor(hash(i) * 4)], at(new THREE.BoxGeometry(.004, .312, .312).rotateZ(-lean).translate(0, .156, 0), x, .14, (zb + zf) / 2 + .01 * (hash(i + 9) - .5))); }
  const T = top + .03;
  // the receiver: a walnut case, brushed front, an amber-lit dial, knobs
  add(WalH, at(RB(.46, .13, .34, .006), 11.15, T + .065, .3)); add(Stl, at(new THREE.BoxGeometry(.44, .11, .004), 11.15, T + .065, .472));
  add(Dial, at(new THREE.BoxGeometry(.24, .032, .002), 11.1, T + .09, .475));
  for (let k = 0; k < 5; k++) add(Chr, at(new THREE.CylinderGeometry(.013, .014, .018, 24).rotateX(PI / 2), 10.99 + k * .055 - (k > 2 ? -.04 : 0), T + .035, .483));
  // the turntable: a walnut plinth, the platter, a record on it, the arm at rest
  const tx = 11.8, tz = .3; add(WalH, at(RB(.46, .1, .37, .006), tx, T + .05, tz)); add(Stl, at(new THREE.BoxGeometry(.44, .004, .35), tx, T + .102, tz));
  add(Chr, at(lathe([[.15, 0], [.152, .006], [.15, .022], [0, .022]], 64), tx - .04, T + .104, tz)); add(Rub, at(lathe([[.146, 0], [0, 0.003]], 64), tx - .04, T + .126, tz));
  add(Vinyl, at(new THREE.CylinderGeometry(.151, .151, .002, 64), tx - .04, T + .131, tz)); add(Label, at(new THREE.CylinderGeometry(.045, .045, .0005, 32), tx - .04, T + .1323, tz));
  add(Chr, at(new THREE.CylinderGeometry(.018, .02, .03, 20), tx + .16, T + .117, tz - .11)); add(Chr, at(tube([[0, 0, 0], [-.02, .004, .08], [-.06, .004, .2], [-.075, .002, .225]], .0035, 16, 6), tx + .16, T + .135, tz - .11));
  add(Chr, at(new THREE.CylinderGeometry(.012, .012, .03, 16).rotateX(PI / 2), tx + .16, T + .135, tz - .14));
  // the table lamp: a glazed gourd, a drum shade glowing, its cord over the back with a switch on it
  const lx = 9.6, lz = .3; add(Cer, at(lathe([[0, 0], [.07, 0], [.11, .04], [.12, .1], [.1, .17], [.05, .22], [.03, .26], [.03, .28], [0, .28]], 40), lx, T, lz));
  add(Brs, at(lathe([[.012, 0], [.012, .14], [.02, .145], [.02, .15], [0, .15]], 16), lx, T + .28, lz));
  add(Glow, at(lathe([[.2, 0], [.2, .24], [.19, .24], [.19, 0]], 48), lx, T + .32, lz)); lit(z, X0 + lx, T + .4, Z0 + lz, 45, [X0 + lx, 0, Z0 + lz + .4], 1.5, 6, 0xffc080);
  cord([[lx + .04, T + .005, lz - .08], [lx + .1, T + .004, lz - .2], [lx + .12, T + .006, zb + .05], [lx + .13, T - .02, zb - .01], [lx + .13, .2, zb - .02]], [lx + .1, T + .014, lz - .19, -.4]);
  S(x1, 0, zb, x2, T, zf);
  // the speakers either side, on the floor: walnut cabinets, brown grille cloth in a frame
  for (const sx of [8.55, 13.45]) { add(WalH, at(RB(.42, .66, .3, .006), sx, .38, .3)); K(WalD, sx - .19, 0, .17, sx + .19, .05, .43); add(Grl, at(RB(.36, .58, .01, .003), sx, .38, .452)); S(sx - .21, 0, .15, sx + .21, .71, .45); }
}
{ // a floor lamp by the hearth
  const fx = 1.05, fz = 11.4; add(Brs, at(lathe([[0, 0], [.16, 0], [.165, .01], [.14, .025], [.02, .03], [0, .03]], 40), fx, 0, fz));
  add(Brs, at(new THREE.CylinderGeometry(.011, .011, 1.32, 12), fx, .69, fz)); add(Glow, at(lathe([[.22, 0], [.2, .3], [.192, .3], [.212, 0]], 48), fx, 1.32, fz));
  round(X0 + fx, Z0 + fz, .17, 0, 1.65); lit(z, X0 + fx, 1.4, Z0 + fz, 50, [X0 + fx + .6, 0, Z0 + fz - .4], 1.5, 6, 0xffc080);
  cord([[fx + .05, .004, fz - .1], [fx - .2, .004, fz - .7], [.3, .004, fz - 1.2], [.006, .2, fz - 1.3]], [fx - .1, .016, fz - .55, .8]);
}

// ---------- the fireplace: a hanging bell hood in burnt orange enamel over a round travertine hearth, a calm bed of embers ----------
{ const fx = 2.7, fz = 8.6;
  add(Trv, at(lathe([[0, 0], [1.06, 0], [1.06, .29], [1.05, .3], [0, .3]], 72), fx, 0, fz)); round(X0 + fx, Z0 + fz, 1.06, 0, .3);
  add(Iron, at(lathe([[0, 0], [.42, 0], [.56, .1], [.6, .13], [.585, .14], [.54, .11], [.4, .04], [0, .035]], 56), fx, .302, fz)); round(X0 + fx, Z0 + fz, .6, .3, .44);
  for (let k = 0; k < 4; k++) { const a = k * 1.3 + .4; add(Log, at(new THREE.CylinderGeometry(.055, .06, .62, 10).rotateZ(PI / 2).rotateY(a).translate(0, .4 + (k > 1 ? .07 : 0), 0), fx, 0, fz)); }
  for (let k = 0; k < 40; k++) { const r = .36 * Math.sqrt(hash(k)), a = hash(k + 50) * 2 * PI, s = .016 + .018 * hash(k + 7);
    add(hash(k + 3) > .45 ? Ember : Char, at(new THREE.IcosahedronGeometry(s, 0).scale(1, .6, 1), fx + r * Math.cos(a), .355 + .01 * hash(k + 11), fz + r * Math.sin(a))); }
  add(Ember, at(lathe([[.34, 0], [.3, .02], [.2, .035], [0, .04]], 40), fx, .345, fz)); // the bed of embers under the logs, glowing
  fixture(z, X0 + fx, .95, Z0 + fz, 22);
  add(Hood, at(lathe([[.7, 1.2], [.71, 1.215], [.7, 1.24], [.64, 1.36], [.5, 1.56], [.3, 1.78], [.19, 1.94], [.16, 2.08], [.16, HC + .06], [.15, HC + .06], [.15, 2.09], [.18, 1.95], [.29, 1.79], [.49, 1.57], [.63, 1.37], [.68, 1.23], [.69, 1.2]], 72), fx, 0, fz));
  round(X0 + fx, Z0 + fz, .71, 1.2, HC);
}

// ---------- the bar ledge on the east wall, four stools ----------
{ const x1 = 21.0, z1 = 5.2, z2 = 11.0;
  add(WalD, at(new THREE.BoxGeometry(W - x1 - .06, .1, z2 - z1 - .12), (x1 + W) / 2 + .03, .05, (z1 + z2) / 2));
  for (let zc = z1; zc < z2 - .01; zc += .15) K(Wal, x1, .1, zc + .002, x1 + .03, 1.0, zc + .148); // fluted walnut front
  B(WalH, x1 + .03, .1, z1, W - .002, 1.0, z2);
  add(Trv, at(RB(W - x1 + .155, .05, z2 - z1 + .06, .01), (x1 + W) / 2 - .08, 1.025, (z1 + z2) / 2)); S(x1 - .16, 0, z1, W, 1.05, z2);
  add(Brs, at(tube([[0, 0, z1 + .12], [0, 0, z2 - .12]], .019, 4, 16), x1 - .16, .2, 0));
  for (const zc of [z1 + .2, (z1 + z2) / 2, z2 - .2]) add(Brs, at(tube([[-.16, .2, 0], [-.08, .16, 0], [0, .16, 0]], .008, 8, 8), x1, 0, zc));
  for (const zc of [6.0, 7.4, 8.8, 10.2]) { const sx = 20.42; // a stool: a chrome disc foot, the stem, a foot ring, a round buttoned seat
    add(Chr, at(lathe([[0, 0], [.2, 0], [.205, .008], [.19, .016], [.04, .03], [.03, .04], [0, .04]], 40), sx, 0, zc)); add(Chr, at(new THREE.CylinderGeometry(.024, .024, .66, 16), sx, .37, zc));
    add(Chr, at(new THREE.TorusGeometry(.17, .008, 8, 40).rotateX(PI / 2), sx, .32, zc)); for (let k = 0; k < 3; k++) add(Chr, at(new THREE.CylinderGeometry(.006, .006, .15, 6).rotateZ(PI / 2).translate(.085, 0, 0).rotateY(k * 2 * PI / 3), sx, .32, zc));
    add(Chr, at(new THREE.CylinderGeometry(.13, .14, .025, 32), sx, .705, zc));
    add(Vo, at(lathe([[0, 0], [.175, 0], [.19, .02], [.195, .045], [.185, .068], [.15, .085], [.04, .09], [.008, .082], [0, .082]], 48), sx, .715, zc));
    add(Vp, at(new THREE.TorusGeometry(.19, .0048, 6, 48).rotateX(PI / 2), sx, .76, zc)); round(X0 + sx, Z0 + zc, .2, 0, .8); }
}

// ---------- plants: palms in the north corners, potted canes in the south ----------
palmPlanter(z, X0 + 1.15, 0, Z0 + 1.15, .3, { trunk: 1.45, radius: .5, height: .46 });
palmPlanter(z, X0 + W - 1.15, 0, Z0 + 1.15, 2.2, { trunk: 1.65, radius: .5, height: .46 });
pottedPlant(z, X0 + 1.1, 0, Z0 + D - 1.1, .7); pottedPlant(z, X0 + W - 1.1, 0, Z0 + D - 1.1, 2.1); pottedPlant(z, X0 + 17.1, 0, Z0 + 3.2, 1.2); palmPlanter(z, X0 + 5.15, 0, Z0 + 13.75, 1.1, { trunk: 1.5, radius: .45, height: .44 }); pottedPlant(z, X0 + 6.6, 0, Z0 + 13.55, .4); // two in the edge of the sun

// ---------- the sunbeam seen in the air: a soft additive volume along the shaft, thickest down its middle, with slow faint motes ----------
{ const d = V(...SUN).normalize(), top = V(X0 + OX, 3.4, Z0 + OZ), L = (3.4 - PY) / d.y, mid = top.clone().addScaledVector(d, -L / 2);
  const g = new THREE.CylinderGeometry(1.75, 1.75, L, 64, 1, true).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d)).translate(mid.x, mid.y, mid.z);
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending, clipping: true, uniforms: { t: uTime, uD: { value: V(...SUN).normalize() } },
    vertexShader: `#include <clipping_planes_pars_vertex>
varying vec3 vW, vN; void main() { vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; vN = normalize(mat3(modelMatrix) * normal); vec4 mvPosition = viewMatrix * w; gl_Position = projectionMatrix * mvPosition;
#include <clipping_planes_vertex>
}`,
    fragmentShader: `#include <clipping_planes_pars_fragment>
varying vec3 vW, vN; uniform float t; uniform vec3 uD;
      float h(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
      void main() {
#include <clipping_planes_fragment>

        vec3 v = normalize(cameraPosition - vW); float c = abs(dot(normalize(vN), v)), th = pow(c, 1.6); // thickness through the round shaft
        float f = smoothstep(${PY.toFixed(2)}, ${(PY + .5).toFixed(2)}, vW.y) * smoothstep(3.4, 2.6, vW.y), fw = 1. + 4. * pow(max(dot(-v, uD), 0.), 6.); // brighter looking along it toward the sun
        vec3 q = vW * 9. + vec3(0., t * .05, t * .03), i = floor(q); float mote = step(.965, h(i)) * smoothstep(.4, .05, length(fract(q) - .5 + .2 * sin(t * .07 + i.yzx * 3.))) * c; // a few still motes, drifting slowly
        gl_FragColor = vec4(vec3(1., .84, .6) * (.1 * th * fw + .45 * mote) * f, 1.); }` }));
  fixture(z, X0 + 8.2, PY + .45, Z0 + 10.9, 60, [-1, 0, .67]); fixture(z, X0 + OX, 2.4, Z0 + OZ, 8); // the sunlit carpet's warm bounce: low along the patch, and its glow up round the oculus
  m.renderOrder = 2; m.castShadow = false; scene.add(m); seeThrough.push(m); changing.push(() => [m]); // its motes drift: a short history under it (js/taa.js)
}

// ---------- a reading chair by the floor lamp, turned to the fire: a walnut shell on a sled, deep brown velvet cushions ----------
{ const cx = 1.75, cz = 12.65, ry = 2.9, P = (g, m) => add(m, put(g, X0 + cx, 0, Z0 + cz, ry));
  P(new THREE.BoxGeometry(.6, .1, .6).translate(0, .05, 0), WalD); P(RB(.84, .16, .84, .02).translate(0, .18, 0), WalH);
  P(RB(.84, .58, .07, .02).rotateX(-.3).translate(0, .52, -.41), WalH);
  for (const [m, g] of cushion(Vb, .62, .15, .68, .025)) P(g.translate(0, .335, .05), m);
  for (const [m, g] of cushion(Vb, .62, .2, .56, .025)) P(g.rotateX(PI / 2 - .3).translate(0, .66, -.27), m);
  for (const sx of [-1, 1]) for (const [m, g] of cushion(Vb, .1, .2, .78, .01)) P(g.translate(sx * .36, .36, 0), m);
  solidAt(X0 + cx, 0, Z0 + cz, ry, 0, .21, 0, .84, .42, .84); solidAt(X0 + cx, 0, Z0 + cz, ry, 0, .6, -.36, .84, .76, .16);
}
// ---------- on the bar: bottles at the back, tumblers and a brass ice bucket ----------
{ const G = c => M(z, 'glass', { color: c }), T = 1.05;
  for (const [x, zc, c, h] of [[21.72, 7.55, 0x6a3a0c, .3], [21.74, 7.72, 0x2a4a22, .33], [21.7, 7.9, 0x8a5a18, .27], [21.73, 8.06, 0x3a2410, .31]])
    add(G(c), at(lathe([[0, 0], [.04, 0], [.042, .01], [.042, h * .62], [.03, h * .72], [.014, h * .8], [.013, h], [.015, h + .006], [0, h + .006]], 32), x, T, zc));
  for (const [x, zc] of [[21.08, 6.9], [21.12, 7.12], [21.06, 9.6]]) add(G(0xd8c8a8), at(lathe([[0, 0], [.036, 0], [.038, .09], [.034, .09], [.032, .006], [0, .006]], 32), x, T, zc));
  add(Brs, at(lathe([[0, 0], [.08, 0], [.095, .16], [.1, .17], [.09, .17], [.085, .03], [0, .03]], 40), 21.5, T, 9.0));
}
for (const [g, ps] of cushCache.values()) { g.dispose(); ps.forEach(p => p.dispose()); } cushCache.clear();
