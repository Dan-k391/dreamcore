import * as THREE from 'three';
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
  const blit = (a, b, from, to) => {
    r.state.setScissorTest(false);
    r.state.bindFramebuffer(gl.READ_FRAMEBUFFER, r.properties.get(a).__webglFramebuffer);
    r.state.bindFramebuffer(gl.DRAW_FRAMEBUFFER, r.properties.get(b).__webglFramebuffer);
    for (const bit of [gl.COLOR_BUFFER_BIT, gl.DEPTH_BUFFER_BIT]) gl.blitFramebuffer(...from, ...to, bit, gl.NEAREST);
    r.state.bindFramebuffer(gl.READ_FRAMEBUFFER, null); r.state.bindFramebuffer(gl.DRAW_FRAMEBUFFER, null);
    const error = gl.getError(); if (error !== gl.NO_ERROR) throw Error(`shadow backup/restore failed: ${error}, ${from} -> ${to}`);
  };
  function reference(e, inspect, all = true) {
    const s = e.s, m = s.map, [x, y, w, h] = rect(e);
    if (!m || !(w > 0 && h > 0)) throw Error(`missing shadow: ${e.name}`);
    const backup = new THREE.WebGLRenderTarget(w, h), target = r.getRenderTarget(), face = r.getActiveCubeFace(), level = r.getActiveMipmapLevel();
    const mask = camera.layers.mask, up = SM.needsUpdate, render = SM.render, nu = s.needsUpdate, matrix = s.matrix.clone(), scissor = m.scissor.clone(), scissorTest = m.scissorTest;
    r.initRenderTarget(backup);
    blit(m, backup, [x, y, x + w, y + h], [0, 0, w, h]);
    let back;
    try {
      if (all) camera.layers.enableAll();
      if (e.light !== sun) back = shown(e.light.e?.zone.sky || 'day');
      m.scissor.set(x, y, w, h); m.scissorTest = true;
      const draw = (light = e.light) => { if (all) camera.layers.enableAll(); light.shadow.needsUpdate = SM.needsUpdate = true; drawShadowMaps([light], scene, camera); };
      // Keep N.next and its live shader mapping intact: N.draw must not publish a new mapping.
      SM.render = () => { if (e.near) { s.needsUpdate = false; nearSun.draw(draw); } else draw(); };
      // r170 requires its current render state; enter via renderer.render, never call the pass outside it.
      const kick = new THREE.WebGLRenderTarget(1, 1);
      try { r.setRenderTarget(kick); r.render(emptyScene, camera); } finally { r.setRenderTarget(target, face, level); kick.dispose(); }
      camera.layers.mask = mask; back?.(); back = null;
      SM.render = render; SM.needsUpdate = false; // photos still show door casters and carry lamps through the normal callback
      return inspect(backup, m, [x, y, w, h]);
    } finally {
      back?.(); SM.render = render; SM.needsUpdate = up; s.needsUpdate = nu; s.matrix.copy(matrix); camera.layers.mask = mask;
      blit(backup, m, [0, 0, w, h], [x, y, x + w, y + h]);
      m.scissor.copy(scissor); m.scissorTest = scissorTest;
      r.setRenderTarget(target, face, level); backup.dispose();
    }
  }
  // RGBA-packed depth colour (not hardware depth): terminal fast/cache checks redraw through production; one CPU copy per region, not per atlas user.
  const capture = () => { const error = gl.getError(); if (error !== gl.NO_ERROR) throw Error(`GL error before shadow capture in ${dev.state().zone}: ${error}`);
    return entries().map(e => { const [x,y,w,h] = rect(e), bytes = new Uint8Array(w*h*4);
    r.readRenderTargetPixels(e.s.map,x,y,w,h,bytes); return {e, bytes}; }); };
  const difference = saved => saved.map(({e, bytes}) => { const [x,y,w,h] = rect(e), row = new Uint8Array(w*32*4); let diff=0, content=0;
    for (let j=0;j<h;j+=32) { const n=Math.min(32,h-j); r.readRenderTargetPixels(e.s.map,x,y+j,w,n,row);
      for(let k=0;k<w*n*4;k+=4) { const at=j*w*4+k;
        if(row[k]!==bytes[at] || row[k+1]!==bytes[at+1] || row[k+2]!==bytes[at+2] || row[k+3]!==bytes[at+3]) diff++;
        if(row[k]!==255 || row[k+1]!==255 || row[k+2]!==255 || row[k+3]!==255) content++; }
    }
    const error=gl.getError(); if(error!==gl.NO_ERROR) throw Error(`shadow readback failed in ${dev.state().zone} ${error}: ${e.name} ${x},${y},${w},${h} target ${e.s.map.width}x${e.s.map.height}`);
    return {name:e.name,diff,content}; });
  const force = () => { for(const e of entries()) e.s.needsUpdate=true; SM.needsUpdate=true; r.render(scene,camera); };
  const references = (list, inspect) => list.length ? reference(list[0], () => references(list.slice(1), inspect)) : inspect();
  return { entries, reference, references, capture, difference, force };
}
