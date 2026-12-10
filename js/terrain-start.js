// Start the oasis horizon build before the other level modules evaluate.
import { WY } from './core.js';
import { startTerrainJob } from './desert-terrain.js';
startTerrainJob(WY);
