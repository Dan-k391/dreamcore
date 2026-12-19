// Leave the startup controls available before importing the renderer or building the world.
import { checkpoint, fail, markLoading, watchContext } from './boot.js';

try {
  await checkpoint('loading', 0);
  markLoading();
  const { renderer } = await import('./core.js');
  watchContext(renderer);
  await checkpoint('loadPlaces', 1);
  // Warm the signs' font before it is first needed by a room.
  const g = document.createElement('canvas').getContext('2d');
  g.font = '600 150px Georgia, serif';
  g.fillText('EXIT', 0, 0);
  await import('./game.js');
} catch (e) {
  fail(e, /WebGL context/i.test(e?.message) ? 'graphicsError' : 'loadError');
}
