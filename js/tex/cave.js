// Cave limestone: the cenote's own rock (js/zones/cave.js), drawn triplanar over its dual-contoured shell. A pale limestone, cream to
// warm grey, worn by water: solution scallops (dished hollows 5-20 cm across, up to 14 mm deep, with crisp paler ridges between),
// a gritty grain, pores clustered in porous patches, vugs up to 3 cm with dark insides, a sparse network of fine dark fissures, calcite
// crust on the highs, iron and manganese specks. Bedding, damp and streaks are the shell's own vertex colours (they run with the world,
// which a tiled set cannot), so the set's only direction is its bedding, along v (world up on the walls: no turned second copy, vary 0). 3 m a repeat at 2048 px (1.5 mm a texel); vary and the shell's
// colour keep a 30 m wall from showing the repeat.
import { set, mat } from './registry.js';

set('caveRock', 3, 2048, 1024, .8, .55, `
  vec2 w = uv + .015 * vec2(fbm(uv * 6., vec2(6), 3, 41) - .5, fbm(uv * 6. + 9., vec2(6), 3, 42) - .5); // a soft warp: nothing grid-straight
  vec4 sc = vor(w * 18., vec2(18), 43, .95), sc2 = vor(w * 48., vec2(48), 47, .95);
  float rid = 1. - ss(0., .22, sc.y - sc.x), rid2 = 1. - ss(0., .2, sc2.y - sc2.x); // the ridges between scallops: narrow, crisp
  float dish = -14. * (1. - sc.x * sc.x * 1.4) * (.5 + .5 * sc.z) + 3. * rid, dish2 = -5. * (1. - sc2.x * sc2.x * 1.4) + 1.5 * rid2; // each hollow deepest at its middle
  float scp = ss(.38, .62, fbm(uv * 3., vec2(3), 3, 49)); // scalloped in broad patches, smoother rock between
  float grain = .6 * (vn(uv * 1400., vec2(1400), 55) - .5) + .9 * (fbm(uv * 220., vec2(220), 3, 57) - .5);
  float porous = ss(.42, .6, fbm(uv * 7., vec2(7), 3, 61)), pr = pits(w, 90., 3.5, .45, 59) * porous;
  float vug = pits(w, 8., 30., .3, 63), fis = max(cracks(uv, 5., 1.2, .45, 65), cracks(uv + .37, 2., 2.2, .5, 66));
  float knob = 14. * (fbm(uv * 5., vec2(5), 4, 50) - .5) + 7. * (fbm(uv * 14., vec2(14), 4, 51) - .5) + 3. * (fbm(uv * 40., vec2(40), 3, 53) - .5); // lumps a hand to a forearm across, so the face reads from 10 m
  // the bedding in the rock itself, along v (world up on every wall, the triplanar side projections): beds 30-80 cm, harder ones standing proud
  // with crisp lips and softer ones recessed and grimy, laminae a few cm thick in them; their lines wander so no wall shows a ruled line
  float bv = uv.y * 6. + 1.4 * (fbm(vec2(uv.x * 2., uv.y * 2.), vec2(2), 3, 81) - .5) + .08 * (fbm(uv * 12., vec2(12), 2, 82) - .5), bi = floor(bv), bf = bv - bi;
  float hard = step(.45, vn(vec2(bi * 7.31, 3.), vec2(1e4), 83) * .5 + .5 + .3 * (fbm(vec2(uv.x * 3., bi * .37), vec2(3, 1e4), 2, 84) - .5)); // which beds are hard, changing along the wall
  float bed = hard * ss(0., .14, bf) * (1. - ss(.75, .97, bf)) - (1. - hard) * ss(0., .3, bf) * (1. - ss(.6, 1., bf)); // proud: square lips; recessed: a soft groove
  float lam = vn(vec2(uv.x * 6., uv.y * 70. + 4. * fbm(uv * 4., vec2(4), 2, 85)), vec2(6, 70), 86), lamC = ss(.35, .75, lam);
  h = knob * .7 + mix(.3 * dish2, dish + dish2, scp) * (.6 + .4 * hard) + grain - 3. * pr - 22. * vug - 4. * fis + 18. * bed + 1.5 * lamC;
  float m1 = fbm(uv * 9., vec2(9), 4, 67), m2 = fbm(uv * 60., vec2(60), 3, 69);
  vec3 col = mix(vec3(.7, .65, .56), vec3(.52, .49, .45), ss(.42, .68, m1)); // cream to warm grey
  col = mix(col, vec3(.7, .63, .5), .35 * ss(.55, .75, fbm(uv * 4. + 3., vec2(4), 3, 71))); // a buff bed here and there
  col *= .86 + .28 * st(m2, 2.) + .12 * (vn(uv * 600., vec2(600), 77) - .5);
  col = mix(col, vec3(.8, .77, .7), .5 * scp * max(rid, .6 * rid2)); // calcite on the ridges
  vec2 fe = stain(uv + .3, 6., .25, 73); col = mix(col, col * vec3(.92, .78, .6), .45 * fe.x); // iron soaked in, here and there
  float mn = pits(uv, 40., 2., .25, 75) * ss(.5, .65, fbm(uv * 5. + 5., vec2(5), 3, 79)); col = mix(col, vec3(.12, .1, .09), .75 * mn); // manganese specks
  col *= (1. - .45 * pr - .7 * vug - .6 * fis) * (.9 + .2 * ss(-4., 5., knob)) * (.88 + .14 * bed + .02 * lamC) * mix(vec3(1.), vec3(1.05, 1.02, .96), hard); // the lumps' tops paler, their hollows grimier; the hard beds pale and creamy, the soft ones darker
  col = mix(col, vec3(.82, .78, .7), .2 * hard * (1. - ss(.06, .2, bf))); // the lip of each hard bed worn pale
  c = col; r = .88 - .12 * rid * scp + .06 * pr; t = 1. - .6 * mn - .5 * vug;`);
mat('caveRock', 'caveRock', { detail: .4, macro: .08, grime: .04, dirt: 0, vary: 0, fine: .003 });
