// Shadow coverage and static lamp cache. Physics owns the membership of looseRoot;
// this traversal list never reparents the moving meshes.
import * as THREE from 'three';
import { renderer } from './core.js';
import { lights } from './lights.js';
import { sun, shown as skyShown, nearSun } from './sky.js';
import { drawShadowMaps, initializeShadowCache } from './shadow-pass.js';
export const looseRoot = new THREE.Object3D();

const SM = renderer.shadowMap, gl = renderer.getContext(), atlas = lights[0].shadow.map, noClear = () => {};
let cache = null; // the lamps' atlas without the loose things: each lamp's block copied when it is drawn in full
const _s = new THREE.Sphere(), _sm = new THREE.Matrix4(), _f = new THREE.Frustum(), _m = new THREE.Matrix4(), _v = new THREE.Vector4(), _lo = new THREE.Vector3(), _hi = new THREE.Vector3(), _c = Array.from({ length: 8 }, () => new THREE.Vector4());
function blit(a, b, [x0, y0, x1, y1]) { // texels [x0, x1) x [y0, y1) of render target a into b, colour and depth; three's record of the bindings left as its own copies leave it
  const st = renderer.state, P = renderer.properties;
  st.bindFramebuffer(gl.READ_FRAMEBUFFER, P.get(a).__webglFramebuffer); st.bindFramebuffer(gl.DRAW_FRAMEBUFFER, P.get(b).__webglFramebuffer);
  try { for (const bit of [gl.COLOR_BUFFER_BIT, gl.DEPTH_BUFFER_BIT]) gl.blitFramebuffer(x0, y0, x1, y1, x0, y0, x1, y1, bit, gl.NEAREST); // apart: one blit of both is ten times slower (ANGLE)
  } finally { st.bindFramebuffer(gl.READ_FRAMEBUFFER, null); st.bindFramebuffer(gl.DRAW_FRAMEBUFFER, null); }
}
function cover(o, s) { // the texels o can be drawn to in shadow s's map (its cameras as last drawn): a lamp's, per view (lights.js), else one box
  if (!o.visible || o.count === 0) return null;
  return s.views ? s.views.map(v => box(o, v.m, v.r)) : box(o, _sm.multiplyMatrices(s.camera.projectionMatrix, s.camera.matrixWorldInverse), [0, 0, s.mapSize.x, s.mapSize.y]); // mapSize: the near map is drawn into a corner of its target (sky.js)
}
const grow = (u, q) => { u[0] = Math.min(u[0], q[0]); u[1] = Math.min(u[1], q[1]); u[2] = Math.max(u[2], q[2]); u[3] = Math.max(u[3], q[3]); };
function box(o, m, [X, Y, W, H]) { // o's bounding box under the view matrix m, projected, rounded out, in the viewport's texels
  _m.copy(m); let lo, hi; // the corners of its geometry's box, or round an instanced mesh's sphere (in the world)
  if (o.isInstancedMesh) { if (!o.boundingSphere) o.computeBoundingSphere(); _s.copy(o.boundingSphere).applyMatrix4(o.matrixWorld); lo = _lo.setScalar(-_s.radius).add(_s.center); hi = _hi.setScalar(_s.radius).add(_s.center); }
  else { const g = o.geometry; if (!g.boundingBox) g.computeBoundingBox(); lo = g.boundingBox.min; hi = g.boundingBox.max; _m.multiply(o.matrixWorld); } // a door's leaf: its sphere is twice its size
  for (let k = 0; k < 8; k++) _c[k].set(k & 1 ? hi.x : lo.x, k & 2 ? hi.y : lo.y, k & 4 ? hi.z : lo.z, 1).applyMatrix4(_m);
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9, past = 0; const at = q => { x0 = Math.min(x0, q.x / q.w); x1 = Math.max(x1, q.x / q.w); y0 = Math.min(y0, q.y / q.w); y1 = Math.max(y1, q.y / q.w); };
  for (let k = 0; k < 8; k++) { const a = _c[k], da = a.z + a.w; if (da >= 0) { at(a); if (a.z > a.w) past++; } // the box cut at the lamp's near plane (as the GPU cuts it), not
    for (const b of [1, 2, 4]) if (!(k & b)) { const q = _c[k | b], db = q.z + q.w; if (da < 0 !== db < 0) at(_v.copy(a).lerp(q, da / (da - db))); } } // a corner behind the lamp taken as anywhere (a lamp just above a doorway: the whole map, every frame of its door's swing)
  if (x0 > x1 || past === 8) return null; // wholly behind the lamp or past its reach (a door's copy 200 m above the portal room's lamps)
  x0 = X + Math.max(0, Math.floor((x0 + 1) / 2 * W) - 1); y0 = Y + Math.max(0, Math.floor((y0 + 1) / 2 * H) - 1); x1 = X + Math.min(W, Math.ceil((x1 + 1) / 2 * W) + 1); y1 = Y + Math.min(H, Math.ceil((y1 + 1) / 2 * H) + 1);
  return x0 < x1 && y0 < y1 ? [x0, y0, x1, y1] : null;
}
const pose = o => [o.visible, o.count, o.instanceMatrix?.version, ...o.matrixWorld.elements]; // what decides what o draws
for (const s of [sun.shadow, nearSun]) s.record = () => new Map(looseRoot.children.map(o => [o, [pose(o), cover(o, s)]])); // where each loose thing stood and drew, in the map just drawn (sky.js keeps the far map's)
function renderCachedShadows(ls, scene, cam) {
  if (!SM.enabled || !SM.needsUpdate) return;
  const target = renderer.getRenderTarget(), face = renderer.getActiveCubeFace(), level = renderer.getActiveMipmapLevel(); // the blits rebind: put back what three was drawing to
  try {
    const sunDraw = (light = sun) => { if (light.shadow.needsUpdate || light.shadow.loose) { const s = light.shadow, m = s.map, u = [1e9, 1e9, -1e9, -1e9]; // the sun, loose things and all: in full when asked, else
      if (!s.needsUpdate && m && s.drawn) for (const o of looseRoot.children) { const [p0, r0] = s.drawn.get(o) || [], p = pose(o); if (!p0 || p.some((v, i) => v !== p0[i])) for (const q of [r0, cover(o, s)]) if (q) grow(u, q); }
      else u.splice(0, 4, -1, 0, 0, 0); // only where what moved was and is (a drifting ring asks every step: the whole map was .3 ms at 1440p, the ring's box a fraction)
      if (u[0] < u[2]) { const W = s.mapSize.x, H = s.mapSize.y, crop = u[0] >= 0; s.needsUpdate = true;
        if (crop) { // the box alone: drawn and cleared within the scissor, and three culls by the box's frustum (its camera unchanged: narrowing it changed every texel's depth in its last bits)
          m.scissor.set(u[0], u[1], u[2] - u[0], u[3] - u[1]); m.scissorTest = true; const x0 = u[0] / W * 2 - 1, x1 = u[2] / W * 2 - 1, y0 = u[1] / H * 2 - 1, y1 = u[3] / H * 2 - 1;
          s.getFrustum = function () { _m.set(2 / (x1 - x0), 0, 0, -(x1 + x0) / (x1 - x0), 0, 2 / (y1 - y0), 0, -(y1 + y0) / (y1 - y0), 0, 0, 1, 0, 0, 0, 0, 1).multiply(this.camera.projectionMatrix).multiply(this.camera.matrixWorldInverse); return _f.setFromProjectionMatrix(_m); }; }
        try { drawShadowMaps([light], scene, cam); } finally { if (m) m.scissorTest = false; delete s.getFrustum; }
        SM.needsUpdate = true; s.drawn = s.record(); }
      s.loose = s.needsUpdate = false; } };
    if (ls.includes(sun)) { sunDraw(); if (nearSun.needsUpdate || nearSun.loose) nearSun.draw(sunDraw); }
    const all = ls.filter(l => l !== sun && (l.shadow.needsUpdate || l.shadow.loose)), full = all.filter(l => l.shadow.needsUpdate || !l.shadow.cached), kids = looseRoot.children;
    if (full.length) { // in full: everything but the loose things, kept
      const shown = kids.map(m => m.visible); kids.forEach(m => m.visible = false);
      try {
        for (const l of full) l.shadow.needsUpdate = true;
        const sk = l => l.e?.zone.sky || 'day'; // each lamp under its own place's sky: a lamp ranked through a portal into a place under another sky drew its map with that place hidden (no shadows in the picture through)
        // one lamp at a time, three's clear held to its block
        for (const k of new Set(full.map(sk))) { const back = skyShown(k); try { for (const l of full.filter(l => sk(l) === k)) { atlas.scissor.set(...l.shadow.block); atlas.scissorTest = true; drawShadowMaps([l], scene, cam); SM.needsUpdate = true; } } finally { atlas.scissorTest = false; back?.(); } }
      } finally { kids.forEach((m, i) => m.visible = shown[i]); }
      if (!cache) { cache = new THREE.WebGLRenderTarget(atlas.width, atlas.height, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }); renderer.initRenderTarget(cache); }
      for (const { shadow: s } of full) { const [x, y, w, h] = s.block; blit(atlas, cache, [x, y, x + w, y + h]); s.cached = true; }
    }
    for (const l of all) { const s = l.shadow, was = s.drawn; s.drawn = new Map(kids.map(o => [o, [pose(o), cover(o, s)]]));
      if (!full.includes(l)) { const u = s.views.map(() => [1e9, 1e9, -1e9, -1e9]); // per view, one box round where what moved was and is: a blit costs more than its texels (ANGLE)
        for (const [o, [p, r]] of s.drawn) { const [p0, r0] = was.get(o); if (p.some((v, i) => v !== p0[i])) for (const q of [r0, r]) if (q) q.forEach((b, v) => b && grow(u[v], b)); }
        const go = u.filter(b => b[0] < b[2]); if (go.length) for (const b of go) blit(cache, atlas, b); else { s.loose = false; continue; } } // nothing that moved reaches this map, before or now: it is as it was (a lamp near a swinging door whose cone misses it)
      s.needsUpdate = true; s.loose = false; }
    const clear = renderer.clear; renderer.clear = noClear; // the loose things over the static depth just put back; outside the box they draw what is there
    try { drawShadowMaps(ls, looseRoot, cam); } finally { renderer.clear = clear; }
  } catch (error) {
    // A failed static pass may have cleared a light's ask before its cache copy.
    // Retry from complete maps, never from a partially restored atlas.
    for (const light of ls) light.shadow.needsUpdate = true;
    SM.needsUpdate = true;
    throw error;
  } finally { renderer.setRenderTarget(target, face, level); }
}
initializeShadowCache(renderCachedShadows);
