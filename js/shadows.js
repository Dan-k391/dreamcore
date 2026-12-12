// Shadow coverage and static lamp cache. Physics owns the membership of looseRoot;
// this traversal list never reparents the moving meshes.
import * as THREE from 'three';
import { depthTarget, copyDepthRects } from './depth-target.js';
import { renderer } from './core.js';
import { lights } from './lights.js';
import { sun, shown as skyShown, nearSun } from './sky.js';
import { drawLampOverlays, drawShadowMaps, initializeShadowCache } from './shadow-pass.js';
export const looseRoot = new THREE.Object3D();

const SM = renderer.shadowMap, atlas = lights[0].shadow.map;
let cache = null; // the lamps' atlas without the loose things: each lamp's block copied when it is drawn in full
const _sm = new THREE.Matrix4(), _f = new THREE.Frustum(), _m = new THREE.Matrix4(), _v = new THREE.Vector4(), _c = Array.from({ length: 8 }, () => new THREE.Vector4());
const emptyRect = () => [Infinity, Infinity, -Infinity, -Infinity];
const hasArea = r => r[0] < r[2] && r[1] < r[3];
const edges = [1, 2, 4];
const instanceBounds = new WeakMap(), center = new THREE.Vector3(), halfSize = new THREE.Vector3();

// The ball pit's scene sphere covers the entire room. Camera faces that miss
// the balls may still see that sphere. Share the current box across light views.
function bounds(o) {
  const g = o.geometry;
  if (!g.boundingBox) g.computeBoundingBox();
  if (!o.isInstancedMesh) return g.boundingBox;
  let cached = instanceBounds.get(o);
  if (!cached) instanceBounds.set(o, cached = { box: new THREE.Box3(), count: -1, version: -1 });
  if (cached.count !== o.count || cached.version !== o.instanceMatrix.version) {
    g.boundingBox.getCenter(center);
    g.boundingBox.getSize(halfSize).multiplyScalar(.5);
    const a = o.instanceMatrix.array, end = o.count * 16;
    for (let axis = 0; axis < 3; axis++) {
      let lo = Infinity, hi = -Infinity;
      for (let i = axis; i < end; i += 16) {
        // An affine transform's box extent is |row| times the source half-size.
        const x = a[i], y = a[i + 4], z = a[i + 8];
        const mid = x * center.x + y * center.y + z * center.z + a[i + 12];
        const extent = Math.abs(x) * halfSize.x + Math.abs(y) * halfSize.y + Math.abs(z) * halfSize.z;
        lo = Math.min(lo, mid - extent);
        hi = Math.max(hi, mid + extent);
      }
      cached.box.min.setComponent(axis, lo);
      cached.box.max.setComponent(axis, hi);
    }
    cached.count = o.count;
    cached.version = o.instanceMatrix.version;
  }
  return cached.box;
}

function cover(o, s) { // the texels o can be drawn to in shadow s's map (its cameras as last drawn): a lamp's, per view (lights.js), else one box
  if (!o.visible || o.count === 0) return null;
  return s.views ? s.views.map(v => box(o, v.m, v.r)) : box(o, _sm.multiplyMatrices(s.camera.projectionMatrix, s.camera.matrixWorldInverse), [0, 0, s.mapSize.x, s.mapSize.y]); // mapSize: the near map is drawn into a corner of its target (sky.js)
}
const grow = (u, q) => { u[0] = Math.min(u[0], q[0]); u[1] = Math.min(u[1], q[1]); u[2] = Math.max(u[2], q[2]); u[3] = Math.max(u[3], q[3]); };
function box(o, m, [X, Y, W, H]) { // o's bounding box under the view matrix m, projected, rounded out, in the viewport's texels
  const { min: lo, max: hi } = bounds(o);
  _m.multiplyMatrices(m, o.matrixWorld);
  for (let k = 0; k < 8; k++) _c[k].set(k & 1 ? hi.x : lo.x, k & 2 ? hi.y : lo.y, k & 4 ? hi.z : lo.z, 1).applyMatrix4(_m);
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity, front = 0, past = 0;
  const at = q => { const x = q.x / q.w, y = q.y / q.w; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); };
  for (const a of _c) if (a.z + a.w >= 0) { at(a); front++; if (a.z > a.w) past++; }
  // Only a box straddling the near plane needs its edge intersections, just as
  // the GPU clips it. A door swinging beneath a lamp can straddle several faces.
  if (front > 0 && front < 8) for (let k = 0; k < 8; k++) { const a = _c[k], da = a.z + a.w;
    for (const b of edges) if (!(k & b)) { const q = _c[k | b], db = q.z + q.w; if (da < 0 !== db < 0) at(_v.copy(a).lerp(q, da / (da - db))); } }
  if (x0 > x1 || past === 8) return null; // wholly behind the lamp or past its reach (a door's copy 200 m above the portal room's lamps)
  x0 = X + Math.max(0, Math.floor((x0 + 1) / 2 * W) - 1); y0 = Y + Math.max(0, Math.floor((y0 + 1) / 2 * H) - 1); x1 = X + Math.min(W, Math.ceil((x1 + 1) / 2 * W) + 1); y1 = Y + Math.min(H, Math.ceil((y1 + 1) / 2 * H) + 1);
  return x0 < x1 && y0 < y1 ? [x0, y0, x1, y1] : null;
}
const snapshot = (o, s) => ({ visible: o.visible, count: o.count, version: o.instanceMatrix?.version, world: o.matrixWorld.clone(), rect: cover(o, s) });
function record(s) {
  const poses = new Map();
  for (const o of looseRoot.children) poses.set(o, snapshot(o, s));
  return poses;
}
// Partial updates keep the same shadow camera. A moving ring shouldn't
// re-project every stationary door and ball into all the lamp's faces.
function moved(s, u) {
  for (const o of looseRoot.children) {
    const p = s.drawn.get(o);
    if (p && p.visible === o.visible && p.count === o.count && p.version === o.instanceMatrix?.version && p.world.equals(o.matrixWorld)) continue;
    const next = snapshot(o, s);
    s.drawn.set(o, next);
    for (const q of [p?.rect, next.rect]) if (q) {
      if (s.views) { for (let i = 0; i < q.length; i++) if (q[i]) grow(u[i], q[i]); }
      else grow(u, q);
    }
  }
}
for (const s of [sun.shadow, nearSun]) s.record = () => record(s); // sky.js keeps the far map's own snapshot

function drawLamps(lamps, scene, cam) {
  const bySky = new Map();
  for (const l of lamps) if (l !== sun && (l.shadow.needsUpdate || l.shadow.loose)) {
    const k = l.e?.zone.sky || 'day';
    if (!bySky.has(k)) bySky.set(k, []);
    bySky.get(k).push(l);
  }
  const kids = looseRoot.children;
  for (const [k, group] of bySky) {
    // Static and moving casters must agree on visibility under the lamp's own sky.
    const back = skyShown(k);
    try {
      const full = group.filter(l => l.shadow.needsUpdate || !l.shadow.cached);
      if (full.length) {
        const shown = kids.map(o => o.visible);
        for (const o of kids) o.visible = false;
        try {
          atlas.scissorTest = true;
          for (const l of full) {
            l.shadow.needsUpdate = SM.needsUpdate = true;
            atlas.scissor.set(...l.shadow.block);
            drawShadowMaps([l], scene, cam);
          }
        } finally {
          atlas.scissorTest = false;
          kids.forEach((o, i) => o.visible = shown[i]);
        }
        if (!cache) cache = depthTarget(renderer, atlas.width, atlas.height);
        copyDepthRects(renderer, atlas, cache, full.map(({ shadow: { block: [x, y, w, h] } }) => [x, y, x + w, y + h]));
        for (const l of full) l.shadow.cached = true;
      }
      const restores = [], overlays = [];
      for (const light of group) {
        const s = light.shadow, rebuild = full.includes(light), dirty = s.views.map(emptyRect);
        if (rebuild) {
          s.drawn = record(s);
          for (const pose of s.drawn.values()) if (pose.rect) {
            for (let i = 0; i < dirty.length; i++) if (pose.rect[i]) grow(dirty[i], pose.rect[i]);
          }
        } else moved(s, dirty);
        s.loose = false;
        const faces = [];
        for (let i = 0; i < dirty.length; i++) {
          const rect = dirty[i];
          if (!hasArea(rect)) continue;
          if (!rebuild) restores.push(rect);
          // Include stationary occluders too: the copy restored only static depth.
          const casters = [];
          for (const [o, pose] of s.drawn) {
            const q = pose.rect?.[i];
            if (q && q[0] < rect[2] && q[2] > rect[0] && q[1] < rect[3] && q[3] > rect[1]) casters.push(o);
          }
          if (casters.length) faces.push({ i, rect, casters });
        }
        if (faces.length) overlays.push({ light, faces });
      }
      copyDepthRects(renderer, cache, atlas, restores);
      drawLampOverlays(overlays, cam);
    } finally { back?.(); }
  }
}

function renderCachedShadows(ls, scene, cam) {
  if (!SM.enabled || !SM.needsUpdate) return;
  const target = renderer.getRenderTarget(), face = renderer.getActiveCubeFace(), level = renderer.getActiveMipmapLevel(); // the blits rebind: put back what three was drawing to
  try {
    const sunDraw = (light = sun) => { if (light.shadow.needsUpdate || light.shadow.loose) { const s = light.shadow, m = s.map, u = [1e9, 1e9, -1e9, -1e9]; // the sun, loose things and all: in full when asked, else
      if (!s.needsUpdate && m && s.drawn) moved(s, u);
      else u.splice(0, 4, -1, 0, 0, 0); // only where what moved was and is (a drifting ring asks every step: the whole map was .3 ms at 1440p, the ring's box a fraction)
      if (u[0] < u[2]) { const W = s.mapSize.x, H = s.mapSize.y, crop = u[0] >= 0; s.needsUpdate = true;
        const shadowCam = s.camera, cullFrustum = shadowCam.cullFrustum;
        if (crop) { // the box alone: drawn and cleared within the scissor, with the same projection as the existing depth texels
          m.scissor.set(u[0], u[1], u[2] - u[0], u[3] - u[1]); m.scissorTest = true; const x0 = u[0] / W * 2 - 1, x1 = u[2] / W * 2 - 1, y0 = u[1] / H * 2 - 1, y1 = u[3] / H * 2 - 1;
          s.getFrustum = function () { _m.set(2 / (x1 - x0), 0, 0, -(x1 + x0) / (x1 - x0), 0, 2 / (y1 - y0), 0, -(y1 + y0) / (y1 - y0), 0, 0, 1, 0, 0, 0, 0, 1).multiply(this.camera.projectionMatrix).multiply(this.camera.matrixWorldInverse);
            // Both mesh culling and static vertex ranges use the dirty box.
            return shadowCam.cullFrustum = _f.setFromProjectionMatrix(_m); }; }
        try { drawShadowMaps([light], scene, cam); } finally { if (m) m.scissorTest = false; delete s.getFrustum; shadowCam.cullFrustum = cullFrustum; }
        SM.needsUpdate = true; if (!crop) s.drawn = s.record(); }
      s.loose = s.needsUpdate = false; } };
    if (ls.includes(sun)) { sunDraw(); if (nearSun.needsUpdate || nearSun.loose) nearSun.draw(sunDraw); }
    drawLamps(ls, scene, cam);
  } catch (error) {
    // A failed static pass may have cleared a light's ask before its cache copy.
    // Retry from complete maps, never from a partially restored atlas.
    for (const light of ls) light.shadow.needsUpdate = true;
    SM.needsUpdate = true;
    throw error;
  } finally { renderer.setRenderTarget(target, face, level); }
}
initializeShadowCache(renderCachedShadows);
