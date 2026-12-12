// Lamp swaps: does the light change when a shared lamp moves between its live spotlight and its stand-in (js/lights.js relight, standIns)?
//   node tools/swaps.mjs [--port 8200] [--only zoneId,...] [--mode walks|emitters|both|steps] [--walk name,...] [--min 1] [--k 5] [--json f] [--top 20]
// walks: every opening of the walk list both ways (8 m before to 6 m past), every portal's end from 8 m to 0.5 m in front, and every zone's long centre line both ways, at 2.85 m/s, 1/60 s steps,
// eye pitched -0.25. Each change of the live set is logged (out: a lamp starts fading or snaps off, in: a lamp is taken up); the walk is then
// replayed and, on the frame before an out (on the frame of an in), that one lamp is drawn at full live and fully on its stand-in, nothing else
// changed: the difference is what its swap shows, whatever the camera does. emitters: every lamp's pool, from eye height 3 m away, the same.
// Pictures as shown (64x36 luma, 0-255). A cell counts when it moves by 3 or more and by 3% of the brighter; a swap is seen when 1% of the cells do.
import { execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { walkList } from './walk.mjs';
import { fileURLToPath } from 'node:url';

const argv = process.argv.slice(2), arg = (k, d) => { const i = argv.indexOf('--' + k); return i < 0 ? d : argv[i + 1]; };
const port = arg('port', '8200'), opts = { only: arg('only', ''), mode: arg('mode', 'both'), walk: arg('walk', ''), min: +arg('min', 1), k: +arg('k', 5) };

async function page(o) {
  const B = await import('/js/build.js'), L = await import('/js/lights.js'), PL = await import('/js/player.js');
  const { renderer: r, zones, camera } = dev, zl = Object.values(zones), gl = r.getContext(), t0 = performance.now(), DT = 1 / 60, V = 2.85;
  const only = o.only ? o.only.split(',') : null, W = gl.drawingBufferWidth, H = gl.drawingBufferHeight, px = new Uint8Array(W * H * 4), GW = 64, GH = 36;
  const grab = () => { const c = camera.position, q = camera.rotation; dev.view(c.x, c.y, c.z, q.y, q.x); r.setRenderTarget(null); gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, px);
    const g = new Float32Array(GW * GH); for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const k = (j * W + i) * 4; g[Math.floor(j * GH / H) * GW + Math.floor(i * GW / W)] += .2126 * px[k] + .7152 * px[k + 1] + .0722 * px[k + 2]; }
    for (let k = 0; k < g.length; k++) g[k] /= (W / GW) * (H / GH); return g; };
  const force = (l, k) => { l.k = k; l.intensity = l.e ? l.e.power * k * k * (l.e.zone.lk?.light ?? 1) : 0; L.standIns(PL.zone); };
  const jump = l => { const k = l.k, it = l.intensity; force(l, 1); const a = grab(); force(l, 0); const b = grab(); l.k = k; l.intensity = it; L.standIns(PL.zone);
    let s = 0, n = 0, m = 0; for (let i = 0; i < a.length; i++) { const d = Math.abs(a[i] - b[i]); s += d; m = Math.max(m, d); n += d >= 3 && d >= .03 * Math.max(a[i], b[i]); }
    return { mean: +(s / a.length).toFixed(2), area: +(100 * n / a.length).toFixed(1), max: +m.toFixed(0), seen: n >= .01 * a.length }; };
  const tag = e => e ? `${e.zone.id}@${e.p.x.toFixed(1)},${e.p.z.toFixed(1)}` : '-';
  const rows = [], steps = [];
  o.steps = o.mode === 'steps'; if (o.steps) o.mode = 'walks';
  if (o.mode !== 'emitters') {
    const P = [], yawOf = (dx, dz) => Math.atan2(-dx, -dz);
    for (const w of walkList(B, zl, { fast: false, only: o.only }).walks) for (const d of [1, -1]) {
      if (w.kind === 'door') { const [x, z] = w.ax ? [w.c, w.at] : [w.at, w.c], [dx, dz] = w.ax ? [0, d] : [d, 0]; P.push({ name: d > 0 ? `${w.a}>${w.b}` : `${w.b}>${w.a}`, x0: x - 8 * dx, z0: z - 8 * dz, dx, dz, len: 14 }); }
      else { const q = zones[w.a], [x1, z1, x2, z2] = q.box, X = x2 - x1 >= z2 - z1, len = (X ? x2 - x1 : z2 - z1) - .4, cx = (x1 + x2) / 2, cz = (z1 + z2) / 2;
        P.push({ name: `${w.a}${d > 0 ? '+' : '-'}`, x0: X ? (d > 0 ? x1 + .2 : x2 - .2) : cx, z0: X ? cz : (d > 0 ? z1 + .2 : z2 - .2), dx: X ? d : 0, dz: X ? 0 : d, len }); } }
    for (const e of new Set(B.ends.flatMap(e => [e, e.to]))) if (e.zone && (!only || only.includes(e.zone.id))) { const n = Math.hypot(e.n.x, e.n.z); // each portal's end, walked up to from 8 m to 0.5 m in front
      P.push({ name: `${e.zone.id}>|${e.to.zone?.id}@${e.p.x.toFixed(0)},${e.p.z.toFixed(0)}`, x0: e.p.x + 8 * e.n.x / n, z0: e.p.z + 8 * e.n.z / n, dx: -e.n.x / n, dz: -e.n.z / n, len: 7.5 }); }
    const walk = (p, at) => { const yaw = yawOf(p.dx, p.dz), ev = []; dev.reset(p.x0, p.z0, yaw, -.25); dev.step(60); let prev = L.lights.map(l => [l.e, l.k]);
      for (let f = 0; f * V * DT < p.len; f++) { const x = p.x0 + p.dx * V * f * DT, z = p.z0 + p.dz * V * f * DT;
        if (at) for (const e of at.filter(e => e.f === f + 1 && e.kind === 'out' || e.f === f && e.kind === 'in')) e.res = { ...jump(L.lights[e.i]), lamp: tag(L.lights[e.i].e), hid: L.lights[e.i].hid, x: +x.toFixed(2), z: +z.toFixed(2), zone: PL.zone.id };
        PL.place(x, z, yaw, -.25); PL.frame(DT); if (Math.hypot(camera.position.x - x, camera.position.z - z) > .05) break;
        L.lights.forEach((l, i) => { const [e0, k0] = prev[i]; if (l.e !== e0) { if (k0 > 0) ev.push({ f, i, kind: 'out' }); ev.push({ f, i, kind: 'in' }); } else if (k0 === 1 && l.k < 1) ev.push({ f, i, kind: 'out' }); });
        prev = L.lights.map(l => [l.e, l.k]); }
      return ev; };
    // steps: the same walks with every lamp on its stand-in. After each frame the frame before's view is drawn again with this frame's state: against
    // the frame before as drawn, the difference is what the frame's change of light did, the camera's motion left out. A hit: a quarter's (or the
    // whole picture's) mean luma moves by over o.min, or o.k % of the cells move (by 3 and 3%, as above)
    const S = await import('/js/sky.js'), RG = ['all', 'top-l', 'top-r', 'low-l', 'low-r'], rd = () => { gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, px); const g = new Float32Array(GW * GH);
      for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const k = (j * W + i) * 4; g[Math.floor(j * GH / H) * GW + Math.floor(i * GW / W)] += .2126 * px[k] + .7152 * px[k + 1] + .0722 * px[k + 2]; }
      for (let k = 0; k < g.length; k++) g[k] /= (W / GW) * (H / GH); return g; };
    const cmp = (a, b) => { const m = [0, 0, 0, 0, 0]; let n = 0; for (let j = 0; j < GH; j++) for (let i = 0; i < GW; i++) { const k = j * GW + i, d = b[k] - a[k]; m[0] += d / (GW * GH); m[1 + (j < GH / 2 ? 2 : 0) + (i < GW / 2 ? 0 : 1)] += 4 * d / (GW * GH);
      n += Math.abs(d) >= 3 && Math.abs(d) >= .03 * Math.max(a[k], b[k]); } const r = m.reduce((r, v, i) => Math.abs(v) > Math.abs(m[r]) ? i : r, 0); return { d: +m[r].toFixed(2), r: RG[r], area: +(100 * n / a.length).toFixed(1) }; };
    const stepWalk = p => { const yaw = yawOf(p.dx, p.dz); let prev = null, n = 0; dev.reset(p.x0, p.z0, yaw, -.25); dev.step(60);
      for (let f = 0; f * V * DT < p.len; f++, n++) { const x = p.x0 + p.dx * V * f * DT, z = p.z0 + p.dz * V * f * DT; PL.place(x, z, yaw, -.25); PL.frame(DT);
        if (Math.hypot(camera.position.x - x, camera.position.z - z) > .05) break;
        const g = rd(), c = camera.position, cur = { g, pose: [c.x, c.y, c.z, camera.rotation.y, camera.rotation.x], zone: PL.zone.id, sky: S.skyNow };
        if (prev) { dev.view(...prev.pose); const s = cmp(prev.g, rd());
          if (Math.abs(s.d) > o.min || s.area > o.k) steps.push({ walk: p.name, f, x: +x.toFixed(2), z: +z.toFixed(2), from: prev.zone, to: cur.zone, sky: prev.sky === cur.sky ? cur.sky : prev.sky + '>' + cur.sky, ...s }); }
        prev = cur; }
      return n; };
    if (o.steps) { dev.standOnly = true; for (const p of P.filter(p => !o.walk || o.walk.split(',').some(w => p.name.includes(w)))) rows.push({ walk: p.name, frames: stepWalk(p) }); dev.standOnly = false; return { secs: +((performance.now() - t0) / 1000).toFixed(0), rows, steps, lamps: [] }; }
    for (const p of P) { const ev = walk(p); if (!ev.length) { rows.push({ walk: p.name, swaps: 0 }); continue; } walk(p, ev);
      for (const e of ev) if (e.res) rows.push({ walk: p.name, f: e.f, kind: e.kind, ...e.res }); }
  }
  const lamps = [];
  if (o.mode !== 'walks') for (const e of dev.emitters) { if (only && !only.includes(e.zone.id)) continue;
    // its pool: where its aim meets the floor (or its target); looked at from eye height 3 m away on the lamp's side, as a player would see it
    const a = e.t.clone().sub(e.p), h = Math.hypot(a.x, a.z), u = a.y < -.1 ? Math.min(1, (e.p.y - B.floorH(e.p.x, e.p.z)) / -a.y) : 1, px = e.p.x + a.x * u, pz = e.p.z + a.z * u;
    const ox = h > .3 ? -a.x / h : 1, oz = h > .3 ? -a.z / h : 0, x = px + 3 * ox, z = pz + 3 * oz, y = B.floorH(x, z) + 1.62;
    dev.reset(x, z, Math.atan2(ox, oz), -Math.atan2(y - B.floorH(px, pz), 3)); dev.step(40); const l = L.lights.find(l => l.e === e);
    lamps.push(l ? { lamp: tag(e), ...jump(l) } : { lamp: tag(e), notLive: true }); }
  return { secs: +((performance.now() - t0) / 1000).toFixed(0), rows, lamps };
}

const browse = fileURLToPath(new URL('./browse.mjs', import.meta.url)), src = `((walkList) => (${page})(${JSON.stringify(opts)}))(${walkList})`;
let res;
try { res = JSON.parse(execFileSync(process.execPath, [browse, '--url', `http://127.0.0.1:${port}/?dev&bare#1.9,20,0,0`, '--size', '960x540', '--wait', '7200000', '--eval', src], { encoding: 'utf8', maxBuffer: 1 << 28 })); }
catch (e) { try { res = JSON.parse(e.stdout); } catch { console.log(String(e.stderr || e.message).slice(0, 2000)); process.exit(2); } }
if (res.errors?.length) console.log('page errors:', res.errors.slice(0, 3));
const R = res.result || {}, sw = (R.rows || []).filter(r => r.kind), top = +arg('top', 20), lamps = R.lamps || [];
if (arg('json')) writeFileSync(arg('json'), JSON.stringify(R, null, 1));
if (R.steps) { const st = R.steps; console.log(`steps: ${R.rows.length} walks, ${R.rows.reduce((a, r) => a + r.frames, 0)} frames, ${st.length} hits (a quarter's mean over ${opts.min} or ${opts.k}% of the cells); ${st.filter(s => s.from !== s.to).length} on a zone change; ${R.secs} s`);
  for (const s of st.sort((a, b) => Math.abs(b.d) - Math.abs(a.d) || b.area - a.area).slice(0, top)) console.log(`  ${s.walk.padEnd(30)} f${String(s.f).padEnd(4)} at ${s.x},${s.z} ${s.from}${s.from !== s.to ? '>' + s.to : ''} sky ${s.sky}  ${s.r} ${s.d} area ${s.area}%`); process.exit(0); }
const q = (v, p) => v.length ? v.sort((a, b) => a - b)[Math.floor(p * (v.length - 1))] : 0;
console.log(`swaps: ${(R.rows || []).length && new Set(R.rows.map(r => r.walk)).size} walks, ${sw.length} swaps (${sw.filter(r => r.hid).length} hidden), ${sw.filter(r => r.seen).length} seen; mean jump median ${q(sw.map(r => r.mean), .5)} p90 ${q(sw.map(r => r.mean), .9)} max ${q(sw.map(r => r.mean), 1)}; ${R.secs} s`);
for (const r of sw.sort((a, b) => b.area - a.area || b.mean - a.mean).slice(0, top)) console.log(`  ${r.seen ? '*' : ' '} ${r.walk.padEnd(30)} ${r.kind.padEnd(3)} ${r.lamp.padEnd(28)}${r.hid ? ' hid' : '    '} at ${r.x},${r.z} (${r.zone})  mean ${r.mean} area ${r.area}% max ${r.max}`);
if (lamps.length) { const lv = lamps.filter(l => !l.notLive);
  console.log(`emitters: ${lamps.length} (${lamps.length - lv.length} not live from under them), ${lv.filter(l => l.seen).length} seen; mean median ${q(lv.map(l => l.mean), .5)} max ${q(lv.map(l => l.mean), 1)}`);
  for (const l of lv.sort((a, b) => b.area - a.area || b.mean - a.mean).slice(0, top)) console.log(`  ${l.seen ? '*' : ' '} ${l.lamp.padEnd(30)} mean ${l.mean} area ${l.area}% max ${l.max}`); }
