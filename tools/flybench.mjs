// Scripted continuous walk/fly-through p99 benchmark (dependency-free, Node 22+, drives tools/browse.mjs on ?dev&bare):
//   node tools/flybench.mjs [--port 8200] [--size 1280x720] [--fps 60] [--taa] [--only seg,seg] [--wait ms] [--json out.json]
// Runs a deterministic multi-place continuous tour (~21.5 s virtual time across 7 segments), recording per-frame GPU ms
// (EXT_disjoint_timer_query_webgl2 when available), wall ms, JS CPU ms, draw calls, triangles, and program count (catching
// any late shader compiles mid-tour). Prints avg / p50 / p95 / p99 / max per segment and overall, plus worst-frame spikes.
import { execFileSync } from 'node:child_process';
import { writeFileSync, mkdtempSync, rmSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const argv = process.argv.slice(2);
const arg = (k, d) => { const i = argv.indexOf('--' + k); return i < 0 ? d : argv[i + 1]; };
const port = arg('port', '8200');
const size = arg('size', '1280x720');
const fps = +arg('fps', 60);
const wait = arg('wait', '600000');
const jsonOut = arg('json');
if (!Number.isFinite(fps) || fps <= 0) { console.error('--fps must be a positive number'); process.exit(2); }

const ALL_SEGMENTS = [
  { name: 'pool-arcade', label: 'Pool hall -> arcade -> night hall', secs: 4.0, start: [7.8, -8.5, 0.45, -0.14] },
  { name: 'gallery-vault', label: 'Gallery pool -> vaulted hall', secs: 3.0, start: [23.2, 27.0, Math.PI, -0.08] },
  { name: 'hotel-field', label: 'Hotel hallway -> portal -> sunlit field', secs: 4.0, start: [3.8, 43.0, Math.PI, -0.04] },
  { name: 'sunken-lounge', label: 'Sunken lounge sunbeam orbit', secs: 3.0, start: [1411.0, 1415.2, 0.0, -0.12] },
  { name: 'terrace-dusk', label: 'Terrace court -> lookout & dusk shafts', secs: 3.5, start: [683.0, 649.4, -Math.PI / 2, 0.04] },
  { name: 'mall-sweep', label: 'Mall marble reflections & palms', secs: 2.5, start: [2.0, 45.0, Math.PI / 2, 0.06] },
  { name: 'backrooms-corridor', label: 'Backrooms maze -> tiled corridor', secs: 2.5, start: [4.2, 18.0, 0.0, 0.0] },
];

const onlyArg = arg('only');
const segments = onlyArg
  ? onlyArg.split(',').map(n => ALL_SEGMENTS.find(s => s.name === n))
  : ALL_SEGMENTS;
if (segments.some(s => !s)) {
  console.error(`unknown segment in --only (available: ${ALL_SEGMENTS.map(s => s.name).join(',')})`);
  process.exit(2);
}

const pageScript = `
(async () => {
  const { renderer, camera } = dev;
  const gl = renderer.getContext();
  const ext = gl.getExtension('EXT_disjoint_timer_query_webgl2');
  const dbg = gl.getExtension('WEBGL_debug_renderer_info');
  const dt = 1 / CFG.fps;
  const PI = Math.PI;
  const px = new Uint8Array(4);
  const sync = () => gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
  const r2 = v => +v.toFixed(2);
  const r3 = v => +v.toFixed(3);
  const wrapAngle = a => Math.atan2(Math.sin(a), Math.cos(a));
  const lerpAngle = (a, b, k) => a + wrapAngle(b - a) * k;
  const yawTo = (tx, tz) => Math.atan2(-(tx - camera.position.x), -(tz - camera.position.z));
  const keysDown = new Set();
  const setKeys = want => {
    const next = new Set(want);
    for (const k of keysDown) if (!next.has(k)) { dev.key(k, false); keysDown.delete(k); }
    for (const k of next) if (!keysDown.has(k)) { dev.key(k, true); keysDown.add(k); }
  };
  const clearKeys = () => setKeys([]);

  // Clear any prior disjoint status before measuring.
  if (ext) gl.getParameter(ext.GPU_DISJOINT_EXT);

  // Per-frame scripted driver for each segment (continuous real walking + smooth camera look).
  const drivers = {
    'pool-arcade'(u) {
      const p = camera.position;
      if (u < 0.22 && p.z > -11.6) {
        // Walk south along the pool edge toward the flooded arcade mouth while looking across the sunlit pool.
        const targetYaw = yawTo(8.3, -12.0);
        const yaw = lerpAngle(camera.rotation.y, targetYaw, 0.22);
        const pitch = -0.14 + 0.06 * Math.sin(u * PI * 4.0);
        camera.rotation.set(pitch, yaw, 0, 'YXZ');
        setKeys(['KeyW', 'ShiftLeft']);
      } else {
        // Turn east and wade/run through the flooded arcade across the join into the night hall.
        const targetYaw = p.x < 24.5 ? yawTo(28.0, -12.0) : -PI / 2;
        const sway = 0.16 * Math.sin((u - 0.22) * PI * 3.0);
        const yaw = lerpAngle(camera.rotation.y, targetYaw + sway, 0.16);
        const pitch = -0.05 + 0.08 * Math.sin((u - 0.22) * PI * 2.0);
        camera.rotation.set(pitch, yaw, 0, 'YXZ');
        setKeys(['KeyW', 'ShiftLeft']);
      }
    },
    'gallery-vault'(u) {
      // Straight north through the gallery pool into the vaulted hall with gentle left-right glance.
      const baseYaw = yawTo(23.2, 46.0);
      const sway = 0.24 * Math.sin(u * PI * 2.0);
      const yaw = lerpAngle(camera.rotation.y, baseYaw + sway, 0.16);
      const pitch = -0.08 + 0.12 * Math.sin(u * PI);
      camera.rotation.set(pitch, yaw, 0, 'YXZ');
      setKeys(['KeyW', 'ShiftLeft']);
    },
    'hotel-field'(u, t, state) {
      if (state.zone !== 'fD') {
        // Aim dead-center down the hotel hallway through the open north portal into the sunlit field.
        const yaw = lerpAngle(camera.rotation.y, PI, 0.25);
        const pitch = -0.04 + 0.04 * u;
        camera.rotation.set(pitch, yaw, 0, 'YXZ');
        setKeys(['KeyW', 'ShiftLeft']);
      } else {
        // Inside the sunlit field: keep moving up the grassy path while sweeping across hills and grass.
        const f = Math.min(1, Math.max(0, (u - 0.35) / 0.65));
        const yaw = lerpAngle(camera.rotation.y, PI + 0.55 * Math.sin(f * PI * 1.6), 0.1);
        const pitch = 0.02 + 0.08 * Math.sin(f * PI);
        camera.rotation.set(pitch, yaw, 0, 'YXZ');
        setKeys(['KeyW', 'ShiftLeft']);
      }
    },
    'sunken-lounge'(u) {
      // Orbit smoothly around the sunken conversation pit & hero oculus sunbeam at (1411, 1409).
      const cx = 1411.0, cz = 1409.0;
      const dx = cx - camera.position.x, dz = cz - camera.position.z;
      const dist = Math.hypot(dx, dz);
      const aimYaw = Math.atan2(-dx, -dz);
      const aimPitch = Math.atan2(0.9 + 0.35 * Math.sin(u * PI * 2) - camera.position.y, Math.max(dist, 0.1));
      camera.rotation.set(aimPitch, aimYaw, 0, 'YXZ');
      const keys = ['KeyD'];
      if (dist > 5.8) keys.push('KeyW');
      else if (dist < 4.7) keys.push('KeyS');
      setKeys(keys);
    },
    'terrace-dusk'(u) {
      if (u < 0.62) {
        // Run east across the terrace court and up the steps onto the elevated lookout.
        const yaw = lerpAngle(camera.rotation.y, yawTo(702.0, 649.4), 0.2);
        const pitch = 0.04 + 0.06 * Math.sin(u * PI);
        camera.rotation.set(pitch, yaw, 0, 'YXZ');
        setKeys(['KeyW', 'ShiftLeft']);
      } else {
        // Smooth scenic pan across the dusk horizon and shafts from the lookout.
        const f = (u - 0.62) / 0.38;
        const yaw = -PI / 2 + PI * f;
        const pitch = 0.06 - 0.22 * Math.sin(f * PI);
        camera.rotation.set(pitch, yaw, 0, 'YXZ');
        clearKeys();
      }
    },
    'mall-sweep'(u) {
      // Run west down the reflective marble mall floor, sweeping gaze across palms and skylight.
      const baseYaw = yawTo(-20.0, 40.0);
      const sway = 0.26 * Math.sin(u * PI * 2.0);
      const yaw = lerpAngle(camera.rotation.y, baseYaw + sway, 0.15);
      const pitch = 0.06 + 0.12 * Math.sin(u * PI);
      camera.rotation.set(pitch, yaw, 0, 'YXZ');
      setKeys(['KeyW', 'ShiftLeft']);
    },
    'backrooms-corridor'(u) {
      const p = camera.position;
      if (p.z > 11.4 && p.x < 8.5) {
        // Walk north past the partition toward the corridor opening at (9.2, 10.8).
        const yaw = lerpAngle(camera.rotation.y, yawTo(4.2, 10.8), 0.25);
        camera.rotation.set(0.0, yaw, 0, 'YXZ');
        setKeys(['KeyW', 'ShiftLeft']);
      } else {
        // Turn east through the door frame at (9.2, 10.8) into the tiled backrooms corridor (bC).
        const yaw = lerpAngle(camera.rotation.y, yawTo(32.0, 10.8) + (p.x > 10.2 ? 0.12 * Math.sin(u * PI * 3) : 0), 0.22);
        const pitch = -0.02 + 0.05 * Math.sin(u * PI * 2);
        camera.rotation.set(pitch, yaw, 0, 'YXZ');
        setKeys(['KeyW', 'ShiftLeft']);
      }
    },
  };

  dev.hold = true;
  dev.taa = CFG.taa; // --taa includes the production jitter and history resolve.
  const framesOut = [];
  const segResults = [];
  let globalFrame = 0;
  let totalTime = 0;
  let prevPrograms = renderer.info.programs.length;
  const initialPrograms = prevPrograms;
  const lateCompiles = [];
  let disjointCount = 0;

  for (const seg of CFG.segments) {
    clearKeys();
    dev.reset(...seg.start);
    dev.step(5, dt); // settle AO/shadows/sky cleanly before timing
    sync();
    // Refresh baseline program count after reset (catch reset compiles too!)
    let resetCompiled = 0;
    if (renderer.info.programs.length > prevPrograms) {
      const st = dev.state();
      resetCompiled = renderer.info.programs.length - prevPrograms;
      lateCompiles.push({
        segment: seg.name, frame: globalFrame, segFrame: -1, t: r2(totalTime),
        zone: st.zone, pos: [st.x, st.y, st.z], delta: resetCompiled,
        programs: renderer.info.programs.length, note: 'segment-reset',
      });
      prevPrograms = renderer.info.programs.length;
    }

    const nFrames = Math.max(1, Math.round(seg.secs * CFG.fps));
    const pending = [];
    const segFrames = [];
    const zonesVisited = [];
    const seenZones = new Set();

    const drainReady = () => {
      while (pending.length && gl.getQueryParameter(pending[0].q, gl.QUERY_RESULT_AVAILABLE)) {
        const item = pending.shift();
        const ms = gl.getQueryParameter(item.q, gl.QUERY_RESULT) / 1e6;
        gl.deleteQuery(item.q);
        item.rec.gpu = r3(ms);
      }
    };

    for (let i = 0; i < nFrames; i++) {
      const u = nFrames > 1 ? i / (nFrames - 1) : 0;
      const stBefore = dev.state();
      drivers[seg.name](u, i * dt, stBefore);

      renderer.info.reset();
      let q = null;
      const t0 = performance.now();
      if (ext) { q = gl.createQuery(); gl.beginQuery(ext.TIME_ELAPSED_EXT, q); }
      dev.step(1, dt);
      const cpuMs = performance.now() - t0;
      if (ext) gl.endQuery(ext.TIME_ELAPSED_EXT);
      sync();
      const wallMs = performance.now() - t0;

      const st = dev.state();
      if (!seenZones.has(st.zone)) { seenZones.add(st.zone); zonesVisited.push(st.zone); }
      const calls = renderer.info.render.calls;
      const tris = renderer.info.render.triangles;
      const progs = renderer.info.programs.length;
      const compiled = progs > prevPrograms ? progs - prevPrograms : 0;
      if (compiled) {
        lateCompiles.push({
          segment: seg.name, frame: globalFrame, segFrame: i, t: r2(totalTime),
          zone: st.zone, pos: [st.x, st.y, st.z], delta: compiled, programs: progs,
        });
        prevPrograms = progs;
      }

      const rec = {
        segment: seg.name, frame: globalFrame, segFrame: i, t: r2(totalTime),
        zone: st.zone, pos: [st.x, st.y, st.z],
        gpu: null, wall: r3(wallMs), cpu: r3(cpuMs), calls, tris, programs: progs, compiled,
      };
      if (q) pending.push({ q, rec });
      drainReady();
      segFrames.push(rec);
      framesOut.push(rec);
      globalFrame++;
      totalTime += dt;
    }

    clearKeys();
    if (ext && pending.length) {
      gl.finish();
      for (let tries = 0; tries < 200 && pending.length; tries++) {
        drainReady();
        if (pending.length) await new Promise(r => setTimeout(r, 2));
      }
      for (const item of pending) gl.deleteQuery(item.q);
    }
    if (ext && gl.getParameter(ext.GPU_DISJOINT_EXT)) disjointCount++;

    segResults.push({
      name: seg.name, label: seg.label, frames: nFrames, secs: r2(nFrames * dt),
      zones: zonesVisited, end: dev.state(),
      lateCompiles: resetCompiled + segFrames.reduce((a, f) => a + f.compiled, 0),
    });
  }

  return {
    meta: {
      W: renderer.domElement.width,
      H: renderer.domElement.height,
      dpr: devicePixelRatio,
      pr: renderer.getPixelRatio(),
      fps: CFG.fps,
      taa: dev.taa,
      readyMs: dev.readyAt,
      hasGpuTimer: !!ext,
      disjointSegments: disjointCount,
      renderer: dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : null,
      vendor: dbg ? gl.getParameter(dbg.UNMASKED_VENDOR_WEBGL) : null,
      initialPrograms,
      finalPrograms: renderer.info.programs.length,
    },
    segments: segResults,
    lateCompiles,
    frames: framesOut,
  };
})()
`;

const here = p => fileURLToPath(new URL(p, import.meta.url));
const browse = here('./browse.mjs');
const dir = mkdtempSync(join(tmpdir(), 'dc-flybench-'));
const evalFile = join(dir, 'eval.js');
const cfg = { fps, segments, taa: argv.includes('--taa') };
writeFileSync(evalFile, `(() => { const CFG = ${JSON.stringify(cfg)};\nreturn (\n${pageScript}\n); })()`);

let rawOut;
try {
  rawOut = execFileSync(process.execPath, [
    browse,
    '--url', `http://127.0.0.1:${port}/?dev&bare#${segments[0].start.join(',')}`,
    '--size', size,
    '--wait', wait,
    '--eval-file', evalFile,
  ], { encoding: 'utf8', maxBuffer: 1 << 28 });
} catch (e) {
  rawOut = e.stdout || '';
  if (!rawOut) { console.error(e.stderr || e.message); process.exit(1); }
} finally {
  rmSync(dir, { recursive: true, force: true });
}

const parsed = JSON.parse(rawOut);
if (parsed.errors?.length) {
  console.error('Page errors:\n' + parsed.errors.join('\n'));
  process.exit(1);
}

const data = parsed.result;
const r2 = v => +v.toFixed(2);
const pct = (sorted, p) => sorted.length ? sorted[Math.min(sorted.length - 1, Math.floor((sorted.length - 1) * p))] : 0;
const stats = arr => {
  const valid = arr.filter(v => v !== null && Number.isFinite(v));
  if (!valid.length) return null;
  const s = [...valid].sort((a, b) => a - b);
  const sum = s.reduce((a, b) => a + b, 0);
  return {
    n: s.length,
    avg: r2(sum / s.length),
    p50: r2(pct(s, 0.50)),
    p95: r2(pct(s, 0.95)),
    p99: r2(pct(s, 0.99)),
    max: r2(s[s.length - 1]),
  };
};

const hasGpu = data.meta.hasGpuTimer && data.frames.some(f => f.gpu !== null);
const summarizeGroup = frames => ({
  frames: frames.length,
  gpu: hasGpu ? stats(frames.map(f => f.gpu)) : null,
  wall: stats(frames.map(f => f.wall)),
  cpu: stats(frames.map(f => f.cpu)),
  callsAvg: Math.round(frames.reduce((a, f) => a + f.calls, 0) / Math.max(frames.length, 1)),
  callsMax: Math.max(0, ...frames.map(f => f.calls)),
  trisAvgM: r2(frames.reduce((a, f) => a + f.tris, 0) / Math.max(frames.length, 1) / 1e6),
  trisMaxM: r2(Math.max(0, ...frames.map(f => f.tris)) / 1e6),
  lateCompiles: frames.reduce((a, f) => a + f.compiled, 0),
});

const segSummaries = data.segments.map(seg => {
  const fs = data.frames.filter(f => f.segment === seg.name);
  const st = summarizeGroup(fs);
  st.lateCompiles = seg.lateCompiles;
  return { ...seg, stats: st };
});
const overall = summarizeGroup(data.frames);
const totalLateCompiles = data.lateCompiles.reduce((a, c) => a + c.delta, 0);
overall.lateCompiles = totalLateCompiles;

const worstWall = data.frames.reduce((best, f) => (!best || f.wall > best.wall ? f : best), null);
const worstGpu = hasGpu ? data.frames.reduce((best, f) => (f.gpu !== null && (!best || f.gpu > best.gpu) ? f : best), null) : null;

const pad = (v, n) => String(v).padStart(n);
const fmtStats = st => `${pad(st.avg.toFixed(2), 6)} ${pad(st.p50.toFixed(2), 6)} ${pad(st.p95.toFixed(2), 6)} ${pad(st.p99.toFixed(2), 6)} ${pad(st.max.toFixed(2), 6)}`;

console.log(`\n== flybench  ${data.meta.W}x${data.meta.H} (pr ${data.meta.pr})  ${data.frames.length} frames @ ${fps} fps (${(data.frames.length / fps).toFixed(1)} s virtual)`);
if (data.meta.renderer) console.log(`   GPU: ${data.meta.renderer}  |  timer queries: ${hasGpu ? 'yes' : 'unavailable (skipped)'}${data.meta.disjointSegments ? `  |  DISJOINT segments: ${data.meta.disjointSegments}` : ''}`);
else console.log(`   timer queries: ${hasGpu ? 'yes' : 'unavailable (skipped)'}`);

const nameW = 20;
const hdr = hasGpu
  ? `${'segment'.padEnd(nameW)} ${'N'.padStart(4)}  | ${'GPU ms (avg / p50 / p95 / p99 / max)'.padEnd(34)} | ${'Wall ms (avg / p50 / p95 / p99 / max)'.padEnd(34)} | ${'CPU avg/p99'.padStart(11)} | ${'calls'.padStart(5)} ${'Mtri'.padStart(5)} | +prog`
  : `${'segment'.padEnd(nameW)} ${'N'.padStart(4)}  | ${'Wall ms (avg / p50 / p95 / p99 / max)'.padEnd(34)} | ${'CPU avg/p99'.padStart(11)} | ${'calls'.padStart(5)} ${'Mtri'.padStart(5)} | +prog`;
console.log('\n' + hdr);
console.log('-'.repeat(hdr.length));

const printRow = (name, st, zones) => {
  const cpuStr = `${st.cpu.avg.toFixed(1)}/${st.cpu.p99.toFixed(1)}`;
  const tail = `| ${pad(cpuStr, 11)} | ${pad(st.callsAvg, 5)} ${pad(st.trisAvgM.toFixed(2), 5)} | ${pad(st.lateCompiles, 5)}${zones ? '  [' + zones.join('->') + ']' : ''}`;
  if (hasGpu) console.log(`${name.padEnd(nameW)} ${pad(st.frames, 4)}  | ${fmtStats(st.gpu)} | ${fmtStats(st.wall)} ${tail}`);
  else console.log(`${name.padEnd(nameW)} ${pad(st.frames, 4)}  | ${fmtStats(st.wall)} ${tail}`);
};

for (const seg of segSummaries) printRow(seg.name, seg.stats, seg.zones);
console.log('-'.repeat(hdr.length));
printRow('OVERALL', overall);

const fmtLoc = f => `${f.segment} frame #${f.segFrame} (global #${f.frame}, t=${f.t.toFixed(2)}s) zone=${f.zone} pos=(${f.pos.join(', ')}) calls=${f.calls} tris=${(f.tris / 1e6).toFixed(2)}M${f.compiled ? ` +${f.compiled}prog` : ''}`;
console.log('\nWorst spikes:');
if (worstGpu) console.log(`  GPU  max ${worstGpu.gpu.toFixed(2)} ms  (wall ${worstGpu.wall.toFixed(2)} ms, cpu ${worstGpu.cpu.toFixed(2)} ms)  @ ${fmtLoc(worstGpu)}`);
if (worstWall) console.log(`  Wall max ${worstWall.wall.toFixed(2)} ms  (${hasGpu && worstWall.gpu !== null ? `gpu ${worstWall.gpu.toFixed(2)} ms, ` : ''}cpu ${worstWall.cpu.toFixed(2)} ms)  @ ${fmtLoc(worstWall)}`);

console.log(`\nLate shader compiles: ${totalLateCompiles}  (programs ${data.meta.initialPrograms} -> ${data.meta.finalPrograms})`);
for (const c of data.lateCompiles) {
  console.log(`  +${c.delta} program(s) @ ${c.segment} frame #${c.segFrame} (t=${c.t.toFixed(2)}s) zone=${c.zone} pos=(${c.pos.join(', ')})${c.note ? ' [' + c.note + ']' : ''}`);
}

if (jsonOut) {
  const report = {
    recordedAt: new Date().toISOString(),
    meta: data.meta,
    overall,
    segments: segSummaries,
    worst: { gpu: worstGpu, wall: worstWall },
    totalLateCompiles,
    lateCompiles: data.lateCompiles,
    frames: data.frames,
  };
  writeFileSync(jsonOut, JSON.stringify(report, null, 1));
  console.log(`\nWrote JSON report: ${jsonOut}`);
}
