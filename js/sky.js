// The sun, the skies and switching between them.
import * as THREE from 'three';
import { Sky } from 'three/addons/objects/Sky.js';
import { renderer, scene, camera, V, sunDir, uTime, zones, inR } from './core.js';
import { skyOnly, onSun, sea, seeThrough, spots, ends } from './build.js';
import { bakingU } from './mat.js';

import './level.js';
// outside: sky, low sun through the pool hall's west windows, calm sea to the horizon
const sky = new Sky(); sky.scale.setScalar(10000); scene.add(sky);
// The far-off places get a plainer sky that can be set exactly: a gradient from horizon to zenith, a glow and disc where the sun or moon is, stars,
// and (uCl.x > 0) cumulus from a panorama baked once at load (bakeClouds, below), turned slowly about the vertical so they drift.
// One function, SKY, so still far water (mirror(), below) shows the same sky mirrored.
const domeU = { uZen: { value: V(0, 0, 0) }, uHor: { value: V(0, 0, 0) }, uGlow: { value: V(0, 0, 0) }, uSun: { value: sunDir }, uStars: { value: 0 }, uCl: { value: new THREE.Vector4(0, .99955, .9998, 9) }, tCl: { value: null }, uTime };
const SKY = `uniform vec3 uZen, uHor, uGlow, uSun; uniform float uStars, uTime; uniform vec4 uCl; uniform sampler2D tCl; // uCl: clouds on, sun disc edge (cos in, out), disc strength
  float h(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  vec3 skyCol(vec3 d) { float s = max(dot(d, uSun), 0.);
    vec3 c = mix(uHor, uZen, pow(max(d.y, 0.), .5));
    float disc = smoothstep(uCl.y, uCl.z, s);
    if (uCl.x > 0.) { // the baked clouds: azimuth across, elevation up; a degree every 4 minutes about the vertical. The gradients are taken
      // with the azimuth's wrap removed, so the mip chosen at the seam is the one chosen beside it (no line down the sky)
      vec2 uv = vec2(atan(d.x, -d.z) / 6.2831853 + .5 + uTime * 1.157e-5, asin(clamp(d.y, 0., 1.)) / 1.5707963), gx = dFdx(uv), gy = dFdy(uv);
      gx.x -= floor(gx.x + .5); gy.x -= floor(gy.x + .5); float ce = sqrt(max(1. - d.y * d.y, 0.)); gx.x *= ce; gy.x *= ce; // a texel across is cos(elevation) as wide: near the zenith the azimuth's gradient alone would pick a blurred mip
      vec4 cl = textureGrad(tCl, uv, gx, gy) * step(0., d.y); c = c * (1. - cl.a) + cl.rgb; disc *= 1. - cl.a; }
    c += uGlow * (.22 * pow(s, 5.) + .5 * pow(s, 60.) + uCl.w * disc + (uCl.x > 0. ? 2. * pow(s, 900.) : 0.)); // a cloudy sky's sun: a tighter glare round a smaller disc
    vec2 g = d.xz / (abs(d.y) + .35) * 70., f = fract(g) - .5; float k = h(floor(g));
    c += uStars * step(.93, k) * smoothstep(.09, 0., length(f + (vec2(h(floor(g) + 3.), h(floor(g) + 5.)) - .5) * .7)) * (k - .9) * 30. * smoothstep(0., .15, d.y);
    return c; }`;
// The clouds of a sky with a cloud entry, baked once into a CW x CH half-float panorama (azimuth across, elevation 0..90 deg up; premultiplied
// colour and cover) by a volumetric march: a layer from 1.5 km with heaps up to 3 km tall over it, their height from a coverage field of three
// sizes (big heaps, more middling ones, small ones far off, wide clear gaps), rounded tops eaten by layered noise and a cellular term (cauliflower
// rims), flat bases; each step lit by a short march toward the sun (lit sides, grey bases), a forward-scattering phase (silver edges near the sun)
// and sky light by height, then hazed by distance. No heap stands on the sun's line, so the disc stays clear. Drawn in strips (each a short GPU job).
// 4096 x 1024 RGBA half float with mips: 43 MB.
const CW = 4096, CH = 1024;
const BAKE = `uniform vec3 uSun, uGlow, uHor, uZen; uniform float uCov, uY0;
  float h3(vec3 p) { p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
  float n3(vec3 x) { vec3 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f);
    return mix(mix(mix(h3(i), h3(i + vec3(1., 0., 0.)), f.x), mix(h3(i + vec3(0., 1., 0.)), h3(i + vec3(1., 1., 0.)), f.x), f.y),
               mix(mix(h3(i + vec3(0., 0., 1.)), h3(i + vec3(1., 0., 1.)), f.x), mix(h3(i + vec3(0., 1., 1.)), h3(i + 1.), f.x), f.y), f.z); }
  float fbm(vec3 p) { float a = 0., k = .5; for (int i = 0; i < 4; i++) { a += k * n3(p); p = p * 2.03 + vec3(1.7, 9.2, 3.1); k *= .5; } return a / .9375; }
  float cell(vec3 p) { vec3 i = floor(p), f = fract(p), s = step(.5, f) - 1.; float d = 1.; // the nearest of the 8 cells round the nearer corner (enough for this use, a third of 27)
    for (int z = 0; z < 2; z++) for (int y = 0; y < 2; y++) for (int x = 0; x < 2; x++) { vec3 o = s + vec3(x, y, z), r = o + vec3(h3(i + o), h3(i + o + 19.1), h3(i + o + 47.3)) - f; d = min(d, dot(r, r)); }
    return sqrt(d); }
  const float B = 1.5, HM = 2.6;
  float dens(vec3 p, bool fine, out float hh) { // a cumulus field: where the base shape (cells and noise, heaps of every size) clears a threshold that the
    // coverage lowers and height raises, so only the dense cores reach high (rounded tops) and every heap starts at one height (a flat base)
    hh = (p.y - B) / HM; if (hh < 0. || hh > 1.) return 0.;
    float c = smoothstep(.34, .66, n3(vec3(p.xz * .1, 0.))) * (.55 + uCov) // cloudy country and wide clear gaps
            - .5 * smoothstep(.36 * p.y, .14 * p.y, length(p.xz - uSun.xz / uSun.y * p.y)); // nothing on the sun's line
    if (c <= 0.) return 0.;
    float g = c * smoothstep(0., .06, hh) * smoothstep(1., .45, hh), b = .62 * (1. - cell(p * .85)) + .38 * fbm(p * .5);
    float d = clamp((b - 1. + g) / max(g, .01), 0., 1.);
    if (fine) { float e = .5 * fbm(p * 3.6) + .5 * (1. - cell(p * 6.5)); d = clamp((d - .45 * (1. - e) * (.6 + hh)) * 3., 0., 1.); } // billows: cauliflower
    else d = clamp((d - .35) * 1.5, 0., 1.);
    return d; }
  float hg(float m, float g) { return (1. - g * g) / pow(1. + g * g - 2. * g * m, 1.5); }
  void main() {
    vec2 uv = vec2(gl_FragCoord.x / ${CW}., gl_FragCoord.y / ${CH}.); float az = (uv.x - .5) * 6.2831853, el = max(uv.y * 1.5707963, .004);
    vec3 d = vec3(sin(az) * cos(el), sin(el), -cos(az) * cos(el));
    float t0 = B / d.y, t1 = min((B + HM) / d.y, t0 + 24.), dt = (t1 - t0) / 160., T = 1., tw = 0., m = dot(d, uSun), P = .65 * hg(m, .6) + .35 * hg(m, -.15);
    vec3 col = vec3(0.), sunC = uGlow * 1.35;
    float ig = fract(52.9829 * fract(dot(gl_FragCoord.xy, vec2(.06711, .00584)))), t = t0 + dt * ig; // a jittered start (interleaved gradient noise): no terraces
    for (int i = 0; i < 160; i++) { vec3 p = d * t; float hh, q, k = dens(p, true, hh);
      if (k > 0.) { float od = 0., l0 = 0.; // optical depth toward the sun: short fine steps first (the billows shade each other: cauliflower), then long soft ones
        for (int j = 0; j < 7; j++) { float l1 = .04 * pow(1.75, float(j)) * (1. + .5 * ig); od += dens(p + uSun * (l0 + l1) * .5, j < 1, q) * (l1 - l0); l0 = l1; }
        float a = 1. - exp(-9. * k * dt), Tl = exp(-od * 4.);
        vec3 amb = mix(uHor * vec3(.38, .4, .46), uZen * .35 + uHor * .55, hh); // grey-blue in the bases, sky-lit on top
        col += T * a * (sunC * Tl * (P + .25) + amb); tw += T * a * t; T *= 1. - a; if (T < .02) break; }
      t += dt; }
    float A = 1. - T, hz = 1. - exp(-(A > 0. ? tw / A : t0) / 70.); col = mix(col, uHor * 1.02 * A, .8 * hz); // aerial haze with distance
    gl_FragColor = vec4(col, A); }`;
function bakeClouds(s) {
  const rt = new THREE.WebGLRenderTarget(CW, CH, { type: THREE.HalfFloatType, depthBuffer: false, wrapS: THREE.RepeatWrapping, minFilter: THREE.LinearMipmapLinearFilter, generateMipmaps: false });
  const raw = new THREE.WebGLRenderTarget(CW, CH, { type: THREE.HalfFloatType, depthBuffer: false }); // the march, before the 3x3 that takes out its jitter
  const u = { uSun: { value: V(...s.dir).normalize() }, uGlow: { value: V(...s.sky[2]) }, uHor: { value: V(...s.sky[1]) }, uZen: { value: V(...s.sky[0]) }, uCov: { value: s.sky[4][0] }, uY0: { value: 0 } };
  const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: u, vertexShader: 'void main() { gl_Position = vec4(position.xy, 0., 1.); }', fragmentShader: BAKE, depthTest: false, depthWrite: false }));
  const sc = new THREE.Scene(), was = renderer.getRenderTarget(), gl = renderer.getContext(), px = new Uint8Array(4), S = 16;
  // The march's start is jittered per texel by interleaved gradient noise, whose every 3x3 block holds the whole spread of offsets: the
  // mean of each 3x3 (f) is the smooth integral. Left in, the panorama's texels magnified by the zoom showed the jitter as a woven grid.
  const f = new THREE.Mesh(q.geometry, new THREE.ShaderMaterial({ uniforms: { t: { value: raw.texture } }, vertexShader: q.material.vertexShader, depthTest: false, depthWrite: false,
    fragmentShader: `uniform sampler2D t; void main() { ivec2 p = ivec2(gl_FragCoord.xy); vec4 s = vec4(0.);
      for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) s += texelFetch(t, ivec2((p.x + x + ${CW}) % ${CW}, clamp(p.y + y, 0, ${CH - 1})), 0);
      gl_FragColor = s / 9.; }` })), fs = new THREE.Scene(); f.frustumCulled = false; fs.add(f);
  q.frustumCulled = false; sc.add(q); const oc = new THREE.OrthographicCamera(); renderer.compile(sc, oc); renderer.compile(fs, oc); const t = performance.now(); // the march alone timed, not its compile
  for (let i = 0; i < S; i++) { // strips, each its own draw: no one GPU job long enough to trip the driver's watchdog
    raw.scissorTest = true; raw.scissor.set(0, i * CH / S, CW, CH / S); renderer.setRenderTarget(raw); renderer.render(sc, oc); }
  rt.texture.generateMipmaps = true; renderer.setRenderTarget(rt); renderer.render(fs, oc);
  renderer.setRenderTarget(was); raw.dispose(); f.material.dispose(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); // wait for it, to time it
  performance.measure('load: clouds baked', { start: t }); q.geometry.dispose(); q.material.dispose();
  return rt.texture;
}
const dome = new THREE.Mesh(new THREE.SphereGeometry(4000, 32, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: domeU,
  vertexShader: 'varying vec3 vD; void main() { vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
  fragmentShader: `varying vec3 vD; ${SKY}
    void main() { gl_FragColor = vec4(skyCol(normalize(vD)), 1.); }` }));
// Still far water out to the horizon (a place's skyOnly mesh with userData.mirror = its deep colour): the sky above mirrored with
// Fresnel over that colour, so it meets a still pool's own mirror with no seam. Nothing but sky is reflected: keep it clear of things to reflect.
const mirror = deep => new THREE.ShaderMaterial({ uniforms: { ...domeU, uDeep: { value: V(...deep) } },
  vertexShader: 'varying vec3 vW; void main() { vW = (modelMatrix * vec4(position, 1.)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.); }',
  fragmentShader: `varying vec3 vW; uniform vec3 uDeep; ${SKY}
    void main() { vec3 v = normalize(vW - cameraPosition); float F = .02 + .98 * pow(1. - abs(v.y), 16.); // steeper than Schlick's 5: matched on screen to the pools' own blend of light from below and mirror at the weir
      gl_FragColor = vec4(mix(uDeep, skyCol(reflect(v, vec3(0., 1., 0.))), F), 1.); }` });
for (const o of Object.values(skyOnly).flat()) if (o.userData.mirror) o.material = mirror(o.userData.mirror);
dome.frustumCulled = false; dome.renderOrder = -1; scene.add(dome);
dome.onBeforeRender = (r, sc, c) => { dome.position.setFromMatrixPosition(c.matrixWorld); dome.updateMatrixWorld(); }; // always centred on whoever is looking
Object.assign(sky.material.uniforms.sunPosition.value, V(-1, .5, -.32).normalize()); sky.material.uniforms.turbidity.value = 2; sky.material.uniforms.rayleigh.value = 3.5;
sky.material.uniforms.mieCoefficient.value = .004; sky.material.uniforms.mieDirectionalG.value = .85;
const sun = new THREE.DirectionalLight(0xfff0dc, 15);
sun.castShadow = true; sun.shadow.mapSize.set(4096, 8192); sun.shadow.bias = 0; sun.shadow.normalBias = .03; sun.shadow.autoUpdate = false;
// No depth bias: casters draw their back faces, so a lit face is a wall's thickness in front of its own shadow and needs none, while
// any bias (-.0004 was 3.6 cm at far 90) let the sun past the end of a wall into the inside corner it makes: a bright sliver up the joint.
scene.add(sun, sun.target);
for (const f of onSun) f(sun); // things built before the sun that use its shadow map (the field's grass)
// The far-off places each have their own sky. There is one sun and one shadow map: on crossing into one (setSky)
// the sun is turned, recoloured and its shadows aimed at that place; seen through a portal, a place is drawn under its own (under(), below).
const skies = { // sun direction, strength, colour; middle and half-size of the ground its shadows cover; sky: its zenith, horizon and sun-glow colours and how many stars (none: the pool hall's own sky); show: things only this sky has
  day: { dir: [-1, .5, -.32], light: 15, color: 0xfff0dc, at: [0, -12], r: [15, 10.5], show: [sea, sky] },
  hill: { dir: [-.55, .42, .72], light: 14, color: 0xfff0dc, at: [4, 712], r: [72, 36], sky: [[.3, .62, 1.75], [1.25, 1.6, 2.1], [1.6, 1.45, 1.2], 0], show: [dome, ...skyOnly.hill] },
  dusk: { dir: [.8, .1, .55], light: 9, color: 0xffb27a, at: [695, 650], r: [60, 16], sky: [[.3, .32, .85], [2.3, 1.05, .7], [3, 1.5, .7], .25], show: [dome, ...skyOnly.dusk] },
  lido: { dir: [.22, .5, -.68], light: 15, color: 0xffeed2, at: [-1376, -1382], r: [34, 30], sky: [[.04, .17, .95], [.55, .78, 1.15], [1.9, 1.7, 1.4], 0, [.5, .9999, .99996, 18]], show: [dome, ...skyOnly.lido] }, // the open pool court: high sun, deep blue, cumulus
  courts: { dir: [-.86, -.2, -.5], light: 0, color: 0x8090c0, at: [1408, -1420], r: [36, 28], sky: [[.008, .04, .26], [.07, .1, .3], [2.4, .95, .3], .35, [0, .99955, .9998, 0]], show: [dome, ...skyOnly.courts] }, // the floodlit courts at blue hour: the sun just under the west horizon (no sunlight, its afterglow a band), deep blue overhead, the first stars
  lounge: { dir: [3, 3.94, -2], light: 22, color: 0xffd8a4, at: [1409.9, 1409.7], r: [20, 20], sky: [[.2, .4, 1.1], [.8, .92, 1.15], [1.7, 1.4, 1], 0], show: [dome, ...skyOnly.lounge] }, // the sunken lounge: a high warm sun straight down its oculus; its map covers the room (outside counts as shade), its texels about a real sun's penumbra
  night: { dir: [.4, .45, -.6], light: 1.3, color: 0x9db4ff, at: [712, 15], r: [46, 30], sky: [[.004, .007, .018], [.02, .03, .06], [.5, .55, .7], 1], show: [dome, ...skyOnly.night] },
};
// Optional enclosed reference room: its own native sun/shadow volume and sky.
// No changes to the ordinary skies or their shadow coverage.
if (zones.prism) skies.prism = { dir: [.34, .28, -1], light: 22, color: 0xfff3df,
  at: [2400, 2404], r: [11, 9], sky: [[1.35, 2., 2.4], [3.5, 3.4, 2.9], [2., 1.9, 1.6], 0], show: [dome, ...skyOnly.prism] };
// Every place is drawn only under its own sky, in every pass (main, AO, pond pictures, shadow maps, bakes): a mesh in a material
// of zones of one sky (P(), a zone's mats), or else reaching only into boxes of zones of one sky, is hidden under the others.
// Looked up at every switch, so things made later (physics.js) are included. The show lists above and the ponds (their own seen-from lists) are left alone.
const matSky = new Map(), ownSky = new WeakMap(), bb = new THREE.Box3();
for (const z of Object.values(zones)) for (const m of z.mats) matSky.set(m, matSky.has(m) && matSky.get(m) !== (z.sky || 'day') ? null : z.sky || 'day');
function skyOfMesh(o) {
  if (!ownSky.has(o)) {
    let k = matSky.get(Array.isArray(o.material) ? o.material[0] : o.material); // a loose thing's mesh has a list (play.js partsMesh) and stands at the origin until physics.js places it: its box would name the wrong sky
    if (k === undefined) { k = null; bb.setFromObject(o);
      if (!bb.isEmpty()) for (const z of Object.values(zones)) { const [x1, z1, x2, z2] = z.box;
        if (bb.max.x > x1 && bb.min.x < x2 && bb.max.z > z1 && bb.min.z < z2) { if (k === null) k = z.sky || 'day'; else if (k !== (z.sky || 'day')) { k = false; break; } } } }
    ownSky.set(o, k || null);
  }
  return ownSky.get(o);
}
let skyNow; const own = {}; // own: each sky's meshes (skyOfMesh), as found at the last switch
const rawShadows = renderer.shadowMap.render; // three's own (physics.js wraps it later with its caches, for the sun's one map)
// Where sky k's shadow map is aimed for an eye at p: a place's own ground where one asks for it (build.js spots: the glasshouse, whose glazing bars
// want 7 mm texels), else the sky's at/r. aimed: the spot the sun is aimed by now (null: the sky's own)
const spotOf = (k, p) => p && spots.find(q => q[0] === k && inR(p.x, p.z, q[1], q[2], q[3], q[4])) || null; let aimed = null;
function aim(k, o = null) { // the sun, its shadow camera and the dome as sky k has them (o: a spot of k's)
  const s = skies[k], at = o ? o[5] : s.at, r = o ? o[6] : s.r, d = Math.max(40, 1.6 * r[0]); aimed = o;
  sunDir.set(...s.dir).normalize();
  if (s.sky) { const v = dome.material.uniforms; v.uZen.value.set(...s.sky[0]); v.uHor.value.set(...s.sky[1]); v.uGlow.value.set(...s.sky[2]); v.uStars.value = s.sky[3]; v.uCl.value.set(...(s.sky[4] || [0, .99955, .9998, 9])); v.tCl.value = s.clouds || null; }
  sun.color.set(s.color); sun.position.copy(sunDir).multiplyScalar(d).add(sun.target.position.set(at[0], 2, at[1]));
  Object.assign(sun.shadow.camera, { left: -r[0], right: r[0], top: r[1], bottom: -r[1], near: 1, far: Math.max(90, 2.2 * d) }); sun.shadow.camera.updateProjectionMatrix();
}
// A sky's clouds are baked the first time it is the live sky or a zone with a portal onto it is entered (about .5-.9 s at 2560 wide on this GPU,
// too long for every load): the step through a doorway hides the hitch, where the first frame the far door is in view would show it; under() bakes
// any still missing (a teleport). The load's probe bakes (bakingU) see a sky without them.
const cloud = k => { if (!bakingU.value && skies[k]?.sky?.[4] && !skies[k].clouds) { skies[k].clouds = bakeClouds(skies[k]); if (k === skyNow) aim(k, aimed); } };
function setSky(k, p = camera.position, z = null) { // p: the eye it is for (a spot's ground); z: the zone entered (its portals' far skies baked now)
  const o = spotOf(k, p); cloud(k); if (z) for (const e of ends) if (e.zone === z && e.to?.zone) cloud(e.to.zone.sky);
  if (k === skyNow) { if (o !== aimed) { aim(k, o); sun.shadow.needsUpdate = renderer.shadowMap.needsUpdate = true; } return; } // the same sky, another spot of it: aimed there and drawn again
  const old = skyNow, was = aimed, sh = sun.shadow; skyNow = cur = k; const s = skies[k];
  aim(k, o); sun.intensity = sun.userData.light = s.light;
  const far = fars[fk(k, o)];
  if (far?.full && far.map && sh.map) { // crossing into the far sky: its map is drawn already (whole: from the plane an opening shows everything), and this side's becomes the far one (a swap, no redraw)
    [sh.map, far.map] = [far.map, sh.map]; [sh.drawn, far.drawn] = [far.drawn, sh.drawn]; _m.copy(sh.matrix); sh.matrix.copy(far.matrix); far.matrix.copy(_m); delete fars[fk(k, o)]; fars[fk(old, was)] = Object.assign(far, { k: old, o: was, rect: [0, 0, FULL.x, FULL.y] });
    sun.updateMatrixWorld(); sun.target.updateMatrixWorld(); sh.updateMatrices(sun); // its camera as it drew that map (physics.js boxes the loose things by it)
    sh.loose = renderer.shadowMap.needsUpdate = true; // the loose things that moved since it was drawn (physics.js, by its record)
  } else { if (far) drop(far); sh.needsUpdate = renderer.shadowMap.needsUpdate = true; } // sky k's far map, not whole, is drawn again when next needed
  for (const q of Object.values(skies)) for (const o of q.show) o.visible = false;
  for (const o of s.show) o.visible = true;
  const listed = new Set(Object.values(skies).flatMap(q => q.show)); for (const q in skies) own[q] = [];
  scene.traverse(o => {
    if (o.isMesh && !listed.has(o) && !o.material.uniforms?.tMirror) { const m = skyOfMesh(o); if (m) { o.visible = m === k; own[m]?.push(o); } }
    if (o.isSpotLight && o.castShadow) o.shadow.needsUpdate = true; // a lamp's shadow drawn under the other sky lacks this one's things: draw it again
  });
}
// A place under another sky seen through a portal (portals.js): under(k) puts the sun, the dome, what only sky k shows and the sun's shadow map
// as they are under sky k, and returns the way back; nested (a picture inside a picture) it goes from whatever sky is put now (cur), back
// to this side's too. Sky k's shadow map is a second one of the same size, drawn once when first needed and swapped in when you cross to
// it (setSky), so a far place is lit and shadowed exactly as it is when you stand in it. It covers only the part of sky k's ground that the
// opening can show from the eye (`need`), on the whole map's own texel grid, so its shadows are the same to the texel and it is small unless
// you stand close to the opening (whole, 128 MB colour + 128 MB depth, only near its plane); it is drawn again when the eye needs more than
// it holds, or under a quarter of it. Unused for FREE ms (its opening out of sight), it is let go. One such map per far sky and spot (fars: two openings onto the dusk, the glasshouse's and the terrace's, are seen from the hotel hallway at once, and one map between them was drawn again for each, four times a frame): the field
// shows the hotel's day and the court's dusk, and a picture nested three skies deep (hotel, field, court) must not drop the map its outer one is using.
// shortcut: a loose thing moving under the far sky while you look in from here is not redrawn in that map (it is on crossing); redraw on its shadow ask if one ever rolls there.
const fars = {}, fk = (k, o) => o ? k + '@' + spots.indexOf(o) : k, farOf = (k, o) => fars[fk(k, o)] ||= { k, o, map: null, matrix: new THREE.Matrix4(), drawn: null, t: 0, rect: null, full: false }; let draws = 0; const near = { map: null, matrix: new THREE.Matrix4(), o: null }, _m = new THREE.Matrix4(), FREE = 1000;
const FULL = sun.shadow.mapSize.clone(), PAD = 16, SLACK = 64, _q = new THREE.Vector3(), _c = new THREE.Vector3(), _dd = new THREE.Vector3(), _fw = new THREE.Vector3(); // PAD: texels round what is sampled (the 16-tap filter, normal bias); SLACK: more drawn, so a walking eye does not redraw every frame
const drop = far => { far.map?.dispose(); far.map = far.drawn = far.rect = null; far.full = false; };
const farSize = far => far.rect ? [far.rect[2] - far.rect[0], far.rect[3] - far.rect[1]] : [0, 0]; // texels; its memory is 8 bytes a texel (RGBA colour, 32-bit depth)
function need(v, f, deep = Infinity) { // the texel rect [x1, y1, x2, y2] of the whole map (as aim() just set it) that f's opening, seen from v, can show: rays from the eye
  if (!v || !f) return [0, 0, FULL.x, FULL.y]; // through its side edges (at eye height too), each to the ground (1 m under the end), 30 m above it, the depth seen through it (deep, portals.js) or 400 m, boxed in the sun's view and clipped to the whole
  const c = sun.shadow.camera; sun.updateMatrixWorld(); sun.target.updateMatrixWorld(); c.position.setFromMatrixPosition(sun.matrixWorld); c.lookAt(_q.setFromMatrixPosition(sun.target.matrixWorld)); c.updateMatrixWorld();
  const E = v.position, tx = FULL.x / (c.right - c.left), ty = FULL.y / (c.top - c.bottom), F = _fw.set(0, 0, -1).transformDirection(v.matrixWorld); let x1 = 1e9, y1 = 1e9, x2 = -1e9, y2 = -1e9;
  const add = p => { _q.copy(p).applyMatrix4(c.matrixWorldInverse); const u = (_q.x - c.left) * tx, w = (_q.y - c.bottom) * ty; x1 = Math.min(x1, u); x2 = Math.max(x2, u); y1 = Math.min(y1, w); y2 = Math.max(y2, w); };
  for (const a of [-.5, .5]) for (const y of [0, .25, .5, .75, 1, Math.min(1, Math.max(0, (E.y - f.p.y) / f.h))]) {
    _c.copy(f.p).addScaledVector(f.r, a * f.w); _c.y += y * f.h; add(_c); const d = _dd.copy(_c).sub(E).normalize(), df = d.dot(F);
    let s = 400; if (df > 1e-3 && deep < Infinity) s = Math.min(s, Math.max(0, (deep - _q.copy(_c).sub(E).dot(F)) / df));
    if (d.y < -1e-4) s = Math.min(s, (_c.y - f.p.y + 1) / -d.y); else if (d.y > 1e-4) s = Math.min(s, (f.p.y + 30 - _c.y) / d.y);
    add(_c.addScaledVector(d, s)); }
  x1 = Math.max(0, Math.floor(x1) - PAD); y1 = Math.max(0, Math.floor(y1) - PAD); x2 = Math.min(FULL.x, Math.ceil(x2) + PAD); y2 = Math.min(FULL.y, Math.ceil(y2) + PAD);
  return x2 > x1 && y2 > y1 ? [x1, y1, x2, y2] : [0, 0, 1, 1]; // nothing of its ground shows: one texel, and every point seen lies outside it (lit, as outside the whole map)
}
// Every opening onto another sky casts in its own sky's sun map, near (where you stand) and far (seen through) alike: a block over it, 2 to 32 cm
// on the far side of its plane. The sun from there comes from where the other place really is (the lido's deck lit through the hallway's door,
// a leaf just past the plane flaring as it swung). Writing nothing, added to the scene only while a sun map of that sky is drawn, so both
// maps hold the same casters and one is swapped in for the other on crossing. Both sides cast (by default only back faces, 2 cm off a leaf).
const seals = {}, sealsOf = k => seals[k] ||= ends.filter(e => (e.zone?.sky || 'day') === k && e.to?.zone && (e.to.zone.sky || 'day') !== k).map(e => { const q = Object.assign(new THREE.Mesh(sealGeo, sealMat), { castShadow: true, matrixAutoUpdate: false, matrixWorldAutoUpdate: false, frustumCulled: false });
  q.matrixWorld.compose(_c.copy(e.p).addScaledVector(e.n, -.17).setY(e.p.y + e.h / 2), _sq.setFromAxisAngle(_up, e.ry), _c2.set(e.w + .1, e.h + .1, .3)); return q; }); // world matrix by hand: the far draw runs with the scene's world update off
const sealGeo = new THREE.BoxGeometry(1, 1, 1), sealMat = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, shadowSide: THREE.DoubleSide });
const _sq = new THREE.Quaternion(), _up = new THREE.Vector3(0, 1, 0), _c2 = new THREE.Vector3();
const sunShadows = function (ls, sc, cam) { const q = sc === scene && ls.includes(sun) ? sealsOf(cur) : []; if (q.length) sc.add(...q); try { rawShadows.call(this, ls, sc, cam); } finally { if (q.length) sc.remove(...q); } };
renderer.shadowMap.render = sunShadows; // physics.js wraps this one
let cur, depth = 0; const back = []; // cur: the sky put now; back: each nesting level's way back
// three draws a shadow map only inside a render() (its programs need the render state): the far one is drawn by the one empty mesh of a scene of its own, as it is drawn
const kick = new THREE.Scene(), km = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(9), 3)), new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, depthTest: false }));
km.frustumCulled = false; kick.add(km); km.onBeforeRender = () => { const m = camera.layers.mask; camera.layers.enableAll(); // three culls casters by the viewing camera's layers (build.js wraps its
  renderer.shadowMap.needsUpdate = true; // three's pass over the stand-ins (below) cleared it
  try { sunShadows.call(renderer.shadowMap, [sun], scene, camera); } finally { camera.layers.mask = m; } };                  // usual draw for this; this one is three's own)
// Stand-ins for the scene's lights in that scene, the same kinds and counts (three passes over them: their shadows neither auto nor asked), so
// the far map's casters key to the depth programs the near map's draw compiled at load; with no lights they keyed apart and compiled on first sight
const stand = new Map(), standIn = () => { scene.traverse(o => { if (!o.isLight || stand.has(o)) return; const p = new o.constructor(); p.castShadow = o.castShadow; p.map = o.map ?? null;
  if (p.shadow) p.shadow.autoUpdate = p.shadow.needsUpdate = false; stand.set(o, p); kick.add(p); });
  for (const [o, p] of stand) { let v = !!o.parent; for (let q = o; q && v; q = q.parent) v = q.visible; p.visible = v; } };
function shown(k) { // what sky k shows visible, what the one put now shows hidden (also for a lamp's shadow map under its place's sky, physics.js); returns the way back
  if (!k || k === cur || !skies[k]) return null;
  const off = seeThrough.off ? new Set(seeThrough) : null, vis = [], swap = (o, v) => { if (o.visible !== v && !(v && off?.has(o))) { vis.push(o); o.visible = v; } }; // off: the AO pass hides these (post.js); a far picture in it keeps them hidden (sky k's clouds and grass took AO: dark grain on the sky seen through)
  for (const q of Object.values(skies)) for (const o of q.show) swap(o, false);
  for (const o of skies[k].show) swap(o, true);
  for (const o of own[cur] || []) swap(o, false); for (const o of own[k] || []) swap(o, true);
  return () => { for (const o of vis) o.visible = !o.visible; };
}
function under(k, v, f, deep) { // v, f, deep: the eye taken through, the far end it looks out of and how deep it sees (none: the whole map)
  if (!k || k === cur || !skies[k]) return null;
  cloud(k); const s = sun.shadow, SM = renderer.shadowMap, b = back[depth] ||= { m: new THREE.Matrix4() };
  Object.assign(b, { k: cur, o: aimed, i: sun.intensity, l: sun.userData.light, map: s.map, nu: s.needsUpdate, up: SM.needsUpdate, unshow: shown(k) }); (b.size ||= new THREE.Vector2()).copy(s.mapSize); b.m.copy(s.matrix); depth++;
  if (cur === skyNow) { near.map = s.map; near.matrix.copy(s.matrix); near.o = aimed; }
  const o = k === skyNow ? near.o : spotOf(k, v?.position); aim(k, o); cur = k; sun.intensity = skies[k].light * (b.l ? b.i / b.l : 1); sun.userData.light = skies[k].light; sun.updateMatrixWorld(); sun.target.updateMatrixWorld();
  if (k === skyNow) { s.map = near.map; s.matrix.copy(near.matrix); s.mapSize.copy(FULL); } // back to this side's, inside a far picture
  else { const far = farOf(k, o); far.t = performance.now(); const n = need(v, f, deep), R = far.rect, area = q => (q[2] - q[0]) * (q[3] - q[1]);
    if (!far.map || far.f !== f || !(n[0] >= R[0] && n[1] >= R[1] && n[2] <= R[2] && n[3] <= R[3]) || 4 * area(n) < area(R)) { // drawn afresh: another sky, more needed than it holds, or far less
      drop(far); const c = s.camera, tx = (c.right - c.left) / FULL.x, ty = (c.top - c.bottom) / FULL.y, L = c.left, Bo = c.bottom;
      const q = area(n) <= 1 ? n : [Math.max(0, n[0] - SLACK), Math.max(0, n[1] - SLACK), Math.min(FULL.x, n[2] + SLACK), Math.min(FULL.y, n[3] + SLACK)];
      Object.assign(c, { left: L + q[0] * tx, right: L + q[2] * tx, bottom: Bo + q[1] * ty, top: Bo + q[3] * ty }); c.updateProjectionMatrix(); s.mapSize.set(q[2] - q[0], q[3] - q[1]); // the same texels, fewer of them
      s.map = null; s.needsUpdate = SM.needsUpdate = true; // three makes it at that size
      const ac = renderer.autoClear, cp = renderer.clippingPlanes; renderer.autoClear = false; renderer.clippingPlanes = []; // three's own shadow pass turns clipping off; this draw is not in it: the portal's clip plane (core.js), taken in the eye's space, cut every caster away
      standIn(); try { renderer.render(kick, camera); } finally { renderer.autoClear = ac; renderer.clippingPlanes = cp; }
      Object.assign(far, { f, map: s.map, rect: q, full: q[2] - q[0] >= FULL.x && q[3] - q[1] >= FULL.y, drawn: s.record?.() }); far.matrix.copy(s.matrix); draws++; }
    s.map = far.map; s.matrix.copy(far.matrix); s.mapSize.set(...farSize(far)); }
  s.needsUpdate = false; SM.needsUpdate = false; // nothing is drawn into a shadow map under another sky than this side's
  return () => { depth--; b.unshow?.(); cur = b.k; aim(b.k, b.o); sun.intensity = b.i; sun.userData.light = b.l; sun.updateMatrixWorld(); sun.target.updateMatrixWorld(); s.updateMatrices(sun); // its camera back on this sun (a far draw left it on that one: physics.js reshade asked nothing for a ball rolling in the field)
    s.map = b.map; s.matrix.copy(b.m); s.mapSize.copy(b.size); s.needsUpdate = b.nu; SM.needsUpdate = b.up; };
}
setInterval(() => { for (const far of Object.values(fars)) if (far.map && !depth && performance.now() - far.t > FREE) drop(far); }, 250); // the far map, unused a while (its opening out of sight), let go
setSky('day');

const farSun = k => { const m = k === cur ? null : k === skyNow ? near : Object.values(fars).find(q => q.k === k && q.map) || null; return m && { map: m.map, matrix: m.matrix, dir: _d.set(...skies[k].dir).normalize() }; }, _d = new THREE.Vector3(); // sky k's sun and shadow map if not the one put now (post.js: shafts past an opening onto another sky; this side's, from inside dev.under)
const farMap = () => ({ maps: Object.values(fars).filter(q => q.map).map(q => ({ k: q.k, rect: q.rect, size: farSize(q), MB: farSize(q)[0] * farSize(q)[1] * 8 / 2 ** 20 })), draws }); // tools: the far skies' maps now
export { sky, dome, sun, skies, skyNow, setSky, under, shown, farSun, farMap };
