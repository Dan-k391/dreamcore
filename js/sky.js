// The sun, the skies and switching between them.
import * as THREE from 'three';
import { Sky } from 'three/addons/objects/Sky.js';
import { renderer, scene, camera, V, sunDir, uTime, zones } from './core.js';
import { skyOnly, onSun, sea } from './build.js';

import './level.js';
// outside: sky, low sun through the pool hall's west windows, calm sea to the horizon
const sky = new Sky(); sky.scale.setScalar(10000); scene.add(sky);
// The far-off places get a plainer sky that can be set exactly: a gradient from horizon to zenith, a glow and disc where the sun or moon is, stars,
// and (uCl.x > 0) drifting cumulus on a flat layer overhead. One function, SKY, so still far water (mirror(), below) shows the same sky mirrored.
const domeU = { uZen: { value: V(0, 0, 0) }, uHor: { value: V(0, 0, 0) }, uGlow: { value: V(0, 0, 0) }, uSun: { value: sunDir }, uStars: { value: 0 }, uCl: { value: new THREE.Vector4(0, .99955, .9998, 9) }, uTime };
const SKY = `uniform vec3 uZen, uHor, uGlow, uSun; uniform float uStars, uTime; uniform vec4 uCl; // uCl: cloud cover, sun disc edge (cos in, out), disc strength
  float h(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float vn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1., 0.)), f.x), mix(h(i + vec2(0., 1.)), h(i + 1.), f.x), f.y); }
  float fbm(vec2 p) { float a = 0., k = .5; for (int i = 0; i < 4; i++) { a += k * vn(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p + 3.1; k *= .5; } return a; }
  float heap(vec2 p) { return .3 * smoothstep(1. - uCl.x, 1.22 - uCl.x, vn(p * .75) * .7 + vn(p * 1.9 + 9.) * .3); } // a cumulus's height over its flat base (altitude 1): rounded domes
  vec3 skyCol(vec3 d) { float s = max(dot(d, uSun), 0.);
    vec3 c = mix(uHor, uZen, pow(max(d.y, 0.), .5));
    float disc = smoothstep(uCl.y, uCl.z, s);
    if (uCl.x > 0. && d.y > .002) { // the heaps as a height field on a layer 1 unit up, marched in 12 steps from its base up to .3 above it (at most 3 units along):
      // a ray from below meets a heap's flat dark underside, a shallow one its side and rounded top (near ones big, far ones small and many)
      float L = min(.3 / d.y, 3.), da = L * d.y / 12.; // the march's length along, and its step in height: each step well under a heap's width, so far heaps are not cut in slices
      vec2 w = uTime * vec2(.004, .0016), st = d.xz / d.y * da, p0 = d.xz / d.y + w, ph = p0; float prev = 1., hit = -1., df = 0.;
      for (int i = 0; i < 12; i++) { float alt = (float(i) + .5) * da; vec2 p = p0 + st * (float(i) + .5); df = alt - heap(p);
        if (df < 0.) { hit = i == 0 ? 0. : alt - da * (-df) / (prev - df); ph = p; break; } prev = df; }
      if (hit >= 0.) { vec2 sv = normalize(uSun.xz + 1e-4);
        float f = hit / .3, g = heap(ph) - heap(ph + sv * .08); // f: how high on the heap the ray enters; g > 0 where its surface turns to the sun
        float b = fbm(ph * 9.), lit = clamp(.12 + 5. * g + .75 * f, 0., 1.) * (.62 + .76 * b); // billows; low on a heap (its underside overhead) grey
        vec3 base = uHor * vec3(.5, .53, .6), top = uGlow * 1.3 + .2; // grey-blue flat bases, sunlit white heads
        vec3 cc = mix(base, top, lit) + uGlow * .8 * pow(s, 10.) * (1. - f);
        cc = mix(cc, uHor * 1.02, .55 * (1. - smoothstep(0., .3, d.y))); // aerial haze on the far ones, still there to the horizon
        float m = smoothstep(0., .015, -df - .045 * (1. - b)) // edges eaten by the billows: cauliflower rims, not smooth blobs
           * smoothstep(.002, .02, d.y), a = m;
        c = mix(c, cc, a); disc *= 1. - m; } }
    c += uGlow * (.22 * pow(s, 5.) + .5 * pow(s, 60.) + uCl.w * disc + (uCl.x > 0. ? 2. * pow(s, 900.) : 0.)); // a cloudy sky's sun: a tighter glare round a smaller disc
    vec2 g = d.xz / (abs(d.y) + .35) * 70., f = fract(g) - .5; float k = h(floor(g));
    c += uStars * step(.93, k) * smoothstep(.09, 0., length(f + (vec2(h(floor(g) + 3.), h(floor(g) + 5.)) - .5) * .7)) * (k - .9) * 30. * smoothstep(0., .15, d.y);
    return c; }`;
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
// The far-off places each have their own sky. There is one sun and one shadow map: on arrival (in a dark passage, where
// no sky shows) the sun is turned, recoloured and its shadows aimed at that place.
const skies = { // sun direction, strength, colour; middle and half-size of the ground its shadows cover; sky: its zenith, horizon and sun-glow colours and how many stars (none: the pool hall's own sky); show: things only this sky has
  day: { dir: [-1, .5, -.32], light: 15, color: 0xfff0dc, at: [0, -12], r: [15, 10.5], show: [sea, sky] },
  hill: { dir: [-.55, .42, .72], light: 14, color: 0xfff0dc, at: [4, 712], r: [72, 36], sky: [[.3, .62, 1.75], [1.25, 1.6, 2.1], [1.6, 1.45, 1.2], 0], show: [dome, ...skyOnly.hill] },
  dusk: { dir: [.8, .1, .55], light: 9, color: 0xffb27a, at: [695, 650], r: [60, 16], sky: [[.3, .32, .85], [2.3, 1.05, .7], [3, 1.5, .7], .25], show: [dome, ...skyOnly.dusk] },
  lido: { dir: [.22, .5, -.68], light: 15, color: 0xffeed2, at: [-1376, -1382], r: [34, 30], sky: [[.04, .17, .95], [.55, .78, 1.15], [1.9, 1.7, 1.4], 0, [.4, .9999, .99996, 18]], show: [dome, ...skyOnly.lido] }, // the open pool court: high sun, deep blue, cumulus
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
    let k = matSky.get(o.material);
    if (k === undefined) { k = null; bb.setFromObject(o);
      if (!bb.isEmpty()) for (const z of Object.values(zones)) { const [x1, z1, x2, z2] = z.box;
        if (bb.max.x > x1 && bb.min.x < x2 && bb.max.z > z1 && bb.min.z < z2) { if (k === null) k = z.sky || 'day'; else if (k !== (z.sky || 'day')) { k = false; break; } } } }
    ownSky.set(o, k || null);
  }
  return ownSky.get(o);
}
let skyNow; const own = {}; // own: each sky's meshes (skyOfMesh), as found at the last switch
const rawShadows = renderer.shadowMap.render; // three's own (physics.js wraps it later with its caches, for the sun's one map)
function aim(k) { // the sun, its shadow camera and the dome as sky k has them
  const s = skies[k], d = Math.max(40, 1.6 * s.r[0]);
  sunDir.set(...s.dir).normalize();
  if (s.sky) { const v = dome.material.uniforms; v.uZen.value.set(...s.sky[0]); v.uHor.value.set(...s.sky[1]); v.uGlow.value.set(...s.sky[2]); v.uStars.value = s.sky[3]; v.uCl.value.set(...(s.sky[4] || [0, .99955, .9998, 9])); }
  sun.color.set(s.color); sun.position.copy(sunDir).multiplyScalar(d).add(sun.target.position.set(s.at[0], 2, s.at[1]));
  Object.assign(sun.shadow.camera, { left: -s.r[0], right: s.r[0], top: s.r[1], bottom: -s.r[1], near: 1, far: Math.max(90, 2.2 * d) }); sun.shadow.camera.updateProjectionMatrix();
}
function setSky(k) {
  if (k === skyNow) return;
  const old = skyNow, sh = sun.shadow; skyNow = cur = k; const s = skies[k];
  aim(k); sun.intensity = sun.userData.light = s.light;
  if (far.k === k && sh.map) { // crossing into the far sky: its map is drawn already, and this side's becomes the far one (a swap, no redraw)
    [sh.map, far.map] = [far.map, sh.map]; [sh.drawn, far.drawn] = [far.drawn, sh.drawn]; _m.copy(sh.matrix); sh.matrix.copy(far.matrix); far.matrix.copy(_m); far.k = old;
    sun.updateMatrixWorld(); sun.target.updateMatrixWorld(); sh.updateMatrices(sun); // its camera as it drew that map (physics.js boxes the loose things by it)
    sh.loose = renderer.shadowMap.needsUpdate = true; // the loose things that moved since it was drawn (physics.js, by its record)
  } else { far.k = null; sh.needsUpdate = renderer.shadowMap.needsUpdate = true; } // the far map is drawn again when next needed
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
// it (setSky), so a far place is lit and shadowed exactly as it is when you stand in it. Unused for FREE ms, it is let go (128 MB colour, 128 MB depth).
// shortcut: a loose thing moving under the far sky while you look in from here is not redrawn in that map (it is on crossing); redraw on its shadow ask if one ever rolls there.
const far = { k: null, map: null, matrix: new THREE.Matrix4(), drawn: null, t: 0 }, near = { map: null, matrix: new THREE.Matrix4() }, _m = new THREE.Matrix4(), FREE = 15000;
let cur, depth = 0; const back = []; // cur: the sky put now; back: each nesting level's way back
// three draws a shadow map only inside a render() (its programs need the render state): the far one is drawn by the one empty mesh of a scene of its own, as it is drawn
const kick = new THREE.Scene(), km = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(9), 3)), new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, depthTest: false }));
km.frustumCulled = false; kick.add(km); km.onBeforeRender = () => { const m = camera.layers.mask; camera.layers.enableAll(); // three culls casters by the viewing camera's layers (build.js wraps its
  try { rawShadows.call(renderer.shadowMap, [sun], scene, camera); } finally { camera.layers.mask = m; } };                  // usual draw for this; this one is three's own)
function shown(k) { // what sky k shows visible, what the one put now shows hidden (also for a lamp's shadow map under its place's sky, physics.js); returns the way back
  if (!k || k === cur || !skies[k]) return null;
  const vis = [], swap = (o, v) => { if (o.visible !== v) { vis.push(o); o.visible = v; } };
  for (const q of Object.values(skies)) for (const o of q.show) swap(o, false);
  for (const o of skies[k].show) swap(o, true);
  for (const o of own[cur] || []) swap(o, false); for (const o of own[k] || []) swap(o, true);
  return () => { for (const o of vis) o.visible = !o.visible; };
}
function under(k) {
  if (!k || k === cur || !skies[k]) return null;
  const s = sun.shadow, SM = renderer.shadowMap, b = back[depth] ||= { m: new THREE.Matrix4() };
  Object.assign(b, { k: cur, i: sun.intensity, l: sun.userData.light, map: s.map, nu: s.needsUpdate, up: SM.needsUpdate, unshow: shown(k) }); b.m.copy(s.matrix); depth++;
  if (cur === skyNow) { near.map = s.map; near.matrix.copy(s.matrix); }
  aim(k); cur = k; sun.intensity = skies[k].light * (b.l ? b.i / b.l : 1); sun.userData.light = skies[k].light; sun.updateMatrixWorld(); sun.target.updateMatrixWorld();
  if (k === skyNow) { s.map = near.map; s.matrix.copy(near.matrix); } // back to this side's, inside a far picture
  else { far.t = performance.now();
    if (far.k !== k) { s.map = far.map; s.needsUpdate = SM.needsUpdate = true; // null the first time: three makes it
      const ac = renderer.autoClear, cp = renderer.clippingPlanes; renderer.autoClear = false; renderer.clippingPlanes = []; // three's own shadow pass turns clipping off; this draw is not in it: the portal's clip plane (core.js), taken in the eye's space, cut every caster away
      try { renderer.render(kick, camera); } finally { renderer.autoClear = ac; renderer.clippingPlanes = cp; } far.map = s.map; far.matrix.copy(s.matrix); far.k = k; far.drawn = s.record?.(); }
    s.map = far.map; s.matrix.copy(far.matrix); }
  s.needsUpdate = false; SM.needsUpdate = false; // nothing is drawn into a shadow map under another sky than this side's
  return () => { depth--; b.unshow?.(); cur = b.k; aim(b.k); sun.intensity = b.i; sun.userData.light = b.l; sun.updateMatrixWorld(); sun.target.updateMatrixWorld();
    s.map = b.map; s.matrix.copy(b.m); s.needsUpdate = b.nu; SM.needsUpdate = b.up; };
}
setInterval(() => { if (far.map && !depth && performance.now() - far.t > FREE) { far.map.dispose(); far.map = far.drawn = far.k = null; } }, 1000); // the far map, unused a while, let go
setSky('day');

const farSun = k => { const m = k === cur ? null : k === skyNow ? near : far.k === k ? far : null; return m && { map: m.map, matrix: m.matrix, dir: _d.set(...skies[k].dir).normalize() }; }, _d = new THREE.Vector3(); // sky k's sun and shadow map if not the one put now (post.js: shafts past an opening onto another sky; this side's, from inside dev.under)
export { sky, dome, sun, skies, skyNow, setSky, under, shown, farSun };
