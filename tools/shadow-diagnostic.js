import * as THREE from 'three';
import { depthTarget, copyDepth } from '../js/depth-target.js';
import { lampDepthReader } from './lamp-depth.js';
import { lights } from '/js/lights.js';
import { sun, nearSun, shown } from '/js/sky.js';
import { drawShadowMaps } from '/js/shadow-pass.js';

// Slow-reference transactions never replace the atlas, invoke the cache writer, or advance time.
export function shadowDiagnostic(dev) {
  const { renderer: r, scene, camera } = dev, SM = r.shadowMap, gl = r.getContext();
  const emptyScene = new THREE.Scene();
  const entries = () => [...lights.map((l, i) => ({ name: `lamp ${i}`, light: l, s: l.shadow })),
    { name: 'sun', light: sun, s: sun.shadow }, ...(nearSun.box ? [{ name: 'sun near', light: sun, s: nearSun, near: true }] : [])];
  const rect = e => e.s.block || [0, 0, e.s.mapSize.x, e.s.mapSize.y];
  const blit = (a, b, from, to, lamp) => {
    if (lamp) copyDepth(r, a, b, from, to);
    else {
      r.state.setScissorTest(false);
      r.state.bindFramebuffer(gl.READ_FRAMEBUFFER, r.properties.get(a).__webglFramebuffer);
      r.state.bindFramebuffer(gl.DRAW_FRAMEBUFFER, r.properties.get(b).__webglFramebuffer);
      try { for (const bit of [gl.COLOR_BUFFER_BIT, gl.DEPTH_BUFFER_BIT]) gl.blitFramebuffer(...from, ...to, bit, gl.NEAREST); }
      finally { r.state.bindFramebuffer(gl.READ_FRAMEBUFFER, null); r.state.bindFramebuffer(gl.DRAW_FRAMEBUFFER, null); }
    }
    const error = gl.getError(); if (error !== gl.NO_ERROR) throw Error(`shadow backup/restore failed: ${error}, ${from} -> ${to}`);
  };
  function reference(e, inspect) {
    const s = e.s, m = s.map, [x, y, w, h] = rect(e);
    if (!m || !(w > 0 && h > 0)) throw Error(`missing shadow: ${e.name}`);
    const lamp = !!s.block, backup = lamp ? depthTarget(r, w, h) : new THREE.WebGLRenderTarget(w, h), target = r.getRenderTarget(), face = r.getActiveCubeFace(), level = r.getActiveMipmapLevel();
    const mask = camera.layers.mask, up = SM.needsUpdate, render = SM.render, nu = s.needsUpdate, matrix = s.matrix.clone(), scissor = m.scissor.clone(), scissorTest = m.scissorTest;
    let back, backedUp = false;
    try {
      if (!lamp) r.initRenderTarget(backup);
      blit(m, backup, [x, y, x + w, y + h], [0, 0, w, h], lamp);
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
      try { if (backedUp) blit(backup, m, [0, 0, w, h], [x, y, x + w, y + h], lamp); }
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
    const [, , w, h] = lights[0].shadow.block, reader = lampDepthReader(r, w, h);
    try { return fn(reader); } finally { reader.dispose(); }
  }
  // Lamp bytes represent actual hardware depth; sun bytes retain packed colour.
  const capture = () => withReader(reader => entries().map(e => {
    const region = rect(e), [x, y, w, h] = region, bytes = new Uint8Array(w * h * 4);
    if (e.s.block) reader.read(e.s.map, region, bytes);
    else r.readRenderTargetPixels(e.s.map, x, y, w, h, bytes);
    checkError();
    return { e, bytes };
  }));
  // The GPU encodes a clear lamp texel as little-endian float32 1.0. Interpret
  // these four bytes the same way as the read buffers on any CPU.
  const lampClear = new Uint32Array(Uint8Array.of(0, 0, 128, 63).buffer)[0];
  const difference = saved => withReader(reader => {
    const [, , lampWidth, lampHeight] = lights[0].shadow.block;
    const lampBytes = new Uint8Array(lampWidth * lampHeight * 4);
    return saved.map(({ e, bytes }) => {
      const region = rect(e), [x, y, w, h] = region, lamp = !!e.s.block;
      const rows = lamp ? h : 32, clear = lamp ? lampClear : 0xffffffff;
      const current = lamp ? reader.read(e.s.map, region, lampBytes) : new Uint8Array(w * rows * 4);
      const actual = new Uint32Array(current.buffer), expected = new Uint32Array(bytes.buffer);
      let diff = 0, content = 0;
      for (let row = 0; row < h; row += rows) {
        const count = Math.min(rows, h - row);
        if (!lamp) r.readRenderTargetPixels(e.s.map, x, y + row, w, count, current);
        const offset = row * w;
        for (let i = 0; i < w * count; i++) {
          if (actual[i] !== expected[offset + i]) diff++;
          if (actual[i] !== clear) content++;
        }
      }
      checkError();
      return { name: e.name, diff, content };
    });
  });
  function force() {
    for (const e of entries()) e.s.needsUpdate = true;
    SM.needsUpdate = true;
    r.render(scene, camera);
  }
  const references = (list, inspect) => list.length ? reference(list[0], () => references(list.slice(1), inspect)) : inspect();
  return { entries, reference, references, capture, difference, force };
}
