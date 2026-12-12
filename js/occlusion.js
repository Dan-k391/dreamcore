// Occlusion for the main eye, including its normal pass. Only rectangular
// spans of actual opaque wall geometry cast a cone. A collision shape can be
// much larger (windows, niches), and would hide things you can see.
import * as THREE from 'three';

const walls = [], active = [];
const frustum = new THREE.Frustum(), vp = new THREE.Matrix4(), eye = new THREE.Vector3();

export function registerWall(mesh, b) {
  const dx = b.max.x - b.min.x, dz = b.max.z - b.min.z;
  if (Math.max(dx, dz) < 1.1 || b.max.y - b.min.y < 1.45 || Math.min(dx, dz) < .01) return;
  walls.push({ mesh, b, x: dx < dz, near: 0, sign: 0, left: 0, right: 0, bottom: 0, top: 0 });
}

// For a box beyond the wall, each of its four limiting slopes reaches
// its extremum at either its nearest or farthest corner along that axis.
// Compare by cross multiplication, requiring all eight corners inside.
function hidden(b) {
  const lo = b.min, hi = b.max;
  for (let i = 0; i < active.length; i++) {
    const w = active[i], x = w.x, e = x ? eye.x : eye.z;
    const n = w.sign > 0 ? (x ? lo.x : lo.z) - e : e - (x ? hi.x : hi.z);
    if (n <= w.near + .02) continue;
    const f = w.sign > 0 ? (x ? hi.x : hi.z) - e : e - (x ? lo.x : lo.z);
    const u = x ? eye.z : eye.x;
    if ((x ? lo.z : lo.x) - u > w.left * (w.left > 0 ? f : n) &&
        (x ? hi.z : hi.x) - u < w.right * (w.right > 0 ? n : f) &&
        lo.y - eye.y > w.bottom * (w.bottom > 0 ? f : n) &&
        hi.y - eye.y < w.top * (w.top > 0 ? n : f)) return true;
  }
  return false;
}

frustum.intersectsObject = function (o) {
  return THREE.Frustum.prototype.intersectsObject.call(this, o) && (!o.staticBounds || !hidden(o.staticBounds));
};


// A wall can span the screen even if a broad mesh reaches beyond it
// off screen. Test the four corner rays against each horizontal boundary.
// All the rays lie between centre - extent and centre + extent.
function trim(w, cam) {
  const m = cam.matrixWorld.elements, p = cam.projectionMatrix.elements;
  const a = w.x ? 0 : 2, u = 2 - a;
  for (let i = 0; i < 2; i++) {
    const s = (i ? w.right : w.left) * w.sign;
    const dx = (m[u] - s * m[a]) / p[0], dy = (m[u + 4] - s * m[a + 4]) / p[5];
    const center = s * m[a + 8] - m[u + 8] + dx * p[8] + dy * p[9];
    const span = Math.abs(dx) + Math.abs(dy) + .0001;
    if (i === 0 && center > span) w.left = -Infinity;
    if (i === 1 && center < -span) w.right = Infinity;
  }
}

// The silhouette of a thick wall reaches beyond its front face. A ray
// inside this wider cone crosses the wall somewhere between the two faces.
// Keep it inside the vertical span at BOTH depths and only reject objects
// beyond the back. Adjacent sections at the same depth and height can
// cover a doorway at a grazing angle when their silhouettes overlap.
function silhouette(w, far, cam) {
  if (w.left <= 0 && w.right >= 0) return;
  const s = w.silhouette ??= {};
  s.x = w.x; s.sign = w.sign; s.near = far;
  const k = w.near / far;
  s.left = w.left > 0 ? w.left * k : w.left;
  s.right = w.right < 0 ? w.right * k : w.right;
  s.bottom = w.bottom < 0 ? w.bottom * k : w.bottom;
  s.top = w.top > 0 ? w.top * k : w.top;
  trim(s, cam);
  for (let j = active.length - 1; j >= 0; j--) {
    const a = active[j];
    if (a.x !== s.x || a.near !== far || a.sign !== s.sign || a.bottom !== s.bottom || a.top !== s.top) continue;
    if (a.right <= s.left || s.right <= a.left) continue;
    a.left = Math.min(a.left, s.left); a.right = Math.max(a.right, s.right);
    return;
  }
  active.push(s);
}

export function wallFrustum(cam) {
  if (!walls.length || cam.layers.mask === -1) return null;
  frustum.setFromProjectionMatrix(vp.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
  eye.setFromMatrixPosition(cam.matrixWorld);
  // No point on the near clip rectangle may reach the blocking face, even
  // at a wide aspect ratio, at the corner of the screen, or with TAA jitter.
  const p = cam.projectionMatrix.elements;
  const reach = cam.near * Math.hypot(1, (1 + Math.abs(p[8])) / p[0], (1 + Math.abs(p[9])) / p[5]) + .01;
  active.length = 0;
  for (let i = 0; i < walls.length; i++) {
    const w = walls[i], mesh = w.mesh;
    if (!(mesh.layers.mask & cam.layers.mask)) continue;
    const b = w.b, lo = b.min, hi = b.max;
    if (eye.x < lo.x - 18 || eye.x > hi.x + 18 || eye.z < lo.z - 18 || eye.z > hi.z + 18) continue;
    if (!mesh.visible || !mesh.material.visible || !frustum.intersectsBox(b)) continue;
    const x = w.x, e = x ? eye.x : eye.z, u = x ? eye.z : eye.x;
    const start = (x ? lo.x : lo.z) - e;
    const n = start > 0 ? start : e - (x ? hi.x : hi.z);
    if (n < reach) continue;
    // Inset all edges so a grazing ray or a float rounding error keeps the draw.
    w.near = n; w.sign = start > 0 ? 1 : -1;
    w.left = ((x ? lo.z : lo.x) - u + .004) / n;
    w.right = ((x ? hi.z : hi.x) - u - .004) / n;
    w.bottom = (lo.y - eye.y + .004) / n;
    w.top = (hi.y - eye.y - .004) / n;
    const far = (start > 0 ? (x ? hi.x : hi.z) - e : e - (x ? lo.x : lo.z)) - .004;
    if (far > n + .05) silhouette(w, far, cam);
    trim(w, cam);
    active.push(w);
  }
  return active.length ? frustum : null;
}
