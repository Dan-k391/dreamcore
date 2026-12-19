import { groundReady } from './terrain-start.js';
// The level: every place, in this order (it is the order zones register, are baked and override each other's floors in),
// then one mesh per material. To add a place: a new file in zones/ and one import line here, plus, only if it needs them:
// a portal() from one of its doorways to a doorway of the place it is reached from, for a far-off place (docs/building.md, Portals); an entry in `skies` (sky.js) and a key
// in `skyOnly` (build.js) for a new sky; its zone id in a neighbouring pool's seen-from list (that pool's place file) if the
// pool shows through a doorway from it.
import { breathe, checkpoint } from './boot.js';
import { mergeBudgeted } from './build.js';
import { bakeLibrary } from './tex.js';

// The browser can fetch the modules in parallel. Run the builders one at a time
// so long jobs can yield to the menu without another place registering ahead of them.
const places = {
  backrooms: () => import('./zones/backrooms.js'),
  poolhall: () => import('./zones/poolhall.js'),
  arcade: () => import('./zones/arcade.js'),
  nighthall: () => import('./zones/nighthall.js'),
  gallery: () => import('./zones/gallery.js'),
  vault: () => import('./zones/vault.js'),
  cave: () => import('./zones/cave.js'), // the cenote, the lift's bottom stop, C: registered before the hotel's L (build.js stops run bottom to top)
  hotel: () => import('./zones/hotel.js'),
  desert: () => import('./zones/desert.js'), // the lift's oasis stop, O: registered after the hotel's L
  dunearcade: () => import('./zones/dunearcade.js'), // the arcade in the dunes: the west lift's stop A, registered after the hotel's L
  mall: () => import('./zones/mall.js'),
  softplay: () => import('./zones/softplay.js'),
  cinema: () => import('./zones/cinema.js'),
  parking: () => import('./zones/parking.js'),
  field: () => import('./zones/field.js'),
  carpark: () => import('./zones/carpark.js'),
  terrace: () => import('./zones/terrace.js'),
  sea: () => import('./zones/sea.js'),
  laundromat: () => import('./zones/laundromat.js'),
  metro: () => import('./zones/metro.js'),
  glasshouse: () => import('./zones/glasshouse.js'),
  baths: () => import('./zones/baths.js'),
  lido: () => import('./zones/lido.js'),
  courts: () => import('./zones/courts.js'),
  lounge: () => import('./zones/lounge.js'),
  lift: () => import('./zones/lift.js'), // after every place with a lift stop (build.js stop())
};
const entry = document.querySelector('script[src="js/main.js"]');
if (entry) for (const name of Object.keys(places)) { // standalone bundles already contain them
  const link = document.createElement('link');
  link.rel = 'modulepreload'; link.href = new URL('zones/' + name + '.js', entry.src);
  document.head.append(link);
}
const order = Object.keys(places);
for (const [i, name] of order.entries()) {
  if (name === 'desert') await groundReady; // both sand fields, built in parallel with the earlier rooms
  await breathe(1 + i / order.length);
  await places[name]();
}
const q = new URLSearchParams(location.search); if (q.has('dev') && !q.has('bare')) { await import('./zones/showroom.js'); await import('./zones/yard.js'); } // the material showroom and the prop yard: test builds only

if (q.has('dev') && q.has('lab')) await import('./zones/lightlab.js'); // the light lab (tools/lightlab.mjs): ?dev&bare&lab for it alone
if (q.get('scene') === 'prism') await import('./zones/prismroom.js');

performance.mark('load: places built'); // the load's phases, for a profile or performance.getEntriesByType('mark')
await mergeBudgeted();
await checkpoint('loadMaterials', 2);
// Start the library or its compact lighting palette while the scene programs compile.
const libBaked = bakeLibrary().then(() => performance.mark('load: library baked'));
export { libBaked };
