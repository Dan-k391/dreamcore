// The pools' water.
import * as THREE from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { Refractor } from 'three/addons/objects/Refractor.js';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { renderer, scene, camera, uTime, V, quadVS, WY, zones, inR } from './core.js';
import { causticsGLSL, uFixK } from './mat.js';
import { colliders, nearSolid, flats, pools, floorH, seeThrough } from './build.js';
import { sky } from './sky.js';
import { changing } from './taa.js';

import './level.js';
// ---------- water ----------
// Each pool is a wave-equation simulation on the GPU (the player's legs and landings disturb it) feeding a ray-traced surface.
// Every frame the main view draws a pool, two extra pictures are made from a camera OVER times wider than the screen
// (bent rays near the screen's edges land outside it): the room mirrored in the surface, and everything below the surface
// with its depth. The shader reflects and refracts the view ray at the simulated normal. The refracted ray is bent by Snell's
// law and marched through the pool's height map: the level's own floor heights and wall boxes sampled every 5cm, so
// steps, columns and piers are all in it and the result does not depend on where the camera is. That matters: seen from
// far back, the line of sight skims over a staircase, and the camera's underwater picture holds no pixel of it. Tracing
// against that picture's depth instead (tried twice) smears streaks along pool edges. The colour of the point the ray
// reaches comes from the live underwater picture when the camera can see that point, then from the deep picture (below), and otherwise from the pool's plan,
// a top-down picture of its floor made once. The height map is coarse and knows only floors and colliders (a column's collider
// is 10% wider than its stone; rails and rungs are not in it), so along the ray the first point that lies just behind the live
// picture's surface wins over it: where the picture holds that surface, the ray stops on the real stone, and the plan, which
// shows columns and steps only from above, is not used for them.
// Where the water is thin against a step or wall it fades out, so the shoreline is soft instead of a hard cut.
const OVER = 1.45;
const MIRROR_REACH = 9, MIRROR_MIN_Y = .03;
// All pools are on WY. With every pool hidden, their wide mirror/lens cameras see the same pictures.
// Reuse a capture only within this scene render; a second render at the same time may have moved the
// camera, changed the lights, or changed the scene (dev.waterCheck does all three). reuse false (every pool
// captures again) stays for diagnostic A/B pictures and timings.
const waterViews = { reuse: true, cull: true, depth: true, mask: true, cutCull: true }; // cull false (?dev): pictures every frame, unscissored, for the no-pop A/B (tools/pool-skip.js); depth false: no lens pre-pass; mask false: the deep picture shaded whole
let captured = false, frameNo = 0, epoch = 0, farTaken = false, madeAt = -Infinity;
// An eye the pools make their pictures for: the main camera, and the eye taken through a doorway (js/portals.js), whose far picture is drawn
// with the same projection, so a pool seen through an opening is the pool seen after stepping through. Its pictures are cut to the opening's
// screen rectangle (c.userData.rect) and made again for each far picture that holds a pool, after the main view's water is drawn.
const eyeOf = c => c === camera || !!c.userData.portal;
const gl = renderer.getContext();
let anyLightDirty = false, isLightDraw = false;
function flushLights() {
  if (!anyLightDirty) return;
  anyLightDirty = false;
  for (let i = 0; i < sheets.length; i++) { const S = sheets[i]; if (S.lightDirty) { S.lightDirty = false; light(S); } }
}
{ // flush deferred light(S) updates before any non-wave-sim render (multi-substep frames trace once; water-optics reads immediately)
  const baseRender = renderer.render;
  renderer.render = function (s, c, ...rest) {
    if (anyLightDirty && !isLightDraw && s !== simQuad._mesh) flushLights();
    return baseRender.call(this, s, c, ...rest);
  };
}
const drainQueries = (dropAll = false) => {
  for (let i = 0; i < ponds.length; i++) for (const q of [ponds[i].q, ...ponds[i].qs.values()]) {
    const pending = q.pending;
    if (!pending.length) continue;
    if (dropAll) { for (let j = 0; j < pending.length; j++) gl.deleteQuery(pending[j].query); pending.length = 0; q.last = null; continue; }
    while (pending.length && gl.getQueryParameter(pending[0].query, gl.QUERY_RESULT_AVAILABLE)) {
      const e = pending.shift();
      e.hidden = !gl.getQueryParameter(e.query, gl.QUERY_RESULT);
      gl.deleteQuery(e.query);
      if (e.epoch === epoch) q.last = e;
    }
    while (pending.length && (pending[0].epoch !== epoch || frameNo - pending[0].frame > 16)) {
      gl.deleteQuery(pending.shift().query);
    }
  }
};
const beforeScene = scene.onBeforeRender;
scene.onBeforeRender = function (r, s, c, ...args) {
  if (c === camera && !s.overrideMaterial) { captured = false; frameNo++; drainQueries(); fit(performance.now() - madeAt < 60000); } // no pool picture made for a minute: its targets freed (at 2160 lines about 480 MB; after 1 s, every pool coming back into view made them again: 17-56 ms)
  else if (c.userData.portal && !s.overrideMaterial) captured = false; // a far picture: its own captures
  beforeScene.call(this, r, s, c, ...args);
};
// One mirror/lens pair for every pool: they share a plane, so a capture made for one is right for all (below the plane each pool
// captures into it again just before it draws). Only the part the water on screen can sample is drawn (scissors: clipped to the eye and the picture, and for
// the two under-water pictures to where a refracted ray from the water on screen can go, reach), and the deep picture only where the lens cannot answer.
// Both pictures span OVER times the screen each way, so both are OVER times the drawing buffer's size (fit): a texel a screen pixel, and what still
// water mirrors or shows under it is as sharp as it is in air at any screen size. The mirror was a 1280 square, 4x multisampled: across a 16:9
// screen .69 of the needed texels at 720p, .46 at 1080p (dev.mirrorCheck sharp: its edges .68-.72 of the direct render's in the arcade, gallery
// and pool hall); its four taps, then .0007 of the width apart (about a texel), are now half a texel (a 2 x 2 box: no blur of its own).
const size = { textureWidth: 1, textureHeight: 1, multisample: 0 };
const mirror = new Reflector(new THREE.PlaneGeometry(), size), lens = new Refractor(new THREE.PlaneGeometry(), size), under = lens.getRenderTarget(), mirrorRT = mirror.getRenderTarget();
under.setSize(1, 1); under.depthTexture = new THREE.DepthTexture(1, 1, THREE.FloatType); // kept, so rays can be traced through what is under the water
mirrorRT.depthTexture = new THREE.DepthTexture(mirrorRT.width, mirrorRT.height, THREE.FloatType);
const uMirrorW = { value: new THREE.Vector4() };
// Neither multisampled: 4x would clean up fine geometry (a drain's 6 mm bars) for .3 ms at 1440p, but at OVER squared the screen's area its sample buffers take 370 MB there
mirror.matrixAutoUpdate = lens.matrixAutoUpdate = false;
// The deep picture: the same eye, the same lighting, but the world under the surface squashed toward it (depth x SQUASH), in the projection only, so
// shading still sees the real geometry. A refracted ray goes down steeper than the line of sight, so just past a step's nosing it reaches a strip of the
// lower tread the eye's picture cannot see. Squashed, that strip comes into view: a straight line from the eye then falls more steeply into the water than
// any refracted ray whose line of sight is more than 6.5 degrees below the horizon (SQUASH = tan(sight) / tan(refracted) there), so every point such a ray
// reaches first is in it, with the tread's own texture, light and shadow, at the screen's resolution. Below 6.5 degrees the plan still answers.
const SQUASH = .12, deep = new THREE.WebGLRenderTarget(1, 1, { type: under.texture.type }), deepCam = new THREE.PerspectiveCamera();
deep.depthTexture = new THREE.DepthTexture(1, 1, THREE.FloatType); deepCam.matrixAutoUpdate = false;
const uDeep = { value: new THREE.Matrix4() }, uDeepW = { value: new THREE.Vector4() }, SQ = new THREE.Matrix4().makeTranslation(0, WY, 0).multiply(new THREE.Matrix4().makeScale(1, SQUASH, 1)).multiply(new THREE.Matrix4().makeTranslation(0, -WY, 0));
// Most of the deep picture shows what the eye's picture already holds (the treads it can see, squashed): there it is not shaded. A depth-only pass draws the deep
// picture's depth (deepZ); a full-screen pass copies it into the deep picture's own depth, a hair nearer wherever the eye's picture sees the same point
// (the same eye and light, so the same colour), and the shading pass that follows fails the depth test there and leaves those pixels clear (alpha 0).
// The water takes the eye's picture's colour for whatever share of a deep lookup is clear. Only the strips the eye cannot see are shaded twice.
function depthOnlyTarget(width, height) { // depth-only D32F framebuffer: no colour attachment allocated
  const depth = new THREE.DepthTexture(width, height, THREE.FloatType);
  const target = new THREE.WebGLRenderTarget(width, height, { depthTexture: depth });
  const canvas = renderer.domElement;
  let framebuffer;
  function allocate() {
    const read = gl.getParameter(gl.READ_FRAMEBUFFER_BINDING), draw = gl.getParameter(gl.DRAW_FRAMEBUFFER_BINDING);
    try {
      depth.needsUpdate = true;
      renderer.initTexture(depth);
      framebuffer = gl.createFramebuffer();
      if (!framebuffer) throw new Error('Could not allocate a depth framebuffer');
      gl.bindFramebuffer(gl.FRAMEBUFFER, framebuffer);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, renderer.properties.get(depth).__webglTexture, 0);
      gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE);
      if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) throw new Error('Incomplete depth-only framebuffer');
      renderer.setRenderTargetFramebuffer(target, framebuffer);
    } catch (error) {
      if (framebuffer) gl.deleteFramebuffer(framebuffer);
      framebuffer = null;
      depth.dispose();
      renderer.properties.remove(target);
      throw error;
    } finally {
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, read); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, draw);
    }
  }
  function lost() { depth.dispose(); framebuffer = null; }
  function restore() { allocate(); }
  target.addEventListener('dispose', () => {
    canvas.removeEventListener('webglcontextlost', lost);
    canvas.removeEventListener('webglcontextrestored', restore);
    if (framebuffer) gl.deleteFramebuffer(framebuffer);
    framebuffer = null;
    depth.dispose();
    renderer.properties.remove(target);
  });
  allocate();
  canvas.addEventListener('webglcontextlost', lost);
  canvas.addEventListener('webglcontextrestored', restore);
  return target;
}
let deepZ = depthOnlyTarget(1, 1);
const uLensCut = { value: new THREE.Vector4(0, 0, 1, 1) }, uMaskCut = { value: new THREE.Vector4(0, 0, 1, 1) }, seenGLSL = `float seen(vec2 u) { // distance to the nearest underwater surface at that place. The underwater picture's projection is skewed so its near
      float d = texture2D(tUnderZ, u).x; vec2 q = u * 2. - 1.; // plane lies on the water (that is how it clips), so depth is undone with that matrix's own third row
      return d > .999999 || any(lessThan(u, uLensCut.xy)) || any(greaterThan(u, uLensCut.zw)) ? 1e4 : -uLens[3][2] / (uLens[0][2] * q.x / uLens[0][0] + uLens[1][2] * q.y / uLens[1][1] - uLens[2][2] - (d * 2. - 1.)); }`; // outside the cut: not drawn this frame
const maskMat = new THREE.ShaderMaterial({ uniforms: { tDeepZ: { value: deepZ.depthTexture }, tUnderZ: { value: under.depthTexture }, uLens: { value: lens.camera.projectionMatrix }, uLensCut: uMaskCut, uDeepInv: { value: new THREE.Matrix4() }, uView: { value: new THREE.Matrix4() } },
  vertexShader: quadVS, colorWrite: false, depthFunc: THREE.AlwaysDepth, fragmentShader: `uniform sampler2D tDeepZ, tUnderZ; uniform mat4 uLens, uDeepInv, uView; uniform vec4 uLensCut; varying vec2 vUv;
    ${seenGLSL}
    void main() { float d = texture2D(tDeepZ, vUv).x; gl_FragDepth = d; if (d > .999999) return;
      vec4 p = uDeepInv * vec4(vUv * 2. - 1., d * 2. - 1., 1.), c = uLens * uView * vec4(p.xyz / p.w, 1.); vec2 u = c.xy / c.w * .5 + .5; // the real point, in the eye's picture
      vec2 h = .5 / vec2(textureSize(tUnderZ, 0)); float e = .01 + .003 * c.w; // all four texels a lookup there blends: so no edge of the eye's picture runs through it
      if (abs(seen(u + h) - c.w) < e && abs(seen(u - h) - c.w) < e && abs(seen(u + vec2(h.x, -h.y)) - c.w) < e && abs(seen(u - vec2(h.x, -h.y)) - c.w) < e) gl_FragDepth = d - 4e-7; }` }), maskQuad = new FullScreenQuad(maskMat); // seen there: nudged nearer, so not shaded
{ const t = renderer.getRenderTarget(); renderer.setRenderTarget(deep); const warm = (async () => renderer.compileAsync?.(maskQuad._mesh, camera))(); renderer.setRenderTarget(t); // compiled at load, not on the first pool seen
  try { await warm; } catch (e) { console.warn('compiling ahead failed, compiling as drawn instead', e); } }
const depthOnlyMat = new THREE.MeshBasicMaterial({ colorWrite: false, fog: false });
const MAX_GUARD_EDGES = 16; // a rectangle clipped against one half-plane has at most three triangles
const guardCam = new THREE.Camera(), guardMaterial = new THREE.ShaderMaterial({
  vertexShader: 'void main() { gl_Position = vec4(position.xy, -1., 1.); }',
  fragmentShader: 'void main() { gl_FragColor = vec4(0.); }',
  colorWrite: false, depthFunc: THREE.AlwaysDepth,
});
function depthGuard() {
  const position = new THREE.BufferAttribute(new Float32Array(MAX_GUARD_EDGES * 9 * 3), 3).setUsage(THREE.DynamicDrawUsage);
  position.array.set([-1, -1, 0, 3, -1, 0, -1, 3, 0]);
  const geometry = new THREE.BufferGeometry().setAttribute('position', position);
  geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 4); // sorting still uses the bounds; the warm-up triangle reaches past the viewport
  geometry.setDrawRange(0, 3);
  const mesh = new THREE.Mesh(geometry, guardMaterial); mesh.frustumCulled = false;
  return { mesh, position, corners: [], error: 0 };
}
const mirrorGuard = depthGuard(), deepGuard = depthGuard();
const resetGuard = guard => { guard.mesh.geometry.setDrawRange(0, 0); guard.corners.length = 0; guard.error = 0; };
// Filter the renderer's already-visible items. No edits to shared materials,
// and nothing to traverse or restore in the rooms outside this capture.
depthOnlyMat.overrideFilter = m => !m.transparent && m.depthWrite && !m.isShaderMaterial;
const depthOnly = draw => {
  const prev = scene.overrideMaterial; scene.overrideMaterial = depthOnlyMat;
  try { draw(); } finally { scene.overrideMaterial = prev; }
};
const CROP = new THREE.Matrix4(), cut = new THREE.Frustum();
const captureUnder = capture => { // the three pictures drawn with what lies wholly outside the target's cut (scissors) left out, and the lens and mirror after a depth pre-pass
  const draw = renderer.render; // (fewer shaded pixels where things overlap)
  renderer.render = function (world, view) {
    if (world !== scene || (world.overrideMaterial && world.overrideMaterial !== depthOnlyMat) || (view !== lens.camera && view !== mirror.camera && view !== deepCam)) return draw.call(this, world, view);
    const t = this.getRenderTarget(), sc = t.scissor, x0 = sc.x / t.width * 2 - 1, x1 = (sc.x + sc.z) / t.width * 2 - 1, y0 = sc.y / t.height * 2 - 1, y1 = (sc.y + sc.w) / t.height * 2 - 1;
    if (waterViews.cutCull && t.scissorTest && x1 > x0 && y1 > y0) { // the cut as a frustum: the picture's projection stretched so the cut fills it
      CROP.set(2 / (x1 - x0), 0, 0, -(x1 + x0) / (x1 - x0), 0, 2 / (y1 - y0), 0, -(y1 + y0) / (y1 - y0), 0, 0, 1, 0, 0, 0, 0, 1);
      cut.setFromProjectionMatrix(CROP.multiply(view.projectionMatrix).multiply(view.matrixWorldInverse));
      view.cullFrustum = cut;
    }
    try {
      if ((view !== lens.camera && view !== mirror.camera) || !waterViews.depth || world.overrideMaterial) return draw.call(this, world, view); // the mirror too: at the screen's sharpness its overdraw costs
      depthOnly(() => draw.call(this, world, view));
      const autoClear = this.autoClear; this.autoClear = false;
      const crop = view === lens.camera && narrowLens;
      if (crop) this.state.scissor(lensColor);
      try {
        if (view === mirror.camera && mirrorGuard.mesh.geometry.drawRange.count) draw.call(this, mirrorGuard.mesh, guardCam);
        return draw.call(this, world, view);
      } finally {
        if (crop) this.state.scissor(sc);
        this.autoClear = autoClear;
      }
    } finally { view.cullFrustum = null; }
  };
  // The containing draw already updated the world, or is itself a portal draw reusing it.
  const updateWorld = scene.matrixWorldAutoUpdate;
  scene.matrixWorldAutoUpdate = false;
  try { capture(); } finally { scene.matrixWorldAutoUpdate = updateWorld; renderer.render = draw; }
};
const row = (m, r, v) => v.set(m.elements[r], m.elements[4 + r], m.elements[8 + r], m.elements[12 + r]), C = new THREE.Vector4(), Cc = new THREE.Vector4(), Q = new THREE.Vector4(), R4 = new THREE.Vector4(), INV = new THREE.Matrix4(), INVT = new THREE.Matrix4(), CLEAR = new THREE.Color();
const drawDeep = c => { // c: the wide camera. Its projection times the squash (in view space), with the near plane on the water (Lengyel's oblique frustum, general form)
  const Pm = deepCam.projectionMatrix.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse).multiply(SQ).multiply(c.matrixWorld), e = Pm.elements;
  C.set(0, -1, 0, WY).applyMatrix4(INVT.copy(c.matrixWorld).transpose()); // the water's plane in view space, positive below
  INV.copy(Pm).invert(); Cc.copy(C).applyMatrix4(INVT.copy(INV).transpose()); Q.set(Math.sign(Cc.x), Math.sign(Cc.y), 1, 1).applyMatrix4(INV);
  row(Pm, 3, R4); const a = 2 * R4.dot(Q) / C.dot(Q); e[2] = a * C.x - R4.x; e[6] = a * C.y - R4.y; e[10] = a * C.z - R4.z; e[14] = a * C.w - R4.w;
  deepCam.projectionMatrixInverse.copy(Pm).invert(); row(deepCam.projectionMatrixInverse, 3, uDeepW.value); // 1 / its dot with (ndc, 1) is the squashed point's view depth
  deepCam.matrixWorld.copy(c.matrixWorld); deepCam.matrixWorldInverse.copy(c.matrixWorldInverse); uDeep.value.multiplyMatrices(Pm, c.matrixWorldInverse);
  const t = renderer.getRenderTarget(), au = renderer.shadowMap.autoUpdate, ac = renderer.autoClear, al = renderer.getClearAlpha(); renderer.getClearColor(CLEAR); renderer.shadowMap.autoUpdate = false;
  try {
    if (!waterViews.mask) { renderer.setRenderTarget(deep); renderer.clear(); renderer.render(scene, deepCam); return; } // plain: every pixel shaded (diagnostic A/B)
    deepZ.scissor.copy(deep.scissor); deepZ.scissorTest = deep.scissorTest; renderer.autoClear = false;
    renderer.setRenderTarget(deepZ); renderer.clearDepth(); depthOnly(() => renderer.render(scene, deepCam));
    maskMat.uniforms.uDeepInv.value.copy(uDeep.value).invert(); maskMat.uniforms.uView.value.copy(c.matrixWorldInverse);
    renderer.setRenderTarget(deep); renderer.setClearColor(0, 0); renderer.clear(); maskQuad.render(renderer);
    if (deepGuard.mesh.geometry.drawRange.count) renderer.render(deepGuard.mesh, guardCam);
    renderer.render(scene, deepCam);
  } finally { renderer.setClearColor(CLEAR, al); renderer.autoClear = ac; renderer.setRenderTarget(t); renderer.shadowMap.autoUpdate = au; }
};
let deepRows = 1;
const BUF = new THREE.Vector2(), fit = (on = true) => { // follow the drawing buffer (resize, pixel ratio, render scale): three resizes the depth texture with the target; off: 1 x 1
  renderer.getDrawingBufferSize(BUF);
  const mw = on ? Math.max(1, Math.ceil(BUF.x * OVER)) : 1, mh = on ? Math.max(1, Math.ceil(BUF.y * OVER)) : 1;
  if (mirrorRT.width !== mw || mirrorRT.height !== mh) mirrorRT.setSize(mw, mh);
  // At small output sizes the steps and submerged rails need every texel. Above 720p, keep at least
  // 720 visible lines of refraction and at least three quarters of the output density; the wide mirror stays native.
  const density = on ? Math.min(1, Math.max(.75, 720 / Math.max(1, BUF.y))) : 1;
  // The deep picture's rows: with the eye low over the water (swimming), most of what lies under it is past the edge of the eye's own picture and read
  // from the deep one, and the squash leaves each of its rows about six lines of screen there: a shadow's edge across it showed as teeth. Three times
  // the rows while the eye is that low (1.2 ms for .5 at 1440p, so not when standing); held between .6 and .8 m, the change being a reallocation.
  const low = camera.position.y - WY; if (low > 0 && low < .6) deepRows = 3; else if (low > .8) deepRows = 1;
  const w = Math.ceil(mw * density), h = Math.ceil(mh * density), dh = on ? h * deepRows : 1;
  if (under.width !== w || under.height !== h || deep.height !== dh) {
    under.setSize(w, h); deep.setSize(w, dh);
    deepZ.dispose(); deepZ = depthOnlyTarget(w, dh); maskMat.uniforms.tDeepZ.value = deepZ.depthTexture;
    renderer.initRenderTarget(deep); const t = renderer.getRenderTarget(); renderer.initRenderTarget(under); renderer.setRenderTarget(t); // init leaves no framebuffer bound, and this runs inside the frame's render
  }
};
const wideCam = new THREE.PerspectiveCamera(), P = new THREE.Vector3(), M4 = new THREE.Matrix4(), frustum = new THREE.Frustum(), LO = new THREE.Vector3(), HI = new THREE.Vector3();
// Is this pool certainly hidden? Each frame its proxy, the water widened 1.5 m and raised 3 m, is drawn invisibly after everything opaque
// inside an occlusion query. A result arrives a frame or more late, so it is trusted only while fresh (8 frames, no dev.reset since; at 2160 lines the GPU runs 5 or more behind) and
// while the eye has moved under 15 cm since (a run at 60 fps: 10 cm a frame). The proxy is that large because an edge near the eye (a lintel mid-jump) sweeps a wide band of
// a far room for a few cm of movement: with 1 m it reported hidden while the far end of the pool hall showed under a lintel. Nothing is
// trusted while the eye is within 40 cm of a solid (the body is 30 cm round): jumping into a door head opens metres of a far room per cm. A result
// covers only what was on screen: unless the whole proxy was, the view must not have turned, zoomed or changed shape since (even narrower: an edge sliver under a pixel moves with the projection). Anything else is
// unknown, which counts as seen. Rendered in one task (dev.step(n), tools/shots.mjs) no result is ever ready, so nothing is skipped.
// A far picture's eye (js/portals.js) has a record of its own, by the far end it looks out of (qs): its proxy is drawn inside the picture, under the
// opening's stencil, so the query counts only what shows through the opening (the sky lido's pool, seen past the loggia through the hallway door, made
// its three pictures every frame with none of it in sight: half a millisecond). Its eye stands behind the far end, so the solid nearby is tested at the
// real eye, and never as whole on screen (a turn shows another part of the opening).
const hidden = (w, c) => {
  const far = c !== camera, e = (far ? w.qs.get(c.userData.end) : w.q)?.last; // after a far picture's captures the shared pictures hold that eye's view: nothing is skipped in the main view until it makes them again
  if ((far ? !c.userData.end : farTaken) || !waterViews.cull || !e?.hidden || e.epoch !== epoch || frameNo - e.frame > 8 || P.setFromMatrixPosition(c.matrixWorld).distanceTo(e.pos) > .15) return false;
  const p = c.projectionMatrix.elements; if (far) P.setFromMatrixPosition(camera.matrixWorld);
  return ((e.inside && !far) || (e.quat.angleTo(c.quaternion) < 1e-5 && p[0] === e.p0 && p[5] === e.p5)) && !nearSolid(P.x, P.y, P.z);
};
const FACES = [[0, 1, 3, 2], [4, 5, 7, 6], [0, 1, 5, 4], [2, 3, 7, 6], [0, 2, 6, 4], [1, 3, 7, 5]], CV = Array.from({ length: 8 }, () => new THREE.Vector4()), EYE = new THREE.Vector3();
const NEAR = [[0, 0, 1, -.01]], WIDE = [...NEAR, [-1, 0, OVER, 0], [1, 0, OVER, 0], [0, -1, OVER, 0], [0, 1, OVER, 0]], SCREEN = [...NEAR, [-1, 0, 1, 0], [1, 0, 1, 0], [0, -1, 1, 0], [0, 1, 1, 0]];
const screenOf = (c, dx = 0, dy = 0) => { const r = c.userData.rect; return r ? [...NEAR, [1, 0, dx - r[0], 0], [-1, 0, dx + r[2], 0], [0, 1, dy - r[1], 0], [0, -1, dy + r[3], 0]] : SCREEN; }; // a far picture's screen: its opening's rectangle (NDC) // (x, y, w, 1) in clip space: in front of the eye, inside the wide pictures, on the screen
const _clipA = new Float64Array(16 * 5), _clipB = new Float64Array(16 * 5); // flat scratch buffers for 5-float clipped vertices [x, y, w, X, Z]
const clipFlat = (n, planes) => {
  let src = _clipA, dst = _clipB;
  for (let pi = 0; pi < planes.length && n > 0; pi++) {
    const pl = planes[pi], a = pl[0], b = pl[1], k = pl[2], d = pl[3];
    let out = 0;
    for (let i = 0; i < n; i++) {
      const i0 = i * 5, i1 = ((i + 1) % n) * 5;
      const p0 = src[i0], p1 = src[i0 + 1], p2 = src[i0 + 2], p3 = src[i0 + 3], p4 = src[i0 + 4];
      const q0 = src[i1], q1 = src[i1 + 1], q2 = src[i1 + 2], q3 = src[i1 + 3], q4 = src[i1 + 4];
      const sp = a * p0 + b * p1 + k * p2 + d, sq = a * q0 + b * q1 + k * q2 + d;
      if (sp >= 0) { const o = out++ * 5; dst[o] = p0; dst[o + 1] = p1; dst[o + 2] = p2; dst[o + 3] = p3; dst[o + 4] = p4; }
      if ((sp >= 0) !== (sq >= 0)) {
        const t = sp / (sp - sq), o = out++ * 5;
        dst[o] = p0 + (q0 - p0) * t; dst[o + 1] = p1 + (q1 - p1) * t; dst[o + 2] = p2 + (q2 - p2) * t; dst[o + 3] = p3 + (q3 - p3) * t; dst[o + 4] = p4 + (q4 - p4) * t;
      }
    }
    const tmp = src; src = dst; dst = tmp; n = out;
  }
  return [src, n];
};
const HALF_OVER = .5 / OVER;
const project = (lo, hi, c, r, cut = 0, xz) => { // widen r (u0, v0, u1, v1 in the wide pictures), and xz (x0, z0, x1, z1 in the world) if given, by the box lo..hi seen from c.
  const m = M4.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse); // cut 0: false if any of it lies behind the eye; else by its part in front of the eye (NEAR), in the wide pictures (WIDE) or on the screen (SCREEN)
  for (let i = 0; i < 8; i++) if (CV[i].set(i & 1 ? hi.x : lo.x, i & 2 ? hi.y : lo.y, i & 4 ? hi.z : lo.z, 1).applyMatrix4(m).w < .01 && !cut) return false;
  EYE.setFromMatrixPosition(c.matrixWorld); // within 5 cm of the box the near plane's own cut through it could be missed below: take all
  if (cut && EYE.x > lo.x - .05 && EYE.x < hi.x + .05 && EYE.y > lo.y - .05 && EYE.y < hi.y + .05 && EYE.z > lo.z - .05 && EYE.z < hi.z + .05) { r[0] = r[1] = 0; r[2] = r[3] = 1; if (xz) { xz[0] = Math.min(xz[0], lo.x); xz[1] = Math.min(xz[1], lo.z); xz[2] = Math.max(xz[2], hi.x); xz[3] = Math.max(xz[3], hi.z); } return true; }
  for (let fi = 0; fi < 6; fi++) { // each face clipped (Sutherland-Hodgman) to the kept side of every plane: the bound of what is left is the bound of the box's kept part
    const f = FACES[fi];
    for (let j = 0; j < 4; j++) { const idx = f[j], o = j * 5, cv = CV[idx]; _clipA[o] = cv.x; _clipA[o + 1] = cv.y; _clipA[o + 2] = cv.w; _clipA[o + 3] = idx & 1 ? hi.x : lo.x; _clipA[o + 4] = idx & 4 ? hi.z : lo.z; }
    const [buf, n] = cut ? clipFlat(4, cut) : [_clipA, 4];
    for (let j = 0; j < n; j++) {
      const o = j * 5, w = buf[o + 2], u = buf[o] / w * HALF_OVER + .5, v = buf[o + 1] / w * HALF_OVER + .5;
      if (u < r[0]) r[0] = u; if (v < r[1]) r[1] = v; if (u > r[2]) r[2] = u; if (v > r[3]) r[3] = v;
      if (xz) { const X = buf[o + 3], Z = buf[o + 4]; if (X < xz[0]) xz[0] = X; if (Z < xz[1]) xz[1] = Z; if (X > xz[2]) xz[2] = X; if (Z > xz[3]) xz[3] = Z; }
    }
  }
  return true;
};
const scissor = (rt, r, flip) => { // past the bound by the mirror's four taps (half a texel) and bilinear filtering, plus one
  const W = rt.width, H = rt.height, m = 2, c = v => Math.min(1, Math.max(0, v)), x0 = Math.max(0, Math.floor(c(flip ? 1 - r[2] : r[0]) * W) - m), x1 = Math.min(W, Math.ceil(c(flip ? 1 - r[0] : r[2]) * W) + m);
  const padY = flip ? Math.ceil(.5 * H / W + .5) + 1 : m; // the mirror's vertical tap is also half a texel of its width in UV
  const y0 = Math.max(0, Math.floor(c(r[1]) * H) - padY), y1 = Math.min(H, Math.ceil(c(r[3]) * H) + padY);
  rt.scissor.set(x0, y0, Math.max(0, x1 - x0), Math.max(0, y1 - y0)); rt.scissorTest = true;
};
// Where a refracted ray can go (waterFS holds it there): seen from above, flat water bends it away from the eye's foot by A0 metres per metre down (tan of the
// refracted angle, up to 1.13 at a grazing view) and no way sideways. Ripples turn it by at most SLACK[0] outward or inward and SLACK[1] sideways per metre down
// (measured: a run and a jump into the pool hall's water reach .27 and .15); only steeper splashes are held to that.
const SLACK = [.4, .3], A0 = (l, h) => { const s = .75 * l / Math.hypot(l, h); return s / Math.sqrt(1 - s * s); }; // l: from the eye's foot, h: the eye over the surface
const _scM = [1, 1, 0, 0], _scL = [1, 1, 0, 0], _scD = [1, 1, 0, 0];
let guardOK = false;
const guardRoundoff = (m, o) => 1e-5 * Math.max(1, Math.abs(m[12]), Math.abs(m[13]), Math.abs(m[14]), Math.abs(o.x), Math.abs(o.y), Math.abs(o.z), Math.abs(o.w));
function guardPoint(guard, rt, u, v, w, roundoff) {
  if (w <= 2 * roundoff) { guard.error = Infinity; return; }
  guard.error = Math.max(guard.error, roundoff / (w - roundoff));
  guard.corners.push([u * rt.width, v * rt.height]);
}
const surfaceOnScreen = (o, e, planes) => {
  const xW = e[4] * WY + e[12], yW = e[5] * WY + e[13], wW = e[7] * WY + e[15];
  for (let i = 0; i < 4; i++) {
    const x = i === 1 || i === 2 ? o.z : o.x, z = i >= 2 ? o.w : o.y, at = i * 5;
    _clipA[at] = e[0] * x + e[8] * z + xW;
    _clipA[at + 1] = e[1] * x + e[9] * z + yW;
    _clipA[at + 2] = e[3] * x + e[11] * z + wW;
    _clipA[at + 3] = x; _clipA[at + 4] = z;
  }
  return clipFlat(4, planes);
};
const mirrorBounds = (o, c, waves) => {
  const e = M4.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse).elements;
  // A portal rounds its scissor outwards by up to two pixels. Include those origins before bounding the rays they cast.
  const rt = renderer.getRenderTarget(), dx = 4 / (rt?.width ?? BUF.x), dy = 4 / (rt?.height ?? BUF.y);
  const [poly, pn] = surfaceOnScreen(o, e, screenOf(c, dx, dy));
  const side = waves ? MIRROR_REACH : 0;
  let drop = MIRROR_REACH * (waves ? 1 : MIRROR_MIN_Y);
  if (!waves) {
    const m = c.matrixWorld.elements, h = m[13] - WY;
    let far2 = 0;
    for (let i = 0; i < pn; i++) {
      const x = poly[i * 5 + 3] - m[12], z = poly[i * 5 + 4] - m[14];
      far2 = Math.max(far2, x * x + z * z);
    }
    // The flat ray from an origin at distance L keeps its projection unless the shader clamps its slope. At distance t its
    // extra drop, after dividing out the factor 1 + t/L along the sightline, grows with both t and L.
    const L = Math.sqrt(far2 + h * h);
    drop = MIRROR_REACH * Math.max(0, MIRROR_MIN_Y * L - h) / (L + MIRROR_REACH);
    if (guardOK && pn) {
      const roundoff = guardRoundoff(m, o);
      guardOK = h - MIRROR_MIN_Y * L > roundoff; // leave space for float32 scene positions near the slope clamp
      if (guardOK) for (let i = 0; i < pn; i++) {
        const at = i * 5, w = poly[at + 2];
        guardPoint(mirrorGuard, mirrorRT, .5 - wideUV * poly[at] / w, .5 + wideUV * poly[at + 1] / w, w, roundoff);
      }
    }
  }
  // Moving rays can reach the whole box of offsets around each origin.
  for (let j = 0; j < (waves ? 8 : drop > 0 ? 2 : 1); j++) {
    const x = j & 2 ? side : -side, y = j & 1 ? -drop : 0, z = j & 4 ? side : -side;
    const sx = e[0] * x + e[4] * y + e[8] * z, sy = e[1] * x + e[5] * y + e[9] * z, sw = e[3] * x + e[7] * y + e[11] * z;
    for (let i = 0; i < pn; i++) {
      const at = i * 5, w = poly[at + 2] + sw;
      if (w < .01) return false; // perspective can become unbounded near the eye: keep the wider box
      const u = (poly[at] + sx) / w * HALF_OVER + .5, v = (poly[at + 1] + sy) / w * HALF_OVER + .5;
      _scM[0] = Math.min(_scM[0], u); _scM[1] = Math.min(_scM[1], v); _scM[2] = Math.max(_scM[2], u); _scM[3] = Math.max(_scM[3], v);
    }
  }
  return true;
};
const orient = (a, b, p) => (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]);
function guardCut(c, rt, { mesh, position, corners, error }) {
  // The hull contains the origins of every read. Grow each edge by the support of the taps,
  // bilinear filtering and projected roundoff. Draw the outside of the expanded hull at the near plane.
  const hull = [], n = corners.length;
  if (n < 3 || error === Infinity) return;
  corners.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  for (const dir of [1, -1]) {
    const first = hull.length;
    for (let i = 0; i < n; i++) {
      const p = corners[dir > 0 ? i : n - 1 - i];
      while (hull.length >= first + 2 && orient(hull.at(-2), hull.at(-1), p) <= 0) hull.pop();
      hull.push(p);
    }
    hull.pop();
  }
  if (hull.length < 3 || hull.length > MAX_GUARD_EDGES) return;
  const { width, height, scissor: r } = rt;
  const area = hull.reduce((s, a, i) => { const b = hull[(i + 1) % hull.length]; return s + a[0] * b[1] - a[1] * b[0]; }, 0) * .5;
  if (area >= .85 * r.z * r.w) return; // small cuts cannot repay the added draw
  const p = c.projectionMatrix.elements, px = 2 + width * error * (Math.abs(p[0]) + 2);
  const py = (rt === mirrorRT ? 1.5 + .5 * height / width : 2) + height * error * (Math.abs(p[5]) + 2);
  let count = 0;
  for (let i = 0; i < hull.length; i++) {
    const a = hull[i], b = hull[(i + 1) % hull.length], x = b[1] - a[1], y = a[0] - b[0];
    for (let j = 0; j < 4; j++) {
      _clipA[j * 5] = r.x + (j === 1 || j === 2 ? r.z : 0);
      _clipA[j * 5 + 1] = r.y + (j >= 2 ? r.w : 0);
      _clipA[j * 5 + 2] = 1;
    }
    const [poly, pn] = clipFlat(4, [[x, y, 0, -x * a[0] - y * a[1] - Math.abs(x) * px - Math.abs(y) * py]]);
    for (let j = 1; j + 1 < pn; j++) for (const at of [0, j * 5, (j + 1) * 5]) {
      position.setXYZ(count++, 2 * poly[at] / width - 1, 2 * poly[at + 1] / height - 1, 0);
    }
  }
  position.needsUpdate = true;
  mesh.geometry.setDrawRange(0, count);
}
const reach = (o, c, floor, squash, r) => { // widen r by every point a ray from this pool's surface on screen can reach, to the sheet's deepest floor (and 10 cm past it, the
  // deep march's overshoot), squashed for the deep picture; false if that cannot be bounded so (some of it near or behind the eye)
  const e = M4.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse).elements, H = WY - floor + .1, ex = c.matrixWorld.elements[12], ez = c.matrixWorld.elements[14];
  const e0 = e[0], e1 = e[1], e3 = e[3], e4 = e[4], e5 = e[5], e7 = e[7], e8 = e[8], e9 = e[9], e11 = e[11], e12 = e[12], e13 = e[13], e15 = e[15];
  const put = (x, y, z) => {
    const ys = WY - (WY - y) * squash, w = e3 * x + e7 * ys + e11 * z + e15;
    if (w < .01) return false; // y squashed toward the surface
    const u = (e0 * x + e4 * ys + e8 * z + e12) / w * HALF_OVER + .5, v = (e1 * x + e5 * ys + e9 * z + e13) / w * HALF_OVER + .5;
    if (u < r[0]) r[0] = u; if (v < r[1]) r[1] = v; if (u > r[2]) r[2] = u; if (v > r[3]) r[3] = v;
    return true;
  };
  const [poly, pn] = surfaceOnScreen(o, e, screenOf(c));
  if (!pn) return true; // none of it on screen
  const hy = c.matrixWorld.elements[13] - WY, D = Math.hypot(A0(.3, hy) + SLACK[0], SLACK[1]) * H + .02; // right under the eye the outward direction is any: a square that holds every way
  let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
  for (let i = 0; i < pn; i++) { const px = poly[i * 5 + 3], pz = poly[i * 5 + 4]; if (px < minX) minX = px; if (px > maxX) maxX = px; if (pz < minZ) minZ = pz; if (pz > maxZ) maxZ = pz; }
  if (minX < ex + .3 && maxX > ex - .3 && minZ < ez + .3 && maxZ > ez - .3) {
    const yBot = WY - H;
    if (!put(ex - D, yBot, ez - D) || !put(ex + D, yBot, ez - D) || !put(ex - D, yBot, ez + D) || !put(ex + D, yBot, ez + D) || !put(ex, WY, ez)) return false;
    for (let i = 0; i < pn; i++) {
      const px = poly[i * 5 + 3], pz = poly[i * 5 + 4];
      if ((px - ex) * (px - ex) + (pz - ez) * (pz - ez) < .09) {
        if (!put(px - D, yBot, pz - D) || !put(px + D, yBot, pz - D) || !put(px - D, yBot, pz + D) || !put(px + D, yBot, pz + D) || !put(px, WY, pz)) return false;
      }
    }
  }
  const s0 = SLACK[0] + .02, s1 = SLACK[1] + .02, yBot = WY - H;
  for (let i = 0; i < pn; i++) { // along the surface's outline, finely enough that the outward direction turns under .03 rad a step, each point's
    const i0 = i * 5, i1 = ((i + 1) % pn) * 5, x0 = poly[i0 + 3], z0 = poly[i0 + 4], x1 = poly[i1 + 3], z1 = poly[i1 + 4]; // cone (a pyramid down to the floor): their hull holds every ray of the inside too
    const dx0 = x0 - ex, dz0 = z0 - ez, dx1 = x1 - ex, dz1 = z1 - ez;
    const n = Math.min(128, Math.ceil(Math.abs(Math.atan2(dx0 * dz1 - dz0 * dx1, dx0 * dx1 + dz0 * dz1)) / .03) + 1);
    const invN = 1 / n, exStep = (x1 - x0) * invN, ezStep = (z1 - z0) * invN;
    for (let j = 0; j < n; j++) {
      const x = x0 + exStep * j, z = z0 + ezStep * j, l = Math.hypot(x - ex, z - ez); if (!put(x, WY, z)) return false;
      if (l < .3) continue;
      const ax = (x - ex) / l, az = (z - ez) / l, a0 = A0(l, hy), aLo = (a0 - s0) * H, aHi = (a0 + s0) * H, bS = s1 * H;
      const bzx = bS * az, bzz = bS * ax;
      const xLo = x + aLo * ax, zLo = z + aLo * az, xHi = x + aHi * ax, zHi = z + aHi * az;
      if (!put(xLo + bzx, yBot, zLo - bzz) || !put(xLo - bzx, yBot, zLo + bzz) || !put(xHi + bzx, yBot, zHi - bzz) || !put(xHi - bzx, yBot, zHi + bzz)) return false;
    }
  }
  return true;
};
const lensColor = new THREE.Vector4();
let narrowLens = false;
const flatL = [1, 1, 0, 0], flatD = [1, 1, 0, 0];
const wideUV = Number(HALF_OVER.toFixed(5)); // the lens sampler's rounded shader constant
const flatReach = (o, c, floor, guard) => { // exact bounds on the heights of the refracted rays as seen by the eye
  const e = M4.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse).elements;
  const rt = renderer.getRenderTarget(), dx = 4 / (rt?.width ?? BUF.x), dy = 4 / (rt?.height ?? BUF.y);
  const [poly, n] = surfaceOnScreen(o, e, screenOf(c, dx, dy));
  if (!n) return true;
  const m = c.matrixWorld.elements, h = m[13] - WY, H = WY - floor + .1;
  let lx = Infinity, lz = Infinity, hx = -Infinity, hz = -Infinity, far2 = 0;
  for (let i = 0; i < n; i++) {
    const x = poly[i * 5 + 3] - m[12], z = poly[i * 5 + 4] - m[14];
    lx = Math.min(lx, x); lz = Math.min(lz, z); hx = Math.max(hx, x); hz = Math.max(hz, z);
    far2 = Math.max(far2, x * x + z * z);
  }
  const nx = Math.max(0, lx, -hx), nz = Math.max(0, lz, -hz);
  // At depth y, Snell's law scales the horizontal distance by 1 + y * k. Divide the eye-relative
  // point by that scale: same projection, original xz, effective drop (h + y * squash) / (1 + y * k).
  // The drop is monotone in y and k, so its extremes come from the surface and the closest/farthest ray at H.
  const nearScale = 1 + H * .75 / Math.sqrt(h * h + .4375 * (nx * nx + nz * nz));
  const farScale = 1 + H * .75 / Math.sqrt(h * h + .4375 * far2);
  const p = c.projectionMatrix.elements, jx = -.5 * (1 - 1 / OVER) * p[8], jy = -.5 * (1 - 1 / OVER) * p[9];
  const bound = (r, squash, uv, ox, oy, trim) => {
    const lo = Math.min(h, (h + H * squash) / nearScale) - h, hi = Math.max(h, (h + H * squash) / farScale) - h;
    const roundoff = trim && guardRoundoff(m, o);
    for (let i = 0; i < n; i++) for (const d of [lo, hi]) {
      const at = i * 5, w = poly[at + 2] - e[7] * d;
      if (w < .01) return false; // a corner at or behind the eye: use the ordinary wide cut
      const u = (poly[at] - e[4] * d) / w * uv + .5 + ox, v = (poly[at + 1] - e[5] * d) / w * uv + .5 + oy;
      r[0] = Math.min(r[0], u); r[1] = Math.min(r[1], v); r[2] = Math.max(r[2], u); r[3] = Math.max(r[3], v);
      if (trim) guardPoint(trim, deep, u, v, w, roundoff);
    }
    return true;
  };
  return bound(flatD, SQUASH, HALF_OVER, jx, jy, guard) && bound(flatL, 1, wideUV, 0, 0);
};
const scissors = (users, c) => { // the pictures cut to what these pools' pixels can sample (waterFS). The lens is read along the bent ray, from a bit of surface on
  // screen to its end (reach); the deep picture along the same ray squashed. Only from above: below the plane the pictures are whole. The mirror at a point
  // up to 9 m along the mirrored ray, eased toward the picture's edge one axis at a time, never past it.
  _scM[0] = _scM[1] = _scL[0] = _scL[1] = _scD[0] = _scD[1] = 1; _scM[2] = _scM[3] = _scL[2] = _scL[3] = _scD[2] = _scD[3] = 0;
  const above = c.matrixWorld.elements[13] > WY + .001;
  resetGuard(mirrorGuard); resetGuard(deepGuard);
  guardOK = above && waterViews.cull && waterViews.depth && users.every(q => !q.sheet.stir);
  flatL[0] = flatL[1] = flatD[0] = flatD[1] = 1; flatL[2] = flatL[3] = flatD[2] = flatD[3] = 0;
  const guard = waterViews.cull && waterViews.mask ? deepGuard : null;
  const flat = above && !uTest.value && users.every(q => !q.sheet.stir && flatReach(q.rect, c, q.sheet.floor, guard));
  for (let i = 0; i < users.length; i++) {
    const { rect: o, sheet: { rect, floor } } = users[i];
    if (above && !(reach(o, c, floor, 1, _scL) && (flat || reach(o, c, floor, SQUASH, _scD)))) { // near the eye: the sheet's box, cut to the wide picture
      project(LO.set(rect.x, floor - .1, rect.y), HI.set(rect.z, WY, rect.w), c, _scL, WIDE);
      project(LO.set(rect.x, WY - SQUASH * (WY - floor + .1), rect.y), HI.set(rect.z, WY, rect.w), c, _scD, WIDE);
    }
    const waves = !!users[i].sheet.stir;
    if (!above || !mirrorBounds(o, c, waves)) {
      guardOK = false;
      const m = waves ? MIRROR_REACH : 0;
      project(LO.set(o.x - m, WY - Math.max(m, .3), o.y - m), HI.set(o.z + m, WY, o.w + m), c, _scM, NEAR);
    }
  }
  if (!above) { _scL[0] = _scL[1] = _scD[0] = _scD[1] = 0; _scL[2] = _scL[3] = _scD[2] = _scD[3] = 1; }
  // The deep mask reprojects arbitrary geometry into the lens. Keep its full depth and cut,
  // restricting only the colour pass to what flat-water rays can read.
  narrowLens = flat && waterViews.cull && waterViews.depth;
  if (narrowLens) { scissor(under, flatL, false); lensColor.copy(under.scissor); }
  scissor(mirrorRT, _scM, true); scissor(under, _scL, false); scissor(deep, flat ? flatD : _scD, false);
  if (guardOK) guardCut(c, mirrorRT, mirrorGuard);
  if (flat && guard) guardCut(c, deep, guard);
  const u = under.scissor, W = under.width, H = under.height; uMaskCut.value.set(u.x / W, u.y / H, (u.x + u.z) / W, (u.y + u.w) / H); // the deep picture leans on the lens only inside its cut, cut or not (so cull off changes nothing)
  if (waterViews.cull) uLensCut.value.copy(uMaskCut.value); else { uLensCut.value.set(0, 0, 1, 1); mirrorRT.scissorTest = under.scissorTest = deep.scissorTest = false; }
};
const proxyMat = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, transparent: true, side: THREE.DoubleSide, forceSinglePass: true });
const uTest = { value: 0 }; // ?dev measurement (dev.waterCheck): 1 the lens picture alone, 2 the mirror alone, both with the surface flat; 3 a mask; 4 the reflected share alone (dev.mirrorCheck)
const DAMP = .995; // what a wave keeps of its speed each step (here and in the CPU's copy): a splash's ripples move for some 15 s
// Still water costs nothing: S.stir bounds how much the sheet still moves (the disturbances put in, dying away as its waves do). From 10 QUIET
// down to QUIET the traced light eases to flat (gained, the last faint ripples still focus), and there the waves are zeroed, the light traced
// once more (flat) and both left alone until the next disturbance: no pop either way.
// The gain on the light's slope (see lightMat): uGain.x (14) for faint ripples (a wade's, a ring's), easing to 1 as the sheet's largest
// disturbance, still dying away (S.amp), nears GAIN0: a fresh landing's ripples focus at this depth by themselves, and gained they would focus
// far above the floor and spread again into broad bands.
const GAIN0 = .1;
const QUIET = 2e-3, fade = S => { const f = Math.min(1, Math.max(0, (S.stir - QUIET) / (9 * QUIET))); return f * f * (3 - 2 * f); };
const DROPS = 8; // disturbances one step takes: the player's and the loose things'
const RECTS = 4; // pools one sheet of water may join (sheets below)
const simMat = new THREE.ShaderMaterial({ uniforms: { tSim: { value: null }, uPx: { value: null }, uDrop: { value: Array.from({ length: DROPS }, () => V(0, 0, 0)) }, uWet: { value: null } }, vertexShader: quadVS,
  fragmentShader: `uniform sampler2D tSim; uniform vec2 uPx; uniform vec3 uDrop[${DROPS}]; uniform vec4 uWet[${RECTS}]; varying vec2 vUv;
    bool wet(vec2 u) { for (int i = 0; i < ${RECTS}; i++) if (u.x > uWet[i].x && u.x < uWet[i].z && u.y > uWet[i].y && u.y < uWet[i].w) return true; return false; } // inside one of the sheet's pools
    float nb(vec2 u, float own) { return wet(u) ? texture2D(tSim, u).r : own; } // a side wall reflects: past it the water sees its own height
    void main() { vec4 s = texture2D(tSim, vUv); // r = height, g = velocity
      vec2 l = vUv - vec2(uPx.x, 0.), r = vUv + vec2(uPx.x, 0.), d = vUv - vec2(0., uPx.y), u = vUv + vec2(0., uPx.y);
      if (!wet(vUv)) { float n = 0., c = 0.; if (wet(l)) { n += texture2D(tSim, l).r; c++; } if (wet(r)) { n += texture2D(tSim, r).r; c++; } if (wet(d)) { n += texture2D(tSim, d).r; c++; } if (wet(u)) { n += texture2D(tSim, u).r; c++; }
        gl_FragColor = vec4(c > 0. ? n / c : 0., 0., 0., 1.); return; } // dry ground in the sheet's box holds the height of the water beside it, so slopes read at a wall are as at the box's own edge
      float avg = (nb(l, s.r) + nb(r, s.r) + nb(d, s.r) + nb(u, s.r)) * .25;
      s.g = (s.g + (avg - s.r) * 2.) * ${DAMP}; s.r += s.g;
      for (int i = 0; i < ${DROPS}; i++) { vec2 d = (vUv - uDrop[i].xy) / uPx; s.r += uDrop[i].z * exp(-dot(d, d) / 18.); }
      gl_FragColor = s; }` });
const simQuad = new FullScreenQuad(simMat);
// A sheet's light picture: the light the surface lets through to whatever lies under it, traced forward through the simulation's ripples
// (still water: not traced at all, the picture stays flat; see ripple). Each step a grid over the sheet's pools (S.lp a cell: 1.5 cm in the sun,
// 2 cm under lamps) is drawn into it: each vertex goes where its light ray lands after refracting at the surface's slope there (marched through
// the height map: the floor, a step's riser, a wall or a column), written at the surface point whose undisturbed ray reaches that landing
// point (causticPath, as the tiles look it up), so flat water draws every vertex in place. A fragment gets the grid cell's area before over
// after (flat water: exactly 1), added up where the light folds over itself; S.lp a texel, 4 samples, half-float red, mipmapped, cleared to none.
// The slope is the drawn one (a cubic B-spline over the 5 cm cells, so no facets) plus uLift - 1 (up to uGain.x - 1, see GAIN0) times that of the ripples longer than about 20 cm:
// at a metre of depth a wade's gentle ripples barely focus, and their light would fade seconds before the reflections stop moving.
const lightMat = new THREE.ShaderMaterial({ uniforms: { tSim: { value: null }, tGround: { value: null }, uGain: { value: new THREE.Vector2(14, .1) }, uLift: { value: 1 }, uFade: { value: 1 }, uPx: { value: null }, uPond: { value: null }, uCells: { value: new THREE.Vector2() }, uTexel: { value: 0 }, uCausDir: { value: new THREE.Vector3(0, 1, 0) }, uFloor: { value: 0 } },
  blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, depthTest: false, depthWrite: false, side: THREE.DoubleSide, // folds turn cells over
  vertexShader: `#define POOL_VERTEX
    attribute vec4 aTile; attribute vec2 aSpan;
    uniform sampler2D tSim, tGround; uniform vec2 uPx, uCells, uGain; uniform vec4 uPond; uniform float uCaus, uFloor, uFade, uLift; uniform vec3 uCausDir; varying vec2 vS;
    ${causticsGLSL}
    vec2 cell(vec3 p) { return (p.xz - uPond.xy) / (uPond.zw - uPond.xy) * uCells; } // in the height map's 5 cm cells
    vec2 slope1(vec2 t, float m) { // -grad of height as a cubic B-spline over 4 x 4 adjacent cells using 4 hardware bilinear taps per axis (8 total)
      vec2 f = fract(t), e = 1. - f, n = vec2(textureSize(tSim, 0)), q = floor(t) - 1.;
      vec2 f2 = f * f, f3 = f2 * f, e3 = e * e * e;
      vec2 w0 = e3 * (1. / 6.), w1 = (3. * f3 - 6. * f2 + 4.) * (1. / 6.), w3 = f3 * (1. / 6.);
      vec2 W0 = w0 + w1, W1 = 1. - W0, a0 = w1 / W0, a1 = w3 / W1;
      vec2 D = .5 * (1. + 2. * f - 2. * f2), d1n = .5 * (4. * f - 3. * f2), d3 = .5 * f2;
      vec2 b0 = d1n / D, b1 = d3 / D;
      vec2 invN = 1. / n;
      vec2 ux = (q.x + vec2(.5 + b0.x, 2.5 + b1.x)) * invN.x;
      vec2 vz = (q.y + vec2(.5 + a0.y, 2.5 + a1.y)) * invN.y;
      float gx = D.x * (
        W0.y * (textureLod(tSim, vec2(ux.x, vz.x), 0.).r - textureLod(tSim, vec2(ux.y, vz.x), 0.).r) +
        W1.y * (textureLod(tSim, vec2(ux.x, vz.y), 0.).r - textureLod(tSim, vec2(ux.y, vz.y), 0.).r)
      );
      vec2 vx = (q.x + vec2(.5 + a0.x, 2.5 + a1.x)) * invN.x;
      vec2 uz = (q.y + vec2(.5 + b0.y, 2.5 + b1.y)) * invN.y;
      float gz = D.y * (
        W0.x * (textureLod(tSim, vec2(vx.x, uz.x), 0.).r - textureLod(tSim, vec2(vx.x, uz.y), 0.).r) +
        W1.x * (textureLod(tSim, vec2(vx.y, uz.x), 0.).r - textureLod(tSim, vec2(vx.y, uz.y), 0.).r)
      );
      return vec2(gx, gz) * m;
    }
    vec2 slope2(vec2 t, float m) { // -grad over 10 cm knots (k = 2: each tap is the 2 x 2 cell mean)
      vec2 f = fract(t), e = 1. - f, invN = 1. / vec2(textureSize(tSim, 0)), q = floor(t) - 1.;
      vec4 wx = vec4(e.x * e.x * e.x, 3. * f.x * f.x * f.x - 6. * f.x * f.x + 4., -3. * f.x * f.x * f.x + 3. * f.x * f.x + 3. * f.x + 1., f.x * f.x * f.x) / 6., wz = vec4(e.y * e.y * e.y, 3. * f.y * f.y * f.y - 6. * f.y * f.y + 4., -3. * f.y * f.y * f.y + 3. * f.y * f.y + 3. * f.y + 1., f.y * f.y * f.y) / 6.;
      vec4 dx = vec4(-e.x * e.x, 3. * f.x * f.x - 4. * f.x, -3. * f.x * f.x + 2. * f.x + 1., f.x * f.x) * .5, dz = vec4(-e.y * e.y, 3. * f.y * f.y - 4. * f.y, -3. * f.y * f.y + 2. * f.y + 1., f.y * f.y) * .5;
      vec2 g = vec2(0.);
      for (int b = 0; b < 4; b++) for (int a = 0; a < 4; a++) { float h = textureLod(tSim, ((q + vec2(a, b)) * 2. + 1.) * invN, 0.).r; g -= vec2(dx[a] * wz[b], wx[a] * dz[b]) * h; }
      return g * m;
    }
    float below(vec3 p) { return p.y - texelFetch(tGround, ivec2(clamp(cell(p), vec2(0.), uCells - 1.)), 0).r; } // > 0: still in the water
    void main() {
      vec2 local = aTile.xy + min(position.xy, aSpan) * aTile.zw;
      vec2 s = local + uPond.xy; vS = local; // local: world coordinates lose the derivatives' precision far out (the baths)
      vec2 g = vec2(0.);
      if (uFade > 0.) {
        g = slope1(local * 20. - .5, 20.);
        if (uLift > 1.) g += (uLift - 1.) * slope2(local * 10. - .5, 10.);
        g *= uFade / sqrt(1. + dot(g, g) / (uGain.y * uGain.y)); // the light's: the longer ripples' slope times a gain (small ripples focus at this depth too), eased off toward uGain.y so a hard splash stays a net, not a tangle
      }
      // An undisturbed ray projects back to its origin in the caustics map.
      if (g == vec2(0.) && uCausDir.y >= 0.) { gl_Position = vec4(local / (uPond.zw - uPond.xy) * 2. - 1., 0., 1.); return; }
      vec3 ray = refract(-normalize(uCausDir), normalize(vec3(g.x, 1., g.y)), .75), o = vec3(s.x, ${WY}, s.y), p = o;
      if (below(o + ray * .001) > 0.) { // a dry vertex (a wall or column stands there) stays where it is
        float lo = 0., hi = (${WY} - uFloor + .05) / -ray.y, dt = hi / 24.;
        for (int i = 1; i <= 24; i++) if (below(o + ray * (dt * float(i))) <= 0.) { hi = dt * float(i); lo = hi - dt; break; }
        for (int i = 0; i < 9; i++) { float m = (lo + hi) * .5; if (below(o + ray * m) > 0.) lo = m; else hi = m; } // to a few mm
        vec3 a = o + ray * lo, b = o + ray * hi; vec2 ca = floor(cell(a)), cb = floor(cell(b));
        float floorT = (${WY} - (b.y - below(b))) / -ray.y; // the floor of the cell it ends in, exactly
        if (ca == cb || (floorT >= lo && floorT <= hi)) p = o + ray * clamp(floorT, lo, hi);
        else { vec2 e = max(ca, cb), d = cell(b) - cell(a), f = (e - cell(a)) / max(abs(d), 1e-6) * sign(d); // or the face it crossed into (a wall, a riser), exactly
          p = o + ray * mix(lo, hi, clamp(ca.x != cb.x && ca.y != cb.y ? max(f.x, f.y) : ca.x != cb.x ? f.x : f.y, 0., 1.)); }
      }
      gl_Position = vec4((causticPath(p).xy - uPond.xy) / (uPond.zw - uPond.xy) * 2. - 1., 0., 1.); }`,
  fragmentShader: `uniform float uTexel; varying vec2 vS;
    void main() { vec2 x = dFdx(vS), y = dFdy(vS); gl_FragColor = vec4(min(abs(x.x * y.y - x.y * y.x) / uTexel, 16.), 0., 0., 1.); }` }); // the surface area this texel's light came from, over its own; at most 16
const lightCam = new THREE.Camera();
const TILE = 64;
const tileGeo = (() => { // single shared 64 x 64 cell patch instanced across all pools (saves ~734 MB RAM+VRAM)
  const pos = new Float32Array((TILE + 1) * (TILE + 1) * 3), idx = new Uint16Array(TILE * TILE * 6);
  for (let j = 0, p = 0; j <= TILE; j++) for (let i = 0; i <= TILE; i++) { pos[p++] = i; pos[p++] = j; pos[p++] = 0; }
  for (let j = 0, q = 0; j < TILE; j++) for (let i = 0; i < TILE; i++) { const k = j * (TILE + 1) + i; idx[q++] = k; idx[q++] = k + 1; idx[q++] = k + TILE + 1; idx[q++] = k + 1; idx[q++] = k + TILE + 2; idx[q++] = k + TILE + 1; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setIndex(new THREE.BufferAttribute(idx, 1)); return g;
})();
function lightGrid(S) { // instanced tile grid over each of the sheet's pools, matching exact texel-aligned cell spacing
  const sp = S.lp, tiles = [], spans = [];
  for (const [x1, z1, x2, z2] of S.rects) {
    const nx = Math.ceil((x2 - x1) / sp), nz = Math.ceil((z2 - z1) / sp), dx = (x2 - x1) / nx, dz = (z2 - z1) / nz, ox = x1 - S.rect.x, oz = z1 - S.rect.y;
    for (let j0 = 0; j0 < nz; j0 += TILE) for (let i0 = 0; i0 < nx; i0 += TILE) {
      tiles.push(ox + i0 * dx, oz + j0 * dz, dx, dz);
      spans.push(Math.min(TILE, nx - i0), Math.min(TILE, nz - j0));
    }
  }
  const g = new THREE.InstancedBufferGeometry();
  g.index = tileGeo.index; g.attributes.position = tileGeo.attributes.position;
  const aTile = new THREE.InstancedBufferAttribute(new Float32Array(tiles), 4), aSpan = new THREE.InstancedBufferAttribute(new Float32Array(spans), 2);
  if (spans.length >= 512 && !renderer.extensions.has('WEBGL_multisampled_render_to_texture')) { // a million vertices or more, and an explicit MSAA resolve
    // The full grid was drawn before any partial updates. Only the growing
    // wake changes, so the retained samples outside the scissor stay valid.
    S.light.resolveFullColor = true;
    S.lightTiles = aTile.array.slice(); S.lightSpans = aSpan.array.slice();
    aTile.setUsage(THREE.DynamicDrawUsage); aSpan.setUsage(THREE.DynamicDrawUsage);
  }
  g.setAttribute('aTile', aTile); g.setAttribute('aSpan', aSpan);
  g.instanceCount = spans.length / 2;
  const m = new THREE.Mesh(g, lightMat); m.frustumCulled = false; S.grid = new THREE.Scene(); S.grid.add(m);
}
function advanceWake(S, drops) {
  // The height and velocity start at zero in RG16F. Outside 1.2 m even eight unit
  // drops sum to less than half a subnormal. The bilinear stencil can reach two cells.
  const R = S.rect, sim = S.sim[0], dx = 2 * (R.z - R.x) / sim.width, dz = 2 * (R.w - R.y) / sim.height;
  const b = S.wake ??= [Infinity, Infinity, -Infinity, -Infinity];
  b[0] -= dx; b[1] -= dz; b[2] += dx; b[3] += dz;
  for (let i = 0; i < Math.min(DROPS, drops.length); i++) {
    const [x, z, p] = drops[i];
    if (Math.abs(p) > 1) { b[0] = b[1] = -Infinity; b[2] = b[3] = Infinity; return; }
    if (!p) continue;
    b[0] = Math.min(b[0], x - R.x - 1.2); b[1] = Math.min(b[1], z - R.y - 1.2);
    b[2] = Math.max(b[2], x - R.x + 1.2); b[3] = Math.max(b[3], z - R.y + 1.2);
  }
}
function cutLightGrid(S, dir) {
  const o = S.light, R = S.rect, b = S.wake, w = R.z - R.x, h = R.w - R.y;
  const g = S.grid.children[0].geometry, t = S.lightTiles, s = S.lightSpans, count = s.length / 2;
  // Only draw the growing wake until calm clears it. Redraw everything if the light changes direction.
  if (b && b[0] < b[2] && dir.y >= 0 && S.lightDir?.equals(dir) && renderer.properties.get(o).__webglMultisampledFramebuffer) {
    // .45 m covers the cubic spline and a light cell. Snell (0.75, slope up to 0.1)
    // bounds horizontal deflection relative to the flat ray to .45 per metre down.
    const reach = .45 + .45 * (WY - S.floor + .05);
    const x = Math.max(0, Math.floor((b[0] - reach) / w * o.width)), X = Math.min(o.width, Math.ceil((b[2] + reach) / w * o.width));
    const z = Math.max(0, Math.floor((b[1] - reach) / h * o.height)), Z = Math.min(o.height, Math.ceil((b[3] + reach) / h * o.height));
    if (X > x && Z > z && (X - x) * (Z - z) < o.width * o.height * .85) {
      o.scissor.set(x, z, X - x, Z - z); o.scissorTest = true;
    }
  }
  (S.lightDir ??= dir.clone()).copy(dir);
  if (!o.scissorTest && g.instanceCount === count) return;
  const x = o.scissor.x / o.width * w - .01, z = o.scissor.y / o.height * h - .01;
  const X = (o.scissor.x + o.scissor.z) / o.width * w + .01, Z = (o.scissor.y + o.scissor.w) / o.height * h + .01;
  const tile = g.getAttribute('aTile'), span = g.getAttribute('aSpan');
  let n = 0;
  for (let i = 0; i < count; i++) {
    const j = 4 * i, k = 2 * i;
    if (o.scissorTest && (t[j] > X || t[j + 1] > Z || t[j] + t[j + 2] * s[k] < x || t[j + 1] + t[j + 3] * s[k + 1] < z)) continue;
    for (let l = 0; l < 4; l++) tile.array[4 * n + l] = t[j + l];
    span.array[2 * n] = s[k]; span.array[2 * n + 1] = s[k + 1]; n++;
  }
  g.instanceCount = n;
  tile.clearUpdateRanges(); span.clearUpdateRanges();
  tile.addUpdateRange(0, 4 * n); span.addUpdateRange(0, 2 * n);
  tile.needsUpdate = span.needsUpdate = true;
}
function light(S) {
  const U = lightMat.uniforms;
  U.tSim.value = S.sim[0].texture; U.tGround.value = S.ground; U.uPx.value = S.px; U.uPond.value = S.rect;
  U.uCausDir.value.copy(S.ponds[0].tileU.uCausDir.value); U.uFloor.value = S.floor;
  U.uFade.value = fade(S); U.uLift.value = Math.min(U.uGain.value.x, Math.max(1, GAIN0 / Math.max(S.amp, 1e-9)));
  U.uCells.value.set(S.ground.image.width, S.ground.image.height);
  U.uTexel.value = (S.rect.z - S.rect.x) * (S.rect.w - S.rect.y) / (S.light.width * S.light.height);
  const t = renderer.getRenderTarget(), a = renderer.getClearAlpha(), ac = renderer.autoClear; renderer.getClearColor(CLEAR);
  if (S.lightTiles) cutLightGrid(S, U.uCausDir.value);
  isLightDraw = true;
  try {
    renderer.setClearColor(0, 0); renderer.setRenderTarget(S.light); renderer.clear(); renderer.autoClear = false; renderer.render(S.grid, lightCam);
    if (S.out) { const o = S.out.rt; o.viewport.set(...S.out.at, S.light.width, S.light.height); o.scissor.copy(o.viewport); o.scissorTest = true; // into its part of the zone's picture
      copy.material.uniforms.t.value = S.light.texture; renderer.setRenderTarget(o); copy.render(renderer); o.viewport.set(0, 0, o.width, o.height); o.scissor.copy(o.viewport); o.scissorTest = false; }
  } finally {
    if (S.light.scissorTest) { S.light.scissorTest = false; S.light.scissor.copy(S.light.viewport); }
    isLightDraw = false; renderer.autoClear = ac; renderer.setClearColor(CLEAR, a); renderer.setRenderTarget(t);
  }
}
// A zone holding more than one sheet (the lido: a causeway between two) gives its tiles one picture over them all, each sheet's copied into its
// part, since a tile material has no texture unit for a second (a tile reading one sheet's picture under another sheet moved with the wrong water).
const copy = new FullScreenQuad(new THREE.ShaderMaterial({ uniforms: { t: { value: null } }, vertexShader: quadVS, fragmentShader: 'uniform sampler2D t; varying vec2 vUv; void main() { gl_FragColor = texture2D(t, vUv); }' }));
const waterVS = 'varying vec3 vW; void main() { vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }';
const waterFS = `uniform sampler2D tMirror, tMirrorZ, tUnder, tUnderZ, tDeep, tDeepZ, tPlan, tGround, tSim, tLight;
    uniform mat4 projectionMatrix, uLens, uDeep; uniform vec4 uDeepW, uLensCut, uMirrorW; uniform vec4 uPond; uniform vec2 uPx; uniform vec3 uScatter, uCausDir; uniform float uFloor, uTime, uMain, uCaus, uTest, uMoving; uniform vec4 uLook; varying vec3 vW;
    ${causticsGLSL}
    vec4 clip(vec3 p) { return projectionMatrix * viewMatrix * vec4(p, 1.); } // .w is the distance from the camera
    vec2 wide(vec4 c) { return c.xy / c.w * ${(.5 / OVER).toFixed(5)} + .5; } // a clip position's place in the two wider pictures
    ${seenGLSL}
    float deepSeen(vec2 u) { float d = texture2D(tDeepZ, u).x; return d > .999999 ? 1e4 : 1. / dot(uDeepW, vec4(u * 2. - 1., d * 2. - 1., 1.)); } // the same for the deep picture
    bool off(vec2 u) { return any(lessThan(u, vec2(0.))) || any(greaterThan(u, vec2(1.))); }
    // Read four independent depths before choosing the first crossing along the ray.
    bool lensCrossing(vec4 c, float st) {
      vec2 u = wide(c); float dz = off(u) ? -1. : c.w - seen(u);
      return dz > 0. && dz < .1 + st;
    }
    bool deepCrossing(vec4 c, float st) {
      vec2 u = c.xy / c.w * .5 + .5; float dz = off(u) ? -1. : c.w - deepSeen(u);
      return dz > 0. && dz < .1 + st;
    }
    int firstCrossing(bvec4 hits) { return hits.x ? 0 : hits.y ? 1 : hits.z ? 2 : 3; } // at least one hit
    bool hole(vec2 u) { vec2 h = .5 / vec2(textureSize(tUnderZ, 0)); return max(max(seen(u + h), seen(u - h)), max(seen(u + vec2(h.x, -h.y)), seen(u - vec2(h.x, -h.y)))) > 1e3; }
    bool deepHole(vec2 u) { vec2 h = .5 / vec2(textureSize(tDeepZ, 0)); return max(max(deepSeen(u + h), deepSeen(u - h)), max(deepSeen(u + vec2(h.x, -h.y)), deepSeen(u - vec2(h.x, -h.y)))) > 1e3; } // the same for the deep picture // a texel the eye's picture's lookup there blends holds nothing (a seam under the water, the clip at the waterline): its sky must not show
    vec2 onScreen(vec2 from, vec2 to) { vec2 d = to - from, room = max(mix(from, 1. - from, step(0., d)), 1e-4); return from + sign(d) * room * (1. - exp(-abs(d) / room)); } // a lookup that would leave the picture is eased toward its edge; clamping smears streaks
    vec2 mirrorUV(vec4 c) { vec2 u = wide(c); return vec2(1. - u.x, u.y); }
    float mirrorSeen(vec2 uv) {
      float depth = texture2D(tMirrorZ, uv).x;
      // Undo the mirror camera's oblique projection using its inverse's last row.
      return depth > .999999 ? 1e4 : 1. / dot(uMirrorW, vec4(uv * 2. - 1., depth * 2. - 1., 1.));
    }
    int mirrorEvent(vec4 c) { // 0: continue, 1: left the picture, 2: hit a surface
      if (c.w <= .01) return 1;
      vec2 uv = mirrorUV(c);
      if (off(uv)) return 1;
      return c.w >= mirrorSeen(uv) ? 2 : 0;
    }
    vec2 reflectionUV(vec3 ray, vec2 here, vec4 start) {
      // Stop at the first captured surface, not a point beyond a nearby wall. The
      // old fixed-distance lookup could cross the capture's water clip plane and
      // read exterior sky where the actual reflected ray hits opaque masonry.
      vec4 delta = projectionMatrix * viewMatrix * vec4(ray, 0.);
      for (int i = 1; i <= 24; i += 4) {
        vec4 u = (vec4(float(i)) + vec4(0., 1., 2., 3.)) * (1. / 24.);
        vec4 ts = ${MIRROR_REACH.toFixed(1)} * u * u;
        ivec4 events = ivec4(mirrorEvent(start + delta * ts.x), mirrorEvent(start + delta * ts.y),
                             mirrorEvent(start + delta * ts.z), mirrorEvent(start + delta * ts.w));
        bvec4 stops = notEqual(events, ivec4(0));
        if (!any(stops)) continue;
        int j = firstCrossing(stops);
        if (events[j] == 1) break;
        float prev = float(i + j - 1) * (1. / 24.);
        float lo = ${MIRROR_REACH.toFixed(1)} * prev * prev, hi = ts[j];
        for (int k = 0; k < 7; k++) {
          float mid = (lo + hi) * .5;
          vec4 midClip = start + delta * mid;
          if (midClip.w >= mirrorSeen(mirrorUV(midClip))) hi = mid;
          else lo = mid;
        }
        return mirrorUV(start + delta * hi);
      }
      vec2 fallback = onScreen(here, wide(start + delta * ${MIRROR_REACH.toFixed(1)}));
      return vec2(1. - fallback.x, fallback.y);
    }
    vec2 plan(vec2 xz) { vec2 s = (xz - uPond.xy) / (uPond.zw - uPond.xy); return vec2(s.x, 1. - s.y); } // a world position's place in the pool's top-down picture
    float ground(vec2 xz) { return texture2D(tGround, (xz - uPond.xy) / (uPond.zw - uPond.xy)).r; } // height of whatever is under the water there
    bool groundHit(vec3 q) { return q.y < ground(q.xz); }
    void main() {
      if (uTest == 3.) { gl_FragColor = vec4(-1., -1., -1., 1.); return; } // ?dev: where the water is
      vec4 c0 = clip(vW); vec2 here = wide(c0);
      float gap = mix(9., seen(here) - c0.w, uMain); // metres of water between this bit of surface and what lies under it
      float body = smoothstep(0., .1, gap); // 0 at the shore, 1 in open water
      vec2 s = (vW.xz - uPond.xy) / (uPond.zw - uPond.xy);
      vec3 n = vec3(0., 1., 0.), V = normalize(cameraPosition - vW);
      if (uMoving > 0. && uTest == 0. && uLook.z != 0.) {
        float hx = texture2D(tSim, s - vec2(uPx.x, 0.)).r - texture2D(tSim, s + vec2(uPx.x, 0.)).r, hz = texture2D(tSim, s - vec2(0., uPx.y)).r - texture2D(tSim, s + vec2(0., uPx.y)).r;
        n = normalize(vec3(hx * 10. * body * uLook.z, 1., hz * 10. * body * uLook.z));
      }
      vec3 R = reflect(-V, n); R.y = -max(R.y, ${MIRROR_MIN_Y.toFixed(2)}); // mirrored: the mirror picture shows the room upside-down below the surface
      // A flat, unclamped ray follows the same screen ray through every depth in the mirrored view.
      vec2 ru = vec2(1. - here.x, here.y);
      if (any(notEqual(n.xz, vec2(0.))) || V.y < ${MIRROR_MIN_Y.toFixed(2)}) ru = reflectionUV(R, here, c0);
      if (uTest == 2.) { gl_FragColor = vec4(texture2D(tMirror, ru).rgb, 1.); return; } // ?dev: the mirror picture alone
      vec2 o = vec2(.5 / float(textureSize(tMirror, 0).x), 0.); // four taps half a texel apart: a 2 x 2 box, the picture's own sharpness
      vec3 refl = (texture2D(tMirror, ru + o.xy).rgb + texture2D(tMirror, ru - o.xy).rgb + texture2D(tMirror, ru + o.yx).rgb + texture2D(tMirror, ru - o.yx).rgb) * .25;
      vec3 T = refract(-V, n, uTest == 1. ? 1. : .75); // air to water (?dev measurement: straight through)
      if (uTest != 1.) { vec2 ra = vW.xz - cameraPosition.xz; float rl = length(ra), y = max(-T.y, .001); ra = rl > 1e-4 ? ra / rl : vec2(1., 0.); vec2 si = vec2(-ra.y, ra.x); // held to where reach() looks for it:
        vec3 T0 = refract(-V, vec3(0., 1., 0.), .75); float a0 = dot(T0.xz, ra) / -T0.y, a = dot(T.xz, ra), b = dot(T.xz, si); // within SLACK per metre down of the flat surface's ray
        float ac = clamp(a, (a0 - ${SLACK[0].toFixed(3)}) * y, (a0 + ${SLACK[0].toFixed(3)}) * y), bc = clamp(b, -${SLACK[1].toFixed(3)} * y, ${SLACK[1].toFixed(3)} * y);
        if (ac != a || bc != b || T.y > -.001) { vec2 h = ra * ac + si * bc; T = normalize(vec3(h.x, -y, h.y)); } }
      vec2 tw = mix(vW.xz - uPond.xy, uPond.zw - vW.xz, step(0., T.xz)) / (abs(T.xz) + 1e-5);
      float t = clamp(min((uFloor - vW.y) / min(T.y, -.001), min(tw.x, tw.y)), 0., 30.); // furthest the ray can go: the basin's floor or wall. Never negative, or exp() below overflows
      float tB = t; // the basin's own bound, before the height map
      // Read four heights at a time and keep the first crossing along the ray.
      for (int i = 1; i <= 32; i += 4) {
        vec4 ts = t * (vec4(float(i)) + vec4(0., 1., 2., 3.)) / 32.;
        bvec4 hits = bvec4(groundHit(vW + T * ts.x), groundHit(vW + T * ts.y),
                          groundHit(vW + T * ts.z), groundHit(vW + T * ts.w));
        if (!any(hits)) continue;
        int j = firstCrossing(hits);
        float lo = t * float(i + j - 1) / 32., hi = ts[j];
        for (int k = 0; k < 6; k++) {
          float mid = .5 * (lo + hi);
          if (groundHit(vW + T * mid)) hi = mid;
          else lo = mid;
        }
        t = hi;
        break;
      }
      float tH = t; // the height map's answer
      vec4 cStep = projectionMatrix * viewMatrix * vec4(T, 0.);
      if (uMain > 0.) { float from = 0., to = t; // the height map's columns are their colliders, a few cm proud of the stone, and it has no rails or rungs: so the
        for (int pass = 0; pass < 2; pass++) { float st = (to - from) / 16.; bool met = false;
        for (int i = 1; i <= 16; i += 4) {
          vec4 ts = from + st * (vec4(float(i)) + vec4(0., 1., 2., 3.));
          bvec4 hits = bvec4(lensCrossing(c0 + cStep * ts.x, st), lensCrossing(c0 + cStep * ts.y, st),
                            lensCrossing(c0 + cStep * ts.z, st), lensCrossing(c0 + cStep * ts.w, st));
          if (!any(hits)) continue;
          int j = firstCrossing(hits);
          float hi = ts[j], lo = from + st * float(i + j - 1);
          vec4 cq = c0 + cStep * hi;
          for (int k = 0; k < 4; k++) { float tm = .5 * (lo + hi); vec4 cm = c0 + cStep * tm; if (cm.w > seen(wide(cm))) hi = tm; else lo = tm; }
          if (seen(wide(c0 + cStep * lo)) - seen(wide(c0 + cStep * hi)) < .1 + .03 * cq.w) t = hi; // just behind the
          met = true; break; // underwater picture's surface is what it really meets, and the picture holds it; the height map stays the fallback where the picture has nothing
        }
        // A column is a collider's box, and a boulder's boxes are far wider than its stone: where the ray stopped at one and the eye's picture sees on
        // past that point, nothing stands there, and the ray goes on to what the picture does hold (the box showed as a prism of streaks round the stone).
        vec4 ce = c0 + cStep * t; float past = seen(wide(ce)) - ce.w;
        if (met || tB <= t || past > 1e3 || past < .01) break;
        from = t; to = tB; tH = tB; }
      } // ...unless the picture's depth jumps there: then the ray went behind an edge the camera sees over (a step's nosing), not into a surface, and the height map's point stands
      vec3 hit = vW + T * t; vec4 ch = c0 + cStep * t; vec2 hu = wide(ch);
      float dv = ch.w - seen(hu), live = off(hu) ? 0. : uMain * (1. - smoothstep(.05 + .02 * ch.w, .14 + .05 * ch.w, abs(dv))); // can the camera see the point the ray reached? (its depth there must match)
      if (dv > 0.) live *= 1. - smoothstep(.03, .08, dv * abs(cameraPosition.y - hit.y) / ch.w); // behind the picture's surface and lower than it: hidden under a nosing. A low step seen from above is nearer in depth than the tolerance, and the upper tread's joints showed faintly on the lower one
      if (hole(hu)) live = 0.;
      vec3 eye = texture2D(tUnder, hu).rgb, dc = vec3(0.); float dl = 0.;
      if (uMain > 0. && live < 1.) { float st = (tH + .05) / 16.; // the eye's picture cannot see where the ray went: follow it through the deep picture
        vec4 d0 = uDeep * vec4(vW, 1.), dStep = uDeep * vec4(T, 0.);
        for (int i = 1; i <= 16; i += 4) {
          vec4 ts = st * (vec4(float(i)) + vec4(0., 1., 2., 3.));
          bvec4 hits = bvec4(deepCrossing(d0 + dStep * ts.x, st), deepCrossing(d0 + dStep * ts.y, st),
                            deepCrossing(d0 + dStep * ts.z, st), deepCrossing(d0 + dStep * ts.w, st));
          if (!any(hits)) continue;
          int j = firstCrossing(hits);
          float hi = ts[j], lo = st * float(i + j - 1);
          for (int k = 0; k < 5; k++) { float tm = .5 * (lo + hi); vec4 cm = d0 + dStep * tm; if (cm.w > deepSeen(cm.xy / cm.w * .5 + .5)) hi = tm; else lo = tm; }          vec4 c2 = d0 + dStep * hi; vec2 u2 = c2.xy / c2.w * .5 + .5;
          dl = off(u2) ? 0. : 1. - smoothstep(.05 + .02 * c2.w, .14 + .05 * c2.w, abs(c2.w - deepSeen(u2))); vec4 dd = texture2D(tDeep, u2); vec2 h3 = .75 / vec2(textureSize(tUnderZ, 0)), u3 = clamp(wide(c0 + cStep * hi), uLensCut.xy + h3, uLensCut.zw - h3); bool gone = hole(u3); dc = gone ? dd.rgb / max(dd.a, .01) : dd.rgb + (1. - dd.a) * texture2D(tUnder, u3).rgb; if (deepHole(u2)) dl = 0.; else if (gone) dl *= dd.a; // what is clear there the eye's picture holds; where that has nothing (a seam, or past its edge: the eye low over deep water) only its share is lost, not what the deep picture shaded itself (the whole answer was dropped: a wall's foot and a step's riser cut off along a line, the top-down still in their place). u3 is held inside the eye's picture: right at its edge the deep picture still leans on it, and a tap past the edge read as empty (a row of dark teeth along the edge)
          t = mix(hi, t, live); hit = vW + T * t; break;
        }
      }
      vec4 plan4 = texture2D(tPlan, plan(hit.xz)); vec3 still = plan4.rgb * uLook.w; // the plan is a still, so it gets the same moving light the tiles give the live picture: drifting pattern plus the real ripples
      vec3 hp = causticPath(hit); float cz = texture2D(tLight, (hp.xy - uPond.xy) / (uPond.zw - uPond.xy)).r - 1.; // as the tiles have it
      still *= 1. + plan4.a * cz * causStrength(); // on the directly lit share only (the plan's alpha), as on the tiles: none in shade
      if (uTest == 1.) { gl_FragColor = vec4(mix(texture2D(tUnder, here).rgb, mix(mix(still, dc, dl), eye, live), body), 1.); return; } // ?dev: the lens picture alone
      vec3 base = mix(mix(still, dc, dl), eye, live), k = vec3(.42, .085, .06) * uLook.x, e = exp(-(k + uScatter) * t); // red is absorbed first
      // and the water scatters back some of the light inside it (uScatter: its backscatter per metre), up to bb / (a + bb) of it in deep water. That light
      // is the light the basin gets: its lit radiance over its albedo (taken as .5). Lit by nothing, the water adds nothing: no glow of its own.
      vec3 refr = base * e + uScatter / (k + uScatter) * (2. * dot(base, vec3(.2126, .7152, .0722))) * (1. - e);
      float ci = max(dot(V, n), 0.), ct = sqrt(1. - (1. - ci * ci) * .5628), rs = (ci - 1.333 * ct) / (ci + 1.333 * ct), rp = (1.333 * ci - ct) / (1.333 * ci + ct); // still water's Fresnel, exactly (n 1.333):
      float F = .5 * (rs * rs + rp * rp) * uLook.y; // 2% looking straight down, 9% at 65 degrees from vertical, 35% at 80, 61% at 85
      if (uTest == 4.) { gl_FragColor = vec4(refl * F, 1.); return; } // ?dev: the reflected share alone (dev.mirrorCheck)
      vec3 col = mix(refr, refl, F);
      if (body < 1. && !hole(here)) col = mix(texture2D(tUnder, here).rgb, col, body); // thin water shows what is under it, unbent and untinted
      gl_FragColor = vec4(col, 1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`;
// Pools that touch along an edge are one sheet of water: one wave field, one CPU copy, one height map and one plan over the box round
// them all, so waves, light and what floats run on across the join, and each pool's surface reads the same field. Within the box,
// ground outside every pool is dry: a wall to the waves and to the refracted rays.
const touch = (a, b) => { const ox = Math.min(a[2], b[2]) - Math.max(a[0], b[0]), oz = Math.min(a[3], b[3]) - Math.max(a[1], b[1]); return (ox > 1e-6 && oz > -1e-6) || (oz > 1e-6 && ox > -1e-6); };
const sheetOf = pools.map((_, i) => i);
for (let i = 0; i < pools.length; i++) for (let j = 0; j < i; j++) if (touch(pools[i], pools[j])) { const a = sheetOf[i], b = sheetOf[j]; sheetOf.forEach((s, k) => { if (s === a) sheetOf[k] = b; }); }
const sheets = [...new Set(sheetOf)].map(id => {
  const mine = pools.filter((_, i) => sheetOf[i] === id), rects = mine.map(p => p.slice(0, 4));
  if (rects.length > RECTS) throw new Error(`a sheet of water joins ${rects.length} pools; the wave step takes ${RECTS}`);
  const x1 = Math.min(...rects.map(r => r[0])), z1 = Math.min(...rects.map(r => r[1])), x2 = Math.max(...rects.map(r => r[2])), z2 = Math.max(...rects.map(r => r[3]));
  const floor = Math.min(...mine.map(p => p[4])), wetAt = (x, z) => rects.some(r => x > r[0] && x < r[2] && z > r[1] && z < r[3]);
  const rt = () => new THREE.WebGLRenderTarget(Math.round((x2 - x1) * 20), Math.round((z2 - z1) * 20), { format: THREE.RGFormat, type: THREE.HalfFloatType, depthBuffer: false }); // 5cm cells
  const sim = [rt(), rt()], rect = new THREE.Vector4(x1, z1, x2, z2), px = new THREE.Vector2(.05 / (x2 - x1), .05 / (z2 - z1));
  const wet = Array.from({ length: RECTS }, (_, i) => { const r = rects[i]; return r ? new THREE.Vector4((r[0] - x1) / (x2 - x1), (r[1] - z1) / (z2 - z1), (r[2] - x1) / (x2 - x1), (r[3] - z1) / (z2 - z1)) : new THREE.Vector4(); });
  const ppm = Math.min(80, 4096 / Math.max(x2 - x1, z2 - z1)), planRT = new THREE.WebGLRenderTarget(Math.round((x2 - x1) * ppm), Math.round((z2 - z1) * ppm), { type: THREE.HalfFloatType, depthBuffer: false }); // the plan: 80 pixels a metre where it fits; depth renderbuffer attached only during drawPlan()
  const gw = Math.round((x2 - x1) * 20), gh = Math.round((z2 - z1) * 20), heights = new Float32Array(gw * gh), solid = colliders.filter(c => !c[6] && c[5] > WY && c[4] < 1.7 && c[2] > x1 && c[0] < x2 && c[3] > z1 && c[1] < z2); // boxes standing in the water
  const floors = flats.filter(f => f[2] > x1 && f[0] < x2 && f[3] > z1 && f[1] < z2);
  for (let j = 0, i = 0; j < gh; j++) {
    const z = z1 + (j + .5) / 20, crosses = b => z > b[1] && z < b[3];
    const water = rects.filter(crosses), walls = solid.filter(crosses), rowFloors = floors.filter(crosses);
    for (let k = 0; k < gw; k++, i++) {
      const x = x1 + (k + .5) / 20;
      // Keep the walking floor's override order. A dry cell or a column stands at the water surface.
      heights[i] = water.some(b => x > b[0] && x < b[2]) && !walls.some(b => x > b[0] && x < b[2]) ? Math.min(WY, floorH(x, z, rowFloors)) : WY;
    }
  }
  const ground = new THREE.DataTexture(heights, gw, gh, THREE.RedFormat, THREE.FloatType); ground.needsUpdate = true;
  // where a floating disc may be: inside a pool, or across a join, in the band the two pools share (a pool's side there is open water)
  const boxes = [...rects];
  for (const a of rects) for (const b of rects) if (a !== b && touch(a, b)) {
    if (Math.min(a[3], b[3]) - Math.max(a[1], b[1]) > 1e-6 && a[2] <= b[0] + 1e-6) boxes.push([a[0], Math.max(a[1], b[1]), b[2], Math.min(a[3], b[3])]); // a west of b
    if (Math.min(a[2], b[2]) - Math.max(a[0], b[0]) > 1e-6 && a[3] <= b[1] + 1e-6) boxes.push([Math.max(a[0], b[0]), a[1], Math.min(a[2], b[2]), b[3]]); // a north of b
  }
  const keep = (x, z, r, o) => { // -> o.x, o.z: the nearest place to (x, z) where a disc of radius r lies all in the water; returns the squared distance to it
    let d = Infinity; o.x = x; o.z = z;
    for (const [bx1, bz1, bx2, bz2] of boxes) if (bx2 - bx1 >= 2 * r && bz2 - bz1 >= 2 * r) { const cx = Math.min(bx2 - r, Math.max(bx1 + r, x)), cz = Math.min(bz2 - r, Math.max(bz1 + r, z)), e = (cx - x) ** 2 + (cz - z) ** 2; if (e < d) { d = e; o.x = cx; o.z = cz; } }
    return d;
  };
  const lp = pools.some(p => p[1] >= z1 && p[3] <= z2 && p[0] >= x1 && p[2] <= x2 && zones[p[5]].caus >= .9) ? .015 : .02; // a texel, and a cell of the light's grid: 1.5 cm in the sun, 2 cm under the lamps (3 cm drew a ripple's line in stair steps)
  const light = new THREE.WebGLRenderTarget(Math.round((x2 - x1) / lp), Math.round((z2 - z1) / lp), { type: THREE.HalfFloatType, format: THREE.RedFormat, depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, samples: 4 }); // 4 samples: a grid cell thinner than a texel (a line) counts by its coverage, not by hitting a texel centre or missing it
  return { rects, rect, floor, sim, light, lp, px, wet, planRT, ppm, ground, keep, ponds: [], twin: twin(x1, z1, x2, z2, wetAt), zids: mine.map(p => p[5]) };
});
for (const zid of new Set(pools.map(p => p[5]))) { // the zone-wide light picture where a zone holds more than one sheet (see light())
  const ss = sheets.filter(S => S.zids.includes(zid)); if (ss.length < 2 || ss[0].out) continue;
  const lp = ss[0].lp, x1 = Math.min(...ss.map(S => S.rect.x)), z1 = Math.min(...ss.map(S => S.rect.y)), x2 = Math.max(...ss.map(S => S.rect.z)), z2 = Math.max(...ss.map(S => S.rect.w));
  if (ss.some(S => S.lp !== lp)) throw new Error(`zone ${zid}: its sheets' light pictures differ in scale`);
  const rt = new THREE.WebGLRenderTarget(Math.round((x2 - x1) / lp), Math.round((z2 - z1) / lp), { type: THREE.HalfFloatType, format: THREE.RedFormat, depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }), rect = new THREE.Vector4(x1, z1, x2, z2);
  for (const S of ss) { S.out = { rt, rect, at: [Math.round((S.rect.x - x1) / lp), Math.round((S.rect.y - z1) / lp)] }; S.light.texture.generateMipmaps = false; S.light.texture.minFilter = THREE.LinearFilter; }
}
const occMat = new THREE.ShaderMaterial({ vertexShader: waterVS, fragmentShader: 'void main() { gl_FragColor = vec4(0.); }', colorWrite: false }); // waterVS: the same depth as the water's, to the bit
const ponds = pools.map(([x1, z1, x2, z2, floor, zid, seen]) => { // a pool's eighth entry, its own scatter colour, is no longer read: one water everywhere
  const S = sheets.find(q => q.rects.some(r => r[0] === x1 && r[1] === z1 && r[2] === x2 && r[3] === z2)), { sim, px, planRT } = S;
  const g = new THREE.PlaneGeometry(x2 - x1, z2 - z1), rect = new THREE.Vector4(x1, z1, x2, z2);
  const planCam = new THREE.OrthographicCamera((x1 - x2) / 2, (x2 - x1) / 2, (z2 - z1) / 2, (z1 - z2) / 2, .001, Math.max(1.6, WY - floor + .5)); // looking straight down from the surface, to below its deepest floor
  planCam.position.set((x1 + x2) / 2, WY, (z1 + z2) / 2); planCam.up.set(0, 0, -1); planCam.lookAt((x1 + x2) / 2, WY - 1, (z1 + z2) / 2);
  const U = { uCaus: zones[zid].tileU.uCaus, uCausDir: zones[zid].tileU.uCausDir, tMirror: { value: mirrorRT.texture }, tPlan: { value: planRT.texture }, tGround: { value: S.ground }, tUnder: { value: under.texture }, tUnderZ: { value: under.depthTexture }, tDeep: { value: deep.texture }, tDeepZ: { value: deep.depthTexture }, uDeep, uDeepW, uLensCut, uLens: { value: lens.camera.projectionMatrix },
              tMirrorZ: { value: mirrorRT.depthTexture }, uMirrorW,
              tSim: { value: sim[0].texture }, tLight: { value: S.light.texture }, uPond: { value: S.rect }, uPx: { value: px }, uFloor: { value: S.floor }, uScatter: { value: V(.003, .004, .005) }, uLook: { value: new THREE.Vector4(1, 1, 1, 1) }, uMain: { value: 0 }, uMoving: { value: 0 }, uTest, uTime }; // uPond, uFloor: the sheet's box and deepest floor, which its field, height map and plan span
  const w = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: U, vertexShader: waterVS, fragmentShader: waterFS, transparent: true }));
  Object.assign(w, { lens, mirror, deep, seen, rect, floor, q: { pending: [], last: null }, qs: new Map(), sheet: S, tileU: zones[zid].tileU, zone: zones[zid], twin: S.twin });
  S.ponds.push(w);
  w.drawPlan = z => { // once per zone, while that zone's lamps are lit for its bake: the part of this pool that lies in its room, into this pool's part of the sheet's plan
    const c1 = Math.max(x1, z.box[0]), d1 = Math.max(z1, z.box[1]), c2 = Math.min(x2, z.box[2]), d2 = Math.min(z2, z.box[3]); if (c1 >= c2 || d1 >= d2) return; // so where a pool runs on into the next room (a channel into a pool hall) it is drawn under that room's lamps, as the live view shows it
    const tu = Object.values(zones).filter(q => q.tileU), caus = tu.map(q => q.tileU.uCaus.value), target = renderer.getRenderTarget(), R = S.rect, k = S.ppm, u = x => Math.round((x - R.x) * k), v = z => Math.round((R.w - z) * k);
    if (!renderer.properties.get(planRT).__webglFramebuffer) renderer.initRenderTarget(planRT);
    const fbo = renderer.properties.get(planRT).__webglFramebuffer, rb = gl.createRenderbuffer();
    gl.bindRenderbuffer(gl.RENDERBUFFER, rb);
    gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, planRT.width, planRT.height);
    gl.bindRenderbuffer(gl.RENDERBUFFER, null);
    renderer.state.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, rb);
    planRT.viewport.set(u(x1), v(z2), u(x2) - u(x1), v(z1) - v(z2)); planRT.scissor.set(u(c1), v(d2), u(c2) - u(c1), v(d1) - v(d2)); planRT.scissorTest = true;
    const skyVisible = sky.visible;
    try {
      for (const q of tu) q.tileU.uCaus.value = 0; sky.visible = false; renderer.setRenderTarget(planRT); renderer.render(scene, planCam); // caustics off, since the plan is a still and they move
    } finally {
      planRT.viewport.set(0, 0, planRT.width, planRT.height); planRT.scissor.copy(planRT.viewport); planRT.scissorTest = false;
      tu.forEach((q, i) => q.tileU.uCaus.value = caus[i]); sky.visible = skyVisible;
      renderer.state.bindFramebuffer(gl.FRAMEBUFFER, fbo);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, null);
      gl.deleteRenderbuffer(rb);
      renderer.state.bindFramebuffer(gl.FRAMEBUFFER, null);
      renderer.setRenderTarget(target);
    }
  };
  // drawPlan covers the entire pool when one drawable room contains it. Check the joins only for pools that span rooms.
  const rooms = Object.values(zones).filter(q => q.mats.length).map(q => q.box).filter(b => b[0] < x2 && b[2] > x1 && b[1] < z2 && b[3] > z1);
  if (!rooms.some(b => b[0] <= x1 && b[2] >= x2 && b[1] <= z1 && b[3] >= z2)) {
    for (let x = x1 + .05; x < x2; x += .1) for (let z = z1 + .05; z < z2; z += .1)
      console.assert(rooms.some(b => inR(x, z, ...b)), 'a pool reaches past every room: its plan has a hole there', x, z);
  }
  w.tileU.uLight.value = (S.out?.rt ?? S.light).texture; w.tileU.uPond.value = S.out?.rect ?? S.rect;
  w.rotation.x = -Math.PI / 2; w.position.set((x1 + x2) / 2, WY, (z1 + z2) / 2); scene.add(w);
  const occ = new THREE.Mesh(g, occMat); occ.renderOrder = -1e9; w.add(occ); seeThrough.push(occ); // the surface's depth first: what lies under it is never shaded, only to be painted over (the water writes every pixel it covers)
  w.staticBounds = occ.staticBounds = new THREE.Box3(V(x1, WY, z1), V(x2, WY, z2)).expandByScalar(.005);
  const proxy = new THREE.Mesh(new THREE.BoxGeometry(x2 - x1 + 3, z2 - z1 + 3, 2.95).translate(0, 0, 1.525), proxyMat); // in the water's frame: z is up; its floor 5 cm above the surface, in front of occ's depth
  proxy.renderOrder = -1e9; w.add(proxy); seeThrough.push(proxy); // first of the see-through things, so only opaque depth decides; never in the AO pass
  proxy.geometry.computeBoundingBox();
  let open = null;
  proxy.onBeforeRender = (r, s, c) => {
    if (s !== scene || s.overrideMaterial || c !== camera && !c.userData.end) return; // only the world's color pass and a far picture's (hidden(), above) have the depth that hides it
    const q = c === camera ? w.q : w.qs.get(c.userData.end) ?? w.qs.set(c.userData.end, { pending: [], last: null }).get(c.userData.end); // take what has arrived, oldest first
    while (q.pending.length && gl.getQueryParameter(q.pending[0].query, gl.QUERY_RESULT_AVAILABLE)) { const e = q.pending.shift(); e.hidden = !gl.getQueryParameter(e.query, gl.QUERY_RESULT); gl.deleteQuery(e.query); q.last = e; }
    if (q.pending.length >= 8) return;
    LO.copy(proxy.geometry.boundingBox.min).applyMatrix4(proxy.matrixWorld); HI.copy(proxy.geometry.boundingBox.max).applyMatrix4(proxy.matrixWorld);
    const r4 = [1, 1, 0, 0], inside = c === camera && project(P.copy(LO).min(HI), HI.max(LO), c, r4) && r4[0] >= .5 - .5 / OVER && r4[1] >= .5 - .5 / OVER && r4[2] <= .5 + .5 / OVER && r4[3] <= .5 + .5 / OVER;
    const p = c.projectionMatrix.elements;
    open = { q, query: gl.createQuery(), frame: frameNo, epoch, pos: new THREE.Vector3().setFromMatrixPosition(c.matrixWorld), quat: c.quaternion.clone(), p0: p[0], p5: p[5], inside };
    gl.beginQuery(gl.ANY_SAMPLES_PASSED_CONSERVATIVE, open.query);
  };
  proxy.onAfterRender = () => { if (open) { gl.endQuery(gl.ANY_SAMPLES_PASSED_CONSERVATIVE); open.q.pending.push(open); open = null; } };
  w.onBeforeRender = (r, s, c) => {
    U.uMain.value = +eyeOf(c);
    U.uMoving.value = +!!S.stir;
    if (s !== scene || !eyeOf(c) || s.overrideMaterial) return; // TAA marks draw the pool mesh alone and never sample its pictures
    // Three skips a plane's captures from its back side. There each pool captures for itself just before it draws rather
    // than trust a capture made for another (also covers noclip and near-coplanar diagnostic views).
    const reuse = waterViews.reuse && c.matrixWorld.elements[13] > WY + .001;
    if (reuse && captured) return;
    frustum.setFromProjectionMatrix(M4.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse));
    // a pool judged hidden skips the pair only if no other pool in view makes it this frame: drawn first (the pool hall is, before its channel's pools), a stray pixel
    // of it (its occlusion result is up to 8 frames old, and from another heading when the whole proxy was on screen) would sample last frame's pictures, while the
    // pair is made anyway, after it. Under GPU load the results arrive later, and tools/pool-skip.mjs once saw that pixel (pC|pN spin, the pool hall drawn hidden).
    if (hidden(w, c) && !(reuse && ponds.some(q => q !== w && q.visible && frustum.intersectsObject(q) && !hidden(q, c)))) return;
    fit(); madeAt = performance.now(); scissors(reuse ? ponds.filter(q => q.visible && frustum.intersectsObject(q)) : [w], c); // a pool judged hidden still counts: the pair is made anyway
    wideCam.copy(c); wideCam.projectionMatrix.elements[0] /= OVER; wideCam.projectionMatrix.elements[5] /= OVER; wideCam.projectionMatrixInverse.copy(wideCam.projectionMatrix).invert();
    for (const k of [mirror.camera, lens.camera, deepCam]) k.userData.mask = c.userData.mask; // a far eye's captures draw its far zone's layers: their cameras stand behind the far doorway, where no zone's box would pick them (build.js maskAt: every zone)
    const on = ponds.map(q => q.visible); // every pool is at the same level, so none belongs in another's mirror or underwater picture
    for (const q of ponds) q.visible = false;
    uFixK.value = 4; // the pictures, rippled and dimmed by the water: a fixture's faint far light is left out (mat.js fixMain range)
    mirror.matrixWorld.copy(w.matrixWorld); captureUnder(() => mirror.onBeforeRender(r, s, wideCam));
    row(INV.copy(mirror.camera.projectionMatrix).invert(), 3, uMirrorW.value);
    // three's Refractor sets only its camera's matrixWorld; a scene hook calling getWorldPosition() rebuilds that from .matrix (identity), so keep .matrix the same
    lens.camera.matrix.copy(wideCam.matrixWorld);
    const skyVisible = sky.visible;
    sky.visible = false; lens.matrixWorld.copy(w.matrixWorld); lens.matrixWorld.elements[13] += .005; captureUnder(() => { lens.onBeforeRender(r, s, wideCam); drawDeep(wideCam); }); sky.visible = skyVisible; uFixK.value = 1; // the sky ignores the clip and would fill the gaps
    ponds.forEach((q, i) => q.visible = on[i]);
    captured = true; farTaken = c !== camera;
  };
  return w;
});
// The CPU's coarse copy of a pool's waves, 20 cm cells, given the same disturbances: what floating things ride on, so the GPU
// waves never have to be read back. Shallow-water form (heights in the cells, water velocity on the faces between them),
// tuned to the GPU waves' speed (c = 2.12 m/s: one 5 cm cell * 60 Hz / sqrt 2) and damping (DAMP); walls reflect, as there.
function twin(x1, z1, x2, z2, wetAt) { // over a sheet's box: faces next to dry cells stay shut, and a dry cell beside water holds its height (as on the GPU)
  const nx = Math.round((x2 - x1) / .2), nz = Math.round((z2 - z1) / .2), dx = (x2 - x1) / nx, dz = (z2 - z1) / nz;
  const h = new Float32Array(nx * nz), u = new Float32Array((nx + 1) * nz), v = new Float32Array(nx * (nz + 1)), G = 9.8, D = 2.12 ** 2 / 9.8, t = 1 / 60;
  const wet = Uint8Array.from({ length: nx * nz }, (_, k) => wetAt(x1 + (k % nx + .5) * dx, z1 + ((k / nx | 0) + .5) * dz)), nWet = wet.reduce((a, b) => a + b, 0);
  const shore = []; for (let k = 0; k < h.length; k++) if (!wet[k]) { const i = k % nx, n = [i > 0 && k - 1, i < nx - 1 && k + 1, k >= nx && k - nx, k + nx < h.length && k + nx].filter(q => q !== false && wet[q]); if (n.length) shore.push([k, ...n]); }
  const T = { x1, z1, nx, nz, dx, dz, h, u, v, started: false, at: { h: 0, gx: 0, gz: 0, ux: 0, uz: 0 } };
  T.step = drops => {
    for (const [x, z, p] of drops) { // the same volume the GPU's gaussian adds, shared bilinearly between the four nearest cells
      const fx = Math.min(nx - 1.001, Math.max(0, (x - x1) / dx - .5)), fz = Math.min(nz - 1.001, Math.max(0, (z - z1) / dz - .5)), i = fx | 0, j = fz | 0, a = fx - i, b = fz - j, q = p * .1414 / (dx * dz);
      h[i + j * nx] += q * (1 - a) * (1 - b); h[i + 1 + j * nx] += q * a * (1 - b); h[i + (j + 1) * nx] += q * (1 - a) * b; h[i + 1 + (j + 1) * nx] += q * a * b;
    }
    for (let j = 0; j < nz; j++) for (let i = 1; i < nx; i++) { const k = i + j * (nx + 1), c = i + j * nx; u[k] = wet[c] && wet[c - 1] ? (u[k] - G * t * (h[c] - h[c - 1]) / dx) * DAMP : 0; }
    for (let j = 1; j < nz; j++) for (let i = 0; i < nx; i++) { const k = i + j * nx; v[k] = wet[k] && wet[k - nx] ? (v[k] - G * t * (h[k] - h[k - nx]) / dz) * DAMP : 0; }
    let s = 0; for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const k = i + j * nx; if (wet[k]) s += h[k] -= D * t * ((u[k + j + 1] - u[k + j]) / dx + (v[k + nx] - v[k]) / dz); }
    s /= nWet; for (let k = 0; k < h.length; k++) h[k] = wet[k] ? h[k] - s : 0; // the drops add water and the closed sides keep it: hold the mean level at the still surface, as the drawn water's is
    for (const n of shore) { let a = 0; for (let i = 1; i < n.length; i++) a += h[n[i]]; h[n[0]] = a / (n.length - 1); }
  };
  T.sample = (x, z) => { // -> T.at: height above the still surface, its slope, and the water's flow, at (x, z)
    const fx = Math.min(nx - 1.001, Math.max(0, (x - x1) / dx - .5)), fz = Math.min(nz - 1.001, Math.max(0, (z - z1) / dz - .5)), i = fx | 0, j = fz | 0, a = fx - i, b = fz - j;
    const H = (p, q) => h[p + q * nx], h00 = H(i, j), h10 = H(i + 1, j), h01 = H(i, j + 1), h11 = H(i + 1, j + 1), o = T.at;
    o.h = (h00 * (1 - a) + h10 * a) * (1 - b) + (h01 * (1 - a) + h11 * a) * b;
    o.gx = ((h10 - h00) * (1 - b) + (h11 - h01) * b) / dx; o.gz = ((h01 - h00) * (1 - a) + (h11 - h10) * a) / dz;
    const ci = Math.min(nx - 1, Math.max(0, Math.floor((x - x1) / dx))), cj = Math.min(nz - 1, Math.max(0, Math.floor((z - z1) / dz))), k = ci + cj * nx;
    o.ux = (u[k + cj] + u[k + cj + 1]) / 2; o.uz = (v[k] + v[k + nx]) / 2; return o;
  };
  return T;
}
// made at load, not on the frame a pool first shows (the baths seen first through their door: five targets and textures in one frame); `under` by fit(), from the first frame on
for (const r of [...sheets.flatMap(S => S.sim), mirrorRT]) renderer.initRenderTarget(r);
// the light pictures' and the wave step's programs: handed to the GPU now and first drawn once the scene's programs are made (lights.js
// warmWater, before the bakes, which see the light pictures); drawn here, they waited behind the scene's programs, 0.7 s of the load
for (const S of sheets) lightGrid(S); // their grids now, while the GPU compiles
renderer.setRenderTarget(sheets[0].light); renderer.compile(sheets[0].grid, lightCam);
renderer.setRenderTarget(sheets[0].sim[1]); renderer.compile(simQuad._mesh, lightCam);
renderer.setRenderTarget(mirrorRT); renderer.compile(mirrorGuard.mesh, guardCam);
renderer.setRenderTarget(null);
const warmWater = () => {
  const t = renderer.getRenderTarget(), w = new THREE.Scene(), g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(9), 3));
  renderer.setRenderTarget(mirrorRT); renderer.render(mirrorGuard.mesh, guardCam); resetGuard(mirrorGuard);
  renderer.setRenderTarget(deep); renderer.render(deepGuard.mesh, guardCam); resetGuard(deepGuard);
  const ic = new THREE.InstancedMesh(g, depthOnlyMat, 1); ic.setColorAt(0, CLEAR);
  w.add(new THREE.Mesh(g, depthOnlyMat), new THREE.InstancedMesh(g, depthOnlyMat, 1), ic);
  renderer.setRenderTarget(deepZ); renderer.compile(w, camera, scene); renderer.setRenderTarget(t); g.dispose(); ic.instanceColor.dispose?.();
  for (const S of sheets) { S.stir = S.amp = 0; S.lightDirty = false; light(S); } // the light pictures, flat
  // Exercise the moving caustics program and clear its transient state
  // before baking the first scene. A flat grid takes the early return.
  const S = sheets[0], r = S.rect, drops = [[(r.x + r.z) * .5, (r.y + r.w) * .5, .1]];
  S.stir = S.amp = .1;
  advanceWake(S, drops); waveStep(S, drops); light(S);
  S.stir = S.amp = 0; calm(S);
};
for (const w of ponds) for (const u of [w.material.uniforms, w.tileU]) for (const k in u) if (u[k].value?.isTexture && !u[k].value.isRenderTargetTexture) renderer.initTexture(u[k].value);
const simCut = [0, 0, 1, 1];
function waveStep(S, drops) {
  const U = simMat.uniforms, R = S.rect, target = S.sim[1], w = R.z - R.x, h = R.w - R.y;
  U.tSim.value = S.sim[0].texture; U.uPx.value = S.px; U.uWet.value = S.wet;
  U.uDrop.value.forEach((d, i) => { const [x, z, p] = drops[i] || [0, 0, 0]; d.set((x - R.x) / w, (z - R.y) / h, p); });
  // The wake grows every step. Both buffers are still exactly zero outside it.
  const wake = S.wake;
  if (wake && wake[0] < wake[2] && (wake[0] > 0 || wake[1] > 0 || wake[2] < w || wake[3] < h)) {
    simCut[0] = wake[0] / w; simCut[1] = wake[1] / h; simCut[2] = wake[2] / w; simCut[3] = wake[3] / h;
    scissor(target, simCut, false);
  }
  renderer.setRenderTarget(target);
  try { simQuad.render(renderer); } finally {
    target.scissorTest = false; target.scissor.copy(target.viewport);
    renderer.setRenderTarget(null);
  }
  S.sim.reverse(); for (const w of S.ponds) w.material.uniforms.tSim.value = S.sim[0].texture;
}
function ripple(S, drops) { // one 60Hz step of a sheet's waves, with up to DROPS disturbances [x, z, size] in world space
  const R = S.rect; drops = drops.filter(([x, z]) => x > R.x - 1 && x < R.z + 1 && z > R.y - 1 && z < R.w + 1); // only its own: one put in another sheet would stir this one's light
  const kick = drops.reduce((a, d) => a + Math.abs(d[2] || 0), 0);
  if (S.stir || kick) {
    S.stir = S.stir * DAMP + kick; S.amp = Math.max(S.amp * DAMP, ...drops.map(d => Math.abs(d[2] || 0)));
    if (S.stir > QUIET) {
      advanceWake(S, drops);
      waveStep(S, drops); S.lightDirty = true; anyLightDirty = true;
    } else { S.stir = S.amp = 0; calm(S); }
  }
  // The floating objects' grid stays exactly at rest until the first disturbance. Keep simulating its full tail after that.
  if (S.twin.used && (kick || S.twin.started)) { S.twin.started = true; S.twin.step(drops.slice(0, DROPS)); }
}

function resetWater() { // ?dev only (dev.reset): every pool flat and still, as at load, on the GPU and in the CPU's copy
  anyLightDirty = false;
  for (const S of sheets) { S.lightDirty = false; calm(S); S.stir = S.amp = 0; S.twin.h.fill(0); S.twin.u.fill(0); S.twin.v.fill(0); S.twin.started = false; }
  drainQueries(true);
  epoch++; // and no visibility result from before counts
}
function calm(S) { // the sheet's waves zeroed and its light traced flat
  S.wake = null;
  const t = renderer.getRenderTarget(), a = renderer.getClearAlpha(); renderer.getClearColor(CLEAR); renderer.setClearColor(0, 0);
  for (const r of S.sim) { renderer.setRenderTarget(r); renderer.clear(); }
  renderer.setRenderTarget(t); renderer.setClearColor(CLEAR, a); S.lightDirty = false; light(S);
}

let tiles = null; // tile meshes by the light picture they take (mat.js tileFX), found once
changing.push(() => { // while a sheet's waves live, its water and the tiles its light falls on change in place: the temporal pass keeps a short history there (js/taa.js)
  const live = sheets.filter(S => S.stir > 0); if (!live.length) return [];
  if (!tiles) { tiles = new Map(); scene.traverse(o => { if (o.isMesh) for (const m of [o.material].flat()) { const u = m?.userData.tileU; if (u) tiles.set(u, [...new Set([...(tiles.get(u) || []), o])]); } }); }
  return live.flatMap(S => [...S.ponds, ...new Set(S.ponds.flatMap(w => tiles.get(w.tileU) || []))]);
});
export { ponds, warmWater, sheets, ripple, resetWater, uTest, waterViews };
