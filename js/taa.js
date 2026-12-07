// Temporal supersampling. Each frame the main camera's projection is shifted by a sub-pixel step of a Halton (2, 3) sequence, for the
// whole frame (the scene, the AO's normals and depth, the water's and portals' pictures, the sky: all copy camera.projectionMatrix), and
// this pass blends the frame into a history carried over frames, after atmos (AO, fog, shafts: still HDR) and before bloom and film.
// Why: a lit sliver thinner than a quarter pixel (a ledge's lip, a door's kick plate) is hit by some of the 4 MSAA samples here and
// missed there, and the display curve makes one hit of four look half bright: a dashed line. 16 jitter steps x 4 samples settle it.
// History is taken from where this point was last frame (its depth and both frames' cameras, as js/ao.js does; camera motion only),
// filtered Catmull-Rom (bilinear softens), and held inside this frame's 3 x 3 neighbourhood (variance box in YCoCg of a tone-mapped
// value, so one bright sample does not dominate). Where the history's depth is the depth expected there (the same surface, still),
// the box is wider: a thin line missed by every sample of this frame stays in the history instead of flickering at the jitter's rate;
// where it is not (a ring, a ball, a door leaf moving, or just uncovered) the box is tight, so nothing trails.
// What moves or changes on its own (no motion vectors here) is marked, per pixel, in the alpha of the AO's normal picture (post.js; 1 there
// otherwise): a door leaf, the lift's doors and dials, a loose ball or ring on a frame its pose changed (`movers`), the water and every tile
// its light falls on while its waves live (`changing`, water.js). Under the mark the box is tight and the frame weighs 3/4 (a full fresh frame alone only adds the jitter's crawl): what
// moves stays as sharp as drawn, its texture does not slide through its own past, and nothing trails. A new moving thing adds its meshes
// to `movers` (once; marked only on frames its matrix, instances, visibility or material change) or a function to `changing`.
// Resets: with js/ao.js's (teleport, dev.reset, a resize or quality change, a 2 m jump), re-based on a portal crossing as it is.
import * as THREE from 'three';
import { Pass, FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { camera, quadVS, uLod } from './core.js';
import { state as aoState } from './ao.js';

const taa = { on: !new URLSearchParams(location.search).has('dev'), lod: -1 }; // lod: the library's texture bias while the pass runs (js/mat.js lBias): the jitter gathers the samples a finer mip needs (walking sharp 73 -> 94 % in the hallway) // under ?dev off unless asked (dev.taa = true): the tools' pictures stay as they were
const halton = (i, b) => { let f = 1, r = 0; for (; i > 0; i = Math.floor(i / b)) { f /= b; r += f * (i % b); } return r; };
const JIT = Array.from({ length: 16 }, (_, i) => [halton(i + 1, 2) - .5, halton(i + 1, 3) - .5]);
const s = { n: 0, was: false, on: false, P0: new THREE.Matrix4(), PI0: new THREE.Matrix4(), pV: new THREE.Matrix4(), pP: new THREE.Matrix4() }, _m = new THREE.Matrix4();

function begin(w, h) { // before the frame: jitter the camera (the step from the drawn frame count, so dev.step is deterministic)
  if (!(s.on = taa.on)) { s.was = false; return false; }
  if (!s.was || aoState.drop || camera.userData.cut === true) s.n = 0; // a fresh start: drawn unjittered, as a cut's picture always was
  s.P0.copy(camera.projectionMatrix); s.PI0.copy(camera.projectionMatrixInverse);
  const [x, y] = s.n ? JIT[(s.n - 1) % 16] : [0, 0], e = camera.projectionMatrix.elements;
  e[8] += 2 * x / w; e[9] += 2 * y / h; camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert(); uLod.value = taa.lod;
  return true;
}
function end() { uLod.value = 0; camera.projectionMatrix.copy(s.P0); camera.projectionMatrixInverse.copy(s.PI0); s.n++; s.was = true; } // game logic and culling outside the frame see the plain camera

const rt = () => new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false });
const resolve = new THREE.ShaderMaterial({ name: 'taa.resolve', depthTest: false, depthWrite: false, blending: THREE.NoBlending,
  uniforms: { tCur: { value: null }, tHist: { value: null }, tDepth: { value: null }, tMark: { value: null }, uPI: { value: camera.projectionMatrixInverse }, uP0: { value: s.P0 }, uReV: { value: new THREE.Matrix4() }, uPP: { value: s.pP }, uReset: { value: 1 } },
  defines: { MKBOX: '1.', MKW: '.75' }, vertexShader: quadVS,
  // history: rgb HDR, a: the eye distance it was drawn at
  fragmentShader: `uniform sampler2D tCur, tHist, tMark; uniform highp sampler2D tDepth; uniform mat4 uPI, uP0, uReV, uPP; uniform float uReset;
    vec3 tm(vec3 c) { return c / (1. + max(c.r, max(c.g, c.b))); } // reversible tone map: blending and clipping weigh like the eye, not like HDR (at the film's exposure it scored worse)
    vec3 itm(vec3 c) { return c / max(1. - max(c.r, max(c.g, c.b)), 1e-3); }
    vec3 ycc(vec3 c) { return vec3(dot(c, vec3(.25, .5, .25)), dot(c, vec3(.5, 0., -.5)), dot(c, vec3(-.25, .5, -.25))); }
    vec3 rgbOf(vec3 y) { return vec3(y.x + y.y - y.z, y.x + y.z, y.x - y.y - y.z); }
    vec3 catmull(vec2 uv, vec2 sz) { // Catmull-Rom from 5 bilinear taps (the corners' weights are small and left out)
      vec2 sp = uv * sz, t1 = floor(sp - .5) + .5, f = sp - t1, f2 = f * f, f3 = f2 * f;
      vec2 w0 = f2 - .5 * (f3 + f), w1 = 1.5 * f3 - 2.5 * f2 + 1., w3 = .5 * (f3 - f2), w2 = 1. - w0 - w1 - w3, w12 = w1 + w2;
      vec2 t0 = (t1 - 1.) / sz, t3 = (t1 + 2.) / sz, t12 = (t1 + w2 / w12) / sz;
      vec3 c = texture2D(tHist, vec2(t12.x, t0.y)).rgb * (w12.x * w0.y) + texture2D(tHist, vec2(t0.x, t12.y)).rgb * (w0.x * w12.y) + texture2D(tHist, t12).rgb * (w12.x * w12.y)
        + texture2D(tHist, vec2(t3.x, t12.y)).rgb * (w3.x * w12.y) + texture2D(tHist, vec2(t12.x, t3.y)).rgb * (w12.x * w3.y);
      return max(c / (w12.x * w0.y + w0.x * w12.y + w12.x * w12.y + w3.x * w12.y + w12.x * w3.y), 0.);
    }
    void main() {
      ivec2 p = ivec2(gl_FragCoord.xy), mx = textureSize(tCur, 0) - 1; vec2 sz = vec2(mx + 1), uv = (vec2(p) + .5) / sz;
      vec3 m1 = vec3(0.), m2 = vec3(0.), c0; float dn = texture2D(tDepth, uv).x, mk = 0.; vec2 no = vec2(0.);
      for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
        vec3 c = ycc(tm(texelFetch(tCur, clamp(p + ivec2(x, y), ivec2(0), mx), 0).rgb)); m1 += c; m2 += c * c;
        if (x == 0 && y == 0) c0 = c; mk = max(mk, 1. - texture2D(tMark, uv + vec2(x, y) / sz).a); // moving or changing here or beside: its silhouette too
        float d = texture2D(tDepth, uv + vec2(x, y) / sz).x; if (1. - d > (1. - dn) * 1.05) { dn = d; no = vec2(x, y); } } // a neighbour 5 % nearer (1 - depth goes as 1 / distance): a silhouette moves with what is in front; a plane's own slope is not one (its neighbour's motion smeared it)
      m1 /= 9.; vec3 sd = sqrt(max(m2 / 9. - m1 * m1, 0.));
      vec4 v = uPI * vec4(vec3(uv + no / sz, dn) * 2. - 1., 1.); vec3 vp = v.xyz / v.w;
      vec4 a = uP0 * vec4(vp, 1.), pv = uReV * vec4(vp, 1.), b = uPP * pv; // this frame and last unjittered: standing still, the history is exactly under the pixel
      vec2 mv = (b.xy / b.w - a.xy / a.w) * .5, hp = uv + mv; float z = -vp.z, speed = length(mv * sz);
      vec3 o = c0;
      if (uReset < .5 && b.w > 0. && all(greaterThan(hp, vec2(0.))) && all(lessThan(hp, vec2(1.)))) {
        vec3 h = ycc(tm(catmull(hp, sz))); float zh = texture2D(tHist, hp).a, zp = -pv.z;
        float same = (1. - smoothstep(.01, .03, abs(zh - zp) / zp)) * (1. - mk); // the history shows the surface that is here: wider box (thin lines kept)
        vec3 e = sd * mix(mix(1.25, 2.5, same), MKBOX, mk) + same * .25 * m1.x + 1e-4, d = h - m1, u = abs(d) / e; // .25 of the local brightness: what a sliver missed this frame may add
        float k = max(u.x, max(u.y, u.z)); if (k > 1.) h = m1 + d / k;
        vec2 fr = fract(hp * sz - .5); fr = min(fr, 1. - fr); float off = .7 * length(fr) * clamp(speed * 8., 0., 1.);
        o = mix(h, c0, max(min(.5, mix(.1, .05, same) + .06 * speed + off), MKW * mk)); // + off: a resample between texels softens the history, one on a texel centre does not (walking, sharp fell to 55-75 % without it) // the same surface still: 20 frames (at 10 an edge's jitter still showed: 420 px of frame-3m changing over 12 levels, against 32); moving: each resample softens the history, so it counts for less (near grass walked past smeared)
      }
      gl_FragColor = vec4(itm(rgbOf(o)), z);
    }`,
});
// no sharpen: a plain one in this copy tripled thin.mjs's score; a contrast-adaptive one (AMD CAS, k 1) made it 22.6 k from 6.5 k
const copy = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, blending: THREE.NoBlending, uniforms: { t: { value: null } }, vertexShader: quadVS,
  fragmentShader: 'uniform sampler2D t; void main() { gl_FragColor = vec4(texelFetch(t, ivec2(gl_FragCoord.xy), 0).rgb, 1.); }' });
const quad = new FullScreenQuad(resolve), hist = [rt(), rt()];
const movers = new Set(), changing = [], poses = new WeakMap(); // see the top
const markMats = new Map(), markMat = k => markMats.get(k) || markMats.set(k, new THREE.MeshNormalMaterial({ opacity: 1 - k, blending: THREE.NoBlending, depthWrite: false, depthFunc: THREE.LessEqualDepth, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 })).get(k); // not opaque (NoBlending): 1 - the mark is written; a mesh's userData.mark (default 1) is its strength
const pose = o => [o.visible, o.count, o.material, o.instanceMatrix?.version, ...o.matrixWorld.elements];
const shown = o => { for (let q = o; q; q = q.parent) if (!q.visible) return false; return true; };
function mark(r, cam) { // into the bound normal picture, its depth drawn: the movers that moved since last frame and what changes now
  const ac = r.autoClear; r.autoClear = false;
  const draw = o => { if (!shown(o)) return; const m = o.material; o.material = markMat(o.userData.mark ?? 1); try { r.render(o, cam); } finally { o.material = m; } };
  try {
    for (const o of movers) { const p = pose(o), q = poses.get(o); poses.set(o, p); if (q && !p.some((v, i) => v !== q[i])) continue; draw(o); }
    for (const f of changing) for (const o of f()) draw(o);
  } finally { r.autoClear = ac; }
}
let f = 0;
class TAAPass extends Pass { // reads the frame in `read`, writes the resolve to history and back into `read` for bloom and film
  constructor(depth, marks) { super(); this.needsSwap = false; resolve.uniforms.tDepth.value = depth; resolve.uniforms.tMark.value = marks; }
  render(r, w, read) {
    const U = resolve.uniforms, cut = aoState.cut; let fresh = s.n === 0 || aoState.k === 1; // js/ao.js dropped its history this frame: so does this
    if (hist[0].width !== read.width || hist[0].height !== read.height) { for (const t of hist) t.setSize(read.width, read.height); fresh = true; }
    if (cut && cut !== true) s.pV.multiply(_m.copy(cut).invert()); // portal: last frame's camera as seen from this side
    U.uReset.value = +fresh; U.tCur.value = read.texture; U.tHist.value = hist[f].texture; U.uReV.value.multiplyMatrices(s.pV, camera.matrixWorld);
    r.setRenderTarget(hist[f ^= 1]); quad.material = resolve; quad.render(r);
    copy.uniforms.t.value = hist[f].texture; r.setRenderTarget(read); quad.material = copy; quad.render(r);
    s.pV.copy(camera.matrixWorldInverse); s.pP.copy(s.P0);
  }
}
export { taa, TAAPass, begin, end, mark, movers, changing, s as state };
