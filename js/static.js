// A material can cover a whole room. Cull ranges of its original triangle
// stream without changing vertex order, adding meshes or rebinding the material.
import * as THREE from 'three';
import { renderer } from './core.js';
import { trackGeometry } from './residency.js';

const multi = renderer.extensions.has('WEBGL_multi_draw');
const vp = new THREE.Matrix4(), frustum = new THREE.Frustum();
// Use the full camera even while portals.js is cropping scene traversal.
const project = frustum.setFromProjectionMatrix;
const clip = new THREE.Matrix4(), view = new THREE.Matrix4();
const stride = 3 * 2048;

export function staticMesh(mesh, bounds) {
  mesh.matrixAutoUpdate = mesh.matrixWorldAutoUpdate = false;
  mesh.staticBounds = bounds.clone().expandByScalar(.005);
  const g = mesh.geometry, pos = g.attributes.position, ix = g.index?.array;
  trackGeometry(g, mesh.userData.zone);
  const total = ix ? ix.length : pos.count;
  if (!multi || total < 16 * stride || pos.itemSize !== 3 || pos.isInterleavedBufferAttribute || pos.normalized) return;

  const a = pos.array, boxes = [];
  for (let start = 0; start < total; start += stride) {
    const end = Math.min(start + stride, total);
    let x0 = Infinity, y0 = Infinity, z0 = Infinity, x1 = -Infinity, y1 = -Infinity, z1 = -Infinity;
    for (let j = start; j < end; j++) {
      const p = (ix ? ix[j] : j) * 3, x = a[p], y = a[p + 1], z = a[p + 2];
      x0 = Math.min(x0, x); y0 = Math.min(y0, y); z0 = Math.min(z0, z);
      x1 = Math.max(x1, x); y1 = Math.max(y1, y); z1 = Math.max(z1, z);
    }
    boxes.push(new THREE.Box3(new THREE.Vector3(x0, y0, z0), new THREE.Vector3(x1, y1, z1)).expandByScalar(.005));
  }
  const spans = { starts: new Int32Array(boxes.length), counts: new Int32Array(boxes.length), first: 0, n: 0 };
  mesh.visibleRanges = camera => {
    const visible = camera.cullFrustum || frustum;
    if (visible === frustum && (!clip.equals(camera.projectionMatrix) || !view.equals(camera.matrixWorldInverse))) {
      clip.copy(camera.projectionMatrix); view.copy(camera.matrixWorldInverse);
      project.call(frustum, vp.multiplyMatrices(clip, view));
    }
    // The cenote indexes the same ordered triangles after its lighting bake.
    // Multi-draw needs byte offsets for indexed geometry, vertex offsets otherwise.
    const bytes = g.index?.array.BYTES_PER_ELEMENT ?? 1;
    let n = 0, last = -1;
    for (let j = 0; j < boxes.length; j++) {
      if (!visible.intersectsBox(boxes[j])) continue;
      const start = j * stride, count = Math.min(stride, total - start);
      if (start === last) spans.counts[n - 1] += count;
      else {
        if (!n) spans.first = start;
        spans.starts[n] = start * bytes; spans.counts[n++] = count;
      }
      last = start + count;
    }
    spans.n = n;
    return spans;
  };
}

// The opaque shell of a few rooms hides a lot of expensive shading. Use
// one position-only depth draw per room. Copy original triangles verbatim
// so their depth agrees with the colour pass (including jitter and MSAA).
const shells = new Map();
// Every place has one: a shell is a few thousand triangles (only faces over 65 mm), none ran slower with it, and the hotel hallway,
// the cinema, the soft play and the parking level ran 25 to 40 % faster (it was seven places by name).
export function addDepthFaces(mesh) {
  const id = mesh.userData.zone;
  if (!id || mesh.material.userData.prepass) return;
  let shell = shells.get(id);
  if (!shell) shells.set(id, shell = { positions: [], sources: [], mesh: null });
  const p = shell.positions, start = p.length;
  const g = mesh.geometry, a = g.attributes.position.array, ix = g.index?.array;
  const n = ix ? ix.length : a.length / 3;
  // Skip small details: the threshold only decides which surfaces to
  // draw twice. The complete mesh always goes through the colour pass.
  for (let i = 0; i < n; i += 3) {
    const j = (ix ? ix[i] : i) * 3, k = (ix ? ix[i + 1] : i + 1) * 3, l = (ix ? ix[i + 2] : i + 2) * 3;
    const x = a[k] - a[j], y = a[k + 1] - a[j + 1], z = a[k + 2] - a[j + 2];
    const u = a[l] - a[j], v = a[l + 1] - a[j + 1], w = a[l + 2] - a[j + 2];
    const nx = y * w - z * v, ny = z * u - x * w, nz = x * v - y * u;
    if (nx * nx + ny * ny + nz * nz > 4 * .065 * .065)
      p.push(a[j], a[j + 1], a[j + 2], a[k], a[k + 1], a[k + 2], a[l], a[l + 1], a[l + 2]);
  }
  if (p.length > start) shell.sources.push(mesh);
}

export function depthShell(id, camera, material) {
  const shell = shells.get(id);
  if (!shell || !shell.sources.length) return;
  for (const o of shell.sources) if (!o.visible || !o.material.visible || !o.layers.test(camera.layers)) return;
  if (!shell.mesh) {
    const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(shell.positions, 3));
    trackGeometry(g, id);
    shell.mesh = new THREE.Mesh(g, material);
    shell.mesh.layers.mask = shell.sources[0].layers.mask;
    shell.positions = null;
  }
  return shell.mesh;
}
