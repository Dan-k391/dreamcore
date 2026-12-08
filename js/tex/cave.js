// Cave limestone: the cenote's own rock (js/zones/cave.js), drawn triplanar over its dual-contoured shell. A pale warm limestone,
// cream to warm grey, worn by water: shallow solution scallops (dished hollows 6-20 cm across with soft ridges between), a fine
// sandy grain, pores and a few vugs, iron and manganese staining in blotches and specks, faint calcite crust paler and smoother on the
// highs. Bedding, damp and streaks are the shell's own vertex colours (they run with the world, which a tiled set cannot), so the set
// itself is directionless: no band across a ceiling. 3 m a repeat at 2048 px (1.5 mm a texel); the shell's macro field and the turned
// second copy (vary) keep a 30 m wall from showing the repeat.
import { set, mat } from './registry.js';

set('caveRock', 3, 2048, 1024, .82, .35, `
  vec2 w = uv + .02 * vec2(fbm(uv * 6., vec2(6), 3, 41) - .5, fbm(uv * 6. + 9., vec2(6), 3, 42) - .5); // a soft warp: nothing grid-straight
  vec4 sc = vor(w * 22., vec2(22), 43, .9), sc2 = vor(w * 45., vec2(45), 47, .9); // solution scallops, two sizes: F1 grows from each hollow's middle, F2 - F1 is the ridge
  float dish = 1. - ss(0., .75, sc.y - sc.x), dish2 = 1. - ss(0., .7, sc2.y - sc2.x); // 1 on a ridge, falling into each hollow
  float scal = 2.4 * dish * (.6 + .4 * sc.z) + 1.1 * dish2 * ss(.35, .65, fbm(uv * 4., vec2(4), 3, 49)); // scalloped in patches, broad dishes everywhere
  float big = fbm(uv * 3., vec2(3), 4, 51), mid = fbm(uv * 12., vec2(12), 4, 53);
  float grain = .35 * (vn(uv * 900., vec2(900), 55) - .5) + .5 * (fbm(uv * 160., vec2(160), 3, 57) - .5); // sandy grain, a few tenths of a mm
  float pr = pits(w, 75., 3.2, .3, 59) * ss(.45, .6, fbm(uv * 8., vec2(8), 3, 61)); // pores, clustered in the porous patches
  float vug = pits(w, 9., 16., .22, 63); // a few vugs up to 16 mm
  h = 3. * (big - .5) + 1.6 * (mid - .5) + scal + grain - 1.4 * pr - 5. * vug;
  vec3 cream = vec3(.66, .58, .46), grey = vec3(.5, .47, .42), buff = vec3(.7, .6, .44);
  vec3 col = mix(cream, grey, ss(.4, .7, big)); col = mix(col, buff, .5 * ss(.5, .72, fbm(uv * 5. + 3., vec2(5), 4, 65)));
  col *= .9 + .2 * st(mid, 1.8) + .06 * multi(uv, 67);
  vec2 fe = stain(uv * 1. + .3, 4., .35, 69); col = mix(col, col * vec3(.9, .74, .55), .55 * fe.x); col *= 1. - .12 * fe.y; // iron: soaked ochre blotches, their tide marks
  float mn = pits(uv, 30., 2.4, .18, 71) * ss(.55, .7, fbm(uv * 6. + 5., vec2(6), 3, 73)); col = mix(col, vec3(.16, .14, .13), .7 * mn); // manganese specks in a few patches
  float crust = ss(.5, .9, dish) * ss(.4, .6, fbm(uv * 10. + 7., vec2(10), 3, 75)); col = mix(col, vec3(.76, .72, .64), .35 * crust); // calcite on the ridges: paler
  col *= 1. - .35 * pr - .55 * vug; // pores and vugs hold shade
  c = col * (.94 + .12 * (vn(uv * 500., vec2(500), 77) - .5) * 2.);
  r = .86 - .1 * crust + .06 * (mid - .5) + .06 * pr; t = 1. - .5 * mn;`);
mat('caveRock', 'caveRock', { detail: .3, macro: .22, grime: .12, dirt: 0, vary: 1, fine: .003 });
