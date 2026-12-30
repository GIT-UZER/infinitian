// Island Hopper: everyone on today's map. This file holds the connection and the chat; hopper.js drives the cars it hears about.
import { rudeName, nickname } from './names.js?v=2';
import { tidyChat, chatTrouble, CHAT_MAX } from './chat.js?v=1';
const $ = id => document.getElementById(id), get = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d } catch { return d } }, put = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)) } catch {} };
const QUICK = ['Nice jump!', 'Good game!', 'So close!', 'Which way?', 'Follow me!', 'Wow!'];

// on: {moves(i, name, m), out(i), clear(), count(n), focus(), typing()}
export function makeLive(API, VER, on) {
  let ws = null, day = '', room = 1, tries = 0, timer = 0, beat = 0, me = 0, chat = false, quiet = false, pt = null; const names = new Map(), muted = new Set();
  const root = $('game'), feed = $('hcfeed'), box = $('hcbox'), inp = $('hcin'), note = $('hcnote');
  const live = {
    get on() { return !!me }, get chat() { return pt ? pt.chat : !!me && chat }, get typing() { return !box.hidden }, get n() { return names.size + (me ? 1 : 0) },
    // fewer pieces when it's busy, so the free plan lasts all day
    get every() { const n = live.n; return n <= 12 ? 1000 : n <= 30 ? 2000 : 3000 },
    join(d) { if (day === d) return; live.leave(); day = d; room = 1; tries = 0; open() },
    leave() { day = ''; drop(); feed.innerHTML = '' },
    send(m) { if (ws?.readyState === 1 && me) ws.send(JSON.stringify(m)) },
    // in a party, the same chat box talks to the party's room instead: name, whether chat is on, and how to send. null: back to today's map
    party(name, on, say) { if (!name) { if (pt) { pt = null; me = 0; muted.clear(); feed.innerHTML = ''; live.close(); count() } return } if (!pt) { live.leave(); muted.clear() } pt = { chat: on, say }; me = name; if (!on) live.close(); root.classList.toggle('live', on) },
    hear(m) { if (pt && !muted.has(m.i)) line(m) }, warn(t) { note.textContent = t; if (box.hidden) live.open(); note.textContent = t },
    name(name) { live.send({ t: 'hi', name }) },
    open() { if (!live.chat) return; hide(false); box.hidden = false; root.classList.add('chatting'); note.textContent = ''; feed.scrollTop = 1e6; on.typing(); inp.focus({ preventScroll: true }) },
    close() { if (box.hidden) return; box.hidden = true; root.classList.remove('chatting'); inp.blur(); on.focus() },
  };
  const count = () => { root.classList.toggle('live', live.chat); on.count(me ? live.n : 0) };
  function drop() { clearTimeout(timer); clearInterval(beat); const w = ws; ws = null; me = 0; names.clear(); live.close(); on.clear(); count(); try { w?.close(1000) } catch {} }
  const again = () => { if (!day) return; tries++; clearTimeout(timer); timer = setTimeout(open, Math.min(60e3, 2000 * 2 ** Math.min(5, tries)) * (.7 + Math.random() * .6)) };
  function open() {
    if (!day) return; if (document.hidden) { timer = setTimeout(open, 5000); return }
    let w; try { w = new WebSocket(`${API.replace(/^http/, 'ws')}/live/${day}?v=${VER(day)}&r=${room}`) } catch { return again() } ws = w; let full = false;
    w.onopen = () => { if (w === ws) w.send(JSON.stringify({ t: 'hi', name: nickname() })) };
    w.onclose = () => { if (w !== ws) return; drop(); if (full && room < 20) { room++; open() } else again() };
    w.onmessage = e => { if (w !== ws || e.data === 'pong') return; let m; try { m = JSON.parse(e.data) } catch { return }
      if (m.t === 'full') full = true;
      else if (m.t === 'all') { me = m.me; chat = m.chat; tries = 0; for (const [i, n] of m.p) names.set(i, n); clearInterval(beat); beat = setInterval(() => { if (ws?.readyState === 1) ws.send('ping') }, 45e3); count() }
      else if (m.t === 'in') { names.set(m.i, m.name); count() }
      else if (m.t === 'out') { names.delete(m.i); on.out(m.i); count() }
      else if (m.t === 'm') on.moves(m.i, names.get(m.i) || 'Driver', m);
      else if (m.t === 'c') { if (!muted.has(m.i)) line(m) }
      else if (m.t === 'no') note.textContent = m.x };
  }
  // ---------- chat ----------
  const hide = v => { quiet = v; root.classList.toggle('hushed', v); put('hop-hush', v) }; hide(get('hop-hush', false));
  function line(m) {   // text only, never markup
    const li = document.createElement('li'), b = document.createElement('button'), end = feed.scrollHeight - feed.scrollTop - feed.clientHeight < 40; b.type = 'button'; b.textContent = m.name; b.className = m.i === me ? 'me' : ''; li.dataset.i = m.i;
    if (m.i === me) b.disabled = true; else { b.title = 'Mute ' + m.name; b.setAttribute('aria-label', 'Mute ' + m.name); b.onclick = () => mute(m.i, m.name) }
    li.append(b, ' ' + m.x); feed.append(li); while (feed.children.length > 40) feed.firstChild.remove(); if (end || box.hidden) feed.scrollTop = 1e6; setTimeout(() => li.classList.add('old'), 9000);
  }
  function mute(i, name) { muted.add(i); for (const l of [...feed.children]) if (l.dataset.i === String(i)) l.remove(); note.textContent = `${name} is muted. `; const u = document.createElement('button'); u.type = 'button'; u.textContent = 'Undo'; u.onclick = () => { muted.delete(i); note.textContent = '' }; note.append(u) }
  const say = text => { const x = tidyChat(text); if (!x) return live.close(); const why = chatTrouble(x, rudeName); if (why) { note.textContent = why; return } pt ? pt.say(x) : live.send({ t: 'c', x }); inp.value = ''; live.close() };
  inp.maxLength = CHAT_MAX; $('hcf').onsubmit = e => { e.preventDefault(); say(inp.value) }; $('hcx').onclick = () => live.close(); $('hchide').onclick = () => { live.close(); hide(true) }; $('hchat').addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Escape') { e.preventDefault(); live.close() } });
  $('hcq').append(...QUICK.map(t => { const b = document.createElement('button'); b.type = 'button'; b.textContent = t; b.onclick = () => say(t); return b })); $('hchb').onclick = () => box.hidden ? live.open() : live.close();
  return live;
}
