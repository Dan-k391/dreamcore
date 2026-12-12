// Drive the game in a private headless Edge/Chrome: load a URL, run JavaScript in the page, save a screenshot, report errors.
// No dependencies (Node 22+). Each run starts its own browser with its own profile and closes it, so runs can overlap.
//
//   node tools/browse.mjs --url "http://localhost:8123/?dev#7.5,-3,0.75,-0.18" --shot out.png
//   node tools/browse.mjs --url "http://localhost:8123/?dev" --eval "dev.go(3.8, 50, Math.PI, ['KeyW','ShiftLeft'], 5)"
//   node tools/browse.mjs --url ... --eval-file test.js --shot a.png --size 1280x720 --wait 60000
//
// --eval / --eval-file: an expression (may be async, may use await) evaluated after the page is ready; its value is printed as JSON.
// --cpu file.json profiles the expression. Return {frames: n, ...} to include times per frame.
// Wait for window.dev.ready in the game, or for document load with --no-ready. --settle is the fallback delay.
// Output: one JSON object {result, errors, ready, ms, requests} (requests: every URL the page asked for, data: and blob: left out). Exit code 1 if the page threw, logged an error, or the expression failed.
import { spawn, execSync, execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync, readFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i < 0 ? d : process.argv[i + 1]; };
// A functional suite area shares GPU time with the other workers. Its transport
// deadline scales with that contention. Tests measure their own performance budgets.
const defaultWait = 90000 * (Number(process.env.DREAMCORE_TEST_WORKERS) || 1);
const url = arg('url'), shot = arg('shot'), cpu = arg('cpu'), wait = +arg('wait', defaultWait), settle = +arg('settle', 4000), [w, h] = arg('size', '1280x720').split('x').map(Number);
const expr = arg('eval-file') ? readFileSync(arg('eval-file'), 'utf8') : arg('eval');
if (!url || (cpu && !expr)) { console.error('usage: node tools/browse.mjs --url URL [--eval EXPR | --eval-file FILE] [--cpu FILE.json] [--shot FILE.png] [--size WxH] [--wait MS] [--settle MS] [--no-ready]'); process.exit(2); }
const exe = [process.env.BROWSER, 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Google/Chrome/Application/chrome.exe', '/usr/bin/google-chrome', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].find(p => p && existsSync(p));
if (!exe) { console.error('no Edge or Chrome found; set BROWSER to its path'); process.exit(2); }

const profile = mkdtempSync(join(tmpdir(), 'dc-browse-')), sleep = ms => new Promise(r => setTimeout(r, ms)), t0 = Date.now();
const child = spawn(exe, [...(process.argv.includes('--headed') ? ['--start-maximized', '--window-position=0,0', '--inprivate', '--disable-sync', '--force-device-scale-factor=1'] : ['--headless=new']), '--remote-debugging-port=0', `--user-data-dir=${profile}`, '--no-first-run', '--disable-extensions', '--enable-gpu', '--ignore-gpu-blocklist',
  '--autoplay-policy=no-user-gesture-required', '--mute-audio', `--window-size=${w},${h}`, 'about:blank'], { stdio: 'ignore' });
const quit = code => { try { process.platform === 'win32' ? execSync(`taskkill /PID ${child.pid} /T /F`, { stdio: 'ignore' }) : child.kill('SIGKILL'); } catch {}
  for (let i = 0; i < 5; i++) try { rmSync(profile, { recursive: true, force: true }); break; } catch { execSync(process.platform === 'win32' ? 'ping -n 2 127.0.0.1 > NUL' : 'sleep 1'); }
  process.exit(code); };
process.on('uncaughtException', e => { console.error(String(e)); quit(2); });

let port; // the browser writes the port it picked into its profile folder
for (let i = 0; i < 100 && !port; i++) { await sleep(100); try { port = +readFileSync(join(profile, 'DevToolsActivePort'), 'utf8').split('\n')[0]; } catch {} }
if (!port) throw new Error('browser did not start');
const page = (await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()).find(t => t.type === 'page');
const ws = new WebSocket(page.webSocketDebuggerUrl), pending = new Map(), errors = [], requests = [];
let id = 0;
await new Promise((ok, bad) => { ws.onopen = ok; ws.onerror = bad; });
const send = (method, params = {}) => new Promise((ok, bad) => { pending.set(++id, [ok, bad]); ws.send(JSON.stringify({ id, method, params })); });
ws.onmessage = m => { const d = JSON.parse(m.data);
  if (d.id) { const [ok, bad] = pending.get(d.id); pending.delete(d.id); d.error ? bad(new Error(d.error.message)) : ok(d.result); }
  else if (d.method === 'Network.requestWillBeSent' && !/^(data|blob):/.test(d.params.request.url)) requests.push(d.params.request.url);
  else if (d.method === 'Runtime.exceptionThrown') errors.push(d.params.exceptionDetails.exception?.description || d.params.exceptionDetails.text);
  else if (d.method === 'Runtime.consoleAPICalled' && ['error', 'assert'].includes(d.params.type)) errors.push(d.params.args.map(a => a.value ?? a.description).join(' '));
  else if (d.method === 'Log.entryAdded' && d.params.entry.level === 'error' && !/favicon/.test(d.params.entry.url || '')) errors.push(d.params.entry.text + ' ' + (d.params.entry.url || '')); };
const run = async (expression, timeout = wait) => { // evaluate in the page; awaits promises; returns the value or throws
  let timer;
  const deadline = new Promise((_, reject) => { timer = setTimeout(() => reject(new Error('timed out after ' + timeout + ' ms')), timeout); });
  const r = await Promise.race([send('Runtime.evaluate', { expression: `(async () => (${expression}\n))()`, awaitPromise: true, returnByValue: true }), deadline]).finally(() => clearTimeout(timer));
  if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
  return r.result.value; };

await send('Runtime.enable'); await send('Log.enable'); await send('Page.enable'); await send('Network.enable');
await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: false });
await send('Page.navigate', { url });
if (process.argv.includes('--headed')) {
  // Edge may open its OS-account sync prompt even with --no-first-run. Only this private process's prompt is closed.
  await sleep(1000);
  const { targetInfos } = await send('Target.getTargets');
  for (const t of targetInfos) if (t.url === 'edge://sync-confirmation-dialog/') await send('Target.closeTarget', { targetId: t.targetId });
  await send('Page.bringToFront');
  if (process.platform === 'win32') execFileSync('powershell', ['-NoProfile', '-Command', `Add-Type -TypeDefinition 'using System; using System.Runtime.InteropServices; public class BenchmarkWindow { [DllImport("user32.dll")] public static extern bool ShowWindowAsync(IntPtr h, int n); [DllImport("user32.dll")] public static extern bool SetForegroundWindow(IntPtr h); }'; $benchmarkHandle = (Get-Process -Id ${child.pid}).MainWindowHandle; [BenchmarkWindow]::ShowWindowAsync($benchmarkHandle, 3) | Out-Null; [BenchmarkWindow]::SetForegroundWindow($benchmarkHandle) | Out-Null`], { stdio: 'ignore' });
}
let ready = false, pageReady = false, result, failed = false;
const noReady = process.argv.includes('--no-ready');
for (const end = Date.now() + (process.argv.includes('--headed') ? Math.min(wait, 30000) : wait); Date.now() < end && !pageReady && !errors.length; await sleep(250)) {
  // Keep at most one probe in flight: a busy renderer may not answer within five seconds.
  pageReady = await run(noReady ? 'document.readyState === "complete" && location.href !== "about:blank"' : 'document.readyState === "complete" && !!(window.dev && window.dev.ready)', Math.max(1, end - Date.now())).catch(() => false);
}
ready = !noReady && pageReady;
if (!pageReady) await sleep(settle); // not the game's dev mode: just give the page time
if (cpu) { await send('Profiler.enable'); await send('Profiler.start'); }
try { if (expr) result = await run(expr); } catch (e) { errors.push(String(e.message || e)); failed = true; }
if (cpu) {
  const { profile: p } = await send('Profiler.stop');
  const nodes = new Map(p.nodes.map(n => [n.id, n])), parent = new Map(), totals = new Map();
  for (const n of p.nodes) for (const child of n.children || []) parent.set(child, n.id);
  const key = n => JSON.stringify([n.callFrame.functionName, n.callFrame.url, n.callFrame.lineNumber, n.callFrame.columnNumber]);
  const entry = n => {
    const k = key(n);
    if (!totals.has(k)) totals.set(k, { function: n.callFrame.functionName || '(anonymous)', file: n.callFrame.url,
      line: n.callFrame.lineNumber + 1, column: n.callFrame.columnNumber + 1, selfMs: 0, inclusiveMs: 0 });
    return totals.get(k);
  };
  for (let i = 0; i < (p.samples || []).length; i++) {
    const ms = (p.timeDeltas?.[i] || 0) / 1000, seen = new Set();
    let n = nodes.get(p.samples[i]);
    if (n) entry(n).selfMs += ms;
    while (n) {
      const k = key(n);
      if (!seen.has(k)) { entry(n).inclusiveMs += ms; seen.add(k); }
      n = nodes.get(parent.get(n.id));
    }
  }
  const frames = Number.isFinite(result?.frames) && result.frames > 0 ? result.frames : null;
  const functions = [...totals.values()].map(e => ({ ...e, selfMsPerFrame: frames ? e.selfMs / frames : null,
    inclusiveMsPerFrame: frames ? e.inclusiveMs / frames : null })).sort((a, b) => b.selfMs - a.selfMs);
  writeFileSync(cpu, JSON.stringify({ frames, durationMs: (p.endTime - p.startTime) / 1000, samples: p.samples?.length || 0, functions }, null, 2));
}
if (shot) writeFileSync(shot, Buffer.from((await send('Page.captureScreenshot', { format: 'png' })).data, 'base64'));
console.log(JSON.stringify({ result, errors, ready, ms: Date.now() - t0, requests }, null, 1));
quit(errors.length || failed ? 1 : 0);
