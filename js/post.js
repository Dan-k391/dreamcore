// Post-processing: AO, fog and sun shafts, temporal supersampling (js/taa.js, in the game), bloom, tone mapping, grade and grain.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { Pass, FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { renderer, scene, camera, uTime, sunDir, quadVS } from './core.js';
import { depthShell } from './static.js';
import { seeThrough, zoneAt } from './build.js';
import { sun, farSun } from './sky.js';
import './water.js';
import { stats as seen } from './portals.js'; // hooks the scene draws below: what is seen through a portal goes into the same buffers
import { setSize as aoTargets, render as aoTemporal, reset as aoReset } from './ao.js'; // the AO itself: half size, carried over frames
import { TAAPass, begin as taaBegin, end as taaEnd, mark as taaMark, state as taaState } from './taa.js'; // temporal supersampling: the camera jittered for the whole frame, resolved before bloom

import { zone0 as zone } from './lights.js'; // the starting zone: the look starts from it
// ---------- post ----------
// Only the scene render is multisampled: it draws into msaa, which the AO pass and atmos read; the full-screen passes after it
// write the same value to every sample, so their ping-pong target needs none (a 4x resolve per pass saved, same picture).
// With OutputPass merged into film, only one composer target is needed: atmos writes rt1, bloom adds into rt1, film reads rt1 to screen.
const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, depthBuffer: false })); // full-screen passes only: no depth (64 MB at 2160 lines)
composer.renderTarget2.dispose(); composer.renderTarget2 = composer.readBuffer = composer.writeBuffer = composer.renderTarget1;
const msaa = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4, stencilBuffer: true, resolveDepthBuffer: false, resolveStencilBuffer: false }); // stencil/depth used only while drawing (resolving them is slow on D3D)
const scenePass = new RenderPass(scene, camera), sceneRender = scenePass.render.bind(scenePass);
// a depth pre-pass (opt-in: a material's userData.prepass) for a place whose costly surfaces overlap on screen: their depth first, so each
// pixel shades only the nearest. Opaque ones only (a leaf card's cut-out drawn first thickened the canopy: its alpha to coverage cuts finer)
const pre = { on: true, list: [], n: -1 }, preScene = new THREE.Scene(), preDepth = new THREE.MeshBasicMaterial({ colorWrite: false, fog: false, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 2 }); preScene.matrixWorldAutoUpdate = false; // a hair behind: another program's depth for the same triangle may differ by a step on some GPU, and the colour pass must never lose to it
{ const m = new THREE.Mesh(new THREE.BufferGeometry(), preDepth); preScene.add(m); renderer.setRenderTarget(msaa); renderer.compile(preScene, camera); renderer.setRenderTarget(null); preScene.remove(m); } // its program at load, not on the first pre-pass (a hitch)
const preFrustum = new THREE.Frustum(), preVP = new THREE.Matrix4();
const preDraw = (r, list, m) => { preScene.children = list; preScene.overrideMaterial = m; r.render(preScene, camera); };
scenePass.render = (r, w, read, ...x) => {
  if (scene.children.length !== pre.n) { pre.n = scene.children.length; pre.list = scene.children.filter(o => o.isMesh && (o.userData.prepass || o.material?.userData?.prepass) && !o.material.transparent); }
  // Like the depth shell, the extra merged meshes belong to the current room only.
  // The previous camera layer mask may still include neighbours we have just left.
  const id = pre.on && zoneAt(camera.position.x, camera.position.z)?.id;
  const vis = pre.on ? pre.list.filter(o => o.visible && o.material.visible && o.layers.test(camera.layers) &&
    (!o.userData.prepass || o.userData.zone === id)) : [];
  if (pre.on) {
    const shell = depthShell(id, camera, preDepth);
    if (shell) vis.push(shell);
  }
  // A potentially visible neighboring room can be entirely behind the camera. Even an empty
  // render into the multisample target resolves its color buffer, so only submit a pass that can draw.
  if (vis.length) preFrustum.setFromProjectionMatrix(preVP.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
  if (vis.some(o => !o.frustumCulled || preFrustum.intersectsObject(o))) {
    r.setRenderTarget(msaa); r.clear(); const ac = r.autoClear; r.autoClear = false;
    try { preDraw(r, vis, preDepth); } finally { r.autoClear = ac; preScene.children = []; preScene.overrideMaterial = null; }
    scenePass.clear = false;
  }
  try { sceneRender(r, w, msaa, ...x); } finally { scenePass.clear = true; }
  if (msaa.deferResolve && r.getRenderTarget() === msaa) r.resolveRenderTarget(msaa); // not when the pass drew to the screen (a dev capture)
};
composer.addPass(scenePass);
const quality = { scale: 1, msaa: 4, ao: 1 }; // render scale, scene samples, AO resolution: High, what the game always drew (settings.js sets the rest)
const noAO = seeThrough; // the AO pass sees the water's surface (water.js skips its pictures for override passes); other see-through meshes stay hidden
class NormalDepthPass extends Pass { // lightweight replacement for GTAOPass: only view-space RGBA8 normals + D24S8 depth, feeding js/ao.js
  constructor() {
    super();
    this.needsSwap = false;
    this.gtaoMaterial = null; this.pdMaterial = null; // tools/profile.js compares s.material against these; null avoids undefined === undefined on Scene renders
    this.depthTexture = new THREE.DepthTexture(1, 1, THREE.UnsignedInt248Type);
    this.depthTexture.format = THREE.DepthStencilFormat;
    this.normalRenderTarget = new THREE.WebGLRenderTarget(1, 1, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, type: THREE.UnsignedByteType, depthTexture: this.depthTexture });
    this.normalMaterial = new THREE.MeshNormalMaterial({ blending: THREE.NoBlending });
    this._cc = new THREE.Color();
  }
  setSize(w, h) {
    const aw = Math.max(1, Math.round(w * quality.ao)), ah = Math.max(1, Math.round(h * quality.ao));
    this.normalRenderTarget.setSize(aw, ah);
    aoTargets(aw, ah, quality.ao >= 1 ? 2 : 1); // the AO at half the render's size whatever the depth's
  }
  render(r) {
    const on = noAO.map(w => w.visible); for (const w of noAO) w.visible = false; noAO.off = true; // off: sky.js shown() keeps them hidden in the far pictures
    const ac = r.autoClear, ca = r.getClearAlpha(); r.getClearColor(this._cc);
    try {
      r.setRenderTarget(this.normalRenderTarget); r.autoClear = false; r.setClearColor(0x7777ff, 1); r.clear();
      scene.overrideMaterial = this.normalMaterial;
      r.render(scene, camera);
      scene.overrideMaterial = null;
      noAO.forEach((w, i) => { const n = on[i] && w.material.userData?.normal; if (n) { const m = w.material; w.visible = true; w.material = n; try { r.render(w, camera); } finally { w.material = m; w.visible = false; } } }); // cut-out cards (mat.js leaf): their own depth, cut out
      if (taaState.on) { noAO.forEach((w, i) => w.visible = on[i]); taaMark(r, camera); for (const w of noAO) w.visible = false; } // what moves on its own, marked in the alpha (js/taa.js)
      r.autoClear = ac; r.setClearColor(this._cc, ca);
      atmos.uniforms.tAO.value = aoTemporal(this);
    } finally {
      scene.overrideMaterial = null; r.autoClear = ac; r.setClearColor(this._cc, ca);
      noAO.off = false; noAO.forEach((w, i) => w.visible = on[i]);
    }
  }
}
const ao = new NormalDepthPass();
composer.addPass(ao);
const ahead = []; // programs compiling in parallel, awaited together once the passes are set up
{ // the AO pass draws every mesh in its normal material: compile that now in each kind of mesh there is (plain, instanced, instanced
  // with colours), not on the frame the ball pit first comes into view
  const was = []; scene.traverse(o => { if (o.isMesh) { was.push([o, o.material]); o.material = o.material.userData?.normal || ao.normalMaterial; } });
  renderer.setRenderTarget(ao.normalRenderTarget);
  ahead.push((async () => renderer.compileAsync?.(scene, camera))()); // the materials are collected now, synchronously
  for (const [o, m] of was) if (m.userData?.normal) ahead.push((async () => renderer.compileAsync?.(o, camera))()); // and the cut-out cards as NormalDepthPass draws them: alone, no lights (another program)
  renderer.setRenderTarget(null); for (const [o, m] of was) o.material = m; // so put them back before awaiting: other modules run meanwhile and must not see the swap
}
const look = { exp: zone.exp, shaft: 0, sat: zone.sat, bloom: zone.bloom, tint: zone.tint.clone(), w: new Map([[zone, 1]]), on: false }; // on: a look (look.js) is set // w: each zone's share of the mood where you stand (player.js mood)
const shaftRT = new THREE.WebGLRenderTarget(1, 1, { format: THREE.RGFormat, type: THREE.HalfFloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: false }); // quarter-res (shaft, eyeDist)
const shaftMat = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, blending: THREE.NoBlending,
  uniforms: { tDepth: { value: ao.depthTexture }, tShadow: { value: sun.shadow.map.depthTexture }, tShadowF: { value: sun.shadow.map.depthTexture }, uPI: { value: camera.projectionMatrixInverse }, uCW: { value: camera.matrixWorld },
              uSM: { value: sun.shadow.matrix }, uSMF: { value: new THREE.Matrix4() }, uCam: { value: camera.position }, uSun: { value: sunDir }, uSunF: { value: new THREE.Vector3() },
              uShaft: { value: 0 }, uShaftG: { value: .05 }, uShaftS: { value: 0 }, uPM: { value: new THREE.Matrix4() }, uPP: { value: new THREE.Vector4() }, uPN: { value: new THREE.Vector4() }, uPR: { value: new THREE.Vector4() }, t: uTime },
  vertexShader: quadVS,
  fragmentShader: `uniform highp sampler2D tDepth, tShadow, tShadowF; uniform mat4 uPI, uCW, uSM, uPM, uSMF; uniform vec3 uCam, uSun, uSunF; uniform vec4 uPP, uPN, uPR; uniform float uShaft, uShaftG, uShaftS, t; varying vec2 vUv;
    float vn2(vec2 p) { vec2 i = floor(p), f = p - i; f *= f * (3. - 2. * f); vec4 h = fract(sin(vec4(dot(i, vec2(127.1, 311.7)), dot(i + vec2(1, 0), vec2(127.1, 311.7)), dot(i + vec2(0, 1), vec2(127.1, 311.7)), dot(i + 1., vec2(127.1, 311.7)))) * 43758.55); return mix(mix(h.x, h.y, f.x), mix(h.z, h.w, f.x), f.y); }
    float streak(vec3 p) { vec3 e1 = normalize(cross(uSun, vec3(0, 1, .01))), e2 = cross(uSun, e1); vec2 q = vec2(dot(p, e1), dot(p, e2)); float a = dot(p, uSun); // the dust lit in long soft streaks along the sun, never blobs
      float n = smoothstep(.2, .8, .6 * vn2(q * 1.1 + a * .03) + .4 * vn2(q * 2.9 - a * .06 + 7.)); return 1.9 * n * n + .1; }
    void main() {
      vec4 v = uPI * vec4(vUv * 2. - 1., texture2D(tDepth, vUv).x * 2. - 1., 1.);
      vec3 ray = (uCW * vec4(v.xyz / v.w, 1.)).xyz - uCam; float rlen = length(ray), len = min(rlen, 60.); vec3 dir = ray / max(rlen, 1e-6);
      float lit = 0., n = fract(52.9829189 * fract(dot(gl_FragCoord.xy + fract(t) * 37., vec2(.06711056, .00583715)))), tc = 1e9; vec3 o2 = uCam, d2 = dir;
      if (uPR.w > .5) { float dn = dot(dir, uPN.xyz), tt = dot(uPP.xyz - uCam, uPN.xyz) / dn; vec3 q = uCam + dir * tt - uPP.xyz; // a ray through the portal opening on screen: past the plane it goes on in the far space
        if (dn < 0. && tt > -1e-4 && tt < rlen + .01 && abs(dot(q, uPR.xyz)) < uPP.w * .5 && q.y > 0. && q.y < uPN.w) { tc = tt; o2 = (uPM * vec4(uCam, 1.)).xyz; d2 = mat3(uPM) * dir; } }
      for (int i = 0; i < 32; i++) { float x = len * (float(i) + n) / 32.; bool f = x >= tc; vec4 s = f ? uSMF * vec4(o2 + d2 * x, 1.) : uSM * vec4(uCam + dir * x, 1.);
        if (s.x > 0. && s.x < 1. && s.y > 0. && s.y < 1. && s.z < 1.) lit += (uShaftS > 0. && !f ? mix(1., streak(uCam + dir * x), uShaftS) : 1.) * step(s.z, (f ? textureLod(tShadowF, s.xy, 0.0).r : textureLod(tShadow, s.xy, 0.0).r) + .002); }
      float sh = uShaft * (lit / 32.) * len * (.003 + uShaftG * pow(max(tc < 1e9 ? dot(d2, uSunF) : dot(dir, uSun), 0.), 6.));
      gl_FragColor = vec4(sh, len, 0., 1.);
    }`,
});
const shaftQuad = new FullScreenQuad(shaftMat);
const atmos = new THREE.ShaderMaterial({ // multi-bounce AO, distance fog per zone + bilateral upsample of quarter-res sun shafts
  uniforms: { tDiffuse: { value: null }, tAO: { value: null }, tDepth: { value: ao.depthTexture }, tShaft: { value: shaftRT.texture }, uPI: { value: camera.projectionMatrixInverse }, uCW: { value: camera.matrixWorld },
              uCam: { value: camera.position }, uFog: { value: [zone.fog.clone(), zone.fog.clone(), zone.fog.clone()] }, uFogW: { value: new THREE.Vector3(1, 0, 0) }, uShaft: shaftMat.uniforms.uShaft, uShaftG: shaftMat.uniforms.uShaftG, uShaftS: shaftMat.uniforms.uShaftS, uShaftC: { value: new THREE.Vector3(1, .93, .8) } }, // uShaftG: the forward glare toward the sun (a zone's shaftG, else .05; only the shaft pass reads it)
  vertexShader: quadVS,
  fragmentShader: `uniform sampler2D tDiffuse, tAO, tShaft; uniform highp sampler2D tDepth; uniform mat4 uPI, uCW; uniform vec3 uCam, uFogW; uniform vec4 uFog[3]; uniform float uShaft, uShaftS; uniform vec3 uShaftC; varying vec2 vUv;
    void main() {
      vec3 c = texture2D(tDiffuse, vUv).rgb; float aoV = texture2D(tAO, vUv).r;
      // multi-bounce colored AO (Jimenez): applied only to well-lit surfaces so dark crevices stay deeply grounded while bright tiles/plaster bounce warmly
      float mx = max(c.r, max(c.g, c.b));
      vec3 alb = clamp(c / max(mx, 1e-4), 0., 1.) * (.45 * smoothstep(.15, .85, mx));
      vec3 aa = 2.0404 * alb - .3324, bb = -4.7951 * alb + .6417, cc = 2.7552 * alb + .6903;
      vec3 col = c * max(vec3(aoV), ((aoV * aa + bb) * aoV + cc) * aoV);
      vec4 v = uPI * vec4(vUv * 2. - 1., texture2D(tDepth, vUv).x * 2. - 1., 1.);
      vec3 ray = (uCW * vec4(v.xyz / v.w, 1.)).xyz - uCam; float len = min(length(ray), 60.);
      // near a doorway: the picture under each zone's fog, mixed by its share, so a thick dark fog lifts as a veil, never as grey;
      // mixed as square roots (about as the eye sees), or the first few percent of a bright place would light the whole dark mouth
      if (uFogW.x > .9999) {
        col = max(mix(col, uFog[0].rgb, 1. - exp(-len * uFog[0].a)), 0.);
      } else {
        vec3 c0 = col; col = vec3(0.);
        for (int i = 0; i < 3; i++) col += uFogW[i] * pow(max(mix(c0, uFog[i].rgb, 1. - exp(-len * uFog[i].a)), 0.), vec3(.7));
        col = pow(col, vec3(1. / .7));
      }
      if (uShaft > .001) {
        ivec2 sz = textureSize(tShaft, 0), mxI = sz - 1;
        vec2 sp = vUv * vec2(sz) - .5; ivec2 sc = ivec2(floor(sp + .5));
        float shSum = 0., wSum = 0., bestD = 1e9, bestS = 0., invTol = 1. / (len * .08 + .15);
        for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
          ivec2 q = clamp(sc + ivec2(x, y), ivec2(0), mxI);
          vec2 s = texelFetch(tShaft, q, 0).xy;
          float dd = abs(s.y - len), dz = dd * invTol;
          if (dd < bestD) { bestD = dd; bestS = s.x; }
          vec2 off = max(1.5 - abs(vec2(q) - sp), 0.);
          // a tent that reaches 0 at 1.5 texels, where the 3x3 window shifts: a Gaussian cut there stepped every quarter-res texel
          float w = off.x * off.y * exp(-2. * dz * dz);
          shSum += s.x * w; wSum += w;
        }
        float mk = 1.;
        if (uShaftS > 0.) { // a streaked beam (opt-in, the cenote's) is seen only against dark rock: nothing over the sky it comes from, fading toward the opening's bright rim
          float sk = 0.; for (int i = 0; i < 12; i++) { float a = float(i) * 2.39996, r = .006 + .0045 * float(i); sk += step(.99999, texture2D(tDepth, vUv + r * vec2(cos(a) * .5625, sin(a))).x); }
          mk = (1. - step(.99999, texture2D(tDepth, vUv).x)) * (1. - smoothstep(0., 6., sk)) * (1. - smoothstep(.35, 1.6, dot(col, vec3(.2126, .7152, .0722))));
        }
        col += mk * uShaftC * (wSum > 1e-4 ? shSum / wSum : bestS);
      }
      gl_FragColor = vec4(col, 1.);
    }`,
});
const atmosPass = new ShaderPass(atmos), atmosRender = atmosPass.render.bind(atmosPass);
atmosPass.render = (r, w, read, ...x) => {
  if (atmos.uniforms.uShaft.value > .001) {
    const e = seen.top, U = shaftMat.uniforms; U.uPR.value.w = e ? 1 : 0; U.tShadow.value = sun.shadow.map.depthTexture; // the map in use (a far sky's, sky.js under)
    const f = e && farSun(e.to.zone.sky || 'day', e.to.p); U.tShadowF.value = f ? f.map.depthTexture : U.tShadow.value; U.uSMF.value.copy(f ? f.matrix : sun.shadow.matrix); U.uSunF.value.copy(f ? f.dir : sunDir); // the nearest opening drawn through: its shafts marched in the far space
    if (e) { U.uPM.value.copy(e.M); U.uPP.value.set(e.p.x, e.p.y, e.p.z, e.w); U.uPN.value.set(e.n.x, e.n.y, e.n.z, e.h); U.uPR.value.set(e.r.x, e.r.y, e.r.z, 1); }
    r.setRenderTarget(shaftRT); shaftQuad.render(r);
  }
  atmosRender(r, w, msaa, ...x); }; // reads the scene picture
composer.addPass(atmosPass);
const taaPass = new TAAPass(ao.depthTexture, ao.normalRenderTarget.texture);
composer.addPass(taaPass);
const drawFrame = composer.render.bind(composer);
composer.render = dt => { const on = taaPass.enabled = taaBegin(msaa.width, msaa.height); try { drawFrame(dt); } finally { if (on) taaEnd(); } }; // the jitter, in pixels of the scene's size, holds for every draw of the frame
const afterTAA = read => taaPass.enabled ? taaPass.output : read;
const bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), .3, .85, .95);
// The blur's taps past the picture's edge read the edge pixel (clamped), so a bright thing reaching the edge was counted several times and
// flashed as it crossed it (the lift's doorways); a tap outside the picture adds nothing, as light leaving the frame
for (const m of bloom.separableBlurMaterials) for (const [k, sg] of [[1, '+'], [2, '-']]) {
  const from = `vec3 sample${k} = texture2D( colorTexture, vUv ${sg} uvOffset ).rgb;`;
  if (!m.fragmentShader.includes(from)) throw new Error("bloom: three's separable blur changed");
  m.fragmentShader = m.fragmentShader.replace(from, `vec2 u${k} = vUv ${sg} uvOffset; vec3 sample${k} = all( equal( u${k}, clamp( u${k}, 0.0, 1.0 ) ) ) ? texture2D( colorTexture, u${k} ).rgb : vec3( 0.0 );`); }
for (const rt of [bloom.renderTargetBright, ...bloom.renderTargetsHorizontal, ...bloom.renderTargetsVertical]) { rt.depthBuffer = false; rt.stencilBuffer = false; } // full-screen blur targets need no depth buffer
const combineBloom = new THREE.ShaderMaterial({
  depthTest: false, depthWrite: false, blending: THREE.NoBlending, vertexShader: quadVS,
  uniforms: { tScene: { value: null }, tDiffuse: bloom.copyUniforms.tDiffuse },
  fragmentShader: `uniform sampler2D tScene, tDiffuse; varying vec2 vUv;
    void main() {
      vec4 glow = texture2D(tDiffuse, vUv);
      vec3 color = texelFetch(tScene, ivec2(gl_FragCoord.xy), 0).rgb;
      gl_FragColor = vec4(color + glow.rgb * glow.a, 1.);
    }`,
});
let bloomOutput;
const bloomRender = bloom.render.bind(bloom);
bloom.render = (r, w, read, dt, mask) => {
  const input = afterTAA(read);
  bloomOutput = input;
  if (bloom.strength === 0 && !bloom.renderToScreen) return;
  // Bloom reads TAA's output without modifying its history. The final blend
  // combines into the composer target in place of a full-resolution copy.
  const mix = input === read ? bloom.blendMaterial : combineBloom;
  combineBloom.uniforms.tScene.value = input.texture;
  bloomRender(r, w, read, dt, mask, input, mix);
  bloomOutput = read;
};
composer.addPass(bloom);
const film = new THREE.ShaderMaterial({ // Punchy AgX + sRGB transfer (merged OutputPass), lens fringing, per-zone grade, vignette, grain, TPDF dither
  uniforms: { tDiffuse: { value: null }, toneMappingExposure: { value: 1 }, t: uTime, uTint: { value: look.tint }, uSat: { value: 1 }, uCon: { value: .4 }, uVig: { value: .7 }, uGrain: { value: .035 }, uGrainK: { value: 1 }, uCurve: { value: 0 }, uWhite: { value: 1 }, uFringe: { value: 1 } }, // uCurve: the share of the neutral curve (0 legacy); uWhite: its run to white (a zone's white)
  vertexShader: quadVS,
  fragmentShader: `uniform sampler2D tDiffuse; uniform float t, uSat, uCon, uVig, uGrain, uGrainK, uCurve, uWhite, uFringe; uniform vec3 uTint; varying vec2 vUv;
    float hash(vec3 p) { p = fract(p * .1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); } // no sine: fract(sin(dot)) at pixel coordinates in the thousands came out as a regular lattice on the GPU, and sliding it each frame made fringes that crawled over the picture
    float ign(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(.06711056, .00583715)))); }
    vec3 agxTone(vec3 x) {
      const mat3 mIn = mat3(
        0.842479062253094, 0.0423282422610123, 0.0423756549057051,
        0.0784335999999992, 0.878468636469772, 0.0784336,
        0.0792237451477643, 0.0791661274605434, 0.879142973793104);
      const mat3 mOut = mat3(
        1.19687900512017, -0.0528968517574562, -0.0529716355144438,
        -0.0980208811401368, 1.15190312990417, -0.0980434501171241,
        -0.0990297440797205, -0.0989611768448433, 1.15107367264116);
      x = max(x * (toneMappingExposure * 1.55), vec3(0.));
      x = mIn * x;
      x = clamp((log2(max(x, vec3(1e-10))) + 9.2) / 11.9, 0., 1.);
      vec3 x2 = x * x, x4 = x2 * x2;
      x = 15.5 * x4 * x2 - 40.14 * x4 * x + 31.96 * x4 - 6.868 * x2 * x + 0.4298 * x2 + 0.1191 * x - 0.00232;
      x = pow(max(x, vec3(0.)), vec3(1.05)); // Calibrated AgX: deep shadows & luminous midtones matching ACES, with AgX hue-preserving highlight rolloff
      float l = dot(x, vec3(0.2126, 0.7152, 0.0722));
      x = mix(vec3(l), x, 1.12);
      x = clamp(mOut * x, 0., 1.);
      return sRGBTransferOETF(vec4(pow(x, vec3(2.2)), 1.)).rgb;
    }
    // The neutral curve (a zone's curve: 'neutral', from feat/light-display): one tone curve on the exposed luminance, the colour scaled by it in
    // linear light, so hue and saturation are kept (a lit yellow wall compressed as much as a grey one of its brightness, not by its red channel:
    // its lobes keep their contrast). Its grey response is the legacy one's (an ACES toe under about a tenth, AgX's log shoulder, the 0.4 S-curve
    // folded in), so a grey, and bloom's threshold, mean the same under both; uCon adds an S on top (0 for such a zone). A colour whose brightest
    // channel would pass full scale moves toward the grey of its own luminance just enough to fit; from about 2.5 stops over mid grey it goes on to white along its hue.
    float tone(float m) {
      float a = clamp((m / .6 * (m / .6 + .0245786) - .000090537) / (m / .6 * (.983729 * m / .6 + .432951) + .238081), 0., 1.);
      float u = clamp((log2(max(m * 1.55, 1e-10)) + 9.2) / 11.9, 0., 1.), u2 = u * u, u4 = u2 * u2;
      float s = pow(clamp(15.5 * u4 * u2 - 40.14 * u4 * u + 31.96 * u4 - 6.868 * u2 * u + .4298 * u2 + .1191 * u - .00232, 0., 1.), 1.05);
      s = mix(sRGBTransferOETF(vec4(a)).r, sRGBTransferOETF(vec4(pow(s, 2.2))).r, smoothstep(.08, .35, m));
      s = mix(s, s * s * (3. - 2. * s), .4);
      return clamp(mix(s, s * s * (3. - 2. * s), uCon), 0., 1.);
    }
    vec3 neutralTone(vec3 x) { x = max(x, 0.);
      float m = dot(x, vec3(.2126, .7152, .0722)), s = tone(m), Ld = s <= .04045 ? s / 12.92 : pow((s + .055) / 1.055, 2.4);
      vec3 y = x * (Ld / max(m, 1e-10)); float ym = max(y.r, max(y.g, y.b));
      if (ym > 1.) y = Ld + (y - Ld) * (1. - Ld) / max(ym - Ld, 1e-6);
      return mix(sRGBTransferOETF(vec4(y, 1.)).rgb, vec3(s), uWhite * smoothstep(.78, 1., (log2(max(m * 1.55, 1e-10)) + 9.2) / 11.9)); }
    void main() { vec2 d = vUv - .5; float r = dot(d, d); vec2 o = d * r * .014 * uFringe; // uFringe: a zone's fringe (1 if not given, js/player.js)
      vec3 x = vec3(texture2D(tDiffuse, vUv - o).r, texture2D(tDiffuse, vUv).g, texture2D(tDiffuse, vUv + o).b);
      // the dark end keeps the ACES curve: under about a tenth of full brightness the AgX curve crushed the weaker channels, and dim warm rooms turned orange-red (a warm 55 35 17 came out 66 32 5)
      vec3 c;
      if (uCurve < 1.) { // the legacy curve (every zone without curve: 'neutral')
      c = mix(sRGBTransferOETF(vec4(ACESFilmicToneMapping(x), 1.)).rgb, agxTone(x), smoothstep(.08, .35, max(x.r, max(x.g, x.b)) * toneMappingExposure));
      c = clamp(mix(vec3(dot(c, vec3(.2126, .7152, .0722))), c, uSat) * uTint, 0., 1.);
      c = mix(c, c * c * (3. - 2. * c), uCon) * (1. - r * uVig); // S-curve: deeper darks, cleaner highlights
      }
      if (uCurve > 0.) { vec3 n = neutralTone(x * toneMappingExposure); n = clamp(mix(vec3(dot(n, vec3(.2126, .7152, .0722))), n, uSat) * uTint, 0., 1.) * (1. - r * uVig);
        c = uCurve < 1. ? mix(c, n, uCurve) : n; } // the hue-preserving curve, by the eye's share of zones that use it (player.js mood): no pop between them
      c += (hash(vec3(gl_FragCoord.xy, fract(t) * 1021.)) - .5) * uGrain * uGrainK; // uGrainK: a zone's grain (1 if not given, js/player.js)
      c += (ign(gl_FragCoord.xy) + ign(gl_FragCoord.xy + 37.) - 1.) / 255.;
      gl_FragColor = vec4(c, 1.); }`,
});
const filmPass = new ShaderPass(film), filmRender = filmPass.render.bind(filmPass);
filmPass.render = (r, w, read, ...x) => {
  film.uniforms.toneMappingExposure.value = r.toneMappingExposure;
  filmRender(r, w, bloom.enabled ? bloomOutput : afterTAA(read), ...x);
};
composer.addPass(filmPass);
function resize() {
  if (!innerWidth || !innerHeight) return; // hidden tab
  renderer.setPixelRatio(quality.res ? Math.min(3, quality.res / innerHeight) : Math.min(devicePixelRatio, 2) * quality.scale); // a chosen resolution (lines drawn) is taken as it is, quality's scale left out; shortcut: at most 3 times the window, raise if 8k on a small window is ever wanted
  camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight); composer.setPixelRatio(renderer.getPixelRatio()); composer.setSize(innerWidth, innerHeight);
  const rw = Math.floor(innerWidth * renderer.getPixelRatio()), rh = Math.floor(innerHeight * renderer.getPixelRatio());
  msaa.setSize(rw, rh); shaftRT.setSize(Math.max(1, Math.ceil(rw / 4)), Math.max(1, Math.ceil(rh / 4)));
}
addEventListener('resize', resize); resize();
function setQuality(q) { Object.assign(quality, q); if (msaa.samples !== quality.msaa) { msaa.samples = quality.msaa; msaa.dispose(); } resize(); } // at once: targets resized, no shader changes
{ // and every program the passes draw with, for the target each draws into: found by one frame through the composer with the
  // draws left out (passes set their defines as they render), not compiled one after another on the first frame
  // (each draw's materials collected as it is asked for: the full-screen passes share one quad and swap its material)
  const draw = renderer.render, sh0 = atmos.uniforms.uShaft.value;
  atmos.uniforms.uShaft.value = 1; // ensure quarter-res shaftMat pre-compiles during the dry-run
  renderer.render = (s, c) => { ahead.push((async () => renderer.compileAsync?.(s, c))()); };
  try { composer.render(0); } finally { renderer.render = draw; atmos.uniforms.uShaft.value = sh0; renderer.setRenderTarget(null); aoReset(); }
  try { await Promise.all(ahead); } catch (e) { console.warn('compiling ahead failed, compiling as drawn instead', e); }
}
// The warmup above only compiles. From here on all draws into this target,
// including the depth pre-pass and every portal, share a single resolve.
msaa.deferResolve = true;
performance.mark('load: passes compiled');

export { composer, ao, look, atmos, bloom, film, setQuality, pre };
