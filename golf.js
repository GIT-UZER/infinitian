// Deep Golf: the precision mode. Nine holes on the sea floor, one question per hole.
// Every answer is a swing: its depth (its points) is how many metres Inky hits the ball, straight at the pin.
// Overshoot and the next swing goes back. Stop within CUP metres of the pin and it drops; stop on the green (GREEN metres)
// and the next answer, whatever it is, putts it in.
// The 3D scene uses three.js from a CDN; if that can't load, the game still works with the card alone.
// Uses helpers from index.html (DATA, match, judge, loadBig, octoSrc, tier, SFX, store, ...).
const Golf = (() => {
  const HOLES = 9, CUP = 5, GREEN = 15, THREE_URL = 'https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.min.js';
  const NAMES = { '-3': 'ALBATROSS', '-2': 'EAGLE', '-1': 'BIRDIE', 0: 'PAR', 1: 'BOGEY', 2: 'DOUBLE BOGEY', 3: 'TRIPLE BOGEY' };
  const name = (n, par) => n === 1 ? 'HOLE IN ONE' : NAMES[n - par] || (n - par > 0 ? '+' + (n - par) : 'CONDOR');
  const toPar = n => n === 0 ? 'E' : n > 0 ? '+' + n : String(n);
  // every answer of a rarity flies the same distance, so a shot is a choice of club, not luck about an answer's exact points
  // (as many metres as it's worth points). Holes and shots are all in tens, so what's left can always be hit exactly or left on the green
  const CLUBS = { COMMON: 10, UNCOMMON: 30, RARE: 50, EPIC: 60, LEGENDARY: 70, MYTHIC: 80, ABYSSAL: 90, INFINITE: 100 };
  const carry = p => CLUBS[tier(p)[1]] || 10;
  const clubs = () => `<div class="legend">${TIERS.slice(0, -1).reverse().map(t => `<span style="--c:${t[2]}">${t[1]} ${CLUBS[t[1]]} m</span>`).join('')}</div>`;
  // what to say about a distance: the rarity that drops it in the cup, or else the one that stops on the green
  function advice(d) {
    if (d <= GREEN) return ['any answer putts it in', '#7ee081'];
    if (d > 100) return ['more than one swing', '#9fcfc4'];
    const near = g => TIERS.slice(0, -1).reverse().find(t => Math.abs(CLUBS[t[1]] - d) <= g), hit = near(CUP), t = hit || near(GREEN);
    return [`${/^[AEIOU]/.test(t[1]) ? 'an' : 'a'} ${t[1]} answer ${hit ? 'goes in' : 'reaches the green'}`, t[2]];
  }
  let T = null, loadT = null, root = null, holes = [], h = 0, ball = 0, strokes = 0, used = new Set(), card = [], busy = false, run = 0;
  const el = id => document.getElementById(id);
  // the maps: each hole of a round is on the next one
  const MAPS = [
    { name: 'CORAL REEF', water: '#0d4f7a', fog: [25, 230], sky: '#9ff0ff', gnd: '#1a2a3a', hemi: 1.6, sun: 1.4, shafts: .13, bub: '#cffff4',
      sand: ['#c4ac74', '#7a6a58'], fair: ['#2f9a72', '#278a64'], rough: '#3f7f5c', green: '#5fe0b0', rock: '#5a6f7e', rocks: 70,
      coral: ['#ff7bac', '#ff9f43', '#c58bff', '#ff5e7a', '#ffc857'], corals: 60, kelp: '#3f9a4c', kelps: 46, kelpH: [6, 18], fish: 12 },
    { name: 'KELP FOREST', water: '#0f5a4e', fog: [18, 180], sky: '#b8ffcf', gnd: '#14261c', hemi: 1.4, sun: 1.1, shafts: .2, bub: '#e0ffe8',
      sand: ['#9c9a6a', '#5e5a44'], fair: ['#3a8f4e', '#327f44'], rough: '#2f6a3c', green: '#7fdc8a', rock: '#4f6a58', rocks: 40,
      coral: ['#d8e86a', '#ff9f43'], corals: 14, kelp: '#4a8f32', kelps: 190, kelpH: [14, 32], fish: 22 },
    { name: 'SHIPWRECK BAY', water: '#123a5c', fog: [18, 180], sky: '#8fc4e8', gnd: '#151a22', hemi: 1.2, sun: .9, shafts: .1, bub: '#cfe8f4',
      sand: ['#8f8a7a', '#5a5650'], fair: ['#2c7a6a', '#256b5c'], rough: '#355a50', green: '#58c9a8', rock: '#4a5560', rocks: 50,
      coral: ['#ff7bac', '#c58bff'], corals: 24, kelp: '#3f7a4c', kelps: 30, kelpH: [5, 12], fish: 8, wreck: true },
    { name: 'THE ABYSS', water: '#0b1238', fog: [30, 200], sky: '#8f9cff', gnd: '#1a1a3a', hemi: 1.7, sun: .7, shafts: .04, bub: '#7fd8ff',
      sand: ['#3e3a66', '#2c2850'], fair: ['#2b6a86', '#255d78'], rough: '#2a4466', green: '#46b8c8', rock: '#3c3a5e', rocks: 40,
      coral: ['#5fe0d0', '#c58bff', '#ff7ac3'], corals: 40, glowCoral: true, kelp: '#1f3a4a', kelps: 10, kelpH: [4, 9], fish: 0, lights: true },
    { name: 'VOLCANIC VENTS', water: '#3d1c1e', fog: [24, 200], sky: '#ffb08a', gnd: '#2a1410', hemi: 1.6, sun: .9, shafts: .06, bub: '#ffd8b0',
      sand: ['#5a4c48', '#463a37'], fair: ['#5c7046', '#52653e'], rough: '#4a4a3a', green: '#94c470', rock: '#2e2828', rocks: 60,
      coral: ['#ff9f43'], corals: 6, kelp: '#5a4a2a', kelps: 6, kelpH: [3, 6], fish: 4, lava: true },
    { name: 'FROZEN SHELF', water: '#3c7fa8', fog: [25, 220], sky: '#e8fbff', gnd: '#5a7a90', hemi: 1.8, sun: 1.2, shafts: .2, bub: '#ffffff',
      sand: ['#dfeff7', '#b8d4e4'], fair: ['#5ab0c0', '#4fa2b2'], rough: '#8ac4d4', green: '#9ff0f0', rock: '#a8d8ec', rocks: 40,
      coral: [], corals: 0, kelp: '#3f7a6c', kelps: 0, kelpH: [4, 8], fish: 10, ice: true },
  ];

  const css = document.createElement('style');
  css.textContent = `
#golf{position:fixed;inset:0;z-index:5;overflow:hidden;background:#0b3a5e}
#golf canvas{position:absolute;inset:0;width:100%;height:100%;image-rendering:pixelated;display:block}
#golf .gtop{position:absolute;z-index:2;top:10px;right:10px;display:flex;gap:6px;flex-wrap:wrap;justify-content:flex-end;max-width:calc(100vw - 150px)}
#golf .gtop span{background:#06171ccc;border:3px solid #ffc857;padding:4px 9px;font-size:.95rem;color:#eafff8;white-space:nowrap}#golf .gtop b{color:#ffc857}
#golf .gquit{position:absolute;z-index:2;left:58px;top:8px;height:38px;padding:0 6px;font-size:.95rem;font-weight:400;background:none;border:0;box-shadow:none;color:#fff;text-shadow:1px 1px 0 #000;text-decoration:underline}
#golf .gcard{position:absolute;z-index:2;left:50%;bottom:12px;transform:translateX(-50%);width:min(600px,calc(100vw - 20px));max-height:calc(100% - 70px);overflow:auto;margin:0;text-align:center}
#golf .gcard h2{margin:2px 0 6px;font-size:clamp(1.15rem,4.5vw,1.6rem);line-height:1.15}
#golf .pin{display:flex;justify-content:center;align-items:baseline;gap:10px;margin:0 0 8px;flex-wrap:wrap}#golf .pin b{font-size:2rem;color:#ffc857}#golf .pin i{font-style:normal;color:var(--c);font-size:.9rem}
#golf .shot{min-height:1.3em;margin:6px 0 0;font-size:1rem}#golf .shot b{color:var(--c,#ffc857)}
#golf .gcard input{flex:1;min-width:0}
#golf .gsmall{display:flex;justify-content:space-between;align-items:center;margin-top:6px}#golf .gsmall button{padding:4px 2px;font-size:.9rem}
#golf .big{font-size:2.4rem;color:var(--c,#ffc857);margin:4px 0}
#golf table{width:100%;border-collapse:collapse;margin:8px 0;font-size:.9rem}#golf td,#golf th{border:2px solid #ffffff22;padding:3px 2px}#golf th{color:#9fcfc4;font-weight:400}
#golf.party .gquit,#golf.party .gtop,#golf.rev .gcard{display:none}#golf.party .gcard{bottom:8px}
#golf .nogl p{position:absolute;z-index:1;top:92px;left:20px;right:20px;margin:0;text-align:center;color:#cfeee6;text-shadow:1px 1px 0 #000}#golf .nogl p button{font-size:.9rem;padding:4px 10px}
#golf .nogl{position:absolute;inset:0;background:linear-gradient(#1a6d8a,#0b2a4e 60%,#06171c)}
@media (max-height:560px){#golf .gcard h2{font-size:1.05rem}#golf .pin b{font-size:1.5rem}}`;
  document.head.appendChild(css);

  // ---- the course: questions with a long enough answer list, so most distances can be hit ----
  // r: random numbers (a party passes seeded ones, so everyone gets the same course)
  function course(r = Math.random, n = HOLES) {
    const keys = Object.keys(DATA), mix = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = r() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]] } return a };
    const ok = openOn(dailyKey()).sort().filter(c => !isOpen(c) && (DATA[c].length >= 25 || BIG.has(keys.indexOf(c))));
    const pars = mix([3, 3, 3, 4, 4, 4, 5, 4, 3]).slice(0, n), rnd = (a, b) => a + Math.round(r() * (b - a)), m0 = r() * MAPS.length | 0;
    return mix(ok).slice(0, n).map((cat, i) => {
      const par = pars[i], len = 10 * (par === 3 ? rnd(9, 16) : par === 4 ? rnd(18, 25) : rnd(27, 33));
      return { cat, par, len, map: (m0 + i) % MAPS.length };
    });
  }

  function mount() {
    if (root) return;
    clearInterval(timer); live = false; clearFx(); meter(false);
    root = document.createElement('div'); root.id = 'golf';
    root.innerHTML = `<div class="nogl"><canvas aria-hidden="true"></canvas><p></p></div><button type="button" class="gquit">quit</button><div class="gtop" id="gtop"></div><div class="panel gcard" id="gcard"></div>`;
    document.body.append(root);
    root.querySelector('.gquit').onclick = close;
    load3d();
  }
  function open() {
    if (root) return;
    mount(); party = null;
    const best = store.get('dc-golf', {}).best;
    el('gcard').innerHTML = `${buddy('happy', 'Grab a club! The rarer the answer, the further I hit it.', 5)}
      <h2>DEEP GOLF</h2><p>Every answer is a swing: its rarity is how far the ball flies, always the same distance for the same rarity. Hit the exact distance to sink it,
      or stop <b>10 m</b> away to reach the green, where any answer putts it in. Too far and the next swing comes back. Nine holes, lowest score wins.</p>${clubs()}
      <div class="row modes"><button id="gtee">PLAY SOLO</button><button id="gfr" class="alt2">WITH FRIENDS</button></div><p><small>${best !== undefined ? 'Best round: ' + toPar(best) + ' · ' : ''}Rounds: ${store.get('dc-golf', {}).n || 0}${!ADS ? '' : freeToday() ? '<br>Your free round of the day is ready.' : '<br>Free round used today: the next one is a short ad.'}</small></p>`;
    el('gtee').onclick = () => { SFX.click(); play() };
    el('gfr').onclick = () => { SFX.click(); Lobby.open('golf') };
    el('gtee').focus();
  }
  // take the golf screen away; close() also goes back to the menu
  function hide() {
    if (!root) return;
    run++; clearInterval(clock); party = null; View.stop(); root.remove(); root = null; busy = false;
  }
  function close() { if (!root) return; hide(); home(); Lobby.ping() }

  // ---- parties: lobby.js runs the room; each hole is one round, everyone plays the same course from the room's seed.
  // A hole scores Stableford points: par 2, birdie 3, eagle 4..., bogey 1, worse (or picked up) 0. Most points wins.
  let party = null, clock = 0;
  const courses = {}, stable = (n, par, up) => up ? 0 : Math.max(0, 2 + par - n);
  function round(o) {
    mount(); root.classList.add('party'); root.classList.remove('rev');
    if (!courses[o.seed]) courses[o.seed] = course(Lobby.rng(o.seed), o.rounds);
    party = o; holes = courses[o.seed]; h = o.round; if (!h || !card.length) card = [];
    card.length = h; startHole();
    const end = Date.now() + Math.max(0, o.left || 0);
    clearInterval(clock);
    clock = setInterval(() => {
      const s = Math.max(0, Math.ceil((end - Date.now()) / 1000)), t = el('gclock'); if (t) t.textContent = s + 's';
      if (!s) { clearInterval(clock); if (party && !card[h]) holeDone(true) }   // out of time: picked up
    }, 250);
  }
  // the round is over on the server (everyone's in, or the clock ran out)
  function stop() { clearInterval(clock); if (party && root && holes[h] && !card[h]) holeDone(true); if (party && root) root.classList.add('rev') }   // the results panel takes the card's place


  // One free round a day; after that a short rewarded ad (AdSense H5 games ads) starts the next one.
  // When no ad can be shown (not approved yet, an ad blocker, none to fill) the round just starts, so nobody gets locked out.
  // ADS is off for now: every round is free and no ad is ever asked for. Set it to true once AdSense (with H5 games ads) is approved.
  const ADS = false;
  window.adsbygoogle = window.adsbygoogle || [];
  const adBreak = o => window.adsbygoogle.push(o);
  if (ADS) try { adBreak({ preloadAdBreaks: 'on', sound: 'on' }) } catch {}
  const freeToday = () => !ADS || store.get('dc-golf-free', '') !== dailyKey();
  function play() {
    if (freeToday()) { if (ADS) store.set('dc-golf-free', dailyKey()); return newRound() }
    el('gtop').innerHTML = '';
    el('gcard').innerHTML = `${buddy('happy', "Another round? Watch a short ad and it's on me.", 4)}
      <p>Your free round of the day is used up. It comes back tomorrow.</p>
      <button id="gad">WATCH AD TO PLAY</button> <button id="gbye" class="alt2">HOME</button><p class="shot" id="gadmsg" aria-live="polite"></p>`;
    el('gad').onclick = watch; el('gbye').onclick = close; el('gad').focus();
  }
  function watch() {
    const id = run; let done = false, shown = false, viewed = false;
    const go = () => { if (done || id !== run || !root) return; done = true; newRound() };
    el('gad').disabled = true; el('gadmsg').textContent = 'Loading the ad…';
    const wait = setTimeout(() => { if (!shown) go() }, 4000);   // no answer from the ad service: play anyway
    try {
      adBreak({
        type: 'reward', name: 'golf-round',
        beforeReward: show => { shown = true; clearTimeout(wait); show() },
        beforeAd: () => { try { ac && ac.suspend() } catch {} },
        afterAd: () => { try { if (!muted && ac) ac.resume() } catch {} },
        adViewed: () => { viewed = true },
        adDismissed: () => { },
        adBreakDone: () => {
          clearTimeout(wait);
          if (viewed || !shown) return go();   // watched it, or there was no ad to watch
          if (id === run && root && el('gad')) { el('gad').disabled = false; el('gadmsg').textContent = 'The round starts once the ad plays to the end.' }
        }
      });
    } catch { clearTimeout(wait); go() }
  }

  function newRound() {
    holes = course(); h = 0; card = [];
    if (holes.length < HOLES) { el('gcard').innerHTML = `<p>Not enough questions for a course right now.</p><button id="gback">HOME</button>`; el('gback').onclick = close; return }
    startHole();
  }
  function startHole() {
    const H = holes[h]; ball = 0; strokes = 0; used = new Set(); busy = false;
    loadBig(H.cat).then(() => { if (holes[h + 1]) loadBig(holes[h + 1].cat) });
    View.hole(H.len, MAPS[H.map]);
    address('');
  }
  const left = () => holes[h].len - ball;
  function top() {
    const done = card.reduce((a, c) => a + c.n - c.par, 0);
    el('gtop').innerHTML = `<span>HOLE <b>${h + 1}</b>/${holes.length}</span><span>PAR <b>${holes[h].par}</b></span><span>STROKE <b>${card[h] ? card[h].n : strokes + 1}</b></span><span>TOTAL <b>${toPar(done)}</b></span>`;
  }
  // waiting for the next swing
  function address(shot) {
    const H = holes[h], d = Math.abs(left()), [tip, col] = advice(d), green = d <= GREEN;
    top();
    el('gcard').innerHTML = `<small>HOLE ${h + 1}/${holes.length} · ${MAPS[H.map].name} · ${H.len} m · PAR ${H.par}${party ? ` · STROKE ${strokes + 1} · <b id="gclock"></b>` : ''}</small><h2>${esc(ask2(H.cat))}</h2>
      <div class="pin" style="--c:${col}"><span>${green ? 'ON THE GREEN' : 'TO THE PIN'}</span><b>${d} m</b><i>${tip}</i></div>
      <div class="row"><input id="ga" aria-label="Your answer" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="go" placeholder="type an answer"><button id="gsw">${green ? 'PUTT' : 'SWING'}</button></div>
      <p class="shot" id="gshot" aria-live="polite">${shot}</p>
      <div class="gsmall"><small>Max ${2 * H.par} strokes</small><button type="button" class="alt" id="gpick">pick up</button></div>`;
    const box = el('ga'); box.focus();
    el('gsw').onclick = () => swing(box.value);
    box.onkeydown = e => { if (e.key === 'Enter' && !e.repeat) { e.preventDefault(); swing(box.value) } };
    el('gpick').onclick = () => { if (!busy) holeDone(true) };
  }
  const say = (txt, bad) => { const s = el('gshot'); if (s) { s.innerHTML = txt; s.style.removeProperty('--c') } const b = el('ga'); if (bad && b) { SFX.wrong(); b.classList.remove('shake'); void b.offsetWidth; b.classList.add('shake'); b.select() } };

  async function swing(text) {
    audio(); if (busy || !text.trim()) return;
    const H = holes[h], id = run; busy = true;
    const slow = setTimeout(() => say('Checking…'), 150);
    await ready(H.cat, text); clearTimeout(slow); if (id !== run) return;
    let r = sure(H.cat, text);
    if (r && r.hint) { busy = false; return say('So close! Check your spelling.', true) }
    if (r && holdFix(r, H.cat, text, say, () => swing(text))) { busy = false; return }
    if (!r) {
      if (!NO_JUDGE.has(H.cat)) say('Not on our list… asking the judge.');
      el('ga').readOnly = true; r = await judge(H.cat, text); if (id !== run || !root) return;
      el('ga').readOnly = false;
      if (r && holdFix(r, H.cat, text, say, () => swing(text))) { busy = false; return }
      if (!r) { busy = false; return say(NO_JUDGE.has(H.cat) ? 'Not on the list. Try another!' : judgeBusy ? busyMsg(H.cat) : 'The judge says no. Try another!', true) }
    }
    const key = r.name.toLowerCase();
    if (used.has(key)) { busy = false; return say('You already hit ' + esc(r.name) + ' on this hole.', true) }
    used.add(key); strokes++;
    bump(x => { x.tiers[TIERS.indexOf(tier(r.pts))]++; if (!x.rarest || r.pts > x.rarest.pts) x.rarest = { name: r.name, cat: H.cat, pts: r.pts } });
    const from = ball, dir = Math.sign(left()) || 1, putt = Math.abs(left()) <= GREEN, m = carry(r.pts);
    ball = putt ? H.len : from + dir * m;
    const rest = left(), sunk = putt || Math.abs(rest) <= CUP;
    el('ga').readOnly = true; el('gsw').disabled = true;
    say(`<b style="color:${tier(r.pts)[2]}">${esc(r.name)}</b> · ${tier(r.pts)[1]} · ${putt ? 'putt' : m + ' m'}`);
    View.mood(r.pts >= 80 ? 'star' : r.pts >= 50 ? 'wow' : 'happy');
    tone(160, .07, { type: 'square', to: 90, vol: .14 }); tone(1300, .05, { type: 'sine', vol: .05, at: .02 });
    await View.shot(from, ball, holes[h].len, sunk); if (id !== run || !root || card[h]) return;
    if (sunk) { ball = holes[h].len; return holeDone(false) }
    const note = Math.abs(rest) <= GREEN ? 'On the green!' : '';
    if (strokes >= 2 * H.par) return holeDone(true);
    busy = false;
    View.mood(Math.abs(rest) <= GREEN ? 'happy' : 'think');
    address(`<b style="color:${tier(r.pts)[2]}">${esc(r.name)}</b> · ${m} m · ${Math.abs(rest)} m ${rest > 0 ? 'short' : 'long'}. ${note}`);
  }

  function holeDone(gaveUp) {
    if (card[h]) return;
    const H = holes[h], n = gaveUp ? 2 * H.par : strokes; busy = true;
    card[h] = { n, par: H.par, cat: H.cat, up: gaveUp };
    const d = n - H.par, word = gaveUp ? 'PICKED UP' : name(n, H.par), good = !gaveUp && d <= 0;
    top();
    if (good) { SFX.end(true); View.mood('star') } else { SFX.end(false); View.mood(gaveUp ? 'sad' : 'idle') }
    const c = gaveUp ? '#ff6b5e' : d < 0 ? '#ffc857' : d === 0 ? '#7ee081' : '#ff9f43';
    el('gcard').innerHTML = `<small>HOLE ${h + 1} · ${esc(H.cat)}</small>${buddy(good ? 'star' : gaveUp ? 'sad' : 'idle', good ? pick(['Right in the cup!', 'Sploosh!', 'What a shot!']) : gaveUp ? 'The ball is sleeping with the fishes.' : pick(['In at last!', 'It counts!']), 4)}
      <div class="big" style="--c:${c}">${word}</div><p>${n} stroke${n === 1 ? '' : 's'} · par ${H.par}</p>
      ${party ? `<p><b style="color:#ffc857">+${stable(n, H.par, gaveUp)} pts</b></p><p><small>Waiting for the other golfers…</small></p>` : `<button id="gnext">${h + 1 < holes.length ? 'NEXT HOLE' : 'SCORECARD'}</button>`}`;
    if (party) { clearInterval(clock); return party.submit(stable(n, H.par, gaveUp), `${word} · ${n} stroke${n === 1 ? '' : 's'}`, undefined, H.cat) }
    el('gnext').onclick = () => { SFX.click(); ++h < holes.length ? startHole() : scorecard() };
    setTimeout(() => el('gnext')?.focus(), 300);
  }

  function scorecard() {
    const shots = card.reduce((a, c) => a + c.n, 0), par = card.reduce((a, c) => a + c.par, 0), d = shots - par;
    const g = store.get('dc-golf', {}), record = g.best === undefined || d < g.best;
    store.set('dc-golf', { best: record ? d : g.best, n: (g.n || 0) + 1 });
    el('gtop').innerHTML = '';
    const emo = c => c.up ? '⬛' : c.n === 1 ? '🌟' : c.n - c.par <= -2 ? '🦅' : c.n - c.par === -1 ? '🐦' : c.n === c.par ? '🟩' : c.n - c.par === 1 ? '🟨' : '🟥';
    const share = `🐙⛳ Infinitian Deep Golf: ${shots} (${toPar(d)})\n${card.map(emo).join('')}\n${location.href.split(/[?#]/)[0]}`;
    el('gcard').innerHTML = `${buddy(d <= 0 ? 'star' : d <= 6 ? 'happy' : 'idle', record ? 'New best round!' : d <= 0 ? 'Under par. Are you a pro?' : 'One more round?', 4)}
      <small>${record ? 'NEW BEST ROUND!' : 'ROUND OVER · BEST ' + toPar(g.best)}</small><div class="big">${shots} <small>(${toPar(d)})</small></div>
      <table><tr><th>HOLE</th>${card.map((c, i) => `<th>${i + 1}</th>`).join('')}</tr><tr><th>PAR</th>${card.map(c => `<td>${c.par}</td>`).join('')}</tr>
      <tr><th>YOU</th>${card.map(c => `<td style="color:${c.up ? '#ff6b5e' : c.n < c.par ? '#ffc857' : c.n === c.par ? '#7ee081' : '#ff9f43'}">${c.n}</td>`).join('')}</tr></table>
      <button id="gagain">NEW ROUND</button> <button id="ghome" class="alt2">HOME</button> <button class="alt" id="gsh">copy result</button>`;
    el('gagain').onclick = () => { SFX.click(); play() };
    el('ghome').onclick = close;
    const sh = el('gsh'); sh.onclick = () => navigator.clipboard.writeText(share).then(() => sh.textContent = 'copied!', () => sh.textContent = 'copy failed');
  }

  function load3d() {
    View.flat();   // a simple drawn course right away; the 3D one takes its place once it's ready
    // if the page died twice while the 3D was running, this computer can't take it: stay with the drawn course unless asked
    const died = store.get('dc-3dtry', 0) >= 2, msg = t => { const p = root?.querySelector('.nogl p'); if (p) p.innerHTML = t };
    if (died) { msg('3D is off because it crashed here before. <button type="button" class="alt">try 3D</button>'); root.querySelector('.nogl p button').onclick = () => { store.set('dc-3dtry', 0); msg(''); load3d() }; return }
    msg('Loading the 3D course… you can already play');
    if (T) return View.start();
    (loadT || (loadT = import(THREE_URL).then(m => T = m, e => { console.warn('Deep Golf 3D off:', e); loadT = null; return null }))).then(() => { if (!T) msg(''); if (T && root) View.start() });
  }

  // ---- the 3D sea floor: 1 unit = 1 metre. The tee is at z=0 and the pin at z=-len ----
  const View = (() => {
    let R = null, scene, cam, hemi, sun, shaftMat, raf = 0, clock = 0, last = 0, ground = null, props = [], kelp = [], fish = [], bob = [], bubbles, inky, club, ballM, flag, flagGeo, beam, tw = [], mood = 'happy', len = 150;
    let shown = false, gen = 0, drew = 0, took = 0, safe = 0, map0 = MAPS[0];
    const lots = n => LITE ? Math.ceil(n * .5) : n;   // Lite mode: half the scenery
    const camPos = { x: 0, y: 0, z: 0 }, camLook = { x: 0, y: 0, z: 0 }, camGoal = { p: null, l: null };
    let follow = null;
    const texCache = {};
    const tex = (m, f) => {
      const k = m + f; if (texCache[k]) return texCache[k];
      const t = new T.TextureLoader().load(octoSrc(m, f)); t.magFilter = t.minFilter = T.NearestFilter; t.colorSpace = T.SRGBColorSpace; return texCache[k] = t;
    };
    const rand = s => () => (s = Math.imul(s ^ s >>> 15, 2246822507) + 0x6D2B79F5 | 0, ((s ^ s >>> 13) >>> 0) / 4294967296);
    const height = (x, z) => {
      const a = Math.abs(x), dune = Math.sin(x * .11 + z * .02) * Math.cos(z * .07) * 2.2 + Math.sin(x * .05 - z * .031) * 3;
      const k = Math.max(0, Math.min(1, (a - 16) / 18));
      return k * (dune + 2) + Math.max(0, a - 38) * .55;
    };
    function start() {
      if (R || !root) return;
      try {
        R = new T.WebGLRenderer({ antialias: false, powerPreference: 'low-power' });
      } catch (e) { console.warn('Deep Golf 3D off:', e); const p = root.querySelector('.nogl p'); if (p) p.textContent = ''; return }
      R.domElement.setAttribute('aria-hidden', 'true'); R.debug.checkShaderErrors = false;   // asking makes the page wait
      store.set('dc-3dtry', store.get('dc-3dtry', 0) + 1); clearTimeout(safe); safe = setTimeout(alive, 12000);
      const mine = R; R.domElement.addEventListener('webglcontextlost', e => { if (R !== mine || !root) return; e.preventDefault(); lost() });
      scene = new T.Scene();
      const sea = new T.Color('#0d4f7a'); scene.background = sea; scene.fog = new T.Fog(sea, 25, 230);
      cam = new T.PerspectiveCamera(55, 1, .3, 600);
      hemi = new T.HemisphereLight('#9ff0ff', '#1a2a3a', 1.6); scene.add(hemi);
      sun = new T.DirectionalLight('#fff3d0', 1.4); sun.position.set(30, 80, 20); scene.add(sun);
      // light shafts from the surface
      const g = document.createElement('canvas'); g.width = 4; g.height = 64; const gc = g.getContext('2d'), gr = gc.createLinearGradient(0, 0, 0, 64);
      gr.addColorStop(0, 'rgba(200,255,250,.9)'); gr.addColorStop(1, 'rgba(200,255,250,0)'); gc.fillStyle = gr; gc.fillRect(0, 0, 4, 64);
      shaftMat = new T.MeshBasicMaterial({ map: new T.CanvasTexture(g), transparent: true, opacity: .13, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide, forceSinglePass: true, fog: false });
      for (let i = 0; i < 14; i++) {
        const m = new T.Mesh(new T.PlaneGeometry(6 + Math.random() * 8, 140), shaftMat);
        m.position.set((Math.random() - .5) * 90, 55, 30 - Math.random() * 380); m.rotation.z = .25; m.userData.shaft = 1; scene.add(m);
      }
      // bubbles drifting up
      const n = 380, pos = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) { pos[i * 3] = (Math.random() - .5) * 120; pos[i * 3 + 1] = Math.random() * 60; pos[i * 3 + 2] = 40 - Math.random() * 420 }
      const bg = new T.BufferGeometry(); bg.setAttribute('position', new T.BufferAttribute(pos, 3));
      bubbles = new T.Points(bg, new T.PointsMaterial({ color: '#cffff4', size: .45, transparent: true, opacity: .7 })); scene.add(bubbles);
      // Inky and the club
      inky = new T.Sprite(new T.SpriteMaterial({ map: tex('happy', 0), transparent: true, fog: false })); inky.scale.set(3.4, 3.4, 1); scene.add(inky);
      club = new T.Group();
      const shaft = new T.Mesh(new T.BoxGeometry(.13, 2.5, .13), new T.MeshStandardMaterial({ color: '#c9d4d2', metalness: .6, roughness: .4 })); shaft.position.y = -1.25;
      const head = new T.Mesh(new T.BoxGeometry(.5, .32, .3), new T.MeshStandardMaterial({ color: '#ffc857', metalness: .5, roughness: .4 })); head.position.set(.15, -2.5, 0);
      const grip = new T.Mesh(new T.BoxGeometry(.2, .6, .2), new T.MeshStandardMaterial({ color: '#2a1a10' })); grip.position.y = -.3;
      club.add(shaft, head, grip); scene.add(club);
      ballM = new T.Mesh(new T.IcosahedronGeometry(.55, 1), new T.MeshStandardMaterial({ color: '#ffffff', roughness: .5, emissive: '#334', flatShading: true })); scene.add(ballM);
      addEventListener('resize', fit); fit();
      hole(holes[h] ? holes[h].len : 140, MAPS[holes[h] ? holes[h].map : 0], true);   // the frames start when it's built
      if (holes[h] && ball) { setBall(ball); placeInky(ball, dirAt(ball)); addressCam(ball, false) }
    }
    const alive = () => { clearTimeout(safe); store.set('dc-3dtry', 0) };
    addEventListener('pagehide', () => { if (R) alive() });
    // the graphics card gave up: carry on with the drawn course
    function lost() {
      const c = R.domElement, waiting = tw; tw = []; stop();
      const d = document.createElement('div'); d.className = 'nogl'; d.innerHTML = '<canvas aria-hidden="true"></canvas><p></p>'; c.replaceWith(d); flat();
      waiting.forEach(a => a.ok());
    }
    // the first hole is ready: swap the drawn course for the 3D one
    function reveal() {
      if (shown || !R || !root) return;
      shown = true; root.querySelector('.nogl')?.replaceWith(R.domElement);
      last = drew = performance.now(); raf = requestAnimationFrame(frame);
    }

    // ---- the drawn course, seen from the side: shows while the 3D loads, and instead of it where 3D can't run ----
    let flatRaf = 0, flatAt = 0, flatBall = 0, flatUp = 0;
    function flat() { cancelAnimationFrame(flatRaf); flatBall = ball; flatUp = 0; flatRaf = requestAnimationFrame(flatFrame) }
    function flatFrame(now) {
      const c = root && root.querySelector('.nogl canvas'); if (!c) return;
      flatRaf = requestAnimationFrame(flatFrame);
      if (now - flatAt < (flatUp ? 32 : 90)) return; flatAt = now;
      const P = innerWidth < 600 ? 3 : 4, W = Math.ceil(innerWidth / P), H = Math.ceil(innerHeight / P); if (c.width !== W || c.height !== H) { c.width = W; c.height = H }
      const g = c.getContext('2d'), M = map0, box = (x, y, w, t, col) => { g.fillStyle = col; g.fillRect(x | 0, y | 0, w, t) }, gy = Math.round(H * .4);
      const paint = (rows, x, y) => rows.forEach((row, j) => { for (let i = 0; i < row.length; i++) if (OPAL[row[i]]) box((x | 0) + i, (y | 0) + j, 1, 1, OPAL[row[i]]) });
      const X = m => 16 + (W - 32) * (m + 5) / (len * 1.35 + 5), t = still ? 0 : now;
      box(0, 0, W, H, M.water);
      g.globalAlpha = .1; for (let i = 0; i < 5; i++) for (let y = 0; y < gy; y += 3) box(W * (i / 4) - 20 + y * .4 + Math.sin(t / 2600 + i * 2) * 4, y, W * .05, 3, '#ffffff');
      g.globalAlpha = .5; for (let i = 0; i < 22; i++) box((i * 53.7) % W + Math.sin(t / 900 + i) * 2, gy - (i * 31 + t / 90) % gy, 1, 1, M.bub); g.globalAlpha = 1;
      for (let i = 0; i < 9; i++) { const x = (i * 71 + 23) % W, tall = 9 + i * 5 % 14; for (let j = 0; j < tall; j++) box(x + Math.sin(t / 700 + i + j / 4) * j * .13, gy - j, 2, 1, M.kelp) }
      box(0, gy, W, H, M.sand[0]); box(0, gy, W, 6, M.rough);
      for (let x = X(-4), k = 0; x < X(len + 30); x += 12, k++) box(x, gy, 12, 5, M.fair[k % 2]);
      box(X(len - GREEN), gy - 1, X(len + GREEN) - X(len - GREEN), 4, M.green);
      const px = X(len) | 0; box(px, gy - 25, 1, 25, '#f2ead8'); for (let i = 0; i < 9; i++) box(px + 1 + i, gy - 25 + Math.round(Math.sin(t / 220 + i / 2)), 1, 6, '#ffc857');
      const bx = X(flatBall), ox = X(ball === flatBall || flatUp ? flatFrom : flatBall) - 17;
      paint(faceOf(mood), Math.max(0, ox), gy - 14 + Math.sin(t / 500)); paint(ARMS[(t / 400 | 0) % 2], Math.max(0, ox), gy - 4);
      box(bx - 1, gy - 3 - flatUp, 3, 3, '#ffffff');
    }
    let flatFrom = 0;
    // a shot on the drawn course
    function flatShot(from, to, sunk) {
      const dist = Math.abs(to - from), ms = still ? 0 : 600 + dist * 9, t0 = performance.now(); flatFrom = from; let end;
      return new Promise(ok => {
        const go = () => {
          const k = ms ? Math.min(1, (performance.now() - t0) / ms) : 1;
          flatBall = from + (to - from) * (1 - (1 - k) ** 1.6); flatUp = Math.max(.01, 4 * k * (1 - k) * Math.min(innerHeight / 14, 6 + dist * .3));
          if (k < 1 && root) return end = setTimeout(go, 30);
          flatUp = 0; tone(220, .06, { type: 'triangle', vol: .08 }); if (sunk) { tone(880, .12, { type: 'triangle', vol: .1 }); tone(1320, .2, { type: 'triangle', vol: .1, at: .1 }) }
          setTimeout(() => { flatFrom = flatBall; if (R) { setBall(to); placeInky(to, dirAt(to)); addressCam(to, false) } ok() }, still ? 0 : 450);
        }; go();
      });
    }
    function fit() {
      if (!R) return;
      R.setPixelRatio(Math.min(1, 330 / innerHeight)); R.setSize(innerWidth, innerHeight, false);
      cam.aspect = innerWidth / innerHeight;
      cam.setViewOffset(innerWidth, innerHeight, 0, innerHeight * .24, innerWidth, innerHeight);   // lift the scene above the card
      cam.updateProjectionMatrix();
    }
    function stop() {
      cancelAnimationFrame(raf); cancelAnimationFrame(flatRaf); raf = 0; gen++; shown = false; if (R) alive(); removeEventListener('resize', fit); tw = [];
      if (R) { scene.traverse(o => { o.geometry?.dispose(); [].concat(o.material || []).forEach(m => { m.map?.dispose(); m.dispose() }) }); R.dispose(); R.forceContextLoss?.(); }
      R = null; ground = null; props = []; kelp = []; fish = []; Object.keys(texCache).forEach(k => delete texCache[k]);
    }
    const clear = () => { for (const o of props) { scene.remove(o); o.traverse(c => { c.geometry?.dispose(); if (c.material && !c.material.shared) c.material.dispose?.() }) } props = []; kelp = []; fish = []; bob = []; flagGeo = null };
    const add = o => { o.visible = false; scene.add(o); props.push(o); return o };

    // build the hole: ground, fairway stripes, green, pin, markers, rocks, coral, kelp and fish
    function hole(L, M = MAPS[0], keepCam) {
      len = L; map0 = M; flatBall = flatFrom = flatUp = 0; const id = ++gen; if (!R) return;
      clear();
      // the camera flies to the new tee
      setBall(0); placeInky(0, 1); addressCam(0, !keepCam && !still);
      if (LITE) M = { ...M, rocks: lots(M.rocks), corals: lots(M.corals), kelps: lots(M.kelps), fish: lots(M.fish) };
      // built a few milliseconds at a time, so a slow computer never freezes on it
      const job = build(L, M);
      slices({ next: () => id === gen ? job.next() : { done: true, value: 0 } }).then(async ok => {
        if (!ok || id !== gen || !R) return;
        // the graphics card gets everything ready in the background; only then is the hole shown
        try { await R.compileAsync(scene, cam) } catch {}
        if (id !== gen || !R) return;
        for (const o of props) o.visible = true;
        reveal();
      }).catch(e => { console.warn('Deep Golf 3D off:', e); if (R && id === gen) shown ? lost() : stopQuiet() });
    }
    const stopQuiet = () => { stop(); const p = root?.querySelector('.nogl p'); if (p) p.textContent = ''; flat() };
    function* build(L, M) {
      // the map's water, light and fog
      scene.background.set(M.water); scene.fog.color.set(M.water); [scene.fog.near, scene.fog.far] = M.fog;
      hemi.color.set(M.sky); hemi.groundColor.set(M.gnd); hemi.intensity = M.hemi; sun.intensity = M.sun;
      shaftMat.opacity = M.shafts; bubbles.material.color.set(M.bub);
      const r = rand(L * 7919 + h * 31), far = L + 90, near = 45, depth = far + near;
      const geo = new T.PlaneGeometry(220, depth, 64, Math.round(depth / 3.5)); geo.rotateX(-Math.PI / 2); geo.translate(0, 0, (near - far) / 2);
      const p = geo.attributes.position, col = new Float32Array(p.count * 3), c = new T.Color();
      yield;
      for (let i = 0; i < p.count; i++) {
        if (!(i % 200)) yield;
        const x = p.getX(i), z = p.getZ(i), y = height(x, z); p.setY(i, y);
        const a = Math.abs(x), dPin = Math.hypot(x, z + L);
        if (dPin < GREEN) c.set(dPin < 1.6 ? '#0a1a1c' : M.green);
        else if (a < 10 && z < 6 && z > -L - 30) c.set(M.fair[Math.floor(-z / 10) % 2 ? 0 : 1]);
        else if (a < 15 && z < 10 && z > -L - 36) c.set(M.rough);
        else c.set(M.sand[y > 6 ? 1 : 0]).offsetHSL(0, 0, (r() - .5) * .06);
        if (z > -4 && z < 4 && a < 4) c.set(M.green);   // the tee box
        col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
      }
      geo.setAttribute('color', new T.BufferAttribute(col, 3));
      geo.deleteAttribute('normal');   // flat shading works them out by itself
      yield;
      ground = add(new T.Mesh(geo, new T.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 1 })));
      // the cup's rim and the pin, with a beam of light so you can always see where to aim
      const rim = add(new T.Mesh(new T.RingGeometry(1.5, 1.9, 20), new T.MeshBasicMaterial({ color: '#ffffff' }))); rim.rotation.x = -Math.PI / 2; rim.position.set(0, .06, -L);
      const pole = add(new T.Mesh(new T.CylinderGeometry(.09, .09, 7), new T.MeshStandardMaterial({ color: '#f2ead8' }))); pole.position.set(0, 3.5, -L);
      flagGeo = new T.PlaneGeometry(3, 1.8, 8, 1);
      flag = add(new T.Mesh(flagGeo, new T.MeshBasicMaterial({ color: '#ffc857', side: T.DoubleSide, fog: false }))); flag.position.set(1.5, 6, -L);
      beam = add(new T.Mesh(new T.CylinderGeometry(.6, 1.4, 80, 10, 1, true), new T.MeshBasicMaterial({ color: '#ffc857', transparent: true, opacity: .16, blending: T.AdditiveBlending, depthWrite: false, fog: false })));
      beam.position.set(0, 40, -L);
      // distance markers every 50 m
      for (let d = 50; d < L + 60; d += 50) {
        yield;
        const cv = document.createElement('canvas'); cv.width = 64; cv.height = 32; const x = cv.getContext('2d');
        x.fillStyle = '#06171c'; x.fillRect(0, 0, 64, 32); x.fillStyle = d === 50 * Math.round(L / 50) ? '#ffc857' : '#eafff8'; x.font = 'bold 20px monospace'; x.textAlign = 'center'; x.fillText(d + 'm', 32, 23);
        const t = new T.CanvasTexture(cv); t.magFilter = T.NearestFilter;
        for (const s of [-1, 1]) {
          const sp = add(new T.Sprite(new T.SpriteMaterial({ map: t }))); sp.scale.set(3, 1.5, 1); sp.position.set(s * 12.5, 2.2, -d);
          const post = add(new T.Mesh(new T.BoxGeometry(.25, 1.5, .25), new T.MeshStandardMaterial({ color: '#f2ead8' }))); post.position.set(s * 12.5, .75, -d);
        }
      }
      // rocks, coral and kelp, kept off the fairway
      const rockM = new T.MeshStandardMaterial({ color: M.rock, flatShading: true, roughness: M.ice ? .3 : 1, transparent: !!M.ice, opacity: M.ice ? .85 : 1 });
      const CORAL = M.coral;
      for (let i = 0; i < M.rocks; i++) {
        yield;
        const side = r() < .5 ? -1 : 1, x = side * (17 + r() * 60), z = near - r() * depth, y = height(x, z);
        const s = 1 + r() * 4, rock = add(new T.Mesh(new T.IcosahedronGeometry(s, 0), rockM));
        rock.position.set(x, y + s * .3, z); rock.rotation.set(r() * 3, r() * 3, r() * 3); rock.scale.y = .6 + r() * .5;
      }
      for (let i = 0; i < M.corals; i++) {
        yield;
        const side = r() < .5 ? -1 : 1, x = side * (15 + r() * 30), z = near - r() * depth, y = height(x, z), cc = CORAL[i % CORAL.length];
        const m = M.glowCoral ? new T.MeshBasicMaterial({ color: cc, fog: false }) : new T.MeshStandardMaterial({ color: cc, flatShading: true, roughness: .8 });
        const g = add(new T.Group()); g.position.set(x, y, z);
        for (let k = 0; k < 3 + (r() * 3 | 0); k++) { const b = new T.Mesh(new T.ConeGeometry(.35 + r() * .3, 1.5 + r() * 2.5, 5), m); b.position.set((r() - .5) * 1.6, .9, (r() - .5) * 1.6); b.rotation.set((r() - .5) * .9, 0, (r() - .5) * .9); g.add(b) }
      }
      const kelpM = new T.MeshStandardMaterial({ color: M.kelp, side: T.DoubleSide, flatShading: true, roughness: 1 });
      for (let i = 0; i < M.kelps; i++) {
        yield;
        const side = r() < .5 ? -1 : 1, x = side * (13 + r() * (M.kelps > 100 ? 50 : 24)), z = near - r() * depth, hgt = M.kelpH[0] + r() * (M.kelpH[1] - M.kelpH[0]);
        const kg = new T.PlaneGeometry(.9, hgt, 1, 10); kg.translate(0, hgt / 2, 0);
        const k = add(new T.Mesh(kg, kelpM)); k.position.set(x, height(x, z) - .2, z); k.rotation.y = r() * 3;
        k.userData.base = Float32Array.from(kg.attributes.position.array); k.userData.ph = r() * 6; kelp.push(k);
      }
      const fishM = ['#ffc857', '#4fd6b8', '#ff8a65', '#b8e986'].map(c => new T.MeshStandardMaterial({ color: c, flatShading: true }));
      yield* extras(M, r, near, depth, L);
      for (let i = 0; i < M.fish; i++) {
        yield;
        const f = add(new T.Mesh(new T.ConeGeometry(.35, 1.3, 4), fishM[i % 4])); f.rotation.z = Math.PI / 2;
        f.userData = { cx: (r() - .5) * 50, cz: -r() * (L + 40), rr: 6 + r() * 14, y: 3 + r() * 9, sp: (.25 + r() * .35) * (r() < .5 ? -1 : 1), ph: r() * 6 }; fish.push(f);
      }
      return 1;
    }
    // what makes each map different: wrecks, lights in the dark, lava, ice
    function* extras(M, r, near, depth, L) {
      const spot = (min, span) => { const side = r() < .5 ? -1 : 1, x = side * (min + r() * span), z = near - r() * depth; return [x, height(x, z), z] };
      const std = (color, o = {}) => new T.MeshStandardMaterial({ color, flatShading: true, roughness: .9, ...o });
      if (M.wreck) {
        const wood = std('#5b3520'), dark = std('#3a2214'), iron = std('#3a3f44', { metalness: .5 });
        for (let k = 0; k < 3; k++) {
          yield;
          const side = k % 2 ? 1 : -1, g = add(new T.Group()), z = -L * (.15 + k * .35) - r() * 20;
          g.position.set(side * (32 + r() * 12), height(side * 34, z) - 1, z); g.rotation.set((r() - .5) * .3, r() * 3, side * (.25 + r() * .2));
          const hull = new T.Mesh(new T.BoxGeometry(7, 5, 26), wood); hull.position.y = 2.5;
          const keel = new T.Mesh(new T.BoxGeometry(4, 2, 24), dark); keel.position.y = -.5;
          const bow = new T.Mesh(new T.ConeGeometry(3.6, 7, 4), wood); bow.rotation.x = -Math.PI / 2; bow.position.set(0, 2.5, -16.5);
          const deck = new T.Mesh(new T.BoxGeometry(6.4, .4, 22), dark); deck.position.y = 5.1;
          const mast = new T.Mesh(new T.CylinderGeometry(.35, .45, 16), wood); mast.position.set(0, 12, -2); mast.rotation.z = .5;
          const yard = new T.Mesh(new T.CylinderGeometry(.2, .2, 9), wood); yard.position.set(-2.8, 16, -2); yard.rotation.z = Math.PI / 2 + .5;
          g.add(hull, keel, bow, deck, mast, yard);
          for (let i = 0; i < 6; i++) { const port = new T.Mesh(new T.CylinderGeometry(.5, .5, .3, 8), iron); port.rotation.z = Math.PI / 2; port.position.set(3.6 * (i % 2 ? 1 : -1), 3, -8 + (i >> 1) * 7); g.add(port) }
        }
        for (let i = 0; i < lots(26); i++) {
          yield;
          const [x, y, z] = spot(14, 30), b = add(new T.Mesh(new T.CylinderGeometry(.7, .7, 1.6, 8), i % 4 ? wood : iron));
          b.position.set(x, y + .6, z); b.rotation.set(r() < .5 ? Math.PI / 2 : 0, r() * 3, 0);
        }
        for (let i = 0; i < 4; i++) {   // treasure chests, glinting
          const [x, y, z] = spot(15, 16), g = add(new T.Group()); g.position.set(x, y + .5, z); g.rotation.y = r() * 3;
          const box = new T.Mesh(new T.BoxGeometry(2, 1.2, 1.3), wood), lid = new T.Mesh(new T.BoxGeometry(2, .4, 1.3), dark), gold = new T.Mesh(new T.BoxGeometry(1.6, .3, 1), new T.MeshBasicMaterial({ color: '#ffc857' }));
          lid.position.set(0, .9, -.4); lid.rotation.x = -.8; gold.position.y = .55; g.add(box, lid, gold);
        }
      }
      if (M.lights) {   // the abyss: glowing runway lights along the fairway and drifting lanterns
        const glow = ['#5fe0d0', '#7fd8ff', '#c58bff'].map(c => new T.MeshBasicMaterial({ color: c, fog: false }));
        const dot = new T.SphereGeometry(.28, 6, 4);
        for (let z = 6; z > -L - 30; z -= 7) for (const sx of [-10.5, 10.5]) { yield; const m = add(new T.Mesh(dot, glow[0])); m.position.set(sx, .3, z) }
        for (let i = 0; i < lots(70); i++) {
          yield;
          const [x, , z] = spot(12, 60), m = add(new T.Mesh(new T.SphereGeometry(.15 + r() * .3, 6, 4), glow[i % 3]));
          m.position.set(x, 7 + r() * 20, z); m.userData.float = r() * 6; bob.push(m);
        }
      }
      if (M.lava) {   // glowing cracks, and vents puffing up hot water
        const lava = new T.MeshBasicMaterial({ color: '#ff6a20' }), hot = new T.MeshBasicMaterial({ color: '#ffb347', fog: false }), basalt = std('#2a2220');
        for (let i = 0; i < lots(60); i++) {
          yield;
          const [x, y, z] = spot(16, 50), c = add(new T.Mesh(new T.BoxGeometry(.5, .12, 4 + r() * 10), lava));
          c.position.set(x, y + .08, z); c.rotation.y = r() * 3;
        }
        for (let i = 0; i < lots(14); i++) {
          yield;
          const [x, y, z] = spot(16, 26), hgt = 4 + r() * 8, g = add(new T.Group()); g.position.set(x, y, z);
          const cone = new T.Mesh(new T.CylinderGeometry(.8, 3, hgt, 7), basalt); cone.position.y = hgt / 2;
          const top = new T.Mesh(new T.CylinderGeometry(.75, .75, .3, 7), hot); top.position.y = hgt + .1;
          g.add(cone, top); g.userData.vent = hgt;
        }
      }
      if (M.ice) {   // ice spikes from the floor and icicles hanging from the shelf above
        const ice = new T.MeshStandardMaterial({ color: '#cfefff', roughness: .2, metalness: .1, transparent: true, opacity: .85, flatShading: true });
        for (let i = 0; i < lots(70); i++) {
          yield;
          const [x, y, z] = spot(15, 50), hgt = 3 + r() * 12, sp = add(new T.Mesh(new T.ConeGeometry(.6 + r() * 1.6, hgt, 5), ice));
          sp.position.set(x, y + hgt / 2 - .3, z); sp.rotation.set((r() - .5) * .4, r() * 3, (r() - .5) * .4);
        }
        const shelf = add(new T.Mesh(new T.BoxGeometry(260, 4, depth + 60), new T.MeshStandardMaterial({ color: '#e8f8ff', transparent: true, opacity: .55, side: T.DoubleSide, forceSinglePass: true })));
        shelf.position.set(0, 46, (near - L - 90) / 2);
        for (let i = 0; i < lots(60); i++) {
          yield;
          const [x, , z] = spot(8, 70), hgt = 4 + r() * 14, ic = add(new T.Mesh(new T.ConeGeometry(.5 + r() * 1.4, hgt, 5), ice));
          ic.position.set(x, 44 - hgt / 2, z); ic.rotation.x = Math.PI;
        }
      }
    }
    const dirAt = x => Math.sign(len - x) || 1;
    const zoom = () => cam ? Math.min(2.2, Math.max(1, .95 / cam.aspect)) : 1;   // tall phone screens: stand further back
    function setBall(x, y = .55) { if (ballM) ballM.position.set(0, y, -x) }
    function placeInky(x, dir) {
      if (!inky) return;
      inky.position.set(-2.3 * dir, 1.75, -x); inky.material.opacity = 1;
      club.position.set(-.55 * dir, 2.75, -x); club.rotation.set(0, 0, 0); club.scale.x = dir;
    }
    function addressCam(x, smooth) {
      const d = dirAt(x), k = zoom(), p = { x: 4 * d * k, y: 4.6 * k, z: -x + 11 * d * k }, l = { x: 0, y: 1.5, z: -x - 30 * d };
      if (smooth) { camGoal.p = p; camGoal.l = l } else { Object.assign(camPos, p); Object.assign(camLook, l); camGoal.p = camGoal.l = null }
      follow = null;
    }
    const tween = (ms, fn) => new Promise(ok => { if (!R || still) { fn(1); return ok() } tw.push({ t0: performance.now(), ms, fn, ok }) });
    const ease = k => k < .5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2;
    async function shot(from, to, L, sunk) {
      if (!shown) return flatShot(from, to, sunk);
      const dir = Math.sign(to - from) || 1, dist = Math.abs(to - from);
      // backswing, then the hit
      await tween(380, k => { club.rotation.x = -2.1 * dir * ease(k) });
      await tween(110, k => { club.rotation.x = -2.1 * dir + 3.6 * dir * k });
      burstAt(0, -from, 14);
      const carry = from + (to - from) * .82, peak = 2.5 + dist * .16, fly = 700 + dist * 14;
      follow = dir;
      await tween(fly, k => { const z = from + (carry - from) * k; setBall(z, .55 + 4 * peak * k * (1 - k)) });
      tone(220, .06, { type: 'triangle', vol: .08 }); burstAt(0, -carry, 6);
      const end = sunk ? L : to;
      await tween(500 + dist * 3, k => setBall(carry + (end - carry) * (1 - (1 - k) ** 2)));
      if (sunk) {
        await tween(350, k => setBall(end, .55 - 1.6 * k));
        burstAt(0, -L, 40, '#ffc857'); tone(880, .12, { type: 'triangle', vol: .1 }); tone(1320, .2, { type: 'triangle', vol: .1, at: .1 });
        await tween(700, () => { });
        return;
      }
      await tween(500, () => { });
      // Inky swims over to the ball
      const d2 = dirAt(end), ox = inky.position.x, oz = inky.position.z, nx = -2.3 * d2, nz = -end;
      club.visible = false; follow = null; addressCam(end, true);
      await tween(still ? 0 : 900, k => { const e = ease(k); inky.position.set(ox + (nx - ox) * e, 1.75 + Math.sin(k * Math.PI) * 3, oz + (nz - oz) * e) });
      placeInky(end, d2); club.visible = true;
    }
    // a puff of bubbles
    let puffs = [];
    function burstAt(x, z, n, color = '#eafff8') {
      if (!R || still) return;
      const g = new T.BufferGeometry(), p = new Float32Array(n * 3), v = [];
      for (let i = 0; i < n; i++) { p[i * 3] = x; p[i * 3 + 1] = .6; p[i * 3 + 2] = z; v.push([(Math.random() - .5) * .25, .05 + Math.random() * .2, (Math.random() - .5) * .25]) }
      g.setAttribute('position', new T.BufferAttribute(p, 3));
      const pts = new T.Points(g, new T.PointsMaterial({ color, size: .5, transparent: true, opacity: 1 })); scene.add(pts); puffs.push({ pts, v, life: 1 });
    }
    function frame(now) {
      raf = requestAnimationFrame(frame);
      // Lite mode and slow computers get fewer frames, never slow motion
      if (now - drew < Math.min(200, Math.max(LITE ? 40 : 0, took > 5 ? took * 2.5 : 0)) - 3) return;
      const began = performance.now(), dt = Math.min(.2, (now - last) / 1000), step = Math.min(12, dt * 60); drew = last = now; clock += dt;
      for (const a of tw.slice()) { const k = Math.min(1, (now - a.t0) / a.ms); a.fn(k); if (k >= 1) { tw.splice(tw.indexOf(a), 1); a.ok() } }
      // Inky's arms wiggle, like everywhere else
      const f = (clock / .42 | 0) % 2; inky.material.map = tex(mood, f);
      if (!still) {
        const b = bubbles.geometry.attributes.position; for (let i = 0; i < b.count; i++) { let y = b.getY(i) + dt * (1 + i % 3); if (y > 60) y = 0; b.setY(i, y) } b.needsUpdate = true;
        for (const k of kelp) { const pa = k.geometry.attributes.position, base = k.userData.base; for (let i = 0; i < pa.count; i++) { const y = base[i * 3 + 1]; pa.setX(i, base[i * 3] + Math.sin(clock * 1.3 + k.userData.ph + y * .25) * y * .06) } pa.needsUpdate = true }
        for (const m of bob) m.position.y += Math.sin(clock * .8 + m.userData.float) * dt * .8;
        for (const o of fish) { const u = o.userData, a = clock * u.sp + u.ph; o.position.set(u.cx + Math.cos(a) * u.rr, u.y + Math.sin(a * 2) * .5, u.cz + Math.sin(a) * u.rr); o.rotation.y = -a + (u.sp > 0 ? 0 : Math.PI) }
        if (flagGeo) { const pa = flagGeo.attributes.position; for (let i = 0; i < pa.count; i++) { const x = pa.getX(i) + 1.5; pa.setZ(i, Math.sin(clock * 4 + x * 1.6) * x * .18) } pa.needsUpdate = true }
        for (const p of puffs) { p.life -= dt * .9; const a = p.pts.geometry.attributes.position; p.v.forEach((v, i) => { a.setXYZ(i, a.getX(i) + v[0] * step, a.getY(i) + v[1] * step, a.getZ(i) + v[2] * step) }); a.needsUpdate = true; p.pts.material.opacity = Math.max(0, p.life) }
        puffs = puffs.filter(p => { if (p.life > 0) return true; scene.remove(p.pts); p.pts.geometry.dispose(); p.pts.material.dispose(); return false });
      }
      scene.traverse(o => { if (o.userData.shaft) o.rotation.y = Math.atan2(cam.position.x - o.position.x, cam.position.z - o.position.z) });
      // camera: chase the ball in flight, otherwise ease to its goal
      if (follow && ballM) {
        const d = follow, b = ballM.position, k = zoom();
        approach(camPos, { x: 6 * d * k, y: b.y * .6 + 5 * k, z: b.z + 16 * d * k }, dt * 3); approach(camLook, { x: 0, y: b.y * .7, z: b.z - 8 * d }, dt * 5);
      } else if (camGoal.p) { approach(camPos, camGoal.p, dt * 2.2); approach(camLook, camGoal.l, dt * 2.2) }
      cam.position.set(camPos.x, camPos.y + Math.sin(clock * .7) * .15, camPos.z); cam.lookAt(camLook.x, camLook.y, camLook.z);
      R.render(scene, cam); took += (performance.now() - began - took) * .1;
    }
    const approach = (a, b, k) => { k = Math.min(1, k); a.x += (b.x - a.x) * k; a.y += (b.y - a.y) * k; a.z += (b.z - a.z) * k };
    return { start, stop, flat, hole: (L, M) => hole(L, M), shot, mood: m => { mood = m } };
  })();

  return { open, close, hide, round, stop, get active() { return !!root }, get partying() { return !!party } };
})();
