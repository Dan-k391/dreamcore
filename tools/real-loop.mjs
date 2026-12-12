// Native game frame intervals, including time waiting for the three in-flight frames.
// node tools/real-loop.mjs --only arcade,night-hall --seconds 3 [--cpu file] [--json file]
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync, mkdtempSync, rmSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

async function measure({ views, warmup, seconds, pre }) {
  const { composer, renderer } = dev, gl = renderer.getContext(), s = dev.settings.s;
  if (s.vsync) document.querySelector('#py').click();
  dev.taa = true;
  if (s.vsync || s.q !== 2 || renderer.getPixelRatio() !== 1 || gl.drawingBufferWidth !== innerWidth ||
      gl.drawingBufferHeight !== innerHeight) throw Error('Expected native resolution, High, VSync off');
  const rows = [];
  let frames = 0;
  dev.hold = true;
  if (pre) await (0, eval)(pre);
  const draw = composer.render;
  try {
    for (const v of views) {
      dev.reset(...v.hash.split(',').map(Number));
      dev.lift = v.lift || 0;
      const times = [], start = performance.now();
      let prev = 0, total = 0;
      await new Promise((done, fail) => {
        composer.render = dt => {
          try {
            const t = performance.now();
            draw(dt);
            frames++;
            if (t - start < warmup * 1000) return;
            if (prev) { times.push(t - prev); total += t - prev; }
            prev = t;
            if (total >= seconds * 1000) { dev.hold = true; done(); }
          } catch (e) { dev.hold = true; fail(e); }
        };
        dev.hold = false;
      });
      times.sort((a,b) => a - b);
      const pct = p => +times[Math.ceil(p * times.length) - 1].toFixed(2);
      rows.push({ name: v.name, zone: dev.state().zone, frames: times.length, fps: +(times.length * 1000 / total).toFixed(2),
        median: pct(.5), p99: pct(.99), worst: pct(1), over: times.filter(t => t > 16.7).length });
    }
  } finally { composer.render = draw; dev.hold = true; }
  return { frames, readyMs: dev.readyAt, width: gl.drawingBufferWidth, height: gl.drawingBufferHeight,
    vsync: s.vsync, taa: dev.taa, quality: s.q, rows, error: gl.getError() };
}

const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i < 0 ? d : process.argv[i + 1]; };
const cpu = arg('cpu'), json = arg('json'), pre = arg('pre'), only = arg('only')?.split(',');
const all = JSON.parse(readFileSync(arg('views', new URL('./views.json', import.meta.url)), 'utf8'));
const views = only ? only.map(n => all.find(v => v.name === n)) : all;
const seconds = +arg('seconds', 3), warmup = +arg('warmup', 1);
if (!views.length || views.includes(undefined) || !(seconds > 0 && warmup >= 0)) throw Error('Check views, seconds and warmup');
const cfg = { views, seconds, warmup, pre: pre && readFileSync(pre, 'utf8') };
const dir = mkdtempSync(join(tmpdir(), 'dc-loop-')), file = join(dir, 'eval.js');
try {
  writeFileSync(file, '(' + measure + ')(' + JSON.stringify(cfg) + ')');
  const args = [fileURLToPath(new URL('./browse.mjs', import.meta.url)), '--url', 'http://127.0.0.1:' + arg('port', 8200) + '/?dev&bare',
    '--size', arg('size', '2560x1600'), '--wait', '1200000', '--eval-file', file];
  if (cpu) args.push('--cpu', cpu);
  let data;
  try { data = execFileSync(process.execPath, args, { encoding: 'utf8', maxBuffer: 32 << 20 }); }
  catch (e) { if (!e.stdout) throw e; data = e.stdout; }
  const { result, errors } = JSON.parse(data);
  if (errors.length || !result || result.error) throw Error(JSON.stringify({ errors, gl: result?.error }));
  console.log(result.width + 'x' + result.height, 'first frame', result.readyMs, 'ms');
  console.table(result.rows);
  if (json) writeFileSync(json, JSON.stringify(result, null, 2));
} finally { rmSync(dir, { recursive: true, force: true }); }
