// Pure oasis terrain math shared by the builder and its startup worker.
function terrainModel(WY) {
  const PI = Math.PI, AX = 0, F0 = -2401.2, DL = -14; // local z 0; the lift's doorway plane (local z), 25 m from the water's near shore
  const PCZ = 18.5, PA = 12, PB = 7.5, RJ = 226, WRAP = 150; // the pool's middle (local z) and half axes; where the far mesh takes over; the walk's reach
  const hs = (x, y) => { const v = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return v - Math.floor(v); };
  const HASH_R = 128, HASH_W = 2 * HASH_R;
  // The terrain bake revisits these lattice points through many noise scales. Keep the hash doubles and the interpolation order.
  let hashes = new Float64Array(HASH_W * HASH_W);
  for (let y = -HASH_R; y < HASH_R; y++) for (let x = -HASH_R; x < HASH_R; x++) hashes[(y + HASH_R) * HASH_W + x + HASH_R] = hs(x, y);
  const vn = (x, y) => { const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, u = f * f * (3 - 2 * f), w = g * g * (3 - 2 * g);
    if (hashes && i >= -HASH_R && i < HASH_R - 1 && j >= -HASH_R && j < HASH_R - 1) { const a = (j + HASH_R) * HASH_W + i + HASH_R;
      return (hashes[a] * (1 - u) + hashes[a + 1] * u) * (1 - w) + (hashes[a + HASH_W] * (1 - u) + hashes[a + HASH_W + 1] * u) * w; }
    return (hs(i, j) * (1 - u) + hs(i + 1, j) * u) * (1 - w) + (hs(i, j + 1) * (1 - u) + hs(i + 1, j + 1) * u) * w; };
  const sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  // a dune across the wind, t in periods of about P metres: a long windward slope to a knife-edge crest, then a slip face of slope k (the angle
  // of repose, tan .65, less where it lies on a swell's lee, so the two never sum past it) easing into its toe; H its height
  // The two sides meet in a smooth minimum over a metre or two: a crest sharp at ten metres, soft-edged at one (a knife edge drew the lit
  // rim as a dashed line in the shadow map, and far off every crest as a thin hard bright line)
  // rb (the far ranges): the windward back rounded, eased in at its toe and flattening to the brink (an S, not a ramp: a ramp drew every far
  // crest as a pointed triangle against the sky)
  const S3 = t => t * t * (3 - 2 * t);
  let RRf = 0; // set only while the far mesh is built (below): its crests rounded over its ring step
  const dune = (t, H, P, k = .65, rb = 0) => { if (!(H > 0)) return 0; H = Math.min(H, .45 * P * k); const s = (t - Math.floor(t)) * P, Ls = H / k, Lw = P - Ls, u = (P - s) / Ls;
    const a = rb ? H * ((1 - rb) * s / Lw + rb * S3(s / Lw)) : H * (s / Lw) ** 1.1, b = H * (u < .15 ? u * u / .3 : u - .075) / .925, r = Math.max(Math.min(1.1, .45 * H), Math.min(RRf, .5 * H)) + 1e-6, q = Math.max(r - Math.abs(a - b), 0) / r;
    return Math.min(a, b) - r * q * q / 4; };
  const fb = (x, y) => .62 * vn(x, y) + .38 * vn(2.1 * x + 13.7, 2.1 * y + 5.3);
  // the open desert: broad swells 100 to 200 m apart and 3 to 8 m high, soft, a little steeper downwind, carrying dunes 20 to 40 m apart and 1
  // to 3 m high, the wind (toward +WU) from the sun's side so every crest splits into a lit windward face and a slip face in shade. Two families
  // of slightly different spacing and heading, the higher of the two kept: where they cross the crests fork and join; their phase warped by
  // slow noise so no crest runs straight, their height by more so crests fade out into flat firm pans
  const WU = [.88, -.47];
  // each family's phase (in periods), warped; the slip face's slope divided by how much the warp crowds the crests there, so it stays at k
  // the period itself stretched and squeezed by a quarter over a couple of hundred metres, so neighbouring crests never run at one spacing
  // each family's heading itself swinging by up to 25 degrees over a few hundred metres, and the second family's 50 degrees off the first's,
  // so their slip faces never stack into parallel bands
  const hd = (x, zl, a0, s, k) => { const a = a0 + .9 * (fb(x / s + k, zl / s + 2 * k) - .5); return x * Math.cos(a) - zl * Math.sin(a); };
  // Rebuilt (round 14): the dunes were 1 to 2.5 m steps 27 m apart on 6 m swells, their windward sides 3 degrees: from afar flat benches
  // with a ruler-edged step at each lip (a staircase). Now they are the form: 55 and 75 m apart, 2.5 to 10 m high, so a windward face
  // climbs at 8 to 14 degrees to the crest and drops at repose; the swells only a low roll under them, the height mask never to nothing.
  const PA1 = 55, PB1 = 75;
  const pa = (x, zl) => hd(x, zl, .49, 520, 3) / PA1 * (1 + .45 * (fb(x / 230 + 9, zl / 230 + 4) - .5)) + 1.5 * (fb(x / 170 + 4, zl / 170 + 2) - .5) + .5 * (fb(x / 75 + 1, zl / 75 + 9) - .5); // no warp finer than this: its crowding changes fast and tipped the slip faces' toes past 45 degrees
  const pb = (x, zl) => hd(x, zl, -.38, 430, 7) / PB1 + 1.3 * (fb(x / 190 + 6, zl / 190 + 7) - .5) + .45 * (fb(x / 70 + 8, zl / 70 + 3) - .5) + .37;
  const swell = (x, zl) => { const ps = (x * WU[0] + zl * WU[1]) / 260 + .9 * (fb(x / 330 + 3, zl / 330 + 1) - .5) + 2.5, ts = ps - Math.floor(ps);
    const c = -x * WU[1] + zl * WU[0], p = ts < .65 ? S3(ts / .65) : S3((1 - ts) / .35), v = .5 * (fb(c / 24 + 5, ps * .7 + 1) - .5) + .25 * (vn(c / 9 + 2, ps * 1.3 + 4) - .5);
    return (1.5 + 2.5 * fb(x / 450 + 7, zl / 450 + 2)) * p * (1 + v * p); }; // the crest rising and falling along its length (level, 21 m of it seen side-on read as a table top)
  // Round 15, for openness: within about 70 m of the door and the pool (hm) every dune a low one, 1 to 3 m, so the eye runs out over them to
  // the horizon; past it the dunes 2 to 5 m, and only in scattered patches (tall) rising to 8 to 10 m, landmarks with open sand between
  const hm = (x, zl) => (.75 + .7 * sm(70, 170, Math.hypot(x, zl - Math.min(Math.max(zl, DL), PCZ)))) * (.45 + .55 * sm(.32, .62, fb(x / 85 + 21, zl / 85 + 13))) + .4 * Math.exp(-((Math.atan2(x - 20, zl - PCZ) / .5) ** 2)) * sm(35, 70, Math.hypot(x, zl - PCZ)); // and behind the pool, left of the axis, seen from the door, a backdrop of a few lit crests
  function sea1(x, zl, m = 1) {
    const sw = m * swell(x, zl), lee = (swell(x - WU[0], zl - WU[1]) - swell(x + WU[0], zl + WU[1])) / 2, k = Math.max(.42, .62 - Math.max(lee, 0));
    const A = pa(x, zl), B = pb(x, zl), ga = Math.hypot(pa(x + .5, zl) - pa(x - .5, zl), pa(x, zl + .5) - pa(x, zl - .5)) * PA1, gb = Math.hypot(pb(x + .5, zl) - pb(x - .5, zl), pb(x, zl + .5) - pb(x, zl - .5)) * PB1;
    const c = -x * WU[1] + zl * WU[0], tg = 1 + .12 * (fb(c / 9 + A * .3, A * .5 + 3) - .5) + .05 * (vn(c / 3.5, A * .8) - .5); // avalanche tongues: the slip face's slope wandering along the crest (slowly: on a 10 m face a fast wander tipped the toe past 45 degrees)
    const ca = .6 + .8 * fb(c / 40 + 3 * Math.floor(A), Math.floor(A) * 1.7 + 2), cb = .6 + .8 * fb(c / 50 + 5 * Math.floor(B), Math.floor(B) * 2.3 + 6); // each crest rising and falling along its length
    const tall = sm(.52, .74, fb(x / 240 + 11, zl / 240 + 3)) * sm(.25, .6, ca - .6) * sm(90, 150, Math.hypot(x, zl - PCZ)); // the landmarks: a patch of the noise, and only where the crest itself is high
    // a dune under about a metre tapering out along its crest, so its lee face is a short curved crescent, not a long straight strip (edge-on a seam)
    // the tall ones eased toward 10 m, never cut there (a hard cap ran a crest level for tens of metres: a table top with a hard rim)
    const cap = h => h < 6 ? h : 6 + 4 * Math.tanh((h - 6) / 4);
    const tp = (H, F) => { const e = sm(.3, .7, vn(c / 11 + 3.1 * F, 2.3 * F + .5)); return H * (e + (1 - e) * sm(.7, 1.4, H)); };
    return sw + Math.max(dune(A, tp(m * cap(ca * (2.2 + 3 * fb(x / 160 + 5, zl / 160 + 2)) * (.6 + .4 * sm(.2, .6, fb(x / 90 + 2, zl / 90 + 7))) * (1 + 1.6 * tall)), Math.floor(A)), PA1, k * tg / ga),
      dune(B, tp(m * cb * (1.2 + 2.6 * fb(x / 180 + 6, zl / 180 + 8)) * (.4 + .6 * sm(.25, .65, fb(x / 110 + 9, zl / 110 + 1))), Math.floor(B) + 40), PB1, k * tg / gb)); // the second family lower: smaller dunes crossing the first's troughs
  }
  const sea = (x, zl, m = 1) => m * sea1(x, zl, hm(x, zl)); // m: the whole form scaled (near the pool a gentle roll, not little steps)
  // the pool's outline, metres from its edge (under 0 inside): an oval about 24 x 15 m, its shore wandering a little
  const edge = (x, zl) => { const u = x / PA, w = (zl - PCZ) / PB, q = Math.hypot(u, w), a = Math.atan2(u, w); if (q < 1e-6) return -PB;
    const qq = q / (1 + .045 * Math.sin(2 * a + 1.9) + .03 * Math.sin(3 * a - .4) + .02 * Math.sin(5 * a + 2.2) + .026 * Math.sin(9 * a + .8) + .016 * Math.sin(6 * a + 2.6)); // and small bays and points
    return (qq - 1) * q / Math.max(Math.hypot(u / PA, w / PB), 1e-9); }; // (a floor of 1e-3 read the shore 1.3 m off within 10 cm of the middle: a needle of sand at the deepest point)
  let NZ = PCZ - PB; while (edge(0, NZ - .01) < 0) NZ -= .01; while (edge(0, NZ) > 0) NZ += .01; // the near shore on the axis
  const ang = a => Math.atan2(Math.sin(a), Math.cos(a));
  // the landmark framing the first view: one dune behind and left of the oasis seen from the door, its crest across the wind bending
  // downwind at its horns and wandering in height, a long windward face lit toward the door, a slip face at repose behind
  const LM = [55, 50, 8, 40];
  function land(x, zl) { const dx = x - LM[0], dz = zl - LM[1], u = dx * WU[0] + dz * WU[1], v = -dx * WU[1] + dz * WU[0];
    if (Math.abs(v) > 2.4 * LM[3] || u < -70 || u > 60) return 0; // (beyond its reach: most of the sand, skipped cheaply)
    const H = LM[2] * Math.exp(-((v / LM[3]) ** 2)) * (1 + .3 * (vn(v / 14 + 3, 1.7) - .5)) * sm(30, 52, Math.hypot(x, zl - PCZ)); if (H < .05) return 0;
    const s = u - .005 * v * v - 3 * (vn(v / 18 + 8, 4.1) - .5), Lw = H / .17, a = H * Math.max(0, 1 + s / Lw) ** 1.3, b = H - .54 * s, r = Math.min(1.1, .45 * H), q = Math.max(r - Math.abs(a - b), 0) / r;
    return Math.max(0, Math.min(a, b) - r * q * q / 4); }
  const BD = 1.6; // the pool's depth at its middle: wadeable but for its middle (player.js FLOAT), as the cenote's lagoon
  function ground0(x, zl) {
    const r = Math.hypot(x, zl - PCZ);
    let h = .08 + .1 * (vn(x / 7 + 3, zl / 7) - .5) + .05 * (vn(x / 2.5, zl / 2.5 + 7) - .5);
    if (r > 16) { const th = r < 170 ? Math.atan2(x, zl - PCZ) : 0;
      const lane = r < 85 ? Math.exp(-((ang(th - PI) / .55) ** 2)) * (1 - sm(40, 85, r)) : 0;
      const back = r < 170 ? Math.exp(-((ang(th) / .9) ** 2)) * sm(30, 70, r) * (1 - sm(120, 170, r)) : 0;
      h += 1.4 * sm(16, 50, r) + 1.8 * Math.exp(-((x / 13) ** 2 + ((zl - DL) / 15) ** 2)) * sm(16, 26, r);
      h = Math.max(h + (r > 18 ? sea(x, zl, sm(18, 60, r) * (1 - .55 * lane) * (1 - .25 * back)) : 0), h + land(x, zl)); }
    // With the maximum shore warp (1.137), r >= 21 implies edge >= (21 / (12 * 1.137) - 1) * 7.5 > 3.6.
    if (r >= 21) return h;
    // the pool: a sand beach shelving evenly to BD m at the middle (u metres in from the shore, PB at most), leaving the water's plane at a slope
    // of .15 (level there, the water cut the 0.5 m facets into a jagged polygon) and levelling out at the middle (no crease along its long axis)
    const d = edge(x, zl), u = Math.min(-d, PB), sh = d >= 0 ? WY + .16 * (1 - (1 - Math.min(d / 1.8, 1)) ** 2) : WY - u * (.15 + u * (3 * BD / PB ** 2 - .3 / PB - u * (2 * BD - .15 * PB) / PB ** 3)), k = sm(1.4, 3.6, d);
    return sh * (1 - k) + h * k;
  }
  const STARS = [[-1.05, 2500, 105, 560], [.42, 2900, 80, 470], [2.5, 2300, 90, 520]].map(([a, d, H, R]) => [a, d * Math.sin(a), d * Math.cos(a), H, R]); // bearing from the pool (0 ahead), centre, height, reach
  const big = (x, zl, r) => { const w = 1.3 * (fb(x / 900 + 7, zl / 900) - .5) + .7 * (fb(x / 260 + 2, zl / 260 + 6) - .5);
    let h = (r > RJ ? dune((x * .88 - zl * .47) / 420 + w + .3 + .3 * (fb(x / 110 + 1, zl / 110 + 3) - .5), (10 + 16 * fb(x / 700, zl / 700 + 5)) * (.55 + .9 * fb(x / 170 + 4, zl / 170 + 8)), 420, .6, .8) * sm(.28, .6, fb(x / 450 + 3, zl / 450 + 9)) * sm(RJ, RJ + 280, r) : 0)
      + (r > 700 ? dune((x * .93 - zl * .37) / 1100 + .8 * w + .6 + .2 * (fb(x / 240 + 5, zl / 240 + 1) - .5), (18 + 26 * fb(x / 1600 + 9, zl / 1600)) * (.6 + .8 * fb(x / 380 + 2, zl / 380 + 6)), 1100, .55, .8) * sm(700, 1600, r) * sm(.25, .6, vn(x / 2100 + 1, zl / 2100 + 4)) : 0);
    h += dune((x * .9 - zl * .43) / 190 + .8 * w + .2 * (fb(x / 80 + 3, zl / 80 + 7) - .5), (4 + 7 * fb(x / 300 + 2, zl / 300 + 4)) * (.6 + .8 * fb(zl / 60 + 2 * x / 190, x / 260 + 5)), 190, .6, .8) * sm(RJ - 10, RJ + 170, r) * sm(.3, .62, fb(x / 350 + 8, zl / 350 + 2)); // a middle range 190 m apart, so ridge stands behind ridge from the walk's rim to the great ranges
    for (const [a, X, Z, H, R] of STARS) { const dx = x - X, dz = zl - PCZ - Z, q = Math.hypot(dx, dz) / R; // three arms, concave flanks
      if (q < 1.2) { const u = Math.max(0, 1 - q * (1 + .6 * (1 - Math.abs(Math.cos(1.5 * Math.atan2(dx, dz) + a)) ** 3))); h += H * (.65 * S3(u) + .35 * u ** 1.9); } } // the summit rounded (the bare cone stood on the skyline as a rocky pinnacle)
    return h; };

  const radii = gr => { const out = [RJ - 4]; for (let s = RJ - 1.5; s < 3600; s = s * gr + .3) out.push(s); out.push(3600); return out; };
  const TS = 48;
  const tileDistance = (ti, tk) => { const x0 = ti * TS, z0 = PCZ + tk * TS; return Math.hypot(Math.max(x0, -x0 - TS, 0), Math.max(z0 - PCZ, PCZ - z0 - TS, 0)); };
  const stepAt = (ti, tk) => { const dmin = tileDistance(ti, tk); return dmin > RJ ? 0 : dmin > 110 ? 1.5 : dmin > 55 ? 1 : .5; };
  return { radii, TS, tileDistance, stepAt, PI, AX, F0, DL, PCZ, PA, PB, RJ, WRAP, vn, sm, dune, fb, WU, ground0, edge, NZ, big, setRounding: v => { RRf = v; }, releaseHashes: () => { hashes = null; } };
}
// Each job returns transferable, independent grids. These are the same
// samples as the synchronous builders, including the border used for normals.
function terrainWork(WY, model, job = {}) {
  const t = model(WY), { PCZ, ground0, big, setRounding } = t;
  if (job.kind === 'arcade') {
    const { OX, OZ, CZ, GR } = job, GN = 2 * GR + 1, g0c = ground0(OX, CZ + OZ);
    const GA = new Float32Array(GN * GN), GB = new Float32Array(GN * GN);
    for (let i = 0; i < GN; i++) for (let k = 0; k < GN; k++) { const ox = k - GR + OX, oz = CZ + i - GR + OZ;
      GA[i * GN + k] = ground0(ox, oz) - g0c; GB[i * GN + k] = big(ox, oz, Math.hypot(ox, oz - PCZ)); }
    return [GA, GB];
  }
  if (job.kind === 'shade') {
    const { SG, GS } = job, GN = 2 * SG / GS + 1, H = new Float32Array(GN * GN);
    for (let i = 0; i < GN; i++) for (let k = 0; k < GN; k++) { const x = -SG + k * GS, zl = PCZ - SG + i * GS, r = Math.hypot(x, zl - PCZ);
      H[i * GN + k] = ground0(x, zl) + (r > t.RJ - 10 ? big(x, zl, r) : 0); }
    return [H];
  }
  if (job.kind === 'tiles') {
    const tiles = [];
    for (let ti = -5; ti < 5; ti++) for (let tk = -5; tk < 5; tk++) {
      const st = t.stepAt(ti, tk); if (!st) continue;
      const x0 = ti * t.TS, z0 = PCZ + tk * t.TS, N = Math.round(t.TS / st) + 3, hg = new Float32Array(N * N);
      for (let i = 0; i < N; i++) for (let k = 0; k < N; k++) hg[i * N + k] = ground0(x0 + (k - 1) * st, z0 + (i - 1) * st);
      tiles.push(hg);
    }
    return tiles;
  }
  const rings = [];
  for (const [NA, gr] of [[1536, 1.013], [512, 1.035]]) { const radii = t.radii(gr);
    const h = new Float64Array(radii.length * NA);
    radii.forEach((s, r) => { for (let i = 0; i < NA; i++) { const a = 2 * Math.PI * i / NA, x = s * Math.sin(a), zl = PCZ + s * Math.cos(a); setRounding(1.4 * (s * (gr - 1) + .3)); h[r * NA + i] = ground0(x, zl) + big(x, zl, s); setRounding(0); } });
    rings.push(h);
  }
  return rings;
}
// Start while the other places are built. A blocked or failed worker returns null and the
// exact same work is done synchronously at the consumer.
function startTerrainJob(WY, job, started) {
  if (typeof Worker === 'undefined') return;
  let url, worker;
  try {
    url = URL.createObjectURL(new Blob([`onmessage = e => { postMessage(null); const r = (${terrainWork})(e.data.WY, (${terrainModel}), e.data.job); postMessage(r, r.map(a => a.buffer)); };`], { type: 'text/javascript' }));
    worker = new Worker(url);
    return new Promise(resolve => {
      let done = false; const finish = value => { if (done) return; done = true; clearTimeout(timer); worker.terminate(); resolve(value); };
      const timer = setTimeout(() => finish(null), 30000);
      worker.onmessage = e => e.data === null ? started() : finish(e.data); worker.onerror = e => { e.preventDefault(); finish(null); }; worker.onmessageerror = () => finish(null);
      try { worker.postMessage({ WY, job }); } catch { finish(null); }
    });
  } catch { worker?.terminate(); } finally { if (url) URL.revokeObjectURL(url); }
}
export { terrainModel, terrainWork, startTerrainJob };
