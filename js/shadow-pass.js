// One renderer entry point. These named initialization stages follow build.merge,
// sky, physics, then portals; bakes between stages keep their original behavior.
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

shadowMap.render = function (lights, root, camera) {
  portalCasters?.();
  (cachedRender || drawShadowMaps)(lights, root, camera);
  // Even a frame with no due maps must carry lamps before three reads them.
  carryPortalLamps?.();
};
