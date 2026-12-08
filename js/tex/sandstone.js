// Sandstone (the sunset arcade's own stone): the texture set and its material. Imported last so no showroom station moves.
import { set, mat } from './registry.js';

// Dressed honey sandstone ashlar in courses of 600 mm, blocks 1200 mm long, each course's joints shifted by its own fraction (no joint
// straight up the wall). A warm porous stone: soft wavy bedding in each block, a darker iron seam here and there, open pits and small
// vugs gathered in the porous beds, a faint drag-comb dressing on some blocks, gentle pillowing, each block its own tone (honey, paler
// cream, a pinker or deeper ochre). The arrises worn round over 1-3 cm and now and then chipped; the joints 9 mm, raked back 6 mm, a
// sandy lime mortar a little darker than the stone, never a black line. The set's blocks are also cut as voussoirs (js/zones/desert.js
// maps one block to each wedge stone of an arch).
set('sandstone', 2.4, 2048, 2048, .82, .3, `
  vec2 g = uv * vec2(2., 4.); float row = floor(g.y);
  g.x += row < .5 ? 0. : row < 1.5 ? .5 : row < 2.5 ? .18 : .68;
  Cell C; C.id = vec2(mod(floor(g.x), 2.), mod(row, 4.)); C.f = fract(g); C.mm = vec2(1200., 600.); C.r = hr(C.id, 5);
  vec2 q = C.f * C.mm / 1000. + C.r.xy * 9.; // metres in the block, from its own origin: every block a different piece of the bed
  float e = min(min(C.f.x, 1. - C.f.x) * 1200., min(C.f.y, 1. - C.f.y) * 600.) + 3. * (gn(uv * 30., vec2(30), 3) - .5); // hand-dressed: the arris wanders a few mm
  float sh = jointH(e, 9., 12. + 14. * C.r.z), face = jointMask(e, 9.); // the arris worn round over 1-3 cm
  float bed = q.y * 22. + 1.6 * (fbm(vec2(q.x * .9, q.y * 2.), vec2(4096), 3, 7) - .5); // bedding, about 45 mm a band, gently wavy
  float band = fbm(vec2(bed, q.x * .4), vec2(4096), 4, 9), fine = fbm(vec2(bed * 3., q.x * 2.), vec2(4096), 3, 11);
  vec3 tone = mix(vec3(.62, .44, .25), vec3(.68, .53, .34), C.r.y); tone = mix(tone, vec3(.6, .4, .26), ss(.7, .95, C.r.w) * .5); // honey to pale cream, a few pinker ochre blocks
  vec3 stone = cellCol(tone, C.r, .08) * (.955 + .09 * st(band, 1.6) + .05 * (fine - .5)) * (1. + .07 * multi(uv, 13)); // each block its own tone; the bedding soft: strong bands read as wood grain across a soffit
  stone *= .95 + .1 * fbm(vec2(q.y * 5. + .8 * fbm(q * vec2(.7, 1.5), vec2(4096), 2, 41), q.x * .15), vec2(4096), 3, 43); // broad soft bedding bands, 10-20 cm, a few drifting across the block
  stone = mix(stone, stone * vec3(.88, .84, .8), ss(.55, 1., C.f.y) * (.25 + .75 * fbm(vec2(q.x * 9., q.y * .8), vec2(4096), 3, 45)) * .22); // faint weathering streaks under each course's top joint, where the ledge above sheds the rain
  stone = mix(stone, stone * vec3(.86, .74, .6), ss(.68, .74, fbm(vec2(bed * 1.3, q.x * .5), vec2(4096), 3, 15)) * .35); // a thin iron seam in some beds
  float por = ss(.42, .62, fbm(vec2(bed * .7, q.x * .6), vec2(4096), 3, 17)); // the porous beds
  vec2 pu = uv + .005 * vec2(gn(uv * 60., vec2(60), 19) - .5, gn(uv * 60., vec2(60), 20) - .5) + .002 * vec2(gn(uv * 240., vec2(240), 23) - .5, gn(uv * 240., vec2(240), 24) - .5); // pits pushed off any grid, misshapen
  float pit = max(pits(pu, 70., 4.5, (.12 + .4 * por) * ss(.3, .6, gn(uv * 9., vec2(9), 26)), 21), pits(vec2(pu.x, pu.y * 3.), 16., 16., .4 * por, 22)) * (.35 + .65 * por); // open pits: sparse, gathered in the porous beds and patches, a few long vugs along the bed
  float dress = step(.55, C.r.w) * .12 * sin(dot(C.f * C.mm, vec2(.8, .6)) * .75) * (.5 + .5 * vn(C.f * 6., vec2(4096), 25)); // drag-comb dressing, 8 mm apart
  float pil = 1.2 * sqrt(sat((e - 10.) / 120.)) + 1.1 * (fbm(q * 3., vec2(4096), 4, 27) - .5) + .35 * (fbm(q * 14., vec2(4096), 3, 39) - .5); // the face pillowed a little, softer near the worn arris
  float chp = chip(C, uv, 40., .4, 29);
  float grain = .25 * (vn(uv * 1400., vec2(1400), 31) - .5);
  h = mix(-6. + .4 * fbm(uv * 90., vec2(90), 3, 33), pil + dress + grain + .3 * (fine - .5) - 2.6 * pit - 5. * chp, sh);
  stone *= (1. - .42 * pit) * (.94 + .12 * vn(uv * 900., vec2(900), 37)); // pits dark, a sandy grain of tone
  stone = mix(stone, stone * vec3(1.06, 1.03, .98), (1. - sh) * face * .8); stone = mix(stone, tone * 1.08, chp * .8); // the worn arris and fresh chips paler
  c = mix(vec3(.47, .37, .26) * (.88 + .22 * fbm(uv * 70., vec2(70), 3, 35)), stone, face);
  r = mix(.95, cellGloss(.82, C.r, .06) + .05 * (fine - .5) + .1 * pit, face); t = face;`);

mat('sandstone', 'sandstone', { detail: .35, macro: .12, dirt: .4, dirtCol: [.55, .44, .32], wear: .4, edgeCol: [.95, .85, .7], fine: .002 });
