// Loading UI and saved choices, independent of the renderer and the game.
import { t, setLang } from './i18n.js';

const $ = id => document.getElementById(id);
const menu = $('menu'), overlay = $('o'), status = $('boot-status'), progress = $('boot-progress');
const retry = $('boot-retry'), advice = $('boot-advice'), resolution = $('pr'), language = $('pl');
const panel = $('p'), qualityButtons = [...panel.querySelectorAll('[data-q]')];
const isDev = new URLSearchParams(location.search).has('dev');
const KEY = 'dreamcore.settings', LOAD_KEY = 'dreamcore.loading';
const levels = [{ scale: .6, msaa: 2, ao: .5 }, { scale: .85, msaa: 2, ao: .5 }, { scale: 1, msaa: 4, ao: 1 }]; // render scale, samples and AO resolution
const sizes = [0, 720, 1080, 1440, 2160]; // 0 is the window's native resolution
const s = { vol: 100, mus: 100, muted: false, q: 2, res: 0, fps: true, vsync: true, lang: 'auto' };
function loadSettings() {
  let saved;
  try { saved = JSON.parse(localStorage.getItem(KEY)); } catch {}
  if (!saved) return false;
  Object.assign(s, {
    vol: Math.min(100, Math.max(0, +saved.vol || 0)), mus: Math.min(100, Math.max(0, +(saved.mus ?? 100) || 0)),
    muted: !!saved.muted, q: [0, 1, 2].includes(saved.q) ? saved.q : 2, res: sizes.includes(saved.res) ? saved.res : 0,
    fps: saved.fps !== false, vsync: saved.vsync !== false, lang: ['en', 'zh'].includes(saved.lang) ? saved.lang : 'auto',
  });
  return true;
}
const saveSettings = () => { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch {} };
function syncChoices() {
  resolution.value = s.res; language.value = s.lang;
  qualityButtons.forEach((button, i) => button.setAttribute('aria-pressed', i === s.q));
  setLang(s.lang);
}
let saved = loadSettings(), automatic = !saved && !isDev, recovering = false;
if (!isDev) try { recovering = localStorage.getItem(LOAD_KEY) === '1'; } catch {}
if (automatic) {
  const mem = navigator.deviceMemory || 0;
  if (matchMedia('(pointer:coarse)').matches) s.q = mem >= 8 ? 1 : 0;
  else if (mem > 0 && mem <= 4) s.q = 0;
}
const checkGPU = automatic && s.q === 2;
if (recovering) s.q = Math.max(0, s.q - 1);
function choose(changes) {
  if ('q' in changes) automatic = recovering = false;
  Object.assign(s, changes); saved = true; saveSettings(); syncChoices();
}
const queued = {};
// A retry also works when the browser denies local storage. Keep the choice for one reload.
const pending = history.state?.dreamcoreRetry;
if (pending) {
  const { q, res, lang } = pending;
  if ([0, 1, 2].includes(q) && sizes.includes(res) && ['auto', 'en', 'zh'].includes(lang)) Object.assign(queued, { q, res, lang });
  const { dreamcoreRetry, ...rest } = history.state;
  try { history.replaceState(rest, ''); } catch {}
}
if ('q' in panel.dataset) queued.q = +panel.dataset.q;
if ('pr' in panel.dataset) queued.res = +panel.dataset.pr;
if ('pl' in panel.dataset) queued.lang = panel.dataset.pl;
if (Object.keys(queued).length) choose(queued); else syncChoices();
panel.onclick = panel.onchange = null;
qualityButtons.forEach((button, i) => button.onclick = () => choose({ q: i }));
resolution.onchange = () => choose({ res: +resolution.value });
language.onchange = () => choose({ lang: language.value });

const clearLoading = () => { try { localStorage.removeItem(LOAD_KEY); } catch {} };
const markLoading = () => { if (!isDev) try { localStorage.setItem(LOAD_KEY, '1'); } catch {} };
let loadTimer = 0, contextLost = false, failed = false, ready = false;
if (!isDev) addEventListener('pagehide', () => {
  clearTimeout(loadTimer);
  if (!contextLost) clearLoading(); // closing or reloading during startup is not a graphics failure
});
retry.onclick = () => {
  clearLoading();
  const { q, res, lang } = s;
  try { history.replaceState({ ...history.state, dreamcoreRetry: { q, res, lang } }, ''); } catch {}
  location.reload();
};

const message = (element, key) => { element.dataset.t = key; element.textContent = t(key); };
function fail(error, key = 'loadError') {
  if (failed || ready) return;
  failed = true;
  if (error) console.error(error);
  message(status, key);
  message(advice, key === 'graphicsError' ? 'graphicsAdvice' : 'retryAdvice');
  progress.hidden = true; advice.hidden = retry.hidden = false;
}
function watchContext(renderer) {
  const gl = renderer.getContext();
  const lost = () => {
    contextLost = true; clearTimeout(loadTimer); markLoading();
    fail(null, 'contextLost');
  };
  renderer.domElement.addEventListener('webglcontextlost', lost);
  if (gl.isContextLost()) lost();
  if (automatic && checkGPU && !contextLost) try {
    const info = gl.getExtension('WEBGL_debug_renderer_info');
    const gpu = info ? String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL) || '') : '';
    if (/intel/i.test(gpu) && !/arc/i.test(gpu)) s.q = recovering ? 0 : 1;
  } catch {}
  if (saved || recovering) saveSettings();
  syncChoices();
}
let lastYield = 0;
async function paint() {
  if (failed) throw new Error('Startup stopped');
  await new Promise(resolve => {
    // Leave an input task and a rendering opportunity between expensive startup phases.
    // The timer also lets a background tab start when its animation frames are suspended.
    const finish = () => { cancelAnimationFrame(raf); clearTimeout(timer); resolve(); };
    const timer = setTimeout(finish, 60);
    const raf = requestAnimationFrame(() => setTimeout(finish, 0));
  });
  lastYield = performance.now();
  if (failed) throw new Error('Startup stopped');
}
async function checkpoint(step, completed) {
  if (failed) throw new Error('Startup stopped');
  message(status, step); progress.value = completed;
  await paint();
}
async function breathe(completed) {
  if (completed != null && !failed) progress.value = completed;
  if (!ready && (failed || performance.now() - lastYield >= 50)) await paint();
}
function finishLoading() {
  if (failed) return false;
  ready = true; progress.value = progress.max;
  message($('s'), 'start');
  $('boot').hidden = true; overlay.hidden = overlay.disabled = false; delete menu.dataset.boot;
  if (!isDev && !contextLost) loadTimer = setTimeout(clearLoading, 15000);
  return true;
}

export { s, levels, qualityButtons, loadSettings, saveSettings, syncChoices, markLoading, watchContext, fail, checkpoint, breathe, finishLoading };
