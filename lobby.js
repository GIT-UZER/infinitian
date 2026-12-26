// Public lobbies, shared by Infinitian, Geo Dive and Infinite Wordle.
// A page calls Lobby.setup({game, play, stop, home}):
//   play({seed, round, rounds, left, submit}) - show one round; call submit(points, label, [lat,lon], question) once
//   stop(players, you)                        - the round is over: freeze it
//   home()                                    - back to the normal game
// Hopper and Snowdown have parties instead of rounds: the host opens and stops maps. It passes party(state, actions), which draws everything itself
// (null: the party is over for you), and heard(message) for emotes and chat.
// Infinitian's lobby game is Fishing Spree: it passes turn(state, actions), and modes lists older games it can still join by link.
// the in-browser AI judge is gone (it froze slower computers): free the ~2 GB model it saved in this browser
try { caches.keys().then(ks => ks.filter(k => k.startsWith('webllm')).forEach(k => caches.delete(k))).catch(() => {}) } catch {}
const Lobby = (() => {
  const API = /^(localhost|127\.0\.0\.1)$/.test(location.hostname) ? 'http://localhost:8787' : 'https://deepcut-answers.logankao99.workers.dev';
  const GAMES = { dive: ['Infinitian', 'infinitian.html', '7 questions, rarest answers win'], spree: ['Fishing Spree', 'infinitian.html', 'take turns naming answers with no repeats. Too slow and the hook gets you'], golf: ['Deep Golf', 'infinitian.html', '6 holes, the same course for everyone, most Stableford points win'], geo: ['Geo Dive', 'geo.html', '5 places, closest pins win'], wordle: ['Infinite Wordle', 'wordle.html', '3 words, fewest guesses win'], phone: ['Erk-Phone', 'erk-phone.html', 'pass tunes around and copy them from memory'], plot: ['Draw the Plot', 'plot.html', '5 topics, finish each line, closest lines win'], hopper: ['Hopper', 'hopper.html', 'Drive any map together. The host picks the maps, for free driving or a race'], ski: ['Snowdown', 'snowdown.html', 'Race down a mountain. Punch, throw and sabotage the others on the way'], arch: ['Arch Strike', 'arch-strike.html', 'a tank duel: fly your missile through the rock arches'] };
  const MEDAL = ['🥇', '🥈', '🥉'];
  let cfg, ws, st = null, code = '', leaving = false, tries = 0, note = '', poll, shown = '', ends = 0, autoEnds = 0, lastPhase = '', wantPub = true, solo = false, tipNo = null, want = null;   // want: the game a page with several asked for (Infinitian: spree or golf)   // solo: off playing a run while the party fills up
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const get = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d } catch { return d } };
  const put = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)) } catch {} };
  const pid = (() => {
    let v = ''; try { v = sessionStorage.getItem('dc-pid') || '' } catch {}
    if (!/^[a-z0-9]{8,24}$/.test(v)) { v = [...crypto.getRandomValues(new Uint8Array(12))].map(x => (x % 36).toString(36)).join(''); try { sessionStorage.setItem('dc-pid', v) } catch {} }
    return v;
  })();
  const newCode = () => [...Array(4)].map(() => 'ABCDEFGHJKLMNPQRSTUVWXYZ'[Math.random() * 24 | 0]).join('');
  const face = (m, line) => typeof buddy === 'function' ? buddy(m, line, 5) : `<p>${line}</p>`;

  // ---- each game's lobby has its own colour, icon, background and words, so nobody wonders which one they're in ----
  const ICON = {ski: '..........' + '/....gg..../...gwwg.../...gggg.../....gg..g./.w..gggg../..ww.gg.../....wwgg../......wwg./........ww', dive: '...ggg..../..gwggg.../..ggggg.../...ggg..../....g...../.g..g..g../.gg.g.gg../..ggggg.../....g...../..........', spree: '.....gg.../....g..g../.....gg.../.....gg.../.....gg.../.g...gg.../.gg..gg.../.ggggg..../..ggg...../..........', golf: '..wgggg.../..wggggg../..wgggg.../..wgg...../..w......./..w......./..w...ww../..w...ww../gggggggggg/.gggggggg.', geo: '...gggg.../..gwwggg../.gwwwgggg./.gwwggwwg./.ggggwwwg./.gwggwwgg./.gwwgggg../..gwggg.../...gg...../..........', wordle: 'gggg.wwww./gggg.wwww./gggg.wwww./gggg.wwww./........../wwww.gggg./wwww.gggg./wwww.gggg./wwww.gggg./..........', plot: 'w........./w.......gg/w......g../w.gg..g.../wg..g.g.../w....g..../w........./w........./wwwwwwwwww/..........', phone: '.gggggggg./gg.gggg.gg/gg......gg/...gggg.../..gwwwwg../.gwwggwwg./.gwwggwwg./.ggwwwwgg./.gggggggg./..........', hopper: '........../..gggggg../..gwwgwg../..gwwgwg../.ggggggggg/gggggggggg/gggggggggg/.www..www./.www..www./..........', arch: '....gg..../...gwwg.../...gwwg.../...gggg.../...gggg.../..gggggg../.gg.gg.gg./.g..gg..g./....ww..../.....w....'};
  const HUE = { ski: '#c4e4ff', dive: '#4fc3f0', spree: '#ff9a4d', golf: '#7ee04a', geo: '#ffd84d', wordle: '#b9a4ff', plot: '#ff9ebd', phone: '#ffb27a', arch: '#ff7b6b', hopper: '#7fe3d2' };
  // [the menu's greeting, waiting alone in a public lobby, once others are here]
  const TALK = {
    dive: ['Who wants to dive together?', 'Anyone can join. Waiting for divers…', 'The crew is ready to dive!'],
    golf: ['Who wants to play a round?', 'Anyone can join. Waiting at the first tee…', 'Clubs out, golfers!'],
    geo: ['Who wants to explore the world?', 'Anyone can join. Waiting for explorers…', 'Maps open, explorers!'],
    wordle: ['Who wants to race for the word?', 'Anyone can join. Waiting for word nerds…', 'Letters ready!'],
    plot: ['Who wants to draw with me?', 'Anyone can join. Waiting for artists…', 'Pencils up, artists!'],
    hopper: ['Who wants to drive together?', '', ''],
    ski: ['Who wants to race down?', '', ''],
    phone: ['Who wants to pass a tune along?', 'Anyone can join. Waiting for musicians…', 'The band is ready!'],
  };
  const icon = (g, px = 22) => `<svg viewBox="0 0 10 10" width="${px}" height="${px}" shape-rendering="crispEdges" aria-hidden="true">${(ICON[g] || '').split('/').map((r, y) => [...r].map((c, x) => c === '.' ? '' : `<path d="M${x} ${y}h1v1h-1z" fill="${c === 'w' ? '#fff' : HUE[g]}"/>`).join('')).join('')}</svg>`;
  const tag = g => `<span class="pg"><img src="img/inky.png" alt=""><span>${esc(GAMES[g][0])}</span></span>`;
  const badge = g => `<div class="gb" data-g="${g}">${icon(g, 34)}<span>${esc(GAMES[g][0])}</span></div>`;

  const css = document.createElement('style');
  css.textContent = `
#party{position:fixed;inset:0;z-index:15;display:none;overflow-y:auto;padding:56px 10px 20px;text-align:center;background:radial-gradient(ellipse at top,#0d3b42 0%,#06171c 70%);font-family:inherit;color:#eafff8}
#party.full{display:block}
#party.dock{display:block;inset:auto 0 0 0;max-height:62vh;padding:10px;background:#06171ce6;border-top:3px solid #4fd6b8}
#party .pb{background:#0b2a30;border:3px solid #4fd6b8;box-shadow:6px 6px 0 #0008;padding:14px 16px;max-width:560px;margin:0 auto 14px}
#party.dock .pb{box-shadow:none;border:0;background:none;padding:4px 8px;margin:0 auto}
#party h2{margin:4px 0 8px;font-size:1.7rem}#party p{margin:8px 0}#party small{color:#9fcfc4}
#party button{font:inherit;font-weight:700;font-size:1.05rem;border:3px solid #ffc857;background:#ffc857;color:#2a1a00;padding:10px 16px;cursor:pointer;margin:4px;border-radius:0;box-shadow:none}
#party button.alt{background:transparent;color:#ffc857;text-decoration:none}#party button:disabled{opacity:.45;cursor:default}
#party input{font:inherit;font-size:1.1rem;background:#06171c;color:#eafff8;border:3px solid #4fd6b8;padding:9px 12px;border-radius:0;min-width:0;max-width:100%}
#party .code{font-size:2.6rem;font-weight:700;color:#ffc857;letter-spacing:.15em;margin:0}
#party ul{list-style:none;padding:0;margin:8px 0;text-align:left}
#party li{display:flex;justify-content:space-between;align-items:center;gap:10px;padding:7px 4px;border-bottom:2px dashed #4fd6b833}
#party li.me{background:#4fd6b822}#party li.off{opacity:.45}#party li span{min-width:0;overflow-wrap:anywhere}#party li b{color:#ffc857;white-space:nowrap}#party li small{display:block}
#pstrip{position:fixed;z-index:14;top:8px;left:58px;right:8px;height:38px;display:none;align-items:center;justify-content:space-between;gap:8px;padding:0 10px;background:#0b2a30;border:2px solid #4fd6b8;color:#eafff8;font-size:.95rem;white-space:nowrap;overflow:hidden}
body.inparty #pstrip{display:flex}body.inparty #app{padding-top:58px}
#pstrip b{color:#ffc857}#pstrip button{font:inherit;font-size:.9rem;background:none;border:0;box-shadow:none;color:#9fcfc4;padding:4px;cursor:pointer;text-decoration:underline}
#mute{z-index:5}
/* Fishing Spree: wooden signs hanging in the ocean instead of panels */
#party.sea{background:none}body:has(#party.sea) #app{visibility:hidden}
#party.sea .pb{position:relative;width:max-content;max-width:min(520px,100%);padding:12px 24px 16px;margin:0 auto 22px;color:#ffe9c4;background:repeating-linear-gradient(#8a5630 0 17px,#6d4223 17px 20px);border:4px solid #3d2412;box-shadow:inset 0 4px 0 #a5703f,0 6px 0 #0005;transform:rotate(-.7deg)}
#party.sea .pb+.pb{min-width:min(320px,100%);transform:rotate(.6deg)}
#party.sea .pb:before,#party.sea .pb:after{content:'';position:absolute;bottom:100%;height:130px;border-left:4px dotted #e2c08d}#party.sea .pb+.pb:before,#party.sea .pb+.pb:after{height:26px}
#party.sea .pb:before{left:24%}#party.sea .pb:after{right:24%}
#party.sea h2{font-size:clamp(1.8rem,8vw,2.6rem);line-height:1;text-shadow:3px 3px 0 #3d2412}
#party.sea small,#party.sea #pmsg{color:#ffe9c4!important}
#party.sea button{display:block;width:100%;margin:8px 0;background:#c98d4e;border:3px solid #3d2412;color:#2a1608;text-decoration:none}
#party.sea button:not(:disabled):hover,#party.sea button:focus-visible{background:#e2aa6a}
#party.sea .in,#party.sea li{display:flex;gap:8px;align-items:center}#party.sea .in button,#party.sea li button{width:auto;margin:0;flex:none}
#party.sea input{flex:1;width:100%;background:#3d2412;color:#ffe9c4;border:0;border-bottom:3px dashed #e2c08d}#party.sea input::placeholder{color:#d3b189}
#party.sea #pb{width:auto;margin:0 auto;background:none;border:0;color:#fff;font-weight:400;text-shadow:1px 1px 0 #000;text-decoration:underline}
#ptip,#pinv{position:fixed;z-index:16;right:12px;bottom:52px;width:min(250px,calc(100vw - 24px));padding:12px 14px;background:#0b2a30;border:3px solid #ffc857;box-shadow:5px 5px 0 #0008;color:#eafff8;text-align:left;animation:tipin .5s steps(6) both}
#pinv{z-index:17;bottom:auto;top:56px;border-color:#7ee081}
#ptip p,#pinv p{margin:0 0 10px;font-size:1rem}#ptip b,#pinv b{color:#ffc857}#ptip div,#pinv div{display:flex;gap:8px;align-items:center}
#ptip button,#pinv button{font:inherit;font-weight:700;font-size:.95rem;border:3px solid #ffc857;background:#ffc857;color:#2a1a00;padding:6px 10px;cursor:pointer;border-radius:0;box-shadow:none}
#ptip button+button,#pinv button+button{background:none;border:0;color:#9fcfc4;font-weight:400;text-decoration:underline}
#pcount{position:fixed;z-index:6;top:14px;left:62px;display:flex;align-items:center;gap:5px;padding:4px 10px;font:inherit;font-size:.78rem;line-height:1.2;white-space:nowrap;background:#06171cd9;border:2px solid #7ee08166;color:#b8f5bb;pointer-events:none}
#pcount[hidden],body.inparty #pcount{display:none}#pcount b{color:#eafff8}
#pcount em{font-style:normal}#pcount em+em{display:none}
@media (max-width:640px){#pcount{gap:4px;padding:4px 6px;letter-spacing:0;word-spacing:0;font-size:.72rem}#pcount em{display:none}#pcount em+em{display:inline}}
body:has(#golf) #pcount{top:54px;left:8px}
#side a small.pn{float:right;margin:.15em 0 0 8px;font-size:.78rem;letter-spacing:0;word-spacing:0;color:#7ee081;white-space:nowrap}
#pcount i{width:7px;height:7px;border-radius:50%;background:#7ee081;box-shadow:0 0 6px #7ee081;animation:pcpulse 1.4s ease-in-out infinite}
@keyframes pcpulse{50%{opacity:.35}}@media (prefers-reduced-motion:reduce){#pcount i{animation:none}}
@keyframes tipin{from{transform:translateX(calc(100% + 30px))}}
#party.sea li{border-bottom:2px dashed #3d2412;border-left:0}#party.sea li.me{background:#3d241255}#party.sea .code{text-shadow:3px 3px 0 #3d2412}
/* one look per game: --g is its colour */
[data-g=dive]{--g:#4fc3f0}
[data-g=spree]{--g:#ff9a4d}
[data-g=golf]{--g:#7ee04a}
[data-g=geo]{--g:#ffd84d}
[data-g=wordle]{--g:#b9a4ff}
[data-g=plot]{--g:#ff9ebd}
[data-g=phone]{--g:#ffb27a}
[data-g=arch]{--g:#ff7b6b}
[data-g=hopper]{--g:#7fe3d2}
[data-g=ski]{--g:#c4e4ff}
#party.full[data-g=ski]{background:linear-gradient(#17305c88,#17305c22)}
#party.full[data-g=golf]{background:repeating-linear-gradient(90deg,#174a2c 0 60px,#1c5633 60px 120px)}
#party.full[data-g=geo]{background:linear-gradient(#7fd8ff1f 2px,transparent 2px) 0 0/56px 56px,linear-gradient(90deg,#7fd8ff1f 2px,transparent 2px) 0 0/56px 56px,linear-gradient(#0d3a5e,#071a2e)}
#party.full[data-g=wordle]{background:conic-gradient(#33245c 25%,#2a1d4d 0 50%,#33245c 0 75%,#2a1d4d 0) 0 0/88px 88px}
#party.full[data-g=hopper]{background:linear-gradient(#0f566366,#0f566322)}
#party.full[data-g=plot]{background:linear-gradient(#ff7ac326 2px,transparent 2px) 0 0/28px 28px,linear-gradient(90deg,#ff7ac326 2px,transparent 2px) 0 0/28px 28px,linear-gradient(#3d1535,#1a0a1c)}
#party.full[data-g=phone]{background:repeating-linear-gradient(#e2aa6a24 0 2px,transparent 2px 16px) 0 0/100% 130px,linear-gradient(#3f2a18,#1c1209)}
#party:not(.sea) .pb,#pstrip{border-color:var(--g,#4fd6b8)}#party.dock{border-top-color:var(--g,#4fd6b8)}
#party:not(.sea) h2,#party:not(.sea) .code,#party:not(.sea) li b{color:var(--g,#ffc857)}
#party:not(.sea) button{border-color:var(--g,#ffc857);background:var(--g,#ffc857);color:#14100a}#party:not(.sea) button.alt{background:transparent;color:var(--g,#ffc857)}
#party:not(.sea) input{border-color:var(--g,#4fd6b8)}
.gb{display:flex;align-items:center;justify-content:center;gap:12px;margin:-14px -16px 12px;padding:10px 12px;background:var(--g);color:#14100a;font-size:1.5rem;font-weight:700;text-transform:uppercase}
.gb svg{background:#10202a;padding:4px;flex:none}#party.sea .gb{margin:-4px 0 8px;background:none;color:inherit}#party.dock .gb{display:none}
#party li.gr{border-left:6px solid var(--g);padding-left:10px;margin-bottom:6px}#party li.gr>svg,#pinv p svg,#pstrip svg{flex:none;vertical-align:middle}#party li.gr>span{flex:1}
#party li.gh{border:0;padding:12px 0 4px;color:#9fcfc4;font-size:.85rem}
#pinv{border-color:var(--g,#7ee081)}#pinv b{color:var(--g,#ffc857)}
/* the menu button and the bar on top during a game look like the bar on the home page: a white tile, the game's own colour, flat dark blue */
body #burger{position:fixed;top:8px;left:8px;width:42px;height:42px;padding:0;border:0;border-radius:0;background:#fff;color:#17122b;font:700 1.4rem/1 'Pixelify Sans',monospace;box-shadow:4px 4px 0 #17122b;cursor:pointer}body #burger:hover{background:#ffc93c}body.inparty #burger{box-shadow:none}
html body #pstrip{left:50px;height:42px;padding:0 0 0;gap:0;background:#17122b;border:0;color:#fff;font-family:'Pixelify Sans',monospace;font-weight:500;font-size:1rem;letter-spacing:0}#pstrip>span{display:flex;align-items:center;gap:.4em;height:100%;white-space:nowrap}#pstrip>span:first-child{flex:1 1 auto;min-width:0;overflow:hidden}#pstrip b{color:var(--g,#ffc93c);font-weight:700}
#pstrip .pg{display:flex;align-items:center;align-self:stretch;gap:.45em;padding:0 .8em;margin-right:.3em;background:var(--g,#4fc3f0);color:#17122b;font-weight:700}#pstrip .pg img{height:26px;image-rendering:pixelated}
html body #pstrip button{align-self:stretch;margin-left:.5em;padding:0 .9em;background:#fff;color:#17122b;font:700 1rem 'Pixelify Sans',monospace;text-decoration:none;border-radius:0}html body #pstrip button:hover{background:#ffc93c}
body #pcount{background:#17122b;border:0;color:#fff;padding:6px 10px}body #pcount b{color:#7ee04a}body #pcount i{background:#7ee04a;border-radius:0;box-shadow:none}
body #pinv{background:#17122b;border:0;border-top:8px solid var(--g,#7ee04a);box-shadow:5px 5px 0 #17122b66;color:#fff}body #pinv b{color:var(--g,#7ee04a)}body #pinv button{border:0;background:var(--g,#ffc93c);color:#17122b;padding:9px 16px}body #pinv button+button{background:none;color:#cfc8ea;padding:9px 6px}
@media (max-width:640px){#pstrip .pg{padding:0 .45em}#pstrip .pg span{display:none}html body #pstrip{font-size:.85rem}html body #pstrip button{font-size:.85rem;padding:0 .7em}}
#pnet{position:fixed;z-index:30;left:50%;top:56px;transform:translateX(-50%);padding:8px 14px;background:#2a1a00;border:3px solid #ffc857;color:#ffe9c4;font-size:.95rem;text-align:center}
#party .wait{height:14px;border:3px solid var(--g,#4fd6b8);padding:2px;margin:14px auto;max-width:240px;overflow:hidden}#party .wait i{display:block;height:100%;width:30%;background:var(--g,#ffc857);animation:pwait 1.6s steps(12) infinite alternate}
@keyframes pwait{to{transform:translateX(233%)}}`;
  document.head.appendChild(css);
  const box = document.createElement('div'), strip = document.createElement('div');
  const count = document.createElement('div'); count.id = 'pcount'; count.hidden = true; count.setAttribute('aria-live', 'polite');
  box.id = 'party'; strip.id = 'pstrip'; document.body.append(box, strip, count);
  const $$ = id => box.querySelector('#' + id);
  const mode = m => { box.dataset.g = strip.dataset.g = cfg.game; box.className = m + (m === 'full' && sea() ? ' sea' : ''); document.body.classList.toggle('inparty', solo || !!st && st.phase !== 'lobby' && st.phase !== 'over') };
  const sea = () => cfg.game === 'spree', word = g => g === 'spree' || g === 'hopper' || g === 'ski' ? 'party' : 'lobby', W = () => word(cfg.game).toUpperCase(), many = g => word(g) === 'party' ? 'parties' : 'lobbies';
  const has = g => g === cfg.game || (cfg.modes || []).includes(g);
  const secs = t => Math.max(0, Math.ceil((t - Date.now()) / 1000));
  setInterval(() => { const a = document.querySelectorAll('[data-left]'); a.forEach(e => e.textContent = secs(e.dataset.left === 'auto' ? autoEnds : ends)) }, 250);

  // ---- the list of open rooms ----
  // Arch Strike matches aren't lobbies: its page joins the two-player room named by ?room=
  const url = (c, g) => new URL(GAMES[g || cfg.game][1] + ((g || cfg.game) === 'arch' ? '?room=' : '?lobby=') + c, location.href).href;
  function spreeMenu(list) {
    const why = note; note = ''; clearInterval(poll);
    box.innerHTML = list ? `<div class="pb"><h2>OPEN PARTIES</h2><ul id="pl"><li><small>Looking for parties…</small></li></ul></div><button id="pb" class="alt">back</button>`
      : `<div class="pb"><h2>FISHING SPREE</h2><p>Take turns answering one question. No repeats! Run out of time and the hook gets you.<small>3 lives each · 2 to 8 players · last octopus swimming wins</small></p>
      <p class="in"><input id="pn" maxlength="14" aria-label="Your nickname" placeholder="your nickname" autocomplete="off" value="${esc(nick())}"></p><small>Everyone can see this, so skip your real name.</small></div>
      <div class="pb"><button id="pm">CREATE PUBLIC PARTY</button><button id="pv">CREATE PRIVATE PARTY</button><button id="po">JOIN PUBLIC PARTY</button>
      <p class="in"><input id="pc" maxlength="4" size="6" aria-label="Party code" placeholder="party code" autocapitalize="characters" autocomplete="off"><button id="pj">JOIN</button></p>
      <p id="pmsg" role="status">${esc(why)}</p></div><button id="pb" class="alt">back</button>`;
    if (list) { $$('pb').onclick = () => spreeMenu(); refresh(); poll = setInterval(() => { if (!document.hidden) refresh() }, 5000); return }
    $$('pm').onclick = () => make(true); $$('pv').onclick = () => make(false);
    $$('po').onclick = () => { if (saveNick()) spreeMenu(true) };
    codeBox(); $$('pb').onclick = () => { saveNick(true); close() };
  }
  function codeBox() {
    const byCode = () => { const c = $$('pc').value.toUpperCase().replace(/[^A-Z]/g, ''); c.length === 4 ? join(c) : $$('pmsg').textContent = `${word(cfg.game) === 'party' ? 'Party' : 'Lobby'} codes are 4 letters.` };
    $$('pj').onclick = byCode; $$('pc').onkeydown = e => { if (e.key === 'Enter') byCode() };
  }
  function menu() {
    if (cfg.modes) cfg.game = want && has(want) ? want : cfg.modes[0];
    st = null; code = ''; shown = 'menu'; mode('full');
    if (sea()) return spreeMenu();
    box.innerHTML = `<div class="pb">${badge(cfg.game)}${face('wow', (TALK[cfg.game] || TALK.dive)[0])}<h2>PLAY TOGETHER</h2>
      <p><small>${GAMES[cfg.game][2]}. Up to 8 players.</small></p>
      <p><input id="pn" maxlength="14" aria-label="Your nickname" placeholder="nickname" autocomplete="off" value="${esc(nick())}"></p>
      <p><small>Other players see your nickname, so don't use your real name.</small></p>
      <button id="pq">QUICK PLAY</button><button id="pm" class="alt">NEW PUBLIC ${W()}</button><button id="pv" class="alt">NEW PRIVATE ${W()}</button>
      <p><input id="pc" maxlength="4" size="6" aria-label="${W()} code" placeholder="CODE" autocapitalize="characters" autocomplete="off"><button id="pj" class="alt">JOIN</button></p>
      <p id="pmsg" role="status" style="color:#ffc857">${esc(note)}</p></div>
      <div class="pb"><h2>OPEN ${many(cfg.game).toUpperCase()}</h2><ul id="pl"><li><small>Looking for ${many(cfg.game)}…</small></li></ul></div><button id="pb" class="alt">BACK</button>`;
    note = '';
    $$('pq').onclick = async () => {
      const r = (await fetchRooms() || []).filter(x => x.game === cfg.game && x.n < x.max).sort((a, b) => (a.phase !== 'lobby') - (b.phase !== 'lobby') || b.n - a.n)[0];
      r ? join(r.code) : make(true);
    };
    $$('pm').onclick = () => make(true); $$('pv').onclick = () => make(false);
    codeBox();
    $$('pb').onclick = close;
    refresh(); clearInterval(poll); poll = setInterval(() => { if (!document.hidden) refresh() }, 5000);
  }
  const fetchRooms = () => fetch(API + '/lobbies').then(r => r.ok ? r.json() : null).then(l => l && l.filter(x => x.game !== 'hopper' || x.party)).catch(() => null);   // Hopper's old races, on copies of the site, aren't parties
  async function refresh() {
    const r = await fetchRooms(), ul = $$('pl'); if (!ul) return;
    if (!r) { ul.innerHTML = `<li><small>Could not reach the ${word(cfg.game)} server. Trying again…</small></li>`; return }
    // this game's lobbies first, everything else under its own heading with its own colour and icon
    const row = x => `<li class="${sea() ? '' : 'gr'}" data-g="${x.game}">${sea() ? '' : icon(x.game, 30)}<span>${sea() ? esc(x.host) + "'s party" : esc(GAMES[x.game][0])} <small>${sea() ? '' : esc(x.host) + "'s " + word(x.game) + ' · '}${x.n}/${x.max} · ${x.phase === 'lobby' ? 'waiting' : x.game === 'phone' ? 'playing' : 'playing, jump in'}</small></span><button class="alt" data-c="${esc(x.code)}" data-g="${x.game}" ${x.n >= x.max ? 'disabled' : ''}>${x.n >= x.max ? 'FULL' : 'JOIN'}</button></li>`;
    const mine = r.filter(x => x.game === cfg.game), rest = sea() || cfg.game === 'golf' ? [] : r.filter(x => GAMES[x.game] && x.game !== cfg.game && x.game !== 'dive' && x.game !== 'golf');
    ul.innerHTML = (mine.map(row).join('') || `<li><small>${sea() ? 'No open parties right now. Create one and others can join you!' : `No open ${esc(GAMES[cfg.game][0])} ${many(cfg.game)} yet. Start one!`}</small></li>`)
      + (rest.length ? '<li class="gh">OTHER GAMES</li>' + rest.map(row).join('') : '');
    ul.querySelectorAll('button').forEach(b => b.onclick = () => has(b.dataset.g) ? join(b.dataset.c) : saveNick() && (location.href = url(b.dataset.c, b.dataset.g)));
  }
  // names everyone can see: names.js knows what isn't allowed (the server checks again). false: ask for another name first
  let rude = () => false, nick = () => { const n = get('dc-nick', ''); return n === 'Diver' ? '' : n };
  // nick: their own name, or the gamertag names.js makes for them. Until that file is here (or if it never comes) it's empty, and the server makes one
  import('./names.js?v=2').then(m => { rude = m.rudeName; nick = m.nickname; const i = $$('pn'); if (i && !i.value) { i.value = nick(); if (i === document.activeElement) i.select() } }).catch(() => {});
  const saveNick = keep => { const i = $$('pn'), v = i && i.value.trim().slice(0, 14); if (!i) return true; if (v && rude(v)) { if (keep) return true; const m = $$('pmsg'); if (m) m.textContent = "That name isn't allowed. Pick another one."; i.focus(); i.select(); return false } if (v || !keep) put('dc-nick', v || nick() || 'Diver'); return true };
  const make = pub => { wantPub = pub; join(newCode(), true) };
  function close() { want = null; if (cfg.party) cfg.party(null); tipOff(); solo = false; clearInterval(poll); st = null; shown = ''; mode(''); box.innerHTML = ''; history.replaceState(null, '', location.pathname); cfg.home() }

  // ---- connection ----
  function join(c, create) {
    if (!saveNick()) return; clearInterval(poll); code = c; offered.add(c); invOff(); leaving = false; tries = 0; lastPhase = ''; shown = 'wait'; mode('full');
    box.innerHTML = `<div class="pb">${badge(cfg.game)}<h2>Connecting…</h2><div class="wait"><i></i></div><p id="pwhy" role="status">Finding the ${word(cfg.game)}</p><button id="px" class="alt">CANCEL</button></div>`;
    $$('px').onclick = leave;
    setTimeout(() => { if (shown === 'wait' && !tries && $$('pwhy')) $$('pwhy').textContent = "Your connection is slow, but it's still trying." }, 5000);
    connect(create);
  }
  function connect(create) {
    const w = ws = new WebSocket(API.replace(/^http/, 'ws') + '/party/' + code);
    w.onopen = () => w.send(JSON.stringify({ t: 'join', id: pid, code, name: nick(), game: cfg.game, create: !!create, pub: st ? st.pub : wantPub, ...(cfg.party ? { party: 1, hue: cfg.hue?.() } : {}) }));
    w.onmessage = e => {
      if (w !== ws) return; let m; try { m = JSON.parse(e.data) } catch { return }
      if (m.t === 'no') { leaving = true; if (m.why === 'taken') return make(wantPub); return back({ full: `That ${word(cfg.game)} is full.`, none: `That ${word(cfg.game)} has closed.`, old: 'That one is on an older version of the game.' }[m.why] || 'Could not join.') }
      if (m.t === 'dup') { cfg.dup && cfg.dup(); return }
      if (m.t === 'at') { cfg.live && cfg.live(m.n, m.d); return }
      if (m.t === 'em' || m.t === 'c' || m.t === 'say' || m.t === 'sab' || m.t === 'hit') { cfg.heard && cfg.heard(m); return }
      if (m.t !== 'state') return;
      if (m.game !== cfg.game && has(m.game)) cfg.game = m.game;
      if (m.game !== cfg.game) { leaving = true; w.close(); location.href = url(code, m.game); return }
      tries = 0; calm(); st = m; ends = Date.now() + m.left; autoEnds = m.auto ? Date.now() + m.auto : 0; render();
    };
    w.onclose = () => {
      if (w !== ws || leaving) return;
      if (tries++ < 5) { trouble(`Trying again (${tries} of 5)…`); const alone = st && (st.party || st.phase === 'lobby') && st.players.filter(p => p.online).length <= 1; return void setTimeout(() => { if (w === ws && !leaving) connect(create && !st || alone) }, 1200 * tries) }
      back(st ? 'Connection lost.' : `Could not reach the ${word(cfg.game)} server.`);
    };
  }
  // a dropped connection says so, instead of a game that just stops
  function trouble(t) {
    const why = $$('pwhy'); if (why) return void (why.textContent = t);
    let e = document.getElementById('pnet'); if (!t) return void e?.remove();
    if (!e) { e = document.createElement('div'); e.id = 'pnet'; e.setAttribute('role', 'status'); document.body.append(e) }
    e.textContent = 'Connection dropped. ' + t;
  }
  const calm = () => document.getElementById('pnet')?.remove();
  const send = o => ws && ws.readyState === 1 && ws.send(JSON.stringify(o));
  function drop() { leaving = true; calm(); const w = ws; ws = null; try { w && w.close() } catch {} }
  // out of lives (caught, or joined mid-game)? play a run meanwhile; the next game pulls you back in
  const benched = () => !!st && st.game === 'spree' && (st.phase === 'over' || st.phase === 'play' && !!st.players[st.you] && st.players[st.you].lives <= 0);
  const tipOff = () => document.getElementById('ptip')?.remove();
  function tip() {
    if (document.getElementById('ptip') || !cfg.solo) return;
    if (tipNo === st.seed) return;   // shown every time you're out, unless you said no thanks this game
    const t = document.createElement('div'); t.id = 'ptip'; t.setAttribute('role', 'status');
    t.innerHTML = `<p>Waiting for the next game? <b>Play a round of Infinitian</b> while you wait. You'll be pulled back in when it starts.</p><div><button type="button">PLAY A ROUND</button><button type="button">no thanks</button></div>`;
    const [go, no] = t.querySelectorAll('button'); go.onclick = playSolo; no.onclick = () => { tipNo = st.seed; tipOff() }; document.body.append(t);
  }
  function playSolo() { if (!benched()) return; tipOff(); solo = true; render(); cfg.solo() }
  function unsolo() { if (!solo) return; solo = false; cfg.home() }
  // ---- checking in: an open game tab says hello about once a minute while it's showing (hidden tabs stay quiet).
  // The server counts who's playing, notes each person's first visit of the day, and lists public parties started in
  // the last few minutes, which we offer to join. dc-oid is a random code for this browser, nothing else.
  const oid = (() => { let v = get('dc-oid', ''); if (!/^[a-z0-9]{8,40}$/.test(v)) { v = [...crypto.getRandomValues(new Uint8Array(8))].map(b => b.toString(16).padStart(2, '0')).join(''); put('dc-oid', v) } return v })();
  const offered = new Set((() => { try { return JSON.parse(sessionStorage.getItem('dc-offered')) || [] } catch { return [] } })());
  let lastPing = 0;
  // which games each page in the side menu holds, as the server names them
  const PAGE = { 'infinitian.html': ['dive', 'spree', 'golf'], 'geo.html': ['geo'], 'wordle.html': ['wordle'], 'erk-phone.html': ['phone'], 'plot.html': ['plot'], 'arch-strike.html': ['arch'], 'hopper.html': ['hopper'], 'snowdown.html': ['ski'] };
  // the numbers: this game and everyone beside the menu button, and every game's own count in the menu
  function counts(j, g) {
    const all = j.all | 0, by = j.by || {}, here = by[g] | 0;
    count.hidden = all < 1; count.innerHTML = `<i></i>${here && here < all ? `<span><b>${here}</b> here · <b>${all}</b><em> in all games</em><em> total</em></span>` : `<span><b>${all}</b> playing now</span>`}`;
    document.querySelectorAll('#side a[href]').forEach(a => {
      const n = (PAGE[a.getAttribute('href')] || []).reduce((t, k) => t + (by[k] | 0), 0); let e = a.querySelector('.pn');
      if (!n) return void e?.remove();
      if (!e) { e = document.createElement('small'); e.className = 'pn'; a.append(e) }
      e.textContent = n + ' playing';
    });
  }
  async function ping(now) {
    if (!cfg || document.hidden || (!now && Date.now() - lastPing < 20e3)) return;
    lastPing = Date.now(); const g = (cfg.where && cfg.where()) || cfg.game;
    try {
      const r = await fetch(API + '/online', { method: 'POST', headers: { 'content-type': 'text/plain' }, body: JSON.stringify({ id: oid, g }) });
      if (!r.ok) return; const j = await r.json();
      if (cfg.online) cfg.online(j);
      counts(j, g);
      invite(Array.isArray(j.parties) ? j.parties : []);
    } catch {}
  }
  const invOff = () => document.getElementById('pinv')?.remove();
  function invite(list) {
    // not while you're in a party or looking at the party screens (you can see the open ones there)
    if (st || box.className || document.getElementById('pinv')) return;
    const p = list.find(x => x && GAMES[x.game] && /^[A-Z]{4}$/.test(x.code) && !offered.has(x.code)); if (!p) return;
    offered.add(p.code); try { sessionStorage.setItem('dc-offered', JSON.stringify([...offered].slice(-50))) } catch {}
    const t = document.createElement('div'); t.id = 'pinv'; t.setAttribute('role', 'status');
    t.dataset.g = p.game;
    t.innerHTML = `<p>${icon(p.game, 28)} <b>${esc(p.host || 'Diver')}</b> just started a public ${p.game === 'spree' ? 'Fishing Spree party' : p.game === 'hopper' ? 'Hopper party' : p.game === 'ski' ? 'Snowdown party' : p.game === 'arch' ? 'Arch Strike match' : esc(GAMES[p.game][0]) + ' lobby'} (${p.n | 0}/${p.max | 0}). Want to join?</p><div><button type="button">JOIN</button><button type="button">no thanks</button></div>`;
    const [go, no] = t.querySelectorAll('button');
    // the party's own link: it opens the right game and asks for a nickname first if there isn't one yet
    go.onclick = () => { invOff(); location.href = url(p.code, p.game) };
    no.onclick = invOff; document.body.append(t);
    setTimeout(() => t.remove(), 45e3);
  }
  document.addEventListener('visibilitychange', () => { if (!document.hidden) ping() });
  setInterval(ping, 60e3);

  function back(why) { tipOff(); unsolo(); const playing = st && (st.phase === 'play' || st.game === 'spree'); drop(); if (cfg.party) cfg.party(null); else if (playing) cfg.stop([], -1); note = why; menu() }
  function leave() { back('') }

  // ---- screens ----
  const ranked = () => st.players.map((p, i) => ({ ...p, i })).sort((a, b) => b.score - a.score);
  const unit = () => ['wordle', 'golf', 'plot'].includes(cfg.game) ? ' pts' : ' m';
  const rows = reveal => ranked().map((p, k) => `<li class="${p.i === st.you ? 'me' : ''} ${p.online ? '' : 'off'}"><span>${MEDAL[k] || k + 1 + '.'} ${esc(p.name)}${p.i === st.you ? ' (you)' : ''}${p.online ? '' : ' (left)'}${reveal ? `<small>${p.res && p.res.label ? esc(p.res.label) : 'no answer'}</small>` : ''}</span><b>${reveal ? `<small>+${p.res ? p.res.pts : 0}</small>` : ''}${p.score}${unit()}</b></li>`).join('');
  function render() {
    const s = st, isHost = s.host === s.you, was = lastPhase; lastPhase = s.phase;
    if (s.party && cfg.party) {   // Hopper draws its own party, in 3D. Until it has loaded, the connecting screen stays up
      history.replaceState(null, '', '?lobby=' + s.code);
      cfg.party({ ...s, isHost }, { send, leave, strip, tag, url: () => url(s.code), show() { if (shown !== 'party') { shown = 'party'; box.innerHTML = '' } mode('') } }); return;
    }
    const key = s.phase + s.round + ':' + s.seed;
    if (s.phase === 'lobby') {
      shown = key; tipOff(); unsolo(); mode('full'); history.replaceState(null, '', '?lobby=' + s.code);
      const n = s.players.length;
      box.innerHTML = `<div class="pb">${badge(s.game)}<small>${s.pub ? 'PUBLIC' : 'PRIVATE'} ${word(s.game).toUpperCase()} · code</small><p class="code">${esc(s.code)}</p>
        ${(line => sea() ? `<p>${line}</p>` : face(n > 1 ? 'happy' : 'think', line))(n > 1 ? (TALK[s.game] || [])[2] || 'The crew is ready!' : s.pub ? (TALK[s.game] || TALK.dive)[1] : 'Send your friends the code!')}
        <ul>${s.players.map((p, i) => `<li class="${i === s.you ? 'me' : ''}"><span>${esc(p.name)}${i === s.you ? ' (you)' : ''}</span><b>${i === s.host ? 'HOST' : ''}</b></li>`).join('')}</ul>
        <p><small>${n}/8 players${autoEnds ? ` · starts in <span data-left="auto">${secs(autoEnds)}</span>s` : n < 2 ? ' · needs 2 to start' : isHost ? '' : ' · waiting for the host'}</small></p>
        ${isHost ? `<button id="ps" ${n < 2 ? 'disabled' : ''}>START</button>` : ''}<button id="pk" class="alt">COPY LINK</button><button id="px" class="alt">LEAVE</button></div>`;
      if ($$('ps')) $$('ps').onclick = () => send({ t: 'start' });
      $$('pk').onclick = () => navigator.clipboard.writeText(url(s.code)).then(() => $$('pk').textContent = 'COPIED!', () => $$('pk').textContent = s.code);
      $$('px').onclick = leave; return;
    }
    if (s.game === 'phone') {   // Erk-Phone draws its own rounds and ending
      box.innerHTML = ''; shown = key; mode('');
      strip.innerHTML = `<span>${tag(s.game)}ROOM <b>${esc(s.code)}</b> · ROUND <b>${s.round}/${s.rounds}</b></span><span><button type="button">leave</button></span>`;
      strip.querySelector('button').onclick = () => { if (confirm('Leave this game?')) leave() };
      cfg.turn({ ...s, end: ends }, { tune: (r, n) => send({ t: 'tune', r, n }), again: isHost ? () => send({ t: 'again' }) : null, leave });
      return;
    }
    if (s.game === 'spree') {   // plays out entirely in the fishing scene, ending included
      box.innerHTML = ''; shown = key;
      if (!benched()) { tipOff(); if (s.phase === 'play') unsolo() }   // a new game: back in the water
      mode('');
      if (solo) {
        const alive = s.players.filter(p => p.lives > 0).length, win = s.phase === 'over' && s.players[s.winner];
        strip.innerHTML = `<span>${tag(s.game)}PARTY <b>${esc(s.code)}</b> · ${s.phase === 'over' ? `${win ? esc(win.name) : 'Nobody'} got away` : `<b>${alive}</b> still swimming`}</span><span><button type="button">back to party</button></span>`;
        strip.querySelector('button').onclick = () => { unsolo(); render() };
        return;
      }
      cfg.turn({ ...s, end: ends }, { answer: (name, c, q) => send({ t: 'ans', name, c, q }), wait: () => send({ t: 'wait' }), resume: () => send({ t: 'go' }), again: isHost ? () => send({ t: 'again' }) : null, leave });
      if (benched()) tip();
      return;
    }
    if (s.phase === 'play') {
      mode('');
      const mine = s.players[s.you], here = s.players.filter(p => p.online);
      strip.innerHTML = `<span>${tag(s.game)}ROUND <b>${s.round}/${s.rounds}</b> · <b><span data-left="end">${secs(ends)}</span>s</b> · ${here.filter(p => p.done).length}/${here.length} in</span><span><b>${mine ? mine.score : 0}</b>${unit()} <button type="button">leave</button></span>`;
      strip.querySelector('button').onclick = () => { if (confirm('Leave this game?')) leave() };
      if (shown !== key) {
        shown = key; box.innerHTML = ''; let sent = !!(mine && mine.done);
        if (sent) return;
        cfg.play({ game: s.game, seed: s.seed, round: s.round - 1, rounds: s.rounds, left: s.left, submit(pts, label, at, c) { if (sent) return; sent = true; send({ t: 'res', r: s.round, pts, label, at, c }) } });
      }
      return;
    }
    if (s.phase === 'reveal') {
      mode('dock');
      strip.innerHTML = `<span>${tag(s.game)}ROUND <b>${s.round}/${s.rounds}</b> · results</span><span><b>${s.players[s.you] ? s.players[s.you].score : 0}</b>${unit()} <button type="button">leave</button></span>`;
      strip.querySelector('button').onclick = () => { if (confirm('Leave this game?')) leave() };
      if (shown !== key) { shown = key; if (was !== 'reveal') cfg.stop(s.players, s.you) }
      box.innerHTML = `<div class="pb"><small>${s.round < s.rounds ? 'NEXT ROUND' : 'FINAL SCORES'} IN <span data-left="end">${secs(ends)}</span>s</small><ul>${rows(true)}</ul></div>`;
      return;
    }
    shown = key; mode('full');
    const top = ranked()[0], won = top && top.i === s.you;
    box.innerHTML = `<div class="pb">${badge(s.game)}${face(won ? 'star' : 'happy', won ? (s.game === 'golf' ? 'You win! Best golfer in the sea!' : s.game === 'plot' ? 'You win! You can read the internet!' : 'You win! Deepest diver of all!') : esc(top ? top.name : '') + ' takes it. Rematch?')}<h2>${won ? 'YOU WIN!' : 'GAME OVER'}</h2><ul>${rows()}</ul>
      ${isHost ? '<button id="pa">PLAY AGAIN</button>' : '<p><small>The host can start another game.</small></p>'}<button id="px" class="alt">LEAVE</button></div>`;
    if ($$('pa')) $$('pa').onclick = () => send({ t: 'again' });
    $$('px').onclick = leave;
  }

  return {
    // check in now, for when a page has just switched games (cfg.where says which)
    ping() { return ping(true) },
    setup(c) { cfg = c; setTimeout(() => ping(true), 600); const q = (new URLSearchParams(location.search).get('lobby') || '').toUpperCase(); if (/^[A-Z]{4}$/.test(q)) { menu(); if (get('dc-nick', '')) join(q); else { $$('pc').value = q; $$('pmsg').textContent = 'Pick a nickname, then press JOIN.'; $$('pn').focus() } } },
    // for games where players see each other move: where I am now
    at(d) { send({ t: 'at', d }) },
    open(g) { if (g) want = g; if (solo && st) { unsolo(); render() } else menu() },
    get active() { return box.className.startsWith('full') },
    // in Fishing Spree: its menu is open, or they're in a party (waiting, playing or between games)
    get spree() { return !!cfg && cfg.game === 'spree' && (!!st || box.className.startsWith('full')) },
    get golf() { return !!cfg && cfg.game === 'golf' && (!!st || box.className.startsWith('full')) },
    get playing() { return !!st && (st.phase === 'play' || st.phase === 'reveal') },
    // the same "random" numbers for everyone in the room
    rng(seed) { let a = seed >>> 0; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296 } },
    draw(list, seed, n) { const r = this.rng(seed), a = list.slice(); for (let i = a.length - 1; i > 0; i--) { const j = r() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]] } return a.slice(0, n) },
  };
})();
