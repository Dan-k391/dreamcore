// Settings: the panel shown while paused (index.html #p: volume, mute, music level, quality, resolution, fps, vsync, language), the fps readout (#f), and their saved choices.
import { renderer, camera } from './core.js';
import { sound } from './audio.js';
import { setQuality } from './post.js';
import { setLang } from './i18n.js';
import { load as loadPlaces, shown as showPlaces } from './places.js';

// Low and Medium chosen from tools/perf-style timings (see the commit): render scale, scene MSAA samples, AO resolution. High: what the game always drew.
const levels = [{ scale: .6, msaa: 2, ao: .5 }, { scale: .85, msaa: 2, ao: .5 }, { scale: 1, msaa: 4, ao: 1 }];
const $ = id => document.getElementById(id), o = $('o'), isDev = new URLSearchParams(location.search).has('dev'), KEY = 'dreamcore.settings', LOAD_KEY = 'dreamcore.loading';
const s = { vol: 100, mus: 100, muted: false, q: 2, res: 0, fps: true, vsync: true, lang: 'auto' }, sizes = [0, 720, 1080, 1440, 2160]; // res: lines drawn, 0 the window's own ("native")
const hooks = {}; // main.js's: vsync(on) switches the frame loop; settings.js's: frame(t), called once per game frame, feeds the fps readout and dynamic resolution
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch {} }; // a private window may refuse storage: the settings then last the visit
const qBtns = [...$('p').querySelectorAll('[data-q]')], f = $('f'), fpsTxt = f.querySelector('b'), cv = f.querySelector('canvas');

// First-visit hardware detection (!isDev only): mobile/low-RAM start Low, Intel iGPU (non-Arc) starts Medium, dedicated desktop stays High.
function detectQuality() {
  const mem = navigator.deviceMemory || 0;
  if (typeof matchMedia === 'function' && matchMedia('(pointer:coarse)').matches) return mem >= 8 ? 1 : 0;
  if (mem > 0 && mem <= 4) return 0;
  try {
    const gl = renderer.getContext(), dbg = gl?.getExtension('WEBGL_debug_renderer_info');
    const r = dbg ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || '') : '';
    if (/intel/i.test(r) && !/arc/i.test(r)) return 1;
  } catch {}
  return 2;
}

// Dynamic resolution (!isDev && native resolution only): trims render scale smoothly when frame times miss 60 fps, never touching saved s.q / s.res.
let dynScale = 1, dynAcc = 0, dynN = 0, dynMax = 0, dynSlow = 0, dynFast = 0, dynSkip = 0;
const dynClear = () => { dynAcc = dynN = dynMax = 0; };
const dynReset = () => { dynScale = 1; dynSlow = dynFast = dynSkip = 0; dynClear(); };
function applyQuality() {
  const lv = levels[s.q];
  setQuality({ ...lv, scale: lv.scale * (!isDev && s.res === 0 ? dynScale : 1), res: s.res });
}
function dynTick(dt) {
  if (dt <= 0 || dt > 500) { dynClear(); return; }
  if (dynSkip > 0) { dynSkip--; return; }
  dynAcc += dt; dynN++; if (dt > dynMax) dynMax = dt;
  const win = o.style.display !== 'none' ? 500 : 1000; // faster behind the start overlay so scaling settles before play
  if (dynAcc < win) return;
  const avg = dynN > 2 ? (dynAcc - dynMax) / (dynN - 1) : dynAcc / dynN; // drop the single longest frame so one hitch never resizes
  dynClear();
  if (dynScale === 1 && avg <= 17.6) { dynSlow = dynFast = 0; return; } // fast GPU at full scale: zero resizes, zero overhead
  if (avg > 17.6) {
    dynFast = 0;
    if (++dynSlow >= 2) {
      dynSlow = 0;
      const ratio = Math.min(.94, Math.max(.75, Math.sqrt(16 / avg)));
      const next = Math.max(.5, +(dynScale * ratio).toFixed(3));
      if (dynScale - next >= dynScale * .04 || (next === .5 && dynScale > .52)) { dynScale = next; dynSkip = 2; applyQuality(); }
    }
  } else if (dynScale < 1 && avg < 12.5) {
    dynSlow = 0;
    if (++dynFast >= 3) {
      dynFast = 0;
      let next = Math.min(1, +(dynScale + .06).toFixed(3));
      if (1 - next < .04) next = 1;
      if (next - dynScale >= .04 || (next === 1 && dynScale < 1)) { dynScale = next; dynSkip = 2; applyQuality(); }
    }
  } else {
    dynSlow = dynFast = 0;
  }
}

function apply() {
  sound.onchange = null; sound.set((s.vol / 100) ** 2, s.muted, (s.mus / 100) ** 2); sound.onchange = fromSound; // squared: even steps sound even
  applyQuality(); $('pr').value = s.res; setLang(s.lang); $('pl').value = s.lang; showPlaces();
  $('pv').value = s.vol; $('pu').value = s.mus; $('pm').setAttribute('aria-pressed', s.muted); $('pf').setAttribute('aria-pressed', s.fps); $('py').setAttribute('aria-pressed', s.vsync); hooks.vsync?.(s.vsync);
  qBtns.forEach((b, i) => b.setAttribute('aria-pressed', i === s.q));
  showFps(s.fps && (!isDev || window.dev?.fps)); // under ?dev (the photo and test tools) only when a hook asks
}
function fromSound() { s.muted = sound.muted; $('pm').setAttribute('aria-pressed', s.muted); save(); } // the M key
let booted = false;
function load() { // also the test's stand-in for a reload
  let v = null;
  try { v = JSON.parse(localStorage.getItem(KEY)); } catch {}
  if (v) Object.assign(s, { vol: Math.min(100, Math.max(0, +v.vol || 0)), mus: Math.min(100, Math.max(0, +(v.mus ?? 100) || 0)), muted: !!v.muted, q: [0, 1, 2].includes(v.q) ? v.q : 2, res: sizes.includes(v.res) ? v.res : 0, fps: v.fps !== false, vsync: v.vsync !== false, lang: ['en', 'zh'].includes(v.lang) ? v.lang : 'auto' });
  else if (!isDev && !booted) s.q = detectQuality();
  if (!isDev && !booted) {
    booted = true;
    let crashed = false;
    try { crashed = localStorage.getItem(LOAD_KEY) === '1'; } catch {}
    if (crashed && s.q > 0) { s.q--; save(); }
    try { localStorage.setItem(LOAD_KEY, '1'); } catch {}
  }
  loadPlaces(); apply();
}
const set = v => { if ('q' in v || 'res' in v) dynReset(); Object.assign(s, v); save(); apply(); };
$('pv').addEventListener('input', e => set({ vol: +e.target.value }));
$('pu').addEventListener('input', e => set({ mus: +e.target.value }));
$('pm').onclick = () => set({ muted: !s.muted });
$('pf').onclick = () => set({ fps: !s.fps });
$('py').onclick = () => set({ vsync: !s.vsync });
$('pr').onchange = e => set({ res: +e.target.value });
$('pl').onchange = e => set({ lang: e.target.value });
qBtns.forEach((b, i) => b.onclick = () => set({ q: i }));

// P opens the panel by pausing (Esc's way when the mouse is captured, the overlay directly in the bare-cursor mode) and closes it by resuming; F shows or hides the fps.
o.addEventListener('click', () => document.activeElement?.blur?.()); // a panel button keeping focus would catch Space (jump) during play
addEventListener('keydown', e => {
  if (e.repeat || isDev && !window.dev?.fps) return;
  if (e.code === 'KeyF') set({ fps: !s.fps });
  if (e.code === 'KeyG' && !(pos.hidden = !pos.hidden)) copyPos(); // shown: copied at once (the mouse is captured, so no click can)
  if (e.code !== 'KeyP') return;
  if (o.style.display !== 'none') o.click();
  else if (document.pointerLockElement) document.exitPointerLock();
  else { o.style.display = ''; for (const c of ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyQ', 'KeyE', 'KeyC', 'KeyV', 'KeyX', 'Space', 'ShiftLeft', 'ShiftRight', 'ControlLeft', 'ControlRight', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']) dispatchEvent(new KeyboardEvent('keyup', { code: c })); } // let go of held keys, as Esc does
});

// ---------- fps & frame timing: real intervals between game frames (main.js calls hooks.frame once each), HUD readout 4x/s + dynamic resolution ----------
const N = 512, dts = new Float32Array(N), g = cv.getContext('2d'), W = cv.width, H = cv.height, MAX = 50; // ms at the top of the graph: fixed, so the line holds still
let head = 0, last = 0, acc = 0, frames = 0, fpsOn = false;
document.addEventListener('visibilitychange', () => { last = 0; dynClear(); dynSlow = dynFast = 0; });
function tick(t) {
  if (document.hidden) { last = 0; dynClear(); return; }
  if (last) {
    const dt = t - last;
    if (fpsOn) { dts[head++ % N] = dt; acc += dt; frames++; if (acc >= 250) { draw(1000 * frames / acc); acc = frames = 0; } }
    if (!isDev && s.res === 0) dynTick(dt);
  }
  last = t;
  if (!pos.hidden && t - posAt > 100) { posAt = t; pos.textContent = posText(); }
}
// The position readout (G shows or hides it; shown, or clicked while the cursor is free, it is copied): x,z,yaw,pitch as the address takes them
// after # and as the photo tools' views do, with the field of view as a fifth number while zoomed. For reporting the exact view of a fault.
const yawPitch = () => { const d = camera.getWorldDirection(camera.position.clone()); return [Math.atan2(-d.x, -d.z), Math.asin(Math.max(-1, Math.min(1, d.y)))]; }; // from where the camera looks: its rotation's own angles are not these once it has turned past a quarter circle
const pos = $('g'), posText = () => [camera.position.x.toFixed(2), camera.position.z.toFixed(2), yawPitch()[0].toFixed(3), yawPitch()[1].toFixed(3), ...(camera.fov < 70 ? [Math.round(camera.fov)] : [])].join(',');
let posAt = 0;
const copyPos = () => { pos.textContent = posText(); navigator.clipboard?.writeText(pos.textContent).then(() => { pos.dataset.ok = 1; setTimeout(() => delete pos.dataset.ok, 1200); }, () => {}); }; // refused (no permission): the text is still there to select
pos.onclick = e => { e.stopPropagation(); copyPos(); };
function draw(fps) {
  fpsTxt.textContent = Math.round(fps) + ' fps'; f.dataset.fps = fps.toFixed(1);
  g.clearRect(0, 0, W, H);
  g.fillStyle = 'rgba(243,234,216,.6)'; g.font = '7px Georgia'; g.fillText('ms', 1, 7);
  g.fillStyle = 'rgba(243,234,216,.18)'; g.fillRect(12, H - 1 - Math.round(16.7 / MAX * (H - 2)), W - 12, 1); // 60 fps
  g.strokeStyle = '#efe1c2'; g.lineWidth = 1; g.beginPath();
  const per = 5, cols = W - 12, n = Math.min(head, cols * per); // 5 frames a pixel, the worst of them (a dip stays visible)
  for (let c = 0; c < cols; c++) { let m = 0; for (let k = 0; k < per; k++) { const i = head - n + c * per + k; if (i >= 0 && i < head) m = Math.max(m, dts[i % N]); }
    if (!m) continue; const y = H - 1 - Math.min(m, MAX) / MAX * (H - 2); c ? g.lineTo(12 + c + .5, y) : g.moveTo(12.5, y); }
  g.stroke();
}
function showFps(on) {
  const next = !!on;
  if (next && !fpsOn) acc = frames = 0;
  fpsOn = next; f.hidden = !fpsOn;
  const need = fpsOn || !isDev;
  if (need && !hooks.frame) { last = 0; hooks.frame = tick; } else if (!need) hooks.frame = null;
}

if (isDev && window.dev) Object.defineProperty(window.dev, 'settings', { value: { load, s, levels } }); // fps: set dev.fps = true, then dev.settings.load()
load();
export { s, hooks };
