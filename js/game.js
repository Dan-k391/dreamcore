// The built game's first frame and the normal frame loops.
import * as THREE from 'three';
import { renderer } from './core.js';
import { frame } from './player.js';
import './look.js'; // the applied look (js/look.applied.js), in every mode
import './dev.js';
import { hooks } from './settings.js';
import { s, checkpoint, fail, finishLoading } from './boot.js';
import { trimGeometry } from './residency.js';

const gl = renderer.getContext();
await checkpoint('loadFrame', 5);
hooks.frame?.(performance.now());
frame(0);
trimGeometry('start');

// Let the browser service input while the GPU draws the first frame.
const first = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
gl.flush();
let result = gl.WAIT_FAILED;
if (first) try {
  while ((result = gl.clientWaitSync(first, 0, 0)) === gl.TIMEOUT_EXPIRED && !gl.isContextLost()) {
    await new Promise(resolve => setTimeout(resolve, 16));
  }
} finally {
  gl.deleteSync(first);
}
if (gl.isContextLost()) fail(null, 'contextLost');
else if (result === gl.WAIT_FAILED) throw new Error('Could not draw the first frame');
else if (finishLoading()) {
  performance.mark('load: first frame');
  if (window.dev) dev.ready = true;
  startLoop();
}

function startLoop() {
  const clock = new THREE.Clock(); clock.start();
  const loop = t => {
    hooks.frame?.(t ?? performance.now());
    const dt = Math.min(clock.getDelta(), .05);
    if (window.dev?.hold) return;
    frame(dt);
    trimGeometry('frame');
  };
  // Vsync off: run as often as the machine can, with at most three frames queued on the GPU.
  // A hidden tab is slowed to four frames per second.
  const ch = new MessageChannel(), next = () => document.hidden ? setTimeout(() => ch.port2.postMessage(0), 250) : ch.port2.postMessage(0);
  const fences = [], DEPTH = 3; let free;
  ch.port1.onmessage = () => {
    if (!free) return;
    while (fences.length && gl.clientWaitSync(fences[0], 0, 0) !== gl.TIMEOUT_EXPIRED) gl.deleteSync(fences.shift());
    if (fences.length >= DEPTH) return setTimeout(next, 1);
    loop(); fences.push(gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0)); gl.flush(); next();
  };
  hooks.vsync = on => {
    if (free === !on) return;
    free = !on; renderer.setAnimationLoop(on ? loop : null);
    if (free) next();
  };
  hooks.vsync(s.vsync);
}
