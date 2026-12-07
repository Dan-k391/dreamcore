// Thin bright lines drawn too bright or dashed: node tools/thin.mjs <outDir> [--port 8200] [--views a.json,b.json] [--only name,name] [--size 1280x720] [--top 3] [--jobs 2] [--reuse] [--taa]
// Photographs each view (tools/views.json by default; a view is {name, hash, lift?, pre?, eval?}) through tools/shots.mjs at WxH
// (outDir/a) and at 2Wx2H (outDir/b), film grain off (dev.look), time held. The 2x picture box-averaged 2x2 in display space is the
// truth. On luma (0-255) it marks pixels that are a ridge in the actual picture (brighter than both neighbours across, for a line 1 or
// 2 px wide, in any of 4 directions) AND brighter than the truth there: excess = min(actual - truth, its ridge height - the truth's
// ridge height there). Ordinary edges are
// not ridges, and a line drawn right is not brighter than its truth, so what is left is a sub-pixel lit sliver shown too bright or
// broken into dashes. Excess pixels over 8 are grouped (gaps up to 3 px bridged, so dashes join); groups that are line-shaped
// (at least 8 px long, at most 3 px of area per px of length) are spots. Spot score = summed excess / 100; view score = sum of its spots.
// Prints views by score; writes outDir/thin.json and, for the --top spots of each view, outDir/crops/<view>-<k>.png: a 96x54 crop
// round the spot's peak, actual above truth, 5x nearest neighbour. --reuse: analyse the pictures already in outDir/a and outDir/b.
// --taa: the actual picture with temporal supersampling on (js/taa.js); the truth stays without it.
import { spawn } from 'node:child_process';
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { inflateSync, deflateSync, crc32 } from 'node:zlib';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const argv = process.argv.slice(2), arg = (k, d) => { const i = argv.indexOf('--' + k); return i < 0 ? d : argv[i + 1]; };
const out = argv[0], port = arg('port', '8200'), [W, H] = arg('size', '1280x720').split('x').map(Number), top = +arg('top', 3), jobs = +arg('jobs', 2);
if (!out || out.startsWith('--')) { console.error('usage: node tools/thin.mjs <outDir> [--port 8200] [--views a.json,b.json] [--only a,b] [--size WxH] [--top 3] [--jobs 2] [--reuse]'); process.exit(2); }
const only = arg('only')?.split(',');
const views = arg('views', fileURLToPath(new URL('./views.json', import.meta.url))).split(',').flatMap(f => JSON.parse(readFileSync(resolve(f), 'utf8')))
  .filter(v => !only || only.includes(v.name))
  .map(v => ({ ...v, pre: `dev.look.set({ all: { 'grade.grain': 0 } });\n${v.pre || ''}` })); // grain differs between the two pictures
mkdirSync(join(out, 'crops'), { recursive: true });

// ---------- photos: shots.mjs at 1x and 2x, the views split over --jobs browsers per size ----------
const shots = fileURLToPath(new URL('./shots.mjs', import.meta.url));
const shoot = (dir, w, h, list, k) => new Promise(done => { const f = join(out, `views-${dir}-${k}.json`); writeFileSync(f, JSON.stringify(list));
  const p = spawn(process.execPath, [shots, join(out, dir), '--port', port, '--views', f, '--size', `${w}x${h}`, ...(dir === 'a' && argv.includes('--taa') ? ['--taa'] : [])], { stdio: ['ignore', 'pipe', 'pipe'] });
  let log = ''; p.stdout.on('data', d => log += d); p.stderr.on('data', d => log += d);
  p.on('close', code => { if (code) console.log(`shots ${dir}-${k} exit ${code}:\n` + log.split('\n').filter(l => !l.startsWith('ok ')).slice(0, 12).join('\n')); done(); }); });
if (!argv.includes('--reuse')) {
  const part = k => views.filter((v, i) => i % jobs === k), runs = [];
  for (let k = 0; k < jobs; k++) if (part(k).length) runs.push(shoot('a', W, H, part(k), k), shoot('b', 2 * W, 2 * H, part(k), k));
  await Promise.all(runs);
}

// ---------- PNG in and out ----------
function readPng(file) { // 8-bit RGB or RGBA, not interlaced -> {w, h, px: RGBA}
  const b = readFileSync(file), w = b.readUInt32BE(16), h = b.readUInt32BE(20), bpp = { 2: 3, 6: 4 }[b[25]];
  if (b[24] !== 8 || !bpp || b[28]) throw new Error('unexpected PNG format in ' + file);
  const idat = []; for (let o = 8; o < b.length; o += 12 + b.readUInt32BE(o)) if (b.toString('latin1', o + 4, o + 8) === 'IDAT') idat.push(b.subarray(o + 8, o + 8 + b.readUInt32BE(o)));
  const z = inflateSync(Buffer.concat(idat)), row = w * bpp, raw = Buffer.alloc(row * h), px = Buffer.alloc(w * h * 4);
  for (let y = 0; y < h; y++) { const f = z[y * (row + 1)], s = y * (row + 1) + 1, d = y * row;
    for (let i = 0; i < row; i++) { const a = i >= bpp ? raw[d + i - bpp] : 0, u = y ? raw[d + i - row] : 0, c = i >= bpp && y ? raw[d + i - row - bpp] : 0;
      const p = a + u - c, pa = Math.abs(p - a), pb = Math.abs(p - u), pc = Math.abs(p - c);
      raw[d + i] = z[s + i] + [0, a, u, (a + u) >> 1, pa <= pb && pa <= pc ? a : pb <= pc ? u : c][f]; } }
  for (let i = 0; i < w * h; i++) { raw.copy(px, i * 4, i * bpp, i * bpp + 3); px[i * 4 + 3] = 255; }
  return { w, h, px };
}
function writePng(file, w, h, px) { // RGBA
  const chunk = (t, d) => { const l = Buffer.alloc(4); l.writeUInt32BE(d.length); const td = Buffer.concat([Buffer.from(t, 'latin1'), d]), c = Buffer.alloc(4); c.writeUInt32BE(crc32(td)); return Buffer.concat([l, td, c]); };
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr.set([8, 6, 0, 0, 0], 8);
  const raw = Buffer.alloc((w * 4 + 1) * h); for (let y = 0; y < h; y++) px.copy(raw, y * (w * 4 + 1) + 1, y * w * 4, (y + 1) * w * 4);
  writeFileSync(file, Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]));
}

// ---------- the measure ----------
const luma = (px, n) => { const g = new Float32Array(n); for (let i = 0; i < n; i++) g[i] = .2126 * px[4 * i] + .7152 * px[4 * i + 1] + .0722 * px[4 * i + 2]; return g; };
function ridge(g, x, y) { // height of a 1 or 2 px wide bright line through (x, y), the largest over 4 directions
  let best = 0; const v = g[y * W + x], at = (i, j) => g[Math.min(H - 1, Math.max(0, j)) * W + Math.min(W - 1, Math.max(0, i))];
  for (const [dx, dy] of [[1, 0], [0, 1], [1, 1], [1, -1]]) {
    const m1 = at(x - dx, y - dy), p1 = at(x + dx, y + dy), m2 = at(x - 2 * dx, y - 2 * dy), p2 = at(x + 2 * dx, y + 2 * dy);
    best = Math.max(best, v - Math.max(m1, p1), Math.min(v, p1) - Math.max(m1, p2), Math.min(v, m1) - Math.max(m2, p1)); // 1 px; 2 px with the next; 2 px with the last
  }
  return best;
}
const T0 = 8, GAP = 3;
function measure(name) {
  const a = readPng(join(out, 'a', name + '.png')), b = readPng(join(out, 'b', name + '.png'));
  if (a.w !== W || a.h !== H || b.w !== 2 * W || b.h !== 2 * H) throw new Error(`${name}: pictures are ${a.w}x${a.h} and ${b.w}x${b.h}`);
  const truth = Buffer.alloc(W * H * 4); // 2x2 box average in display space
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) for (let c = 0; c < 4; c++) { const q = (i, j) => b.px[((2 * y + j) * 2 * W + 2 * x + i) * 4 + c];
    truth[(y * W + x) * 4 + c] = (q(0, 0) + q(1, 0) + q(0, 1) + q(1, 1) + 2) >> 2; }
  const A = luma(a.px, W * H), T = luma(truth, W * H), ex = new Float32Array(W * H);
  for (let y = 2; y < H - 2; y++) for (let x = 2; x < W - 2; x++) { const p = y * W + x, d = A[p] - T[p]; if (d > T0) ex[p] = Math.max(0, Math.min(d, ridge(A, x, y) - ridge(T, x, y))); }
  // group the excess pixels, bridging gaps up to GAP px (union-find)
  const par = new Int32Array(W * H).fill(-1), find = i => { while (par[i] !== i) i = par[i] = par[par[i]]; return i; };
  for (let p = 0; p < W * H; p++) if (ex[p] > T0) par[p] = p;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const p = y * W + x; if (par[p] < 0) continue;
    for (let j = 0; j <= GAP; j++) for (let i = -GAP; i <= GAP; i++) { if (j === 0 && i <= 0) continue; const X = x + i, Y = y + j;
      if (X < 0 || X >= W || Y >= H) continue; const q = Y * W + X; if (par[q] >= 0) { const r1 = find(p), r2 = find(q); if (r1 !== r2) par[r1] = r2; } } }
  const g = new Map();
  for (let p = 0; p < W * H; p++) if (par[p] >= 0) { const r = find(p), x = p % W, y = (p / W) | 0; let s = g.get(r);
    if (!s) g.set(r, s = { x0: x, x1: x, y0: y, y1: y, n: 0, sum: 0, peak: 0, px: x, py: y });
    s.x0 = Math.min(s.x0, x); s.x1 = Math.max(s.x1, x); s.y0 = Math.min(s.y0, y); s.y1 = Math.max(s.y1, y); s.n++; s.sum += ex[p];
    if (ex[p] > s.peak) { s.peak = ex[p]; s.px = x; s.py = y; } }
  const spots = [...g.values()].map(s => ({ ...s, len: Math.max(s.x1 - s.x0, s.y1 - s.y0) + 1 })).filter(s => s.len >= 8 && s.n <= 3 * s.len)
    .map(s => ({ box: [s.x0, s.y0, s.x1 + 1, s.y1 + 1], len: s.len, n: s.n, mean: +(s.sum / s.n).toFixed(1), peak: Math.round(s.peak), at: [s.px, s.py], score: +(s.sum / 100).toFixed(2) }))
    .sort((p, q) => q.score - p.score);
  spots.slice(0, top).forEach((s, k) => { // crop pair: actual above truth, 5x
    const cw = 96, ch = 54, Z = 5, x0 = Math.min(W - cw, Math.max(0, s.at[0] - cw / 2)), y0 = Math.min(H - ch, Math.max(0, s.at[1] - ch / 2)), px = Buffer.alloc(cw * Z * ch * Z * 2 * 4 + cw * Z * 4 * 4);
    const ow = cw * Z; for (let half = 0; half < 2; half++) { const src = half ? truth : a.px, oy = half * (ch * Z + 4);
      for (let y = 0; y < ch * Z; y++) for (let x = 0; x < ow; x++) src.copy(px, ((oy + y) * ow + x) * 4, (((y0 + ((y / Z) | 0)) * W) + x0 + ((x / Z) | 0)) * 4, (((y0 + ((y / Z) | 0)) * W) + x0 + ((x / Z) | 0)) * 4 + 4); }
    for (let y = ch * Z; y < ch * Z + 4; y++) for (let x = 0; x < ow; x++) px.set([255, 0, 255, 255], (y * ow + x) * 4);
    writePng(join(out, 'crops', `${name}-${k}.png`), ow, ch * Z * 2 + 4, px); s.crop = `${name}-${k}.png`;
  });
  return { name, score: +spots.reduce((t, s) => t + s.score, 0).toFixed(2), spots: spots.slice(0, 8) };
}
const res = [];
for (const v of views) { if (!existsSync(join(out, 'a', v.name + '.png')) || !existsSync(join(out, 'b', v.name + '.png'))) { console.log(`missing ${v.name}`); continue; }
  try { res.push({ hash: v.hash, ...measure(v.name) }); } catch (e) { console.log(String(e.message || e)); } }
res.sort((p, q) => q.score - p.score);
writeFileSync(join(out, 'thin.json'), JSON.stringify(res, null, 1));
for (const r of res) console.log(`${r.name.padEnd(28)} ${r.score.toFixed(2).padStart(7)}  ${r.spots.slice(0, 3).map(s => `${s.score}@${s.box.join(',')}`).join('  ')}`);
