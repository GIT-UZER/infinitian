// The garage: coins, the cars you own, and the shop. It all stays in this browser, like your best times.
// Finishing a map, the daily map and tricks earn coins. Tricks only count once you reach the goal, so starting over again and again earns nothing.
import { CARS, OWN, PAINT, carOf, inkOf, lookNo } from './hopper-cars.js?v=1';
import { swatches } from './hopper-party.js?v=2';
const FINISH = { e: 20, n: 30, h: 45, x: 60 }, DAILY = 40, STREAK = 10, BEST = 15, TRICKS = 45;
export const TRICK = { loop: ['Loop', 6], air: ['Big air', 4], zip: ['Nose dive', 2], cut: ['Shortcut', 10] };

// x: what hopper.js lends: {$, get, put, party, still, beep, show, home}
export function makeShop(x) {
  const { $, get, put, party } = x, root = $('game'), box = $('hshop');
  const read = () => { const b = get('hop-bank', null) || {}; return { n: Number.isFinite(b.n) && b.n > 0 ? Math.floor(b.n) : 0, own: Array.isArray(b.own) ? b.own.filter(i => CARS.some(c => c.id === i)) : [], ink: b.ink && typeof b.ink === 'object' ? b.ink : {}, done: Array.isArray(b.done) ? b.done.slice(-60) : [], day: b.day || '' } }, save = b => { put('hop-bank', b); paintCoins() };
  const owns = id => id === 'jeep' || read().own.includes(id), worn = () => { const h = get('hop-hue', 0); return Number.isInteger(h) && h >= 0 && owns(carOf(h).id) ? h : 0 };
  const inkFor = (car, set) => { const b = read(); if (set !== undefined) { b.ink[car.id] = set; put('hop-bank', b) } const k = b.ink[car.id]; return Number.isInteger(k) && (PAINT[k] || k === OWN && car.own) ? k : car.own ? OWN : inkOf(worn()) };
  // ---------- how a car is unlocked. Coins today. To unlock with ads later, add a way here: ready says if it can be used now, and pay gives back whether it went through ----------
  const WAYS = { coins: { ready: car => read().n >= car.price, label: car => `<i class="coin"></i>${car.price}`, short: car => `${car.price - read().n} more coins to go`, pay: async car => { const b = read(); if (b.n < car.price) return false; b.n -= car.price; save(b); return true } } }, way = WAYS.coins;

  // ---------- earning ----------
  let run = []; const reset = () => { run = [] };
  const trick = k => { run.push(k) };   // {of, level, daily, day, streak, isBest}: what was just finished. A map you've finished before pays half
  function earn(m) {
    const b = read(), again = b.done.includes(m.of), rows = [], add = (name, n) => { if (n > 0) rows.push([name, Math.round(n)]) };
    add(again ? 'Finished again' : 'Finished', (FINISH[m.level] || 20) * (again ? .5 : 1) * (m.part ?? 1)); if (m.isBest && again) add('New best', BEST);
    if (m.daily && b.day !== m.day) { add('Daily map', DAILY); add(`${m.streak} days in a row`, m.streak > 1 ? Math.min(10, m.streak) * STREAK : 0); b.day = m.day }
    let left = TRICKS; for (const k in TRICK) { const n = run.filter(t => t === k).length, got = Math.min(left, n * TRICK[k][1]); left -= got; add(TRICK[k][0] + (n > 1 ? ` ×${n}` : ''), got) }
    if (!again) b.done = [...b.done, m.of].slice(-60); const sum = rows.reduce((a, r) => a + r[1], 0); b.n += sum; save(b); reset(); return { rows, sum, n: b.n };
  }
  // on the finish card: what you got, counting up
  function card(tally) { const el = $('hecoins'); if (!tally) { el.hidden = true; return } const { rows, sum, n } = tally, near = CARS.find(c => !owns(c.id)); el.hidden = false; el.innerHTML = `<b><i class="coin"></i>+${sum}</b><span>${rows.map(([a, v]) => `${a} <b>${v}</b>`).join(' · ')}</span><button type="button">${near ? n >= near.price ? `You can get ${near.name}!` : `${near.name}: ${n} of ${near.price}` : 'Garage'}</button>`; el.querySelector('button').onclick = open; if (!x.still) { el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop') } [880, 1175].forEach((f, i) => x.beep(f, f, .09, 'square', .07, i * .07))}

  // ---------- the shop ----------
  let look = 0, from = 'menu', busy = false; const paintCoins = () => { const n = read().n; for (const e of document.querySelectorAll('.hcoins')) e.textContent = n.toLocaleString('en-US') };
  function paint() {
    const car = carOf(look), have = owns(car.id), on = worn() === look; paintCoins();
    $('hslist').innerHTML = CARS.map(c => `<li><button type="button" data-c="${c.id}" aria-pressed="${c === car}"><i style="--c:${(c.own || PAINT[inkFor(c)] || PAINT[0])[1]}"></i><span><b>${c.name}</b><small>${c.about}</small></span><em>${carOf(worn()) === c ? 'Driving' : owns(c.id) ? 'Yours' : way.label(c)}</em></button></li>`).join('');
    for (const b of $('hslist').querySelectorAll('button')) b.onclick = () => { const c = CARS.find(c => c.id === b.dataset.c); view(lookNo(c, inkFor(c))); $('hslist').querySelector('[aria-pressed=true]').focus() };
    $('hsinks').innerHTML = swatches(look); for (const b of $('hsinks').children) b.onclick = () => { const k = +b.dataset.k; if (have) inkFor(car, k); view(lookNo(car, k)); if (have && carOf(worn()) === car) party.drive(look); paint(); $('hsinks').querySelector('[aria-pressed=true]').focus() };
    const go = $('hsgo'); go.disabled = busy || !have && !way.ready(car) || have && on; go.innerHTML = have ? on ? 'Driving this' : 'Drive this' : way.ready(car) ? `Get it ${way.label(car)}` : way.short(car); $('hsnote').textContent = have ? 'Every car drives the same, so times stay fair.' : way.ready(car) ? 'Try the colours first. You can change them any time.' : 'Finish maps and do tricks to earn coins.';
  }
  const view = h => { look = h; party.show(h); paint() };
  async function buy() { const car = carOf(look); if (busy) return; if (!owns(car.id)) { busy = true; let ok = false; try { ok = await way.pay(car) } finally { busy = false } if (!ok) return paint(); const b = read(); b.own.push(car.id); b.ink[car.id] = inkOf(look); save(b); [523, 659, 784, 1047].forEach((f, i) => x.beep(f, f, .18, 'square', .1, i * .09)) } party.drive(look); paint(); $('hsx').focus() }
  function open() { from = root.dataset.s; look = worn(); x.show('shop'); view(look); $('hslist').querySelector('[aria-pressed=true]').focus({ preventScroll: true }) }
  function close() { if (root.dataset.s !== 'shop') return; party.show(null); from === 'end' ? x.show('end') : x.home(); (from === 'end' ? $('hecoins').querySelector('button') || $('heagain') : $('hshopb')).focus({ preventScroll: true }) }
  $('hsgo').onclick = buy; $('hsx').onclick = close; $('hshopb').onclick = open; box.addEventListener('keydown', e => { if (e.key === 'Escape') { e.preventDefault(); close() } });
  addEventListener('storage', e => { if (e.key === 'hop-bank') { paintCoins(); if (root.dataset.s === 'shop') paint() } });
  paintCoins(); return { owns, inkFor, worn, trick, reset, earn, card, open, close, get on() { return root.dataset.s === 'shop' }, get n() { return read().n } };
}
