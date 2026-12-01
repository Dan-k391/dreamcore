import { initializePortalShadows } from './shadow-pass.js';
// What is seen through a portal (build.js portal()): drawn into the very buffers the scene pass and the AO pass draw into, so AO,
// fog, shafts, bloom and grade treat the two sides as one picture and there is no frame to see.
//
// After each scene draw from the main camera (the scene pass, then the AO pass's normals and depth), for every portal end in view:
//  1. its pocket, a box behind the opening, marks the stencil where the opening is the nearest thing seen. Its fragments are placed at
//     the depth where their ray crosses the opening's plane (and dropped if it crosses outside the opening), so the test is against the
//     plane itself: nothing behind the plane on this side can hide the opening, and the mark still covers the screen with the eye in the
//     plane or closer to it than the near plane (looking along it while straddling it, say).
//  2. the depth there is set to the far plane, and the scene is drawn again from the eye taken through the portal (the same projection,
//     so the depth and normals the AO and fog read are exactly those of a real doorway), only where marked, scissored to the opening's
//     screen rectangle, with the far side's own zone layers (seen.js), clipped at the far end's plane by core.js's clip plane.
//  3. a door in the opening (build.js portal()'s da, db: one leaf, a copy in each place) needs nothing of its own: each copy is drawn only
//     by the pass that draws its place (the main draw this side's, the far draw the far one's, clipped at its plane like any wall), so every
//     part of it is lit by the place it stands in, from either side and through any opening, whichever side the eye is on. Lamps near
//     an opening shine through it into the other place (carry(), below).
//  4. inside that picture, openings seen through it are drawn the same way, recursively, each scissored and culled to its rectangle (clipped
//     to its parent's); one under LIM.minpx px across, or past LIM.depth levels, ends in a flat fill of its far zone's distance colour.
import * as THREE from 'three';
import { renderer, scene, camera, clip, inR } from './core.js';
import { ends, side, across, live, keyOf, colliders } from './build.js';
import { under } from './sky.js';
import { ponds } from './water.js'; // its pool hooks run inside the far pictures
import { groups } from './physics.js';
import { lights as lamps } from './lights.js';
import { through } from './seen.js';

const LIM = { depth: 8, minpx: 6, fill: 1, cull: true, carry: true }, // levels at most (each costs what its far zone submits in its cone: 0.05 to 0.8 Mtri; past 8 the gallery loop's openings are 13 px across at 2560x1440); the narrow side in px under which an opening ends; the end fill's brightness (endFill)
  D = 1, REACH = 80; // the pocket's depth (any works: the test is at the plane); no portal farther from the eye at the top level (a zone drawn from everywhere, the dev yard, would draw its far sides behind every wall)
const gl = renderer.getContext(), st = renderer.state, sb = st.buffers.stencil, draw = renderer.render.bind(renderer);
const U = { uC: { value: new THREE.Vector3() }, uN: { value: new THREE.Vector3() }, uR: { value: new THREE.Vector3() }, uY: { value: new THREE.Vector3() }, uS: { value: new THREE.Vector2() }, uP: { value: new THREE.Matrix4() }, uMode: { value: 0 }, uFill: { value: new THREE.Color() } };
const pocketMat = o => new THREE.ShaderMaterial({ uniforms: U, side: THREE.BackSide, colorWrite: false, depthWrite: false, depthFunc: THREE.LessEqualDepth, stencilWrite: true, stencilFunc: THREE.EqualStencilFunc,
  stencilFail: THREE.KeepStencilOp, stencilZFail: THREE.KeepStencilOp, stencilZPass: THREE.KeepStencilOp, ...o,
  vertexShader: 'varying vec3 vV; void main() { vec4 v = modelViewMatrix * vec4(position, 1.); vV = v.xyz; gl_Position = projectionMatrix * v; }', // all in view space, from matrices three multiplies in doubles: world-space products of a place 1400 m out (the courts) put the depth some mm off per pixel, a black mosaic in the opening
  fragmentShader: `uniform vec3 uC, uN, uR, uY, uFill; uniform vec2 uS; uniform mat4 uP; uniform float uMode; varying vec3 vV;
    void main() { vec3 d = vV; float dn = dot(d, uN), t = dot(uC, uN) / dn; vec3 q = d * t - uC; // where the ray crosses the plane (view space: the eye at 0, the opening's foot uC, its axes uR, uY, its normal uN)
      if (dn > -1e-7 || t < -1e-4 || t > 1.001 || abs(dot(q, uR)) > uS.x * .5 || dot(q, uY) < 0. || dot(q, uY) > uS.y) discard;
      vec4 c = uP * vec4(q + uC - normalize(d) * .004, 1.); // 4 mm toward the eye: a face lying in the plane behind it (the mall wall) must not tie with it
      gl_FragDepth = uMode > .5 ? 1. : c.w < 1e-5 ? 0. : clamp(c.z / c.w * .5 + .5, 0., 1.); // a crossing nearer than the near plane (or, biased, behind the eye): the nearest depth
      gl_FragColor = vec4(uFill, 1.); }` });
const mark = pocketMat({ stencilZPass: THREE.IncrementStencilOp }), reset = pocketMat({ depthWrite: true, depthFunc: THREE.AlwaysDepth }), fill = pocketMat({ colorWrite: true, depthWrite: true });
const pocket = new THREE.Scene(), pm = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1).translate(0, .5, -.5), mark); pm.frustumCulled = false; pm.matrixAutoUpdate = false; pocket.add(pm);
// After an opening's picture (and those inside it) is drawn, its pixels (stencil above level, taken bit clear) become TAKEN | level: no later
// opening's mark or picture (EQUAL, full mask) can match them.
const TAKEN = 0x80, take = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ colorWrite: false, depthWrite: false, depthTest: false, stencilWrite: true,
  stencilFunc: THREE.LessStencilFunc, stencilFuncMask: 0x7f, stencilWriteMask: 0xff, stencilZPass: THREE.ReplaceStencilOp, stencilFail: THREE.KeepStencilOp, stencilZFail: THREE.KeepStencilOp,
  vertexShader: 'void main() { gl_Position = vec4(position.xy, 0., 1.); }', fragmentShader: 'void main() { gl_FragColor = vec4(0.); }' }));
take.frustumCulled = false; take.matrixAutoUpdate = false; const taking = new THREE.Scene(); taking.add(take);
// An open doorway (no leaf) shows its far place dimmer than it is, to DIM.k of its brightness with the eye DIM.d m or more from its plane, easing
// to full at the plane: the place lights up as you enter, with no step at the crossing (from the far side, the place left starts at full too).
// The far picture's pixels (those take marks next, inside pictures nested in it too) multiplied, before fog, bloom and grade read them.
const DIM = { k: .5, d: 3 }, dim = new THREE.Mesh(take.geometry, new THREE.ShaderMaterial({ uniforms: { uK: { value: 1 } }, depthWrite: false, depthTest: false, stencilWrite: true,
  stencilFunc: THREE.LessStencilFunc, stencilFuncMask: 0x7f, stencilWriteMask: 0, stencilZPass: THREE.KeepStencilOp, stencilFail: THREE.KeepStencilOp, stencilZFail: THREE.KeepStencilOp,
  blending: THREE.CustomBlending, blendSrc: THREE.ZeroFactor, blendDst: THREE.SrcColorFactor, vertexShader: take.material.vertexShader, fragmentShader: 'uniform float uK; void main() { gl_FragColor = vec4(vec3(uK), 1.); }' }));
dim.frustumCulled = false; dim.matrixAutoUpdate = false; const dimming = new THREE.Scene(); dimming.add(dim);
const dimOf = (e, at) => { if (e.door) return 1; const t = Math.min(1, Math.max(0, side(e, at.x, at.z) / DIM.d)); return 1 - (1 - DIM.k) * t * t * (3 - 2 * t); };
const cams = Array.from({ length: 64 }, () => Object.assign(new THREE.PerspectiveCamera(), { userData: { portal: true } })), _q = new THREE.Quaternion(), _s = new THREE.Vector3(), _v = new THREE.Vector4(), _p = new THREE.Vector3(), _at = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0);
// The far draw culled to its opening: three builds its view frustum from projection * view once per render(), right after scene.onBeforeRender.
// While crop is set, a frustum built from exactly that camera's projection * view (pv) takes the crop first, so only what can show inside the
// opening's screen rectangle is submitted; any other camera's (a shadow camera, a water or cube capture, the field's grass cull for another eye) is untouched
let crop = null; const setFrustum = THREE.Frustum.prototype.setFromProjectionMatrix, _cm = new THREE.Matrix4(), pv = new THREE.Matrix4();
// Its near plane becomes the far end's plane (the clip): what lies between the eye taken through and the far end is clipped away anyway, and
// for a hallway end that was everything of the hallway's neighbours in the cone (0.83 Mtri a level for a 27 x 60 px opening, against 0.05)
THREE.Frustum.prototype.setFromProjectionMatrix = function (m, cs) { if (this === cut) cut = null; if (!crop || !m.equals(pv)) return setFrustum.call(this, m, cs);
  setFrustum.call(this, _cm.multiplyMatrices(crop, m), cs); this.planes[5].copy(clip); if (LIM.cull) { if (deep < Infinity) this.planes[4].copy(farP); cut = this; } return this; }; // cull: the depth bound and box test below (off: for an A/B)
// A cropped frustum also tests each mesh's world box after its bounding sphere: a merged chunk's sphere (15 m across the mall) reaches into
// the narrow slab behind an opening where its box does not
let cut = null; const isect = THREE.Frustum.prototype.intersectsObject, _b = new THREE.Box3();
THREE.Frustum.prototype.intersectsObject = function (o) { if (!isect.call(this, o)) return false; if (this !== cut || o.isSkinnedMesh) return true;
  const h = o.isInstancedMesh ? o : o.geometry; if (!h.boundingBox) h.computeBoundingBox(); return this.intersectsBox(_b.copy(h.boundingBox).applyMatrix4(o.matrixWorld)); };
// And its far plane is as deep as anything seen through the far end inside the rectangle can lie: tools/pvs.mjs records, for each end
// whose zone sees others, the distance of the farthest surface seen through its opening by direction (32 x 32 bins over its front half);
// the bins the rectangle's edge rays fall in (and one round them) give the farthest, and a depth past the opening's farthest corner by
// that, plus half a metre, bounds it (a hallway end straight on: about 3 m to the opposite wall, where the mall behind it was all drawn)
const NB = 32, farP = new THREE.Plane(), _d = new THREE.Vector3(), _f = new THREE.Vector3(), _o = new THREE.Vector3(); let deep = Infinity;
function depthOf(f, v, r) {
  const t = f.tab ??= (s => s ? Uint8Array.from(atob(s), c => c.charCodeAt(0)) : null)(through[keyOf(f)]), eye = v.position;
  if (!t || side(f, eye.x, eye.z) > -.3) return Infinity; // an eye at the plane: the rectangle's rays fan out too wide to bin
  let a1 = 9, a2 = -9, b1 = 9, b2 = -9;
  for (let k = 0; k <= 4; k++) { const s = k / 4, x = r[0] + s * (r[2] - r[0]), y = r[1] + s * (r[3] - r[1]);
    for (const [px, py] of [[x, r[1]], [x, r[3]], [r[0], y], [r[2], y]]) { _d.set(px, py, .5).unproject(v).sub(eye).normalize(); const dn = _d.dot(f.n); if (dn < .02) return Infinity;
      const a = Math.atan2(_d.dot(f.r), dn), b = Math.asin(_d.y); a1 = Math.min(a1, a); a2 = Math.max(a2, a); b1 = Math.min(b1, b); b2 = Math.max(b2, b); } }
  const bin = q => Math.floor((q / Math.PI + .5) * NB); let m = 0;
  for (let j = Math.max(0, bin(b1) - 1); j <= Math.min(NB - 1, bin(b2) + 1); j++) for (let i = Math.max(0, bin(a1) - 1); i <= Math.min(NB - 1, bin(a2) + 1); i++) m = Math.max(m, t[j * NB + i]);
  if (m === 255) return Infinity;
  _f.set(0, 0, -1).transformDirection(v.matrixWorld); let o = 0;
  for (const [u, h] of [[-.5, 0], [.5, 0], [-.5, 1], [.5, 1]]) o = Math.max(o, _o.copy(f.p).addScaledVector(f.r, u * f.w).addScaledVector(Y, h * f.h).sub(eye).dot(_f));
  const d = o + m * .25 + .5; farP.normal.copy(_f).negate(); farP.constant = _f.dot(eye) + d; return d;
}
const cropOf = (r, M) => M.set(2 / (r[2] - r[0]), 0, 0, -(r[0] + r[2]) / (r[2] - r[0]), 0, 2 / (r[3] - r[1]), 0, -(r[1] + r[3]) / (r[3] - r[1]), 0, 0, 1, 0, 0, 0, 0, 1);
const crops = Array.from({ length: 64 }, () => new THREE.Matrix4());
const stats = { drawn: 0, levels: 0, ends: [], blits: 0, top: null, hid: 0 }; // what the last main-camera frame drew through portals (ends: each opening ended by the fill, its pixel rectangle [x1, y1, x2, y2]; top: the nearest opening drawn through from the eye, whose rays post.js's shafts follow on into the far space) (tools/portals.mjs, tools/profile.mjs)

let ref = -1; // while a far side is drawn, every material tests the stencil for this level, whatever its own settings say
const setMaterial = st.setMaterial.bind(st);
st.setMaterial = (m, cw) => { setMaterial(m, cw); if (ref >= 0) { sb.setTest(true); sb.setMask(0); sb.setFunc(gl.EQUAL, ref, 0xff); sb.setOp(gl.KEEP, gl.KEEP, gl.KEEP); } };

const _rc = Array.from({ length: 8 }, () => new THREE.Vector3()), _rq = new THREE.Vector3();
function rectOf(e, cam, lim) { // the screen rectangle in NDC [x1, y1, x2, y2] of the pocket (what can mark the stencil: the opening and the box behind it, so it holds
  // with the eye in the plane), inside lim; null if none. Each face is cut at the near plane first: a corner behind the eye used to give all of
  // lim, and that far draw then covered another opening's picture at the same level (the gallery seen through 308 with 307 open behind you)
  const n = -cam.near; let x1 = 1, y1 = 1, x2 = -1, y2 = -1, any = false;
  for (let k = 0; k < 8; k++) { const [u, v, d] = BOX[k]; _rc[k].copy(e.p).addScaledVector(e.r, u * e.w).addScaledVector(Y, v * e.h).addScaledVector(e.n, -d * D).applyMatrix4(cam.matrixWorldInverse); }
  for (const f of FACES) for (let i = 0; i < 4; i++) { const a = _rc[f[i]], b = _rc[f[(i + 1) % 4]], ia = a.z <= n, ib = b.z <= n; // keep z <= -near (Sutherland-Hodgman, one plane)
    if (ia) { any = true; _v.set(a.x, a.y, a.z, 1).applyMatrix4(cam.projectionMatrix); const x = _v.x / _v.w, y = _v.y / _v.w; if (x < x1) x1 = x; if (x > x2) x2 = x; if (y < y1) y1 = y; if (y > y2) y2 = y; }
    if (ia !== ib) { any = true; _rq.copy(a).lerp(b, (n - a.z) / (b.z - a.z)); _v.set(_rq.x, _rq.y, _rq.z, 1).applyMatrix4(cam.projectionMatrix); const x = _v.x / _v.w, y = _v.y / _v.w; if (x < x1) x1 = x; if (x > x2) x2 = x; if (y < y1) y1 = y; if (y > y2) y2 = y; } }
  if (!any) return null;
  const r = [Math.max(x1, lim[0]), Math.max(y1, lim[1]), Math.min(x2, lim[2]), Math.min(y2, lim[3])];
  return r[0] < r[2] && r[1] < r[3] ? r : null;
}
const BOX = [0, 1, 2, 3, 4, 5, 6, 7].map(i => [(i & 1) - .5, i >> 1 & 1, i >> 2]), FACES = [[0, 1, 3, 2], [4, 5, 7, 6], [0, 1, 5, 4], [2, 3, 7, 6], [0, 2, 6, 4], [1, 3, 7, 5]];
function scissor(rt, r) { // r in NDC, widened a pixel; null: off
  if (r) { const W = rt.width, H = rt.height, x = Math.max(0, Math.floor((r[0] * .5 + .5) * W) - 1), y = Math.max(0, Math.floor((r[1] * .5 + .5) * H) - 1);
    rt.scissor.set(x, y, Math.min(W, Math.ceil((r[2] * .5 + .5) * W) + 1) - x, Math.min(H, Math.ceil((r[3] * .5 + .5) * H) + 1) - y); }
  rt.scissorTest = !!r; renderer.setRenderTarget(rt);
}
// The last level: the opening filled flat with the far zone's fog colour times LIM.fill, measured as the mean of what the levels past it
// draw there (the gallery loop from the hallway and from inside at each end, 1280x720: sRGB red 53, 51, 38 drawn past it against 50 filled; fog to the power 1.5 for their hue); in the AO pass's normals
// (an override material) the opening plane's normal, facing the eye, so the AO sees a far wall there, not a colour read as a normal
const _n = new THREE.Vector3();
function endFill(e, cam) {
  if (scene.overrideMaterial) { _n.copy(e.n).transformDirection(cam.matrixWorldInverse); U.uFill.value.setRGB(_n.x * .5 + .5, _n.y * .5 + .5, _n.z * .5 + .5); }
  else U.uFill.value.setRGB(...e.to.zone.fog.toArray().slice(0, 3).map(c => c ** 1.5)).multiplyScalar(LIM.fill);
}
function drawPocket(e, mat, cam, level) {
  pm.material = mat; mat.stencilRef = level; pm.matrix.compose(e.p, _q.setFromAxisAngle(Y, e.ry), _s.set(e.w, e.h, D)); pm.matrixWorldNeedsUpdate = true;
  const V = cam.matrixWorldInverse; U.uC.value.copy(e.p).applyMatrix4(V); U.uN.value.copy(e.n).transformDirection(V); U.uR.value.copy(e.r).transformDirection(V); U.uY.value.copy(Y).transformDirection(V); U.uS.value.set(e.w, e.h); U.uP.value.copy(cam.projectionMatrix);
  draw(pocket, cam);
}
// level: the stencil value of the picture cam draws into; lim: its rectangle; out: the end it looks out of (never drawn from its own camera, nor
// the other face of its opening: the eye taken through stands in front of that face, whose picture would cover this one)
// Light through a doorway: for the far draw each lamp in front of the end, within its reach of it, is taken through the link with its shadow
// map (the map's matrix taken back through), and for the main draw each lamp in front of the far end of an open link is taken back to this side;
// that side's walls in the map, lying in the end's plane once carried, let it in only through the opening. So the far copy of a leaf and the far
// reveal take the light falling through the doorway (the hallway's lamp by the door) and keep it once you cross. Was: lit by its own place alone,
// a leaf's face to the doorway went near-black past the plane (its own lamps behind it), a hard seam down it.
// Carried from inside three's shadow pass (due, below): a lamp whose map is due is drawn from its own place first. Was: a due lamp was not carried, so on
// a crossing into another sky (sky.js setSky: every lamp's map due) the hallway's lamps left the laundromat and the glasshouse for a frame (portals.mjs step)
// Not along a link inside one place (the dev yard's pair): its lamps were carried into their own place. shortcut: one link a lamp, and none past the first level
const _mi = new THREE.Matrix4();
function carry(e, moved = []) {
  if (LIM.carry && !scene.overrideMaterial && e.zone !== e.to.zone && !e.twin && !e.to.twin) for (const l of lamps) { const q = l.position;
    if (!l.intensity || moved.includes(l) || side(e, q.x, q.z) <= 0 || q.distanceTo(e.p) > l.distance + e.w) continue;
    const u = l.userData.home ??= [new THREE.Matrix4(), new THREE.Matrix4(), new THREE.Matrix4()]; u[0].copy(l.matrixWorld); u[1].copy(l.target.matrixWorld); u[2].copy(l.shadow.matrix);
    l.matrixWorld.premultiply(e.M); l.target.matrixWorld.premultiply(e.M); l.shadow.matrix.multiply(_mi.copy(e.M).invert()); moved.push(l); }
  return moved;
}
// and the lamps behind every open link on the eye's side (within 30 m), into its space: the main draw, and a far draw for its own place's other doorways
// (else at a crossing the hallway seen back through the door lost the light from the doors beside it, which the main draw had given it)
const carryAt = (at, moved, skip) => { for (const f of ends) if (f !== skip && live(f) && side(f, at.x, at.z) > 0 && f.p.distanceTo(at) < 30) carry(f.to, moved); return moved; };
// due: the carrying for the draw under way, run when its shadow maps are drawn (three reads the lamps for the picture right after, render() put their matrices first)
let due = null;
initializePortalShadows(() => { for (const m of shy) m.visible = true; }, () => { const f = due; due = null; f?.(); });
// A leaf swung past its end's plane stands in whatever really lies behind that wall (the hallway's lido door stood among the cinema's seats): the main draw
// leaves a door's meshes out for an eye behind its end's plane in another place. Not in its own place (a free-standing door like the field's blue door can be
// walked around), not its shadows (three lists what it draws before the shadow pass, which shows them again), nor the far pictures (cut at the plane by clip),
// nor a two-faced opening (its other face is seen from there).
let shy = []; const _eye = new THREE.Vector3(), shyFor = c => { _eye.setFromMatrixPosition(c.matrixWorld); return ends.filter(e => e.door && !e.twin && (!e.zone || !inR(_eye.x, _eye.z, ...e.zone.box)) && side(e, _eye.x, _eye.z) < -.1).flatMap(e => e.door.meshes).filter(m => m.visible); };
const home = moved => { for (const l of moved) { const u = l.userData.home; l.matrixWorld.copy(u[0]); l.target.matrixWorld.copy(u[1]); l.shadow.matrix.copy(u[2]); } };
function pass(cam, level, lim, rt, out) {
  const at = _at.setFromMatrixPosition(cam.matrixWorld), list = []; // not _p: rectOf() writes the corners there, and every end after the first was tested against one
  for (const e of ends) if (!(out && e.p.distanceToSquared(out.p) < 1e-6) && live(e) && (side(e, at.x, at.z) > 1e-3 || side(e, at.x, at.z) >= (e.twin ? 0 : -1e-3) && Math.abs(across(e, at.x, at.z)) < e.w / 2) /* on its plane (to a millimetre: float32 matrices) only from inside its opening; another opening in the same wall is edge-on; one face of a two-faced opening only from its own side */ && (cam.layers.mask & e.bit) && (level || e.p.distanceToSquared(at) < REACH * REACH)) { const r = rectOf(e, cam, lim); if (r) list.push([e.p.distanceToSquared(at), e, r, dimOf(e, at)]); }
  list.sort((a, b) => a[0] - b[0]); // nearest first: a nearer opening overlapping a farther one keeps its pixels
  for (const [, e, r, k] of list) {
    scissor(rt, r);
    if (hiddenEnd(e, cam, level, out)) { if (!scene.overrideMaterial) stats.hid++; continue; } // behind walls (at any level: the hallway's lounge door behind the vault's walls, seen from the terrace, drew the lounge and held its sun map): no far picture, no far sun map
    if (level >= LIM.depth || level && Math.min((r[2] - r[0]) * rt.width, (r[3] - r[1]) * rt.height) < 2 * LIM.minpx) { if (!scene.overrideMaterial) stats.ends.push(r.map((q, i) => Math.round((q * .5 + .5) * (i % 2 ? rt.height : rt.width)))); U.uMode.value = 0; endFill(e, cam); drawPocket(e, fill, cam, level); continue; }
    U.uMode.value = 0; drawPocket(e, mark, cam, level); U.uMode.value = 1; drawPocket(e, reset, cam, level + 1);
    const v = cams[level]; v.projectionMatrix.copy(cam.projectionMatrix); v.projectionMatrixInverse.copy(cam.projectionMatrixInverse); v.near = cam.near; v.far = cam.far;
    v.matrixWorld.multiplyMatrices(e.M, cam.matrixWorld); v.matrixWorld.decompose(v.position, v.quaternion, v.scale); v.updateMatrixWorld(true); v.userData.mask = e.to.mask; v.userData.rect = r;
    const was = clip.clone(); clip.normal.copy(e.to.n); clip.constant = -e.to.n.dot(e.to.p) + 4e-3; // keep what lies in front of the far end, from the pocket's 4 mm on (at 1 mm, what crossed the plane lost a 3 mm band to both pictures: a strip of the far room down a swinging leaf)
    let back; const vis = [], lit = [];
    try {
      deep = depthOf(e.to, v, r); back = under(e.to.zone.sky || 'day', v, e.to, deep);
      for (const [o, s] of [...ponds.map(w => [w, w.seen]), ...groups.filter(g => g.seen).map(g => [g.mesh, g.seen])]) {
        vis.push([o, o.visible]); o.visible = o.visible || s.includes(e.to.zone.id);
      }
      if (!level) due = () => carryAt(v.position, carry(e, lit), e.to);
      ref = level + 1; crop = cropOf(r, crops[level]); pv.multiplyMatrices(v.projectionMatrix, v.matrixWorldInverse);
      try { draw(scene, v); } finally { due = null; crop = null; cut = null; ref = -1; home(lit); }
      if (!scene.overrideMaterial) { stats.drawn++; if (!level) stats.top ??= e; } stats.levels = Math.max(stats.levels, level + 1);
      pass(v, level + 1, r, rt, e.to);
    } finally { clip.copy(was); back?.(); for (const [o, visible] of vis) o.visible = visible; }
    scissor(rt, r); if (k < 1 && !scene.overrideMaterial) { dim.material.uniforms.uK.value = k; dim.material.stencilRef = level; draw(dimming, cam); } take.material.stencilRef = TAKEN | level; draw(taking, cam);
  }
}
// The hook: right after the scene is drawn from the main camera (any pass: colour, or the AO pass's normals with its override material).
renderer.render = (s, c) => {
  const isMain = s === scene && c === camera, tg = isMain ? renderer.getRenderTarget() : null;
  const hasStencil = !!(tg && (tg.stencilBuffer || tg.depthTexture?.format === THREE.DepthStencilFormat));
  const defer = !!(hasStencil && tg.samples > 0 && ends.length);
  const lit = [], au = s.matrixWorldAutoUpdate; if (isMain && au) due = () => { carryAt(_at.setFromMatrixPosition(c.matrixWorld), lit); if (lit.length) s.matrixWorldAutoUpdate = false; }; // a render inside this one would put them back
  if (isMain) for (const m of shy = shyFor(c)) m.visible = false;
  if (defer) heldTarget = tg; // defer msaa resolve across BOTH main draw and portals so msaa resolves once per frame instead of twice
  try {
    try { draw(s, c); } finally { if (isMain) { due = null; home(lit); s.matrixWorldAutoUpdate = au; for (const m of shy) m.visible = true; shy = []; } }
    if (!hasStencil || !ends.length) return;
    if (!warm.has(s.overrideMaterial)) { warm.add(s.overrideMaterial); const t = tg.clone(); t.setSize(1, 1); if (t.depthTexture) { t.depthTexture = new THREE.DepthTexture(1, 1, tg.depthTexture.type); t.depthTexture.format = tg.depthTexture.format; } renderer.setRenderTarget(t); // its own 1 px depth: a clone shares the original's full-size one, which left the twin incomplete (every warm-up draw a GL error, and no warm-up) // drawn, not only compiled: ANGLE makes a program's variant for the target's formats on its first draw (2-3 ms on first sight of a portal), so once into a 1 px twin of each pass's target
      try { for (const m of [reset, fill, mark, probe]) { pm.material = m; draw(pocket, c); } draw(taking, c); draw(dimming, c); } finally { renderer.setRenderTarget(tg); t.depthTexture?.dispose(); t.dispose(); } }
    const auto = renderer.autoClear, upd = scene.matrixWorldAutoUpdate;
    if (!scene.overrideMaterial) { stats.drawn = stats.levels = stats.hid = 0; stats.ends = []; stats.top = null; frame++; drainQueries(); }
    renderer.autoClear = false; scene.matrixWorldAutoUpdate = false; // a pool through an opening makes its own pictures for the eye taken through, cut to the opening (water.js)
    try { pass(c, 0, [-1, -1, 1, 1], tg, null); }
    finally { ref = -1; crop = null; cut = null; sb.setMask(0xff); scene.matrixWorldAutoUpdate = upd; scissor(tg, null); renderer.autoClear = auto; }
  } finally {
    if (defer) { heldTarget = null; if (stats.blits) { const ac = renderer.autoClear; renderer.autoClear = false; try { draw(none, c); } finally { renderer.autoClear = ac; } } stats.blits = 0; }
  }
};
const none = new THREE.Scene(), blit = gl.blitFramebuffer; let heldTarget = null;
// Gate blit suppression strictly to msaa color resolves on heldTarget so shadow copyDepth blits (DEPTH_BUFFER_BIT) are never swallowed
gl.blitFramebuffer = function (...a) { if (heldTarget && renderer.getRenderTarget() === heldTarget && (a[8] & gl.COLOR_BUFFER_BIT)) stats.blits++; else blit.apply(gl, a); };
const warm = new Set(); // the passes (by override material) whose target the pocket's three programs and the take's were drawn into once (a program's output colour space is the target's): none on first sight of a portal

// Is an opening seen from the eye at all? rectOf() answers for the view; what hides it (walls between) an occlusion query answers: at its turn in each
// colour pass the opening's pocket is drawn once more (no colour, no depth, no stencil change; the same stencil test, so a nearer opening's picture hides
// it too) inside a query. A result arrives a frame or more late, so, as for the pools (water.js hidden()), "none seen" is trusted only while fresh (8
// frames: at 2160 lines the GPU runs 5 or more behind, and with 4 every answer came too late), with the eye under 15 cm from where it was asked, no solid within 40 cm of the eye (a jamb or lintel close by sweeps a wide band of what is
// behind it for a few cm), and, unless the whole pocket was on screen and in front of the eye, the view unturned and unzoomed. Anything else counts as
// seen; rendered in one task (dev.step, tools/shots.mjs) no result is ever ready, so nothing is skipped. The AO pass takes the colour pass's answer.
const probe = pocketMat({}), _e = new THREE.Vector3(), QN = 8, activeQueries = new Set(); let frame = 0;
function drainQuery(q) {
  while (q.pending.length && gl.getQueryParameter(q.pending[0].query, gl.QUERY_RESULT_AVAILABLE)) {
    const k = q.pending.shift(); k.hidden = !gl.getQueryParameter(k.query, gl.QUERY_RESULT); gl.deleteQuery(k.query); q.last = k;
  }
  while (q.pending.length && frame - q.pending[0].frame > QN * 8) { gl.deleteQuery(q.pending.shift().query); }
  if (!q.pending.length) activeQueries.delete(q);
}
function drainQueries() { for (const q of activeQueries) drainQuery(q); }
function nearSolid(at) {
  const ax = at.x, ay = at.y, az = at.z;
  for (let i = 0; i < colliders.length; i++) {
    const c = colliders[i];
    if (ax < c[0] - .4 || ax > c[2] + .4 || az < c[1] - .4 || az > c[3] + .4 || ay < c[4] - .4 || ay > c[5] + .4) continue;
    const dx = ax < c[0] ? c[0] - ax : ax > c[2] ? ax - c[2] : 0;
    const dy = ay < c[4] ? c[4] - ay : ay > c[5] ? ay - c[5] : 0;
    const dz = az < c[1] ? c[1] - az : az > c[3] ? az - c[3] : 0;
    if (dx * dx + dy * dy + dz * dz < .16) return true;
  }
  return false;
}
function hiddenEnd(e, cam, level, out) { // out: the end its picture looks out of (null at the top); one record each, as the eye taken through differs
  const m = e.vis ||= new Map(); let q = m.get(out); if (!q) m.set(out, q = { pending: [], last: null, hid: false });
  if (scene.overrideMaterial) return q.hid;
  drainQuery(q);
  const k = q.last, at = _e.setFromMatrixPosition(cam.matrixWorld), p = cam.projectionMatrix.elements;
  q.hid = !!k?.hidden && frame - k.frame <= QN && at.distanceTo(k.pos) < .15 && (k.inside || k.quat.angleTo(cam.quaternion) < 1e-5 && p[0] === k.p0 && p[5] === k.p5) && !nearSolid(at);
  if (q.pending.length < QN) { const query = gl.createQuery(); let inside = true;
    for (const [u, v, d] of BOX) { _v.copy(_p.copy(e.p).addScaledVector(e.r, u * e.w).addScaledVector(Y, v * e.h).addScaledVector(e.n, -d * D)).applyMatrix4(cam.matrixWorldInverse);
      if (_v.z > -cam.near) { inside = false; break; } _v.applyMatrix4(cam.projectionMatrix); if (Math.abs(_v.x / _v.w) > 1 || Math.abs(_v.y / _v.w) > 1) { inside = false; break; } }
    U.uMode.value = 0; gl.beginQuery(gl.ANY_SAMPLES_PASSED_CONSERVATIVE, query); drawPocket(e, probe, cam, level); gl.endQuery(gl.ANY_SAMPLES_PASSED_CONSERVATIVE);
    q.pending.push({ query, frame, pos: at.clone(), quat: cam.quaternion.clone(), p0: p[0], p5: p[5], inside }); activeQueries.add(q); }
  return q.hid;
}

export { stats, LIM, DIM, rectOf };
