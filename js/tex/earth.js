// The oasis's own sets (js/zones/desert.js): the date palm's trunk, rammed earth, a reed mat. Imported last so no showroom station moves.
import { set, mat } from './registry.js';

set('dateTrunk', 1, 512, 512, .9, .4, `
  // a date palm's stem: the diamond lattice of old frond bases, 9 round (u: once round the stem) and six a metre up, as datePalms() in
  // js/props/garden.js carves it into the silhouette. Each stub's sawn top a paler fibrous face, its lower part the brown sheath with fibres
  // running up it, the crevices between deep, filled with the dark woven fibre the fronds grew from.
  float s1 = uv.x * 9. + uv.y * 6., s2 = uv.x * 9. - uv.y * 6.;
  vec2 ci = floor(vec2(s1, s2)), f = vec2(s1, s2) - ci - .5;
  float d = 1. - 2. * max(abs(f.x), abs(f.y)), yv = f.x - f.y; // 0 at the crevice, 1 in the middle; -1 at the stub's foot, 1 at its top
  vec2 cen = vec2((ci.x + ci.y + 1.) / 18., (ci.x - ci.y) / 12.) * vec2(18., 12.);
  float bv = vn(cen + .37, vec2(18., 12.), 5), bw = vn(cen + 3.1, vec2(18., 12.), 9);
  float cut = ss(.2 + .25 * bv, .38 + .25 * bv, yv) * ss(.04, .18, d), crev = 1. - ss(0., .1 + .08 * bw, d);
  float fib = ridged(vec2(uv.x * 180., uv.y * 30.), vec2(180., 30.), 3, 7), mesh = vn(uv * vec2(300., 90.), vec2(300., 90.), 11), rag = vn(uv * vec2(90., 60.), vec2(90., 60.), 13);
  h = 11. * sqrt(max(d, 0.)) * (.6 + .4 * yv) - 8. * crev + 1.6 * fib * (1. - cut) + 1.5 * (mesh - .5) * crev + 2. * cut * (rag - .5);
  vec3 sheath = vec3(.21, .16, .11) * (.7 + .55 * bv) * (.78 + .4 * fib), cutc = vec3(.37, .32, .25) * (.8 + .3 * bw) * (.85 + .3 * rag), dark = vec3(.06, .045, .034) * (.7 + .6 * mesh);
  c = mix(mix(sheath, cutc, cut), dark, crev); r = .9 - .06 * cut + .04 * crev; t = 1.;`);

set('rammedEarth', 2, 1024, 1024, .92, .3, `
  // rammed earth: lifts of about 50 cm (the formwork's height), each rammed in thin layers of 4-9 cm that differ in tone and grain, ochre to
  // a paler buff, a crisp lift line between lifts where the next was rammed on (a slight lip and a darker seam), small stones and grit
  // bedded in the layers, the face eroded where the softer layers wash out: a few mm of relief that rakes in low sun.
  float y = uv.y * 2., lift = floor(y * 4.), fy = fract(y * 4.); // four lifts in the set's 2 m
  float lay = y * 4. * 7. + .45 * fbm(vec2(uv.x * 3., lift * .37), vec2(3., 4096.), 3, 2) + .12 * sin(uv.x * 6.2832 * 2. + lift);
  float li = floor(lay), lf = fract(lay); vec4 lr = hr(vec2(mod(li, 28.), 0.), 3);
  float soft = step(.6, lr.x), grain = vn(uv * vec2(600., 600.), vec2(600.), 5), mott = fbm(uv * 6., vec2(6.), 4, 7);
  vec3 col = mix(vec3(.47, .3, .17), vec3(.6, .45, .29), lr.y) * (.88 + .2 * lr.z) * (.86 + .28 * mott) * (.92 + .12 * grain);
  float seam = 1. - ss(.0, .035, min(fy, 1. - fy)), lip = ss(.0, .06, fy) * (1. - ss(.06, .14, fy));
  vec4 v = vor(uv * 40., vec2(40.), 21, 1.); float st = step(.8, v.z) * aa(v.x * 50. - (2. + 5. * v.w), .6);
  h = -1.8 * soft * (.5 + .5 * sin(lf * 3.1416)) + 1.2 * (mott - .5) + .5 * grain - 2.5 * seam + 1.2 * lip + st * 2. * (1. - v.x * 50. / (2. + 5. * v.w));
  col *= 1. - .25 * seam; col = mix(col, vec3(.38, .34, .3) * (.7 + .6 * v.w), st * .85);
  c = col; r = .93 - .04 * st; t = 1.;`);

set('reedMat', 1, 1024, 512, .8, .5, `
  // a reed mat laid over the rafters: whole reeds 9-12 mm across side by side along u, each its own straw tone, nodes every 20-30 cm, bound
  // across with twisted cord every 25 cm; between the reeds a dark gap
  float rw = 1. / 96., ri = floor(uv.y / rw), fr = fract(uv.y / rw); vec4 rr = hr(vec2(ri, 0.), 3);
  float prof = sqrt(max(1. - pow(2. * fr - 1., 2.), 0.)), gap = 1. - ss(.0, .12, min(fr, 1. - fr));
  float nd = fract(uv.x * (3.5 + rr.y) + rr.z), node = 1. - ss(.0, .02, min(nd, 1. - nd));
  float cd = fract(uv.x * 4.), cord = 1. - ss(.015, .028, abs(cd - .5)), tw = .5 + .5 * sin(uv.y * 6.2832 * 260. + cd * 40.);
  float fib = vn(vec2(uv.x * 400., uv.y * 96. * 6.), vec2(400., 576.), 7);
  vec3 col = mix(vec3(.5, .4, .24), vec3(.66, .55, .36), rr.x) * (.82 + .3 * prof) * (.9 + .2 * fib);
  col = mix(col, col * vec3(.8, .72, .6), node); col *= 1. - .7 * gap;
  col = mix(col, vec3(.34, .27, .18) * (.75 + .4 * tw), cord);
  h = 4.5 * prof - 1. * node + .3 * fib + cord * (2.5 + 1. * tw) - 2. * gap;
  c = col; r = mix(.62 - .1 * prof, .85, cord); t = 1.;`);

mat('dateTrunk', 'dateTrunk', { detail: .2, macro: .1, fine: .003 });
mat('rammedEarth', 'rammedEarth', { detail: .3, macro: .15, dirt: .4, dirtCol: [.4, .3, .2], fine: .003 });
mat('reedMat', 'reedMat', { detail: .1, macro: .05, fine: .002 });
