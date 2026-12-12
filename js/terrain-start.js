// Start the independent height fields before building the first rooms.
// Pass constants as data so the same worker also runs from the offline bundles.
import { WY } from './core.js';
import { terrainModel, terrainWork, startTerrainJob } from './desert-terrain.js';
export const arcade = { kind: 'arcade', OX: 1200, OZ: 600, CZ: 12.4, GR: 232 };
export const shadeGrid = { kind: 'shade', SG: 720, GS: 3 };
const jobs = [arcade, shadeGrid, { kind: 'tiles' }, { kind: 'horizon' }];
const ready = new Map(), starts = [];
export const groundReady = Promise.all(jobs.map(async job => {
  let started;
  starts.push(new Promise(resolve => { started = resolve; }));
  const result = await startTerrainJob(WY, job, started);
  started(); // also unblock startup when workers are unavailable or fail
  if (result) ready.set(job.kind, result);
}));
// Chromium starts blob workers via the event loop. Let each one start before
// the synchronous scene builds, otherwise the last worker can sit idle for seconds.
await Promise.all(starts);
export function takeGround(kind) {
  const result = ready.get(kind);
  ready.delete(kind);
  return result ?? terrainWork(WY, terrainModel, jobs.find(j => j.kind === kind));
}
