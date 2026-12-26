// Snowdown parties: the lobby, the race, and everything skiers do to each other. The room itself is in worker.js.
// Whoever something happens to decides what it did, on their own computer, and tells the others ('hit'). So a jump that dodged a snowball on your screen really dodged it.
import { COLORS, readLook, lookNo, wallet } from './snowdown-gear.js?v=4';
import { tidyChat, chatTrouble, CHAT_MAX } from './chat.js?v=1';
import { rudeName } from './names.js?v=2';
const EMOTES = [['📯', 'Horn'], ['👋', 'Wave'], ['😂', 'Laugh'], ['😮', 'Wow'], ['❤️', 'Love'], ['👍', 'Nice']];
// the sabotages to pick two of: [name, seconds to recharge, what it does]
export const MOVES = {
  snow: ['Snowball', 9, 'Hits the skier ahead of you. They can jump it.'], ice: ['Ice patch', 10, 'Dropped behind you. No grip for whoever skis on it.'], man: ['Snowman', 13, 'Dropped behind you. Hit it and you wipe out.'],
  dizzy: ['Dizzy', 17, 'The skier ahead steers backwards for 3 seconds.'], storm: ['Blizzard', 24, 'Everyone ahead of you skis blind for 4 seconds.'], slide: ['Avalanche', 32, 'Brings the slope down in front of the leader.'], cocoa: ['Cocoa', 18, 'Blocks the next thing that hits you, for 8 seconds.'],
};
const PUNCH_S = 2.4, GRAB_S = 7, HOLD_MS = 1900, REACH = 3.4, LUNGE = 5.5;   // you can grab from further away than you can punch

export function makeParty(x) {
  const { C, art, scene, $, root, esc, get, put, clamp } = x; let s = null, act = null, runNo = -1, gone = 0, mapKey = '', busy = 0, sentAt = 0, holding = null, holder = null, mash = 0, results = '', pays = null, strip = '', msgT = 0;
  const others = new Map(), balls = [], cool = { punch: 0, grab: 0 }, now = () => performance.now(), send = m => act?.send(m), you = () => s?.players[s.you];
  let picks = get('snow-picks', ['snow', 'ice']); if (!Array.isArray(picks) || picks.length !== 2 || !picks.every(k => MOVES[k])) picks = ['snow', 'ice'];
  const lane = i => (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 2, racing = () => !!s && s.phase === 'play' && x.live && now() >= x.goAt, able = () => racing() && !x.c.done && !x.c.down;
  const party = {
    get on() { return !!s }, get count() { return Math.max(2, s?.players.filter(p => p.online).length || 1) }, get holding() { return !!holding }, lane: () => lane(Math.max(0, s?.you ?? 0)),
    update, moved, heard, before, after, event, key, wriggle, finish, frame, back: () => { if (s?.phase === 'lobby') { x.show('party'); paint() } else x.show('play') }, wear(l) { send({ t: 'hue', h: l }) },
    clearTracks() { for (const o of others.values()) o.trail.clear() },
    get hold() { return holding?.side || 0 }, test: { others, use, punch, grab, get s() { return s }, get picks() { return picks }, set picks(v) { picks = v }, get act() { return act } },
  };
  // ---------- the other skiers ----------
  function other(p, i) { let o = others.get(p.name); if (!o) { o = { name: p.name, sk: art.skier(p.hue), tag: art.label(p.name, COLORS[readLook(p.hue).color][2]), x: C.centre(x.M, 0) + lane(i), d: 0, y: 0, b: null, at: 0, i, prog: 0 }; o.sk.g.add(o.tag); scene.add(o.sk.g); o.trail = x.trail(); others.set(p.name, o) } o.i = i; o.sk.wear(p.hue); o.time = p.time; return o }
  function lose(o) { o.trail.free(); scene.remove(o.sk.g); o.sk.free(); o.tag.material.map.dispose(); o.tag.material.dispose(); o.pop?.(); others.delete(o.name) }
  function moved(n, d) { const o = others.get(n); if (!o || !s || s.phase !== 'play') return; const f = d[6]; o.b = { x: d[0], d: d[1], y: d[2], a: d[3], vx: d[4], vd: d[5], air: f & 1, down: f & 2, tuck: f & 4, skid: f & 8 ? .6 : 0, shield: f & 16, reach: f & 32 ? 1 : 0, hold: f & 64 ? 1 : f & 128 ? -1 : 0, flip: C.flipOf(f), st: d[7] }; if (!o.at || Math.hypot(o.x - d[0], o.d - d[1]) > 25) { o.x = d[0]; o.d = d[1]; o.y = d[2] } o.at = now() }
  function glide(o, dt) {   // a little ahead of what was last heard, so everybody is where they really are now
    const b = o.b; if (!b || s.phase !== 'play') { const D = s.phase === 'play' ? 0 : 16; o.x = C.centre(x.M, D) + lane(o.i); o.d = 0; o.y = C.height(x.M, o.x, D); o.prog = 0; return { x: o.x, d: D, y: o.y, a: D ? Math.PI : 0, st: Math.sin(x.T * 1.3 + o.i) * .12, vx: 0, vd: 0 } }
    const t = Math.min(.7, (now() - o.at) / 1000 + .07), tx = b.x + b.vx * t, td = b.d + b.vd * t, k = 1 - Math.exp(-dt * 9); o.x += b.vx * dt + (tx - o.x) * k; o.d += b.vd * dt + (td - o.d) * k; if (now() - o.at > 900) { o.x += (tx - o.x) * k; o.d += (td - o.d) * k } const g = C.height(x.M, o.x, o.d), ty = b.air ? Math.max(g, b.y + b.vd * t * -.2) : g; o.y += (ty - o.y) * (b.air ? 1 - Math.exp(-dt * 12) : 1 - Math.exp(-dt * 25)); o.prog = o.time != null ? x.M.len + 50 - o.time / 1e4 : o.d; const turn = (k, v, rate) => { const w = Math.atan2(Math.sin(v - (o[k] || 0)), Math.cos(v - (o[k] || 0))); return o[k] = (o[k] || 0) + Math.max(-rate * dt, Math.min(rate * dt, w)) }; const flip = turn('flip', b.air ? b.flip : 0, b.air ? 10 : 20); return { ...b, flip: Math.abs(flip) < .02 ? 0 : flip, a: turn('face', b.a, 10), x: o.x, d: o.d, y: Math.max(o.y, g - .1) };
  }
  // ---------- who is where ----------
  const field = () => [...others.values()].filter(o => o.b && o.time == null && now() - o.at < 4000), ahead = () => { const d = x.c.d, l = field(), up = l.filter(o => o.d > d).sort((a, b) => a.d - b.d); return up[0] || l.sort((a, b) => b.d - a.d)[0] }, near = (r = REACH) => { const c = x.c; let best = null; for (const o of field()) { const m = Math.hypot(o.x - c.x, (o.d - c.d) * .8); if (m < r && Math.abs(o.y - c.y) < 2.5) { r = m; best = o } } return best };
  const id = () => Math.random().toString(36).slice(2, 9), nameOf = n => n === you()?.name ? 'you' : n;

  // ---------- fists ----------
  function punch() { if (!able() || now() < cool.punch || holding || holder) return; const o = near(), c = x.c; cool.punch = now() + (o ? PUNCH_S : 1) * 1000; x.my.punch = 1; x.my.side = o ? Math.sign((o.x - c.x) * Math.cos(c.a) - (o.d - c.d) * Math.sin(c.a)) || 1 : c.st < 0 ? -1 : 1; x.thud(o ? 420 : 900, .15, o ? .4 : .12); if (!o) return; send({ t: 'sab', k: 'punch', to: o.name, s: o.x > c.x ? 1 : -1 }); x.burst(10, o.x, o.y + 1, o.d, ['#ffe14d', '#ffffff'], 4, 4, .5) }
  // nobody in reach yet? It keeps trying for a moment, so pressing a little early still works
  let want = 0; const airy = () => x.c.air > 6 && !near(LUNGE);
  function grab(again) { if (holding) return again ? 0 : fling(); if (!able() || holder) return; const o = near(LUNGE), c = x.c; if (now() < cool.grab) { if (!again && !airy()) x.toast(`Grab is ready in ${Math.ceil((cool.grab - now()) / 1000)}`, 700); return } if (!o) { if (!again && !airy()) { want = now() + 700; x.my.punch = .6; x.my.side = c.st < 0 ? -1 : 1 } return } want = 0; cool.grab = now() + GRAB_S * 1000; holding = { n: o.name, till: now() + HOLD_MS, side: o.x > c.x ? 1 : -1 }; send({ t: 'sab', k: 'grab', to: o.name, s: holding.side }); x.beep(300, 200, .15, 'square', .06); x.toast(`Holding ${o.name}. ${x.TOUCH ? 'Press Throw' : 'E to throw'}!`, HOLD_MS) }
  function fling() { const h = holding; if (!h) return; holding = null; const st = x.inp.r - x.inp.l, dir = st || h.side; send({ t: 'sab', k: 'throw', to: h.n, s: dir }); x.my.punch = 1; x.my.side = dir; x.beep(250, 700, .2, 'sawtooth', .05); x.toast(`You threw ${h.n}!`, 900) }
  const letGo = () => { if (holding) { send({ t: 'sab', k: 'free', to: holding.n }); holding = null } };
  function wriggle() { if (!holder) return; if (++mash >= 5) { const n = holder.n; holder = null; x.c.held = 0; x.c.safe = 140; send({ t: 'hit', k: 'grab', r: 'free', by: n }); x.warn(''); x.toast('You broke free!') } }

  // ---------- the two you picked ----------
  function use(i) {
    const k = picks[i], c = x.c; if (!able() || holder || now() < (cool[i] || 0)) return; let ok = true;
    if (k === 'cocoa') { c.shield = 8 * C.TPS; x.beep(500, 800, .2, 'triangle', .08); x.toast('Cocoa! Shield up') }
    else if (k === 'ice' || k === 'man') { const o = { k, x: c.x - Math.sin(c.a) * 3.2, d: c.d - 3.4, i: id(), mine: true }; if (c.d < 25) return x.toast('Too close to the start', 800); x.addDrop(o); send({ t: 'sab', k, x: o.x, d: o.d, i: o.i }); x.beep(400, 200, .15, 'triangle', .08) }
    else if (k === 'snow' || k === 'dizzy') { const o = ahead(); if (!o) { x.toast('Nobody to hit', 700); return } const q = id(); send({ t: 'sab', k, to: o.name, i: q }); if (k === 'snow') { x.my.punch = 1; ball('*', o.name, q) } x.toast(`${MOVES[k][0]} at ${o.name}!`, 800); x.beep(300, 700, .18, 'triangle', .08) }
    else if (k === 'storm') { if (!field().length) ok = false; else { send({ t: 'sab', k, d: c.d }); x.toast('Blizzard!', 800); x.thud(500, .6, .2) } }
    else if (k === 'slide') { const o = field().sort((a, b) => b.d - a.d)[0]; if (!o) ok = false; else { const d = Math.round(Math.max(o.d, c.d) + 24), m = { k: 'slide', d, s: Math.random() < .5 ? -1 : 1, i: id() }; if (d > x.M.len - 150) { x.toast('Too close to the finish', 800); return } send({ t: 'sab', ...m }); C.trigger(c, { i: m.i, d, side: m.s, sent: true }) } }
    if (!ok) return x.toast('Nobody to hit', 700); cool[i] = now() + MOVES[k][1] * 1000;
  }
  function key(e) { const k = e.code; if (!s) return; if (k === 'KeyQ') punch(); else if (k === 'KeyE') grab(); else if (k === 'Digit1' || k === 'KeyF') use(0); else if (k === 'Digit2' || k === 'KeyG') use(1); else if (k === 'KeyT' || k === 'Enter') { e.preventDefault(); openChat() } }

  // ---------- snowballs in the air ----------
  const ballG = new x.THREE.IcosahedronGeometry(.42, 1), ballM = new x.THREE.MeshLambertMaterial({ color: '#ffffff', emissive: '#88a0cc', emissiveIntensity: .3 }), FLIGHT = 1150;
  const where = n => n === '*' || n === you()?.name ? x.c : others.get(n);
  function ball(from, to, i) { const a = where(from); if (!a) return; const m = new x.THREE.Mesh(ballG, ballM); scene.add(m); balls.push({ m, to, i, by: from, x: a.x, d: a.d, y: a.y + 1.2, t0: now() }) }
  function moveBalls() { for (let j = balls.length; j--;) { const b = balls[j], k = (now() - b.t0) / FLIGHT, t = where(b.to); if (!t || k >= 1) { scene.remove(b.m); balls.splice(j, 1); if (t) x.burst(12, t.x, t.y + 1, t.d, ['#ffffff'], 5, 4); if (b.to === you()?.name && able()) land(b); continue } b.m.position.set(b.x + (t.x - b.x) * k, b.y + (t.y + .9 - b.y) * k + Math.sin(k * Math.PI) * 4.5, -(b.d + (t.d - b.d) * k)); b.m.rotation.x = k * 14 } }
  function land(b) { const c = x.c, up = c.y - C.height(x.M, c.x, c.d); x.warn(''); if (c.air && up > .45) { x.toast('Dodged!'); x.beep(700, 1100, .15, 'triangle', .08); return send({ t: 'hit', k: 'snow', r: 'dodge', by: b.by }) } send({ t: 'hit', k: 'snow', r: C.strike(c, 'snow'), by: b.by }) }

  // ---------- what the room passes on ----------
  const VERB = { punch: 'punched', throw: 'threw', snow: 'hit', dizzy: 'made dizzy', ice: 'iced', man: 'wiped out' };
  function heard(m) {
    if (!s) return; if (m.t === 'c') return line(m.n, m.x); if (m.t === 'say') return m.chat ? line('', m.x) : say(m.x); if (m.t === 'em') return emote(m.n, m.e);
    if (s.phase !== 'play') return; const c = x.c, mine = m.to === you()?.name, o = others.get(m.n);
    if (m.t === 'hit') {
      if (m.k === 'grab' && holding?.n === m.n && m.r !== 'hit') { holding = null; x.toast(m.r === 'free' ? `${m.n} broke free` : m.r === 'block' ? `${m.n} blocked it` : 'They slipped away', 900) } if (m.i) x.takeDrop(m.i); const me = m.by === you()?.name;
      if (m.r === 'hit' && VERB[m.k]) x.feed(`${esc(m.by ? me ? 'You' : m.by : 'Something')} ${VERB[m.k]} ${esc(m.n)}`); else if (me && m.k !== 'grab') x.toast(m.r === 'dodge' ? `${m.n} dodged it` : m.r === 'block' ? `${m.n} blocked it` : `${m.n} was safe`, 900); if (o && m.r === 'hit') x.burst(12, o.x, o.y + 1, o.d, ['#ffffff'], 5, 5); return;
    }
    if (m.t !== 'sab') return; if (o && (m.k === 'punch' || m.k === 'throw' || m.k === 'snow')) { o.sk.punch = 1; o.sk.side = m.s }
    if (m.k === 'ice' || m.k === 'man') { if (m.x !== undefined && m.d !== undefined && m.i) x.addDrop({ k: m.k, x: m.x, d: m.d, i: m.i, by: m.n }); return } if (m.k === 'slide') { if (m.d === undefined || !m.i || !racing() || c.done) return; const k = /^m\d$/.test(m.i) ? x.M.slides[+m.i[1]] : null; C.trigger(c, k ? { ...k, sent: true } : { i: m.i, d: m.d, side: m.s, sent: true }); return } if (m.k === 'snow') { ball(m.n, m.to, m.i); if (mine && able()) { x.warn(x.TOUCH ? 'Snowball! Jump!' : 'Snowball! Press Space!', FLIGHT); x.beep(900, 900, .09); x.beep(900, 900, .09, 'square', .06, .18) } return }
    if (m.k === 'storm') { if (able() && (c.d > (m.d ?? 0) || !field().some(o => o.name !== m.n && o.d > m.d) && field().every(o => o.d <= m.d))) { const r = C.strike(c, 'storm'); send({ t: 'hit', k: 'storm', r, by: m.n }); if (r === 'hit') x.feed(`${esc(m.n)} called a blizzard`) } return }
    if (!mine) return; const reply = r => send({ t: 'hit', k: m.k, r, by: m.n });
    if (m.k === 'free') { if (holder?.n === m.n) { holder = null; c.held = 0; x.warn('') } return } if (!able()) return reply('safe');
    if (m.k === 'grab') { if (holder) return reply('safe'); if (c.shield > 0) return reply(C.strike(c, 'grab')); if (c.safe > 0) return reply('safe'); holder = { n: m.n, s: m.s, till: now() + HOLD_MS + 500 }; mash = 0; letGo(); reply('hit'); x.warn(x.TOUCH ? `${m.n} has you! Tap Jump!` : `${m.n} has you! Mash Space!`, HOLD_MS); return }
    if (m.k === 'throw') { if (holder?.n !== m.n) return; holder = null; c.held = 0; c.safe = 0; x.warn(''); return reply(C.strike(c, 'throw', m.s)) }
    if (m.k === 'punch') { if (holding) letGo(); const r = C.strike(c, 'punch', m.s); reply(r); if (r === 'hit') x.feed(`${esc(m.n)} punched you`) } if (m.k === 'dizzy') { const r = C.strike(c, 'dizzy'); reply(r); if (r === 'hit') x.feed(`${esc(m.n)} made you dizzy`) }
  }
  // each step: somebody who is held is dragged along, and holding on costs the holder some speed
  function before(c) { if (holder && (now() > holder.till || c.down || !others.has(holder.n))) { holder = null; c.held = 0; x.warn('') } if (want) { if (now() > want) { want = 0; if (!holding) x.toast('Nobody close enough', 700) } else grab(true) }
    if (holder) { c.held = 3; const o = others.get(holder.n); if (o) { const k = 1 - Math.exp(-7 / C.TPS), tx = o.x + holder.s * 1.5; c.x += clamp((tx - c.x) * k, -.12, .12); c.d += clamp((o.d - .15 - c.d) * k, -.12, .12); if (o.b) { c.vx += (o.b.vx - c.vx) * k; c.vd += (o.b.vd - c.vd) * k } } }   // pulled in to their side
    if (holding) { if (c.down || c.done) letGo(); else if (now() > holding.till) fling(); const f = 1 - .1 / C.TPS; c.vx *= f; c.vd *= f } }
  function after(c) { if (!holder || c.down || c.done) return; const o = others.get(holder.n); if (!o?.b) return; const k = 9 / C.TPS; c.x += (o.x + holder.s * 1.5 - c.x) * k; c.d += (o.d - .4 - c.d) * k; c.vx += (o.b.vx - c.vx) * k; c.vd += (o.b.vd * .97 - c.vd) * k; if (!c.air) c.y = C.height(x.M, c.x, c.d) }
  function event(k, a, b) { if (!s) return; if (k === 'slide' && !a.sent && typeof a.i === 'number') send({ t: 'sab', k: 'slide', d: a.d, s: a.side, i: 'm' + a.i }); if (k === 'drop') { x.takeDrop(a.i); send({ t: 'hit', k: a.k, r: b, by: a.by || you()?.name, i: a.i }); if (a.by) x.feed(`${esc(a.by)}'s ${a.k === 'ice' ? 'ice' : 'snowman'} got you`) } if (k === 'crash') { letGo() } }
  function finish(t, p) { letGo(); holder = null; pays = p; send({ t: 'done', n: s.run, at: t }); x.toast('Finished!', 1500) }

  // ---------- every frame ----------
  function frame(t, dt, st) {
    if (!s) return; const c = x.c, play = s.phase === 'play' && st !== 'shop'; for (const o of others.values()) { const q = glide(o, dt); o.sk.g.visible = st !== 'shop'; q.grab = holder?.n === o.name; x.place(o.sk, q, dt); if (play) { if (o.b) o.trail.add(x.M, q); x.dot(o.name, o.d, COLORS[readLook(o.sk.look).color][1]); if (q.shield && Math.random() < .25) x.puff(o.x + Math.random() - .5, o.y + 1, o.d, '#ffb469', 0, 2, q.vd, .5, .8, 0) } } moveBalls(); if (c.shield > 0 && Math.random() < .3) x.puff(c.x + Math.random() - .5, c.y + 1, c.d, '#ffb469', 0, 2, c.vd, .5, .8, 0);
    if (st !== 'play') return; if (racing() && t - sentAt > 240 && (!c.done || t - sentAt > 1500) && field) { sentAt = t; send0(c) }
    if (frame.at && t - frame.at < 90) return; frame.at = t; const l = [...others.values()], place = 1 + l.filter(o => o.prog > (c.done ? x.M.len + 50 - c.t / 1e4 : c.d)).length, e = $('splace'); e.hidden = !racing(); e.innerHTML = `${place}<small>${['st', 'nd', 'rd'][place - 1] || 'th'} of ${l.length + 1}</small>`; const hot = !!near(), hotG = !!near(LUNGE), W = (k, sec) => clamp(((cool[k] || 0) - now()) / 1000 / sec, 0, 1), box = $('smoves').children; if (box.length !== 4) return moves(); box[0].style.setProperty('--w', W('punch', PUNCH_S)); box[1].style.setProperty('--w', holding ? 0 : W('grab', GRAB_S)); box[0].classList.toggle('hot', hot && now() > cool.punch); box[1].classList.toggle('hot', !!holding || hotG && now() > cool.grab); const g = holding ? 'Throw' : 'Grab'; if (box[1].lastChild.textContent !== g) box[1].lastChild.textContent = g; for (const i of [0, 1]) box[2 + i].style.setProperty('--w', W(i, MOVES[picks[i]][1]));
    if (msgT && t > msgT) say('');
  }
  function send0(c) { const r = v => Math.round(v * 100) / 100; if (typeof Lobby !== 'undefined') Lobby.at([r(c.x), r(c.d), r(c.y), r(c.a + c.spin), r(c.vx), r(c.vd), (c.air ? 1 : 0) | (c.down ? 2 : 0) | (c.tuck > .5 ? 4 : 0) | (c.skid ? 8 : 0) | (c.shield > 0 ? 16 : 0) | (c.grabbing ? 32 : 0) | (holding ? holding.side > 0 ? 64 : 128 : 0) | C.flipBits(c.flip), r(c.st)]) }
  function moves() { const b = $('smoves'); b.hidden = false; b.innerHTML = [['Q', 'Punch'], ['E', 'Grab'], ['1', MOVES[picks[0]][0]], ['2', MOVES[picks[1]][0]]].map(([k, n]) => `<div class="mv"><kbd>${k}</kbd><span>${n}</span></div>`).join(''); [punch, () => grab(), () => use(0), () => use(1)].forEach((f, i) => { b.children[i].style.pointerEvents = 'auto'; b.children[i].onpointerdown = e => { e.preventDefault(); x.audio(); f() } }) }

  // ---------- chat and emotes ----------
  const line = (n, t) => { const p = document.createElement('p'); p.innerHTML = n ? `<b>${esc(n)}</b> ` : ''; p.append(t); $('sfeed2').append(p); while ($('sfeed2').children.length > 6) $('sfeed2').firstChild.remove(); setTimeout(() => p.remove(), 14000) };
  const openChat = () => { if (!s?.chat) return; $('schatf').hidden = false; $('schati').focus() }, shut = () => { $('schatf').hidden = s?.phase === 'play'; $('schati').blur(); root.focus({ preventScroll: true }) }; $('schati').maxLength = CHAT_MAX;
  $('schatf').onsubmit = e => { e.preventDefault(); const t = tidyChat($('schati').value), why = t && chatTrouble(t, rudeName); if (why) return line('', why); if (t) send({ t: 'c', x: t }); $('schati').value = ''; if (s?.phase === 'play') shut() }; $('schati').onkeydown = e => { e.stopPropagation(); if (e.key === 'Escape') shut() }; $('schati').onblur = () => { if (s?.phase === 'play') $('schatf').hidden = true };
  $('semo').innerHTML = EMOTES.map(([f, n]) => `<button type="button" class="em" aria-label="${n}" title="${n}">${f}</button>`).join('') + '<button type="button" id="schatb">Chat</button>'; $('schatb').onclick = openChat; [...$('semo').querySelectorAll('.em')].forEach((b, i) => { b.onclick = () => { x.audio(); send({ t: 'em', e: i }) } });
  function emote(n, e) { const mine = n === you()?.name, o = mine ? { sk: x.my } : others.get(n); if (!o || !EMOTES[e]) return; const box = mine ? party : o; box.pop?.(); const b = art.bubble(EMOTES[e][0]); o.sk.g.add(b); const pop = box.pop = () => { clearTimeout(t); o.sk.g.remove(b); b.material.map.dispose(); b.material.dispose(); box.pop = null }, t = setTimeout(pop, 2600); if (e === 0) { x.beep(349, 345, .3, 'sawtooth', .06); x.beep(440, 436, .3, 'sawtooth', .06) } }

  // ---------- the lobby ----------
  const say = t => { $('spmsg').textContent = t; msgT = t ? now() + 5000 : 0 }, seedOf = m => m.k === 'day' ? C.daySeed(m.day) : m.seed, pick = map => { if (s?.isHost) send({ t: 'pick', map }) };
  $('spday').onclick = () => pick({ k: 'day' }); $('sprnd').onclick = () => pick({ k: 'seed', seed: x.number() }); $('spseedf').onsubmit = e => { e.preventDefault(); const t = C.tidySeed($('spseed').value); if (t) pick({ k: 'seed', seed: t }); $('spseed').blur() }; $('spgo').onclick = () => { x.audio(); send({ t: 'open' }) }; $('spleave').onclick = () => act?.leave();
  $('spcopy').onclick = async () => { const b = $('spcopy'); try { await navigator.clipboard.writeText(act.url()); b.textContent = 'Copied!' } catch { b.textContent = s.code } setTimeout(() => { b.textContent = 'Copy link' }, 1600) };
  function loadout() { $('spicks').innerHTML = Object.entries(MOVES).map(([k, [n, sec, t]]) => `<button type="button" data-k="${k}" aria-pressed="${picks.includes(k)}">${n}</button>`).join(''); $('spickn').innerHTML = picks.map(k => `<b>${MOVES[k][0]}:</b> ${MOVES[k][2]}`).join('<br>') + '<br>You can always punch, or grab and throw.'; for (const b of $('spicks').children) b.onclick = () => { const k = b.dataset.k; if (picks.includes(k)) return; picks = [picks[1], k]; put('snow-picks', picks); $('smoves').innerHTML = ''; loadout() } }
  function paint() {
    if (!s) return; const l = s.players.filter(p => p.online), boss = s.players[s.host]?.name || 'the host', host = s.isHost; $('spcode').textContent = s.code; $('spkind').textContent = `${s.pub ? 'Public' : 'Private'} party, ${l.length} of 8 here`; $('swho').innerHTML = l.map(p => { const i = s.players.indexOf(p); return `<li style="--c:${COLORS[readLook(p.hue).color][1]}"><i></i>${esc(p.name)}${i === s.you ? ' (you)' : ''}${i === s.host ? '<small>host</small>' : ''}</li>` }).join('');
    if (x.M) x.about('spname', 'splv', 'spinfo'); $('sphost').hidden = $('spgo').hidden = !host; $('spday').setAttribute('aria-pressed', s.map.k === 'day'); if (document.activeElement !== $('spseed')) $('spseed').value = s.map.k === 'seed' ? s.map.seed : ''; $('spwait').hidden = host && l.length > 1; $('spwait').textContent = host ? 'Send your friends the code. You can also start alone to look around.' : `Waiting for ${boss} to start.`;
    root.classList.toggle('haschat', true); $('schatb').hidden = !s.chat; if (s.phase === 'lobby') $('schatf').hidden = !s.chat;
    if (s.phase === 'play') { const h = `${act.tag(s.game)}<b>${s.code}</b>|${host ? '<button type="button" data-a="stop">lobby</button>' : ''}<button type="button" data-a="leave">leave</button>`; if (h !== strip || !act.strip.querySelector('[data-a]')) { strip = h; const [a, b] = h.split('|'); act.strip.innerHTML = `<span>${a}</span><span>${b}</span>`; for (const e of act.strip.querySelectorAll('[data-a]')) e.onclick = () => e.dataset.a === 'stop' ? send({ t: 'stop' }) : confirm('Leave this party?') && act.leave() } }
    // the times, from the moment somebody is down
    const done = s.players.filter(p => p.time != null).sort((a, b) => a.time - b.time), left = l.filter(p => p.time == null), html = s.phase !== 'play' || !done.length || you()?.time == null && !x.c?.done ? '' : `<h2>${left.length ? 'Still racing' : you() === done[0] ? 'You win!' : esc(done[0].name) + ' wins!'}</h2><ol class="board">${done.map((p, i) => `<li class="${p === you() ? 'me' : ''}"><em>${i + 1}</em><span>${esc(p.name)}</span><b class="num">${x.clock(p.time)}</b></li>`).join('')}${left.map(p => `<li><em></em><span>${esc(p.name)}</span><small>skiing</small></li>`).join('')}</ol>${pays ? `<b class="coin num">+${pays.n}</b>` : ''}${host ? '<button type="button" class="go">Race again</button>' : left.length ? '' : `<small>${esc(boss)} picks what's next.</small>`}`;
    if (html !== results) { results = html; $('sres').innerHTML = html; $('sres').hidden = !html; const b = $('sres').querySelector('button'); if (b) b.onclick = () => send({ t: 'open' }) }
  }

  // ---------- what the room says ----------
  async function update(st, a) {
    if (!st) { if (!s) return; const was = s; s = null; act = null; runNo = -1; mapKey = ''; gone = 0; busy++; holding = holder = null; results = strip = ''; root.classList.remove('haschat', 'blind', 'dizzy', 'fast'); for (const o of [...others.values()]) lose(o); for (const b of balls) scene.remove(b.m); balls.length = 0; $('smoves').hidden = $('splace').hidden = true; $('sres').hidden = true; $('scount').textContent = ''; $('sfeed2').innerHTML = ''; x.clearDrops(); x.warn(''); x.live = false; x.show('menu'); return was && x.menuAgain() }
    const first = !s, was = s; s = st; act = a; act.show(); if (first) { x.live = false; x.clearGhosts(); loadout(); $('sfeed2').innerHTML = '' }
    if (you()) x.wear(root.dataset.s === 'shop' ? lookNo(wallet.look) : you().hue);
    const key = seedOf(s.map), mine = ++busy; if (key !== mapKey || !x.M) { mapKey = key; await x.busyLoad(key); if (!s) return } if (mine !== busy && (s !== st)) return;
    const names = new Set(); s.players.forEach((p, i) => { if (i === s.you || !p.online) return; names.add(p.name); other(p, i) }); for (const o of [...others.values()]) if (!names.has(o.name)) lose(o);
    if (s.phase === 'lobby') { if (first || was.phase !== 'lobby' || root.dataset.s === 'play') { runNo = -1; gone = 0; holding = holder = null; pays = null; root.classList.remove('blind', 'dizzy', 'fast'); x.standMen(); x.clearDrops(); x.warn(''); $('sres').hidden = true; results = ''; $('scount').textContent = ''; $('smoves').hidden = $('splace').hidden = true; for (const o of others.values()) { o.b = null; o.at = 0 } } x.ready(); if (root.dataset.s !== 'shop') x.show('party') }
    else {
      if (runNo !== s.run) { runNo = s.run; gone = 0; pays = null; holding = holder = null; results = ''; for (const k in cool) cool[k] = 0; for (const o of others.values()) { o.b = null; o.at = 0 } x.standMen(); x.ready(); x.begin(Infinity); $('scount').textContent = ''; x.toast('Waiting for everyone to load…', 3000); moves(); shut(); send({ t: 'here', n: s.run }) }
      if (s.go != null && gone !== s.run) { gone = s.run; x.ready(); x.begin(now() + s.go); const t = now() + Math.max(0, s.go); cool.punch = t + 1000; cool.grab = t + 2500; cool[0] = t + 5000; cool[1] = t + 8000 }
    }
    paint();
  }
  return party;
}
