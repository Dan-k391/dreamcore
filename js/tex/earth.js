// The oasis's own sets (js/zones/desert.js): the date palm's trunk and fronds, the reeds. Imported last so no showroom station moves.
import { set, mat } from './registry.js';

set('dateTrunk', 3, 1024, 2048, .96, .22, `
  // a date palm's stem (u once round, 3 m up): clad all over in the cut-off bases of old fronds (boots), 17 round, a row every 7.5 cm,
  // each row turned 17/40 of a boot on the last (the leaves' spiral), every boot nudged, sized, slanted, snapped or gone its own way and
  // the spiral wandering: the same field as stubH() in js/props/garden.js, whose geometry carries the boots' shape; this draws what they
  // are: weathered grey-brown flanks run with fibres, their margins torn into fibre; the cut top a fibrous face, ragged at its edge;
  // between them, deep down, the brown fibre mat, its strands hanging out from under the boots
  const float NS = 17., SH = 17. / 40.;
  float yr = uv.y * 40., uc = uv.x * NS + .35 * sin(6.2832 * yr / 15. + 1.3) + .2 * sin(6.2832 * yr / 6. + .4), bh = 0., bx = 0., by = -2., ba = 0., bl = 1.; vec2 bid = vec2(0.);
  for (int jj = 0; jj < 5; jj++) { float j = ceil(yr - 1.) + float(jj); if (j > yr + 2.9) continue;
    for (int ii = -1; ii <= 1; ii++) { float i = floor(uc - j * SH + .5) + float(ii), jm = mod(j, 40.), im = mod(i, 17.);
      float dx = uc - j * SH - i - .85 * (bh3(im, jm, 1.) - .5), lf = .45 + 1.1 * bh3(im, jm, 4.), dy = yr - j - .9 * (bh3(im, jm, 2.) - .5) - 1.5 * (bh3(im, jm, 7.) - .5) * dx, L = 1.7 * lf;
      float hw = (.22 + .32 * clamp((dy + L) / L, 0., 1.)) * (.5 + .95 * bh3(im, jm, 3.)), ac = 1. - dx * dx / (hw * hw); if (ac <= 0. || dy <= -L) continue;
      float a = dy < 0. ? (dy + L) / L : max(0., 1. - dy / .3), st = bh3(im, jm, 6.), hh = (.45 + .85 * bh3(im, jm, 5.)) * (st < .2 ? 0. : st < .5 ? .2 + .3 * bh3(im, jm, 8.) : 1.) * a * min(1., 2.4 * (1. - sqrt(1. - ac)));
      if (hh > bh) { bh = hh; bx = dx / hw; by = dy; ba = a; bl = L; bid = vec2(im, jm); } } }
  vec4 rr = hr(bid, 3);
  // no long streaks: the flanks' fibres short (5:1), the cut face's fibre ends drawn three times finer up than across (the geometry
  // stretches the cut's thin band of v over its depth), the mat between the boots a woven criss-cross of strands
  float fl = vn(uv * vec2(520., 330.), vec2(520., 330.), 5), fl2 = vn(uv * vec2(90., 45.), vec2(90., 45.), 6), mo = vn(uv * vec2(26., 13.), vec2(26., 13.), 12);
  float cf = vn(uv * vec2(1500., 4500.), vec2(1500., 4500.), 7), cf2 = vn(uv * vec2(400., 1200.), vec2(400., 1200.), 4), fr2 = vn(vec2(uv.x * 700., uv.y * 700.), vec2(700.), 11);
  float strand = vn(vec2(uv.x * 2200., uv.y * 90.), vec2(2200., 90.), 10), wv = vn(uv * vec2(300., 150.), vec2(300., 150.), 13);
  vec2 wp = vec2(uc, yr) * 9. + 1.2 * (wv - .5); float w1 = 1. - ss(.12, .42, abs(fract(wp.x + wp.y) - .5)), w2 = 1. - ss(.12, .42, abs(fract(wp.x - wp.y) - .5));
  float ov = step(.5, fract(.5 * (floor(wp.x + wp.y) + floor(wp.x - wp.y)))), weave = max(w1 * mix(.6, 1., ov), w2 * mix(1., .6, ov));
  float gap = 1. - ss(.05, .2, bh), cut = ss(.0, .03, by + .16 * (fr2 - .5) + .1 * (fl2 - .5)) * (1. - gap), rag = ss(.7, 1., abs(bx) + .25 * (fl - .5)), wth = ss(.05, .75, rr.x);
  vec3 side = mix(vec3(.26, .2, .145), vec3(.42, .36, .29), wth) * (.8 + .36 * fl) * (.82 + .34 * fl2) * (.8 + .4 * mo) * (.6 + .4 * ss(0., .8, ba)); // sun-bleached grey-brown, darker low down where it leaves the boot below
  side = mix(side, vec3(.26, .18, .11) * (.7 + .7 * fl2) * (.75 + .5 * strand), rag * .8); // the margins frayed to brown fibre, strand by strand
  side *= mix(vec3(1.), vec3(1.08, 1.05, 1.), ss(.55, .9, mo)) * (1. - .12 * ss(.6, .95, wv)); // dust in patches, uneven wear
  float rimc = ss(.05, .0, by) + ss(.8, 1., abs(bx)); // the rind round the cut: a dark line, sharp
  vec3 cutc = mix(vec3(.5, .43, .33), vec3(.38, .31, .23), rr.y) * (.6 + .55 * cf) * (.85 + .25 * cf2) * (1. - .55 * min(rimc, 1.)); // pale fibre ends
  float hang = ss(.3, .7, strand) * (1. - ss(.0, 1.1, -by / bl)) * ss(.0, .1, bh) * step(.1, rr.w); // fibre hanging from under most boots, a hairy mat
  vec3 mt = mix(vec3(.27, .19, .12), vec3(.18, .125, .08), rr.z) * mix(.45, 1.15, weave) * (.75 + .5 * strand) * (.8 + .4 * wv);
  c = mix(mix(side, cutc, cut), mt, max(gap, hang * .85 * (1. - cut))) * (.66 + .34 * ss(.1, .85, bh)); // deep in the crevices between the boots, shade (the rest is the boots' own relief in the light)
  h = mix(mix(.5 * fl + .3 * fl2 + .3 * mo - 1. * rag, .5 * cf + .3 * cf2 - 1.5 * min(rimc, 1.) + .8, cut), weave - 1.6, gap); r = mix(.96, .99, cut); t = 1.;`, `
  float bh3(float a, float b, float k) { vec3 p = fract(vec3(a, b, k) * vec3(.1031, .103, .0973)); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); } // = garden.js bh3`);

set('dateFrond', 1, 2048, 1024, .5, .08, `
  // one date palm frond drawn flat for the crown's cards (datePalms() in js/props/garden.js): 4 m long and .9 m across, in two rows (its
  // base half in v 0-.5, its tip half in v .5-1). The bare petiole to .9 m with stiff yellow spines, then leaflets alternating, loosely in
  // threes, about 5 cm apart a side, each folded along its midrib (narrow seen flat), swept forward 50 degrees at the base to 25 at the tip
  // and curving forward, longest (60 cm) a third of the way out; some with dry tips, a few broken short. Gaps between them are the cards'
  // cut-out (t, the alpha); m how thin the blade is (the light it lets through: mat.js leaf). Its colour is near the true grey-green, so
  // the material's colour only nudges it.
  const float L = 4., WH = .45, X0 = .9, SP = .044;
  float row = step(.5, uv.y), X = (uv.x + row) * .5 * L, Y = (fract(uv.y * 2.) - .5) * 2. * WH, ay = abs(Y), sd = Y < 0. ? 0. : 1.;
  float rw = (.021 * (1. - .75 * X / L) + .004) * (1. - ss(L - .12, L - .01, X)), cov = 0., hl = 2., tl = 0., dr = 0., tn = .5, sp = 0.;
  if (ay < rw && X > .01) { cov = 1. - ss(rw - .0015, rw, ay); hl = 2. + 4. * sqrt(max(1. - ay * ay / (rw * rw), 0.)); sp = 2.; }
  else {
    float th0 = mix(.9, .45, clamp((X - X0) / (L - X0), 0., 1.)), ie = (X - (ay - rw) / tan(th0) - X0) / SP - .5 * sd;
    for (int j = -3; j <= 2; j++) { float i = floor(ie) + float(j); if (i < 0.) continue;
      vec4 r = hr(vec2(i, sd), 3), r2 = hr(vec2(i, sd), 4);
      float xb = X0 + (i + .5 * sd + .4 * (r.x - .5)) * SP; if (xb > L - .04) continue;
      float qb = (xb - X0) / (L - X0), g = mod(i, 3.) - 1., th = mix(.9, .42, qb) + .14 * g + .14 * (r.y - .5);
      float ll = (.1 + .5 * sin(3.1416 * min(pow(qb, .62), 1.)) * (1. - .25 * qb)) * (.85 + .3 * r.z) * (r2.x < .05 ? .45 + .3 * r2.y : 1.);
      vec2 p = vec2(X - xb, ay - rw * .5); float a = dot(p, vec2(cos(th), sin(th))), b = dot(p, vec2(-sin(th), cos(th))) + (.3 + .3 * r2.z) * a * a, t = a / ll;
      if (t < 0. || t > 1.) continue;
      float hw = .019 * (.8 + .4 * r.w) * min(1., .35 + 7. * t) * pow(1. - t, .5), e = 1. - ss(hw - .0011, hw + .0004, abs(b));
      if (e > cov) { cov = e; hl = 2. * abs(b) / max(hw, 1e-4); tl = t; tn = r2.w; dr = r2.y < .2 ? ss(1. - .5 * r2.z - .05, 1. - .5 * r2.z + .05, t) : 0.; }
    }
    if (X > .3 && X < X0 + .1) for (int j = -1; j <= 1; j++) { // the spines on the petiole: stiff, yellow, needle-pointed
      float i = floor((X - (ay - rw) / tan(.55) - .3) / .085 - .5 * sd) + float(j); vec4 r = hr(vec2(i, sd + 7.), 5);
      float xb = .3 + (i + .5 * sd + .3 * (r.x - .5)) * .085; if (xb < .3 || xb > X0) continue;
      vec2 p = vec2(X - xb, ay - rw * .6); float th = .55 + .2 * (r.y - .5), ll = .05 + .07 * (xb - .3) / (X0 - .3) + .02 * r.z;
      float a = dot(p, vec2(cos(th), sin(th))), b = dot(p, vec2(-sin(th), cos(th))), t = a / ll; if (t < 0. || t > 1.) continue;
      float e = 1. - ss(.0025 * (1. - t), .0025 * (1. - t) + .0008, abs(b)); if (e > cov) { cov = e; hl = 2.5; sp = 1.; tl = t; }
    }
  }
  float fib = vn(vec2(X * 300., Y * 20.), vec2(600., 18.), 9), mot = vn(vec2(X * 6., Y * 30.), vec2(12., 27.), 11);
  vec3 leaf = vec3(.122, .153, .12) * (.8 + .4 * tn) * (.86 + .28 * mot) * (.93 + .14 * fib) * mix(vec3(1.1, 1.06, .9), vec3(1.), ss(0., .25, tl)); // dusty grey-olive (bluer went slate in the crown's shade), waxy, a little warmer at the base
  leaf = mix(leaf, leaf * vec3(1.45, 1.3, .9), (1. - ss(.1, .35, hl)) * .7); // the midrib along the fold a paler, warmer line (gold in low sun)
  vec3 dry = vec3(.36, .28, .16) * (.8 + .4 * fib);
  vec3 rach = vec3(.42, .4, .24) * (.85 + .25 * fib) * mix(vec3(1.), vec3(.85, .95, .75), ss(.5, 3., X)); // the rachis: straw-yellow at the base, greener out along it
  c = sp > 1.5 ? rach : sp > .5 ? vec3(.5, .42, .22) * (.7 + .5 * tl) : mix(leaf, dry, dr);
  if (cov < .02) c = leaf * .62; // under the cut-out: the leaflets' body tone (crevice-darkened as they are), bled out so no pale rim filters in
  t = cov; h = hl + .3 * fib; r = sp > .5 ? .6 : mix(.36 + .08 * mot, .75, dr); m = sp > 1.5 ? .12 : sp > .5 ? .25 : mix(.9 - .3 * tl, .3, dr);`);

set('dateLeaflet', 1, 512, 256, .45, .03, `
  // one leaflet of a near crown's real fronds (frondLeaf() in js/props/garden.js): u from its base to its tip, v across it, folded along
  // the middle of its row; v 0-.5 a green one, .5-1 one dry toward its tip. The same dusty grey-olive as the dateFrond set's leaflets (the
  // material's colour nudges both alike), waxy, fine parallel veins, the fold a paler line, the margin a touch darker
  float row = step(.5, uv.y), V = fract(uv.y * 2.), u = uv.x, a = abs(V - .5) * 2.;
  float fib = vn(vec2(u * 300., V * 24.), vec2(300., 24.), 9), vein = vn(vec2(u * 12., V * 90.), vec2(12., 90.), 5), mot = vn(vec2(u * 5., V * 2.), vec2(5., 2.), 11);
  vec3 leaf = vec3(.122, .153, .12) * (.86 + .28 * mot) * (.93 + .14 * fib) * (.95 + .1 * vein) * mix(vec3(1.1, 1.06, .9), vec3(1.), ss(0., .25, u));
  leaf = mix(leaf * vec3(1.45, 1.3, .9), leaf, ss(.02, .14, a)) * (1. - .12 * ss(.8, 1., a));
  float dt = row * ss(.6 + .2 * mot, .68 + .2 * mot, u + .08 * (fib - .5));
  vec3 dry = vec3(.36, .28, .16) * (.8 + .4 * fib);
  c = mix(leaf, dry, dt); t = 1.; h = .8 * (1. - a) + .25 * fib + .15 * vein; r = mix(.55 + .08 * mot, .8, dt); m = mix(.9 - .25 * u, .3, dt); // waxy, but rough enough that a leaflet at a grazing angle does not mirror the blue sky`);

set('reeds', 1, 2048, 512, .6, .05, `
  // the cards of a clump at the water (spring() in js/props/garden.js). The left half a reed clump: 110 thin canes of their own height and
  // lean, each with narrow blades leaving it at angles and arching over, green going to straw at the tips, the bases dark and wet; one
  // in five carries a feathery plume. The right half a tuft of coarse grass, shorter, arching, drier. t the cut-out, m how thin (mat.js leaf).
  float hf = step(.5, uv.x), X = fract(uv.x * 2.), Y = uv.y, cov = 0., sv = 0., ton = .5, dry = 0., hl = 1., pl = 0.;
  if (hf < .5) {
    for (int i = 0; i < 110; i++) { vec4 r = hr(vec2(float(i), 0.), 3), r2 = hr(vec2(float(i), 5.), 4);
      float H = .38 + .55 * r.y, L = (r.z - .5) * .45, x0 = .18 + .64 * r.x; bool fl = r2.z > .8; if (fl) H = min(H + .06, .84);
      float s = Y / H;
      if (s >= 0. && s <= 1.) { float xc = x0 + L * s * s, sl = 2. * L * s / H, w = .0021 * (.75 + .5 * r.w) * (1. - .45 * s);
        float d = abs(X - xc) / sqrt(1. + sl * sl), e = 1. - ss(w - .0007, w + .0003, d);
        if (e > cov) { cov = e; sv = s; ton = r2.x; dry = step(.86, r2.y); hl = d / w; pl = 0.; } }
      for (int k = 0; k < 3; k++) { vec4 q = hr(vec2(float(i), float(k) + 9.), 6); float sb = .12 + .62 * q.x; if (fl && k == 2) continue; // its blades
        float sd = q.y < .5 ? -1. : 1., th = .22 + .5 * q.z, ll = (.1 + .26 * q.w) * (1.1 - .6 * sb) * H, dp = (.25 + .45 * q.y) * ll;
        vec2 p = vec2(X, Y) - vec2(x0 + L * sb * sb, sb * H), dr = vec2(sd * sin(th), cos(th)), nr = vec2(sd * cos(th), -sin(th));
        float a = dot(p, dr), t = a / ll; if (t < 0. || t > 1.) continue;
        float hw = .0034 * (.8 + .4 * q.w) * min(1., .4 + 6. * t) * pow(1. - t, .6), d = abs(dot(p, nr) - dp * t * t), e = 1. - ss(hw - .0007, hw + .0003, d);
        if (e > cov) { cov = e; sv = sb * .5 + .42 * t; ton = q.z; dry = step(.8, r2.y) + step(.93, q.x); hl = d / max(hw, 1e-4); pl = 0.; } }
      if (fl) { vec2 tp = vec2(x0 + L, H); float sd = r2.w < .5 ? -1. : 1.; // the plume: a drooping panicle, soft: fine silky hairs swept up and out
        // from its stalk, thinning to a see-through haze at its rim (the alpha a fine dither there, so the light comes through and its edge glows)
        vec2 p = vec2(X, Y) - tp, dr = normalize(vec2(sd * .35, 1.)), nr = vec2(dr.y, -dr.x); float a = dot(p, dr), t = a / .14;
        if (t > -.05 && t < 1.) { float b = dot(p, nr) + sd * .05 * t * t, env = .03 * sin(3.1416 * clamp(t, 0., 1.) * .9 + .2) * (.8 + .4 * r2.x), q = abs(b) / max(env, 1e-3);
          float hair = ss(.52, .78, vn(vec2(t * 190. - q * 14. + float(i) * 31., q * 1.6 + float(i)), vec2(4096.), 6)); // silky streaks, each its own length
          float dens = (1. - ss(.35, 1.05, q)) * (.55 + .45 * vn(vec2(t * 14. + float(i) * 3., q * 4.), vec2(4096.), 7));
          float rach = 1. - ss(.0006, .0011, abs(b)), e = max(hair * dens * 1.1, rach * step(0., t)); if (e > cov) { cov = e; pl = 1. + ss(.4, 1., q); ton = r2.x; } } } }
  } else {
    for (int i = 0; i < 90; i++) { vec4 r = hr(vec2(float(i), 1.), 3), r2 = hr(vec2(float(i), 6.), 4);
      float H = .3 + .55 * r.y, L = (r.z - .5), x0 = .36 + .28 * r.x, s = Y / H; if (s > 1. || s < 0.) continue;
      float xc = x0 + L * s * s, sl = 2. * L * s / H, w = .0042 * (.7 + .6 * r.w) * pow(1. - s, .55);
      float d = abs(X - xc) / sqrt(1. + sl * sl), e = 1. - ss(w - .0008, w + .0003, d);
      if (e > cov) { cov = e; sv = s; ton = r2.x; dry = step(.55, r2.y); hl = d / max(w, 1e-4); pl = 0.; } }
  }
  float fib = vn(vec2(X * 30., Y * 400.), vec2(30., 400.), 9);
  vec3 g = vec3(.1, .15, .065) * (.75 + .5 * ton) * (.9 + .2 * fib) * mix(vec3(1.2, 1.15, 1.), vec3(1.), ss(0., .2, sv)); // olive, paler where it sheathes the base
  vec3 st = vec3(.4, .33, .2) * (.8 + .35 * ton) * (.9 + .2 * fib); // dry straw
  vec3 col = mix(g, st, max(min(dry, 1.), ss(.78 + .15 * ton, 1., sv)));
  col *= mix(.85, 1., ss(.0, .05, Y)); // a little darker and wet at the foot (darker drew one dark mass where the stems meet)
  c = pl > .5 ? vec3(.46, .4, .33) * (.8 + .35 * ton) * (1. + .35 * (pl - 1.)) : col * (1. + .25 * (1. - ss(.0, .4, hl)));
  t = cov * ss(.0, .03, Y); h = 1.5 * (1. - min(hl, 1.)) + .3 * fib; // the foot, where every stem meets, thinned: seen from above it drew a solid dark patch
  r = .55 + .25 * min(dry, 1.); m = pl > .5 ? .95 : mix(.35, .2, min(dry, 1.)); // the plume's hairs thin as a leaf: the low sun through them`);

set('driedMud', 2, 1024, 1024, .9, .5, `
  // mud drying out on a spring's bank (js/zones/desert.js), 2 m square: shrinkage plates 10 to 20 cm across, their rims curled up and
  // paler, the cracks between them dark and open; t keeps whole plates only where a slow field says the patch reaches, so its edge is
  // broken plate by plate, the sand showing between
  vec2 p = uv * 14., ip = floor(p), fp = fract(p), cid = vec2(0.); float d1 = 9., d2 = 9.;
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) { vec2 o = vec2(float(i), float(j)), id = mod(ip + o, 14.), q = o + .15 + .7 * hr(id, 12).xy - fp; float d = dot(q, q);
    if (d < d1) { d2 = d1; d1 = d; cid = id; } else if (d < d2) d2 = d; }
  float e = sqrt(d2) - sqrt(d1), rp = hr(cid, 13).x, fine = vn(uv * 300., vec2(300.), 14), mo = vn(uv * 20., vec2(20.), 15);
  float cov = .65 * vn((cid + .5) / 14. * 3., vec2(3.), 16) + .35 * vn((cid + .5) / 14. * 7., vec2(7.), 17) + .12 * (rp - .5);
  float ck = 1. - ss(.018, .045 + .025 * rp, e), rim = 1. - ss(.04, .3, e);
  vec3 mud = mix(vec3(.5, .39, .26), vec3(.6, .48, .33), rp) * (.85 + .25 * mo) * (.9 + .2 * fine); // dried silt, a little greyer and darker than the sand round it
  c = mix(mud * (1. + .15 * rim), vec3(.15, .11, .075), ck);
  h = .9 * rim + .25 * fine - 2. * ck; r = .92; t = step(.5, cov);`);

mat('driedMud', 'driedMud', { detail: .1, fine: .003, leaf: .001 });
mat('reeds', 'reeds', { detail: .02, fine: .002, leaf: .35 });
mat('dateLeaflet', 'dateLeaflet', { detail: .02, fine: .002, leaf: .6 });
mat('dateFrond', 'dateFrond', { detail: .02, fine: .002, leaf: .6 });
mat('dateTrunk', 'dateTrunk', { detail: .2, macro: .1, fine: .003 });
