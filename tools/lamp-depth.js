import * as THREE from 'three';
import { depthTarget, copyDepth } from '../js/depth-target.js';

// One block-sized scratch and colour target per diagnostic operation, reused for
// every lamp. Copy hardware D24, then sample without the live comparison sampler.
export function lampDepthReader(r, width, height) {
  const scratch = depthTarget(r, width, height);
  const out = new THREE.WebGLRenderTarget(width, height, { depthBuffer: false });
  const material = new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, depthTest: false, depthWrite: false,
    uniforms: { depth: { value: scratch.depthTexture } },
    vertexShader: 'in vec3 position; void main(){gl_Position=vec4(position,1.0);}',
    fragmentShader: `precision highp float; precision highp int;
      uniform highp sampler2D depth; out vec4 bytes;
      void main(){ uint b=floatBitsToUint(texelFetch(depth,ivec2(gl_FragCoord.xy),0).r);
        bytes=vec4(uvec4(b,b>>8u,b>>16u,b>>24u)&255u)/255.0; }` });
  const geometry = new THREE.PlaneGeometry(2, 2), scene = new THREE.Scene(), camera = new THREE.Camera();
  scene.add(new THREE.Mesh(geometry, material));
  return {
    // Returned bytes are little-endian float32 bits, not packed distance colour.
    // Every normalized D24 value is distinct at float32 precision.
    read(lamp, [x, y, w, h], bytes) {
      if (w !== width || h !== height) throw Error('lamp depth reader region size mismatch');
      const target = r.getRenderTarget(), face = r.getActiveCubeFace(), mip = r.getActiveMipmapLevel();
      const auto = r.autoClear, shadows = r.shadowMap.enabled;
      try {
        copyDepth(r, lamp, scratch, [x, y, x+w, y+h], [0, 0, w, h]);
        r.autoClear = false; r.shadowMap.enabled = false;
        r.setRenderTarget(out); r.render(scene, camera);
        r.readRenderTargetPixels(out, 0, 0, w, h, bytes);
        const gl = r.getContext(), error = gl.getError();
        if (error !== gl.NO_ERROR) throw Error(`lamp depth readback failed: ${error}`);
        return bytes;
      } finally {
        r.autoClear = auto; r.shadowMap.enabled = shadows;
        r.setRenderTarget(target, face, mip);
      }
    },
    dispose() { geometry.dispose(); material.dispose(); out.dispose(); scratch.dispose(); }
  };
}
