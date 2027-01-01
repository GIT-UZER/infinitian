// Shared by every game with a daily, and the home page: which rounds today has, days in a row, and sharing.
// Everything stays in this browser (no server). Days change at midnight New York time.
//   Daily.day()                     today, like "2027-01-01"
//   Daily.picks(game, names, n, day) the day's n names: the same for everyone, and none comes back until the list runs out.
//                                   Changing a list changes its picks, today's too, so add to PLACES, WORDS or plot.json near midnight
//   Daily.mark(game, day)           finished that day's game. Daily.streak(game) and Daily.done(game) read it back
//   Daily.foot(game)                HTML for the end of a daily: days in a row, when the next one comes, another daily to play
//   Daily.share(button, text)       the phone's share menu, or copies on a computer
window.Daily = (() => {
  const GAMES = { dive: ['Daily Dive', 'infinitian.html#daily'], wordle: ['Wordle', 'wordle.html#daily'], geo: ['Geo Dive', 'geo.html#daily'], plot: ['Draw the Plot', 'plot.html#daily'], hopper: ['Hopper', 'hopper.html'], ski: ['Snowdown', 'snowdown.html'] };
  const FIRST = '2027-01-01', DAY = 864e5, KEY = 'dc-days';
  const get = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d } catch { return d } };
  const put = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)) } catch {} };

  // the date in New York, worked out by hand like in infinitian.html (time zone tools are slow to start on a weak computer)
  const off = ms => { const y = new Date(ms).getUTCFullYear(), sun = (m, n, h) => Date.UTC(y, m, 1 + (7 - new Date(Date.UTC(y, m, 1)).getUTCDay()) % 7 + 7 * (n - 1), h); return (ms >= sun(2, 2, 7) && ms < sun(10, 1, 6) ? 4 : 5) * 36e5 };
  const day = (ms = Date.now()) => new Date(ms - off(ms)).toISOString().slice(0, 10);
  const gap = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / DAY);
  const no = d => gap(FIRST, d) + 1;
  const left = () => { const n = Date.now(), m = Math.max(1, Math.ceil((DAY - (n - off(n)) % DAY) / 6e4)); return m < 60 ? m + ' min' : Math.floor(m / 60) + ' h ' + m % 60 + ' min' };

  const hash = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); h = Math.imul(h ^ h >>> 15, 2246822507); h = Math.imul(h ^ h >>> 13, 3266489909); return (h ^ h >>> 16) >>> 0 };
  function picks(game, names, n, d) {
    const len = Math.floor(names.length / n), i = Math.max(0, gap(FIRST, d)), turn = Math.floor(i / len); let order, recent = new Set();
    // the list is shuffled again each time it runs out, with the last few days' names moved to the back
    for (let t = 0; t <= turn; t++) {
      const all = names.map(x => [hash(`${game} ${t} ${x}`), x]).sort((a, b) => a[0] - b[0] || (a[1] < b[1] ? -1 : 1)).map(x => x[1]);
      order = [...all.filter(x => !recent.has(x)), ...all.filter(x => recent.has(x))]; recent = new Set(order.slice(0, len * n).slice(-5 * n));
    }
    return order.slice(i % len * n, i % len * n + n);
  }

  const NONE = { n: 0, last: '', best: 0 };
  function rec(game) {
    if (game === 'hopper') return { ...NONE, ...get('hop-streak', {}) };   // Hopper keeps its own
    const r = get(KEY, {})[game]; if (r) return r;
    if (game !== 'dive') return NONE;
    const l = [...new Set(get('dc-stats', {}).dailies || [])].sort(); if (!l.length) return NONE;   // dives from before this file
    let n = 1; while (n < l.length && gap(l[l.length - 1 - n], l[l.length - n]) === 1) n++;
    return { n, last: l[l.length - 1], best: n };
  }
  function mark(game, d) {
    let r = rec(game); if (d > r.last) { const n = r.last && gap(r.last, d) === 1 ? r.n + 1 : 1; r = { n, last: d, best: Math.max(n, r.best || 0) } }
    put(KEY, { ...get(KEY, {}), [game]: r });
  }
  const done = game => rec(game).last === day();
  const streak = game => { const r = rec(game); return r.last && gap(r.last, day()) <= 1 ? r.n : 0 };   // yesterday's still counts: today isn't over
  const best = game => rec(game).best || 0;
  const row = n => n === 1 ? '1 day in a row' : n + ' days in a row';

  function foot(game) {
    const next = Object.keys(GAMES).find(g => g !== game && !done(g));
    return `<div class="dfoot"><b>${row(streak(game))}</b><small>Next one in ${left()}</small>${next ? `<a href="${GAMES[next][1]}">Next daily: ${GAMES[next][0]}</a>` : '<small>That was every daily. See you tomorrow!</small>'}</div>`;
  }
  const css = document.createElement('style');
  css.textContent = '.dfoot{margin:10px 0 4px;text-align:center}.dfoot b{display:block;color:#ffc857;font-size:1.15rem}.dfoot small{display:block;color:#9fcfc4}.dfoot a{display:inline-block;margin-top:8px;padding:8px 14px;border:2px dashed #ffc857;color:#ffc857;text-decoration:none}.dfoot a:hover,.dfoot a:focus{background:#ffc85722}';
  document.head.append(css);

  const phone = () => !!navigator.share && matchMedia('(hover:none) and (pointer:coarse)').matches;
  async function share(b, text) {
    const was = b.dataset.was ??= b.textContent, say = t => { b.textContent = t; setTimeout(() => { b.textContent = was }, 1600) };
    if (phone()) try { return await navigator.share({ text }) } catch (e) { if (e.name === 'AbortError') return }   // closed the menu
    try { await navigator.clipboard.writeText(text); say('Copied!') } catch { prompt('Copy this:', text) }
  }
  return { GAMES, day, no, picks, mark, done, streak, best, row, foot, share, phone };
})();
