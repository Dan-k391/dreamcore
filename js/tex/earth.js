// The oasis's own sets (js/zones/desert.js): the date palm's trunk, rammed earth, a reed mat. Imported last so no showroom station moves.
import { set, mat } from './registry.js';

set('dateTrunk', 3, 1024, 2048, .9, .4, `
  // a date palm's stem between its boots, 3 m of it (u: once round): the coarse brown fibre (the leaf sheaths' netting) wrapped round it in
  // two crossing slants, matted, torn in places to the darker stem beneath; the boots themselves are geometry (datePalms, js/props/garden.js)
  float a1 = ridged(vec2(uv.x * 60. + uv.y * 90., uv.y * 12.), vec2(60., 12.), 3, 7), a2 = ridged(vec2(uv.x * 60. - uv.y * 90., uv.y * 12. + 3.), vec2(60., 12.), 3, 8);
  float hair = vn(vec2(uv.x * 700., uv.y * 140.), vec2(700., 140.), 9), mat = fbm(uv * vec2(9., 20.), vec2(9., 20.), 4, 10), torn = ss(.62, .72, fbm(uv * vec2(4., 10.), vec2(4., 10.), 3, 11));
  float fib = max(a1, a2) * (1. - torn);
  h = 2.5 * fib + .8 * hair + 1.2 * (mat - .5) - 2. * torn;
  vec3 col = mix(vec3(.13, .095, .065), vec3(.27, .2, .14), fib * (.7 + .5 * hair)) * (.78 + .45 * mat);
  c = mix(col, vec3(.09, .07, .055) * (.8 + .4 * hair), torn * .8); r = .9; t = 1.;`);

set('dateBoot', .25, 512, 512, .85, .35, `
  // a cut frond base (a boot) on a date palm's stem (bootG() in js/props/garden.js maps each boot onto a third of u): v below .8 its
  // sheath, grey-brown, bleached paler where the weather has had it longest, run with long fibres, its margins torn into fibre; above,
  // the sawn top: the frond's cut end, pale grey-tan, full of fibre ends, weathered darker at its rim
  float cut = ss(.79, .81, uv.y), fl = vn(vec2(uv.x * 160., uv.y * 6.), vec2(160., 6.), 3), fs = ridged(vec2(uv.x * 90., uv.y * 3.), vec2(90., 3.), 3, 4);
  float bl = fbm(uv * vec2(6., 4.), vec2(6., 4.), 4, 5), ed = abs(fract(uv.x * 3.) * 2. - 1.), rag = ss(.62, .95, ed + .25 * (fl - .5));
  vec4 v = vor(uv * vec2(70., 70.), vec2(70.), 6, 1.); float dot0 = 1. - ss(.15, .35, v.x);
  vec3 sh = mix(vec3(.17, .13, .095), vec3(.31, .29, .26), ss(.3, .8, bl) * ss(.1, .75, uv.y)) * (.62 + .6 * fl) * (.7 + .5 * fs) * (.7 + .3 * ss(0., .5, uv.y)); // darker down in the crevice under the next boot
  sh = mix(sh, vec3(.12, .09, .07) * (.8 + .4 * fl), rag * .7);
  float cf = vn(vec2(uv.x * 220., uv.y * 220.), vec2(220.), 7); vec3 ct = vec3(.24, .18, .12) * (.75 + .4 * bl) * (.8 + .4 * cf) * (1. - .1 * dot0 * v.w); // the cut: dark fibre ends, no pale face ct = mix(ct, sh * .8, ss(.86, .8, uv.y) * .6);
  c = mix(sh, ct, cut); h = mix(2. * fs + 1.2 * fl - 2.5 * rag, .6 * cf + .5 * bl - .2 * dot0, cut); r = mix(.82, .92, cut); t = 1.;`);

set('rammedEarth', 2.4, 1024, 2048, .93, .3, `
  // rammed earth: lifts 60 cm high (the formwork's height), each rammed in six nearly level layers of 8-15 cm that differ only a little in
  // tone (sand, ochre, a little grey), a fine lift line where the next was rammed on (a slight lip), a row of small tie holes over each
  // line, fine gravel bedded all through and the odd pebble, the softer layers a few mm washed back. Matte.
  const float P = 6.2832; float y = uv.y * 4., lift = floor(y), fy = fract(y); // four lifts in the set's 2.4 m
  float lay = fy * 6. + .06 * sin(uv.x * P * 3. + lift * 1.7) + .08 * (fbm(vec2(uv.x * 8., lift * 3.), vec2(8., 4096.), 3, 2) - .5);
  float li = floor(lay) + lift * 6., lf = fract(lay); vec4 lr = hr(vec2(mod(li, 24.), 0.), 3);
  float soft = step(.65, lr.x), mott = fbm(uv * vec2(8., 16.), vec2(8., 16.), 4, 7), grain = vn(uv * 900., vec2(900.), 5);
  vec3 col = mix(vec3(.4, .325, .245), vec3(.45, .335, .215), lr.y); col = mix(col, vec3(.37, .335, .3), .35 * step(.75, lr.z)); // sand to ochre, a grey layer now and then
  col *= (.9 + .17 * lr.w) * (.88 + .24 * mott) * (.92 + .14 * grain);
  vec4 g = vor(uv * 380., vec2(380.), 17, 1.); float gs = step(.45, g.z) * aa(g.x * 6.3 - (1. + 1.5 * g.w), .5); // fine gravel, 2-5 mm
  vec4 v = vor(uv * 60., vec2(60.), 21, 1.); float st = step(.83, v.z) * aa(v.x * 40. - (3. + 6. * v.w), .6); // the odd pebble to 2 cm
  float ln = 1. - ss(.0, .012, min(fy, 1. - fy)), lip = ss(.0, .02, fy) * (1. - ss(.02, .06, fy));
  vec2 tp = vec2(fract(uv.x * 3.) - .5, (fy - .12) * .6 / .8) * vec2(.8, .8); float tie = 1. - ss(.011, .016, length(tp)); // a tie hole every 80 cm, 12% up each lift
  h = -1.2 * soft * (.5 + .5 * sin(lf * 3.1416)) + .8 * (mott - .5) + .4 * grain + gs * 1.2 + st * 2. * (1. - v.x * 40. / (3. + 6. * v.w)) - 2. * ln + .8 * lip - 6. * tie;
  col = mix(col, vec3(.44, .39, .33) * (.6 + .8 * g.w), gs * .7); col = mix(col, vec3(.4, .36, .31) * (.7 + .6 * v.w), st * .85);
  col *= (1. - .1 * ln) * (1. - .05 * soft); col = mix(col, vec3(.08, .06, .05), tie);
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
  t = cov; h = hl + .3 * fib; r = sp > .5 ? .6 : mix(.46 + .08 * mot, .75, dr); m = sp > 1.5 ? .12 : sp > .5 ? .25 : mix(.9 - .3 * tl, .3, dr);`);

set('reeds', 1, 1024, 512, .6, .05, `
  // the cards of a clump at the water (spring() in js/props/garden.js): the left half a reed clump, tall straight blades, a few stems
  // carrying a loose tan plume; the right half a tuft of coarse grass, shorter, arching, drier. Each half its own card (X across it, Y up).
  // Blades olive green, paler at the base, their tips dried tan; one in four dry straw. t the cut-out, m how thin (mat.js leaf).
  float hf = step(.5, uv.x), X = fract(uv.x * 2.), Y = uv.y, cov = 0., sv = 0., ton = .5, dry = 0., hl = 1., pl = 0.;
  for (int i = 0; i < 60; i++) { vec4 r = hr(vec2(float(i), hf), 3), r2 = hr(vec2(float(i), hf + 5.), 4);
    float H = hf < .5 ? .5 + .45 * r.y : .3 + .55 * r.y, L = (r.z - .5) * (hf < .5 ? .8 : 1.), x0 = .36 + .28 * r.x;
    bool fl = hf < .5 && r2.z > .88; if (fl) H = min(H + .12, .88); // a flowering stem: thin, its plume above
    if (fl) { vec2 pp = vec2(X - (x0 + L), Y - H - .055) / vec2(.03, .07); float pd = dot(pp, pp);
      if (pd < 1.) { float f = vn(vec2(X * 500., Y * 90.), vec2(500., 90.), 6) * (1. - pd); float e = ss(.18, .26, f); if (e > cov) { cov = e; pl = 1.; ton = r2.x; } } }
    float s = Y / H; if (s > 1. || s < 0.) continue;
    float xc = x0 + L * s * s, sl = 2. * L * s / H, w = (hf < .5 ? .0075 : .0055) * (.7 + .6 * r.w) * pow(1. - s, .55) * (fl ? .5 : 1.);
    float d = abs(X - xc) / sqrt(1. + sl * sl), e = 1. - ss(w - .0012, w + .0005, d);
    if (e > cov) { cov = e; sv = s; ton = r2.x; dry = step(hf < .5 ? .78 : .55, r2.y); hl = d / max(w, 1e-4); pl = 0.; }
  }
  float fib = vn(vec2(X * 30., Y * 400.), vec2(30., 400.), 9);
  vec3 g = vec3(.12, .15, .075) * (.75 + .5 * ton) * (.9 + .2 * fib) * mix(vec3(1.25, 1.2, 1.05), vec3(1.), ss(0., .2, sv)); // olive, paler where it sheathes the base
  vec3 st = vec3(.37, .3, .18) * (.8 + .35 * ton) * (.9 + .2 * fib); // dry straw
  vec3 col = mix(g, st, max(dry, ss(.72 + .2 * ton, .97, sv)));
  c = pl > .5 ? vec3(.3, .23, .16) * (.8 + .4 * ton) : col * (1. + .25 * (1. - ss(.0, .4, hl)));
  t = cov; h = 1.5 * (1. - hl) + .3 * fib; r = .62 + .2 * dry; m = pl > .5 ? .5 : mix(.85, .35, dry);`);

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
mat('dateFrond', 'dateFrond', { detail: .02, fine: .002, leaf: .35 });
mat('dateBoot', 'dateBoot', { detail: .2, macro: .08, fine: .002 });
mat('dateTrunk', 'dateTrunk', { detail: .2, macro: .1, fine: .003 });
mat('rammedEarth', 'rammedEarth', { detail: .3, macro: .12, dirt: .5, dirtCol: [.5, .4, .3], fine: .002 });
mat('reedMat', 'reedMat', { detail: .1, macro: .05, fine: .002 });
mat('flagstone', 'flagstone', { detail: .3, macro: .08, dirt: .4, dirtCol: [.6, .54, .44], wear: .5, edgeCol: [.86, .8, .7], fine: .002 });
