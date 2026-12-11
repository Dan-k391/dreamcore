import './terrain-start.js'; // start the oasis horizon worker before the other places
// The level: every place, in this order (it is the order zones register, are baked and override each other's floors in),
// then one mesh per material. To add a place: a new file in zones/ and one import line here, plus, only if it needs them:
// a portal() from one of its doorways to a doorway of the place it is reached from, for a far-off place (docs/building.md, Portals); an entry in `skies` (sky.js) and a key
// in `skyOnly` (build.js) for a new sky; its zone id in a neighbouring pool's seen-from list (that pool's place file) if the
// pool shows through a doorway from it.
import { merge } from './build.js';
import { bakeLibrary } from './tex.js';
import './zones/backrooms.js';
import './zones/poolhall.js';
import './zones/arcade.js';
import './zones/nighthall.js';
import './zones/gallery.js';
import './zones/vault.js';
import './zones/cave.js'; // the cenote, the lift's bottom stop, B: registered before the hotel's L (build.js stops run bottom to top)
import './zones/hotel.js';
import { ringsReady } from './zones/desert.js'; // the lift's top stop, T: registered after the hotel's L
import './zones/dunearcade.js'; // the arcade in the dunes: the west lift's stop A, registered after the hotel's L
import './zones/mall.js';
import './zones/softplay.js';
import './zones/cinema.js';
import './zones/parking.js';
import './zones/field.js';
import './zones/carpark.js';
import './zones/terrace.js';
import './zones/sea.js';
import './zones/laundromat.js';
import './zones/metro.js';
import './zones/glasshouse.js';
import './zones/baths.js';
import './zones/lido.js';
import './zones/courts.js';
import './zones/lounge.js';
import './zones/lift.js'; // after every place with a lift stop (build.js stop())
const q = new URLSearchParams(location.search); if (q.has('dev') && !q.has('bare')) { await import('./zones/showroom.js'); await import('./zones/yard.js'); } // the material showroom and the prop yard: test builds only

if (q.has('dev') && q.has('lab')) await import('./zones/lightlab.js'); // the light lab (tools/lightlab.mjs): ?dev&bare&lab for it alone
if (q.get('scene') === 'prism') await import('./zones/prismroom.js');

await ringsReady; // far oasis heights and normals, before merge and lighting
performance.mark('load: places built'); // the load's phases, for a profile or performance.getEntriesByType('mark')
merge();
// every library texture the places asked for, on the GPU before anything is drawn: started here and awaited by lights.js before
// the ambient bakes, so its draws run while the GPU compiles the scene's programs (lights.js) instead of before
const libBaked = bakeLibrary().then(() => performance.mark('load: library baked'));
export { libBaked };
