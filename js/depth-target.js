import * as THREE from 'three';

// r170 cannot construct count:0 targets. Keep its CPU texture descriptor, but
// supply an external framebuffer: Three never allocates/attaches that colour.
// Texture and framebuffer handles used for attachment and blits are private to r170.
// Fixed-size, single-sample 2D targets only; the caller owns/disposes the result.
export function depthTarget(renderer, width, height, depth = new THREE.DepthTexture(width, height), restored = () => {}) {
  depth.type = THREE.UnsignedIntType; // D24, matching the existing lamp atlas and default depth renderbuffers
  const target = new THREE.WebGLRenderTarget(width, height, { depthTexture: depth });
  const gl = renderer.getContext(), canvas = renderer.domElement;
  let framebuffer;
  function allocate() {
    const read = gl.getParameter(gl.READ_FRAMEBUFFER_BINDING), draw = gl.getParameter(gl.DRAW_FRAMEBUFFER_BINDING);
    try {
      depth.needsUpdate = true;
      renderer.initTexture(depth);
      framebuffer = gl.createFramebuffer();
      if (!framebuffer) throw new Error('Could not allocate a depth framebuffer');
      gl.bindFramebuffer(gl.FRAMEBUFFER, framebuffer);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, renderer.properties.get(depth).__webglTexture, 0);
      gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE);
      if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) throw new Error('Incomplete depth-only framebuffer');
      renderer.setRenderTargetFramebuffer(target, framebuffer);
    } catch (error) {
      if (framebuffer) gl.deleteFramebuffer(framebuffer);
      framebuffer = null;
      depth.dispose();
      renderer.properties.remove(target);
      throw error;
    } finally {
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, read); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, draw);
    }
  }
  // Remove Three's old texture-dispose listener before it replaces its property
  // store on restore; otherwise disposal later also touches the lost GL handle.
  function lost() { depth.dispose(); framebuffer = null; }
  function restore() { allocate(); restored(); }
  target.addEventListener('dispose', () => {
    canvas.removeEventListener('webglcontextlost', lost);
    canvas.removeEventListener('webglcontextrestored', restore);
    gl.deleteFramebuffer(framebuffer); depth.dispose();
    renderer.properties.remove(target);
  });
  allocate();
  canvas.addEventListener('webglcontextlost', lost);
  canvas.addEventListener('webglcontextrestored', restore);
  return target;
}

// Both targets are initialized depth-only targets. Like Three's own copies,
// leave framebuffer bindings null; callers rebind their render target afterward.
// No synchronous GL queries in the production per-block path.
export function copyDepth(renderer, source, dest, from = [0, 0, source.width, source.height], to = from) {
  blitDepth(renderer, source, dest, gl => gl.blitFramebuffer(...from, ...to, gl.DEPTH_BUFFER_BIT, gl.NEAREST));
}

export function copyDepthRects(renderer, source, dest, rects) {
  if (rects.length) blitDepth(renderer, source, dest, gl => {
    for (const rect of rects) gl.blitFramebuffer(...rect, ...rect, gl.DEPTH_BUFFER_BIT, gl.NEAREST);
  });
}

function blitDepth(renderer, source, dest, blit) {
  const gl = renderer.getContext(), state = renderer.state;
  state.setScissorTest(false);
  state.bindFramebuffer(gl.READ_FRAMEBUFFER, renderer.properties.get(source).__webglFramebuffer);
  state.bindFramebuffer(gl.DRAW_FRAMEBUFFER, renderer.properties.get(dest).__webglFramebuffer);
  try { blit(gl); }
  finally { state.bindFramebuffer(gl.READ_FRAMEBUFFER, null); state.bindFramebuffer(gl.DRAW_FRAMEBUFFER, null); }
}
