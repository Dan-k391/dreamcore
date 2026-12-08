// Ghosting of the temporal pass (js/taa.js) on things that move or change on their own: node tools/ghost.mjs [--port 8200] [--only a,b] [--size 1280x720] [--strip dir] [--json f]
// Each case is a scripted motion stepped with time held (dev.hold, dev.step(1)), recorded twice from the same start: the pass off, then on
// (after 40 frames standing to settle it). Per case, over the moving region (pixels where the pass-off frame differs from the one before
// by more than 3 of 255 in luma; the whole frame when nothing moves, as in the still control):
//  err / p99: the mean and 99th percentile |on - off| (luma) there; trail: the mean |on - off| in pixels that moved in the last 4 frames
//  but are still now (what a moving thing has just left: its ghost); sharp: the mean |Laplacian| there, on over off (blur is under 1).
// A moving thing drawn right has err near the still control's, trail no higher, sharp near 1. Grain is off (dev.look), as crawl.mjs.
// --strip dir: 8 consecutive frames of the moving region (the largest from frame `strip` of the case), 3x nearest, pass off above on.
import { execFileSync } from 'node:child_process';
import { writeFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const argv = process.argv.slice(2), arg = (k, d) => { const i = argv.indexOf('--' + k); return i < 0 ? d : argv[i + 1]; };
const port = arg('port', '8200'), strip = arg('strip', ''), [W, H] = arg('size', '1280x720').split('x').map(Number);
// [x, z, yaw, pitch], frames, strip start, and the script: s(k) before frame k's step (k from 0); setup before the settle
const cases = {
  'a-door': { at: [3.1, 27.6, -1.5708, -.05], n: 110, st: 18, door: [5.1, 27.6], s: (k, c) => { if (k === 0) c.d.to = 1; if (k === 58) c.d.to = 0; } },
  'b-door-strafe': { at: [3.1, 26.6, -1.5708, -.05], n: 60, st: 18, door: [5.1, 27.6], s: (k, c) => { if (k === 0) { c.d.to = 1; dev.key('KeyD', true); } if (k === 59) dev.key('KeyD', false); } },
  'c-lift-lobby': { at: [360.2, 301, -1.5708, 0], n: 150, st: 20, s: (k, c) => { if (k === 0) c.lift.want = 1; if (k === 80) c.lift.want = 0; } },
  'c-lift-cabin': { at: [420, 301.4, 0, 0], n: 150, st: 20, s: (k, c) => { if (k === 0) c.lift.want = 1; if (k === 80) c.lift.want = 0; } },
  'd-lido-float': { at: [-1366, -1381, 1.86, -.1], n: 90, st: 10, s: (k, c) => { if (k === 0) c.push(); } },
  'e-gallery-wade': { at: [23.2, 17.5, 3.14159, -.15], n: 50, st: 20, s: k => { if (k === 0) dev.key('KeyW', true); if (k === 49) dev.key('KeyW', false); } },
  'e-gallery-still': { at: [23.2, 17.5, 3.14159, -.15], n: 60, st: 10, pre: 50, s: () => {} },
  'e-cenote-wade': { at: [-1997, 2014, 3.14159, -.15], n: 50, st: 20, s: k => { if (k === 0) dev.key('KeyW', true); if (k === 49) dev.key('KeyW', false); } },
  'e-cenote-still': { at: [-1997, 2014, 3.14159, -.15], n: 60, st: 10, pre: 50, s: () => {} },
  'f-caustics': { at: [23.2, 22, 1.5708, -.35], n: 60, st: 10, pre: 40, s: () => {} },
  'h-grass': { at: [3.8, 667, 3.14159, -.25], n: 60, st: 10, s: () => {} },
  'i-oasis-strafe': { at: [2, -2366, .041, 0], n: 50, st: 20, s: (k) => { if (k === 0) dev.key('KeyD', true); if (k === 49) dev.key('KeyD', false); } }, // palms and reeds past a moving eye
  'g-control': { at: [8.80, 10.96, 1.667, -.195], n: 40, st: 10, s: () => {} },
};
const only = arg('only', '') ? arg('only').split(',') : Object.keys(cases);

async function page(o) {
  const { renderer: r } = dev, gl = r.getContext(), w = gl.drawingBufferWidth, h = gl.drawingBufferHeight, N = w * h, px = new Uint8Array(N * 4);
  const [b, ph, lf] = await Promise.all([import('/js/build.js'), import('/js/physics.js'), import('/js/zones/lift.js')]);
  const grab = () => { r.setRenderTarget(null); gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px); const g = new Uint8Array(N);
    for (let i = 0, k = 0; i < N; i++, k += 4) g[i] = Math.round(.2126 * px[k] + .7152 * px[k + 1] + .0722 * px[k + 2]); return g; };
  const lap = (g, i) => Math.abs(4 * g[i] - g[i - 1] - g[i + 1] - g[i - w] - g[i + w]);
  dev.look.set({ all: { 'grade.grain': 0 } });
  const out = [];
  for (const c of o.cases) {
    const S = eval(`(${c.s})`), [x, z, yaw, pitch] = c.at;
    const run = (taa, f) => { dev.hold = true; dev.taa = false; dev.reset(x, z, yaw, pitch);
      const ctx = { lift: lf.liftState };
      if (c.door) { const d = ctx.d = b.doors.find(q => !q.of && Math.hypot(q.at[0] - c.door[0], q.at[1] - c.door[1]) < .2), p = { x, z };
        d.set(0, (p.x - d.at[0]) * Math.sin(d.ry) + (p.z - d.at[1]) * Math.cos(d.ry) > 0 ? 1 : -1); d.u = d.to = 0; d.wait = 0; }
      ctx.push = () => { for (const q of ph.floaters) if (Math.hypot(q.x - x, q.z - z) < 25) { q.vx = .9; q.vz = -.4; }
        for (const g of ph.groups) if (g.n === 1 && g.float && Math.hypot(g.p[0] - x, g.p[2] - z) < 25) { g.v[0] = -.9; g.v[2] = .5; g.still[0] = 0; g.awake = 1; } };
      if (c.pre) { dev.key('KeyW', true); dev.step(c.pre); dev.key('KeyW', false); dev.step(25); } // stirred, then standing
      dev.taa = taa; dev.step(40); // the pass settled on the still start
      for (let k = 0; k < c.n; k++) { S(k, ctx); dev.step(1); f(k, grab(), k >= c.st && k < c.st + 8 && o.strip); }
      for (const q of ['KeyW', 'KeyD']) dev.key(q, false); if (c.door) { ctx.d.set(0); ctx.d.u = ctx.d.to = 0; }
    };
    const off = [], rgbOff = [], rgbOn = [];
    const rgba = () => { const a = new Uint8Array(px); return a; };
    run(false, (k, g, keep) => { off.push(g); if (keep) rgbOff.push(rgba()); });
    const last = new Int16Array(N).fill(-99); let anyMove = false;
    for (let k = 1; k < c.n; k++) for (let i = 0; i < N; i++) if (Math.abs(off[k][i] - off[k - 1][i]) > 3) anyMove = true;
    const hist = new Float64Array(256); let eS = 0, eN = 0, tS = 0, tN = 0, lOn = 0, lOff = 0, bx = [w, h, 0, 0];
    run(!o.same, (k, g, keep) => { if (keep) rgbOn.push(rgba()); if (k === 0) return; const A = off[k], P = off[k - 1];
      for (let j = 2; j < h - 2; j++) for (let i = 2; i < w - 2; i++) { const p = j * w + i, d = Math.abs(A[p] - P[p]), e = Math.abs(g[p] - A[p]);
        if (d > 3) last[p] = k;
        if (d > 3 || !anyMove) { eS += e; eN++; hist[e]++; lOn += lap(g, p); lOff += lap(A, p);
          if (k >= c.st && k < c.st + 8) { bx[0] = Math.min(bx[0], i); bx[1] = Math.min(bx[1], j); bx[2] = Math.max(bx[2], i); bx[3] = Math.max(bx[3], j); } }
        else if (d <= 1 && k - last[p] <= 4) { tS += e; tN++; }
        } });
    let acc = 0, p99 = 0; for (; p99 < 255 && (acc += hist[p99]) < .99 * eN; p99++);
    const res = { name: c.name, moving: +(eN / (c.n - 1) / N * 100).toFixed(1), err: +(eS / eN).toFixed(2), p99, trail: +(anyMove ? (tN ? tS / tN : 0) : eS / eN).toFixed(2), trailPx: tN, sharp: +(lOn / lOff).toFixed(3), pics: [] };
    if (o.strip && rgbOff.length) { // the moving region's box in the strip's frames, at most 320 x 180, 3x nearest, off above on
      let [x0, y0, x1, y1] = anyMove && bx[2] > bx[0] ? bx : [w / 2 - 160, h / 2 - 90, w / 2 + 160, h / 2 + 90]; const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, cw = Math.min(320, x1 - x0 + 20), ch = Math.min(180, y1 - y0 + 20);
      x0 = Math.max(0, Math.min(w - cw, Math.round(cx - cw / 2))); y0 = Math.max(0, Math.min(h - ch, Math.round(cy - ch / 2)));
      const cv = document.createElement('canvas'); cv.width = cw * 3; cv.height = ch * 6; const cx2 = cv.getContext('2d'), im = cx2.createImageData(cw * 3, ch * 6);
      for (let f = 0; f < rgbOff.length; f++) { for (const [row, a] of [[0, rgbOff[f]], [1, rgbOn[f]]]) for (let j = 0; j < ch * 3; j++) for (let i = 0; i < cw * 3; i++) {
          const s = ((h - 1 - (y0 + ((j / 3) | 0))) * w + x0 + ((i / 3) | 0)) * 4, d = ((row * ch * 3 + j) * cw * 3 + i) * 4; im.data[d] = a[s]; im.data[d + 1] = a[s + 1]; im.data[d + 2] = a[s + 2]; im.data[d + 3] = 255; }
        cx2.putImageData(im, 0, 0); res.pics.push(cv.toDataURL('image/png')); }
    }
    out.push(res);
  }
  return out;
}
const browse = fileURLToPath(new URL('./browse.mjs', import.meta.url)), list = only.map(n => ({ name: n, ...cases[n], s: cases[n].s.toString() }));
const res = JSON.parse(execFileSync(process.execPath, [browse, '--url', `http://127.0.0.1:${port}/?dev&bare#3.8,30,0,0`, '--size', `${W}x${H}`, '--wait', '1800000',
  '--eval', `(${page})(${JSON.stringify({ cases: list, strip: !!strip, same: argv.includes("--same") })})`], { encoding: 'utf8', maxBuffer: 1 << 30 }));
if (res.errors?.length) console.log('page errors:', res.errors.slice(0, 3));
console.log('case                moving%   err   p99  trail  sharp(on/off)');
for (const q of res.result || []) {
  console.log(`${q.name.padEnd(19)} ${String(q.moving).padStart(6)} ${q.err.toFixed(2).padStart(6)} ${String(q.p99).padStart(4)} ${q.trail.toFixed(2).padStart(6)} ${q.sharp.toFixed(3).padStart(7)}`);
  if (q.pics.length) { mkdirSync(strip, { recursive: true }); q.pics.forEach((p, i) => writeFileSync(`${strip}/${q.name}-${i}.png`, Buffer.from(p.split(',')[1], 'base64'))); }
}
if (arg('json')) writeFileSync(arg('json'), JSON.stringify((res.result || []).map(({ pics, ...q }) => q), null, 1));
