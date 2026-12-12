// The field on the hills, through the doorway at the north end of the hotel hallway.
import * as THREE from 'three';
import { renderer, scene, camera, uTime, sunDir, dry, zones, defZone, sunNear } from '../core.js';
import { hash, ss } from '../tex.js';
import { M, P, wallMat, paintedBall } from '../mat.js';
import { colliders, flats, seeThrough, skyOnly, onSun, loose, add, block, box, portal, RoundedBoxGeometry } from '../build.js';
import { streetLamp } from '../props/lights.js';
import { door, doorway } from '../props/metalwork.js';
import { swingSet, slide, roundabout, springRider } from '../props/play.js';
import { parkBench, picnicTable, fence } from '../props/garden.js';
import { kerb, steps } from '../props/structure.js';
import { changing } from '../taa.js';

defZone('fD', { music: 'field', ...dry, step: 'grass', amb: { wind: 1, grass: 1 }, sky: 'hill', air: 1, grp: 'f', k: 1, exp: .3, fog: [.72, .82, .95, .002], sat: 1.15, bloom: .07, shaft: .04, wet: 0, box: [-50, 665.2, 58, 760], probe: [4, 6, 690] });
// ---------- the field: through the doorway at the north end of the hotel hallway (a portal, below) ----------
// Rolling ground, written once for the walking floor and once for the shaders that plant grass on it. Flat at the door and at the playground, rising to a rim all round.
const radialGrade = (dx, dz, a, b) => {
  const d2 = dx * dx + dz * dz;
  if (d2 < a * a - 1e-10) return 0;
  if (d2 > b * b + 1e-10) return 1;
  return ss(a, b, Math.hypot(dx, dz));
};
const rise = (x, z) => {
  const play = radialGrade(x + 18, z - 705, 10, 18);
  if (play === 0) return 3.2;
  const door = radialGrade(x - 3.8, z - 665.6, 5, 22);
  const h = door === 0 ? 0 : (3 + 2.2 * Math.sin(x * .07 + 1) * Math.cos(z * .06) + 1.4 * Math.sin(x * .13 + z * .11) + .5 * Math.sin(x * .31) * Math.cos(z * .27) + 12 * radialGrade(x - 4, z - 712, 40, 62) ** 2) * door;
  return 3.2 + (h - 3.2) * play;
};
// The blue door on the grass (below) is the terrace court door's far copy (js/zones/terrace.js): it stands on a level precast pad, the turf
// graded to it over 1.2 m (2.5 cm under its top), so you step through on the level either way. FD: its place [x, y, z, ry]; padAt: in the pad (door's own axes)
const FD = [-30, rise(-30, 728), 728, -.9], FDc = Math.cos(FD[3]), FDs = Math.sin(FD[3]), PAD = [.75, 1.05];
const padOff = (x, z) => { const dx = x - FD[0], dz = z - FD[2]; return [Math.abs(dx * FDc - dz * FDs) - PAD[0], Math.abs(dx * FDs + dz * FDc) - PAD[1]]; };
const padReach = PAD[0] + PAD[1] + 2.4;
const hill = (x, z) => {
  const h = rise(x, z);
  if (Math.abs(x - FD[0]) > padReach || Math.abs(z - FD[2]) > padReach) return h;
  const [a, n] = padOff(x, z);
  if (a > 1.2 || n > 1.2) return h;
  const lv = FD[1] - .025;
  return lv + (h - lv) * ss(0, 1.2, Math.hypot(Math.max(a, 0), Math.max(n, 0)));
};
const grass = [];
let updateGrass;
{ const z = zones.fD, W = wallMat(z, 0xf4f1ea), G = M(z, 'fieldTurf'), stone = M(z, 'concreteFloor', { color: 0xd8d2c4 }),
    red = P(z, { color: 0xc8322c, roughness: .35 }), blue = P(z, { color: 0x2f6fc0, roughness: .35 }), y0 = 3.2;
  const groundCompile = G.onBeforeCompile, groundProgram = G.customProgramCacheKey();
  G.onBeforeCompile = function (shader, renderer) {
    groundCompile.call(this, shader, renderer);
    shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', 'outgoingLight = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse + totalEmissiveRadiance;\n#include <opaque_fragment>');
  };
  G.customProgramCacheKey = () => groundProgram + '|field-turf-diffuse';
  const g = new THREE.PlaneGeometry(180, 180, 240, 240).rotateX(-Math.PI / 2).translate(4, 0, 712), q = g.attributes.position;
  for (let i = 0; i < q.count; i++) { const x = q.getX(i), zz = q.getZ(i); q.setY(i, zz < 665.2 && Math.abs(x - 3.8) < 3 ? -5 : hill(x, zz)); g.attributes.uv.setXY(i, x, zz); } // sunk behind the end wall's doorway, where the hotel is seen (the portal below)
  g.computeVertexNormals(); const land = new THREE.Mesh(g, G); land.castShadow = land.receiveShadow = true; scene.add(land);
  land.userData.mark = .5; changing.push(() => [land]); // the grass sways in the wind always and is not in the AO's depth: the ground under it marked for the temporal pass (js/taa.js), at half: its slow sway wants a few frames, its blades still the averaging (all of it was 6x the dashed lines on thin.mjs)
  flats.push([-60, 665.6, 70, 790, hill]); colliders.push([-46, 665, -44, 760], [52, 665, 54, 760], [-46, 757, 54, 759], [-90, 665.2, 2.8, 665.65], [4.8, 665.2, 98, 665.65]); // the hills climb higher than the end wall either side of the door: it stops you at any height
  box(W, -90, -3, 665.2, 2.8, 9, 665.65); box(W, 4.8, -3, 665.2, 98, 9, 665.65); box(W, 2.8, 2.4, 665.2, 4.8, 9, 665.65); // one long white wall across the hills, and its doorway onto the hotel
  block(stone, 2.8, -.2, 665.2, 4.8, .03, 665.65); block(stone, 2, -.2, 665.65, 5.6, .03, 668.6); // the hardstanding runs back through the doorway as its threshold
  // The doorway is the hotel hallway's north end (zones/hotel.js), threshold to threshold: a portal between the two walls' back faces, two skies
  // (sky.js under), so each side is seen live in its own light and walked through with nothing between
  portal([3.8, 0, 51.75, Math.PI], [3.8, 0, 665.2, 0], 2, 2.4);
  // a tarmac path from the door down to the playground, draped on the hill: straight runs with round joins (the grass below keeps off the same shape)
  { const pts = [[3.8, 668.3], [2.6, 672.2], [-11.9, 697.6], [-11.9, 706.6]], hw = .7, st = [], pos = [], idx = [];
    for (let i = 0; i + 1 < pts.length; i++) { const [x1, z1] = pts[i], [x2, z2] = pts[i + 1], L = Math.hypot(x2 - x1, z2 - z1), n = Math.ceil(L / .4), nx = -(z2 - z1) / L, nz = (x2 - x1) / L;
      if (i) { const p = st[st.length - 1], a0 = Math.atan2(p[3], p[2]), a1 = Math.atan2(nz, nx); let da = a1 - a0; da -= 2 * Math.PI * Math.round(da / (2 * Math.PI));
        for (let k = 1; k < 8; k++) st.push([x1, z1, Math.cos(a0 + da * k / 8), Math.sin(a0 + da * k / 8)]); } // the round join, turning about the corner
      for (let k = 0; k <= n; k++) st.push([x1 + (x2 - x1) * k / n, z1 + (z2 - z1) * k / n, nx, nz]); }
    for (const [x, zc, nx, nz] of st) for (const o of [-1, -.85, 0, .85, 1]) { const px = x + nx * o * hw, pz = zc + nz * o * hw; pos.push(px, hill(px, pz) + (Math.abs(o) < 1 ? .022 : -.004), pz); } // the edge tucked into the ground
    for (let i = 0; i + 1 < st.length; i++) for (let k = 0; k < 4; k++) { const a = i * 5 + k; idx.push(a, a + 1, a + 5, a + 1, a + 6, a + 5); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(pos.length / 3 * 2, 2)); g.setIndex(idx); g.computeVertexNormals(); add(M(z, 'asphalt'), g);
    block(M(z, 'asphalt'), -11.1, y0 - .1, 704.2, -9.95, y0 + .02, 706.6); } // the bench's hardstanding off the end of the path
  for (const s of [2, 9.5, 17, 24.5]) { const t = s / 29.27, x = 2.6 - 14.4 * t + .87 * 1.05, zc = 672.2 + 25.4 * t + .493 * 1.05; streetLamp(z, x, hill(x, zc), zc, 2.626, { on: false }); } // crook-neck lamps along the path's east side, lanterns over it
  // the playground: a bark-mulch safety surface set flush in a precast edging, swings, a slide, a roundabout and a spring rider; a low timber fence round it with a gap for the path
  box(M(z, 'mulch'), -23.375, y0 - .1, 701.125, -12.625, y0 + .012, 708.875);
  { const c = [[-12.5, 701], [-23.5, 701], [-23.5, 709], [-12.5, 709]], ky = y0 - .105; // each run starts one kerb width in, so the corners butt instead of overlapping
    for (let i = 0; i < 4; i++) { const [x1, z1] = c[i], [x2, z2] = c[(i + 1) % 4], L = Math.hypot(x2 - x1, z2 - z1), dx = (x2 - x1) / L, dz = (z2 - z1) / L; kerb(z, [[x1 + dx * .125, ky, z1 + dz * .125], [x2, ky, z2]]); } }
  swingSet(z, -20.5, y0 + .012, 703); slide(z, -14.5, y0 + .012, 703.2); roundabout(z, -17.2, y0 + .012, 707.2, .4); springRider(z, -21.5, y0 + .012, 707.4, -.5);
  fence(z, [[-12.6, y0, 700.2], [-24.4, y0, 700.2], [-24.4, y0, 709.8], [-9, y0, 709.8], [-9, y0, 700.2], [-10.8, y0, 700.2]]);
  parkBench(z, -10.5, y0 + .02, 705.4, -Math.PI / 2); // on its hardstanding, facing the swings
  picnicTable(z, -16.5, hill(-16.5, 712.6), 712.6, .15);
  // a white stair that climbs to nothing, two doors standing open on the grass
  steps(z, 22, 1.24, 697.2, Math.PI, { n: 16, r: .25, g: .4, w: 2, color: 0xece8e0 });
  doorway(W, red, 14, hill(14, 716), 716, .5);
  // the blue one is the terrace court's door seen from here (js/zones/terrace.js links it through its east face and starts the pair open, at its full 1.5 rad: at 1.2, as this door stood, the leaf stood in the walking line):
  // the same double-acting leaf as there, so one leaf swings in both places; this frame and leaf keep their white and blue. Its pad: the frame's feet and the leaf's whole swing
  door(z, FD[0], FD[1], FD[2], FD[3], { openable: true, frame: W.color.getHex(), color: blue.color.getHex() });
  add(stone, new RoundedBoxGeometry(2 * PAD[0], .225, 2 * PAD[1], 2, .012).rotateY(FD[3]).translate(FD[0], FD[1] - .1125, FD[2]));
  flats.push([FD[0] - 1.3, FD[2] - 1.3, FD[0] + 1.3, FD[2] + 1.3, (x, z) => { const [a, n] = padOff(x, z); return a < 0 && n < 0 ? FD[1] : hill(x, z); }]);
  { const x = -8.2, zc = 702.5, r = .17; // a rubber ball left on the grass by the playground: red, with a darker seam round it each way
    loose.push({ mesh: paintedBall(z, r, (a, b, c) => Math.abs(b) < .045 || Math.abs(a) < .045 ? 0x7a1a14 : 0xc8322c, { roughness: .55 }), r, pos: [x, hill(x, zc) + r, zc], region: [-44, 665.7, 52, 757], bounce: .45, grip: 1.3, spin: 1, solid: 1, slope: 1 }); }
  const tileSize = 4, tileCache = new Map(), grassCamera = new THREE.Vector3(), direction = new THREE.Vector3(), frustum = new THREE.Frustum(), projection = new THREE.Matrix4();
  const atlasWidth = 512, atlasHeight = 1024;
  const pathSegments = [[3.8, 668.3, 2.6, 672.2], [2.6, 672.2, -11.9, 697.6], [-11.9, 697.6, -11.9, 706.6]].map(([x, z, x2, z2]) => {
    const dx = x2 - x, dz = z2 - z;
    return { x, z, dx, dz, lengthSq: dx * dx + dz * dz, left: Math.min(x, x2) - .9, right: Math.max(x, x2) + .9, low: Math.min(z, z2) - .9, high: Math.max(z, z2) + .9 };
  });
  const grassCoverage = (rootX, rootZ) => {
    if (rootZ < 665.8 || rootX < -86 || rootX > 94 || rootZ > 802 || Math.abs(rootX - 3.8) < 1.9 && rootZ < 668.7 || Math.abs(rootX + 18) < 5.66 && Math.abs(rootZ - 705) < 4.16 || Math.abs(rootX - 22) < 1.05 && rootZ > 693.95 && rootZ < 700.45 || rootX > -11.15 && rootX < -9.9 && rootZ > 704.15 && rootZ < 706.65 || (Math.abs(rootX - FD[0]) < 2 && Math.abs(rootZ - FD[2]) < 2 && Math.max(...padOff(rootX, rootZ)) < .03)) return 0;
    // Outside the path expanded by its entire feather, coverage is one.
    if (rootX < -12.8 || rootX > 4.7 || rootZ < 667.4 || rootZ > 707.5) return 1;
    let distance = Infinity;
    for (const p of pathSegments) {
      if (rootX < p.left || rootX > p.right || rootZ < p.low || rootZ > p.high) continue;
      const x = rootX - p.x, z = rootZ - p.z, along = Math.max(0, Math.min(1, (x * p.dx + z * p.dz) / p.lengthSq));
      distance = Math.min(distance, Math.hypot(x - along * p.dx, z - along * p.dz));
    }
    return ss(.67, .89, distance);
  };
  const tileData = (tile, layer) => {
    if (tile.layers[layer.index]) return tile.layers[layer.index];
    const { tileX, tileZ } = tile, n = 256 * layer.leaves * 4;
    const roots = new Float32Array(n), shapes = new Float32Array(n);
    let p = 0;
    for (let tuftIndex = 0; tuftIndex < 256; tuftIndex++) {
      const cellX = tileX * 16 + tuftIndex % 16, cellZ = tileZ * 16 + Math.floor(tuftIndex / 16), tuftSeed = hash(cellX, cellZ), tuftX = (cellX + .12 + .76 * hash(cellX + 17, cellZ)) * .25, tuftZ = (cellZ + .12 + .76 * hash(cellX, cellZ + 29)) * .25;
      const lush = .5 + .28 * Math.sin(tuftX * .61 + Math.sin(tuftZ * .23)) + .22 * Math.sin(tuftZ * .83 - tuftX * .29), tuftHeight = .27 + .16 * lush + .07 * tuftSeed, heading = 1.1 + .6 * Math.sin(tuftX * .37 + tuftZ * .19) + (tuftSeed - .5) * 1.4;
      for (let leafIndex = 0; leafIndex < layer.leaves; leafIndex++) {
        const identity = tuftIndex * 47 + leafIndex + layer.offset, seed = hash(tileX * 631 + identity, tileZ * 977), spread = .025 + .13 * Math.sqrt(hash(identity + 91, tileX * 71 + tileZ)), angle = hash(identity + 137, tileZ * 41 + tileX) * Math.PI * 2;
        const rootX = tuftX + Math.cos(angle) * spread, rootZ = tuftZ + Math.sin(angle) * spread, coverage = grassCoverage(rootX, rootZ);
        if (!coverage) continue;
        const height = tuftHeight * (.57 + .76 * seed) * coverage, width = (.0065 + .005 * hash(identity + 211, tileX * 101 + tileZ)) * coverage;
        roots[p] = rootX; roots[p + 1] = hill(rootX, rootZ) - .012; roots[p + 2] = rootZ; roots[p + 3] = seed;
        shapes[p] = height; shapes[p + 1] = width; shapes[p + 2] = .22 + .43 * hash(identity + 313, tileZ * 97 + tileX); shapes[p + 3] = heading + (seed - .5) * 2.1;
        p += 4;
      }
    }
    const trim = a => p < n / 2 ? a.slice(0, p) : a.subarray(0, p);
    return tile.layers[layer.index] = { roots: trim(roots), shapes: trim(shapes), round: -1, offset: -1, slot: -1 };
  };
  // Cull groups of nearby blades before testing the ones straddling a portal plane.
  const bladeGroup = 32 * 4;
  const bladeBounds = ({ roots, shapes }) => {
    const bounds = new Float32Array(Math.ceil(roots.length / bladeGroup) * 8);
    for (let start = 0, b = 0; start < roots.length; start += bladeGroup, b += 8) {
      for (let axis = 0; axis < 4; axis++) bounds[b + axis] = bounds[b + axis + 4] = axis === 3 ? shapes[start] : roots[start + axis];
      for (let k = start + 4; k < Math.min(start + bladeGroup, roots.length); k += 4) {
        for (let axis = 0; axis < 4; axis++) {
          const value = axis === 3 ? shapes[k] : roots[k + axis];
          bounds[b + axis] = Math.min(bounds[b + axis], value);
          bounds[b + axis + 4] = Math.max(bounds[b + axis + 4], value);
        }
      }
    }
    return bounds;
  };
  const crossedEdges = [];
  const bladeSpans = (data, edges, copy) => {
    const { roots, shapes } = data;
    const bounds = data.bounds ??= bladeBounds(data);
    let span = -1;
    const add = k => { if (span === -1) span = k; };
    const end = k => { if (span !== -1) { copy(span, k); span = -1; } };
    for (let start = 0, b = 0; start < roots.length; start += bladeGroup, b += 8) {
      const stop = Math.min(start + bladeGroup, roots.length);
      let crossings = 0;
      let inside = false;
      for (const planes of edges) {
        let outside = false, crossed = false;
        for (let j = 0; j < planes.length; j += 4) {
          const x = planes[j], y = planes[j + 1], z = planes[j + 2], w = planes[j + 3];
          const i = x < 0 ? 4 : 0, k = y < 0 ? 5 : 1, l = z < 0 ? 6 : 2;
          // The old blade inequality is plane(root) + 1.6 * height >= 0.
          // Leave a floating-point guard on the bounds, so the per-blade test owns the boundary.
          if (x * bounds[b + (i ^ 4)] + y * bounds[b + (k ^ 4)] + z * bounds[b + (l ^ 4)] + w + 1.6 * bounds[b + 7] < -1e-8) { outside = true; break; }
          if (x * bounds[b + i] + y * bounds[b + k] + z * bounds[b + l] + w + 1.6 * bounds[b + 3] < 1e-8) crossed = true;
        }
        if (outside) continue;
        if (!crossed) { inside = true; break; }
        crossedEdges[crossings++] = planes;
      }
      if (inside) { add(start); continue; }
      if (!crossings) { end(start); continue; }
      for (let k = start; k < stop; k += 4) {
        const x = roots[k], y = roots[k + 1], z = roots[k + 2], limit = -1.6 * shapes[k];
        let visible = false;
        for (let i = 0; i < crossings; i++) {
          const c = crossedEdges[i];
          let j = 0;
          while (j < c.length && c[j] * x + c[j + 1] * y + c[j + 2] * z + c[j + 3] >= limit) j += 4;
          if (j === c.length) { visible = true; break; }
        }
        if (visible) add(k); else end(k);
      }
    }
    end(roots.length);
  };
  // Keep each tile's immutable roots and shapes in a slot on the GPU. Rebuilding a view sends only the visible blade indices.
  // Slots start on rows and never cross a page. More pages are allocated only when the visible tiles need them.
  const uploadSource = new THREE.DataTexture(), uploadAt = new THREE.Vector3();
  let atlasStaging;
  const reserveSlot = (layer, data) => {
    if (data.slot !== -1) return;
    data.slot = layer.freeSlots.pop() ?? layer.slots.length;
    const base = data.slot * layer.stride;
    data.indices = new Uint32Array(data.roots.length / 4);
    for (let i = 0; i < data.indices.length; i++) data.indices[i] = base + i;
    layer.slots[data.slot] = data;
    layer.pending.push(data);
  };
  const releaseTile = (tile, layer) => {
    const data = tile.layers[layer.index];
    if (!data) return;
    tile.layers[layer.index] = null;
    if (data.slot === -1) return;
    layer.slots[data.slot] = null;
    layer.freeSlots.push(data.slot);
  };
  const uploadAtlas = (mesh, layer) => {
    if (!layer.pending.length && layer.atlas) return;
    if (!layer.slots.length) return;
    const depth = Math.ceil(layer.slots.length * layer.stride / (atlasWidth * atlasHeight));
    let uploads = layer.pending;
    if (!layer.atlas || depth > layer.atlas.image.depth) {
      layer.atlas?.dispose();
      const texture = new THREE.DataArrayTexture(null, atlasWidth, atlasHeight, Math.max(depth, layer.initialPages));
      texture.type = THREE.FloatType; texture.source.dataReady = false; texture.needsUpdate = true;
      layer.atlas = mesh.material.uniforms.uBlades.value = texture;
      uploads = layer.slots;
    }
    if (uploads === layer.pending) uploads.sort((a, b) => a.slot - b.slot);
    atlasStaging ??= new Float32Array(atlasWidth * atlasHeight * 4);
    // One subimage per run of adjacent dirty slots within a page.
    const rowsPerTile = layer.rows * 2, floatsPerTile = layer.stride * 4;
    for (let i = 0; i < uploads.length;) {
      const first = uploads[i++];
      if (!first) continue;
      const row = first.slot * rowsPerTile, y = row % atlasHeight, page = Math.floor(row / atlasHeight);
      let count = 0, tile = first;
      for (;;) {
        const offset = count * floatsPerTile;
        atlasStaging.set(tile.roots, offset);
        atlasStaging.set(tile.shapes, offset + floatsPerTile / 2);
        count++;
        tile = uploads[i];
        if (y + (count + 1) * rowsPerTile > atlasHeight || tile?.slot !== first.slot + count) break;
        i++;
      }
      const height = count * rowsPerTile;
      uploadSource.image = { data: atlasStaging.subarray(0, count * floatsPerTile), width: atlasWidth, height };
      renderer.copyTextureToTexture(uploadSource, layer.atlas, null, uploadAt.set(0, y, page));
    }
    layer.pending.length = 0;
  };
  const vertexShader = `#include <clipping_planes_pars_vertex>
    attribute uint aBlade;
    uniform highp sampler2DArray uBlades;
    uniform int uShapeRows;
    uniform vec3 uCam; uniform vec2 uFade, uShadowTexel, sunNearMax; uniform vec4 sunNearAt; uniform float uTime, uPixelHeight, uNearTexel; uniform mat4 uSM; uniform sampler2D tShadow, sunNearMap;
    centroid varying vec3 vPosition, vNormal, vAcross; centroid varying vec2 vBlade; centroid varying float vSeed, vLight, vCoverage;
    void main() {
      ivec3 address = ivec3(int(aBlade % ${atlasWidth}u), int(aBlade / ${atlasWidth}u % ${atlasHeight}u), int(aBlade / ${atlasWidth * atlasHeight}u));
      vec4 aRoot = texelFetch(uBlades, address, 0);
      float distanceToEye = distance(aRoot.xz, uCam.xz), fade = 1. - smoothstep(uFade.x, uFade.y, distanceToEye);
      if (fade < .001) { gl_Position = vec4(2., 2., 2., 1.); return; }
      vec4 aShape = texelFetch(uBlades, address + ivec3(0, uShapeRows, 0), 0);
      float along = position.y, seed = aRoot.w, height = aShape.x * fade;
      vec2 heading = vec2(cos(aShape.w), sin(aShape.w));
      float twist = aShape.w + (seed - .5) * along * 1.35;
      vec3 across = vec3(sin(twist), 0., -cos(twist));
      float gust = .13 + .085 * sin(uTime * 1.15 - aRoot.x * .31 - aRoot.z * .23) + .035 * sin(uTime * 2.1 - aRoot.x * .67 + aRoot.z * .39);
      vec2 wind = vec2(.8, .6) * gust + vec2(-.6, .8) * .025 * sin(uTime * 1.7 + aRoot.x * .25 + aRoot.z * .32);
      float curve = aShape.z * along * along, sag = .26 * aShape.z * along * along * along;
      vec3 center = vec3(heading.x * curve + wind.x * along * along, along - sag, heading.y * curve + wind.y * along * along) * height;
      float taper = (1. - along) * (.58 + 1.35 * along);
      float width = aShape.y * taper * fade;
      float pixelWidth = uPixelHeight > 0. ? max(0., -(viewMatrix * vec4(aRoot.xyz + center, 1.)).z) / (projectionMatrix[1][1] * uPixelHeight) : 0.;
      float filteredWidth = max(width, pixelWidth * .85); vCoverage = width / max(filteredWidth, .000001);
      vec3 world = aRoot.xyz + center + across * position.x * filteredWidth;
      vec3 tangent = vec3(2. * along * (heading.x * aShape.z + wind.x), 1. - .78 * aShape.z * along * along, 2. * along * (heading.y * aShape.z + wind.y));
      vNormal = normalize(cross(across, tangent)); vAcross = across; vPosition = world; vBlade = vec2(position.x, along); vSeed = seed;
      vec4 shadow = uSM * vec4(aRoot.xyz + vec3(0., .2, 0.), 1.); vLight = 0.;
      if (shadow.x > 0. && shadow.x < 1. && shadow.y > 0. && shadow.y < 1. && shadow.z < 1.) {
        vec2 nuv = shadow.xy * sunNearAt.xy + sunNearAt.zw, q = min(nuv, sunNearMax - nuv);
        if (min(q.x, q.y) > 2. * uNearTexel) {
          vLight = .25 * (step(shadow.z - .0009, textureLod(sunNearMap, nuv + uNearTexel * vec2(-.7, -.7), 0.).r)
            + step(shadow.z - .0009, textureLod(sunNearMap, nuv + uNearTexel * vec2(.7, -.7), 0.).r)
            + step(shadow.z - .0009, textureLod(sunNearMap, nuv + uNearTexel * vec2(-.7, .7), 0.).r)
            + step(shadow.z - .0009, textureLod(sunNearMap, nuv + uNearTexel * vec2(.7, .7), 0.).r));
        } else {
          vLight = .25 * (step(shadow.z - .0009, textureLod(tShadow, shadow.xy + uShadowTexel * vec2(-.7, -.7), 0.).r)
            + step(shadow.z - .0009, textureLod(tShadow, shadow.xy + uShadowTexel * vec2(.7, -.7), 0.).r)
            + step(shadow.z - .0009, textureLod(tShadow, shadow.xy + uShadowTexel * vec2(-.7, .7), 0.).r)
            + step(shadow.z - .0009, textureLod(tShadow, shadow.xy + uShadowTexel * vec2(.7, .7), 0.).r));
        }
      }
      vec4 mvPosition = viewMatrix * vec4(world, 1.);
      gl_Position = projectionMatrix * mvPosition;
      #include <clipping_planes_vertex>
    }`;
  const fragmentShader = `#include <clipping_planes_pars_fragment>
    uniform vec3 uCam, uSun;
    centroid varying vec3 vPosition, vNormal, vAcross; centroid varying vec2 vBlade; centroid varying float vSeed, vLight, vCoverage;
    void main() {
      #include <clipping_planes_fragment>
      vec2 blade = clamp(vBlade, vec2(-1., 0.), vec2(1.));
      float along = blade.y, across = abs(blade.x), openness = smoothstep(.015, .72, along);
      vec3 normal = normalize(vNormal + vAcross * blade.x * .24); if (!gl_FrontFacing) normal = -normal;
      vec3 view = normalize(uCam - vPosition), halfLight = normalize(view + uSun);
      vec3 leaf = mix(vec3(.105, .25, .033), vec3(.145, .32, .047), vSeed * .65 + .18);
      leaf = mix(vec3(.026, .066, .012), leaf, openness);
      leaf *= 1. - .12 * across * across + .055 * exp(-blade.x * blade.x * 45.);
      float detail = 1. - smoothstep(8., 25., distance(vPosition, uCam));
      float diffuse = mix(.58, .28 + .72 * max(dot(normal, uSun), 0.), detail);
      float through = pow(max(dot(-view, uSun), 0.), 4.) * (.28 + .72 * (1. - abs(dot(normal, uSun))));
      vec3 lighting = vec3(.48, .58, .68) * (.25 + .75 * openness) + vec3(4.4, 4.15, 3.65) * vLight * (diffuse * (.33 + .67 * openness) + .65 * through * openness);
      vec3 sheen = vec3(.08, .11, .045) * pow(max(dot(normal, halfLight), 0.), 12.) * vLight * openness * detail;
      gl_FragColor = vec4(leaf * lighting + sheen, clamp(vCoverage, 0., 1.));
    }`;
  const layers = [{ name: 'near', leaves: 32, offset: 0, start: 7, end: 12, sections: 7 }, { name: 'mid', leaves: 8, offset: 32, start: 21, end: 32, sections: 3 }, { name: 'far', leaves: 2, offset: 40, start: 43, end: 58, sections: 2 }];
  for (const [index, layer] of layers.entries()) {
    layer.index = index;
    const geometry = new THREE.InstancedBufferGeometry(), positions = [], indices = [], capacity = Math.ceil(Math.PI * (layer.end + 6) ** 2 / (tileSize * tileSize)) * 256 * layer.leaves;
    layer.capacity = capacity;
    layer.rows = 256 * layer.leaves / atlasWidth; layer.stride = 2 * layer.rows * atlasWidth;
    layer.initialPages = Math.ceil(2 * capacity / (atlasWidth * atlasHeight));
    layer.slots = []; layer.freeSlots = []; layer.pending = [];
    for (let section = 0; section < layer.sections; section++) positions.push(-1, section / layer.sections, 0, 1, section / layer.sections, 0);
    positions.push(0, 1, 0);
    for (let section = 0; section < layer.sections - 1; section++) { const base = section * 2; indices.push(base, base + 1, base + 2, base + 2, base + 1, base + 3); }
    indices.push(layer.sections * 2 - 2, layer.sections * 2 - 1, layer.sections * 2);
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3)); geometry.setIndex(indices);
    // The index buffer and tile atlas are allocated on the first view of the field.
    geometry.setAttribute('aBlade', new THREE.InstancedBufferAttribute(new Uint32Array(1), 1).setUsage(THREE.DynamicDrawUsage));
    geometry.instanceCount = 0;
    const material = new THREE.ShaderMaterial({ side: THREE.DoubleSide, alphaToCoverage: true, clipping: true, uniforms: { uTime, uBlades: { value: null }, uShapeRows: { value: layer.rows }, uCam: { value: grassCamera }, uSun: { value: sunDir }, uFade: { value: new THREE.Vector2(layer.start, layer.end) }, uPixelHeight: { value: 0 }, uSM: { value: new THREE.Matrix4() }, tShadow: { value: null }, uShadowTexel: { value: new THREE.Vector2() }, sunNearMap: { value: sunNear.depth }, sunNearAt: { value: sunNear.at }, sunNearMax: { value: sunNear.max }, uNearTexel: { value: 1 / sunNear.depth.image.width } }, vertexShader, fragmentShader });
    const mesh = new THREE.Mesh(geometry, material); mesh.name = `field-grass-${layer.name}`; mesh.frustumCulled = false; mesh.userData.grassLayer = layer;
    grass.push(mesh); scene.add(mesh); seeThrough.push(mesh); skyOnly.hill.push(mesh);
  }
  // the planes of a view a tile's box (blades up to 1.6 m) is not wholly inside of: none, it is all in view; its most-inside corner outside one, out of it
  const MARGIN = .75;
  const cuts = (t, f) => {
    const planes = [], x = t.tileX, z = t.tileZ, hi = t.high + 1.6;
    for (const q of f.planes) {
      const n = q.normal, w = q.constant + MARGIN;
      const dx = n.x < 0 ? 0 : 1, dz = n.z < 0 ? 0 : 1;
      if (n.x * (x + dx) * tileSize + n.y * (n.y < 0 ? t.low : hi) + n.z * (z + dz) * tileSize + w < 0) return null;
      if (n.x * (x + 1 - dx) * tileSize + n.y * (n.y < 0 ? hi : t.low) + n.z * (z + 1 - dz) * tileSize + w < 0)
        planes.push(n.x, n.y, n.z, w);
    }
    return planes;
  };
  const candidates = [], noCuts = [];
  const distanceSq = (x, z, at) => (x - at.x) ** 2 + (z - at.z) ** 2;
  // Every camera that draws the grass keeps its own record here (the eye; a far picture's camera at each level, js/portals.js), and the one
  // planting holds what all of them see. With one record for all, two cameras in a frame (the field through the terrace court's blue door,
  // and again through the terrace's west doorway by the vault and the hotel hallway) each planted it again for itself at every draw, and
  // threw out the other's tiles: 25 ms of script a frame. shortcut: two openings at one level share a camera and so a record, and take turns as before
  const views = new Map(); let round = 0; // a record unused for half a second plants again once without it: kept, its blades stayed drawn (the hotel hallway, still, drew 1.04 M blades of a view left at load for its 8 k)
  renderer.domElement.addEventListener('webglcontextrestored', () => {
    // The atlas has no contiguous client image. Recreate its pages from the retained tiles.
    for (const layer of layers) { layer.atlas?.dispose(); layer.atlas = null; }
    views.clear();
  });
  const stale = now => { for (const w of views.values()) if (Math.abs(now - w.used) > .5) return true; return false; };
  updateGrass = viewCamera => {
    grassCamera.setFromMatrixPosition(viewCamera.matrixWorld); viewCamera.getWorldDirection(direction);
    frustum.setFromProjectionMatrix(projection.multiplyMatrices(viewCamera.projectionMatrix, viewCamera.matrixWorldInverse)); // through a portal, cropped to its opening (js/portals.js)
    // A whole view is planted again only after a quarter metre or a degree. A view through an opening (js/portals.js) is planted blade by blade
    // to its narrow cone, MARGIN wider, so again as soon as an edge of the cone has moved that far within the grass's reach of the eye (an eye
    // 3 m behind a 1 m opening moving 0.25 m swings it 5 m at 60 m)
    const tight = !!viewCamera.userData.portal, g = grassCamera, now = uTime.value; let v = views.get(viewCamera);
    if (!v) views.set(viewCamera, v = { at: new THREE.Vector3(Infinity, Infinity, Infinity), dir: new THREE.Vector3(), proj: new THREE.Matrix4(), frustum: new THREE.Frustum(), tight });
    else if (!(tight && frustum.planes.some((q, i) => { const n = q.normal, L = v.frustum.planes[i], m = L.normal; return Math.abs(n.x * g.x + n.y * g.y + n.z * g.z + q.constant - (m.x * g.x + m.y * g.y + m.z * g.z + L.constant)) + Math.hypot(n.x - m.x, n.y - m.y, n.z - m.z) * 62 > MARGIN; }))
      && g.distanceToSquared(v.at) < .0625 && direction.dot(v.dir) > .9998 && v.proj.elements.every((x, i) => Math.abs(x - viewCamera.projectionMatrix.elements[i]) <= (i === 8 || i === 9 ? .01 : 0)) && !stale(now)) { v.used = now; return; } // 8, 9: js/taa.js's sub-pixel jitter is no new view
    v.used = now; v.at.copy(g); v.dir.copy(direction); v.proj.copy(viewCamera.projectionMatrix); v.frustum.copy(frustum);
    for (const [c, w] of views) if (Math.abs(now - w.used) > .5) views.delete(c); // a camera that draws the grass no more
    const single = views.size === 1;
    for (const tile of tileCache.values()) {
      const x = (tile.tileX + .5) * tileSize, z = (tile.tileZ + .5) * tileSize;
      let distance = distanceSq(x, z, v.at);
      if (!single) for (const w of views.values()) distance = Math.min(distance, distanceSq(x, z, w.at));
      if (distance > 66 ** 2) tileCache.delete(tile.key);
      for (const layer of layers) if (distance > (layer.end + 6) ** 2) releaseTile(tile, layer);
    }
    candidates.length = 0; round++;
    for (const w of views.values()) { const centerX = Math.floor(w.at.x / tileSize), centerZ = Math.floor(w.at.z / tileSize);
      for (let tileZ = Math.max(166, centerZ - 16); tileZ <= Math.min(200, centerZ + 16); tileZ++) for (let tileX = Math.max(-22, centerX - 16); tileX <= Math.min(23, centerX + 16); tileX++) {
        const tileCenterX = (tileX + .5) * tileSize, tileCenterZ = (tileZ + .5) * tileSize, distance = distanceSq(tileCenterX, tileCenterZ, w.at);
        if (distance > 62 ** 2) continue;
        const key = tileZ * 64 + tileX; // the field has 46 columns
        let tile = tileCache.get(key);
        if (!tile) {
          const cornerHeights = [hill(tileCenterX - 2, tileCenterZ - 2), hill(tileCenterX + 2, tileCenterZ - 2), hill(tileCenterX - 2, tileCenterZ + 2), hill(tileCenterX + 2, tileCenterZ + 2)], low = Math.min(...cornerHeights), high = Math.max(...cornerHeights);
          tile = { key, tileX, tileZ, low, high, edge: [], layers: [], bounds: new THREE.Sphere(new THREE.Vector3(tileCenterX, (low + high) * .5 + .4, tileCenterZ), Math.hypot(3, (high - low) * .5 + .8) + 1.3) }; tileCache.set(key, tile);
        }
        const e = w.frustum.intersectsSphere(tile.bounds) ? w.tight ? cuts(tile, w.frustum) : noCuts : null; if (!e) continue;
        if (tile.round !== round) { tile.round = round; tile.distance = distance; tile.edge.length = 0; tile.whole = false; candidates.push(tile); } else tile.distance = Math.min(tile.distance, distance); // nearest of the views; edge: each view's planes across it
        if (e.length) tile.edge.push(e); else tile.whole = true;
      } }
    for (const mesh of grass) {
      const layer = mesh.userData.grassLayer;
      if (mesh.geometry.attributes.aBlade.count < layer.capacity) {
        mesh.geometry.setAttribute('aBlade', new THREE.InstancedBufferAttribute(new Uint32Array(layer.capacity), 1).setUsage(THREE.DynamicDrawUsage));
        delete mesh.geometry._maxInstanceCount;
      }
      const attribute = mesh.geometry.attributes.aBlade, ids = attribute.array;
      // A whole tile at the same offset in the draw list still has the same indices.
      let count = 0, start = -1;
      const flush = () => {
        if (start >= 0 && count > start) {
          attribute.addUpdateRange(start, count - start); attribute.needsUpdate = true;
        }
        start = -1;
      };
      for (const tile of candidates) if (tile.distance < (layer.end + 3) ** 2) {
        const data = tileData(tile, layer), length = data.roots.length / 4;
        if (count + length > ids.length) break; // two views far apart can hold more tiles than the one disc the buffers were sized for
        if (!length) continue;
        const reuse = tile.whole && data.round === round - 1 && data.offset === count;
        if (tile.whole) { data.round = round; data.offset = count; }
        if (reuse) { flush(); count += length; continue; }
        if (tile.whole) {
          reserveSlot(layer, data);
          if (start < 0) start = count;
          ids.set(data.indices, count); count += length;
        } else bladeSpans(data, tile.edge, (first, end) => {
          reserveSlot(layer, data);
          if (start < 0) start = count;
          first /= 4; end /= 4;
          if (end - first <= 4) for (let j = first; j < end; j++) ids[count++] = data.indices[j];
          else { ids.set(data.indices.subarray(first, end), count); count += end - first; }
        });
      }
      mesh.geometry.instanceCount = count;
      flush();
      uploadAtlas(mesh, layer);
    }
  };
  // clouds: soft shapes on big cards standing round the horizon
  const cloud = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uTime },
    vertexShader: 'varying vec2 vUv, vP; void main() { vUv = uv; vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `varying vec2 vUv, vP; uniform float uTime;
      float h(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1., 0.)), f.x), mix(h(i + vec2(0., 1.)), h(i + 1.), f.x), f.y); }
      float fbm(vec2 p) { float a = 0., k = .5; for (int i = 0; i < 6; i++) { a += k * n(p); p = p * 2.03 + 7.; k *= .5; } return a; }
      void main() { vec2 q = vP * vec2(1., 2.2); float m = fbm(vUv * 5. + uTime * .006) + .75 * (1. - length(q)) - .45 * smoothstep(.1, -.5, vP.y);
        float a = smoothstep(.62, .85, m) * smoothstep(1., .8, length(q));
        gl_FragColor = vec4(mix(vec3(1.25, 1.4, 1.75), vec3(3.2, 3.1, 2.95), smoothstep(.6, 1.15, m + vP.y * .5)), a); }` });
  for (let i = 0; i < 11; i++) { const a = i * .571 + hash(i, 9), d = 380 + 260 * hash(i, 4), w = 260 + 200 * hash(i, 5), g = new THREE.PlaneGeometry(2, 2); g.attributes.uv.array.forEach((v, j, u) => u[j] = v + i * 3.7);
    const m = new THREE.Mesh(g, cloud); m.position.set(4 + Math.sin(a) * d, 110 + 120 * hash(i, 6), 712 + Math.cos(a) * d); m.scale.set(w, w * .5, 1); m.lookAt(4, 40, 712); scene.add(m); seeThrough.push(m); skyOnly.hill.push(m); }
}
onSun.push(sun => {
  for (const mesh of grass) {
    mesh.material.uniforms.uSM.value = sun.shadow.matrix;
    mesh.material.uniforms.uShadowTexel.value.set(1 / sun.shadow.mapSize.x, 1 / sun.shadow.mapSize.y);
    mesh.onBeforeRender = renderer => { const target = renderer.getRenderTarget(); mesh.material.uniforms.tShadow.value = sun.shadow.map.depthTexture; mesh.material.uniforms.uPixelHeight.value = target?.samples > 1 ? target.height : 0; };
  }
  const previous = scene.onBeforeRender;
  scene.onBeforeRender = function (renderer, world, viewCamera, ...rest) {
    previous.call(this, renderer, world, viewCamera, ...rest);
    if (grass[0].visible && !world.overrideMaterial && (viewCamera === camera || viewCamera.userData.portal)) updateGrass(viewCamera);
  };
});
