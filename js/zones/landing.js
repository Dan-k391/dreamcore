// The lift's second stop: a small plain landing in the lift lobby's manner, sealed, the lift's doorway in its east wall (js/zones/lift.js).
// A stand-in for the room the lift will really open on: replace this file and keep its stop() call.
import * as THREE from 'three';
import { dry, zones, defZone } from '../core.js';
import { M } from '../mat.js';
import { add, box, flats, lit, stop } from '../build.js';
import { liftDoor } from '../props/metalwork.js';
import { skirting } from '../props/structure.js';

const Y = -200, X1 = 478.5, X2 = 481.5, Z1 = 299.5, Z2 = 302.5, H = 3, DZ = 301; // the room inside; the lift's doorway in the east wall (x 481.5 to 481.8) at z 301; 60 m from the cabin: portal rooms within 30 m of each other carry each other's lamps (portals.js carryAt)
defZone('l2', { music: 'hotel', ...dry, step: 'tile', grp: 'm', k: .9, exp: .34, fog: [.3, .2, .12, .004], bloom: .32, wet: .4, hum: .12, box: [X1 - .3, Z1 - .3, X2 + .3, Z2 + .3], probe: [480, Y + 1.5, DZ], env: [[X1, Y, Z1], [X2, Y + H, Z2]] });
{
  const z = zones.l2, Mb = M(z, 'lacquer', { color: 0x2a5e46, uv: [1, 1] }), Fl = M(z, 'terrazzo', { color: 0xd8c4a0 }), Mk = M(z, 'terrazzo', { color: 0x2e4a3c });
  const Pl = M(z, 'plaster', { color: 0xe8dcc2 }), Br = M(z, 'brass', { roughness: .28, dirt: .5 });
  box(Fl, X1 - .3, Y - .2, Z1 - .3, X2 + .3, Y, Z2 + .3); flats.push([X1 - .3, Z1 - .3, X2 + .3, Z2 + .3, () => Y]);
  box(Pl, X1 - .3, Y + H, Z1 - .3, X2 + .3, Y + H + .2, Z2 + .3);
  box(Mb, X1 - .3, Y, Z1 - .3, X1, Y + H, Z2 + .3); box(Mb, X1, Y, Z1 - .3, X2, Y + H, Z1); box(Mb, X1, Y, Z2, X2, Y + H, Z2 + .3); // west, south, north walls
  box(Mb, X2, Y, Z1 - .3, X2 + .3, Y + H, DZ - .55); box(Mb, X2, Y, DZ + .55, X2 + .3, Y + H, Z2 + .3); box(Mb, X2, Y + 2.25, DZ - .55, X2 + .3, Y + H, DZ + .55); // east wall round the doorway
  stop('2', 'l2', liftDoor(z, X2 + .3, Y, DZ, -Math.PI / 2));
  // a dark border round a pale floor, a brass dado line and a brass bead under the cornice on every wall, a walnut skirting
  add(Mk, new THREE.PlaneGeometry(X2 - X1, Z2 - Z1).rotateX(-Math.PI / 2).translate((X1 + X2) / 2, Y + .0015, (Z1 + Z2) / 2));
  add(Fl, new THREE.PlaneGeometry(X2 - X1 - .5, Z2 - Z1 - .5).rotateX(-Math.PI / 2).translate((X1 + X2) / 2, Y + .003, (Z1 + Z2) / 2));
  for (const y of [.944, 2.85]) { add(Br, new THREE.BoxGeometry(.003, .012, Z2 - Z1).translate(X1 + .0015, Y + y, (Z1 + Z2) / 2)); for (const zz of [Z1, Z2]) add(Br, new THREE.BoxGeometry(X2 - X1, .012, .003).translate((X1 + X2) / 2, Y + y, zz + (zz === Z1 ? .0015 : -.0015)));
    for (const [a, b] of [[Z1, DZ - .62], [DZ + .62, Z2]]) add(Br, new THREE.BoxGeometry(.003, .012, b - a).translate(X2 - .0015, Y + y, (a + b) / 2)); }
  skirting(z, [[X2, Y, DZ - .61], [X2, Y, Z1], [X1, Y, Z1], [X1, Y, Z2], [X2, Y, Z2], [X2, Y, DZ + .61]], { color: 0x4a3426 });
  // the light: a round opal laylight in a brass bezel
  add(Br, new THREE.TorusGeometry(.36, .012, 10, 96).rotateX(Math.PI / 2).translate(480, Y + H - .012, DZ));
  add(M(null, 'opalPanel'), new THREE.CircleGeometry(.355, 96).rotateX(Math.PI / 2).translate(480, Y + H - .004, DZ), true);
  lit(z, 480, Y + H - .1, DZ, 40, [480, Y, DZ], 1.5, 7, 0xffcf98);
}
