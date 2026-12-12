import { drawShadowMaps, initializeSunCasters } from './shadow-pass.js';
// The sun, the skies and switching between them.
import * as THREE from 'three';
import { Sky } from 'three/addons/objects/Sky.js';
import { depthTarget } from './depth-target.js';
import { renderer, scene, camera, V, sunDir, uTime, zones, inR, sunNear, NEAR_M } from './core.js';
import { skyOnly, onSun, sea, seeThrough, spots, ends } from './build.js';
import { bakingU } from './mat.js';

import './level.js';
// outside: sky, low sun through the pool hall's west windows, calm sea to the horizon
const sky = new Sky(); sky.scale.setScalar(10000); scene.add(sky);
// The far-off places get a plainer sky that can be set exactly: a gradient from horizon to zenith, a glow and disc where the sun or moon is, stars,
// and (uCl.x > 0) cumulus from a panorama baked once at load (bakeClouds, below), turned slowly about the vertical so they drift.
// One function, SKY, so still far water (mirror(), below) shows the same sky mirrored.
const domeU = { uZen: { value: V(0, 0, 0) }, uHor: { value: V(0, 0, 0) }, uGlow: { value: V(0, 0, 0) }, uSun: { value: sunDir }, uStars: { value: 0 }, uCl: { value: new THREE.Vector4(0, .99955, .9998, 9) }, tCl: { value: null }, uTime, uHaze: { value: new THREE.Vector4() }, uMid: { value: new THREE.Vector4() }, uDisc: { value: new THREE.Vector4() }, uAur: { value: new THREE.Vector4() } }; // uDisc: a sky's own disc colour and halo (s.sun, opt-in; 0: the disc in the glow's colour)
const SKY = `uniform vec3 uZen, uHor, uGlow, uSun; uniform float uStars, uTime; uniform vec4 uCl, uHaze, uMid, uDisc, uAur; uniform sampler2D tCl; // uCl: clouds on, sun disc edge (cos in, out), disc strength
  float h(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  vec3 skyCol(vec3 d) { float y0 = d.y; if (uCl.x > 0.) d.y = abs(d.y); // a cloudy sky is over still far water (the lido): under the horizon the dome shows it mirrored, so the
    // sliver between the water's far edge and the horizon matches the water (it took the panorama's clamped bottom row: a dark broken line)
    float s = max(dot(uHaze.w > 0. ? vec3(d.x, y0, d.z) : d, uSun), 0.); // a hazed sky's sun is not mirrored under its horizon
    vec3 c = mix(uHor, uZen, pow(max(d.y, 0.), .5));
    if (uMid.w > 0.) { float e = max(d.y, 0.); c = mix(mix(uHor, uMid.rgb, smoothstep(0., uMid.w, e)), uZen, smoothstep(.4 * uMid.w, .9, e)); } // uMid: a third stop (colour, its height) between horizon and zenith
    float disc = smoothstep(uCl.y, uCl.z, s);
    if (uAur.w > 0.) { float az = .5 + .5 * dot(normalize(d.xz + 1e-5), normalize(uSun.xz + 1e-5)); c += uAur.rgb * (pow(az, 3.) * exp(-max(d.y, 0.) * uAur.w) + 1.5 * pow(s, 40.)); } // uAur (opt-in): a low sun's warmth, the horizon band yellow-orange toward it and paler opposite, and a warm aureole round its disc
    if (uCl.x > 0.) { // the baked clouds: azimuth across, elevation up; a degree every 4 minutes about the vertical. The gradients are taken
      // with the azimuth's wrap removed, so the mip chosen at the seam is the one chosen beside it (no line down the sky); under a hazed sky's horizon,
      // cloud from 3x as high (nearer, rounder): a sea of cloud, not the sky mirrored
      vec2 uv = vec2(atan(d.x, -d.z) / 6.2831853 + .5 + uTime * 1.157e-5, asin(clamp(d.y, 0., 1.)) / 1.5707963 * (uHaze.w > 0. && y0 < 0. ? 3. : 1.)), gx = dFdx(uv), gy = dFdy(uv);
      gx.x -= floor(gx.x + .5); gy.x -= floor(gy.x + .5); float ce = sqrt(max(1. - d.y * d.y, 0.)); gx.x *= ce; gy.x *= ce; // a texel across is cos(elevation) as wide: near the zenith the azimuth's gradient alone would pick a blurred mip
      vec4 cl = textureGrad(tCl, uv, gx, gy) * (1. - uHaze.w * smoothstep(.985, .998, s)); c = c * (1. - cl.a) + cl.rgb; disc *= 1. - cl.a; } // uHaze.w: a clear patch round the disc
    if (uDisc.w > 0.) { c += uDisc.rgb * (uCl.w * disc + uDisc.w * pow(s, 2500.)); disc = 0.; } // its own hot core in a soft round halo
    c += uGlow * (.22 * pow(s, 5.) + .5 * pow(s, 60.) + uCl.w * disc + (uCl.x > 0. ? 2. * pow(s, 900.) : 0.)); // a cloudy sky's sun: a tighter glare round a smaller disc
    vec2 g = d.xz / (abs(d.y) + .35) * 70., f = fract(g) - .5; float k = h(floor(g));
    c += uStars * step(.93, k) * smoothstep(.09, 0., length(f + (vec2(h(floor(g) + 3.), h(floor(g) + 5.)) - .5) * .7)) * (k - .9) * 30. * smoothstep(0., .15, d.y);
    return mix(c, uHaze.rgb, (uHaze.w > 0. ? 1. : 0.) * exp(-abs(y0) * 12.)); } // uHaze: a soft glow along the horizon, where the cloud and its mirror meet`;
// The clouds of a sky with a cloud entry, baked once into a CW x CH half-float panorama (azimuth across, elevation 0..90 deg up; premultiplied
// colour and cover) by a volumetric march: a layer from 1.5 km with heaps up to 3 km tall over it, their height from a coverage field of three
// sizes (big heaps, more middling ones, small ones far off, wide clear gaps), rounded tops eaten by layered noise and a cellular term (cauliflower
// rims), flat bases; each step lit by a short march toward the sun (lit sides, grey bases), a forward-scattering phase (silver edges near the sun)
// and sky light by height, then hazed by distance. No heap stands on the sun's line, so the disc stays clear. Drawn in strips (each a short GPU job).
// 4096 x 1024 RGBA half float with mips: 43 MB.
const CW = 4096, CH = 1024;
const BAKE = `uniform vec3 uSun, uGlow, uHor, uZen; uniform float uCov, uY0, uFar;
  float h3(vec3 p) { p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
  float n3(vec3 x) { vec3 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f);
    return mix(mix(mix(h3(i), h3(i + vec3(1., 0., 0.)), f.x), mix(h3(i + vec3(0., 1., 0.)), h3(i + vec3(1., 1., 0.)), f.x), f.y),
               mix(mix(h3(i + vec3(0., 0., 1.)), h3(i + vec3(1., 0., 1.)), f.x), mix(h3(i + vec3(0., 1., 1.)), h3(i + 1.), f.x), f.y), f.z); }
  float fbm(vec3 p) { float a = 0., k = .5; for (int i = 0; i < 4; i++) { a += k * n3(p); p = p * 2.03 + vec3(1.7, 9.2, 3.1); k *= .5; } return a / .9375; }
  float cell(vec3 p) { vec3 i = floor(p), f = fract(p), s = step(.5, f) - 1.; float d = 1.; // the nearest of the 8 cells round the nearer corner (enough for this use, a third of 27)
    for (int z = 0; z < 2; z++) for (int y = 0; y < 2; y++) for (int x = 0; x < 2; x++) { vec3 o = s + vec3(x, y, z), r = o + vec3(h3(i + o), h3(i + o + 19.1), h3(i + o + 47.3)) - f; d = min(d, dot(r, r)); }
    return sqrt(d); }
  const float B = 1.5, HM = 2.6;
  float cover(vec3 p, out float hh) { // how much the heaps rise here: the coverage by height, smooth (no heap's outline in it)
    hh = (p.y - B) / HM; if (hh < 0. || hh > 1.) return 0.;
    float c = smoothstep(.34, .66, n3(vec3(p.xz * .1, 0.))) * (.55 + uCov) // cloudy country and wide clear gaps
            - .5 * smoothstep(.36 * p.y, .14 * p.y, length(p.xz - uSun.xz / uSun.y * p.y)); // nothing on the sun's line
    return max(c, 0.) * smoothstep(0., .06, hh) * smoothstep(1., .45, hh); }
  float dens(vec3 p, bool fine, out float hh) { // a cumulus field: where the base shape (cells and noise, heaps of every size) clears a threshold that the
    // coverage lowers and height raises, so only the dense cores reach high (rounded tops) and every heap starts at one height (a flat base)
    float g = cover(p, hh); if (g <= 0.) return 0.;
    float b = .62 * (1. - cell(p * .85)) + .38 * fbm(p * .5);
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
        for (int j = 0; j < 7; j++) { float l1 = .04 * pow(1.75, float(j)) * (1. + .5 * ig); vec3 pl = p + uSun * (l0 + l1) * .5;
          od += (j < 4 ? dens(pl, j < 1, q) : uFar * cover(pl, q)) * (l1 - l0); l0 = l1; } // the long far steps take the smooth cover: one point of the
          // sharp field each, they printed the heaps above as stacked slices of shadow (wavy bands across every base)
        float a = 1. - exp(-9. * k * dt), Tl = exp(-od * 4.);
        vec3 amb = mix(uHor * vec3(.38, .4, .46), uZen * .35 + uHor * .55, hh); // grey-blue in the bases, sky-lit on top
        col += T * a * (sunC * Tl * (P + .25) + amb); tw += T * a * t; T *= 1. - a; if (T < .02) break; }
      t += dt; }
    float A = 1. - T, hz = 1. - exp(-(A > 0. ? tw / A : t0) / 70.); col = mix(col, uHor * 1.02 * A, .8 * hz); // aerial haze with distance
    gl_FragColor = vec4(col, A); }`;
// The march's start is jittered per texel by interleaved gradient noise, whose every 3x3 block holds the whole spread of offsets: the
// mean of each 3x3 (cf) is the smooth integral. Left in, the panorama's texels magnified by the zoom showed the jitter as a woven grid.
const cu = { uSun: { value: V() }, uGlow: { value: V() }, uHor: { value: V() }, uZen: { value: V() }, uCov: { value: 0 }, uY0: { value: 0 }, uFar: { value: .17 } }, ct = { value: null };
const cq = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: cu, vertexShader: 'void main() { gl_Position = vec4(position.xy, 0., 1.); }', fragmentShader: BAKE, depthTest: false, depthWrite: false }));
const cf = new THREE.Mesh(cq.geometry, new THREE.ShaderMaterial({ uniforms: { t: ct }, vertexShader: cq.material.vertexShader, depthTest: false, depthWrite: false,
  fragmentShader: `uniform sampler2D t; void main() { ivec2 p = ivec2(gl_FragCoord.xy); vec4 s = vec4(0.);
    for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) s += texelFetch(t, ivec2((p.x + x + ${CW}) % ${CW}, clamp(p.y + y, 0, ${CH - 1})), 0);
    gl_FragColor = s / 9.; }` }));
const csc = new THREE.Scene().add(cq, cf), oc = new THREE.OrthographicCamera(), CS = 64; cq.frustumCulled = cf.frustumCulled = false;
// Both programs are made once and compiled at load, in parallel, for a target of the bake's kind: the march's took 0.5 s to compile, in the
// frame that first entered the hotel hallway (a 0.6-1 s freeze at its doorway; the two skies' marches themselves are 50 ms)
let cloudsWarm = false;
{ const t = renderer.getRenderTarget(), rt = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, depthBuffer: false }); renderer.setRenderTarget(rt);
  (async () => renderer.compileAsync?.(csc, oc))().catch(() => {}).finally(() => { cloudsWarm = true; rt.dispose(); }); renderer.setRenderTarget(t); }
function* bakeClouds(s) { // a strip of the march each step (its own draw: no one GPU job long enough to trip the driver's watchdog), then the 3x3: s.clouds
  const rt = new THREE.WebGLRenderTarget(CW, CH, { type: THREE.HalfFloatType, depthBuffer: false, wrapS: THREE.RepeatWrapping, minFilter: THREE.LinearMipmapLinearFilter, generateMipmaps: false });
  const raw = new THREE.WebGLRenderTarget(CW, CH, { type: THREE.HalfFloatType, depthBuffer: false }); // the march, before the 3x3 that takes out its jitter
  const draw = (o, to) => { const was = renderer.getRenderTarget(); cu.uSun.value.set(...s.dir).normalize(); cu.uGlow.value.set(...s.sky[2]); cu.uHor.value.set(...s.sky[1]); cu.uZen.value.set(...s.sky[0]); cu.uCov.value = s.sky[4][0];
    ct.value = raw.texture; cq.visible = o === cq; cf.visible = o === cf; renderer.setRenderTarget(to); renderer.render(csc, oc); renderer.setRenderTarget(was); };
  for (let i = 0; i < CS; i++) { raw.scissorTest = true; raw.scissor.set(0, i * CH / CS, CW, CH / CS); draw(cq, raw); yield; }
  rt.texture.generateMipmaps = true; draw(cf, rt); raw.dispose(); s.clouds = rt.texture;
}
const dome = new THREE.Mesh(new THREE.SphereGeometry(4000, 32, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: { ...domeU, uOpen: { value: new THREE.Vector4() }, uBaking: bakingU },
  vertexShader: 'varying vec3 vD; void main() { vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
  fragmentShader: `varying vec3 vD; uniform vec4 uOpen; uniform float uBaking; ${SKY}
    float wn(vec2 p) { vec2 i = floor(p), f = fract(p); f *= f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + 1.), f.x), f.y); }
    float wisp(vec2 p) { p = mat2(.8, .6, -.6, .8) * p; vec2 q = p * vec2(.9, 3.2) + vec2(.6 * wn(p * .7), 0.); // cirrus: soft streaks drawn out along the wind, combed into fibres
      float a = .55 * wn(q) + .3 * wn(q * 2.1 + 5.) + .15 * wn(q * 4.3 + 9.), b = wn(vec2(q.x * .6, q.y * 9.) + 3.);
      return smoothstep(.46, .74, a) * (.55 + .45 * b) * smoothstep(.15, .55, wn(p * .35 + 17.)); }
    void main() { vec3 d = normalize(vD), c = skyCol(d);
      // uOpen (a sky's open, opt-in): daylight seen from a dark place, as the eye sees it and not as the bakes do: gain, paled toward a clean pale blue
      // (a grey mix read lavender), going to a hot near-white toward the sun across the opening; that side's light far over 1, so the bloom wraps it round the rim's leaves
      if (uOpen.x > 0. && uBaking < .5) { float s = max(dot(d, uSun), 0.), l = dot(c, vec3(.3, .5, .2)); c = mix(c, l * vec3(.58, .8, 1.16), uOpen.y);
        c = mix(c, l * vec3(1.1, 1.04, .94), smoothstep(.55, .97, s)) * uOpen.x * (1. + uOpen.z * pow(s, 4.));
        if (uOpen.w > 0.) { c = mix(c, c * vec3(.8, .9, 1.03), uOpen.w * smoothstep(.96, .4, s)); // uOpen.w (opt-in): a real sky's gradient, deeper blue away from the sun, and a few thin high clouds drifting
          float k = uOpen.w * wisp(d.xz / max(d.y, .2) * 2.2 + vec2(uTime * .006, uTime * .002)) * smoothstep(.05, .3, d.y); c = mix(c, vec3(max(c.r, max(c.g, c.b))) * vec3(1.2, 1.18, 1.13), k); } }
      gl_FragColor = vec4(c, 1.); }` }));
// Still far water out to the horizon (a place's skyOnly mesh with userData.mirror = its deep colour): the sky above mirrored with
// Fresnel over that colour, so it meets a still pool's own mirror with no seam. Nothing but sky is reflected: keep it clear of things to reflect.
const mirror = deep => new THREE.ShaderMaterial({ uniforms: { ...domeU, uDeep: { value: V(...deep) } },
  vertexShader: 'varying vec3 vW; void main() { vW = (modelMatrix * vec4(position, 1.)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.); }',
  fragmentShader: `varying vec3 vW; uniform vec3 uDeep; ${SKY}
    void main() { vec3 v = normalize(vW - cameraPosition); float F = .02 + .98 * pow(1. - abs(v.y), 16.); // steeper than Schlick's 5: matched on screen to the pools' own blend of light from below and mirror at the weir
      gl_FragColor = vec4(mix(uDeep, skyCol(reflect(v, vec3(0., 1., 0.))), F), 1.); }` });
for (const o of Object.values(skyOnly).flat()) if (o.userData.mirror) { o.material = mirror(o.userData.mirror); seeThrough.push(o); } // out of the AO pass: its far edge, 3 km off against the sky's empty depth, took occlusion there (a dark broken line along the horizon)
// The sky writes no depth. Draw it last among opaque surfaces so the
// depth test discards indoor pixels before evaluating the sky and clouds.
dome.frustumCulled = false; dome.renderOrder = sky.renderOrder = 1; scene.add(dome);
dome.onBeforeRender = (r, sc, c) => { dome.position.setFromMatrixPosition(c.matrixWorld); dome.updateMatrixWorld(); }; // always centred on whoever is looking
Object.assign(sky.material.uniforms.sunPosition.value, V(-1, .5, -.32).normalize()); sky.material.uniforms.turbidity.value = 2; sky.material.uniforms.rayleigh.value = 3.5;
sky.material.uniforms.mieCoefficient.value = .004; sky.material.uniforms.mieDirectionalG.value = .85;
const onSunRestore = rt => {
  if (sun.shadow.map === rt) sun.shadow.needsUpdate = renderer.shadowMap.needsUpdate = true;
  else for (const f of Object.values(fars)) if (f.map === rt) { drop(f); break; }
};
const sunRT = (w, h, depth = Object.assign(new THREE.DepthTexture(w, h), { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }), onRestore) => {
  const rt = depthTarget(renderer, w, h, depth, () => onRestore ? onRestore(rt) : onSunRestore(rt));
  return rt;
};
const sun = new THREE.DirectionalLight(0xfff0dc, 15);
// normal offset 5 mm, not 3 cm: casters draw their back faces, so a lit face never meets its own depth; 3 cm pushed a point in a narrow recess (an eased
// arris butting a wall) into the solid beside it, which then read lit from inside, and under a low sun lifted every floor's lookup half a metre along the ray
sun.castShadow = true; sun.shadow.mapSize.set(4096, 8192); sun.shadow.bias = 0; sun.shadow.normalBias = .005; sun.shadow.autoUpdate = false;
sun.shadow.map = sunRT(4096, 8192);
// No depth bias: casters draw their back faces, so a lit face is a wall's thickness in front of its own shadow and needs none, while
// any bias (-.0004 was 3.6 cm at far 90) let the sun past the end of a wall into the inside corner it makes: a bright sliver up the joint.
scene.add(sun, sun.target);
for (const f of onSun) f(sun); // things built before the sun that use its shadow map (the field's grass)
// The oasis's far dunes (a skyOnly mesh with userData.sand, js/zones/desert.js): lit here, not by the library, since they run out past every
// shadow map to the horizon: the low sun by the slope (lee faces in shade), the arcade's own shadow (a ray toward the sun through its box),
// the sky's light by facing, fine wind ripples close by, and a haze toward the sky's horizon colour by distance (no seam at the rim).
const dunes = o => { const m = new THREE.ShaderMaterial({ uniforms: { ...domeU, uCl: { value: new THREE.Vector4() }, uSunC: { value: new THREE.Color() }, uB0: { value: V(...o.box.slice(0, 3)) }, uB1: { value: V(...o.box.slice(3)) }, tSh: { value: o.shade?.tex || null }, uSh: { value: new THREE.Vector4(...(o.shade ? [...o.shade.at, 1] : [0, 0, 1, 0])) } },
  vertexShader: 'varying vec3 vW, vN; void main() { vW = (modelMatrix * vec4(position, 1.)).xyz; vN = normal; gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.); }',
  fragmentShader: `varying vec3 vW, vN; uniform vec3 uSunC, uB0, uB1; uniform sampler2D tSh; uniform vec4 uSh; ${SKY}
    float dh(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float dvn(vec2 p) { vec2 i = floor(p), f = fract(p), u = f * f * (3. - 2. * f); return mix(mix(dh(i), dh(i + vec2(1., 0.)), u.x), mix(dh(i + vec2(0., 1.)), dh(i + 1.), u.x), u.y); }
    // a wind ripple field across one steady wind (WD), k radians a metre, the phase warped by w (gently wavy crests): a soft, slightly
    // asymmetric profile (sharp brinks read as wood grain); returns the slope, faded where a pixel can no longer hold it
    const vec2 WD = vec2(.8, -.6);
    float rip(vec2 q, float k, float w, out float ht) { float ph = dot(q, WD) * k + w, s = ph + .45 * sin(ph), fw = fwidth(ph) / 6.2831853;
      ht = .5 + .5 * sin(s); return cos(s) * (1. + .45 * cos(ph)) * (1. - smoothstep(.12, .3, fw)); }
    void main() { vec3 n = normalize(vN), v = vW - cameraPosition; float dist = length(v); v /= dist; vec2 q = vW.xz - uB0.xz; // local metres: no precision lost in the phases
      // wind ripples across one steady wind (not the slopes' contours: those drew whorls): decimetre ripples near, half-metre ones a little
      // further, the crests gently wavy; two fields of slightly different spacing blended by a patchy mask, so where they meet the crests fork
      // in Y-junctions. Low contrast, gone into smooth sand by 35 m: the far sand is form and light
      float h1 = .5, h2 = .5, gr = 0., sp = .5, f1 = 0., f2 = 0., flt = 1.;
      if (dist < 40.) { // past 35 m the ripples and grain have faded out: the far sand (and its mirror in the pool) skips their noise
      float w = 34. * dvn(q * .22) + 9. * dvn(q * .9 + 5.), m = smoothstep(.35, .65, dvn(q * .3 + 11.)), ha, hb;
      float sa = rip(q, 52., w, ha), sb = rip(q, 58., w + 2., hb), s1 = mix(sa, sb, m); h1 = mix(ha, hb, m);
      float s2 = rip(q, 12., .4 * w + 6. * dvn(q * .1 + 3.), h2);
      f1 = (1. - smoothstep(8., 22., dist)) * (.55 + .45 * smoothstep(.2, .6, dvn(q * .09))); f2 = 1. - smoothstep(14., 35., dist);
      flt = smoothstep(.75, .95, n.y) * .6 + .4; // ripples on the gentler slopes, less on the slip faces
      vec2 g = -WD * (.006 * s1 * f1 + .0045 * s2 * f2) * flt;
      n = normalize(n + vec3(g.x, 0., g.y));
      gr = (dvn(q * 260.) - .5) * (1. - smoothstep(.15, .5, fwidth(q.x * 260.))); sp = dvn(q * 90. + 3.); // the sand's grain close by
      n = normalize(n + .06 * gr * vec3(1., 0., 1.)); }
      // at any distance: the slip faces' avalanche chutes and slumps, streaks down the fall line a few metres apart, and broad wind-scoured
      // mottling on every face, so no face is a flat fill; each faded where the pixel can no longer hold it
      { vec2 fl = length(n.xz) > 1e-3 ? normalize(n.xz) : vec2(1., 0.), ac = vec2(-fl.y, fl.x); float u = dot(q, ac), w = dot(q, fl), st = smoothstep(.25, .55, length(n.xz));
        float ch = dvn(vec2(u * .45, w * .06)) * .65 + dvn(vec2(u * 1.3 + 7., w * .15)) * .35, ch2 = dvn(vec2((u + .4) * .45, w * .06)) * .65 + dvn(vec2((u + .4) * 1.3 + 7., w * .15)) * .35;
        float fc = 1. - smoothstep(.15, .45, fwidth(u * 1.3)), fb2 = 1. - smoothstep(.15, .45, fwidth(u * .45));
        n = normalize(n + vec3(ac.x, 0., ac.y) * (ch2 - ch) / .4 * .35 * st * mix(fb2 * .6, 1., fc));
        float sc = dvn(q * .045 + 2.) * .6 + dvn(q * .16 + 9.) * .4, sx = dvn((q + vec2(.8, 0.)) * .045 + 2.) * .6 + dvn((q + vec2(.8, 0.)) * .16 + 9.) * .4, sz = dvn((q + vec2(0., .8)) * .045 + 2.) * .6 + dvn((q + vec2(0., .8)) * .16 + 9.) * .4;
        n = normalize(n - vec3(sx - sc, 0., sz - sc) / .8 * 1.6 * (1. - smoothstep(.1, .4, fwidth(q.x * .16)))); }
      vec3 iv = 1. / (uSun + 1e-6), t0 = (uB0 - vW) * iv, t1 = (uB1 - vW) * iv, a = min(t0, t1), b = max(t0, t1);
      float lit = min(min(b.x, b.y), b.z) > max(max(max(a.x, a.y), a.z), 0.) ? 0. : 1.; // the arcade between here and the sun
      float dep = 0.; if (uSh.w > 0.) { vec2 su = (vW.xz - uSh.xy) / uSh.z; if (all(greaterThan(su, vec2(0.))) && all(lessThan(su, vec2(1.)))) { float w = .3 + .0015 * dist; dep = texture2D(tSh, su).r - vW.y; lit *= smoothstep(-w, w, -dep); } } // o.shade (optional): the crests' cast shadows, the height of the sun's grazing line over a grid (desert.js)
      lit *= 1. - .16 * (1. - h1) * f1 * flt - .06 * (1. - h2) * f2 * flt; // the troughs in the ripples' own shade
      float ndl = max(dot(n, uSun), 0.) * 1.1 + .05 * max(n.z * sign(uSun.z) + .1, 0.); // a little wrap round the crests, the lee faces in shade
      ${o.knee ? `if (ndl > ${o.knee[0].toFixed(3)}) ndl = ${o.knee[0].toFixed(3)} + (ndl - ${o.knee[0].toFixed(3)}) / (1. + ${o.knee[1].toFixed(3)} * (ndl - ${o.knee[0].toFixed(3)}));` : ''} // o.knee (optional): the faces turned full to the sun eased above the flat sand's light, so they glow gold instead of clipping to white
      vec3 alb = vec3(.7, .5, .24) * (.92 + .16 * sin(vW.x * .013 + vW.z * .009) * sin(vW.z * .004 - vW.x * .007)) * (1. + .03 * (h2 - .5) * f2 + .14 * gr + .05 * (sp - .5)) * (1. - vec3(.4, .45, .56) * smoothstep(.25, .85, dot(normalize(vN), uSun))); // the faces full to the sun deeper ochre, as the near sand's (desert.js): no cream // golden sand (the near sand's ochre, js/zones/desert.js), wind-sorted streaks
      vec3 hg = mix(vec3(dot(uHor, vec3(.4, .5, .1))), uHor, .8); // the low sky's light, less saturated than the band at the horizon itself: it comes from the whole lit sky
      vec3 amb = .75 * mix(hg * vec3(.66, .42, .25) + uZen * .04, hg * vec3(.66, .46, .28) + uZen * .04, .5 + .5 * n.y) * ${o.amb ? `vec3(${o.amb.join(', ')})` : 'vec3(1.)'}; // the sky's light on the sand: the shade a darker ochre with a little cool from the zenith, never grey-lilac
      ${o.ambLit ? `amb *= mix(vec3(1.), vec3(${o.ambLit.join(', ')}), smoothstep(.05, .4, ndl * lit));` : ''} // o.ambLit (optional): the sky's share on the sunlit faces, apart from the shade's
      // o.foot (optional: gain, metres, relief, colour): the lit sand's bounce into the shade, rising with depth under the sun's grazing line (o.shade) to
      // its full over that many metres, as a slip face's foot and a cast shadow see more lit sand; and the sky toward the sun modelling the shade's relief
      ${o.foot ? `amb = amb * max(1. + ${o.foot[2].toFixed(3)} * dot(n - normalize(vN), uSun), .3) + hg * vec3(${o.foot.slice(3).join(', ')}) * ${o.foot[0].toFixed(3)} * smoothstep(.3, ${o.foot[1].toFixed(2)}, dep);` : ''}
      vec3 c = alb * (uSunC * (ndl * 1.05 + .06 * pow(max(dot(v, uSun), 0.), 6.) * (.3 + .7 * n.y)) * lit + amb * .42); // and a golden sheen on the sand looking into the sun (no backlit rim term: it drew every far crest as a thin hard bright line)
      vec3 hz = skyCol(normalize(vec3(v.x, max(v.y, .002), v.z))); hz = mix(hz, vec3(.46, .27, .22) * (.6 + dot(hz, vec3(.6))), .2 * (1. - pow(max(dot(v, uSun), 0.), 12.))); // far off the haze turns a warm rose, round the sun it keeps the glow's gold
      // aerial perspective: the air between scatters the sky's light in and veils what is behind; the shade lifts toward a soft blue-violet
      // (the sky's own colour in the air), the lit faces pale toward the warm horizon
      float fa = 1. - exp(-dist / ${o.air ? o.air[0].toFixed(1) : '1100.'}); vec3 air = mix(hz, vec3(.62, .64, .86) * dot(hz, vec3(.3, .5, .2)), 0. * (1. - smoothstep(.1, .9, ndl * lit)));
      ${o.air ? `air *= mix(vec3(1.), vec3(${o.air.slice(2).join(', ')}), smoothstep(.1, .9, ndl * lit));` : ''} // o.air (optional): how far the haze reaches, its strongest veil, and a tint for the lit faces' share of it
      gl_FragColor = vec4(mix(c, air, fa * ${o.air ? o.air[1].toFixed(3) : '.85'}), 1.);
      ${o.dust ? `gl_FragColor.rgb = mix(gl_FragColor.rgb, skyCol(normalize(vec3(v.x, max(v.y, 0.) + .015, v.z))), 1. - exp(-max(dist - ${o.dust[0].toFixed(1)}, 0.) / ${o.dust[1].toFixed(1)}));` : ''}
      }` });
  // o.dust (optional: onset, metres): warm dust in the air past the onset, the far ranges going over to the sky just above the horizon behind them, so the horizon dissolves // the far ranges lighter and warmer with distance, ridge behind ridge
  if (o.under) Object.assign(m, { polygonOffset: true, polygonOffsetFactor: 2, polygonOffsetUnits: 8 }); // o.under: drawn behind a near mesh where the two overlap
  const tint = o.sunTint ? new THREE.Color(...o.sunTint) : null; // o.sunTint (optional): the sun's light on this sand scaled per channel (the far lit faces kept amber, never cream)
  m.userData.tick = () => { m.uniforms.uCl.value.copy(domeU.uCl.value).setX(0).setW(0); m.uniforms.uSunC.value.copy(sun.color).multiplyScalar(sun.intensity * .45); if (tint) m.uniforms.uSunC.value.multiply(tint); }; return m; }; // the sun at .45 (the library's lambert is albedo / pi): the far sand meets the near at the rim
for (const o of Object.values(skyOnly).flat()) if (o.userData.sand) { o.material = dunes(o.userData.sand); const own = o.onBeforeRender, t = o.material.userData.tick; o.onBeforeRender = function (...a) { t(); own.apply(this, a); }; seeThrough.push(o); } // own: the mesh's hook kept (desert.js: which eye draws it)
// The far-off places each have their own sky. There is one sun and one shadow map: on crossing into one (setSky)
// the sun is turned, recoloured and its shadows aimed at that place; seen through a portal, a place is drawn under its own (under(), below).
const skies = { // sun direction, strength, colour; middle and half-size of the ground its shadows cover; sky: its zenith, horizon and sun-glow colours and how many stars (none: the pool hall's own sky); show: things only this sky has
  day: { dir: [-1, .5, -.32], light: 15, color: 0xfff0dc, at: [0, -12], r: [15, 10.5], show: [sea, sky] },
  hill: { dir: [-.55, .42, .72], light: 14, color: 0xfff0dc, at: [4, 712], r: [72, 36], sky: [[.3, .62, 1.75], [1.25, 1.6, 2.1], [1.6, 1.45, 1.2], 0], show: [dome, ...skyOnly.hill] },
  dusk: { dir: [.8, .1, .55], light: 9, color: 0xffb27a, at: [695, 650], r: [60, 16], sky: [[.3, .32, .85], [2.3, 1.05, .7], [3, 1.5, .7], .25], show: [dome, ...skyOnly.dusk] },
  lido: { dir: [.22, .5, -.68], light: 15, color: 0xffeed2, at: [-1376, -1382], r: [34, 30], sky: [[.04, .17, .95], [.55, .78, 1.15], [1.9, 1.7, 1.4], 0, [.5, .9999, .99996, 18]], show: [dome, ...skyOnly.lido] }, // the open pool court: high sun, deep blue, cumulus
  courts: { dir: [-.86, -.2, -.5], light: 0, color: 0x8090c0, at: [1408, -1420], r: [36, 28], sky: [[.008, .04, .26], [.07, .1, .3], [2.4, .95, .3], .35, [0, .99955, .9998, 0]], show: [dome, ...skyOnly.courts] }, // the floodlit courts at blue hour: the sun just under the west horizon (no sunlight, its afterglow a band), deep blue overhead, the first stars
  lounge: { dir: [3, 3.94, -2], light: 22, color: 0xffd8a4, at: [1409.9, 1409.7], r: [20, 20], sky: [[.2, .4, 1.1], [.8, .92, 1.15], [1.7, 1.4, 1], 0], show: [dome, ...skyOnly.lounge] }, // the sunken lounge: a high warm sun straight down its oculus; its map covers the room (outside counts as shade), its texels about a real sun's penumbra
  cenote: { dir: [-.928, 1.428, -.371], light: 14.5, color: 0xffdfb8, at: [-1992, 2017], r: [11, 11], sky: [[.2, .42, 1.15], [.8, .9, 1.1], [.5, .43, .34], 0], open: [4.5, .8, 3.5, 1], show: [dome, ...skyOnly.cenote] }, // the cenote (js/zones/cave.js): a warm sun 55 degrees up from the right and a little behind the door, its shaft crossing the view down to the left onto the lagoon, the talus and the left wall; its map covers the shaft and the sunlit patch (outside counts as shade)
  oasis: { dir: [-.8203, .2079, .5327], light: 23, color: 0xffb46e, at: [0, -2382.7], r: [232, 64], sky: [[.04, .16, .6], [1.5, 1.08, .74], [2.3, 1.6, .45], 0], mid: [.42, .72, 1.12, .32], aur: [.75, .34, -.04, 11], haze: [1.5, 1.05, .7, 1], disc: [.99995, .99999, 14], sun: [3.2, 2.0, .7, 2.5], nearM: 112, show: [dome, ...skyOnly.oasis] }, // the oasis (js/zones/desert.js) at golden hour: the sun 12 degrees up, 57 to the right of the view from the lift (out of its first view), a warm low light; a cloudless sky pale gold at the horizon deepening to blue overhead through a soft pale stop; its map covers the near sand to 226 m round the pool, all of it the player can see drawn by the library (outside a sun's map counts as shade); its near map 112 m across (2.7 cm texels: palm fronds' and the door's shadows crisp to 40 m)
  arcade: { dir: [.407, .052, .912], light: 10, color: 0xffa65c, at: [2400, -587.6], r: [232, 16], sky: [[.13, .17, .48], [1.45, .62, .1], [1.4, .45, .06], 0], mid: [.74, .45, .6, .3], aur: [.5, .14, 0, 14], disc: [.99995, .99999, 0], show: [dome, ...skyOnly.arcade] }, // the arcade in the dunes (js/zones/dunearcade.js) at the end of sunset: the sun 3 degrees up, 24 to the left of the axis ahead of the lift's view, its afterglow filling the end arch and the left arches; the building in dusk shade, a raking last light through the left arches; a saturated orange at the horizon through peach and pink to lavender and a dusky blue; its map 464 m across the sun (the walkable sand to 226 m round the nave, as the oasis's; within 40 m of the nave the building's own 128 m, a spot in dunearcade.js) but only 32 m up its camera (with the sun 3 degrees up that still spans the ground to the horizon, and a texel on the paving is 8 cm along the sun, not 30)
  night: { dir: [.4, .45, -.6], light: 1.3, color: 0x9db4ff, at: [712, 15], r: [46, 30], sky: [[.004, .007, .018], [.02, .03, .06], [.5, .55, .7], 1], show: [dome, ...skyOnly.night] },
};
// (a sky's disc: a cloudless sky's own sun disc, its edges as cosines and its strength, setSky)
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
// Where sky k's shadow map is aimed for an eye at p: a place's own ground where one asks for it (build.js spots: the glasshouse, whose glazing bars
// want 7 mm texels), else the sky's at/r. aimed: the spot the sun is aimed by now (null: the sky's own)
const spotOf = (k, p) => p && spots.find(q => q[0] === k && inR(p.x, p.z, q[1], q[2], q[3], q[4])) || null; let aimed = null;
function aim(k, o = null) { // the sun, its shadow camera and the dome as sky k has them (o: a spot of k's)
  const s = skies[k], at = o ? o[5] : s.at, r = o ? o[6] : s.r, d = Math.max(40, 1.6 * r[0]); aimed = o;
  sunDir.set(...s.dir).normalize();
  if (s.sky) { const v = dome.material.uniforms; v.uZen.value.set(...s.sky[0]); v.uHor.value.set(...s.sky[1]); v.uGlow.value.set(...s.sky[2]); v.uStars.value = s.sky[3]; v.uHaze.value.set(...(s.haze || [0, 0, 0, 0])); v.uMid.value.set(...(s.mid || [0, 0, 0, 0])); v.uDisc.value.set(...(s.sun || [0, 0, 0, 0])); v.uAur.value.set(...(s.aur || [0, 0, 0, 0])); dome.material.uniforms.uOpen.value.set(...[...(s.open || []), 0, 0, 0, 0].slice(0, 4)); v.uCl.value.set(...(s.sky[4] || [0, ...(s.disc || [.99955, .9998, 9])])); v.tCl.value = s.clouds || null; }
  sun.color.set(s.color); sun.position.copy(sunDir).multiplyScalar(d).add(sun.target.position.set(at[0], 2, at[1]));
  Object.assign(sun.shadow.camera, { left: -r[0], right: r[0], top: r[1], bottom: -r[1], near: 1, far: Math.max(90, 2.2 * d) }); sun.shadow.camera.updateProjectionMatrix();
}
// A sky's clouds are baked once play begins, a strip of the march a frame (follow, below; a strip is under 1 ms on this GPU; whole, in the frame that
// entered the hotel hallway, two skies were a 50 ms frame here and far longer on a slow GPU), so they are there before any door onto that sky is reached.
// One needed sooner is finished at once: when it is the live sky or a zone with a portal onto it is entered, and by under() (a teleport).
// The load's probe bakes (bakingU) see a sky without them.
const cloud = (k, strips = 1e9) => { const s = skies[k]; if (bakingU.value || !s?.sky?.[4] || s.clouds) return;
  s.baking ||= bakeClouds(s); while (!s.clouds && strips-- > 0) s.baking.next(); if (s.clouds) { s.baking = null; if (k === skyNow) aim(k, aimed); } };
function setSky(k, p = camera.position, z = null) { // p: the eye it is for (a spot's ground); z: the zone entered (its portals' far skies baked now)
  const o = spotOf(k, p); cloud(k); if (z) for (const e of ends) if (e.zone === z && e.to?.zone) cloud(e.to.zone.sky);
  if (k === skyNow) { if (o !== aimed) { aim(k, o); if (skies[k].light > 0) sun.shadow.needsUpdate = renderer.shadowMap.needsUpdate = true; } return; } // the same sky, another spot of it: aimed there and drawn again
  const old = skyNow, was = aimed, sh = sun.shadow; skyNow = cur = k; const s = skies[k];
  aim(k, o); sun.intensity = sun.userData.light = s.light;
  if (s.light > 0) {
    const far = fars[fk(k, o)];
    if (far?.full && far.map && sh.map) { // crossing into the far sky: its map is drawn already (whole: from the plane an opening shows everything), and this side's becomes the far one (a swap, no redraw)
      [sh.map, far.map] = [far.map, sh.map]; [sh.drawn, far.drawn] = [far.drawn, sh.drawn]; _m.copy(sh.matrix); sh.matrix.copy(far.matrix); far.matrix.copy(_m); delete fars[fk(k, o)];
      if (skies[old]?.light > 0) fars[fk(old, was)] = Object.assign(far, { k: old, o: was, rect: [0, 0, FULL.x, FULL.y] });
      else drop(far); // leaving a dark sky (courts): don't retain an unrendered far map for it
      sun.updateMatrixWorld(); sun.target.updateMatrixWorld(); sh.updateMatrices(sun); // its camera as it drew that map (shadows.js boxes the loose things by it)
      sh.loose = renderer.shadowMap.needsUpdate = true; // the loose things that moved since it was drawn (shadows.js, by its record)
    } else { if (far) drop(far); sh.needsUpdate = renderer.shadowMap.needsUpdate = true; } // sky k's far map, not whole, is drawn again when next needed
  } else sh.needsUpdate = false;
  for (const q of Object.values(skies)) for (const o of q.show) o.visible = false;
  for (const o of s.show) o.visible = true;
  const listed = new Set(Object.values(skies).flatMap(q => q.show)); for (const q in skies) own[q] = [];
  // the lamps' shadow maps stand: each is drawn with its own place's sky shown (shadows.js), whatever sky is live. All nine were asked again here,
  // from before that rule: up to 30 M triangles in the one frame of every crossing between skies
  scene.traverse(o => { if (o.isMesh && !listed.has(o) && !o.material.uniforms?.tMirror) { const m = skyOfMesh(o); if (m) { o.visible = m === k; own[m]?.push(o); } } });
}
// A place under another sky seen through a portal (portals.js): under(k) puts the sun, the dome, what only sky k shows and the sun's shadow map
// as they are under sky k, and returns the way back; nested (a picture inside a picture) it goes from whatever sky is put now (cur), back
// to this side's too. Sky k's shadow map is a second one of the same size, drawn whole once when first needed and swapped in when you cross to
// it (setSky), so a far place is lit and shadowed exactly as it is when you stand in it. Whole (256 MB) and kept FREE ms after its opening was last
// drawn: it was cut to what the opening shows from the eye and let go after 1 s, so a sideways step redrew it (a new map) nearly every frame and a
// glance back after a pause drew it again (20-450 ms frames at the terrace's sky door); whole, three far maps drawn at once cost one 22 ms frame. One such map per far sky and spot (fars: two openings onto the dusk, the glasshouse's and the terrace's, are seen from the hotel hallway at once, and one map between them was drawn again for each,
// four times a frame): the field
// shows the hotel's day and the court's dusk, and a picture nested three skies deep (hotel, field, court) must not drop the map its outer one is using.
// shortcut: a loose thing moving under the far sky while you look in from here is not redrawn in that map (it is on crossing); redraw on its shadow ask if one ever rolls there.
const fars = {}, fk = (k, o) => o ? k + '@' + spots.indexOf(o) : k, farOf = (k, o) => fars[fk(k, o)] ||= { k, o, map: null, matrix: new THREE.Matrix4(), drawn: null, t: 0, rect: null, full: false };
const liveSkyShadow = { map: null, matrix: new THREE.Matrix4(), o: null }, _m = new THREE.Matrix4(), FREE = 60000;
let draws = 0;
const FULL = sun.shadow.mapSize.clone(), _c = new THREE.Vector3();
const drop = far => { far.map?.dispose(); far.map = far.drawn = far.rect = null; far.full = false; };
const farSize = far => far.rect ? [far.rect[2] - far.rect[0], far.rect[3] - far.rect[1]] : [0, 0]; // texels; its memory is 4 bytes a texel (D24 depth-only)
// Every opening onto another sky casts in its own sky's sun map, near (where you stand) and far (seen through) alike: a block over it, 2 to 32 cm
// on the far side of its plane. The sun from there comes from where the other place really is (the lido's deck lit through the hallway's door,
// a leaf just past the plane flaring as it swung). Writing nothing, added to the scene only while a sun map of that sky is drawn, so both
// maps hold the same casters and one is swapped in for the other on crossing. Both sides cast (by default only back faces, 2 cm off a leaf).
const seals = {}, sealsOf = k => seals[k] ||= ends.filter(e => (e.zone?.sky || 'day') === k && e.to?.zone && (e.to.zone.sky || 'day') !== k).map(e => { const q = Object.assign(new THREE.Mesh(sealGeo, sealMat), { castShadow: true, matrixAutoUpdate: false, matrixWorldAutoUpdate: false, frustumCulled: false });
  q.matrixWorld.compose(_c.copy(e.p).addScaledVector(e.n, -.17).setY(e.p.y + e.h / 2), _sq.setFromAxisAngle(_up, e.ry), _c2.set(e.w + .1, e.h + .1, .3)); return q; }); // world matrix by hand: the far draw runs with the scene's world update off
const sealGeo = new THREE.BoxGeometry(1, 1, 1), sealMat = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, shadowSide: THREE.DoubleSide });
const _sq = new THREE.Quaternion(), _up = new THREE.Vector3(0, 1, 0), _c2 = new THREE.Vector3();
sun.shadow.sunSeals = true;
initializeSunCasters(() => sealsOf(cur));
let cur, depth = 0; const back = []; // cur: the sky put now; back: each nesting level's way back
// three draws a shadow map only inside a render() (its programs need the render state): the far one is drawn by the one empty mesh of a scene of its own, as it is drawn
const kick = new THREE.Scene(), km = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(9), 3)), new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, depthTest: false }));
km.frustumCulled = false; kick.add(km); km.onBeforeRender = () => {
  renderer.shadowMap.needsUpdate = true; // the stand-in pass cleared it
  drawShadowMaps([sun], scene, camera); // raw traversal, inside the stand-in render state
};
// Stand-ins for the scene's lights in that scene, the same kinds and counts (three passes over them: their shadows neither auto nor asked), so
// the far map's casters key to the depth programs the near map's draw compiled at load; with no lights they keyed apart and compiled on first sight
const stand = new Map(), standIn = () => { scene.traverse(o => { if (!o.isLight || stand.has(o)) return; const p = new o.constructor(); p.castShadow = o.castShadow; p.map = o.map ?? null;
  if (p.shadow) p.shadow.autoUpdate = p.shadow.needsUpdate = false;
  if (o.isSpotLight) p.shadow.lampAtlasBlock = o.shadow.lampAtlasBlock;
  stand.set(o, p); kick.add(p); });
  for (const [o, p] of stand) { let v = !!o.parent; for (let q = o; q && v; q = q.parent) v = q.visible; p.visible = v; } };
function shown(k) { // what sky k shows visible, what the one put now shows hidden (also for a lamp's shadow map under its place's sky, shadows.js); returns the way back
  if (!k || k === cur || !skies[k]) return null;
  const off = seeThrough.off ? new Set(seeThrough) : null, vis = [], swap = (o, v) => { if (o.visible !== v && !(v && off?.has(o))) { vis.push(o); o.visible = v; } }; // off: the AO pass hides these (post.js); a far picture in it keeps them hidden (sky k's clouds and grass took AO: dark grain on the sky seen through)
  for (const q of Object.values(skies)) for (const o of q.show) swap(o, false);
  for (const o of skies[k].show) swap(o, true);
  for (const o of own[cur] || []) swap(o, false); for (const o of own[k] || []) swap(o, true);
  return () => { for (const o of vis) o.visible = !o.visible; };
}
function under(k, v) { // v: the eye taken through (its spot)
  if (!k || k === cur || !skies[k]) return null;
  cloud(k); const s = sun.shadow, SM = renderer.shadowMap, b = back[depth] ||= { m: new THREE.Matrix4() };
  Object.assign(b, { k: cur, o: aimed, i: sun.intensity, l: sun.userData.light, map: s.map, nu: s.needsUpdate, up: SM.needsUpdate, unshow: shown(k) }); (b.size ||= new THREE.Vector2()).copy(s.mapSize); b.m.copy(s.matrix); depth++;
  b.at = { ...sunNear.at }; b.max = { ...sunNear.max };
  const restore = () => { Object.assign(sunNear.at, b.at); Object.assign(sunNear.max, b.max); depth--; b.unshow?.(); cur = b.k; aim(b.k, b.o); sun.intensity = b.i; sun.userData.light = b.l; sun.updateMatrixWorld(); sun.target.updateMatrixWorld(); s.updateMatrices(sun); // its camera back on this sun (a far draw left it on that one: physics.js reshade asked nothing for a ball rolling in the field)
    s.map = b.map; s.matrix.copy(b.m); s.mapSize.copy(b.size); s.needsUpdate = b.nu; SM.needsUpdate = b.up; };
  try {
    if (cur === skyNow) { liveSkyShadow.map = s.map; liveSkyShadow.matrix.copy(s.matrix); liveSkyShadow.o = aimed; }
    const o = k === skyNow ? liveSkyShadow.o : spotOf(k, v?.position); aim(k, o); cur = k; sun.intensity = skies[k].light * (b.l ? b.i / b.l : 1); sun.userData.light = skies[k].light; sun.updateMatrixWorld(); sun.target.updateMatrixWorld();
    if (k === skyNow) { s.map = liveSkyShadow.map; s.matrix.copy(liveSkyShadow.matrix); s.mapSize.copy(FULL); } // back to this side's, inside a far picture
    else if (skies[k].light > 0) { const far = farOf(k, o); far.t = performance.now();
      if (!far.map) { // drawn once, whole (aim() put the camera on the whole map)
        s.mapSize.copy(FULL); s.map = sunRT(FULL.x, FULL.y); s.needsUpdate = SM.needsUpdate = true;
        const ac = renderer.autoClear, cp = renderer.clippingPlanes; renderer.autoClear = false; renderer.clippingPlanes = []; // three's own shadow pass turns clipping off; this draw is not in it: the portal's clip plane (core.js), taken in the eye's space, cut every caster away
        try { standIn(); renderer.render(kick, camera); }
        catch (error) { s.map?.dispose(); throw error; }
        finally { renderer.autoClear = ac; renderer.clippingPlanes = cp; }
        Object.assign(far, { map: s.map, rect: [0, 0, FULL.x, FULL.y], full: true, drawn: s.record?.() }); far.matrix.copy(s.matrix); draws++; }
      s.map = far.map; s.matrix.copy(far.matrix); s.mapSize.set(...farSize(far)); }
    s.needsUpdate = false; SM.needsUpdate = false; // nothing is drawn into a shadow map under another sky than this side's
    Object.assign(sunNear.at, k === skyNow ? N.at : OFF); Object.assign(sunNear.max, k === skyNow ? N.max : OFF_MAX); // shortcut: a place under another sky seen through a portal has its far map alone (no near map of its own; fine at the distance it is seen from); give it one if one is ever looked at from close by
    return restore;
  } catch (error) { restore(); throw error; }
}
setInterval(() => { for (const far of Object.values(fars)) if (far.map && !depth && performance.now() - far.t > FREE) drop(far); }, 250); // the far map, unused a while (its opening out of sight), let go
setSky('day');

// The near map (core.js sunNear): a second sun map, 4096 texels square over 16 m of ground round the feet (4 mm texels across the sun and along it
// at any height of sun), the sky's own map past it. The sky's camera with its sides drawn in: the same direction and depth range, so its uv is the far map's
// scaled and shifted (sunNear.at) and the contact rule's depths hold. Snapped to its texels; moved and drawn again when the feet are 2 m from its middle,
// on a change of sky or aim (follow), and inside the box round a loose thing that moved (shadows.js, as for the far map). Only the live sky's (under() turns it off).
const nearLight = new THREE.DirectionalLight(); // never added to the scene: light counts/program keys stay unchanged
nearLight.matrixWorld = sun.matrixWorld; nearLight.target = sun.target; nearLight.castShadow = true;
const OFF = { ...sunNear.at }, OFF_MAX = { ...sunNear.max }, _n = new THREE.Vector3(), N = nearLight.shadow;
const NEAR_T = sunNear.depth.image.width;
sunNear.map = sunRT(NEAR_T, NEAR_T, sunNear.depth, () => { N.needsUpdate = renderer.shadowMap.needsUpdate = true; });
N.copy(sun.shadow); // distinct camera identity, projection uploads and coverage record
Object.assign(N, { sunSeals: true, autoUpdate: false, map: sunNear.map, drawn: null, needsUpdate: false, loose: false, box: null, key: null,
  inv: new THREE.Matrix4(), at: { ...OFF }, max: { ...OFF_MAX }, next: null, nextMax: null });
N.mapSize.set(sunNear.map.width, sunNear.map.height);
N.follow = (x, y, z) => { // once a frame, the feet
  if (cloudsWarm) cloud(Object.keys(skies).find(k => skies[k].sky?.[4] && !skies[k].clouds), 1); // the next strip of a sky's clouds not yet baked
  const s = sun.shadow, key = sun.intensity > 0 && skyNow + spots.indexOf(aimed);
  if (key !== N.key) { N.key = key; N.box = N.c = null; Object.assign(sunNear.at, N.at = { ...OFF }); Object.assign(sunNear.max, N.max = { ...OFF_MAX }); if (!key) return; sun.updateMatrixWorld(); sun.target.updateMatrixWorld(); s.updateMatrices(sun); N.inv.copy(s.camera.matrixWorldInverse); N.camera.copy(s.camera); }
  if (!key) return;
  const h = (skies[skyNow].nearM || NEAR_M) / 2, sy = sunDir.y, hy = h * sy, tx = 2 * h / N.map.width, ty = 2 * hy / N.map.height; _n.set(x, y, z).applyMatrix4(N.inv); // in the sun camera's space: ground across the sun is x, along it y times the sun's sine
  if (N.c && Math.hypot(_n.x - N.c[0], (_n.y - N.c[1]) / sy) < Math.max(2, h / 6)) return; // a wider map (a sky's nearM) moves less often
  const cx = Math.round(_n.x / tx) * tx, cy = Math.round(_n.y / ty) * ty, c = s.camera, T = N.map.width; N.c = [cx, cy];
  // cut to the sky map's own ground in whole texels, drawn into the corner of the target: never drawn where it cannot apply (in the mall, outside the day's map, it
  // drew a caster no far map draws and compiled a program after load); one texel past the sky map's side at most, the sliver at its rim still drawn
  const b = [Math.max(cx - h, Math.floor(c.left / tx) * tx), Math.min(cx + h, Math.ceil(c.right / tx) * tx), Math.max(cy - hy, Math.floor(c.bottom / ty) * ty), Math.min(cy + hy, Math.ceil(c.top / ty) * ty)];
  if (b[1] <= b[0] || b[3] <= b[2]) { N.box = null; Object.assign(sunNear.at, N.at = { ...OFF }); Object.assign(sunNear.max, N.max = { ...OFF_MAX }); return; }
  const mw = Math.round((b[1] - b[0]) / tx), mh = Math.round((b[3] - b[2]) / ty);
  N.box = b; N.mapSize.set(mw, mh);
  Object.assign(N.camera, { left: b[0], right: b[1], bottom: b[2], top: b[3] }).updateProjectionMatrix();
  N.next = { x: (c.right - c.left) / (tx * T), y: (c.top - c.bottom) / (ty * T), z: (c.left - b[0]) / (tx * T), w: (c.bottom - b[2]) / (ty * T) };
  N.nextMax = { x: mw / T, y: mh / T };
  N.needsUpdate = renderer.shadowMap.needsUpdate = true;
};
N.reset = () => { N.key = null; };
N.draw = draw => {
  if (cur !== skyNow || !N.box) return;
  const full = N.needsUpdate;
  draw(nearLight);
  if (full && N.next) { Object.assign(sunNear.at, Object.assign(N.at, N.next)); Object.assign(sunNear.max, Object.assign(N.max, N.nextMax)); N.next = N.nextMax = null; } // publish only after the map is drawn
};
const farSun = (k, p) => { const m = k === cur ? null : k === skyNow ? liveSkyShadow : (p ? fars[fk(k, spotOf(k, p))] : Object.values(fars).find(q => q.k === k && q.map)) || null; return m?.map ? { map: m.map, matrix: m.matrix, dir: _d.set(...skies[k].dir).normalize() } : null; }, _d = new THREE.Vector3(); // sky k's sun and shadow map if not the one put now (post.js: shafts past an opening onto another sky; this side's, from inside dev.under)
const farMap = () => ({ maps: Object.values(fars).filter(q => q.map).map(q => ({ k: q.k, rect: q.rect, size: farSize(q), MB: farSize(q)[0] * farSize(q)[1] * 4 / 2 ** 20 })), draws }); // tools: the far skies' maps now
export { sky, dome, sun, skies, skyNow, setSky, under, shown, farSun, farMap, N as nearSun };
