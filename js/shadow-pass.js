// One renderer entry point. These named initialization stages follow build.merge,
// sky, physics, then portals; bakes between stages keep their original behavior.
import { Frustum, Object3D, Vector4 } from 'three';
import { renderer, scene } from './core.js';

const shadowMap = renderer.shadowMap, rawRender = shadowMap.render;
let allLayers = false, sunCasters = null, cachedRender = null;
let portalCasters = null, carryPortalLamps = null;
export const enableShadowLayers = () => { allLayers = true; };
export const initializeSunCasters = getCasters => { sunCasters = getCasters; };
export const initializeShadowCache = render => { cachedRender = render; };
export function initializePortalShadows(showCasters, carryLamps) {
  portalCasters = showCasters; carryPortalLamps = carryLamps;
}

// Also used directly by the far-sky stand-in draw, inside three's render state.
// Camera layers and seals belong only to traversal, never to lamp carrying.
export function drawShadowMaps(lights, root, camera) {
  const mask = camera.layers.mask;
  const target = renderer.getRenderTarget(), face = renderer.getActiveCubeFace(), level = renderer.getActiveMipmapLevel();
  const due = shadowMap.enabled && (shadowMap.autoUpdate || shadowMap.needsUpdate);
  const seals = due && root === scene && lights.some(l => l.shadow.sunSeals) ? sunCasters?.() || [] : [];
  if (due && allLayers && lights.some(l => l.shadow.autoUpdate || l.shadow.needsUpdate)) camera.layers.enableAll();
  try {
    if (seals.length) root.add(...seals);
    return rawRender.call(shadowMap, lights, root, camera);
  } catch (error) {
    // r170 restores its target only on success. Invalidate its GL state cache on
    // failure so the next render cannot trust a half-finished shadow traversal.
    renderer.state.reset();
    renderer.setRenderTarget(target, face, level);
    throw error;
  } finally {
    if (seals.length) root.remove(...seals);
    camera.layers.mask = mask;
  }
}

const overlayRoot = new Object3D(), overlayScissor = new Vector4(), overlayFrustum = new Frustum(), noClear = () => {};

// The atlas already contains static depth. Submit the retained cameras and just
// the loose meshes touching each restored rectangle, using Three's shadow materials.
export function drawLampOverlays(passes, camera) {
  if (!passes.length) return;
  const clear = renderer.clear, lamps = [], restore = [];
  renderer.clear = noClear;
  try {
    for (const { light, faces } of passes) {
      const s = light.shadow;
      const { getViewportCount, getViewport, updateMatrices, camera: lastCamera } = s;
      restore.push(() => {
        Object.assign(s, { getViewportCount, getViewport, updateMatrices, camera: lastCamera });
        delete s.getFrustum;
      });
      lamps.push(light);
      s.needsUpdate = true;
      s.getViewportCount = () => faces.length;
      s.getViewport = i => getViewport(faces[i].i);
      s.updateMatrices = (_, vp) => {
        const { i, rect: [x0, y0, x1, y1], casters } = faces[vp];
        s.camera = s.cams[i];
        overlayFrustum.setFromProjectionMatrix(s.views[i].m);
        overlayRoot.children = casters;
        renderer.state.scissor(overlayScissor.set(x0, y0, x1 - x0, y1 - y0));
        renderer.state.setScissorTest(true);
      };
      s.getFrustum = () => overlayFrustum;
    }
    shadowMap.needsUpdate = true;
    drawShadowMaps(lamps, overlayRoot, camera);
  } finally {
    for (const reset of restore) reset();
    overlayRoot.children = [];
    renderer.clear = clear;
  }
}

shadowMap.render = function (lights, root, camera) {
  portalCasters?.();
  (cachedRender || drawShadowMaps)(lights, root, camera);
  // Even a frame with no due maps must carry lamps before three reads them.
  carryPortalLamps?.();
};
