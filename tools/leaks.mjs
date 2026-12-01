// Light leaks: a shadow map that lacks a wall lets its light through it. Run on the real game (?dev&bare) through browse.mjs:
//   node tools/leaks.mjs [--port 8200] [--fast] [--every n] [--only id,id] [--json out.json]
// Slow: four linear HDR views at each walk point versus all maps drawn fresh with all layers.
// Back up lamp block depth and both active sun maps (colour AND depth); restore before walking on.
// Per-light repairs are independent and evaluated only when the combined reference reveals a leak.
// Fast: production full draws versus forced all-layer production draws, actual lamp hardware depth and all four packed sun colour bytes.
// Exit nonzero on differences/leaks, missing samples, invalid frames, or page errors.
import { execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { walkList } from './walk.mjs';
import { fileURLToPath } from 'node:url';

const argv = process.argv.slice(2), arg = (k, d) => { const i = argv.indexOf('--' + k); return i < 0 ? d : argv[i + 1]; };
const port = arg('port', '8200'), opts = { fast: argv.includes('--fast'), only: arg('only', ''), every: +arg('every', 4) };

async function page(o) {
  if (!Number.isInteger(o.every) || o.every < 1) throw Error('--every must be a positive integer');
  const THREE = await import('three'), B = await import('/js/build.js');
  const { scene, renderer: r, zones, camera } = dev, zl = Object.values(zones), SM = r.shadowMap, t0 = performance.now();
  const zoneAt = (x, z) => zl.find(q => x > q.box[0] && x < q.box[2] && z > q.box[1] && z < q.box[3])?.id || '-';
  const D = (await import('/tools/shadow-diagnostic.js')).shadowDiagnostic(dev);
  dev.hold = true;
  if (o.fast) {
    const found = []; let points = 0, content = 0;
    for (const q of zl) { if (o.only && !o.only.split(',').includes(q.id)) continue;
      dev.reset((q.box[0] + q.box[2]) / 2, (q.box[1] + q.box[3]) / 2); dev.step(1); points++;
      D.force(); const saved = D.capture(), hook = scene.onBeforeRender, render = SM.render;
      try { scene.onBeforeRender = () => {}; SM.render = function(...args) { camera.layers.enableAll(); return render.apply(this,args); }; D.force(); }
      finally { scene.onBeforeRender = hook; SM.render = render; }
      const checks = D.difference(saved); content += checks.reduce((n,c)=>n+c.content,0);
      const bad = checks.filter(c => c.diff);
      if (bad.length) found.push({ at: q.id, n: 1, eg: bad.map(c => `${c.name}: ${c.diff} differing depth texels`) });
    }
    if (!content) throw Error('no shadow content checked');
    return { points, content, secs: +((performance.now() - t0) / 1000).toFixed(1), worst: 0, found };
  }
  const { views } = walkList(B, zl, { fast: false, only: o.only }), pts = views.filter((v, i) => i % o.every === 0 && v.ys.length);
  const W = 160, H = 90, rt = new THREE.WebGLRenderTarget(W, H, { type: THREE.FloatType });
  const yaws = [0, Math.PI, Math.PI / 2, -Math.PI / 2];
  const shoot = () => {
    const q = camera.quaternion.clone(), e = new THREE.Euler().setFromQuaternion(q, 'YXZ'), out = [], update = SM.needsUpdate, target = r.getRenderTarget();
    SM.needsUpdate = false;
    try { for (const y of yaws) { camera.rotation.set(0, e.y + y, 0, 'YXZ'); camera.updateMatrixWorld();
      r.setRenderTarget(rt); r.render(scene, camera); const a = new Float32Array(W * H * 4); r.readRenderTargetPixels(rt, 0, 0, W, H, a);
      if (!a.every(Number.isFinite)) throw Error('non-finite diagnostic frame');
      if (!a.some((v, i) => i % 4 !== 3 && v > 0)) throw Error('empty diagnostic frame'); out.push(a); }
    } finally { SM.needsUpdate = update; camera.quaternion.copy(q); camera.updateMatrixWorld(); r.setRenderTarget(target); }
    return out;
  };
  const lum = (a, i) => .2126 * a[i] + .7152 * a[i + 1] + .0722 * a[i + 2];

  const found = new Map(); let n = 0, worst = 0;
  for (const v of pts) {
    dev.go(v.x, v.z, v.yaw, [], 0); n++; // teleport and settle (18 frames, 0.9 s): the lamps fade over and move as when walking in
    const entries = D.entries(), A = shoot(), Bv = D.references(entries, shoot);
    const pixels = (a, b) => { let n = 0; for (let i = 0; i < a.length; i += 4) {
      const av = lum(a, i), bv = lum(b, i); if (av - bv > .05 && av - bv > .25 * bv) n++; } return n; };
    const px = A.map((a, k) => pixels(a, Bv[k])), k = px.indexOf(Math.max(...px)), frac = px[k] / (W * H);
    worst = Math.max(worst, frac);
    if (frac > .002) { const at = zoneAt(v.x, v.z), f = found.get(at) || { at, n: 0, eg: [] }; f.n++;
      if (f.eg.length < 3) {
        const by = entries.map(e => ({ name: e.name, remaining: D.reference(e, () => pixels(shoot()[k], Bv[k])) }));
        by.sort((a, b) => a.remaining - b.remaining);
        f.eg.push(`${v.x.toFixed(1)},${v.z.toFixed(1)} ${(frac * 100).toFixed(1)}% ${by.map(b => `${b.name} leaves ${b.remaining} px`).join(', ')}`);
      }
      found.set(at, f); }
  }

  rt.dispose();
  return { points: n, secs: +((performance.now() - t0) / 1000).toFixed(1), worst: +(worst * 100).toFixed(2), found: [...found.values()] };
}

const browse = fileURLToPath(new URL('./browse.mjs', import.meta.url)), src = `((walkList) => (${page})(${JSON.stringify(opts)}))(${walkList})`;
let res;
try { res = JSON.parse(execFileSync(process.execPath, [browse, '--url', `http://127.0.0.1:${port}/?dev&bare#1.9,20,0,0`, '--size', '320x180', '--wait', '3600000', '--eval', src], { encoding: 'utf8', maxBuffer: 1 << 28 })); }
catch (e) { try { res = JSON.parse(e.stdout); } catch { console.log(String(e.stderr || e.message).slice(0, 2000)); process.exit(2); } }
const R = res.result;
if (res.errors?.length || !R?.points) {
  const errors = res.errors?.length ? res.errors : ['no matching shadow samples'];
  if (arg('json')) writeFileSync(arg('json'), JSON.stringify({ errors }, null, 1));
  console.error(errors.slice(0, 3).join('\n'));
  process.exit(2);
}
const f = R.found, tot = f.reduce((s, p) => s + p.n, 0);
if (arg('json')) writeFileSync(arg('json'), JSON.stringify(R, null, 1));
console.log(`leaks: ${R.points} points in ${R.secs} s, worst view ${R.worst}% leaking, ${tot} found${f.length ? ' in ' + f.map(p => `${p.at}(${p.n})`).join(' ') : ''}`);
for (const p of f) console.log(`  ${p.at}: ${p.eg.join(' | ')}`);
process.exit(tot ? 1 : 0);
