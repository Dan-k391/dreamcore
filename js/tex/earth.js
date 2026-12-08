// The oasis's own sets (js/zones/desert.js): the date palm's trunk, rammed earth, a reed mat. Imported last so no showroom station moves.
import { set, mat } from './registry.js';

set('dateTrunk', 3, 1024, 2048, .9, .4, `
  // a date palm's stem (u once round, 3 m up): clad all over in the cut-off bases of old fronds (boots), 13 round, a row every 10 cm,
  // each row turned 13/30 of a boot on the last (the leaves' spiral). The same lattice as stubH() in js/props/garden.js, whose geometry
  // carries the boots' shape (notched silhouette); this draws what they are: grey-brown weathered flanks run with fibres, their margins
  // torn into fibre; the sawn top a pale fibrous face; between them, deep down, the dark fibre mat
  const float NS = 13., SH = 13. / 30.;
  float yr = uv.y * 30., uc = uv.x * NS, bh = 0., bx = 0., by = -2., ba = 0.; vec2 bid = vec2(0.);
  for (int jj = 0; jj < 3; jj++) { float j = ceil(yr - .4) + float(jj), dy = yr - j; if (dy < -1.7) continue;
    for (int ii = -1; ii <= 1; ii++) { float i = floor(uc - j * SH + .5) + float(ii), dx = uc - j * SH - i, jm = mod(j, 30.), im = mod(i, 13.);
      float hw = .22 + .32 * clamp((dy + 1.7) / 1.7, 0., 1.), ac = 1. - dx * dx / (hw * hw); if (ac <= 0.) continue;
      float a = dy < 0. ? pow((dy + 1.7) / 1.7, .9) : max(0., 1. - dy / .4), hh = (.75 + .5 * fract((im * .6180339887 + jm * .7548776662) * 7.31)) * a * sqrt(ac);
      if (hh > bh) { bh = hh; bx = dx / hw; by = dy; ba = a; bid = vec2(im, jm); } } }
  vec4 rr = hr(bid, 3);
  float fl = vn(vec2(uv.x * 900., uv.y * 60.), vec2(900., 60.), 5), fl2 = vn(vec2(uv.x * 2600., uv.y * 150.), vec2(2600., 150.), 6);
  float cf = vn(uv * vec2(1400., 2800.), vec2(1400., 2800.), 7), cf2 = vn(uv * vec2(300., 600.), vec2(300., 600.), 4), hair = vn(vec2(uv.x * 1800. + uv.y * 400., uv.y * 300.), vec2(1800., 300.), 8);
  float gap = 1. - ss(.05, .2, bh), cut = ss(.0, .03, by) * (1. - gap), rag = ss(.72, 1., abs(bx) + .3 * (fl - .5)), wth = ss(.25, .9, rr.x);
  vec3 side = mix(vec3(.095, .07, .052), vec3(.17, .155, .14), wth) * (.82 + .3 * fl) * (.9 + .16 * fl2) * (.35 + .65 * ss(0., .8, ba)); // darker low down, where it leaves the boot below
  side = mix(side, vec3(.12, .085, .06) * (.8 + .5 * fl2), rag * .65);
  vec3 cutc = mix(vec3(.25, .205, .15), vec3(.17, .14, .1), rr.y) * (.7 + .45 * cf) * (.85 + .25 * cf2) * (1. - .4 * ss(.55, .95, abs(bx))) * (1. - .3 * ss(.12, .3, by));
  vec3 mt = vec3(.12, .085, .06) * (.55 + .8 * hair);
  c = mix(mix(side, cutc, cut), mt, gap) * (.4 + .6 * ss(.1, .85, bh)); // deep in the crevices between the boots, shade
  h = mix(mix(.6 * fl + .4 * fl2 - 1.2 * rag, .7 * cf + .4 * cf2, cut), 1. * hair - 1.5, gap); r = mix(.88, .95, cut); t = 1.;`);

set('rammedEarth', 2.4, 1024, 2048, .93, .3, `
  // rammed earth: lifts 60 cm high (the formwork's), each rammed in layers 5-20 cm thick, every one its own faint tone (sand, ochre, a
  // little grey), their boundaries ragged and wandering with small voids along them where the ram did not reach; fine gravel all through
  // and pebbles to 3 cm; over each lift line, in rough rows, the formwork's tie holes: soft conical pits of their own size and depth, some
  // plugged with a paler earth, some never there. Matte, its relief a few mm: no bands in the shading.
  float wob = .02 * (fbm(vec2(uv.x * 6., uv.y * 3.), vec2(6., 3.), 4, 2) - .5) + .006 * (vn(uv * vec2(60., 30.), vec2(60., 30.), 3) - .5);
  float y = uv.y * 2.4 + wob, L = y / .1 + .2 * sin(y * 13.09 + 1.3) + .1 * sin(y * 31.42 + .4), li = floor(L), lf = fract(L); // 24 layers a tile, of uneven thickness
  vec4 lr = hr(vec2(mod(li, 24.), 0.), 3);
  float mott = fbm(uv * vec2(10., 20.), vec2(10., 20.), 4, 7), m2 = fbm(uv * vec2(3., 6.), vec2(3., 6.), 3, 8), grain = vn(uv * 900., vec2(900.), 5);
  vec3 col = mix(vec3(.4, .34, .28), vec3(.42, .34, .25), lr.y); col = mix(col, vec3(.38, .35, .31), .5 * step(.78, lr.z)); // sand to ochre, now and then greyer
  col *= (.9 + .17 * lr.w) * (.86 + .26 * mott) * (.93 + .1 * m2) * (.93 + .12 * grain);
  vec4 g = vor(uv * 420., vec2(420.), 17, 1.); float gs = step(.4, g.z) * aa(g.x * 5.7 - (1. + 1.6 * g.w), .5); // fine gravel, 2-5 mm
  vec4 v = vor(uv * 70., vec2(70.), 21, 1.); float st = step(.72, v.z) * aa(v.x * 34. - (2. + 9. * v.w * v.w), .6); // pebbles to 3 cm
  float bd = 1. - ss(.0, .05, min(lf, 1. - lf)), vd = bd * ss(.86, .9, vn(uv * vec2(90., 380.), vec2(90., 380.), 4)); // a ragged layer line, voids along it
  float fy = fract(y / .6), ln = 1. - ss(.0, .01, min(fy, 1. - fy)); // the lift line
  float tr = floor(y / .6), cx = floor(uv.x * 3.); vec4 tq = hr(vec2(cx, mod(tr, 4.)), 9);
  vec2 tp = vec2((fract(uv.x * 3.) - .5 - .3 * (tq.x - .5)) * .8, (fy - .1 - .08 * (tq.y - .5)) * .6); float rad = .02 + .016 * tq.z, td = length(tp * vec2(1., 1.15)) / rad;
  float has = step(.18, tq.w), plug = step(.72, tq.w), pit = has * (1. - ss(.4, 1.35, td + .3 * (vn(uv * 600., vec2(600.), 12) - .5))), cone = has * max(0., 1. - td); // the tie hole: a soft cone
  col = mix(col, vec3(.33, .3, .26) * (.6 + .7 * g.w), gs * .5); col = mix(col, mix(vec3(.24, .22, .2), vec3(.45, .4, .34), v.w) * (.75 + .4 * v.y), st * .85);
  col *= (1. - .18 * vd) * (1. - .06 * ln);
  col = mix(col, plug > .5 ? vec3(.47, .4, .32) * (.9 + .2 * mott) : vec3(.1, .075, .055) * (1. + 1.5 * (1. - cone)), pit * (plug > .5 ? .8 : .9 - .3 * (1. - cone)));
  h = .7 * (mott - .5) + .3 * grain + gs * .9 + st * 1.6 * (1. - v.x * 34. / (2. + 9. * v.w * v.w)) - .6 * bd - 2.5 * vd - .8 * ln - (plug > .5 ? .5 * pit : 9. * cone) ;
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
  vec4 v = vor(uv * 40., vec2(40.), 64, 1.); float pit = step(.9, v.z) * aa(v.x * 30. - (.8 + 2.2 * v.w), .5); // pits 1-3 mm
  float cl = fbm(uv * 4., vec2(4.), 4, 66), crk = step(.62, m2) * (1. - ss(.0, .006, abs(cl - .5))); // hairline cracks where the stone is softer
  float vn1 = fbm(uv * vec2(2., 5.) + vec2(.3 * m1, 0.), vec2(2., 5.), 4, 68), vein = (1. - ss(.0, .012, abs(vn1 - .5))) * ss(.35, .65, m2); // faint veining, grey-ochre
  vec3 col = vec3(.55, .5, .42) * (.88 + .2 * m1) * (.95 + .08 * gr) * (.97 + .05 * bed) * (.96 + .06 * sp);
  col = mix(col, vec3(.44, .39, .32), .35 * ss(.55, .8, m2)); // softer patches a little darker, browner
  col = mix(col, col * vec3(.72, .7, .68), vein * .7); col *= 1. - .3 * pit - .3 * crk;
  h = .7 * (m1 - .5) + .25 * gr + .3 * (sp - .5) - 2.5 * pit - 1.2 * crk; c = col; r = .74 + .12 * m2 - .1 * pit; t = 1.;`);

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
  vec3 leaf = vec3(.12, .155, .135) * (.8 + .4 * tn) * (.86 + .28 * mot) * (.93 + .14 * fib) * mix(vec3(1.1, 1.06, .9), vec3(1.), ss(0., .25, tl)); // dusty blue-grey-green, waxy, a little warmer at the base
  leaf = mix(leaf, leaf * vec3(1.45, 1.3, .9), (1. - ss(.1, .35, hl)) * .7); // the midrib along the fold a paler, warmer line (gold in low sun)
  vec3 dry = vec3(.36, .28, .16) * (.8 + .4 * fib);
  vec3 rach = vec3(.42, .4, .24) * (.85 + .25 * fib) * mix(vec3(1.), vec3(.85, .95, .75), ss(.5, 3., X)); // the rachis: straw-yellow at the base, greener out along it
  c = sp > 1.5 ? rach : sp > .5 ? vec3(.5, .42, .22) * (.7 + .5 * tl) : mix(leaf, dry, dr);
  t = cov; h = hl + .3 * fib; r = sp > .5 ? .6 : mix(.36 + .08 * mot, .75, dr); m = sp > 1.5 ? .12 : sp > .5 ? .25 : mix(.9 - .3 * tl, .3, dr);`);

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
      if (fl) { vec2 tp = vec2(x0 + L, H); float sd = r2.w < .5 ? -1. : 1.; // the plume: a drooping panicle of fine spikelets, crisp
        vec2 p = vec2(X, Y) - tp, dr = normalize(vec2(sd * .35, 1.)), nr = vec2(dr.y, -dr.x); float a = dot(p, dr), t = a / .13;
        if (t > -.05 && t < 1.) { float b = dot(p, nr) + sd * .05 * t * t, env = .028 * sin(3.1416 * clamp(t, 0., 1.) * .9 + .2) * (.8 + .4 * r2.x);
          float f = vn(vec2(t * 18. + float(i) * 7., (b / max(env, 1e-3)) * 6. + t * 30.), vec2(4096.), 6) * (1. - ss(.6, 1., abs(b) / max(env, 1e-3)));
          float rach = 1. - ss(.0007, .0013, abs(b)), e = max(ss(.4, .47, f), rach * step(0., t)); if (e > cov) { cov = e; pl = 1.; ton = r2.x; } } } }
  } else {
    for (int i = 0; i < 90; i++) { vec4 r = hr(vec2(float(i), 1.), 3), r2 = hr(vec2(float(i), 6.), 4);
      float H = .3 + .55 * r.y, L = (r.z - .5), x0 = .36 + .28 * r.x, s = Y / H; if (s > 1. || s < 0.) continue;
      float xc = x0 + L * s * s, sl = 2. * L * s / H, w = .0042 * (.7 + .6 * r.w) * pow(1. - s, .55);
      float d = abs(X - xc) / sqrt(1. + sl * sl), e = 1. - ss(w - .0008, w + .0003, d);
      if (e > cov) { cov = e; sv = s; ton = r2.x; dry = step(.55, r2.y); hl = d / max(w, 1e-4); pl = 0.; } }
  }
  float fib = vn(vec2(X * 30., Y * 400.), vec2(30., 400.), 9);
  vec3 g = vec3(.12, .155, .07) * (.75 + .5 * ton) * (.9 + .2 * fib) * mix(vec3(1.2, 1.15, 1.), vec3(1.), ss(0., .2, sv)); // olive, paler where it sheathes the base
  vec3 st = vec3(.4, .33, .2) * (.8 + .35 * ton) * (.9 + .2 * fib); // dry straw
  vec3 col = mix(g, st, max(min(dry, 1.), ss(.78 + .15 * ton, 1., sv)));
  col *= mix(.35, 1., ss(.0, .07, Y)); // dark and wet at the foot
  c = pl > .5 ? vec3(.44, .37, .28) * (.75 + .45 * ton) : col * (1. + .25 * (1. - ss(.0, .4, hl)));
  t = cov; h = 1.5 * (1. - min(hl, 1.)) + .3 * fib; r = .55 + .25 * min(dry, 1.); m = pl > .5 ? .55 : mix(.85, .35, min(dry, 1.));`);

set('kilim', 1, 2048, 1024, .95, .2, `
  // a flat-woven wool rug, 1.6 x 2.6 m, the set once over it (uv 0-1 each way): a madder-red field of stepped lozenges in indigo, cream
  // and ochre, a cream guard, a border of running stepped triangles, a red edge; the weft packed in ribs 4 mm apart, each colour's yarn
  // dyed in lots (abrash: faint bands across), a little worn paler where it is walked
  vec2 P = vec2(uv.x * 1.6, uv.y * 2.6); float bx = min(P.x, 1.6 - P.x), by = min(P.y, 2.6 - P.y), b = min(bx, by);
  float rib = .5 + .5 * sin(P.y * 6.2832 / .004 + 1.5 * sin(P.x * 900.)), warp = .5 + .5 * sin(P.x * 6.2832 / .005), n = vn(uv * vec2(320., 520.), vec2(320., 520.), 3);
  float ab = vn(vec2(uv.y * 60., 1.), vec2(60., 4.), 5);
  vec3 red = vec3(.3, .055, .035), ind = vec3(.035, .045, .1), och = vec3(.46, .27, .07), crm = vec3(.56, .47, .34), brn = vec3(.1, .06, .035);
  vec3 col = red;
  if (b < .055) col = red * .8; else if (b < .075) col = crm; else if (b < .2) {
    float s = (bx < by ? P.y : P.x) / .13, f = abs(fract(s) - .5) * 2., yb = floor((b - .075) / .0125) * .0125 / .125; col = yb < f ? ind : och; }
  else if (b < .22) col = crm; else if (b < .245) col = brn; else {
    vec2 c = vec2(P.x - .8, mod(P.y - 1.3 + .38, .76) - .38); c = floor(c / .02) * .02 + .01; float d = abs(c.x) * 1.1 + abs(c.y);
    col = d < .05 ? ind : d < .12 ? och : d < .17 ? red : d < .24 ? crm : d < .29 ? ind : red;
    float e = abs(abs(P.x - .8) - .52) + abs(mod(P.y - 1.3, .76) - .38); if (floor(e / .02) * .02 < .06) col = och; } // half lozenges along the sides
  col *= (.9 + .2 * ab) * (.82 + .26 * rib) * (.92 + .16 * n);
  col = mix(col, col * 1.2 + .03, .35 * (1. - ss(.1, .5, abs(P.x - .8))) * ss(.3, 1., min(by, 1.)) * .5); // worn a little paler down the middle
  c = col; h = .9 * rib + .4 * warp + .4 * n - 1.5 * ss(.05, .055, b) * (1. - ss(.055, .06, b)); r = .96; t = 1.;`);

set('loomCotton', .5, 1024, 1024, .9, .3, `
  // a coarse loom-woven cotton for cushions and a mattress: natural undyed ground, plain weave of slubbed yarns (about 1.2 mm), a band of
  // indigo pinstripes and a thin ochre stripe every 25 cm along u
  float x = uv.x * .5, y = uv.y * .5, wx = sin(x * 6.2832 / .0012), wy = sin(y * 6.2832 / .0012), cell = sign(wx * wy);
  float sl = vn(vec2(uv.x * 4., uv.y * 300.), vec2(4., 300.), 3), sl2 = vn(vec2(uv.x * 300., uv.y * 4.), vec2(300., 4.), 4), n = vn(uv * 120., vec2(120.), 6);
  float f = fract(x / .25) * .25, pin = step(abs(f - .1), .018) * step(.007, abs(f - .1)) * (1. - step(.012, abs(abs(f - .1) - .013))), oc = 1. - step(.004, abs(f - .2));
  vec3 col = vec3(.6, .54, .43) * (.86 + .22 * mix(sl, sl2, .5 + .5 * cell)) * (.94 + .1 * n);
  col = mix(col, vec3(.05, .07, .16), pin * .9); col = mix(col, vec3(.42, .25, .07), oc * .9);
  c = col * (.9 + .1 * cell); h = .7 * cell + .8 * mix(sl, sl2, .5 + .5 * cell) + .3 * n; r = .92; t = 1.;`);

mat('kilim', 'kilim', { fine: .003, macro: .04 });
mat('loomCotton', 'loomCotton', { fine: .002, macro: .05, sheen: .25 });
mat('reeds', 'reeds', { detail: .02, fine: .002, leaf: .35 });
mat('dateFrond', 'dateFrond', { detail: .02, fine: .002, leaf: .6 });
mat('dateTrunk', 'dateTrunk', { detail: .2, macro: .1, fine: .003 });
mat('rammedEarth', 'rammedEarth', { detail: .3, macro: .12, dirt: .5, dirtCol: [.5, .4, .3], fine: .002 });
mat('reedMat', 'reedMat', { detail: .1, macro: .05, fine: .002 });
mat('flagstone', 'flagstone', { detail: .3, macro: .08, dirt: .4, dirtCol: [.6, .54, .44], wear: .5, edgeCol: [.86, .8, .7], fine: .002 });
