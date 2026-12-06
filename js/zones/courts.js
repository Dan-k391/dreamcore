// The floodlit courts: an empty outdoor sports ground just after sunset. Two hard tennis courts side by side and a basketball half
// court on deep green and blue acrylic, behind 3.6 m chain-link (mat.js mesh: wires worked out per pixel, no texture) on galvanised
// posts, under four 12 m floodlight masts whose eight warm projectors throw overlapping pools on the courts; darkness between and
// beyond. A low clubhouse in the south-east corner: a porch with one lamp, a lit blind, a bench, a vending machine; its doorway (the hotel
// hallway's west room door 24, a portal) at x 1423.5, z -1434, facing +z. Outside: an asphalt margin, a hedge, grass, a path north from the shut gate
// with a row of small lamps, two dark tree lines against the last glow (west), thin clouds, the first stars (sky 'courts').
// Ground far out at x 1380, z -1440 (local x 0..56, z 0..40 from there).
import * as THREE from 'three';
import { scene, V, zones, defZone } from '../core.js';
import { M, P, paintedBall, noCast } from '../mat.js';
import { seeThrough, skyOnly, portal, via, doors, loose, add, block, box, solid, round, lit, fixture, put, RoundedBoxGeometry } from '../build.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { drain, door, bin } from '../props/metalwork.js';
import { parkBench, mallBench } from '../props/garden.js';

const PI = Math.PI, X0 = 1380, Z0 = -1440, W = 56, D = 40, FH = 3.6; // the enclosure's corner and size, the fence's height
defZone('cT', { music: 'lot', step: 'concrete', hum: 0, water: 0, shaft: 0, sat: 1.05, tint: [1, 1, 1], amb: { crickets: .8, wind: .3, hum: .5 }, sky: 'courts', air: .6, grp: 'ct', k: 1,
  exp: .27, fog: [.012, .02, .06, .0008], bloom: .16, wet: .1, box: [X0 - .5, Z0 - .5, X0 + W + .5, Z0 + D + .5], probe: [X0 + 28, 2.5, Z0 + 20] });
const z = zones.cT;
const B = (m, x1, y1, z1, x2, y2, z2) => box(m, X0 + x1, y1, Z0 + z1, X0 + x2, y2, Z0 + z2), K = (m, x1, y1, z1, x2, y2, z2) => block(m, X0 + x1, y1, Z0 + z1, X0 + x2, y2, Z0 + z2);
const A = (m, g, own) => add(m, g.translate(X0, 0, Z0), own); // geometry built in local coordinates
const cyl = (r, h, s = 12, r2 = r) => new THREE.CylinderGeometry(r, r2, h, s);
const rb = (w, h, d, r = .006, s = 2) => new RoundedBoxGeometry(w, h, d, s, Math.min(r, w / 2 - 1e-4, h / 2 - 1e-4, d / 2 - 1e-4));
const rod = (a, b, r, s = 8) => { const d = new THREE.Vector3(...b).sub(V(...a)), g = cyl(r, d.length(), s); // a round bar from a to b
  g.applyMatrix4(new THREE.Matrix4().makeRotationFromQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.clone().normalize()))); return g.translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2); };
const rng = (s => () => (s = (s * 16807) % 2147483647) / 2147483647)(91);

// ---------- materials ----------
const Gs = M(z, 'courtAcrylic', { color: 0x22603a, macro: .05 }), Bl = M(z, 'courtAcrylic', { color: 0x1d4596, macro: .05 });
const Gv = M(z, 'galvanised'), Pn = M(z, 'paintedSteel', { color: 0x1d3529, roughness: .45, wear: .25, edgeCol: [.5, .52, .5], dirt: .3 }), Ch = M(z, 'chainLink'), Nt = M(z, 'netCord');
const Hb = M(z, 'vinylFoam', { color: 0xeeece4, roughness: .5, dirt: .3, side: THREE.DoubleSide }), Cn = M(z, 'concreteWall', { dirt: .5 }), As = M(z, 'asphalt'), Gr = M(z, 'grassGround', { color: 0x7d8a62 });
const Cw = M(z, 'plaster', { color: 0xe2d6bc, dirt: .6 }), Cf = M(z, 'concreteFloor', { color: 0xb8b2a6 }), Tw = M(z, 'benchWood', { color: 0x8a6a4a }), Dk = M(z, 'paintedSteel', { color: 0x2f3332, roughness: .5, wear: .3 });
const Rb = M(z, 'rubber', { color: 0x1a1918 }), St = M(z, 'brushedSteel'), Gl = M(z, 'glass'), Hg = M(z, 'grassGround', { color: 0x3a5530, macro: .4 });

// ---------- the ground: green acrylic over the whole enclosure, blue playing areas, white lines ----------
B(Gs, 0, -.3, 0, W, 0, D);
// Painted lines narrower than a pixel fade to the paint under them (on: the court's material): drawn white, a line a quarter of a pixel wide
// was hit by some of the pixel's samples and missed by others along its length, and the display curve made each hit look half lit: dashes
// from 15 m. Its colour goes to the ground's by its width in pixels across it (u: [x, z] across a straight line, or an arc's centre), full
// from 1.5 px (its sides by their 8 mm, or they stood white along the blue's edge); the program is shared, the uniforms each material's own.
const Wls = {}, lineMat = (u, w, on, arc = 0) => Wls[[u, w, on.uuid, arc]] ??= (m => { const lib = m.onBeforeCompile, k = on.color.clone().multiply(new THREE.Color(1 / m.color.r, 1 / m.color.g, 1 / m.color.b));
  Object.assign(m.userData.libU, { uLn: { value: new THREE.Vector4(u[0], u[1], w, arc) }, uLnK: { value: new THREE.Vector3(k.r, k.g, k.b) } });
  m.onBeforeCompile = function (s, r) { lib.call(this, s, r); s.fragmentShader = 'uniform vec4 uLn; uniform vec3 uLnK;\n' + s.fragmentShader.replace('#include <lights_physical_fragment>', `{ vec2 a = uLn.w > .5 ? normalize(vEW.xz - uLn.xy) : uLn.xy; vec3 px = dFdx(vEW), py = dFdy(vEW);
      float f = vLN.y > .5 ? length(vec2(dot(px.xz, a), dot(py.xz, a))) / uLn.z : min(length(px), length(py)) / .008; // a side: its 8 mm height
      diffuseColor.rgb *= mix(uLnK, vec3(1.), smoothstep(0., 1.5, 1. / max(f, 1e-6))); }
    #include <lights_physical_fragment>`); };
  m.customProgramCacheKey = () => 'courtLine'; return m; })(M(z, 'courtAcrylic', { color: 0xe6e2d6, roughness: .5, name: 'courtLine ' + [u, w, on.uuid, arc] })); // (its name: M keeps one material per options)
const line = (x1, z1, x2, z2, on = Bl) => { const dx = Math.abs(x2 - x1), dz = Math.abs(z2 - z1); K(lineMat(dx < dz ? [1, 0] : [0, 1], Math.min(dx, dz), on), x1, -.004, z1, x2, .0045, z2); }; // paint 3 mm over the blue (lines never overlap: each stops at the one it meets)
const NZ = 20, HL = 11.885, HD = 5.485, HS = 4.115, SV = 6.4; // net line; half length, half widths (doubles, singles), service line from the net
for (const cx of [9.5, 26]) {
  K(Bl, cx - HD, -.01, NZ - HL, cx + HD, .0015, NZ + HL);
  for (const s of [-1, 1]) {
    line(cx + s * HD - (s > 0 ? .05 : 0), NZ - HL, cx + s * HD + (s < 0 ? .05 : 0), NZ + HL); // doubles sidelines, full length
    const zb = NZ + s * HL; line(cx - HD + .05, Math.min(zb, zb - s * .1), cx + HD - .05, Math.max(zb, zb - s * .1)); // baselines, 10 cm
    if (s > 0) for (const t of [-1, 1]) line(cx + t * HS - (t > 0 ? .05 : 0), NZ - HL + .1, cx + t * HS + (t < 0 ? .05 : 0), NZ + HL - .1); // singles sidelines between the baselines
    const zs = NZ + s * SV; line(cx - HS + .05, Math.min(zs, zs + s * .05), cx + HS - .05, Math.max(zs, zs + s * .05)); // service lines
    line(cx - .025, s < 0 ? zs : NZ, cx + .025, s < 0 ? NZ : zs); // centre service line, from the net to the service line's edge
    line(cx - .025, s < 0 ? NZ - HL + .1 : NZ + HL - .2, cx + .025, s < 0 ? NZ - HL + .2 : NZ + HL - .1); // centre mark
  }
}
// the basketball half court: blue, a green key, its lines; the hoop over z 34.425
const BX = 45.5, BZ = 34.425;
K(Bl, 38, -.01, 22, 53, .0015, 36); K(Gs, BX - 2.45, -.009, 30.2, BX + 2.45, .003, 35.95);
line(38, 35.95, 53, 36); line(38, 22, 38.05, 35.95); line(52.95, 22, 53, 35.95); line(38.05, 22, 52.95, 22.05);
line(BX - 2.45, 30.2, BX - 2.4, 35.95, Gs); line(BX + 2.4, 30.2, BX + 2.45, 35.95, Gs); line(BX - 2.4, 30.2, BX + 2.4, 30.25, Gs); // the key's outline and free-throw line
for (const sx of [-1, 1]) line(BX + sx * 6.6 - .025, 33.01, BX + sx * 6.6 + .025, 35.95); // the three-point line's straight ends
const arc = (cx, cz, r, t0, t1, y = .0045, on = Bl) => A(lineMat([X0 + cx, Z0 + cz], .05, on, 1), new THREE.RingGeometry(r - .05, r, 96, 1, t0, t1 - t0).rotateX(-PI / 2).translate(cx, y, cz)); // a painted arc, toward -z for t in (0, pi)
const t3 = Math.acos(6.6 / 6.75); arc(BX, BZ, 6.75, t3, PI - t3); arc(BX, 30.2, 1.8, 0, PI, .006); arc(BX, 22.05, 1.8, PI, 2 * PI); arc(BX, BZ, 1.25, 0, PI, .0045, Gs);

// ---------- outside: an asphalt margin, a hedge, grass to the tree line, a path north from the gate ----------
for (const [x1, z1, x2, z2] of [[-5, -5, W + 5, 0], [-5, D, 16.4, D + 5], [19.1, D, W + 5, D + 5], [-5, 0, 0, D], [W, 0, W + 5, D]]) B(As, x1, -.3, z1, x2, 0, z2);
B(As, 16.4, -.3, D, 19.1, 0, D + 120); // the path through the hedge, out to the trees
B(Gr, -150, -.4, -150, 206, -.03, 190);
{ // the hedge: a clipped privet wall 2.3 m tall, 5 m out, its faces bulging and lumpy, a gap for the path
  const hedge = (x1, z1, x2, z2) => { const g = new THREE.BoxGeometry(x2 - x1, 2.3, z2 - z1, Math.ceil((x2 - x1) / .4), 6, Math.ceil((z2 - z1) / .4)), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), q = p.getZ(i), n = Math.sin(x * 2.1 + q * 1.7) * .5 + Math.sin(x * 5.3 - y * 3.1 + q * 4.7) * .3 + Math.sin(x * 11 + y * 9 + q * 13) * .2;
      p.setXYZ(i, x * (1 + .02 * n), y + (y > 1 ? .08 * n : 0), q * (1 + .02 * n)); }
    g.computeVertexNormals(); A(Hg, g.translate((x1 + x2) / 2, 1.13, (z1 + z2) / 2)); };
  hedge(-7, -7, W + 7, -5.6); hedge(-7, -5.6, -5.6, D + 5.6); hedge(W + 5.6, -5.6, W + 7, D + 5.6); hedge(-7, D + 5.6, 16, D + 7); hedge(19.5, D + 5.6, W + 7, D + 7);
}

// ---------- the fence: line posts every 3 m or less, corner and gate posts heavier, a top rail, a bottom tension wire, the mesh outside the posts ----------
const panels = [], ties = [];
const run = (x1, z1, x2, z2, out, u0, gaps = []) => { // one side; out: the mesh's offset outward (x, z); u0: the mesh's u there (continuous round the corners)
  const L = Math.hypot(x2 - x1, z2 - z1), n = Math.ceil(L / 3), dx = (x2 - x1) / L, dz = (z2 - z1) / L, ry = Math.atan2(dx, dz) - PI / 2;
  for (let i = 0; i <= n; i++) { const t = L * i / n, x = x1 + dx * t, q = z1 + dz * t, end = i === 0 || i === n, r = end ? .045 : .03;
    if (gaps.some(([a, b]) => t > a + .01 && t < b - .01)) continue;
    A(Gv, cyl(r, FH + .05, 14).translate(x, (FH + .05) / 2, q)); A(Gv, new THREE.SphereGeometry(r + .006, 14, 6, 0, 2 * PI, 0, PI / 2).translate(x, FH + .05, q)); // the post, its dome cap
    A(Gv, cyl(r + .012, .05, 14).translate(x, FH - .05, q)); A(Cn, cyl(r + .07, .02, 16).translate(x, .005, q)); round(X0 + x, Z0 + q, r + .01, 0, FH + .1); // the rail's loop cap; a concrete footing flush with the paint
    for (let y = .35; y < FH - .1; y += .45) ties.push(new THREE.TorusGeometry(r + .004, .0018, 4, 12).rotateX(PI / 2).translate(x, y, q)); // wire ties to the mesh
  }
  A(Gv, rod([x1, FH - .05, z1], [x2, FH - .05, z2], .021, 12)); A(Gv, rod([x1 + out[0], .06, z1 + out[1]], [x2 + out[0], .06, z2 + out[1]], .0025, 5)); // top rail; tension wire
  let a = 0; for (const [g1, g2, top] of [...gaps, [L, L]]) { // the mesh, each stretch between gaps (a gap is open to its top)
    if (g1 > a) { const g = new THREE.PlaneGeometry(g1 - a, FH - .1).rotateY(ry), u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u0 + a + u.getX(i) * (g1 - a), .04 + u.getY(i) * (FH - .1));
      panels.push(g.translate(x1 + dx * (a + g1) / 2 + out[0], .04 + (FH - .1) / 2, z1 + dz * (a + g1) / 2 + out[1])); }
    if (top) { const g = new THREE.PlaneGeometry(g2 - g1, FH - .06 - top).rotateY(ry), u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u0 + g1 + u.getX(i) * (g2 - g1), top + u.getY(i) * (FH - .06 - top));
      panels.push(g.translate(x1 + dx * (g1 + g2) / 2 + out[0], top + (FH - .06 - top) / 2, z1 + dz * (g1 + g2) / 2 + out[1])); }
    a = g2; }
};
const GA = 16.5, GB = 19.1; // the gate's posts on the north side
run(0, 0, W, 0, [0, -.035], 0); run(W, 0, W, D, [.035, 0], W); run(W, D, 0, D, [0, .035], W + D, [[W - GB, W - GA, 2.55]]); run(0, D, 0, 0, [-.035, 0], 2 * W + D);
for (const x of [GA, GB]) { A(Gv, cyl(.05, FH + .05, 16).translate(x, (FH + .05) / 2, D)); A(Gv, new THREE.SphereGeometry(.056, 14, 6, 0, 2 * PI, 0, PI / 2).translate(x, FH + .05, D)); round(X0 + x, Z0 + D, .06, 0, FH + .1); A(Cn, cyl(.12, .02, 16).translate(x, .005, D)); }
A(Gv, rod([GA, 2.5, D], [GB, 2.5, D], .021, 12)); // the gate's head rail
{ // the gate: two 1.26 m leaves of 40 mm tube, mesh inside, hinged on the posts, shut: a drop bolt into the asphalt and a D latch with a padlock
  const w = (GB - GA - .14) / 2, rect = (x1, x2) => { const y1 = .08, y2 = 2.4, c = (x1 + x2) / 2;
    A(Gv, rb(x2 - x1, .04, .04, .004).translate(c, y1, D)); A(Gv, rb(x2 - x1, .04, .04, .004).translate(c, y2, D)); A(Gv, rb(x2 - x1, .03, .03, .004).translate(c, 1.25, D));
    A(Gv, rb(.04, y2 - y1 + .04, .04, .004).translate(x1 + .02, (y1 + y2) / 2, D)); A(Gv, rb(.04, y2 - y1 + .04, .04, .004).translate(x2 - .02, (y1 + y2) / 2, D));
    const g = new THREE.PlaneGeometry(x2 - x1 - .08, y2 - y1 - .04), u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, x1 + .04 + u.getX(i) * (x2 - x1 - .08), y1 + .02 + u.getY(i) * (y2 - y1 - .04));
    panels.push(g.translate(c, (y1 + y2) / 2, D + .012));
    for (const y of [.4, 2.1]) A(Gv, cyl(.028, .12, 12).translate(x1 < 17.7 ? GA + .055 : GB - .055, y, D)); }; // hinge knuckles
  rect(GA + .07, GA + .07 + w); rect(GB - .07 - w, GB - .07);
  const m = GA + .07 + w; A(Gv, rb(.16, .05, .012, .003).translate(m, 1.1, D + .03)); A(St, rb(.05, .07, .03, .006).translate(m + .03, 1.03, D + .045)); A(St, new THREE.TorusGeometry(.017, .0045, 6, 16, PI).translate(m + .03, 1.075, D + .045)); // latch, padlock body and shackle
  A(Gv, cyl(.009, .5, 8).translate(m - .1, .3, D + .03)); A(Gv, rb(.03, .02, .03, .003).translate(m - .1, .45, D + .03)); // the drop bolt down into its socket
  solid(X0 + GA, 0, Z0 + D - .04, X0 + GB, FH + .1, Z0 + D + .04);
}
{ const g = new THREE.Mesh(mergeGeometries(panels).translate(X0, 0, Z0), Ch); g.castShadow = g.receiveShadow = true; g.customDepthMaterial = Ch.userData.depth; scene.add(g); seeThrough.push(g); } // one mesh, out of the AO pass (its wires are not a wall)
A(Gv, mergeGeometries(ties));
// keeping you in: the fence's line, unseen, as tall as the fence (no jump reaches its top)
solid(X0 - .06, -1, Z0 - .06, X0 + W + .06, FH + .1, Z0 + .01); solid(X0 - .06, -1, Z0 + D - .01, X0 + W + .06, FH + .1, Z0 + D + .06);
solid(X0 - .06, -1, Z0, X0 + .01, FH + .1, Z0 + D); solid(X0 + W - .01, -1, Z0, X0 + W + .06, FH + .1, Z0 + D);

// ---------- floodlight masts: a tapered octagonal mast on a plinth, a headframe with two projectors, each one of the place's lamps ----------
const Hs = M(z, 'paintedSteel', { color: 0x3a3d3c, roughness: .4, wear: .3, dirt: .3 }), Lens = M(null, 'opalPanel', { emit: [0xffb35e, 40], color: 0x8a7a60 });
noCast.add(Hs); // the projectors' housings: each lamp's map would hold its twin's housing beside it, a wedge of shadow across the court
function mast(x, zc, aims) {
  const H = 12;
  A(Cn, rb(.7, .4, .7, .03).translate(x, .2, zc)); A(Gv, rb(.42, .02, .42, .004).translate(x, .41, zc));
  for (const [bx, bz] of [[-.16, -.16], [.16, -.16], [.16, .16], [-.16, .16]]) { A(Gv, cyl(.02, .016, 6).translate(x + bx, .428, zc + bz)); A(Gv, cyl(.011, .05, 8).translate(x + bx, .445, zc + bz)); }
  A(Gv, cyl(.075, H - .42, 8, .14).rotateY(PI / 8).translate(x, .42 + (H - .42) / 2, zc)); A(Gv, cyl(.155, .12, 8).rotateY(PI / 8).translate(x, .48, zc)); // the mast, its welded collar
  A(Gv, rb(.1, .4, .012, .003).translate(x, 1.1, zc + .135)); A(Dk, rb(.2, .28, .12, .008).translate(x, 1.7, zc - .2)); A(Gv, rod([x, 1.55, zc - .2], [x, .45, zc - .13], .012)); // access door; control box and its conduit
  const mid = aims.reduce((s, [ax, az]) => s + Math.atan2(ax - x, az - zc), 0) / aims.length, c = Math.cos(mid), s = Math.sin(mid); // the headframe across the mean aim
  const fx = x + s * 1.05, fz = zc + c * 1.05; // the headframe on an arm 1.05 m forward: a head beside the pole had the pole shadow a wedge across the court
  A(Gv, cyl(.06, .4, 12).translate(x, H + .2, zc)); A(Gv, rod([x, H + .35, zc], [fx, H + .35, fz], .05, 12)); A(Gv, rod([x, H + .05, zc], [fx - s * .3, H + .33, fz - c * .3], .03, 10)); A(Gv, rod([fx - c * .85, H + .35, fz + s * .85], [fx + c * .85, H + .35, fz - s * .85], .045, 12));
  aims.forEach(([ax, az, pw], i) => { const k = i ? 1 : -1, hx = fx - c * .6 * k + s * .1, hz = fz + s * .6 * k + c * .1, hy = H + .1;
    const o = new THREE.Matrix4().lookAt(V(ax, 0, az), V(hx, hy, hz), V(0, 1, 0)).setPosition(hx, hy, hz), T = g => g.applyMatrix4(o);
    A(Hs, T(rb(.62, .5, .22, .03, 3))); A(Hs, T(rb(.66, .03, .3, .01).translate(0, .27, .06))); // the housing, its visor
    for (let f = -2; f <= 2; f++) A(Hs, T(rb(.012, .42, .08, .004).translate(f * .11, 0, -.15))); // cooling fins behind
    A(Lens, T(new THREE.PlaneGeometry(.54, .42).translate(0, 0, .1115)), true); // the lens, 1.5 mm proud of the housing's face
    for (const sx of [-1, 1]) { A(Gv, T(rb(.02, .1, .1, .004).translate(sx * .33, 0, 0))); A(Gv, T(cyl(.025, .02, 12).rotateZ(PI / 2).translate(sx * .345, 0, 0))); } // the yoke's cheeks, pivot bolts
    A(Gv, rod([hx, H + .35, hz], [hx, hy + .2, hz], .02));
    const f = V(ax - hx, -hy, az - hz).normalize().multiplyScalar(.3); lit(z, X0 + hx + f.x, hy + f.y, Z0 + hz + f.z, pw, [X0 + ax, 0, Z0 + az], .82, 40, 0xffbf74);
  });
  solid(X0 + x - .35, 0, Z0 + zc - .35, X0 + x + .35, .4, Z0 + zc + .35); round(X0 + x, Z0 + zc, .14, .4, H);
}
// each mast's [x, z, power] of each projector's aim, in place coordinates
for (const [x, zc, aims] of [[1.1, 12.5, [[7.5, 11, 7000], [12, 22, 7000]]], [1.1, 27.5, [[7.5, 29, 7000], [12, 18, 7000]]],
  [35.2, 12.5, [[28, 12, 7000], [44, 11, 3000]]], [35.2, 27.5, [[28, 27, 7000], [45, 30, 6500]]]]) mast(x, zc, aims);

// ---------- nets: posts with a winder, the cord net, a white headband on its cable, the centre strap ----------
const netTop = d => .914 + .156 * Math.pow(Math.min(1, Math.abs(d) / 6.4), 1.3); // the cable's sag, post to centre strap
for (const cx of [9.5, 26]) {
  const N = 48, net = new THREE.BufferGeometry(), pos = [], uv = [], idx = [];
  for (let i = 0; i <= N; i++) { const x = cx - 6.32 + 12.64 * i / N, t = netTop(x - cx) - .045; pos.push(x, .03, NZ, x, t, NZ); uv.push(x, .03, x, t); if (i) idx.push(2 * i - 2, 2 * i - 1, 2 * i, 2 * i - 1, 2 * i + 1, 2 * i); }
  net.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); net.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); net.setIndex(idx); net.computeVertexNormals();
  const nm = new THREE.Mesh(net.translate(X0, 0, Z0), Nt); nm.castShadow = nm.receiveShadow = true; nm.customDepthMaterial = Nt.userData.depth; scene.add(nm); seeThrough.push(nm);
  { const p = [], ix = []; // the headband: a 6 cm vinyl band folded over the cable, both faces and its rounded top
    for (let i = 0; i <= N; i++) { const x = cx - 6.34 + 12.68 * i / N, t = netTop(x - cx); for (const [dy, dz] of [[-.06, -.007], [0, -.007], [.008, -.004], [.011, 0], [.008, .004], [0, .007], [-.06, .007]]) p.push(x, t + dy, NZ + dz); }
    for (let i = 0; i < N; i++) for (let j = 0; j < 6; j++) { const a = i * 7 + j, b = a + 7; ix.push(a, b, a + 1, a + 1, b, b + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(p.length / 3 * 2), 2)); g.setIndex(ix); g.computeVertexNormals(); A(Hb, g); }
  for (const sx of [-1, 1]) { const px = cx + sx * 6.4; // posts: 76 mm round, a cap, a ground sleeve; the cable over a sheave; the side lacing bar
    A(Pn, cyl(.038, 1.09, 16).translate(px, .545, NZ)); A(Pn, new THREE.SphereGeometry(.042, 16, 6, 0, 2 * PI, 0, PI / 2).translate(px, 1.09, NZ)); A(Gv, cyl(.05, .012, 16).translate(px, .006, NZ));
    A(Gv, cyl(.02, .03, 12).rotateX(PI / 2).translate(px - sx * .045, 1.07, NZ)); A(Pn, cyl(.01, 1.04, 8).translate(cx + sx * 6.33, .55, NZ));
    round(X0 + px, Z0 + NZ, .045, 0, 1.1); }
  { const px = cx + 6.4; A(Pn, rb(.07, .13, .08, .01).translate(px + .07, .55, NZ)); A(St, rod([px + .11, .55, NZ], [px + .16, .55, NZ], .008)); A(St, rod([px + .16, .55, NZ], [px + .16, .47, NZ], .007)); A(Rb, cyl(.012, .05, 10).rotateZ(PI / 2).translate(px + .185, .47, NZ)); } // the winder, its crank
  A(Hb, rb(.05, .91, .018, .003).translate(cx, .46, NZ)); A(Gv, rb(.05, .012, .05, .003).translate(cx, .012, NZ)); A(St, rb(.05, .025, .022, .003).translate(cx, .3, NZ)); // centre strap, its anchor, its buckle
  solid(X0 + cx - 6.4, 0, Z0 + NZ - .025, X0 + cx + 6.4, 1.07, Z0 + NZ + .025);
}

// ---------- the umpire's chair, west of court one's net: galvanised tube frame, a ladder, a slatted seat and footrest ----------
{ const ux = 1.95, uz = NZ + 1.2, f = (a, b) => A(Gv, rod([ux + a[0], a[1], uz + a[2]], [ux + b[0], b[1], uz + b[2]], .021, 10));
  for (const sx of [-1, 1]) { f([sx * .4, 0, -.35], [sx * .3, 1.8, -.25]); f([sx * .4, 0, .35], [sx * .3, 1.8, .25]); f([sx * .3, 1.8, .25], [sx * .3, 2.25, .3]); f([sx * .3, 2.1, -.25], [sx * .3, 2.1, .22]); }
  for (const y of [.45, .9, 1.35]) { A(Tw, rb(.62, .035, .16, .006).translate(ux, y, uz - .38 + y * .02), true); solid(X0 + ux - .31, 0, Z0 + uz - .46, X0 + ux + .31, y, Z0 + uz - .3); } // treads on the ladder side (you can climb it)
  for (let i = 0; i < 5; i++) A(Tw, rb(.62, .03, .1, .006).translate(ux, 1.8, uz - .24 + i * .12), true); for (let i = 0; i < 4; i++) A(Tw, rb(.62, .08, .025, .006).translate(ux, 1.95 + i * .1, uz + .3), true);
  f([-.3, 1.8, -.25], [.3, 1.8, -.25]); f([-.4, .2, .35], [.4, .2, .35]); f([-.4, .2, -.35], [-.4, .2, .35]); f([.4, .2, -.35], [.4, .2, .35]);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) A(Rb, cyl(.03, .02, 10).translate(ux + sx * .4, .01, uz + sz * .35));
  solid(X0 + ux - .34, 0, Z0 + uz - .3, X0 + ux + .34, 1.82, Z0 + uz + .32); solid(X0 + ux - .34, 1.82, Z0 + uz + .26, X0 + ux + .34, 2.3, Z0 + uz + .34); }

// ---------- the ball hopper behind court one's north baseline, with balls in it; loose balls on the court ----------
const felt = (x, y, q) => { const s = .5 * Math.sin(2 * Math.atan2(q, x)) * Math.sqrt(1 - y * y); return Math.abs(y - s) < .05 ? 0xe8e8dc : 0xc8d83a; }; // the seam: a saddle curve round the ball
{ const hx = 6, hz = 33.2, Wr = M(z, 'paintedSteel', { color: 0x2a2c2b, roughness: .4, wear: .3 }), w = (a, b) => A(Wr, rod([hx + a[0], a[1], hz + a[2]], [hx + b[0], b[1], hz + b[2]], .004, 6));
  for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { w([sx * .2, 0, sz * .2], [sx * .17, .9, sz * .17]); A(Rb, cyl(.012, .02, 8).translate(hx + sx * .2, .01, hz + sz * .2)); }
  for (let y = .45; y <= .9; y += .05) for (const [a, b] of [[[-.17, -.17], [.17, -.17]], [[.17, -.17], [.17, .17]], [[.17, .17], [-.17, .17]], [[-.17, .17], [-.17, -.17]]]) w([a[0], y, a[1]], [b[0], y, b[1]]);
  for (let t = -.17; t <= .171; t += .034) { w([t, .45, -.17], [t, .45, .17]); for (const s of [-1, 1]) { w([t, .45, s * .17], [t, .9, s * .17]); w([s * .17, .45, t], [s * .17, .9, t]); } }
  for (const s of [-1, 1]) { w([s * .17, .9, 0], [s * .17, 1.05, 0]); A(Rb, cyl(.012, .1, 10).rotateX(PI / 2).translate(hx + s * .17, 1.05, hz)); } // the handles, up
  const bg = new THREE.SphereGeometry(.0335, 16, 10), Fe = M(z, 'velvet', { color: 0xc4d43c, sheen: .6, roughness: .9 });
  for (let i = 0; i < 26; i++) A(Fe, bg.clone().translate(hx - .13 + (i % 4) * .087 + (i / 4 | 0) % 2 * .02, .49 + (i / 16 | 0) * .06, hz - .13 + ((i / 4 | 0) % 4) * .087)); // a few dozen in the basket
  solid(X0 + hx - .2, 0, Z0 + hz - .2, X0 + hx + .2, .92, Z0 + hz + .2); }
const region = [X0 + .1, Z0 + .1, X0 + W - .1, Z0 + D - .1];
for (const [x, q] of [[7.2, NZ + HL - .05], [10.8, 30.1], [3.2, 34.5], [14.6, 9.4], [24.5, 26.2]]) // one sitting on the baseline's paint
  loose.push({ mesh: paintedBall(z, .0335, felt, { roughness: .95 }), r: .0335, pos: [X0 + x, .0335 + .0045, Z0 + q], region, bounce: .72, grip: .9, spin: 1 });
loose.push({ mesh: paintedBall(z, .12, (x, y, q) => Math.abs(x) < .03 || Math.abs(y) < .03 || Math.abs(Math.hypot(x, q) - .75) < .03 ? 0x1c1612 : 0xc4561e, { roughness: .7 }), r: .12, pos: [X0 + 43.6, .12, Z0 + 31.2], region, bounce: .78, grip: 1.1, spin: 1, solid: 1 });

// ---------- the basketball hoop: a padded post behind the baseline, an arm, the backboard, rim and net ----------
{ const px = BX, pz = 37.55, by = 3.05;
  A(Gv, cyl(.08, 3.6, 16).translate(px, 1.8, pz)); A(M(z, 'vinylFoam', { color: 0x1f3d6a }), rb(.26, 1.8, .26, .03).translate(px, .95, pz)); A(Cn, cyl(.25, .02, 20).translate(px, .005, pz));
  A(Gv, rod([px, 3.5, pz], [px, 3.4, 34.9], .05, 12)); A(Gv, rod([px, 2.6, pz], [px, 3.0, 34.9], .035, 12));
  const Bd = M(z, 'hardPlastic', { color: 0xcfc6b2, roughness: .3, wear: .1 }); A(Bd, rb(1.8, 1.05, .03, .01).translate(px, 3.35, 34.83));
  for (const [w, h, x, y] of [[.59, .05, 0, 3.05 + .15], [.59, .05, 0, 3.05 + .58], [.05, .45, -.27, 3.42], [.05, .45, .27, 3.42], [1.8, .05, 0, 2.85], [1.8, .05, 0, 3.85], [.05, 1., -.875, 3.35], [.05, 1., .875, 3.35]])
    A(M(z, 'hardPlastic', { color: 0xb8401e, roughness: .4 }), new THREE.PlaneGeometry(w, h).rotateY(PI).translate(px + x, y, 34.8135));
  const Rim = M(z, 'paintedSteel', { color: 0xd0501c, roughness: .35, wear: .4 }); A(Rim, new THREE.TorusGeometry(.225, .009, 8, 48).rotateX(PI / 2).translate(px, by, BZ)); A(Rim, rb(.12, .02, .16, .004).translate(px, by - .01, 34.72));
  const cone = new THREE.CylinderGeometry(.225, .15, .42, 24, 1, true), u = cone.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * 1.32, u.getY(i) * .42);
  const nm = new THREE.Mesh(cone.translate(X0 + px, by - .21, Z0 + BZ), Nt); nm.castShadow = true; nm.customDepthMaterial = Nt.userData.depth; scene.add(nm); seeThrough.push(nm);
  round(X0 + px, Z0 + pz, .14, 0, 3.6); }

// ---------- court number plates on the north fence, a bench between the courts ----------
const plate = (n, x) => { const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d');
  g.fillStyle = '#1d3a2b'; g.fillRect(0, 0, 256, 256); g.strokeStyle = '#e8e4d8'; g.lineWidth = 10; g.strokeRect(14, 14, 228, 228); g.fillStyle = '#e8e4d8'; g.font = '600 170px Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(n, 128, 140);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; const m = P(z, { map: t, roughness: .45, metalness: .2 });
  A(m, new THREE.PlaneGeometry(.4, .4).rotateY(PI).translate(x, 2.1, D + .0255), true); A(Dk, rb(.42, .42, .006, .002).translate(x, 2.1, D + .029)); }; // wired to the mesh's inside face
plate('1', 9.5); plate('2', 26);
parkBench(z, X0 + 17.75, 0, Z0 + 27, -PI / 2); parkBench(z, X0 + 17.75, 0, Z0 + 13, PI / 2);

// ---------- the clubhouse: a low rendered block, flat roof over a porch, the doorway, a lit blind, a lamp, a vending machine ----------
{ const y0 = .15, top = 3.0, fz = 6; // the porch's floor height, the eaves, the front wall's outer face
  B(Cf, 38.6, -.01, fz, 53.4, y0, 8.6); B(Cf, 38.6, -.01, 8.6, 53.4, y0 / 2, 8.9); // the porch slab, a half step at its edge
  B(Cw, 39, -.01, .3, 53, top, fz - .36); // the building's body behind its front wall (the door is a portal to the hotel)
  const wl = (x1, x2, y1, y2) => B(Cw, x1, y1, fz - .36, x2, y2, fz); wl(39, 43, y0, top); wl(44, 46, y0, top); wl(48.6, 53, y0, top); wl(43, 44, y0 + 2.24, top); wl(46, 48.6, y0, .94); wl(46, 48.6, 2.2, top);
  B(Cn, 38.98, -.01, .28, 43, y0 + .25, fz + .02); B(Cn, 44, -.01, .28, 53.02, y0 + .25, fz + .02); // a plinth course, 2 cm proud, either side of the door
  // the doorway is the hotel hallway's west room door 24 (zones/hotel.js, found in build.js's doors): a portal from that frame's middle (x 2.55) to this
  // wall's back face, 15 cm up (the porch); the door's copy stands in the reveal (one leaf in both spaces, docs/building.md, Portals), a plain frame cased round this face
  B(Cf, 43, -.01, fz - .36, 44, y0, fz); door(z, X0 + 43.5, y0, Z0 + fz - .065, 0, { leaf: false, pivot: true, frame: 0xd8cfbc }); // the reveal's floor at the porch's height, the door's frame
  { const d = doors.find(d => d.zone === zones.hT && d.at[0] < 4 && d.at[1] === 24), [h] = portal([2.55, 0, 24, PI / 2], [X0 + 43.5, y0, Z0 + fz - .36, 0], 1, 2.24, d);
    h.to.door = door(z, ...via(h, 2.55, 0, 24, -PI / 2), { openable: true, leafMat: M(z, 'veneer', { swap: 1 }), frame: 0xd8ccb4, copy: d }); d.u = d.to = 1; d.set(1, -1); }
  // the window: a frame, glass, a blind lit from inside
  const Fr = M(z, 'paintedSteel', { color: 0xe4ddcc, roughness: .4 }); for (const [x1, y1, x2, y2] of [[46, 1, 48.6, 1.05], [46, 2.15, 48.6, 2.2], [46, 1, 46.05, 2.2], [48.55, 1, 48.6, 2.2], [47.28, 1.05, 47.32, 2.15]]) K(Fr, x1, y1, fz - .2, x2, y2, fz - .14);
  K(Cn, 45.95, .94, fz - .36, 48.65, 1.0, fz + .06); A(Gl, new THREE.PlaneGeometry(2.5, 1.1).translate(47.3, 1.6, fz - .17));
  A(M(null, 'backlitPanel', { emit: [0xffc27e, 1.4], color: 0x8a7458 }), new THREE.PlaneGeometry(2.56, 1.16).translate(47.3, 1.6, fz - .3)); fixture(z, X0 + 47.3, 1.6, Z0 + fz + .3, 1.2);
  // the roof: a slab over the porch, a fascia, a gutter, two timber posts
  B(Cw, 38.8, top, .2, 53.2, top + .22, 8.7); K(Dk, 38.75, top - .02, 8.7, 53.25, top + .26, 8.74); K(Dk, 38.75, top - .02, .16, 38.8, top + .26, 8.7); K(Dk, 53.2, top - .02, .16, 53.25, top + .26, 8.7);
  A(Gv, rod([38.8, top + .12, 8.82], [53.2, top + .12, 8.82], .05, 12)); A(Gv, rod([53.15, top + .1, 8.82], [53.15, .1, 8.82], .035, 12));
  for (const x of [39.3, 52.7]) { B(Tw, x - .07, y0, 8.25, x + .07, top, 8.39); A(Gv, rb(.18, .02, .18, .003).translate(x, y0 + .01, 8.32)); }
  // the porch lamp: a cast bulkhead over the door, the place's ninth lamp
  A(Dk, rb(.3, .2, .1, .04, 3).translate(44.8, 2.6, fz + .05)); A(M(null, 'frostedGlobe', { emit: [0xffc684, 2.2] }), rb(.24, .14, .04, .03, 3).translate(44.8, 2.6, fz + .11));
  for (let i = -2; i <= 2; i++) A(Dk, rb(.012, .14, .012, .003).translate(44.8 + i * .045, 2.6, fz + .135));
  lit(z, X0 + 44.8, 2.55, Z0 + fz + .3, 70, [X0 + 44.8, 0, Z0 + fz + 2.2], 1.25, 13, 0xffc282);
  mallBench(z, X0 + 41, y0, Z0 + fz + .55, 0);
  // the vending machine at the porch's east end, facing the courts
  const vx = 51.9, vz = fz + .45, Vb = M(z, 'paintedSteel', { color: 0x7a1c1a, roughness: .35, wear: .2, dirt: .3 });
  A(Vb, rb(.9, 1.83, .64, .02).translate(vx, y0 + .915, vz - .07)); A(Dk, rb(.94, .06, .82, .01).translate(vx, y0 + 1.86, vz)); // the cabinet; its cap
  for (const [x1, y1, x2, y2] of [[-.45, 0, -.39, 1.83], [.19, 0, .45, 1.83], [-.39, 0, .19, .5], [-.39, 1.76, .19, 1.83]]) K(Vb, vx + x1, y0 + y1, vz + .25, vx + x2, y0 + y2, vz + .39); // the door's frame round the window
  A(M(null, 'backlitPanel', { emit: [0xffd6a2, 2.6], color: 0x9a9080 }), new THREE.PlaneGeometry(.58, 1.26).translate(vx - .1, y0 + 1.13, vz + .252));
  const cans = [0xc8302a, 0x2a62b8, 0xe8c020, 0x30a050, 0xeeeeea]; for (let r = 0; r < 5; r++) for (let c = 0; c < 5; c++) A(M(z, 'hardPlastic', { color: cans[(r + c * 2) % 5], roughness: .3 }), cyl(.032, .12, 12).translate(vx - .3 + c * .1, y0 + .62 + r * .24, vz + .3));
  for (let r = 0; r < 5; r++) A(St, rb(.58, .008, .1, .002).translate(vx - .1, y0 + .556 + r * .24, vz + .3)); // the shelves
  A(Gl, new THREE.PlaneGeometry(.58, 1.26).translate(vx - .1, y0 + 1.13, vz + .37)); A(Dk, rb(.18, .5, .02, .004).translate(vx + .32, y0 + 1.15, vz + .4)); A(St, rb(.03, .07, .01, .002).translate(vx + .32, y0 + 1.25, vz + .412));
  A(Dk, rb(.5, .18, .04, .01).translate(vx - .1, y0 + .3, vz + .4)); fixture(z, X0 + vx, y0 + 1.2, Z0 + vz + .8, 2.2);
  solid(X0 + vx - .47, 0, Z0 + vz - .41, X0 + vx + .47, y0 + 1.9, Z0 + vz + .41);
  bin(z, X0 + 37.9, 0, Z0 + 7.4); drain(z, X0 + 46, 0, Z0 + 9.3, PI / 2, { l: 13.2, w: .15 }); // a litter bin; a slot drain along the porch's foot
  // a drinking fountain on the pad: a concrete pedestal, a stainless bowl, a push button
  const fx = 37.2, fq = 9.6; A(Cn, cyl(.17, .82, 20, .2).translate(fx, .41, fq)); A(St, new THREE.LatheGeometry([[0, .82], [.2, .84], [.23, .9], [.22, .92], [.18, .87], [0, .85]].map(([a, b]) => new THREE.Vector2(a, b)), 32).translate(fx, 0, fq));
  A(St, cyl(.012, .05, 10).translate(fx, .885, fq)); A(St, cyl(.025, .02, 14).rotateX(PI / 2).translate(fx, .78, fq + .19)); round(X0 + fx, Z0 + fq, .22, 0, .92);
}

// ---------- leaves and grit blown into the fence's corners and along its foot ----------
{ const Lf = M(z, 'palmLeaf', { color: 0x9a7848 }), ls = [];
  const drift = (x, q, n, sx, sz) => { for (let i = 0; i < n; i++) { const r = Math.pow(rng(), 1.6), a = rng() * PI / 2, lx = x + sx * r * 2.2 * Math.cos(a), lz = q + sz * r * 2.2 * Math.sin(a), g = new THREE.PlaneGeometry(.07, .042, 2, 1), u = g.attributes.uv, p = g.attributes.position;
    for (let k = 0; k < u.count; k++) { u.setXY(k, u.getX(k) * .07, .126 + u.getY(k) * .04); p.setZ(k, .006 * Math.abs(p.getX(k)) * 20 * (k % 3 === 1 ? 0 : 1)); }
    ls.push(g.rotateX(-PI / 2 + (rng() - .5) * .4).rotateY(rng() * 2 * PI).translate(lx, .007 + rng() * .006, lz)); } };
  drift(.15, .15, 40, 1, 1); drift(W - .15, D - .15, 30, -1, -1); drift(.15, D - .15, 26, 1, -1); drift(W - .15, .15, 12, -1, 1); drift(GA - .1, D - .15, 14, -1, -1);
  for (let i = 0; i < 40; i++) { const t = rng(); drift(t * W, .12, 1, 1, 1); drift(.12, t * D, 1, 1, 1); }
  A(Lf, mergeGeometries(ls), true); }

// ---------- far: a row of small path lamps going north, two tree lines, thin clouds (only under this sky) ----------
{ const Pl = M(z, 'paintedSteel', { color: 0x202322, roughness: .5 }), Gh = M(null, 'frostedGlobe', { emit: [0xffbe78, 3.2] });
  for (let q = D + 16; q < D + 112; q += 12) { A(Pl, cyl(.04, 3.2, 8).translate(19.9, 1.6, q)); A(Gh, new THREE.SphereGeometry(.16, 16, 10).translate(19.9, 3.35, q)); A(Pl, cyl(.12, .06, 12).translate(19.9, 3.5, q)); }
  const band = (R, h0, h1, seed, col) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(R, R, h1 + 4, 256, 1, true).translate(0, (h1 + 4) / 2 - 3, 0), new THREE.ShaderMaterial({ side: THREE.BackSide, alphaToCoverage: true,
    uniforms: { uH: { value: new THREE.Vector3(h0, h1, seed) }, uC: { value: V(...col) } },
    vertexShader: 'varying vec3 vP; void main() { vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `varying vec3 vP; uniform vec3 uH, uC;
      float h(float p) { return fract(sin(p * 127.1 + uH.z) * 43758.5453); }
      float crowns(float a, float n, float w) { float i = floor(a * n), f = fract(a * n), best = 0.; // rounded crowns, one a cell, of varied size, overlapping
        for (int k = -1; k <= 1; k++) { float c = i + float(k), o = h(c) * .6 + .2, r = (.55 + .6 * h(c + 7.)) * w, d = (f - float(k) - o) / r; best = max(best, (.5 + .5 * h(c + 3.)) * sqrt(max(0., 1. - d * d))); } return best; }
      void main() { float a = atan(vP.z, vP.x) / 6.2832 + .5, y = vP.y;
        float top = uH.x + (uH.y - uH.x) * (.55 * crowns(a, 90., 1.) + .3 * crowns(a, 240., .8) + .15 * crowns(a, 700., .7)); // big trees, smaller, leaf clumps
        float e = top - y, w = fwidth(y) * 1.2; gl_FragColor = vec4(uC, clamp(e / w + .5, 0., 1.)); }` }));
    m.position.set(X0 + 28, 0, Z0 + 20); scene.add(m); skyOnly.courts.push(m); };
  band(150, 7, 15, 3., [.0035, .005, .009]); band(205, 9, 22, 11., [.006, .008, .016]);
  const cl = new THREE.Mesh(new THREE.CylinderGeometry(1800, 1800, 520, 128, 1, true).translate(0, 260, 0), new THREE.ShaderMaterial({ side: THREE.BackSide, transparent: true, depthWrite: false,
    uniforms: { uSun: { value: V(-.86, -.2, -.5).normalize() } },
    vertexShader: 'varying vec3 vP; void main() { vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `varying vec3 vP; uniform vec3 uSun;
      float hh(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float vn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hh(i), hh(i + vec2(1., 0.)), f.x), mix(hh(i + vec2(0., 1.)), hh(i + 1.), f.x), f.y); }
      void main() { vec3 d = normalize(vP); float a = atan(d.z, d.x), e = d.y; vec2 p = vec2(a * 9., e * 160.);
        float s = vn(p * vec2(1., .5)) * .6 + vn(p * vec2(3.1, 1.3)) * .3 + vn(p * vec2(9., 3.)) * .1; // long thin streaks, stretched along the horizon
        float m = smoothstep(.62, .8, s) * smoothstep(.015, .05, e) * (1. - smoothstep(.12, .26, e)) * smoothstep(.3, .7, vn(vec2(a * 2.2, 0.) + 4.));
        float g = pow(max(dot(normalize(vec3(d.x, 0., d.z)), normalize(vec3(uSun.x, 0., uSun.z))), 0.), 6.); // toward the afterglow their undersides catch it
        gl_FragColor = vec4(mix(vec3(.012, .016, .036), vec3(.22, .09, .04), g * (1. - smoothstep(.02, .09, e))), m * .85); }` }));
  cl.frustumCulled = false; cl.onBeforeRender = (r, s, c) => { cl.position.setFromMatrixPosition(c.matrixWorld); cl.position.y -= 40; cl.updateMatrixWorld(); };
  scene.add(cl); skyOnly.courts.push(cl); seeThrough.push(cl); }
