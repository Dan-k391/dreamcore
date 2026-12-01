import * as THREE from 'three';
import { depthTarget, copyDepth } from '../js/depth-target.js';
import { lights } from '/js/lights.js';
import { sun, nearSun, shown } from '/js/sky.js';
import { drawShadowMaps } from '/js/shadow-pass.js';

// Reusable strip reader for any depth-only shadow target (lamp blocks, sun, near sun).
function stripDepthReader(r, maxW, maxH) {
  const scratch = depthTarget(r, maxW, maxH);
  const out = new THREE.WebGLRenderTarget(maxW, maxH, { depthBuffer: false });
  const material = new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, depthTest: false, depthWrite: false,
    uniforms: { depth: { value: scratch.depthTexture } },
    vertexShader: 'in vec3 position; void main(){gl_Position=vec4(position,1.0);}',
    fragmentShader: `precision highp float; precision highp int;
      uniform highp sampler2D depth; out vec4 bytes;
      void main(){ uint b=floatBitsToUint(texelFetch(depth,ivec2(gl_FragCoord.xy),0).r);
        bytes=vec4(uvec4(b,b>>8u,b>>16u,b>>24u)&255u)/255.0; }` });
  const geometry = new THREE.PlaneGeometry(2, 2), scene = new THREE.Scene(), camera = new THREE.Camera();
  scene.add(new THREE.Mesh(geometry, material));
  const buf = new Uint8Array(maxW * maxH * 4);
  return {
    stripH: maxH,
    readStrip(map, x, y, w, h) {
      if (w > maxW || h > maxH) throw Error(`depth reader strip overflow: ${w}x${h} > ${maxW}x${maxH}`);
      const target = r.getRenderTarget(), face = r.getActiveCubeFace(), mip = r.getActiveMipmapLevel();
      const auto = r.autoClear, shadows = r.shadowMap.enabled;
      try {
        copyDepth(r, map, scratch, [x, y, x + w, y + h], [0, 0, w, h]);
        r.autoClear = false; r.shadowMap.enabled = false;
        out.viewport.set(0, 0, w, h); out.scissor.set(0, 0, w, h); out.scissorTest = true;
        r.setRenderTarget(out); r.render(scene, camera);
        const view = buf.subarray(0, w * h * 4);
        r.readRenderTargetPixels(out, 0, 0, w, h, view);
        const gl = r.getContext(), error = gl.getError();
        if (error !== gl.NO_ERROR) throw Error(`depth readback failed: ${error}`);
        return view;
      } finally {
        out.scissorTest = false;
        r.autoClear = auto; r.shadowMap.enabled = shadows;
        r.setRenderTarget(target, face, mip);
      }
    },
    dispose() { geometry.dispose(); material.dispose(); out.dispose(); scratch.dispose(); }
  };
}

// Slow-reference transactions never replace the atlas, invoke the cache writer, or advance time.
export function shadowDiagnostic(dev) {
  const { renderer: r, scene, camera } = dev, SM = r.shadowMap, gl = r.getContext();
  const emptyScene = new THREE.Scene();
  const entries = () => [...lights.map((l, i) => ({ name: `lamp ${i}`, light: l, s: l.shadow })),
    { name: 'sun', light: sun, s: sun.shadow }, ...(nearSun.box ? [{ name: 'sun near', light: sun, s: nearSun, near: true }] : [])];
  const rect = e => e.s.block || [0, 0, e.s.mapSize.x, e.s.mapSize.y];
  const blit = (a, b, from, to) => {
    copyDepth(r, a, b, from, to);
    const error = gl.getError(); if (error !== gl.NO_ERROR) throw Error(`shadow backup/restore failed: ${error}, ${from} -> ${to}`);
  };
  function reference(e, inspect) {
    const s = e.s, m = s.map, [x, y, w, h] = rect(e);
    if (!m || !(w > 0 && h > 0)) throw Error(`missing shadow: ${e.name}`);
    const backup = depthTarget(r, w, h), target = r.getRenderTarget(), face = r.getActiveCubeFace(), level = r.getActiveMipmapLevel();
    const mask = camera.layers.mask, up = SM.needsUpdate, render = SM.render, nu = s.needsUpdate, matrix = s.matrix.clone(), scissor = m.scissor.clone(), scissorTest = m.scissorTest;
    let back, backedUp = false;
    try {
      blit(m, backup, [x, y, x + w, y + h], [0, 0, w, h]);
      backedUp = true;
      if (e.light !== sun) back = shown(e.light.e?.zone.sky || 'day');
      m.scissor.set(x, y, w, h); m.scissorTest = true;
      const draw = (light = e.light) => {
        camera.layers.enableAll();
        light.shadow.needsUpdate = SM.needsUpdate = true;
        drawShadowMaps([light], scene, camera);
      };
      // Use the near map's current coordinates, including when its next update is pending.
      SM.render = () => { if (e.near) { s.needsUpdate = false; nearSun.draw(draw); } else draw(); };
      // r170 requires its current render state; enter via renderer.render, never call the pass outside it.
      const kick = new THREE.WebGLRenderTarget(1, 1);
      try { r.setRenderTarget(kick); r.render(emptyScene, camera); } finally { r.setRenderTarget(target, face, level); kick.dispose(); }
      camera.layers.mask = mask; back?.(); back = null;
      SM.render = render; SM.needsUpdate = false; // photos still show door casters and carry lamps through the normal callback
      return inspect(backup, m, [x, y, w, h]);
    } finally {
      back?.(); SM.render = render; SM.needsUpdate = up; s.needsUpdate = nu; s.matrix.copy(matrix); camera.layers.mask = mask;
      try { if (backedUp) blit(backup, m, [0, 0, w, h], [x, y, x + w, y + h]); }
      finally {
        m.scissor.copy(scissor); m.scissorTest = scissorTest;
        r.setRenderTarget(target, face, level); backup.dispose();
      }
    }
  }
  function checkError() {
    const error = gl.getError();
    if (error !== gl.NO_ERROR) throw Error(`shadow diagnostic GL error in ${dev.state().zone}: ${error}`);
  }
  function withReader(fn) {
    checkError();
    const maxW = Math.max(lights[0].shadow.block[2], sun.shadow.mapSize.x, nearSun.map.width);
    const reader = stripDepthReader(r, maxW, 256);
    try { return fn(reader); } finally { reader.dispose(); }
  }
  // All shadow maps (lamps, sun, near sun) store hardware D24 depth read as float32 bits.
  const capture = () => withReader(reader => entries().map(e => {
    const [x, y, w, h] = rect(e), bytes = new Uint8Array(w * h * 4);
    for (let row = 0; row < h; row += reader.stripH) {
      const count = Math.min(reader.stripH, h - row);
      bytes.set(reader.readStrip(e.s.map, x, y + row, w, count), row * w * 4);
    }
    checkError();
    return { e, bytes };
  }));
  // The GPU encodes a clear depth texel as little-endian float32 1.0. Interpret
  // these four bytes the same way as the read buffers on any CPU.
  const clearDepth = new Uint32Array(Uint8Array.of(0, 0, 128, 63).buffer)[0];
  const difference = saved => withReader(reader => saved.map(({ e, bytes }) => {
    const [x, y, w, h] = rect(e), expected = new Uint32Array(bytes.buffer);
    let diff = 0, content = 0;
    for (let row = 0; row < h; row += reader.stripH) {
      const count = Math.min(reader.stripH, h - row);
      const actual = new Uint32Array(reader.readStrip(e.s.map, x, y + row, w, count).buffer, 0, w * count);
      const offset = row * w;
      for (let i = 0; i < w * count; i++) {
        if (actual[i] !== expected[offset + i]) diff++;
        if (actual[i] !== clearDepth) content++;
      }
    }
    checkError();
    return { name: e.name, diff, content };
  }));
  function force() {
    for (const e of entries()) e.s.needsUpdate = true;
    SM.needsUpdate = true;
    r.render(scene, camera);
  }
  const references = (list, inspect) => list.length ? reference(list[0], () => references(list.slice(1), inspect)) : inspect();
  return { entries, reference, references, capture, difference, force };
}
