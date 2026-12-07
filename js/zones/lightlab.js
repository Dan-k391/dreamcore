// The light lab (dev only: level.js loads it with ?dev&lab): one closed cell per lamp fitting, each its own zone, so a fitting's light can be
// judged against physics (tools/lightlab.mjs measures it). A cell is 6 x 6 m inside, matte neutral grey walls and ceiling (albedo .32) on a
// mid-grey floor (.18), no window, under the courts' sky (no sun), so the fitting is the only light; its ambient (the zone's probe and grid)
// is the game's own and the tool switches it off for the direct-light numbers (dev.look light.ambient 0). The fitting sits on the middle of the
// north wall (z = LAB.z, facing +z), or hangs from the middle of the ceiling, or stands 1-1.2 m out from that wall, each as its kit makes it,
// at a power the game uses. LAB.cells: [name, height, mount, cell x1] for the tool.
import * as THREE from 'three';
import { dry, zones, defZone } from '../core.js';
import { P, M, lampOn, poolMats } from '../mat.js';
import { box, block, fixture, add, pools } from '../build.js';
import { bowlSconce, sconce, globeLamp, streetLamp, mastLamp, troffer, batten, opalPanel, lantern, poolLight, stepLight, volume } from '../props/lights.js';
import { pendant, downlight } from './hotel.js';

const OPT = { curve: 'neutral', lampBase: 'neutral', bounce: true };
const X0 = -900, Z0 = -900, PITCH = 6.3, GOLD = new THREE.Color(1, .6152, .3192); // GOLD: the sunset arcade's and its lanterns' fixture colour (desert.js)
// [name, cell height, mount: 'wall' | 'ceiling' | 'stand', build(zone, cx, wall z, h)]
const FIT = [
  ['bowlSconce', 3.5, 'wall', (z, x, w) => bowlSconce(z, x, 1.9, w + .001, 0, { power: 11 })], // the cathedral's
  ['sconce', 3.5, 'wall', (z, x, w) => sconce(z, x, 1.9, w + .001, 0, { power: 26 })], // the hotel's tulip
  // z.tile: stepLight and poolLight light only pool places (a truthy flag; the floor is at 0, so no wading)
  ['stepLight', 3.5, 'wall', (z, x, w) => { z.tile = z.mats[0]; stepLight(z, x, .35, w + .001, 0, { power: 1.6 }); }],
  ['poolLight', 3.5, 'wall', (z, x, w) => { z.tile = z.mats[0]; poolLight(z, x, .9, w + .001, 0, { power: 5 }); }], // in air here: its light as the shader computes it, without the water
  ['arcadePier', 7, 'wall', (z, x, w) => { fixture(z, x, 4.9, w + .1, 60, [.6, 0, 0], GOLD, { dir: [0, 1, .5], cone: 2 }); fixture(z, x, .03, w + .15, 300, undefined, GOLD, { dir: [0, 1, -.045], cone: .35, p: 2 });
    block(lampOn, x - .45, 4.83, w, x + .45, 4.97, w + .03); block(lampOn, x - .05, 0, w + .1, x + .05, .006, w + .2); }], // the sunset arcade's pier lights (desert.js pierLights): the slot at the springing (5.2 m) washing up, the uplight in the deck 0.15 m out grazing the face
  ['pendant', 3.5, 'ceiling', (z, x, w, h) => pendant(z, M(z, 'brass', { roughness: .3, dirt: .6 }), volume(M(null, 'frostedGlobe', { uv: [.1, .1] })), x, h, w + 3, 2.45, 30)], // the hotel's
  ['downlight', 3.5, 'ceiling', (z, x, w, h) => downlight(z, M(z, 'brass', { roughness: .3, dirt: .6 }), x, h, w + 3)],
  ['troffer', 3.5, 'ceiling', (z, x, w, h) => troffer(z, x, h, w + 3, 0, { power: 36 })],
  ['batten', 3.5, 'ceiling', (z, x, w, h) => batten(z, x, h, w + 3, 0, { l: 1.5, power: 80 })],
  ['opalPanel', 3.5, 'ceiling', (z, x, w, h) => opalPanel(z, x, h, w + 3, 0, { w: .6, l: .6, power: 30 })],
  ['lantern', 3.5, 'stand', (z, x, w) => lantern(z, x, 0, w + 1, 0, { power: 4, size: 1.3, col: GOLD })], // the arcade's
  ['globeLamp', 7, 'stand', (z, x, w) => globeLamp(z, x, 0, w + 1.2, 0, { power: 40 })],
  ['streetLamp', 7, 'stand', (z, x, w) => streetLamp(z, x, 0, w + 1.2, 0, { power: 90 })],
  ['mastLamp', 7, 'stand', (z, x, w) => mastLamp(z, x, .1, w + 1.2, 0, { heads: 2, power: 640, reach: .7, angle: .78, dist: 12 })], // the courts'
  // the opt-in systems (art/lighting.md), each cell opted in to all three: the neutral tone curve, lamp warmth at the fitting, bounce from what is lit
  ['optDownlight', 3.5, 'ceiling', (z, x, w, h) => downlight(z, M(z, 'brass', { roughness: .3, dirt: .6 }), x, h, w + 3), OPT], // the energy check, the ceiling over a downlight
  ['optBowl', 3.5, 'wall', (z, x, w) => bowlSconce(z, x, 1.9, w + .001, 0, { power: 11 }), OPT], // its bounce falling off across the room
  ['optPatches', 3.5, 'ceiling', (z, x, w, h) => { troffer(z, x, h, w + 3, 0, { power: 36 }); // grey and three colours under a troffer: saturation in against out
    [0x8c8c8c, 0xb04a32, 0x46a050, 0x4664b4].forEach((c, k) => block(P(z, { color: c, roughness: .95 }), x - 1.3 + .65 * k, 0, w + 2.7, x - .8 + .65 * k, .004, w + 3.3)); }, OPT],
  ['optShell', 3.5, 'ceiling', (z, x, w, h) => { downlight(z, M(z, 'brass', { roughness: .3, dirt: .6 }), x, h, w + 3); // a closed curved shell of small triangles, lit from outside
    add(P(z, { color: 0x9a9a9a, roughness: .95, side: THREE.DoubleSide }), new THREE.SphereGeometry(1.1, 96, 48).translate(x + 1.2, 1.15, w + 3.6)); }, OPT],
  ['optPool', 3.5, 'wall', (z, x, w) => { bowlSconce(z, x, 1.9, w + .001, 0, { power: 11 }); // a small pool with a strong teal lamp under its water, beside a bowl sconce: the walls must not turn teal
    const F = P(z, { color: 0x767676, roughness: .9 }), a = x - 1, b = x + 1, c = w + 3, d = w + 5; // the basin: 2 x 2 m, 1.2 m deep, its floor cut out of the cell's
    box(F, a - 2.6, -.2, w - .3, a, 0, w + 6.3); box(F, b, -.2, w - .3, b + 2.3, 0, w + 6.3); box(F, a, -.2, w - .3, b, 0, c); box(F, a, -.2, d, b, 0, w + 6.3);
    box(F, a, -1.4, c, b, -1.2, d); box(F, a - .2, -1.2, c, a, 0, d); box(F, b, -1.2, c, b + .2, 0, d); box(F, a, -1.2, c - .2, b, 0, c); box(F, a, -1.2, d, b, 0, d + .2);
    poolMats(z); pools.push([a, c, b, d, -1.2, z.id, [z.id], [0, .4, .4]]);
    if (!/[?&]nopool/.test(location.search)) { z.tile ||= F; poolLight(z, x, -.6, c + .001, 0, { power: 8, col: new THREE.Color(.1, .8, .7) }); } }, { ...OPT, noFloor: true, zone: { band: -9, bandCol: [1, 1, 1], shimmer: .25 } }],
];
const cells = FIT.map(([name, h, mount, build, opt = {}], i) => {
  const x1 = X0 + PITCH * i, a = x1 + .3, b = x1 + PITCH, cx = (a + b) / 2, id = 'lab' + i;
  defZone(id, { ...dry, curve: opt.curve, lampBase: opt.lampBase, bounce: opt.bounce, ...opt.zone, music: null, sky: 'courts', grp: id, k: 1, exp: .34, fog: [0, 0, 0, 0], bloom: .3, wet: 0, box: [x1, Z0 - .3, b, Z0 + 6.3], probe: [cx, h / 2, Z0 + 3], env: [[a, 0, Z0], [b, h, Z0 + 6]] });
  const z = zones[id], W = P(z, { color: 0x9a9a9a, roughness: .95 }), F = P(z, { color: 0x767676, roughness: .9 });
  if (!opt.noFloor) box(F, x1, -.2, Z0 - .3, b + .3, 0, Z0 + 6.3); box(W, x1, h, Z0 - .3, b + .3, h + .2, Z0 + 6.3); // floor, ceiling
  box(W, x1, 0, Z0 - .3, a, 7.2, Z0 + 6.3); if (i === FIT.length - 1) box(W, b, 0, Z0 - .3, b + .3, 7.2, Z0 + 6.3); // west wall (the next cell's is this one's east), as tall as the tallest cell
  box(W, a, 0, Z0 - .3, b, h, Z0); box(W, a, 0, Z0 + 6, b, h, Z0 + 6.3); // north (the measured wall) and south
  build(z, cx, Z0, h);
  return { name, id, h, mount, x: cx, z: Z0, a, b };
});
const LAB = { x: X0, z: Z0, cells };
export { LAB };
