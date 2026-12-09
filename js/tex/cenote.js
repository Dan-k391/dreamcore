// The cenote's own timber, sand and leaves (js/zones/cave.js). Imported after earth.js so no showroom station moves.
import { set, mat } from './registry.js';

// The cenote's timber (js/zones/cave.js grain()): 3 m a repeat in 16 rows of 18.75 cm, one board a row, the grain along u. Rows 0-7 a deck
// board end to end (the board's length stretched over u 0..1): straight grain, a knot or two the lines bow round, long checks, end checks
// opening from both ends, a worn path down the middle (the silver grey worn through to warmer brown, smoother), the arrises grimy, the face
// cupped (edges up 1 mm). Rows 8-14 the same wood at true scale, tiling along u (posts, rims, joists, benches): no ends, no path. Row 15
// end grain in 15 cells (a board's or a post's sawn end, a chamfer). Weathered: the soft earlywood eroded, the latewood standing as ridges.
set('caveTimber', 3, 2048, 2048, .8, .45, `
  float rv = uv.y * 16., row = floor(rv), fv = fract(rv); vec4 rr = hr(vec2(row, 1.), 3);
  if (row > 14.5) {
    float cx = uv.x * 15., ci = floor(cx); vec4 eh = hr(vec2(ci, 9.), 5); vec2 p = vec2((fract(cx) - .5) * 200., (fv - .5) * 187.5);
    vec2 pc = p - vec2(60. * (eh.x - .5), -260. - 200. * eh.y); float rd = length(pc), an = atan(pc.x, pc.y);
    float ph = rd / (3. + 2. * eh.z) + 1.5 * vn(vec2(an * 8., rd * .02), vec2(4096.), 31), lw = fract(ph);
    float ck = 0.; for (int i = 0; i < 3; i++) { vec4 c4 = hr(vec2(ci, float(i)), 33); float a0 = (c4.x - .5) * .5, da = abs(an - a0 - .02 * sin(rd * .1));
      ck = max(ck, (1. - ss(0., .012 + .02 * c4.y, da * rd / 40.)) * ss(300. - 120. * c4.z, 400., rd + 260.)); }
    vec3 col = mix(vec3(.2, .185, .165), vec3(.1, .085, .07), ss(.6, .95, lw)) * (.85 + .3 * vn(p * .05, vec2(4096.), 35));
    c = col * (1. - .8 * ck); h = .3 * ss(.6, .95, lw) - 2. * ck + .2 * vn(p * .3, vec2(4096.), 36); r = .86 + .08 * ck; t = 1.;
  } else {
    bool dk = row < 7.5; float X = uv.x * 3000., Y = fv * 187.5;
    float dr = 7. * (fbm(vec2(uv.x * 2., row * 1.37), vec2(2., 4096.), 3, 11) - .5) + 1.5 * (vn(vec2(uv.x * 11., row * 3.1), vec2(11., 4096.), 12) - .5);
    dr *= 1. + 2.2 * rr.x; float g = Y + dr + (X - 1500.) * (rr.z - .5) * .012, kn = 0., kring = 0.; // each board its own: the grain wandering more or less and running out across its face
    for (int i = 0; i < 2; i++) { vec4 kh = hr(vec2(row, float(i)), 7); if (kh.x > .45) continue;
      vec2 kc = vec2((.1 + .8 * kh.y) * 3000., (.15 + .7 * kh.z) * 187.5); float kr = 5. + 9. * kh.w; vec2 d = (vec2(X, Y) - kc) / vec2(1.6, 1.);
      float dl = length(d); g += sign(Y - kc.y) * kr * 1.6 * exp(-pow(d.x / (5. * kr), 2.)) * exp(-abs(d.y) / (3. * kr));
      kn = max(kn, 1. - ss(kr - .8, kr + .4, dl)); kring = max(kring, (1. - ss(kr + .4, kr * 1.6, dl)) * (1. - kn)); }
    float ph = g / (2.4 + 5. * rr.w) + 2. * fbm(vec2(g * .013, row * .7 + X * .0006), vec2(4096.), 3, 13), lw = fract(ph), late = ss(.62, .82, lw) * (1. - ss(.9, .99, lw)) * (.35 + .65 * ss(.3, .7, vn(vec2(X * .004, g * .06 + row * 5.), vec2(4096.), 18))); // ring spacing per board, the ridges open and broken, not ribbed
    float ex = .7 + .3 * st(fbm(vec2(uv.x * 1.5 + fv * .4, row * .53), vec2(1.5, 4096.), 3, 15), 1.4); // how far weathered: bleached silver nearly all over
    float path = dk ? ss(.2, .36, uv.x + .04 * (vn(vec2(uv.x * 20., row), vec2(20., 4096.), 16) - .5)) * (1. - ss(.64, .8, uv.x + .04 * (vn(vec2(uv.x * 20., row + 9.), vec2(20., 4096.), 17) - .5))) * (.7 + .3 * rr.x) : 0.;
    float chk = 0.; for (int i = 0; i < 3; i++) { vec4 c4 = hr(vec2(row, float(i) + 4.), 19); if (c4.x > .55) continue;
      float y0 = (.2 + .6 * c4.y) * 187.5, a0 = c4.z * 2400., L = 150. + 700. * c4.w, s = (X - a0) / L, w = .9 * sin(3.1416 * clamp(s, 0., 1.)) * (.5 + .5 * vn(vec2(X * .02, row + float(i)), vec2(4096.), 20));
      float yy = y0 + dr * .5 + 1.2 * (vn(vec2(X * .01, float(i) + row * 2.), vec2(4096.), 21) - .5); chk = max(chk, step(0., s) * step(s, 1.) * (1. - ss(w * .5, w * .5 + .35, abs(Y - yy)))); }
    if (dk) for (int e = 0; e < 2; e++) { float de = (e == 0 ? uv.x : 1. - uv.x) * 3000.; // end checks from both ends
      for (int i = 0; i < 3; i++) { vec4 c4 = hr(vec2(row * 2. + float(e), float(i)), 23); if (c4.x > .75) continue;
        float L = 20. + 90. * c4.y * c4.y, s = de / L, yy = (.15 + .7 * c4.z) * 187.5 + 1.5 * sin(de * .05 + c4.w * 6.), w = 2.2 * (1. - s);
        chk = max(chk, step(s, 1.) * (1. - ss(w * .5, w * .5 + .4, abs(Y - yy)))); } }
    float ed = min(Y, 187.5 - Y), arr = 1. - ss(1., 7., ed), cup = (fv * 2. - 1.) * (fv * 2. - 1.);
    float fib = vn(vec2(X * .05, Y * 1.2), vec2(150., 225.), 25), mot = fbm(vec2(uv.x * 3., Y * .06 + row), vec2(3., 4096.), 3, 27);
    vec3 silver = vec3(.37, .37, .37), groove = vec3(.16, .155, .15), brown = vec3(.33, .24, .16), worn = vec3(.38, .28, .18);
    vec3 col = mix(mix(brown, groove, .5), mix(groove, silver, .35 + .65 * late), ex) * (.84 + .26 * fib) * (.92 + .14 * mot);
    col *= .9 + .18 * rr.y; // board to board
    col = mix(col, worn * (.85 + .3 * fib), .35 * ss(.55, .8, fbm(vec2(uv.x * 4., Y * .02 + row * 1.7), vec2(4., 4096.), 3, 14))); // warmer patches where the grey has worn off, not only down the path
    col = mix(col, mix(worn, vec3(.5, .45, .38), .45) * (.92 + .16 * fib) * (.94 + .08 * late), .8 * path); // the walking line worn paler and smoother
    col = mix(col, vec3(.13, .09, .06) * (.8 + .4 * fib), .9 * kn); col = mix(col, col * vec3(.82, .74, .66), .6 * kring);
    vec4 lv = vor(vec2(uv.x * 60., rv * 1.6), vec2(60., 25.6), 29, 1.); float lich = (dk ? 0. : 1.) * step(lv.z, .06) * (1. - ss(.25, .4, lv.x));
    col = mix(col, vec3(.36, .37, .3), .6 * lich);
    float dmp = dk ? 1. - ss(2., 16., ed + 6. * vn(vec2(uv.x * 30., row), vec2(30., 4096.), 63)) : 0.; // the edges along the gaps dark and damp, wandering
    vec4 lsv = vor(vec2(uv.x * 24., rv * 1.25), vec2(24., 20.), 62, 1.); float lst = (dk ? 1. : 0.) * step(lsv.z, .05) * (1. - ss(.05, .32, lsv.x + .08 * vn(uv * vec2(400., 160.), vec2(400., 160.), 64))) * (1. - path * .5); // a leaf's tannin stain here and there
    col = mix(col, col * vec3(.66, .55, .44), .5 * lst); col *= 1. - .35 * dmp;
    c = col * (1. - .85 * chk) * (1. - .45 * arr);
    h = mix(.3, .1, path) * late - 2.2 * chk + (.9 + (dk ? 2. * step(.72, rr.z) : 0.)) * cup - .6 * arr + .25 * kn * (1. - kn) + .12 * fib + .2 * lich;
    r = mix(.82 + .06 * (1. - late), .6, path) + .1 * chk + .05 * arr - .2 * dmp; m = 0.; t = 1.;
  }`);
mat('caveTimber', 'caveTimber', { detail: .12, macro: .06, fine: .002, dirt: .35, uv: [3, 3] });

// The cenote's sand: sheltered cave sand, no wind ripples. Softly lumpy (trodden and dripped on), fine and even grained, a few grit
// grains, shell bits and limestone crumbs; damp mottling. The place's own vertex colours (wet by the water, trodden paths) lie over it.
set('caveSand', 2, 1024, 1024, .93, .2, `
  float lump = fbm(uv * 3., vec2(3), 4, 41), dimp = fbm(uv * 14., vec2(14), 3, 43);
  float pit = ss(.6, .78, fbm(uv * 7. + 3., vec2(7), 4, 44)) * ss(.4, .6, fbm(uv * 2.5, vec2(2.5), 3, 42)); // soft dents of no one shape, in some stretches only: feet, drips (a cellular set of round ones repeated as rings)
  h = 7. * lump + 2.6 * dimp + 2.2 * fbm(uv * 45., vec2(45), 3, 40) - 3.5 * pit * pit + .6 * vn(uv * 500., vec2(500), 45);
  vec4 g = hr(floor(uv * NPX), 46); float dark = step(g.x, .07), lite = step(.93, g.x);
  float mot = fbm(uv * 4. + 7., vec2(4), 4, 50); // mottling a hand to a stride across: siltier and coarser stretches
  c = vec3(.5, .43, .3) * (.84 + .3 * fbm(uv * 12., vec2(12), 3, 47)) * (.88 + .24 * g.z) * (.86 + .28 * mot);
  c = mix(c, vec3(.16, .14, .11), dark * .75); c = mix(c, vec3(.76, .72, .63), lite * .55);
  vec4 v = vor(uv * 50., vec2(50), 48, 1.); float dmm = v.x * 2000. / 50., rad = 1.2 + 2.8 * v.w * v.w;
  float item = step(.86 - .12 * mot, v.z) * aa(dmm, rad), kind = fract(v.z * 37.);
  c = mix(c, kind > .6 ? vec3(.7, .65, .56) : kind > .25 ? vec3(.55, .52, .46) * (.8 + .4 * v.w) : vec3(.22, .19, .15), item);
  h += item * 1.4 * sqrt(sat(1. - dmm * dmm / (rad * rad)));
  vec4 v2 = vor(uv * 150., vec2(150), 51, 1.); float d2 = v2.x * 2000. / 150., r2 = .5 + 1.1 * v2.w; // grit a millimetre or two, thick in the coarse stretches
  float it2 = step(.8 - .35 * mot, v2.z) * aa(d2, r2), k2 = fract(v2.z * 53.); c = mix(c, k2 > .5 ? vec3(.66, .62, .54) : vec3(.3, .27, .22), it2 * .85); h += it2 * .8 * sqrt(sat(1. - d2 * d2 / (r2 * r2)));
  // the grain as it reads from standing height: grains of 2-6 mm in mixed tones, tighter and darker in clumps a few cm across, small crumbs proud
  vec4 gq = vor(uv * 420., vec2(420), 52, 1.); float clump = ss(.35, .75, fbm(uv * 60., vec2(60), 3, 53));
  c *= (.86 + .28 * gq.z) * (.9 + .2 * fbm(uv * 160., vec2(160), 2, 54)) * (1. - .12 * clump);
  h += 1.3 * clump + .9 * (1. - ss(.15, .45, gq.x)) * gq.w - 1.6 * ss(.55, .8, fbm(uv * 35. + 2., vec2(35), 3, 55));
  float wet = ss(.58, .7, fbm(uv * 2. + 5., vec2(2), 4, 49) + .25 * lump - .1); c *= 1. - .22 * wet;
  r = .95 - .25 * wet - .2 * item * step(.6, kind); t = 1.;`);
mat('caveSand', 'caveSand', { detail: .5, macro: .1 });

// The cenote's leaves, cut-out cards (mat.js leaf: t the cut-out, m how thin). v < .5: eight sprays a quarter metre square (4 x 2 cells): a
// twig with nine leaves alternating along it, 5-8 cm, pointed ovals with a midrib and side veins; cells 0-4 greens, 5 young yellow-green,
// 6 olive and tired, 7 dry brown (litter on the floor). v .5-1: two fern fronds 1 m long (stretched to each frond), .25 m across: a bare
// stipe, then pinnae alternating up the rachis, lobed, swept toward the tip, longest a third of the way out; the second frond older.
set('caveLeaf', 1, 2048, 1024, .5, .08, `
  float cov = 0., hl = 0., th = .8, tone = .5; vec3 col = vec3(.1, .18, .05);
  if (uv.y < .5) {
    vec2 cc = floor(uv * 4.), p = fract(uv * 4.); float ci = cc.x + 4. * cc.y; vec4 ch = hr(cc, 51);
    float b1 = .14 * (ch.x - .5), b2 = .12 * (ch.y - .5), ty = .5 + b1 * p.x + b2 * p.x * p.x, twd = abs(p.y - ty), tw = .007 * (1.3 - p.x);
    if (p.x < .9 && p.x > .005) { cov = 1. - ss(tw, tw + .003, twd); hl = 1.; col = vec3(.16, .12, .07); th = .2; }
    for (int i = 0; i < 9; i++) { vec4 lh = hr(vec2(ci, float(i)), 53); float s = .07 + .095 * float(i) + .02 * (lh.x - .5); if (s > .9) break;
      float sd = mod(float(i), 2.) * 2. - 1., a = sd * (.6 + .35 * lh.y) - .1 * sd * s; vec2 B = vec2(s, .5 + b1 * s + b2 * s * s), D = vec2(cos(a), sin(a));
      float l = (.2 + .1 * lh.z) * (1. - .35 * s), w = l * (.34 + .08 * lh.w); vec2 q = p - B; float al = dot(q, D), bb = dot(q, vec2(-D.y, D.x)) - .08 * al * al / l * sd, t0 = al / l;
      if (t0 < 0. || t0 > 1.) continue; float hw = .5 * w * pow(sin(3.1416 * pow(t0, .75)), .8), e = 1. - ss(hw - .003, hw + .001, abs(bb));
      if (e > cov * .99) { cov = e; float vb = abs(bb) / max(hw, 1e-4), vein = 1. - ss(0., .06, abs(fract((t0 - .6 * vb * w / l) * 9.) - .5));
        hl = 2. + .8 * (1. - vb * vb) - .3 * (1. - ss(0., .08, vb)) + .15 * vein; tone = lh.w;
        vec3 g0 = ci < 4.5 ? mix(vec3(.07, .15, .035), vec3(.11, .2, .045), lh.y) * (.8 + .4 * hf(cc, 55)) : ci < 5.5 ? vec3(.2, .28, .06) : ci < 6.5 ? vec3(.15, .17, .06) : mix(vec3(.3, .2, .1), vec3(.22, .15, .08), lh.y);
        col = g0 * (.85 + .3 * lh.z) * (1. + .25 * (1. - ss(0., .1, vb)) + .08 * vein);
        if (ci < 6.5 && lh.x < .12) col = mix(col, vec3(.3, .22, .1), ss(.6, .95, t0 + .2 * vb)); // a few tips browned
        th = ci > 6.5 ? .3 : .9 - .2 * vb; } }
  } else {
    float fi = floor((uv.y - .5) * 4.), X = uv.x, Ym = (fract((uv.y - .5) * 4.) - .5) * .25, ay = abs(Ym), sd = Ym < 0. ? 0. : 1.;
    float rw = .0045 * (1. - .7 * X) * (1. - ss(.96, .995, X)); // the rachis
    if (ay < rw && X > .005) { cov = 1. - ss(rw - .0008, rw, ay); hl = 2. + 2. * (1. - ay / rw); col = mix(vec3(.17, .13, .07), vec3(.1, .17, .05), ss(.1, .5, X)); th = .3; }
    else if (X > .1) {
      const float DS = .028, TH = 1.05; float est = (X - (ay - rw) / tan(TH) - .12) / DS - .5 * sd;
      for (int j = -3; j <= 1; j++) { float i = floor(est) + float(j); if (i < 0.) continue; vec4 ph = hr(vec2(i + 31. * fi, sd), 57);
        float xb = .12 + (i + .5 * sd + .2 * (ph.x - .5)) * DS; if (xb > .97) continue;
        float q = (xb - .12) / .85, pl = .118 * pow(sin(3.1416 * pow(q, .6)), .9) * (.9 + .2 * ph.y) * (1. - .1 * fi), ang = TH - .25 * q;
        vec2 d = vec2(X - xb, ay - rw * .6), D = vec2(cos(ang), sin(ang)); float a = dot(d, D), b = dot(d, vec2(-D.y, D.x)) + .9 * a * a, tt = a / max(pl, 1e-3);
        if (tt < 0. || tt > 1.) continue;
        float lob = .72 + .28 * abs(sin(3.1416 * a / .0055)), hw = .0085 * (.6 + .5 * pl / .118) * pow(1. - tt, .55) * min(1., .5 + 6. * tt) * lob, e = 1. - ss(hw - .0008, hw + .0003, abs(b));
        if (e > cov) { cov = e; float vb = abs(b) / max(hw, 1e-4); hl = 2. + 1.2 * (1. - vb * vb); tone = ph.z;
          col = mix(vec3(.075, .16, .035), vec3(.13, .22, .05), ss(.6, 1., X) * .8 + .3 * ph.z) * (1. + .25 * (1. - ss(0., .12, vb)));
          if (fi > .5) col = mix(col, vec3(.2, .2, .07), .35 + .3 * ph.w);
          if (ph.w < .1 + .15 * fi) col = mix(col, vec3(.3, .21, .09), ss(.55, .9, tt));
          th = .9 - .3 * vb; } }
    }
  }
  float fz = vn(uv * 600., vec2(600), 59);
  c = col * (.92 + .16 * fz); t = cov; h = hl + .15 * fz; r = .5 + .06 * (1. - tone); m = th * cov;`);
mat('caveLeaf', 'caveLeaf', { detail: .02, fine: .0015, leaf: .6 });
