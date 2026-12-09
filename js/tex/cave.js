// Cave limestone: the cenote's own rock (js/zones/cave.js), drawn triplanar over its dual-contoured shell. A pale bedded limestone, cream
// to warm grey, as it is at arm's length: a rough granular surface that catches raking light, dissolution cups and pits of many sizes with
// shadowed insides, hairline fractures along the bed partings and down short straight joints (never wandering veins), harder beds standing
// proud with sharp broken lips over softer crumbly ones, shell fragments and nodules weathering out, crusts of calcite in patches. Damp,
// streaks and the bedding's large rhythm are the shell's own vertex colours (they run with the world, which a tiled set cannot), so the
// set's only direction is its bedding, along v (world up on the walls). 2 m a repeat (1 mm a texel of colour, 2 mm of relief); the shell's
// colour and its displaced relief keep a 30 m wall from showing the repeat.
import { set, mat } from './registry.js';

set('caveRock', 2, 2048, 1024, .85, .8, `
  vec2 w = uv + .012 * vec2(fbm(uv * 5., vec2(5), 3, 41) - .5, fbm(uv * 5. + 9., vec2(5), 3, 42) - .5); // a soft warp: nothing ruler-straight
  // the beds, along v: 5 a repeat (25-60 cm), their partings wandering a little; which are hard changes from bed to bed (hashed mod 5: no seam)
  float bv = w.y * 5. + 1.1 * (fbm(vec2(uv.x * 2., uv.y * 2.), vec2(2), 3, 81) - .5), bi = floor(bv), bf = bv - bi, bm = mod(bi, 5.);
  float hard = step(.1, vn(vec2(bm * 7.31, 3.), vec2(1e4), 83) * 2. - 1. + .5 * (fbm(vec2(uv.x * 3., bm * .37), vec2(3, 1e4), 2, 84) - .5));
  float lip = ss(0., .035, bf) * (1. - ss(.9, .985, bf)); // a hard bed's face between its broken edges (sharp: a few mm of rounding)
  float bed = hard * (lip + .35 * ss(.9, .985, bf) * (1. - ss(.985, 1., bf))) - (1. - hard) * ss(0., .25, bf) * (1. - ss(.7, 1., bf)); // proud and square / recessed and soft
  float knob = 16. * (fbm(w * 4., vec2(4), 4, 50) - .5) + 8. * (fbm(w * 11., vec2(11), 4, 51) - .5) + 6. * (fbm(w * 32., vec2(32), 3, 53) - .5) + 3.5 * (fbm(w * 90., vec2(90), 3, 54) - .5); // lumps a hand to an arm across
  float rid = 1. - abs(fbm(w * 7. + 3., vec2(7), 4, 52) - .5) * 2.; // dissolution runnels and ribs
  // cups and pits: three families of size, each round hole with a shadowed inside (the bake's crevice darkening takes it), clustered in porous patches
  float porous = ss(.4, .62, fbm(w * 6., vec2(6), 3, 61));
  vec2 wc = w + .02 * vec2(fbm(w * 40., vec2(40), 3, 65) - .5, fbm(w * 40. + 5., vec2(40), 3, 66) - .5); // their rims ragged, never compass circles
  vec4 c1 = vor(wc * 9., vec2(9.), 63, 1.), c2 = vor(wc * 26., vec2(26.), 64, 1.);
  float cup = step(.55, c1.z) * pow(1. - ss(.08, .22 + .2 * c1.w, c1.x), 1.6), cup2 = step(.7 - .35 * porous, c2.z) * pow(1. - ss(.06, .2 + .25 * c2.w, c2.x), 1.6);
  float pore = pits(wc + .57, 70., 4., .05 + .45 * porous, 59);
  // hairline fractures: along the partings (where a hard bed meets the next) and down short straight joints through a hard bed
  float part = (1. - ss(.0, .004, bf)) * ss(.5, .54, fbm(vec2(uv.x * 10., bm), vec2(10, 1e4), 4, 87)); // in runs with gaps
  float ju = w.x * 4. + .6 * hf(vec2(bm, 4.), 89) + .03 * (fbm(w * 30., vec2(30), 2, 88) - .5), jf = abs(fract(ju) - .5) * 2.;
  float joint = hard * (1. - ss(.0, .005, 1. - jf)) * step(.35, hf(vec2(mod(floor(ju + .5), 4.), bm), 90)) * ss(.06, .12, bf) * (1. - ss(.88, .94, bf));
  float frac = max(part, joint);
  // shell fragments and nodules weathering out: small pale lenses, sparse
  vec4 sv = vor(w * vec2(55., 55.), vec2(55.), 71, .9); float shell = step(.82, sv.z) * (1. - ss(.08, .16, sv.x * (1.4 + .8 * sv.w)));
  float crust = ss(.6, .72, fbm(w * 5. + 7., vec2(5), 4, 72)) * (1. - .7 * hard); // calcite crust in patches, mostly on the soft beds
  float pop = 1. - ss(0., .45, vor(w * 140., vec2(140.), 73, 1.).x);
  float crumb = (1. - hard) * (fbm(w * 70., vec2(70), 3, 74) - .5); // the soft beds crumbly
  float grain = 1.1 * (vn(w * 900., vec2(900), 55) - .5) + 1.4 * (fbm(w * 260., vec2(260), 3, 57) - .5) + .8 * (vn(w * 2000., vec2(2000), 56) - .5);
  h = knob + 5. * rid + 6. * bed - 16. * cup - 8. * cup2 - 2. * pore - 2. * frac + 1.6 * shell + crust * (2. + 2.5 * pop) + 9. * crumb + grain;
  float m1 = fbm(w * 3., vec2(3), 4, 67), m2 = fbm(w * 40., vec2(40), 3, 69);
  vec3 col = mix(vec3(.64, .61, .55), vec3(.56, .55, .52), ss(.4, .66, m1)); // cream to warm grey, gently
  col *= .9 + .2 * st(m2, 1.6) + .1 * (vn(w * 700., vec2(700), 77) - .5) + .03 * (vn(w * 1800., vec2(1800), 78) - .5); // the grain's speckle
  col = mix(col, col * vec3(1.04, 1.02, .97), hard); col *= mix(1., .93, (1. - hard) * ss(.1, .5, bf)); // hard beds cream, soft ones darker and grimier
  col = mix(col, vec3(.8, .77, .7), .55 * shell + .35 * crust * (.6 + .4 * pop)); // shell and crust pale
  vec2 fe = stain(w + .3, 5., .25, 75); col = mix(col, col * vec3(.94, .82, .66), .35 * fe.x); // iron soaked in, here and there
  col *= 1. - .22 * frac - .12 * cup - .1 * cup2 - .2 * pore;
  c = col; r = .9 - .1 * crust - .08 * hard * lip + .05 * crumb; t = 1. - .55 * cup - .45 * cup2 - .4 * pore;`); // t: the pits and cups alone (the cenote's rock gathers them in clusters by it, js/zones/cave.js)
mat('caveRock', 'caveRock', { detail: .55, macro: .05, grime: .04, dirt: 0, vary: 0, fine: .003 });

