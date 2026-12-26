// Hopper's control settings: how the thumb stick, the buttons and the keys are read. They're kept on this device, and they only change
// what the game hears from your hands, never how the car drives, so every time on a board is still fair.
export const ACTS = [['KeyW', 'Go'], ['KeyS', 'Brake'], ['KeyA', 'Left'], ['KeyD', 'Right'], ['Space', 'Jump'], ['ShiftLeft', 'Drift'], ['KeyQ', 'Roll left'], ['KeyE', 'Roll right'], ['KeyC', 'Camera'], ['KeyR', 'Restart']];
const OWN = new Set(ACTS.map(a => a[0])), OK = /^(Key[A-Z]|Digit\d|Numpad\w+|Space|Shift(Left|Right)|Comma|Period|Slash|Semicolon|Quote|Bracket(Left|Right)|Backslash|Backquote|Minus|Equal)$/;
const FIRST = { sens: 100, keys: 100, size: 100, vol: 100, auto: false, left: false, flip: false, plain: false, noline: false, map: {} };
const NAME = { Space: 'Space', ShiftLeft: 'Shift', Comma: ',', Period: '.', Slash: '/', Semicolon: ';', Quote: "'", BracketLeft: '[', BracketRight: ']', Backslash: '\\', Backquote: '`', Minus: '-', Equal: '=', NumpadEnter: 'Num Enter' };
const same = c => c === 'ShiftRight' ? 'ShiftLeft' : c, nameOf = c => NAME[c] || c.replace(/^Key|^Digit/, '').replace(/^Numpad/, 'Num ');
const num = (v, a, b, d) => typeof v === 'number' && v >= a && v <= b ? v : d;

export function makeControls({ $, get, put, root, changed, closed, sound }) {
  const set = { ...FIRST, map: {} }, box = $('hopt'); let wait = null, backTo = null;
  const old = get('hop-controls', {}) || {};
  set.sens = num(old.sens, 50, 200, 100); set.keys = num(old.keys, 20, 100, 100); set.size = num(old.size, 75, 120, 100); set.vol = num(old.vol, 0, 100, 100); for (const k of ['auto', 'left', 'flip', 'plain', 'noline']) set[k] = old[k] === true;
  // two actions never share a key: anything odd in a saved map puts all the keys back
  const map = Object.entries(old.map || {}).filter(([a, k]) => OWN.has(a) && typeof k === 'string' && OK.test(k)); set.map = Object.fromEntries(map); const keyOf = a => set.map[a] || a; if (new Set(ACTS.map(a => keyOf(a[0]))).size < ACTS.length) set.map = {};
  // the key you pressed, as the one the game knows: with Go on T, T comes out as KeyW, and W on its own does nothing
  const code = e => { const c = same(e.code), a = ACTS.find(([a]) => keyOf(a) === c); return a ? a[0] : OWN.has(c) ? '' : c };
  const labels = () => { for (const el of document.querySelectorAll('[data-key]')) el.textContent = el.dataset.key.split(' ').map(a => nameOf(keyOf(a))).join('') };
  const apply = () => { root.classList.toggle('lefty', set.left); root.style.setProperty('--ui', ui()); labels(); changed(set) };
  const ui = () => Math.min(set.size / 100, Math.max(.75, Math.min(innerWidth, innerHeight) / 312));   // never so big that the stick and the buttons touch
  const save = () => { put('hop-controls', set); apply() };
  const paint = () => {
    for (const k of ['sens', 'keys', 'size', 'vol']) { const i = $('ho-' + k), v = k === 'vol' && sound.off() ? 0 : set[k]; i.value = v; i.nextElementSibling.textContent = v + '%' }
    for (const k of ['auto', 'left', 'flip', 'plain', 'noline']) $('ho-' + k).checked = set[k];
    $('hokeys').innerHTML = ACTS.map(([a, n]) => `<button type="button" data-a="${a}" class="${wait === a ? 'on' : ''}"><span>${n}</span><kbd>${wait === a ? 'Press a key' : nameOf(keyOf(a)).replace(/&/g, '&amp;').replace(/</g, '&lt;')}</kbd></button>`).join('');
  };
  const say = t => { $('honote').textContent = t };
  const open = () => { backTo = document.activeElement; wait = null; say(''); box.hidden = false; paint(); $('hox').focus({ preventScroll: true }); changed(set) };
  const close = () => { if (box.hidden) return; box.hidden = true; wait = null; closed(backTo) };
  for (const k of ['sens', 'keys', 'size', 'vol']) $('ho-' + k).oninput = () => { set[k] = +$('ho-' + k).value; if (k === 'vol') sound.set(set.vol); save(); $('ho-' + k).nextElementSibling.textContent = set[k] + '%' };
  for (const k of ['auto', 'left', 'flip', 'plain', 'noline']) $('ho-' + k).onchange = () => { set[k] = $('ho-' + k).checked; save() };
  $('hokeys').onclick = e => { const b = e.target.closest('[data-a]'); if (!b) return; wait = wait === b.dataset.a ? null : b.dataset.a; say(''); paint(); $('hokeys').querySelector(`[data-a="${b.dataset.a}"]`).focus() };
  $('horeset').onclick = () => { Object.assign(set, FIRST, { map: {} }); wait = null; sound.set(100); save(); paint(); say('Everything is back to normal.') };
  $('hox').onclick = close;
  // first in line, so a key pressed here never reaches the game
  addEventListener('keydown', e => { if (box.hidden) return; e.stopImmediatePropagation(); if (e.key === 'Escape') { e.preventDefault(); if (wait) { wait = null; paint() } else close(); return }
    if (!wait || e.key === 'Tab') return; e.preventDefault(); if (e.repeat) return; const c = same(e.code), a = wait, n = ACTS.find(x => x[0] === a)[1];
    if (!OK.test(c) || e.ctrlKey || e.metaKey || e.altKey) { say("That key can't be used. Try another one."); return }
    const was = keyOf(a), other = ACTS.find(([b]) => b !== a && keyOf(b) === c); set.map[a] = c; if (other) set.map[other[0]] = was; wait = null; save(); paint(); say(other ? `${n} is now ${nameOf(c)}, and ${other[1]} is ${nameOf(was)}.` : `${n} is now ${nameOf(c)}.`); $('hokeys').querySelector(`[data-a="${a}"]`).focus() }, true);
  addEventListener('keyup', e => { if (!box.hidden && e.code === 'Space' && e.target.closest?.('#hokeys')) e.preventDefault() }, true);   // Space, once chosen, shouldn't press the button again
  addEventListener('resize', apply);
  return { set, code, apply, open, close, ui, get on() { return !box.hidden } };
}
