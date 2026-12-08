// The oasis's own sets (js/zones/desert.js): the date palm's trunk, rammed earth, a reed mat. Imported last so no showroom station moves.
import { set, mat } from './registry.js';

set('dateTrunk', 3, 1024, 2048, .9, .4, `
  // a date palm's stem, 3 m of it (u: once round): the lattice of old frond bases, 9 round and six a metre up, warped and each stub its own
  // size, as datePalms() in js/props/garden.js carves it into the silhouette (bootH). Each stub's sawn top a paler grey fibrous face, ragged,
  // its lower part the grey-brown sheath with fibres running up it, the crevices between deep, filled with the dark woven fibre
  const float P = 6.2832;
  float s1 = uv.x * 9. + uv.y * 18. + .34 * sin(P * (2. * uv.y + uv.x)) + .12 * sin(P * (5. * uv.y - 2. * uv.x) + 1.3);
  float s2 = uv.x * 9. - uv.y * 18. + .34 * sin(P * (3. * uv.y - uv.x) + 2.) + .12 * sin(P * (7. * uv.y + 2. * uv.x) + .4);
  vec2 ci = floor(vec2(s1, s2)), f = vec2(s1, s2) - ci - .5;
  float d = 1. - 2. * max(abs(f.x), abs(f.y)), yv = f.x - f.y; // 0 at the crevice, 1 in the middle; -1 at the stub's foot, 1 at its top
  float ca = mod(ci.x + ci.y, 18.), cb = mod(ci.x - ci.y, 36.), q = fract(ca * .61803 + cb * .41421 + ca * cb * .13), k = .6 + .8 * q;
  vec4 hh = hr(vec2(ca, cb), 5); float bv = hh.x, bw = hh.y;
  float rag = vn(uv * vec2(90., 270.), vec2(90., 270.), 13), fib = ridged(vec2(uv.x * 540., uv.y * 90.), vec2(540., 90.), 3, 7), mesh = vn(uv * vec2(900., 270.), vec2(900., 270.), 11);
  float cut = ss(.15 + .3 * bv + .25 * (rag - .5), .35 + .3 * bv, yv) * ss(.04, .18, d), crev = 1. - ss(0., .05 + .1 * bw * rag, d);
  h = k * 11. * sqrt(max(d, 0.)) * (.6 + .4 * yv) - 8. * crev + 1.6 * fib * (1. - cut) + 1.5 * (mesh - .5) * crev + 2.5 * cut * (rag - .5);
  vec3 sheath = vec3(.22, .18, .14) * (.72 + .5 * bv) * (.8 + .35 * fib), cutc = vec3(.36, .33, .28) * (.8 + .3 * bw) * (.82 + .35 * rag), dark = vec3(.1, .08, .06) * (.7 + .6 * mesh);
  c = mix(mix(sheath, cutc, cut), dark, crev); r = .9 - .06 * cut + .04 * crev; t = 1.;`);

set('rammedEarth', 2.4, 1024, 2048, .93, .3, `
  // rammed earth: lifts 60 cm high (the formwork's height), each rammed in six nearly level layers of 8-15 cm that differ only a little in
  // tone (sand, ochre, a little grey), a fine lift line where the next was rammed on (a slight lip), a row of small tie holes over each
  // line, fine gravel bedded all through and the odd pebble, the softer layers a few mm washed back. Matte.
  const float P = 6.2832; float y = uv.y * 4., lift = floor(y), fy = fract(y); // four lifts in the set's 2.4 m
  float lay = fy * 6. + .06 * sin(uv.x * P * 3. + lift * 1.7) + .08 * (fbm(vec2(uv.x * 8., lift * 3.), vec2(8., 4096.), 3, 2) - .5);
  float li = floor(lay) + lift * 6., lf = fract(lay); vec4 lr = hr(vec2(mod(li, 24.), 0.), 3);
  float soft = step(.65, lr.x), mott = fbm(uv * vec2(8., 16.), vec2(8., 16.), 4, 7), grain = vn(uv * 900., vec2(900.), 5);
  vec3 col = mix(vec3(.42, .32, .22), vec3(.46, .31, .18), lr.y); col = mix(col, vec3(.38, .34, .3), .4 * step(.75, lr.z)); // sand to ochre, a grey layer now and then
  col *= (.88 + .2 * lr.w) * (.9 + .2 * mott) * (.92 + .14 * grain);
  vec4 g = vor(uv * 380., vec2(380.), 17, 1.); float gs = step(.55, g.z) * aa(g.x * 6.3 - (1. + 1.5 * g.w), .5); // fine gravel, 2-5 mm
  vec4 v = vor(uv * 60., vec2(60.), 21, 1.); float st = step(.88, v.z) * aa(v.x * 40. - (3. + 6. * v.w), .6); // the odd pebble to 2 cm
  float ln = 1. - ss(.0, .012, min(fy, 1. - fy)), lip = ss(.0, .02, fy) * (1. - ss(.02, .06, fy));
  vec2 tp = vec2(fract(uv.x * 3.) - .5, (fy - .12) * .6 / .8) * vec2(.8, .8); float tie = 1. - ss(.011, .016, length(tp)); // a tie hole every 80 cm, 12% up each lift
  h = -1.2 * soft * (.5 + .5 * sin(lf * 3.1416)) + .8 * (mott - .5) + .4 * grain + gs * 1.2 + st * 2. * (1. - v.x * 40. / (3. + 6. * v.w)) - 2. * ln + .8 * lip - 6. * tie;
  col = mix(col, vec3(.42, .38, .33) * (.7 + .6 * g.w), gs * .6); col = mix(col, vec3(.4, .36, .31) * (.7 + .6 * v.w), st * .85);
  col *= (1. - .12 * ln) * (1. - .06 * soft); col = mix(col, vec3(.08, .06, .05), tie);
  c = col; r = .95 - .04 * st; t = 1.;`);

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

set('flagstone', 1.2, 1024, 1024, .7, .3, `
  // a jointless face of pale limestone, honed once and worn soft since: a broad cloudy mottle, faint bedding, fine grain, small pits and
  // the odd hairline crack. One stone, no joints: each flag, block or coping is its own piece of geometry and takes its own tone from it
  float m1 = fbm(uv * 3., vec2(3.), 4, 61), m2 = fbm(uv * 11., vec2(11.), 3, 62), gr = vn(uv * 700., vec2(700.), 63);
  float bed = .5 + .5 * sin((uv.y + .06 * m1) * 6.2832 * 7. + 4. * m2), sp = vn(uv * 160., vec2(160.), 67);
  vec4 v = vor(uv * 40., vec2(40.), 64, 1.); float pit = step(.82, v.z) * aa(v.x * 30. - (.8 + 2.2 * v.w), .5); // pits 1-3 mm
  float cl = fbm(uv * 4., vec2(4.), 4, 66), crk = step(.62, m2) * (1. - ss(.0, .006, abs(cl - .5))); // hairline cracks where the stone is softer
  vec3 col = vec3(.55, .5, .42) * (.88 + .2 * m1) * (.95 + .08 * gr) * (.97 + .05 * bed) * (.96 + .06 * sp);
  col = mix(col, vec3(.44, .39, .32), .35 * ss(.55, .8, m2)); // softer patches a little darker, browner
  col *= 1. - .45 * pit - .35 * crk;
  h = .7 * (m1 - .5) + .25 * gr + .3 * (sp - .5) - 2.5 * pit - 1.2 * crk; c = col; r = .74 + .12 * m2 - .1 * pit; t = 1.;`);

mat('dateTrunk', 'dateTrunk', { detail: .2, macro: .1, fine: .003 });
mat('rammedEarth', 'rammedEarth', { detail: .3, macro: .12, dirt: .5, dirtCol: [.5, .4, .3], fine: .002 });
mat('reedMat', 'reedMat', { detail: .1, macro: .05, fine: .002 });
mat('flagstone', 'flagstone', { detail: .3, macro: .08, dirt: .4, dirtCol: [.6, .54, .44], wear: .5, edgeCol: [.86, .8, .7], fine: .002 });
