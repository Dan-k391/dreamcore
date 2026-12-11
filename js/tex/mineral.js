// Plaster, render, concrete and road: the texture sets (GLSL, see docs/materials.md) and the materials made from them.
import { set, mat } from './registry.js';

// Angular stones for asphalt and road paint, one per cell of p (n cells across the set) on a fraction cover of the cells,
// pr their radius in cells: x the height profile 0..1 (rounded shoulder, a flat top worn by tyres), y a hash of the stone.
const STONES = `
vec2 minStones(vec2 p, vec2 n, int s, float cover, float pr) {
  p += .7 * vec2(gn(p * .25, n * .25, s + 21), gn(p * .25, n * .25, s + 22)) - .35; // no rows: the cells wander
  vec2 i = floor(p), f = fract(p), best = vec2(0);
  for (int y = -1; y <= uOne; y++) for (int x = -1; x <= uOne; x++) { vec2 o = vec2(x, y), c = wr(i + o, n); vec4 h = hr(c, s);
    if (h.x > cover) continue;
    vec2 q = f - o - (.2 + .6 * h.yz); float a = h.w * 6.283, d = 0.; vec4 g = hr(c, s + 3);
    for (int k = 0; k < 3; k++) { float b = a + float(k) * 1.047 + .5 * (g[k] - .5); d = max(d, abs(dot(q, vec2(cos(b), sin(b)))) * (1. + .3 * (g[(k + 1) % 3] - .5))); }
    float rr = pr * (.55 + .45 * g.w), v = sat((rr - d) / rr * 3.); // crushed stone: an irregular hexagon or a wedge
    if (v > best.x) best = vec2(v, hf(c, s + 11)); }
  return best; }
vec3 minStoneCol(float k) { return k < .18 ? vec3(.30, .25, .22) : k < .32 ? vec3(.07, .07, .075) : vec3(.13, .13, .125) + .12 * (k - .32); } // granite, basalt, grey limestone`;

set('plaster', 2, 1024, 1024, .86, .4, `
  vec4 v = vor(uv * 330., vec2(330), 3, 1.);
  float stip = pow(1. - sat(v.x), 2.) * (.6 + .4 * v.z); // the paint's orange peel
  float wave = gn(uv * vec2(3., 5.) + .4 * vec2(gn(uv * 2., vec2(2), 5), 0.), vec2(3., 5.), 7);
  float trowel = multi(uv, 23); // hand-laid: uneven over a few cm to a metre, what lets a plain wall read in raking light
  float sand = fbm(uv * 200., vec2(200), 3, 29); // the float's sand grain, a centimetre and finer
  // trowel passes about 30 cm across: an arc where the blade's edge lapped the last pass, burnished a little on its inside
  vec3 tp = vorv(uv * 7., vec2(7), 31, .9); float an = tp.z * 6.283; vec2 dr = vec2(cos(an), sin(an)), q = tp.xy * (2000. / 7.);
  float acr = dot(q, vec2(-dr.y, dr.x)), lap = dot(q, dr) + acr * acr / 260. - 40. * (tp.z - .5), fade = 1. - ss(90., 150., length(q));
  float ridge = exp(-pow(lap / 3., 2.)) * (1. - ss(60., 130., abs(acr))) * fade, burn = ss(-60., 0., lap) * (1. - ss(0., 20., lap)) * fade;
  vec2 pa = stain(uv, 3., .14, 41); // repairs: a patch filled and sanded smoother, its feathered edge left a hair proud
  float ck = cracks(uv, 5., .5, .28, 47); // hairline shrinkage cracks
  float sk = ss(.6, .8, vn(uv * vec2(60., 1.), vec2(60., 1.), 51)) * ss(.5, .7, fbm(uv * vec2(3., 2.), vec2(3., 2.), 3, 52)); // faint run-down streaks
  float drift = st(fbm(uv, vec2(1), 3, 53), 3.) - .5; // tone drift a metre or two across: two coats never mixed alike
  h = .12 * stip * (1. - .6 * pa.x) + .3 * wave + .03 * fbm(uv * 900., vec2(900), 2, 9) + .8 * trowel + 1.6 * (sand - .5) * (1. - .4 * pa.x)
    + .1 * ridge + .15 * pa.y - .15 * ck;
  c = vec3(.86) * (.97 + .05 * fbm(uv * 10., vec2(10), 4, 19)) * (1. + .08 * trowel) * (1. + .12 * (st(sand, 4.) - .5)) * (1. + .1 * drift);
  c *= (1. + .035 * pa.x) * (1. - .05 * pa.y) * (1. - .22 * ck) * (1. - .04 * sk) * (1. - .015 * ridge);
  r = (.86 + .06 * (stip - .5)) * (1. - .07 * burn - .06 * pa.x); t = 1.;`);
// Float-finished render: a fine sand grain a few millimetres across, flat overall, with the soft undulation of the float's
// passes at the scale of a hand and broader, slacker waves a metre across; slopes everywhere well under what the bake holds.
set('stucco', 1.5, 512, 1024, .9, .3, `
  vec4 v = vor(uv * 260., vec2(260), 3, 1.); // coarse sand grains about 6 mm apart (finer ones the bake cannot hold: the shared micro detail gives those), proud by a fraction of a millimetre
  float grains = pow(sat(1. - v.x * 1.15), 2.) * (.4 + .6 * v.z), sand = fbm(uv * 160., vec2(160), 2, 5);
  vec2 wp = uv * 9. + .6 * vec2(gn(uv * 4., vec2(4), 7), gn(uv * 4., vec2(4), 9)); // the float's passes: arcs about 15 cm across
  float pass = gn(wp, vec2(9), 11), wave = fbm(uv * 2., vec2(2), 3, 15), dust = fbm(uv * 8., vec2(8), 3, 13);
  h = .7 * grains + .8 * (sand - .5) + 3. * pass + 3. * wave;
  c = vec3(.82, .80, .76) * (.95 + .07 * grains - .05 * (sand - .5) + .05 * fbm(uv * 5., vec2(5), 4, 13)) * (1. + .05 * (pass - .5)) * (1. - .05 * ss(.45, .65, dust));
  r = .92 - .06 * grains - .04 * pass; t = 1.;`);
set('rammedEarth', 2.4, 2048, 2048, .84, .25, ` // earthen render, hand-trowelled and washed by rain (the arcade's walls, on their own UVs: v runs up every face and round every soffit,
  // u across). Fine vertical streaks 1-6 cm wide, uneven, wavering a little and fading in and out along their length, none longer than a metre or
  // so; a faint soft day joint here and there about every 1.2 m, broken; a sandy grain with small aggregate (1-4 mm) polished flush, sparse
  // pinholes, a fine vertical drag of the trowel; burnished a little where the streaks stand proud. The broad cloudy patina comes from the
  // material's world-space macro field (no repeat); the set itself keeps only a slight drift, so its 2.4 m repeat never shows
  vec2 w = uv + vec2(.005 * (gn(uv * vec2(5., 3.), vec2(5., 3.), 431) - .5) + .0016 * (gn(uv * vec2(22., 9.), vec2(22., 9.), 432) - .5) + .0012 * (fbm(uv * 300., vec2(300), 2, 446) - .5), 0.); // the streaks waver a cm over a metre, their edges feathered by the grit
  float k1 = gn(w * vec2(44., 2.), vec2(44., 2.), 433) - .5, k2 = gn(w * vec2(90., 6.), vec2(90., 6.), 434) - .5, k3 = gn(w * vec2(170., 11.), vec2(170., 11.), 435) - .5, k4 = gn(w * vec2(260., 17.), vec2(260., 17.), 436) - .5;
  float on = ss(.25, .75, gn(uv * vec2(9., 4.), vec2(9., 4.), 437)), on2 = ss(.3, .7, gn(uv * vec2(17., 6.), vec2(17., 6.), 438)); // where the streaks show, and where the finer ones
  float k0 = gn(w * vec2(22., 2.), vec2(22., 2.), 445) - .5, brk = ss(.4, .6, gn(uv * vec2(30., 7.), vec2(30., 7.), 447)), brk2 = ss(.4, .65, gn(uv * vec2(70., 12.), vec2(70., 12.), 448)); // runs 15-60 cm, the finest shorter
  float blot = ss(.55, .8, fbm(uv * vec2(14., 9.), vec2(14., 9.), 3, 449)) - .5 * ss(.55, .8, fbm(uv * vec2(11., 8.), vec2(11., 8.), 3, 452)); // soft patches the streaks blot into
  float stk = .45 * k0 * (.4 + .6 * on2) * (.5 + .5 * brk) + (.65 * k1 + .45 * k2) * (.35 + .65 * on) * (.12 + .88 * brk) + (.3 * k3 + .06 * k4) * (.2 + .8 * on2) * brk2 + .05 * blot; // the streaking: a few per cent of tone, a fraction of a mm of relief
  float wash = gn(w * vec2(12., 3.), vec2(12., 3.), 439) - .5; // broader washes 10-20 cm across, under a metre long
  float dy = fract(uv.y * 2. + .006 * gn(uv * vec2(4., 2.), vec2(4., 2.), 440)), dd = abs(dy - .5) * 1200.; // mm to the day joint (two to the set)
  float joint = (1. - ss(1., 6., dd)) * ss(.5, .75, gn(vec2(uv.x * 7., floor(uv.y * 2.) + .37), vec2(7., 2.), 441)); // soft, 1-6 mm, only in stretches
  float co = fbm(uv * vec2(6., 4.), vec2(6., 4.), 3, 442); // how coarse the render is
  vec4 g = vor(uv * 700., vec2(700), 411, 1.); float gr = pow(sat(1. - g.x * 1.25), 2.), grain = gr * (.3 + .7 * g.z), sand = fbm(uv * 500., vec2(500), 2, 412); // sand grains about 3 mm apart, proud
  vec4 a1 = vor(uv * 520., vec2(520), 413, 1.), a2 = vor(uv * 140., vec2(140), 414, 1.), a3 = vor(uv * 90., vec2(90), 453, 1.);
  float s1 = step(1. - (.07 + .22 * co * co), a1.z) * aa(a1.x * SZ * 1000. / 520., .6 + 1. * a1.w), s2 = step(1. - (.04 + .08 * co), a2.z) * aa(a2.x * SZ * 1000. / 140., 1.3 + 1.2 * a2.w); // stones 1-3 mm, a few 3-4 mm
  float s3 = step(.84 - .08 * co, a3.z) * aa(a3.x * SZ * 1000. / 90., 1.8 + 2.2 * a3.w); // the odd coarser pebble, 4-8 mm
  float sa = max(max(s1, s2), s3), q = fract(s3 > 0. ? a3.w * 3.1 : s2 > 0. ? a2.w * 7.3 : a1.w * 5.7);
  vec3 sc = q < .3 ? vec3(.62, .64, .68) : q < .5 ? vec3(1.1, .9, .76) : q < .7 ? vec3(.82, .8, .78) : vec3(1.3, 1.27, 1.2); // dark brown-grey, rust, grey, pale quartz
  float fg = vn(uv * 1600., vec2(1600), 420) - .5, mg = fbm(uv * 260., vec2(260), 3, 421) - .5; // the sand's own grain: a texel's speckle, and a few mm of clustering
  float drag = (vn(uv * vec2(700., 24.), vec2(700., 24.), 443) - .5) * ss(.4, .7, gn(uv * vec2(14., 7.), vec2(14., 7.), 444)); // the trowel's fine drag, in passes
  // trowel passes about 25 cm across, crossing the streaks: a faint arc where the blade's edge lapped the last pass, a burnished flat on its inside
  vec3 tp = vorv(uv * 9., vec2(9), 454, .9); float an = tp.z * 6.283; vec2 dr = vec2(cos(an), sin(an)), tq = tp.xy * (SZ * 1000. / 9.);
  float acr = dot(tq, vec2(-dr.y, dr.x)), lap = dot(tq, dr) + acr * acr / 220. - 30. * (tp.z - .5), fade = (1. - ss(70., 125., length(tq))) * step(.45, fract(tp.z * 13.7));
  float ridge = exp(-pow(lap / 2.5, 2.)) * (1. - ss(40., 100., abs(acr))) * fade, burn = ss(-50., 0., lap) * (1. - ss(0., 25., lap)) * fade;
  float holl = ss(.6, .85, fbm(uv * 16., vec2(16), 3, 455)); // shallow hollows about a hand wide
  float clus = ss(.55, .75, fbm(uv * vec2(10., 6.), vec2(10., 6.), 3, 456)), run = ss(.62, .8, gn(uv * vec2(60., 5.), vec2(60., 5.), 457)); // where pinholes gather: loose clusters, short vertical runs
  float pit = max(max(pits(uv, 40., 1.4, .12, 419), pits(uv, 150., 2.4, .5, 450) * max(clus, run)), pits(uv, 12., 10., .25, 451));
  float mot = fbm(uv * 45., vec2(45), 3, 458) - .5, drift = fbm(uv * 2., vec2(2), 3, 416) - .5, gs = (g.w - .5) * gr; // pale and dark sand grains
  h = 1.4 * stk + .5 * wash + .15 * drag + (.3 * grain + .12 * fg + .22 * mg) * (.5 + co) + .1 * (sand - .5) - .15 * joint + .12 * sa - 1.4 * pit + .6 * drift
    + .25 * ridge - .1 * burn - .9 * holl + .4 * mot; // mot: a mottle 1-5 cm across with no direction, so the face reads mineral, not fibrous
  c = vec3(.575, .52, .432) * (1. + .42 * stk + .14 * wash + .02 * drag - .025 * joint + .03 * drift) * mix(vec3(.993, 1., 1.008), vec3(1.008, 1., .99), sat(.5 + 2. * stk + wash))
    * (1. + (.05 * grain - .02 + .14 * fg + .12 * mg + .45 * gs + .35 * mot) * (.6 + .8 * co) - .06 * (sand - .5)) * (1. + .015 * burn - .015 * holl);
  c = mix(c, c * sc, .9 * sa); c *= 1. - .4 * pit;
  r = .92 - .12 * burn - .2 * sa + .02 * joint + .015 * co + .04 * (sand - .5) + .05 * pit; t = 1.;`);
set('sandstone', 1, 1024, 1024, .9, .25, ` // weathered desert sandstone (boulders, the arcade's lamp stones): fine laminae a few mm apart along v, wavering, beds of slightly
  // different tone about 7 cm thick, rounded quartz grains, a few shallow pits, patches of honeycomb weathering, iron soaked in here and there
  vec2 w = uv + .006 * vec2(fbm(uv * 5., vec2(5), 3, 301) - .5, fbm(uv * 5. + 7., vec2(5), 3, 302) - .5);
  float wav = 3. * fbm(w * vec2(2., 3.), vec2(2., 3.), 3, 303), lam = gn(vec2(w.x * 8., w.y * 160. + wav * 4.), vec2(8., 160.), 304), lam2 = gn(vec2(w.x * 4., w.y * 60. + wav), vec2(4., 60.), 308);
  float band = gn(vec2(w.x * 2., w.y * 14. + .6 * wav), vec2(2., 14.), 305), knob = 7. * (fbm(w * 4., vec2(4), 4, 309) - .5) + 2. * (fbm(w * 24., vec2(24), 3, 310) - .5);
  vec4 gv = vor(w * 450., vec2(450), 311, 1.); float grn = 1. - ss(.2, .8, gv.x), grain = .5 * grn * (gv.z - .3) + .35 * (fbm(w * 200., vec2(200), 2, 312) - .5);
  float porous = ss(.58, .74, fbm(w * 3. + 4., vec2(3), 3, 313)); vec4 hc = vor(w * 45., vec2(45), 314, 1.); float cup = porous * (1. - ss(.15, .55, hc.x / max(hc.y, .01))); // honeycomb: shallow cups 1-2 cm
  float pit = pits(w + .37, 12., 5., .06, 315); vec2 fe = stain(w + .2, 3., .3, 316);
  float ck = cracks(w + .13, 3., .6, .35, 318); // hairline joints, a fraction of a mm wide
  h = knob + 1.6 * grain + .9 * (abs(lam - .5) * 2. - .5) + 1.1 * (lam2 - .5) - 2.5 * pit - 2.2 * cup - 1.2 * ck;
  vec3 col = vec3(.68, .62, .52) * (1. + .16 * (band - .5) + .08 * (lam - .5) + .05 * (lam2 - .5)) * (.95 + .08 * grn * gv.w + .04 * (vn(w * 1200., vec2(1200), 317) - .5));
  col = mix(col, col * vec3(1.02, .88, .72), .5 * fe.x); // iron, warmer
  c = col * (1. - .12 * pit - .1 * cup - .35 * ck); r = .9 - .04 * grn + .04 * cup; t = 1.;`);
set('concreteWall', 2.4, 1024, 1024, .82, .3, ` // two 1.2 m panels across u: the first cast in place (150 mm vertical formwork boards, form ties, pour lines every 1.2 m of v at .15),
  // the second a precast face (sparse clustered pinholes, aggregate showing where it weathered, tyre rubber in its last 30 cm of u) for kerbs, bollards, wheel stops
  vec2 q = uv * 2.4; float px = mod(q.x, 1.2), pid = floor(q.x / 1.2), sd = min(px, 1.2 - px), insitu = 1. - pid;
  float fin = 1. - ss(1., 2.5, min(sd, min(q.y, 2.4 - q.y)) * 1000.); // panel joints: a thin raised fin
  float bid = floor(px / .15), bj = min(fract(px / .15), 1. - fract(px / .15)) * 150.; // the boards of the form: grout squeezed between them, each set a hair proud or back
  float bjH = insitu * (1. - ss(.4, 1.6, bj)), bst = insitu * (hf(vec2(bid, pid), 73) - .5);
  float bgr = insitu * (vn((uv + vec2(.0013 * gn(uv * vec2(6., 2.), vec2(6., 2.), 74), .37 * bid)) * vec2(1100., 7.), vec2(1100., 7.), 75) - .5); // the boards' grain printed in the face
  vec2 tg = mod(q - .3, .6) - .3; float td = length(tg) * 1000.;
  float hole = insitu * (1. - ss(10., 12.5, td)), ring = insitu * (1. - ss(12., 30., td)) * (1. - hole); // form-tie holes on a 60 cm grid
  float lv = q.y - .15 + .012 * gn(uv * vec2(5., 1.), vec2(5., 1.), 9); lv -= 1.2 * floor(lv / 1.2 + .5); // metres to the nearest pour line
  float lift = insitu * (1. - ss(.0015, .005, abs(lv))), dl = abs(lv); // a pour line: a crisp step with a darker seam; air rose and was trapped under it
  float wm = (1. - insitu) * ss(.5, .72, fbm(uv * vec2(4., 3.), vec2(4., 3.), 3, 81)); // precast: weathered patches, the laitance gone and the aggregate showing
  vec2 ag = minStones(uv * 420., vec2(420), 83, .55, .42); float agx = wm * ss(.05, .35, ag.x);
  float tyre = (1. - insitu) * ss(.88, 1., px) * ss(.48, .7, fbm(uv * vec2(34., 5.), vec2(34., 5.), 4, 85)) * (.5 + .5 * ss(.3, .6, fbm(uv * 3., vec2(3), 3, 86))); // rubber smeared along
  float bug = pits(uv, 40., 10., .2, 61) * ss(.3, .7, mix(.2 + .7 * ss(.4, .7, fbm(uv * 3., vec2(3), 3, 87)), exp(-pow(dl / .12, 2.)), insitu) + .5 * fbm(uv * 8., vec2(8), 3, 62)); // bug holes 1-12 mm: clustered under the lifts, in patches on precast
  float leak = exp(-pow(sd * 1000. / 9., 2.)) * ss(.35, .65, fbm(uv * vec2(4., 24.), vec2(4., 24.), 3, 64)); // grout bled out at the panel seams
  vec2 la = stain(uv, 2., .3, 63), fo = stain(uv, 5., .15, 67); // laitance blotches; form-oil stains
  float streak = insitu * exp(-pow(tg.x * 1000. / 7., 2.)) * ss(-.3, -.01, -abs(tg.y)) * step(tg.y, 0.) * (.5 + .5 * gn(uv * vec2(60., 8.), vec2(60., 8.), 11));
  streak += .6 * ss(.6, .8, vn(uv * vec2(40., 3.), vec2(40., 3.), 12)) * ss(.5, .7, fbm(uv * 3., vec2(3), 3, 14));
  float grain = vn(uv * vec2(300., 6.), vec2(300., 6.), 13), m1 = fbm(uv * 6., vec2(6), 5, 15), m2 = fbm(uv * 30., vec2(30), 4, 16);
  h = .4 * fin - 9. * hole + .08 * (grain - .5) - 3.5 * bug + .08 * fbm(uv * 600., vec2(600), 2, 17) + .4 * lift * sign(lv) + .15 * m2 + .1 * la.x;
  h += .3 * bst + .45 * bjH + .14 * bgr + 1.2 * agx * ag.x - .25 * wm;
  c = vec3(.36, .35, .33) * (.8 + .3 * m1) * (.9 + .2 * m2) * (.94 + .12 * hf(vec2(pid, 0.), 19)) * (1. - .05 * (grain - .5));
  c *= (1. - .12 * fin) * (1. - .45 * hole) * (1. - .08 * ring) * (1. - .2 * sat(streak)) * (1. - .14 * lift) * (1. - .45 * sat(2. * bug)) * (1. - .15 * leak);
  c *= (1. + .08 * la.x - .04 * la.y) * (1. - .08 * fo.x - .05 * fo.y) * (1. + .06 * bst - .1 * bjH + .06 * bgr) * (1. - .06 * wm);
  c = mix(c, minStoneCol(ag.y) * 2.2 + .04, agx * .8);
  c = mix(c, vec3(.035, .033, .031), .75 * tyre);
  r = .8 + .1 * m1 - .1 * sat(streak) + .05 * la.x - .08 * fo.x + .08 * sat(2. * bug) - .15 * agx - .3 * tyre; t = 1.;`, STONES);
set('concreteFloor', 4, 1024, 1024, .5, .3, `
  float m1 = st(fbm(uv * 6., vec2(6), 6, 1), 2.), m2 = st(fbm(uv * 28., vec2(28), 5, 2), 2.5), m3 = st(fbm(uv * 2., vec2(2), 4, 4), 2.);
  float sweep = gn(uv * vec2(40., 4.) + 2. * vec2(0., gn(uv * 3., vec2(3), 5)), vec2(40., 4.), 7); // hand-float streaks
  // power-trowel passes: overlapping half-discs about 40 cm across, burnished in arcs a few cm apart
  vec3 pt = vorv(uv * 10., vec2(10), 31, .8); float rho = length(pt.xy) * 400.;
  float pass = (1. - ss(140., 200., rho)) * ss(-.2, .4, sin(atan(pt.y, pt.x) + pt.z * 6.283));
  float arcs = (.5 + .5 * sin(rho * .11 + pt.z * 40. + 2. * gn(uv * 30., vec2(30), 33))) * pass;
  vec4 sp = vor(uv * 600., vec2(600), 5, 1.); float speck = step(.8, sp.z) * (1. - ss(.15, .4, sp.x)); // sand grains showing through
  float po = pits(uv, 50., 10., .3, 73); // pop-outs: a stone near the top came loose, its socket rough and lighter
  vec2 q = uv * 4., e2 = min(q, 4. - q) * 1000.; float e = min(e2.x, e2.y);
  float cut = 1. - jointH(e, 5., 3.), cm = jointMask(e, 5.); // a 5 mm saw cut, dusty inside
  float ck = cracks(uv, 3., 1.2, .3, 9); // shrinkage cracks
  vec2 ol = stain(uv, 6., .1, 77); // oil, soaked in, its rim darker
  float tc = .35 + .04 * sin(uv.x * 2. * PI), tyre = (1. - ss(.02, .045, abs(uv.y - tc))) + (1. - ss(.02, .045, abs(uv.y - tc - .4)));
  tyre *= .4 + .6 * vn(uv * vec2(80., 2.), vec2(80., 2.), 21);
  h = .05 * sweep + .05 * fbm(uv * 400., vec2(400), 2, 25) - 5. * cut - .2 * ck + .02 * speck - 1.2 * po + .008 * arcs;
  c = vec3(.32, .31, .295) * (.88 + .18 * m1) * (.86 + .26 * m2) * (.94 + .1 * m3) * (1. - .04 * sweep) * (1. - .015 * arcs) * (1. + .3 * speck * (sp.w - .45));
  c = mix(c, c * vec3(1.25, 1.22, 1.15), po) * mix(.35, 1., cm) * (1. - .3 * ck) * (1. - .07 * tyre);
  c = mix(c, c * vec3(.55, .53, .5), ol.x * .7) * (1. - .12 * ol.y);
  r = .58 + .2 * (m2 - .5) - .06 * arcs - .25 * ol.x - .06 * tyre + .05 * sweep + .2 * po + .2 * (1. - cm); t = 1.;`);
set('asphalt', 1, 1024, 1024, .7, .5, ` // 1 m at 1 mm a texel (vary breaks the repeat)
  vec2 A = minStones(uv * 80., vec2(80), 3, .7, .5), B = minStones(uv * 160., vec2(160), 5, .6, .45); // 7-14 mm and 3-6 mm crushed stone
  B.x *= 1. - ss(0., .3, A.x);
  float sand = vn(uv * 500., vec2(500), 7), bind = fbm(uv * 60., vec2(60), 3, 9), mo = fbm(uv * 4., vec2(4), 4, 6);
  float sA = ss(0., .25, A.x), sB = ss(0., .25, B.x), topA = ss(.75, 1., A.x), topB = ss(.75, 1., B.x);
  vec3 cb = vec3(.042, .042, .045) * (.7 + .6 * sand) + vec3(.05) * ss(.75, .9, sand); // binder and its sand fill
  vec3 cA = minStoneCol(A.y) * mix(.6, 1.15, topA), cB = minStoneCol(B.y) * mix(.6, 1.05, topB); // the binder is worn off the tops only
  c = mix(mix(cb, cB, sB), cA, sA) * (.85 + .3 * mo);
  h = -.3 + .25 * sand + .2 * bind + max(1.6 * A.x, .9 * B.x);
  r = mix(mix(.8 - .1 * bind, .7 - .2 * topB, sB), .7 - .25 * topA, sA); // tops polished by tyres, the binder between them rough
  float crack = cracks(uv, 2., 3., .25, 11); h -= 3. * crack; c *= 1. - .6 * crack;
  float rav = multi(uv, 25); h += 1.2 * rav; r *= 1. + .35 * rav; c *= 1. + .3 * rav; // ravelled and rolled unevenly: catches the lamps in glints from across the car park
  float wet = ss(.55, .7, fbm(uv * 2. + 5., vec2(2), 4, 15)); r *= 1. - .5 * wet; c *= 1. - .3 * wet; // worn, wet-looking areas
  t = 0.;`, STONES);
set('roadPaint', 1, 512, 512, .6, .4, ` // four regions across u: .0-.12 a 10 cm line on asphalt, .12-.5 paint on asphalt, .5-.62 a 10 cm line on concrete,
  // .62-1 paint on concrete with tyre scuffs and scrapes in its bottom 60 cm of v (pillar bands; floor arrows get a few). The lines' ragged sprayed edges are baked.
  bool asp = uv.x < .5; float lu = uv.x - (asp ? 0. : .5);
  vec2 A = minStones(uv * 80., vec2(80), 3, .7, .5);
  float sand = vn(uv * 250., vec2(250), 7), cf = fbm(uv * 30., vec2(30), 4, 5), cg = fbm(uv * 120., vec2(120), 2, 6), wearF = fbm(uv * 4., vec2(4), 4, 3);
  vec3 sub; float hs, rs, paint, top;
  if (asp) {
    sub = mix(vec3(.035, .035, .038) * (.8 + .4 * sand), minStoneCol(A.y) * mix(.7, 1.5, ss(.6, 1., A.x)), ss(0., .25, A.x)); // stone tops scrubbed pale
    hs = 1.4 * A.x - .3 + .2 * sand; rs = mix(.8, .55, ss(.7, 1., A.x)); top = max(1.4 * A.x, .9) + .5;
    float L = mix(1.3, .35, ss(.45, .68, wearF));
    paint = 1. - ss(L - .25, L + .1, A.x + .25 * (sand - .5)); // wheels wear it off the stone tops first; it stays in the hollows
  } else {
    sub = vec3(.30, .29, .275) * (.85 + .25 * cf) * (.92 + .16 * cg) * (1. + .3 * step(.85, sand) * (sand - .5)); hs = .12 * cg + .05 * sand; rs = .72 + .1 * (cf - .5);
    top = hs + .35; // a 0.35 mm film: where it flaked the edge is a step that catches the light
    float th = mix(.74, .54, ss(.35, .7, wearF)) + .04 * (fbm(uv * 90., vec2(90), 2, 33) - .5);
    paint = 1. - ss(th, th + .012, fbm(uv * 20., vec2(20), 5, 31));
  }
  if (lu < .12) { // a line marker's spray: the edge wanders a millimetre or two, with overspray dots beside it
    float d = abs(lu - .06) * 1000., e = 49. + 5. * (fbm(uv * vec2(1., 90.), vec2(1., 90.), 3, 37) - .5);
    vec4 sv = vor(uv * 300., vec2(300), 39, 1.);
    paint = max(paint * (1. - ss(e - .8, e + .8, d)), step(e, d) * step(.72, sv.z) * (1. - ss(.12, .3, sv.x)) * (1. - ss(0., 12., d - e)));
  }
  float sc = 0.;
  if (!asp && lu >= .12) {
    float band = 1. - ss(.45, .6, uv.y); // tyres and bumpers reach the bottom 60 cm
    sc = ss(.52, .74, fbm(uv * vec2(3., 36.), vec2(3., 36.), 4, 41)) * ss(.38, .58, fbm(uv * vec2(2., 3.), vec2(2., 3.), 3, 43)) * band; // rubber smeared along
    float gouge = ss(.9, .96, vn(uv * vec2(5., 260.), vec2(5., 260.), 45)) * ss(.55, .65, fbm(uv * vec2(3., 5.), vec2(3., 5.), 3, 46)) * band; // scraped to the concrete
    paint *= 1. - gouge; hs -= .25 * gouge;
  }
  float film = (.95 + .05 * fbm(uv * 60., vec2(60), 3, 9)) * (1. - .1 * ss(.5, .8, cf)); // roller texture, dirt worked into it
  vec4 bv = vor(uv * 160., vec2(160), 81, 1.); float bead = asp ? step(.8, bv.z) * (1. - ss(.08, .2, bv.x)) * paint : 0.; // glass beads in road paint: sparse glints
  h = mix(hs, top + .04 * fbm(uv * 200., vec2(200), 2, 11), paint) + .04 * sc;
  c = mix(sub, vec3(.8, .79, .76) * film, paint) + .06 * bead;
  c = mix(c, vec3(.028, .027, .026), .85 * sc);
  r = mix(mix(rs, .5 + .08 * (cf - .5), paint) - .3 * bead, .42, sc); t = paint * (1. - sc);`, STONES);

set('courtAcrylic', 1, 1024, 1024, .62, .3, ` // an acrylic hard court: pigmented coats rolled over asphalt, silica sand in the top coats (a fine even grain
  // that catches the light), the asphalt's stones showing faintly through as low bumps, roller laps, and shoe-rubber scuffs (dark, not tinted)
  float sand = vn(uv * 420., vec2(420), 3), sand2 = vn(uv * 160., vec2(160), 4), stn = fbm(uv * 22., vec2(22), 3, 5), lap = fbm(vec2(uv.x * 2., uv.y * 36.), vec2(2, 36), 2, 7);
  float fade = fbm(uv * 3., vec2(3), 3, 9), scr = scratches(uv, 3., .5, .4, 31) * ss(.5, .7, fbm(uv * 4., vec2(4), 2, 33));
  float scuff = max(ss(.74, .9, fbm(vec2(uv.x * 7., uv.y * 1.5), vec2(7, 1.5), 3, 41)) * ss(.82, .95, vn(vec2(uv.x * 90., uv.y * 9.), vec2(90, 9), 43)),
    ss(.76, .92, fbm(vec2(uv.x * 1.5, uv.y * 7.), vec2(1.5, 7), 3, 45)) * ss(.82, .95, vn(vec2(uv.x * 9., uv.y * 90.), vec2(9, 90), 47)));
  c = vec3(.5) * (.9 + .12 * sand + .06 * sand2) * (.95 + .08 * lap) * (.9 + .16 * fade); // the paint, tinted by color
  h = .09 * sand + .06 * sand2 + .35 * ss(.55, .85, stn) - .05 * scr;
  r = .66 - .08 * sand + .05 * (fade - .5);
  c = mix(c, vec3(.06, .055, .05), .7 * scuff); r = mix(r, .48, scuff); m = 0.;
  t = 1. - scuff;`);
// materials: name, texture set, shader options (see mat.js). macro and grime kept low: the variation belongs to the sets
mat('plaster', 'plaster', { detail: .5, macro: .12, grime: .1, dirt: .5, dirtCol: [.64, .6, .54], wear: .4, edgeCol: [.95, .94, .9] });
mat('rammedEarth', 'rammedEarth', { detail: .5, dm: .05, macro: .22, grime: 0, dirt: .5, dirtCol: [.8, .72, .6], fine: .0015 }); // the shared micro detail at 5 cm: the sand grain finer than the set's texel; dirt: a pale bloom of dust at the foot
mat('stucco', 'stucco', { detail: .5, macro: .08, grime: .08, dirt: .6, dirtCol: [.6, .57, .5], vary: 1 });
mat('sandstone', 'sandstone', { detail: .5, macro: .08, grime: .04, dirt: 0, wear: .3, edgeCol: [.86, .8, .7] });
mat('concreteWall', 'concreteWall', { detail: .5, macro: .06, grime: .12, dirt: .6, dirtCol: [.6, .58, .54], wear: .4, edgeCol: [.7, .69, .66] });
mat('concreteFloor', 'concreteFloor', { detail: .35, macro: .18, grime: .16, dirt: .3, dirtCol: [.6, .58, .54] });
mat('asphalt', 'asphalt', { detail: .3, macro: .06, vary: 1 });
mat('roadPaint', 'roadPaint', { detail: .2, macro: .04 });
mat('courtAcrylic', 'courtAcrylic', { color: 0x2f6a4a, detail: .15, macro: .12, grime: .1, dirt: .2, fine: .003 }); // tint it: green surrounds, blue courts, white lines
