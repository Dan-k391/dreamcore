// The sky lido: an open-air pool court standing in still water that runs out to the horizon, under a high sun and cumulus.
// Square pillars of many heights stand in the water carrying nothing; a stone pavilion deck with a shaded loggia (the doorway, two
// warm lamps) at the north, a causeway south across the water to a sunning platform. The reachable water is four pools in two
// sheets, deepening in steps toward the outer edges, where a submerged weir is the end of the walkable water: past it the far water
// (sky.js mirror(): the same sky, mirrored, over the pools' deep colour) carries on to the horizon, and unseen panes keep you in.
// It stands at ground level far out at x -1400, z -1400 (local x 0..48, z 0..36 from there), under its own sky ('lido').
import * as THREE from 'three';
import { scene, V, WY, zones, defZone } from '../core.js';
import { M, poolMats } from '../mat.js';
import { flats, pools, rings, loose, skyOnly, portal, via, doors, add, box, solid, RoundedBoxGeometry } from '../build.js';
import { railing, drain, door, poolLadder } from '../props/metalwork.js';
import { sconce } from '../props/lights.js';
import { lounger, mallBench } from '../props/garden.js';
import { swimRing, beachBall } from '../props/play.js';

const PI = Math.PI, X0 = -1400, Z0 = -1400, W = 48, D = 36, YB = -2.3; // the court's corner, size, the underside of everything in the water
defZone('sL', { music: 'pool', amb: { water: .45, wind: .6 }, step: 'tile', sky: 'lido', air: 1, grp: 'L', k: 1, exp: .23, fog: [.4, .55, .78, .0005], tint: [1, 1, 1], sat: 1.1, bloom: .14,
  shaft: .04, hum: 0, water: 1, wet: .5, box: [X0 - .5, Z0 - .5, X0 + W + .5, Z0 + D + .5], probe: [X0 + 24, 2, Z0 + 20], band: -99, bandCol: [1, 1, 1], shimmer: .25, caus: 1, ripple: 1,
  nook: { probe: V(X0 + 24, 2.6, Z0 + 3.2), k: .3, mats: [] } }); // the loggia's own materials take their ambient from inside it
const z = zones.sL;
poolMats(z); z.tile.color.set(0x48c8c4); // deep teal glaze, so the water reads rich and the sky's reflection lies on colour; green as much as blue (the references' sunlit water), its bluer turquoise went cobalt in shade and neon cyan in the sun
const T = z.tile, B = (m, x1, y1, z1, x2, y2, z2) => box(m, X0 + x1, y1, Z0 + z1, X0 + x2, y2, Z0 + z2);
const Ls = M(z, 'limestone', { color: 0xffffff, wear: 0, floor: 0 }); Ls.color.setRGB(1.42, 1.32, 1.16); // paving, coping and steps: warm pale stone, pale in shade too
const Pl = M(z, 'stucco', { color: 0xfff8ee }); // the loggia's outside
const Cc = M(z, 'plaster', { color: 0xfff6ea, floor: WY, dirt: .8, wear: 0 }), Cw = M(z, 'plaster', { color: 0xb3a998, floor: WY, wear: 0 }); // the pillars: rendered and painted warm white, dirt gathered above the waterline; the tide band a stained, wet buff
const Li = M(z, 'stucco', { color: 0xfff1e0 }); // the loggia's inside: its ends, back, piers and ceiling (its floor is the deck's stone, pale in shade)
z.nook.mats.push(Li);

// ---------- the water: four pools, two sheets (west + mid-west, mid-east + east) ----------
// The outer pools step down toward the court's edge: by distance d to it, .55 m deep shallows, then .95, 1.4, 1.9 at the weir.
const LV = [[11, -.55], [8, -.95], [4, -1.4], [0, -1.9]], lv = d => LV.find(([t]) => d >= t)[1];
const outer = (x0, x1, dist) => { // a stepped outer pool x[x0,x1] z[0,D]; each level a block run under the ones above it (their bottoms a cm apart)
  LV.slice().reverse().forEach(([t, y], i) => { const a = x0 < 1 ? x0 + t : x0, b = x0 < 1 ? x1 : x1 - t; B(T, a, YB - .01 * i, t, b, y, D - t); });
  flats.push([X0 + x0, Z0, X0 + x1, Z0 + D, (x, zz) => lv(dist(x - X0, zz - Z0))]);
  pools.push([X0 + x0, Z0, X0 + x1, Z0 + D, -1.9, 'sL', ['sL'], [.06, .17, .17]]);
  // the weir: a tiled wall along the outer edges, its top 5 cm under the surface, then the far water; unseen panes above it
  const wx = x0 < 1 ? [.003, .3] : [x1 - .3, x1 - .003], zx = x0 < 1 ? [.3, x1 - .003] : [x0 + .003, x1 - .3];
  B(T, wx[0], YB - .05, .003, wx[1], WY - .05, D - .003); B(T, zx[0], YB - .05, .003, zx[1], WY - .05, .3); B(T, zx[0], YB - .05, D - .3, zx[1], WY - .05, D - .003);
};
outer(0, 16, (x, zz) => Math.min(x, zz, D - zz));
outer(32, W, (x, zz) => Math.min(W - x, zz, D - zz));
for (const [x0, x1] of [[16, 22.8], [25.2, 32]]) { // the wading pools either side of the causeway: two steps down from each deck into .43 m of water
  B(T, x0, YB, 10, x1, -.55, 28); B(T, x0, YB - .01, 10, x1, -.38, 11); B(T, x0, YB - .02, 10, x1, -.2, 10.5); B(T, x0, YB - .01, 27, x1, -.38, 28); B(T, x0, YB - .02, 27.5, x1, -.2, 28);
  flats.push([X0 + x0, Z0 + 10, X0 + x1, Z0 + 28, (x, zz) => { const e = Math.min(zz - Z0 - 10, Z0 + 28 - zz); return e < .5 ? -.2 : e < 1 ? -.38 : -.55; }]);
  pools.push([X0 + x0, Z0 + 10, X0 + x1, Z0 + 28, -.55, 'sL', ['sL'], [.06, .17, .17]]);
  railing(z, [[X0 + x0 + 1.2, 0, Z0 + 9.55], [X0 + x0 + 1.2, -.55, Z0 + 11.3]], { h: .9, mid: false }); // a grab rail down the steps from the pavilion
}
poolLadder(z, X0 + 16, 0, Z0 + 5, -PI / 2); poolLadder(z, X0 + 32, 0, Z0 + 31, PI / 2); // out of the outer pools' deeper water onto the decks
// the far water: the sky mirrored out to the horizon round the court, 2 mm under the pools' plane (below the mirror's clip, and under the weir's top)
for (const [x1, z1, x2, z2] of [[-3000, -3000, 0, 3000], [W, -3000, 3000, 3000], [0, -3000, W, 0], [0, D, W, 3000]]) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(x2 - x1, z2 - z1).rotateX(-PI / 2).translate(X0 + (x1 + x2) / 2, WY - .002, Z0 + (z1 + z2) / 2), new THREE.MeshBasicMaterial());
  m.userData.mirror = [.4, .72, .85]; scene.add(m); skyOnly.lido.push(m);
}

// ---------- decks: the pavilion, the causeway, the sunning platform; tiled, standing in the water ----------
for (const [x1, z1, x2, z2] of [[16, 0, 32, 10], [22.8, 10, 25.2, 28], [16, 28, 32, 36]]) { B(T, x1, YB, z1, x2, -.03, z2); B(Ls, x1, -.03, z1, x2, 0, z2); } // tiled below, pale stone paving on top
const cope = (x1, z1, x2, z2) => add(Ls, new RoundedBoxGeometry(x2 - x1, .08, z2 - z1, 2, .018).translate(X0 + (x1 + x2) / 2, -.01, Z0 + (z1 + z2) / 2)); // bullnosed coping, 3 cm proud, 3 cm over the water
for (const [a, b] of [[15.97, 22.8], [25.2, 32.03]]) { cope(a, 9.67, b, 10.03); cope(a, 27.97, b, 28.33); }
cope(15.97, 0, 16.33, 9.67); cope(31.67, 0, 32.03, 9.67); cope(15.97, 28.33, 16.33, 36); cope(31.67, 28.33, 32.03, 36);
cope(22.77, 10.03, 23.13, 27.97); cope(24.87, 10.03, 25.23, 27.97);
for (const [x, zc] of [[19.4, 9.25], [28.6, 9.25], [19.4, 28.75], [28.6, 28.75]]) drain(z, X0 + x, 0, Z0 + zc, PI / 2, { l: 5.6, w: .2 }); // overflow gutters along the deck edges

// ---------- the loggia on the pavilion: a raised floor, three steps, a roof on two piers between closed ends; dark inside ----------
flats.push([X0 + 17, Z0, X0 + 31, Z0 + 8, (x, zz) => zz - Z0 < 7 ? .9 : zz - Z0 < 7.5 ? .6 : .3]); B(Ls, 17, -.05, 0, 31, .9, 7); B(Ls, 17, -.05, 7, 31, .6, 7.5); B(Ls, 17, -.05, 7.5, 31, .3, 8);
B(Li, 17, .9, 0, 23.5, 5.4, .36); B(Li, 24.5, .9, 0, 31, 5.4, .36); B(Li, 23.5, 3.14, 0, 24.5, 5.4, .36); // back wall, the doorway cut in it
B(Li, 17, .9, .36, 17.7, 5.4, 6.3); B(Li, 30.3, .9, .36, 31, 5.4, 6.3); // closed ends
for (const x of [21.433, 25.867]) B(Li, x, .9, 5.6, x + .7, 5.4, 6.3);
B(Pl, 16.8, 5.4, -.002, 31.2, 6, 6.5); B(Li, 17.7, 5.3, .36, 30.3, 5.4, 5.6); // the roof slab and the ceiling under it
// the place's doorway, facing south into the loggia, is the hotel hallway's east room door 34.8 (zones/hotel.js, found in build.js's doors): a portal from that
// frame's middle (x 5.05) to the back wall's back face; the door's copy stands in the reveal (one leaf in both spaces), open into the loggia; a plain frame cased round this face
door(z, X0 + 24, .9, Z0 + .295, 0, { leaf: false, pivot: true, frame: 0xe4dccb, nook: true }); // nook: the loggia's reflections, not the open deck's sky (its steel floor plate showed a flat blue patch at the doorway)
{ const d = doors.find(d => d.zone === zones.hT && d.at[0] > 4 && d.at[1] === 34.8), [h] = portal([5.05, 0, 34.8, -PI / 2], [X0 + 24, .9, Z0, 0], 1, 2.24, d);
  h.to.door = door(z, ...via(h, 5.05, 0, 34.8, PI / 2), { openable: true, leafMat: M(z, 'veneer', { swap: 1, nook: 1 }), frame: 0xd8ccb4, copy: d, nook: true }); d.u = d.to = 1; d.set(1, -1); }
for (const x of [22.3, 25.7]) sconce(z, X0 + x, 2.75, Z0 + .36, 0, { power: 14 }); // warm lamps either side of it
mallBench(z, X0 + 20, .9, Z0 + 3.2, 0); mallBench(z, X0 + 28, .9, Z0 + 3.2, 0); // benches in the shade, facing the water

// ---------- pillars standing in the water, carrying nothing: [x, z, width, height] ----------
for (const [x, zc, w, h] of [[4, 6, 1.2, 13], [9, 18, 1, 7.5], [5, 25.5, 1.4, 16], [12.5, 31, .9, 5], [2.5, 13.5, 1, 10], [12.8, 4, .8, 4.2],
  [44, 8, 1.2, 11], [38.5, 16, 1, 6], [43, 22.5, 1.4, 18], [36, 32.5, .9, 8.5], [45.5, 30.5, 1, 12], [39.5, 3.5, .8, 5], [19.6, 19, .8, 9], [28.4, 15, .8, 4.6]]) {
  const f = YB + .05; // the foot runs down into the pool floor's block, whatever level it stands on
  B(Cc, x - w / 2, f, zc - w / 2, x + w / 2, h, zc + w / 2); B(Cw, x - w / 2 - .003, -.6, zc - w / 2 - .003, x + w / 2 + .003, WY + .07, zc + w / 2 + .003); // the shaft; its tide band, 3 mm proud
}

// ---------- the sunning platform, loose things ----------
lounger(z, X0 + 19.5, 0, Z0 + 32.5, PI); lounger(z, X0 + 21.5, 0, Z0 + 32.5, PI); lounger(z, X0 + 28.5, 0, Z0 + 32.5, PI);
rings.push(...[[0xff7fa8, 10, 14], [0xffc93a, 20, 24], [0x4fbfa5, 37, 27]].map(([c, x, zc]) => { const m = swimRing(z, { color: c }); m.position.set(X0 + x, WY + .05, Z0 + zc); return m; }));
loose.push({ mesh: beachBall(z), r: .25, pos: [X0 + 29, WY + .21, Z0 + 21], region: [X0 + 25.2, Z0, X0 + W, Z0 + D], float: .08, bounce: .6, grip: .6, spin: 1, solid: 1 });

// ---------- keeping you in: unseen panes round the court's edge, over the weir and off the decks' ends ----------
solid(X0 - .05, -3, Z0 - .05, X0 + .003, 9, Z0 + D + .05); solid(X0 + W - .003, -3, Z0 - .05, X0 + W + .05, 9, Z0 + D + .05);
solid(X0, -3, Z0 - .05, X0 + W, 9, Z0); // the north one ends at the doorway portal's plane (any further in front, it stood in a body crossing it)
 solid(X0, -3, Z0 + D - .003, X0 + W, 9, Z0 + D + .05);
