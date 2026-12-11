// The places a player can find: each one or more zone ids (several zones can make one place), its name i18n.js's string keyed by its
// first. A place is found the first time the player's zone is one of its zones (player.js calls enter()); found places are saved under
// their own key. Shown as the panel's count (index.html #pn) and, top right during play, the same count (#n), which names a place for four seconds the first time it is found.
import { t } from './i18n.js';
const places = [['bA', 'bB', 'bC'], ['pH'], ['pC'], ['pN'], ['pG'], ['pV'], ['hT'], ['hV'], ['hG'], ['hL'], ['mL'], ['sP'], ['cN'], ['pK'], ['fD'],
  ['nL'], ['sK'], ['lW', 'lX'], ['mT'], ['gH'], ['pB', 'pE'], ['sL'], ['cT'], ['lG'], ['lC'], ['lD'], ['cP'], ['dA'], ['sR']];
const KEY = 'dreamcore.places', note = document.getElementById('n'), count = document.getElementById('pn');
let found = new Set();
let back = 0; // the timer that puts the count back after a place was named
const shown = () => { note.hidden = !!(window.dev && !dev.tips); // under ?dev (the photo and test tools) only when a hook asks, as the door notice
  count.textContent = `${found.size} / ${places.length}`; note.textContent = `${t('found')}  ${count.textContent}`; return count.textContent; }; // settings.js calls it when the language changes
function load() { // also the test's stand-in for a reload (settings.js load() calls it)
  found = new Set();
  try { const v = JSON.parse(localStorage.getItem(KEY)); if (Array.isArray(v)) for (const k of v) if (places.some(p => p[0] === k)) found.add(k); } catch {} // unknown or damaged: ignored
  shown();
}
function enter(zone, quiet) { // quiet: the place you start in, counted without a notice
  const p = places.find(p => p.includes(zone.id)); if (!p || found.has(p[0])) return;
  found.add(p[0]); try { localStorage.setItem(KEY, JSON.stringify([...found])); } catch {}
  const n = shown();
  if (quiet || note.hidden) return;
  note.textContent = `${t(p[0])}  ·  ${n}` + (found.size === places.length ? '\n' + t('every') : '');
  note.getAnimations().forEach(a => a.cancel());
  note.animate([{ opacity: .5 }, { opacity: .95, offset: .12 }, { opacity: .95, offset: .8 }, { opacity: .5 }], 4000); clearTimeout(back); back = setTimeout(shown, 4000);
}
load();
export { enter, load, shown, places };
