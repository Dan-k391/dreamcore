// Keep the room meshes and their CPU data. Only their reloadable WebGL buffers
// go cold, so every pass can draw them again as soon as its own culling asks.
import { StaticDrawUsage } from 'three';
import { renderer } from './core.js';
import { s } from './boot.js';

const memory = navigator.deviceMemory;
const lowMemory = memory > 0 && memory <= 4;
export const constrained = () => lowMemory || s.q === 0;

const chunks = [], rooms = new Map(), owners = new WeakMap();
const budget = 256 * 1024 * 1024;
let enabled = false, tick = 1, nextSweep = 0;

export function trackGeometry(geometry, room) {
  if (owners.has(geometry)) return;
  let chunk = rooms.get(room);
  if (!chunk) {
    chunk = { room, last: 0, buffers: [] };
    chunks.push(chunk);
    if (room) rooms.set(room, chunk);
  }
  chunk.buffers.push(geometry);
  owners.set(geometry, chunk);
}

// Include large meshes built directly into the scene, such as terrain horizons
// and foliage cards. Leave shared attributes with their original GL lifetime.
export function trackDirectGeometry(root, moving) {
  const meshes = new Map(), attributes = new WeakMap(), shared = new Set();
  const buffers = g => [g.index, ...Object.values(g.attributes)].filter(Boolean);
  root.traverse(o => {
    const g = o.geometry;
    if (!g?.isBufferGeometry) return;
    if (meshes.has(g)) { shared.add(g); return; }
    meshes.set(g, o);
    for (const a of [...buffers(g), ...Object.values(g.morphAttributes).flat()]) {
      const buffer = a.isInterleavedBufferAttribute ? a.data : a;
      const other = attributes.get(buffer);
      if (other && other !== g) { shared.add(g); shared.add(other); }
      else attributes.set(buffer, g);
    }
  });
  for (const [g, o] of meshes) {
    if (owners.has(g) || shared.has(g) || !o.isMesh || o.isInstancedMesh || o.isSkinnedMesh || g.isInstancedBufferGeometry || moving.has(o) || Object.keys(g.morphAttributes).length) continue;
    const parts = buffers(g);
    if (parts.some(a => a.usage !== StaticDrawUsage || !a.array || a.isInterleavedBufferAttribute)) continue;
    if (parts.reduce((sum, a) => sum + a.array.byteLength, 0) >= 1024 * 1024) trackGeometry(g, o.userData.zone);
  }
}

function touch(geometry) {
  const chunk = owners.get(geometry);
  if (chunk) chunk.last = tick;
}

export function syncGeometryResidency() {
  const on = constrained();
  if (on === enabled) return;
  enabled = on;
  renderer.onGeometryUse = on ? touch : null;
  if (on) for (const chunk of chunks) chunk.last = tick;
  nextSweep = 0;
}
syncGeometryResidency();

const chunkBytes = (chunk, reloadableOnly) => chunk.buffers.reduce((sum, g) => sum + renderer.geometryBufferBytes(g, reloadableOnly), 0);

// Called after a complete bake or gameplay frame, never inside a render.
// The soft budget never evicts buffers in use by that bake or frame.
export function trimGeometry(mode = 'frame') {
  if (mode === 'bake') syncGeometryResidency(); // loading menu can change quality while bakes are running
  if (!enabled) return;
  if (mode === 'frame') {
    const now = performance.now();
    if (now < nextSweep) return;
    nextSweep = now + 1000;
  }
  const old = [], age = mode === 'frame' ? 4 : 1;
  let bytes = 0;
  for (const chunk of chunks) {
    const n = chunkBytes(chunk, true);
    bytes += n;
    if (n && tick - chunk.last >= age) old.push({ chunk, bytes: n });
  }
  old.sort((a, b) => a.chunk.last - b.chunk.last);
  for (const entry of old) {
    const expired = mode === 'frame' && tick - entry.chunk.last >= 15;
    if (!expired && mode !== 'start' && bytes <= budget) break;
    for (const g of entry.chunk.buffers) if (renderer.geometryBufferBytes(g, true)) renderer.evictGeometryBuffers(g);
    bytes -= entry.bytes;
  }
  tick++;
}

export function geometryResidency() {
  const resident = chunks.map(c => ({ room: c.room, bytes: chunkBytes(c, false), reloadableBytes: chunkBytes(c, true) }));
  return { enabled, bytes: resident.reduce((sum, c) => sum + c.bytes, 0), chunks: resident };
}
