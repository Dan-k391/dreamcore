// Entry point: the game is built by importing it; this runs the frame loop.
import './i18n.js'; // first: the page in its language while the places build
import * as THREE from 'three';
import { renderer } from './core.js';
import { frame } from './player.js';

import './look.js'; // the applied look (js/look.applied.js), in every mode
import './dev.js';
import { s, hooks } from './settings.js';

const isDev = new URLSearchParams(location.search).has('dev'), LOAD_KEY = 'dreamcore.loading';
const clearLoading = () => { try { localStorage.removeItem(LOAD_KEY); } catch {} };
let loadTimer = 0, contextLost = false;
if (!isDev) {
  renderer.domElement.addEventListener('webglcontextlost', () => {
    contextLost = true;
    if (loadTimer) { clearTimeout(loadTimer); loadTimer = 0; }
    try { localStorage.setItem(LOAD_KEY, '1'); } catch {}
  });
  addEventListener('pagehide', () => {
    if (!contextLost) { clearTimeout(loadTimer); loadTimer = 0; clearLoading(); } // also before the first frame: a reload or a closed tab while loading is no crash, and was costing a quality level, saved
  });
}

const clock = new THREE.Clock();
let drawn = false;
const loop = t => {
  hooks.frame?.(t ?? performance.now());
  const dt = Math.min(clock.getDelta(), .05);
  if (window.dev?.hold) return;
  frame(dt);
  if (!drawn) {
    drawn = performance.mark('load: first frame');
    if (!isDev && !contextLost) loadTimer = setTimeout(() => { loadTimer = 0; if (!contextLost) clearLoading(); }, 15000);
  }
  if (window.dev) dev.ready = true;
};
// Vsync off (settings): the loop runs as often as the machine can instead of once per screen refresh. The browser still shows whole
// frames at the screen's rate, so nothing tears; a hidden tab is slowed to 4 frames a second, as the browser does to the other loop
const ch = new MessageChannel(), next = () => document.hidden ? setTimeout(() => ch.port2.postMessage(0), 250) : ch.port2.postMessage(0);
// At most 3 frames are with the GPU at once (a fence after each, asked without waiting): handed frames faster than it draws them, the
// browser queued them without limit, and every time the queue filled a frame stalled until it drained (6 ms in the hotel, 15 in the night
// hall, many times a second). 1 in flight was even but a third slower; 2 and 3 are as even, and 3 loses nothing
const gl = renderer.getContext(), fences = [], DEPTH = 3; let free = false;
ch.port1.onmessage = () => { if (!free) return;
  while (fences.length && gl.clientWaitSync(fences[0], 0, 0) !== gl.TIMEOUT_EXPIRED) gl.deleteSync(fences.shift());
  if (fences.length >= DEPTH) return setTimeout(next, 1);
  loop(); fences.push(gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0)); gl.flush(); next(); };
hooks.vsync = on => { if (free === !on) return; free = !on; renderer.setAnimationLoop(on ? loop : null); if (free) next(); };
renderer.setAnimationLoop(loop); hooks.vsync(s.vsync);
