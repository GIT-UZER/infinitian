// Snowdown: the game itself. Mountain and skiing: snowdown-core.js. Looks: snowdown-art.js. Outfits and coins: snowdown-gear.js. Parties, fighting and sabotage: snowdown-party.js.
import * as C from './snowdown-core.js?v=4';
import { makeArt, LOOK } from './snowdown-art.js?v=4';
import { makeTracks, makePuffs, makeStreaks } from './snowdown-snow.js?v=4';
import { COLORS, SETS, wallet, readLook, lookNo, pay } from './snowdown-gear.js?v=4';
import { makeParty } from './snowdown-party.js?v=4';
import { rudeName } from './names.js?v=1';
const $ = id => document.getElementById(id), get = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d } catch { return d } }, put = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)) } catch {} };
const LOCAL = /^(localhost|127\.0\.0\.1)$/.test(location.hostname), API = LOCAL ? 'http://localhost:8787' : 'https://deepcut-answers.logankao99.workers.dev';
const LITE = get('dc-lite', null) ?? (/\bCrOS\b/.test(navigator.userAgent) || navigator.deviceMemory <= 4 || navigator.hardwareConcurrency <= 2), still = matchMedia('(prefers-reduced-motion:reduce)').matches, TOUCH = matchMedia('(pointer:coarse)').matches;
const nyDay = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York' }).format(new Date()), esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const clock = (t, n = 2) => { const s = t / C.TPS, m = Math.floor(s / 60 + 1e-9), r = Math.floor((s - m * 60) * 10 ** n + 1e-6) / 10 ** n; return m + ':' + r.toFixed(n).padStart(n + 3, '0') }, clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const b64 = a => { const u = new Uint8Array(Int16Array.from(a).buffer); let s = ''; for (const b of u) s += String.fromCharCode(b); return btoa(s) }, un64 = s => { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return new Int16Array(u.buffer) };
const me = (() => { let v = get('hop-id', ''); if (!/^[a-z0-9]{12,40}$/.test(v)) { v = [...crypto.getRandomValues(new Uint8Array(12))].map(b => b.toString(16).padStart(2, '0')).join(''); put('hop-id', v) } return v })();   // the same random code as in Hopper
const root = $('game'), SQ = window.SQ ||= {}, wait = ms => new Promise(r => setTimeout(r, ms)), show = s => { root.dataset.s = s; document.body.classList.toggle('driving', s !== 'menu') };
if (TOUCH) root.classList.add('touch');
main().catch(e => { console.error(e); $('sbusy').hidden = false; $('sbusyt').innerHTML = (/WebGL/i.test(e.message) ? "This browser can't show 3D right now. Close some tabs, or try another browser." : "The game didn't load. Check your connection.") + '<br><br><button type="button" onclick="location.reload()">Try again</button>' });

async function main() {
  const THREE = await import('https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.min.js');
  const gl = new THREE.WebGLRenderer({ antialias: !LITE, powerPreference: 'high-performance' }), cam = new THREE.PerspectiveCamera(64, 1, .3, 1900), art = makeArt(THREE, LITE), scene = new THREE.Scene(); gl.domElement.className = 'gl'; root.prepend(gl.domElement);
  gl.domElement.addEventListener('webglcontextlost', e => { e.preventDefault(); $('sbusy').hidden = false; $('sbusyt').innerHTML = 'The 3D picture stopped. Your best time is saved.<br><br><button type="button" onclick="location.reload()">Try again</button>' });
  let ratio = Math.min(devicePixelRatio, LITE ? 1 : 2); const resize = () => { const w = root.clientWidth || 1, h = root.clientHeight || 1; gl.setPixelRatio(ratio); gl.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix() }; new ResizeObserver(resize).observe(root); resize();
  gl.toneMapping = THREE.NeutralToneMapping; gl.toneMappingExposure = 1; if (!LITE) { gl.shadowMap.enabled = true; gl.shadowMap.type = THREE.PCFSoftShadowMap } scene.fog = new THREE.Fog('#ffffff', 100, 700);
  const v3 = new THREE.Vector3(), m4 = new THREE.Matrix4(), tint = new THREE.Color();

  // ---------- the state of play ----------
  let M = null, mt = null, mode = 'daily', day = '', seed = '', c = null, prev = { x: 0, d: 0, y: 0 }, goAt = Infinity, live = false, log = [], counted = 9, run = 0, sent = false, T = 0, last = performance.now(), lag = 0, finishedAt = 0;
  const my = art.skier(lookNo(wallet.look)); scene.add(my.g); const pose = { v: 0 };

  function load(s) {
    if (M && M.seed === s) return; const old = mt; M = C.build(s); mt = art.mountain(M); if (old) { scene.remove(old.g); old.free() } scene.add(mt.g); const L = LOOK[M.theme]; snow.look(L); puffs.tint(L); scene.background = null; scene.fog.color.set(L.low); scene.fog.near = L.far * .14; scene.fog.far = L.far * (LITE ? .5 : 1.25); clearGhosts(); clearDrops(); clearSlides(); rail(); flakes(M.theme); ready();
  }
  // a big step, so the page gets to say it is busy first
  async function busyLoad(s, text) { if (M?.seed === s) return; $('sbusyt').textContent = text || 'Building the mountain…'; $('sbusy').hidden = false; await wait(30); load(s); gl.compile(scene, cam); $('sbusy').hidden = true }
  const LV = ['#43b85c', '#2f7bff', '#17122b'], about = (a, b, i) => { $(a).textContent = M.name; $(b).textContent = C.LEVELS[M.level]; $(b).style.setProperty('--lv', LV[M.level]); $(i).textContent = `${(M.len / 1000).toFixed(2)} km, ${M.drop} m down` + (M.slides.length ? ', avalanches' : '') };
  function ready() { c = C.newSkier(M, party?.on ? party.lane() : 0); prev = { ...c }; snapCam = true; live = false; goAt = Infinity; my.g.visible = true }

  // ---------- your own best runs, and other people's, as ghosts ----------
  const ghosts = new Map(), HUES = COLORS.map(l => l[1]), bests = () => get('snow-best', {});
  function saveBest(s, t, g, look) { const b = bests(), old = b[s]; if (old && old.t <= t) return false; delete b[s]; b[s] = { t, g, look }; const k = Object.keys(b); for (const x of k.slice(0, Math.max(0, k.length - 25))) delete b[x]; put('snow-best', b); return true }
  function addGhost(key, name, d, look, t) { dropGhost(key); const s = art.skier(look, .5), tag = art.label(name, '#ffffff'); s.g.add(tag); scene.add(s.g); ghosts.set(key, { s, tag, d, t, name }) }
  function dropGhost(key) { const g = ghosts.get(key); if (!g) return; scene.remove(g.s.g); g.s.free(); g.tag.material.map.dispose(); g.tag.material.dispose(); ghosts.delete(key) }
  const clearGhosts = () => { for (const k of [...ghosts.keys()]) dropGhost(k) };
  // where a saved run was at step t
  function sample(d, t, end) {
    const n = d.length / 5, l = n - 2, i = clamp(Math.floor(t / C.GHOST_EVERY), 0, l), span = i === l ? Math.max(1, end - l * C.GHOST_EVERY) : C.GHOST_EVERY, k = clamp((t - i * C.GHOST_EVERY) / span, 0, 1), a = i * 5, z = i > 0 && i < l, P = (o, s) => { const p1 = d[a + o], p2 = d[a + 5 + o]; if (!z || Math.abs(p2 - p1) > 1000) return (p1 + (p2 - p1) * k) / s; const p0 = d[a - 5 + o], p3 = d[a + 10 + o]; return .5 * (2 * p1 + (p2 - p0) * k + (2 * p0 - 5 * p1 + 4 * p2 - p3) * k * k + (3 * p1 - p0 - 3 * p2 + p3) * k * k * k) / s };
    const f = d[a + 4], sp = C.TPS / span; let y1 = d[a + 3], y2 = d[a + 8]; if (Math.abs(y2 - y1) > 3000) y1 = y2; const f1 = C.flipOf(f), turn = C.flipOf(d[a + 9]) - f1; return { flip: f & 1 || d[a + 9] & 1 ? f1 + Math.atan2(Math.sin(turn), Math.cos(turn)) * k : 0, x: P(0, 16), d: P(1, 16), y: P(2, 32), a: (y1 + (y2 - y1) * k) / 1000, air: f & 1, down: f & 2, tuck: f & 4, skid: f & 8 ? .6 : 0, st: (f >> 4 & 31) === 31 ? 0 : (f >> 4 & 31) / 15 - 1, reach: (f >> 4 & 31) === 31 ? 1 : 0, vx: (d[a + 5] - d[a]) / 16 * sp, vd: (d[a + 6] - d[a + 1]) / 16 * sp };
  }
  const slope = (x, d) => ({ gx: (C.height(M, x + .4, d) - C.height(M, x - .4, d)) / .8, gd: clamp((C.height(M, x, d + .4) - C.height(M, x, d - .4)) / .8, -1.2, 1.2) });
  function place(s, q, dt) { s.g.position.set(q.x, q.y + (q.air ? 0 : .02), -q.d); Object.assign(pose, { spin: 0, flip: 0, reach: 0, hold: 0, brake: false, wave: 0, grab: false }, q.air ? { gx: 0, gd: 0 } : slope(q.x, q.d), q, { v: Math.hypot(q.vx, q.vd), t: T }); s.pose(pose, dt) }

  // ---------- keys and touch ----------
  const held = new Set(), inp = { l: 0, r: 0, tuck: false, brake: false, jump: false, back: false, front: false, grab: false }, MAP = { KeyA: 'l', ArrowLeft: 'l', KeyD: 'r', ArrowRight: 'r', KeyW: 'tuck', ArrowUp: 'tuck', KeyS: 'brake', ArrowDown: 'brake', Space: 'jump', ShiftLeft: 'grab', ShiftRight: 'grab', KeyE: 'grab' }, press = new Map();
  const typing = () => /^(INPUT|TEXTAREA)$/.test(document.activeElement?.tagName);
  addEventListener('keydown', e => {
    if (typing() || document.body.classList.contains('menu') || Lobby_active()) return; const s = root.dataset.s; if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (s === 'play') { if (MAP[e.code]) { if (MAP[e.code] === 'jump' && !held.has(e.code)) tapped = true; held.add(e.code); sync(); e.preventDefault(); if (e.code === 'Space' && !e.repeat) party.wriggle() } if (e.repeat) return; if (e.code === 'KeyR' && !party.on) start(); else if (e.code === 'Escape' && !party.on) menu(); else party.key(e) }
    else if (s === 'end' && (e.code === 'KeyR' || e.code === 'Enter' && document.activeElement === root)) start(); else if (s === 'end' && e.code === 'Escape') menu(); else if (s === 'replay') { if (e.code === 'Space') { repPause(); e.preventDefault() } if (e.code === 'Escape') repStop() } else if (s === 'menu' && e.code === 'Enter' && (document.activeElement === root || document.activeElement === document.body)) $('splay').click();
  });
  addEventListener('keyup', e => { held.delete(e.code); sync() }); addEventListener('blur', () => { held.clear(); press.clear(); sync() });
  let tapped = false;   // a press counts even if it is over before the next frame, as it can be on a slow computer
  let freshW = true;   // W held since before the jump is a tuck; pressed again in the air it is a front flip
  function sync() { const on = k => [...held].some(x => MAP[x] === k) || [...press.values()].includes(k); inp.l = on('l') ? 1 : 0; inp.r = on('r') ? 1 : 0; inp.brake = on('brake'); inp.jump = on('jump'); inp.back = inp.brake; inp.grab = on('grab'); if (!on('tuck')) freshW = true; inp.front = freshW && on('tuck'); inp.tuck = on('tuck') || TOUCH && !inp.l && !inp.r && !inp.brake }
  for (const [id, k] of [['tl', 'l'], ['tr', 'r'], ['tb', 'brake'], ['tj', 'jump'], ['tg', 'grab']]) { const b = $(id); b.onpointerdown = e => { e.preventDefault(); b.setPointerCapture(e.pointerId); press.set(e.pointerId, k); if (k === 'jump') tapped = true; sync(); audio(); if (k === 'jump') party.wriggle() }; b.onpointerup = b.onpointercancel = b.onlostpointercapture = e => { press.delete(e.pointerId); sync() }; b.oncontextmenu = e => e.preventDefault() }
  const Lobby_active = () => typeof Lobby !== 'undefined' && Lobby.active;

  // ---------- sound: the skis hiss louder the faster you go ----------
  let au = null; function audio() { if (au) { au.x.resume?.(); return au } try { const x = new (window.AudioContext || window.webkitAudioContext)(), b = x.createBuffer(1, x.sampleRate * 2, x.sampleRate), a = b.getChannelData(0); for (let i = 0; i < a.length; i++) a[i] = Math.random() * 2 - 1; const loop = (type, f, q) => { const s = x.createBufferSource(), l = x.createBiquadFilter(), g = x.createGain(); s.buffer = b; s.loop = true; l.type = type; l.frequency.value = f; l.Q.value = q; g.gain.value = 0; s.connect(l).connect(g).connect(x.destination); s.start(); return { l, g } }; au = { x, b, wind: loop('bandpass', 500, .5), ski: loop('highpass', 2600, .4), rumble: loop('lowpass', 120, .8) } } catch {} return au }
  const beep = (f, f2, t, type = 'square', v = .06, at = 0) => { if (!au) return; const o = au.x.createOscillator(), g = au.x.createGain(), n = au.x.currentTime + at; o.type = type; o.frequency.setValueAtTime(f, n); o.frequency.exponentialRampToValueAtTime(Math.max(30, f2), n + t); g.gain.setValueAtTime(v, n); g.gain.exponentialRampToValueAtTime(.0001, n + t); o.connect(g).connect(au.x.destination); o.start(n); o.stop(n + t) };
  const thud = (f = 300, t = .2, v = .25) => { if (!au) return; const s = au.x.createBufferSource(), l = au.x.createBiquadFilter(), g = au.x.createGain(), n = au.x.currentTime; s.buffer = au.b; l.type = 'lowpass'; l.frequency.value = f; g.gain.setValueAtTime(v, n); g.gain.exponentialRampToValueAtTime(.0001, n + t); s.connect(l).connect(g).connect(au.x.destination); s.start(n, Math.random()); s.stop(n + t) };
  const hum = (v, on) => { if (!au) return; const n = au.x.currentTime, to = (p, x) => p.setTargetAtTime(x, n, .06); to(au.wind.g.gain, on ? Math.min(.09, v * v * .00009) : 0); to(au.wind.l.frequency, 300 + v * 22); to(au.ski.g.gain, on && !c.air && !c.down ? .012 + c.skid * .09 + Math.abs(c.st) * v * .0009 : 0); let r = 0; if (on) for (const s of c.slides) if (s.t < C.WARN + 500) r = Math.max(r, .5); to(au.rumble.g.gain, r) };

  // ---------- flying snow, and the tracks your skis leave ----------
  const puffs = makePuffs(THREE, LITE, scene, gl), puff = puffs.puff, moveBits = puffs.move, burst = (n, x, y, d, cs, v, up, l = .8, s = 1.4) => { for (let i = 0; i < (LITE ? n / 2 : n); i++) { const a = Math.random() * 6.283, r = Math.random() * v; puff(x, y, d, cs[Math.random() * cs.length | 0], Math.cos(a) * r, up * (.3 + Math.random()), Math.sin(a) * r, l * (.6 + Math.random() * .7), s * (.6 + Math.random())) } };
  const snow = makeTracks(THREE, LITE, scene), track = snow.trail(LITE ? 70 : 220), tracks = q => track.add(M, q), clearTracks = () => { track.clear(); party?.clearTracks() };
  const NF = LITE ? 260 : 900, fp = new Float32Array(NF * 3), fg = new THREE.BufferGeometry(); for (let i = 0; i < fp.length; i++) fp[i] = Math.random() * 60; fg.setAttribute('position', new THREE.BufferAttribute(fp, 3)); const fall = new THREE.Points(fg, new THREE.PointsMaterial({ color: '#ffffff', size: .17, transparent: true, opacity: .85, depthWrite: false })); fall.frustumCulled = false; scene.add(fall); let fallN = 1;
  function flakes(t) { fallN = t === 'storm' ? 1 : t === 'night' || t === 'candy' ? .35 : .12; fg.setDrawRange(0, Math.floor(NF * fallN)) }
  const wrap = (v, c) => ((v - c + 30) % 60 + 60) % 60 + c - 30; function moveFall(dt) { const p = cam.position, w = M.theme === 'storm' ? 9 : 1.5; for (let i = 0; i < NF * fallN * 3; i += 3) { fp[i] = wrap(fp[i] + w * dt, p.x); fp[i + 1] = wrap(fp[i + 1] - (4 + i % 5) * dt, p.y); fp[i + 2] = wrap(fp[i + 2], p.z) } fg.attributes.position.needsUpdate = true }

  let due = 0; function spray(q, v, deep, dt) {
    due += dt * (LITE ? 16 : 40) * deep * Math.min(1.5, v / 20) * (.16 + Math.abs(q.st || 0) * .8 + (q.skid || 0) * 2.4); for (; due > 1; due--) { const o = Math.sign(q.st || Math.random() - .5), hard = Math.abs(q.st || 0) * .8 + (q.skid || 0), a = q.a || 0, side = (Math.random() < .3 ? -o : o) * (1 + hard * 4.5) * Math.random(), u = (Math.random() - .5) * 1.1; puff(q.x + u * Math.cos(a) - q.vx * dt * Math.random(), q.y + .12, q.d - .5 - q.vd * dt * Math.random(), '#ffffff', q.vx * .45 - Math.cos(a) * side, .8 + Math.random() * (1.6 + hard * 2.6), q.vd * .45 + Math.sin(a) * side, .5 + Math.random() * .6, .9 + Math.random() * 1.1 + hard * .7) }
  }

  // ---------- avalanches: a wall of tumbling snow that crosses the piste ----------
  const slides = new Map(), NB = LITE ? 90 : 230, ballG = new THREE.IcosahedronGeometry(1, LITE ? 1 : 2), ballM = new THREE.MeshLambertMaterial({ color: '#f3f8ff', emissive: '#7f9cd0', emissiveIntensity: .25 });
  function clearSlides() { for (const s of slides.values()) { scene.remove(s.m); s.m.dispose() } slides.clear() }
  function moveSlides(l) {
    for (const s of l) { let o = slides.get(s.i); if (s.t < C.WARN * .5 || o?.off) continue; if (!o) { const m = new THREE.InstancedMesh(ballG, ballM, NB); m.frustumCulled = false; m.castShadow = !LITE; scene.add(m); slides.set(s.i, o = { m, b: Array.from({ length: NB }, () => ({ k: Math.random(), b: Math.random() ** 1.6, s: .6 + Math.random() * 1.5, r: Math.random() * 6 })) }) }
      const q = C.slideAt(M, s, s.t), W = q.w + 24, front = s.t <= C.WARN ? W + (C.WARN - s.t) / C.TPS * C.SWEEP * .25 : q.u, over = s.t - (C.WARN + (W + q.w * .3) / C.SWEEP * C.TPS + C.HOLD); if (over > 160) { scene.remove(o.m); o.m.dispose(); o.off = true; continue }
      o.b.forEach((b, i) => { const d = q.a + b.k * (q.b - q.a), u = front + b.b * (W + 6 - front), x = C.centre(M, d) + u * s.side, roll = s.t / C.TPS * (front > -q.w * .3 + .1 ? 6 : 0) + b.r, k = b.s * (over > 0 ? Math.max(0, 1 - over / 160) : 1), hop = front > -q.w * .3 + .1 ? Math.abs(Math.sin(roll)) * 1.1 : 0; m4.makeRotationZ(roll).scale(v3.set(k, k, k)); m4.setPosition(x, C.height(M, x, d) + k * .45 + hop, -d); o.m.setMatrixAt(i, m4) }); o.m.instanceMatrix.needsUpdate = true;
      if (Math.random() < .6 && over < 0 && s.t > C.WARN) { const d = q.a + Math.random() * 90, x = C.centre(M, d) + front * s.side; puff(x, C.height(M, x, d) + 1, d, '#ffffff', -s.side * 7, 4, 0, .9, 6, 4) } }
  }
  const drops = []; function clearDrops() { for (const o of drops) scene.remove(o.m); drops.length = 0 }
  function addDrop(o) { const T1 = C.THING[o.k]; Object.assign(o, { r: T1.r, h: T1.h, s: 1, a: 0, t: c.t, m: art.drop(o.k) }); const s = slope(o.x, o.d); o.m.position.set(o.x, C.height(M, o.x, o.d) + (o.k === 'ice' ? .07 : -.1), -o.d); if (o.k === 'ice') o.m.rotation.set(Math.atan(s.gd), 0, Math.atan(s.gx)); scene.add(o.m); drops.push(o); if (drops.length > 30) { const x = drops.shift(); x.gone = true; scene.remove(x.m) } }
  function takeDrop(i) { const k = drops.findIndex(o => o.i === i); if (k < 0) return; const [o] = drops.splice(k, 1); o.gone = true; scene.remove(o.m); burst(14, o.x, o.m.position.y + .8, o.d, o.k === 'ice' ? ['#8fe3ff', '#ffffff'] : ['#ffffff'], 5, 5) }

  // ---------- words on the screen ----------
  let toastT = 0; const toast = (t, ms = 1100) => { $('stoast').textContent = t; $('stoast').dataset.big = 0; $('stoast').classList.add('on'); toastT = performance.now() + ms };
  let warnT = 0; const warn = (t, ms) => { $('swarn').hidden = !t; $('swarn').textContent = t || ''; warnT = t ? performance.now() + ms : 0 };
  const feed = html => { const p = document.createElement('p'); p.innerHTML = html; $('sfeed').append(p); while ($('sfeed').children.length > 5) $('sfeed').firstChild.remove(); setTimeout(() => p.remove(), 6000) };
  const way = $('sway'), dots = new Map(); function rail() { way.innerHTML = ''; dots.clear() } const dot = (k, d, col, mine) => { let e = dots.get(k); if (!e) { e = document.createElement('i'); if (mine) e.className = 'me'; way.append(e); dots.set(k, e) } e.style.setProperty('--c', col); e.style.top = clamp(d / M.len, 0, 1) * 100 + '%'; e.seen = T };

  // ---------- skiing ----------
  function start() { if (party.on || !M) return; audio(); my.wear(lookNo(wallet.look)); ready(); begin(performance.now() + (get('snow-runs', 0) ? 1900 : 3000)) }
  function begin(at) { run++; log = []; sent = false; lag = 0; goAt = at; counted = 9; live = true; finishedAt = 0; clearDrops(); clearSlides(); clearTracks(); rail(); warn(''); $('sfeed').innerHTML = ''; $('sgap').textContent = ''; $('sres').hidden = true; $('scount').textContent = ''; show('play'); root.focus({ preventScroll: true }); const h = $('shint'); h.hidden = TOUCH || get('snow-runs', 0) > 3 || party.on; h.innerHTML = '<kbd>A</kbd><kbd>D</kbd> steer <kbd>W</kbd> tuck <kbd>S</kbd> brake <kbd>Space</kbd> jump (hold for higher)<br>In the air: <kbd>S</kbd> backflip <kbd>W</kbd> front flip <kbd>A</kbd><kbd>D</kbd> spin <kbd>E</kbd> grab'; for (const g of ghosts.values()) g.gate = 0 }
  function stepOnce() {
    prev.x = c.x; prev.d = c.d; prev.y = c.y; if (c.t % C.GHOST_EVERY === 0 && !c.done) C.snap(c, log); if (party.on) party.before(c); if (tapped) { tapped = false; c.jumped = false; inp.jump = true; setTimeout(sync) } C.step(M, c, SQ.bot ? C.bot(M, c, SQ.bot) : inp, drops); if (party.on) party.after(c);
    for (const e of c.ev) event(e); c.ev.length = 0;
  }
  const STRUCK = { punch: 'Punched!', throw: 'Thrown!', snow: 'Snowball in the face!', dizzy: 'Dizzy! Left is right', ice: 'Ice!', storm: 'Blizzard!' };
  // landing a trick: the more it was worth, the more happens
  const pop = (e, from, ms) => { if (!still) e.animate?.([{ transform: `scale(${from})` }, { transform: 'scale(.94)', offset: .6 }, { transform: 'scale(1)' }], { duration: ms, easing: 'cubic-bezier(.2,.9,.3,1)' }) };
  function stomp(a, y) {
    const big = clamp(a.p / 400, .15, 1), n = 2 + Math.round(big * 4); [523, 659, 784, 1047, 1319, 1568].slice(0, n).forEach((f, i) => beep(f, f * 1.02, .16, 'triangle', .08, i * .06)); thud(180, .2 + big * .25, .25 + big * .3); toast(`${a.rough ? 'Sketchy ' + a.name.toLowerCase() : a.name}! +${a.p}${a.combo > 1 ? ` (x${a.combo})` : ''}`, 1500 + big * 900); $('stoast').dataset.big = a.p >= 400 ? 2 : a.p >= 180 ? 1 : 0; pop($('stoast'), 1.5 + big, 380);
    const ring = Math.round((LITE ? 8 : 18) * (1 + big)); for (let i = 0; i < ring; i++) { const r = i / ring * 6.283, v = 4 + big * 6; puff(c.x + Math.sin(r) * .6, y + .15, c.d + Math.cos(r) * .6, '#ffffff', Math.sin(r) * v + c.vx * .75, 1.2 + big * 2, Math.cos(r) * v + c.vd * .75, .5 + big * .3, 1.3 + big) } burst(10 + Math.round(big * 34), c.x, y + .8, c.d, a.p >= 180 ? ['#ffe14d', '#ff9d2e', '#8fe3ff', '#ff6fae', '#ffffff'] : ['#ffe14d', '#ffffff'], 5 + big * 5, 4 + big * 4, .6 + big * .4, .38); shake = Math.max(shake, .25 + big * .5); kick = -5 - big * 7;
  }
  let shake = 0, kick = 0, zoom = 0; const streaks = makeStreaks(THREE, LITE, scene), behind = new THREE.Vector3(), HOT = ['#3fb4ff', '#2f8cff', '#ffc21f', '#ff6a2b', '#ff3f9a'];
  // in the air: ribbons from the ski tips, and a whoosh and a push of the camera each time a turn comes round
  function flair(q, dt) {
    const lv = q.air && !q.down ? (Math.abs(q.flip || 0) + Math.abs(q.spin || 0)) / 6.2832 : 0, whole = Math.floor(lv + .08); if (q.air && whole > flair.n) { thud(1500 + whole * 500, .22, .16); beep(330 * 1.26 ** whole, 660 * 1.26 ** whole, .13, 'triangle', .06); kick = 5 + whole * 2; pop($('strick'), 1.6, 260) } flair.n = q.air ? Math.max(whole, flair.n || 0) : 0; if (!q.air) flair.n = 0;
    zoom += ((lv > .05 || q.reach ? Math.min(1, .5 + lv * .3) : 0) - zoom) * (1 - Math.exp(-dt * 5)); kick *= Math.exp(-dt * 6); const v = Math.hypot(q.vx, q.vd) || 1; behind.set(-q.vx / v, 0, q.vd / v); streaks.move(my, lv > .06 ? Math.min(1, .7 + lv * .2) : 0, HOT[Math.min(4, Math.floor(lv + .35))], behind, dt);
  }
  function event([k, a, b]) {
    const y = c.y; if (k === 'jump') { if (inp.tuck) { freshW = false; inp.front = false } beep(260, 480, .12, 'triangle', .07); burst(6, c.x, y, c.d, ['#ffffff'], 2, 2, .5) } if (k === 'land' && a > 4) { thud(260, .16, .2); burst(Math.min(24, a * 2), c.x, y, c.d, ['#ffffff'], 4, 3); shake = Math.min(.5, a * .03) }
    if (k === 'crash') { thud(500, .35, .45); beep(220, 60, .35, 'sawtooth', .06); burst(34, c.x, y + .6, c.d, ['#ffffff', '#dfeaff'], 7, 6, 1.1, 2); shake = .7; toast(a === 'gap' ? 'Into the crevasse!' : a === 'flip' ? 'Landed on your head!' : 'Wipeout!') } if (k === 'boost') { beep(300, 900, .3, 'sawtooth', .05); shake = .2; burst(14, c.x, y + .3, c.d, ['#ffe14d', '#ff9d2e'], 3, 3) }
    if (k === 'gate') { beep(520 + Math.min(a, 10) * 50, 700 + Math.min(a, 10) * 60, .1, 'square', .045); if (a > 1) toast(`${a} gates`, 700) } if (k === 'miss') toast('Missed a gate', 700); if (k === 'trick') stomp(a, y); if (k === 'botch') { toast('Bad landing'); thud(350, .25, .3); burst(18, c.x, y, c.d, ['#ffffff'], 5, 4) }
    if (k === 'smash') { thud(700, .25, .35); burst(26, a.x, y + 1, a.d, ['#ffffff', '#ffffff', '#ff8a2b', '#e5383b'], 7, 6); hideMan(a) } if (k === 'slide') { warn(`Avalanche from the ${a.side > 0 ? 'right' : 'left'}! Get ${a.side > 0 ? 'left' : 'right'}!`, 2900); beep(700, 500, .25, 'square', .06); beep(700, 500, .25, 'square', .06, .35) } if (k === 'buried') { toast('Caught in the avalanche!'); shake = .8; thud(200, .6, .5) }
    if (k === 'struck') { toast(STRUCK[a] || 'Hit!'); thud(600, .25, .45); shake = .5; burst(18, c.x, y + 1, c.d, ['#ffffff'], 6, 5) } if (k === 'block') { toast('Blocked!'); beep(900, 1300, .15, 'triangle', .08) }
    if (k === 'done') { C.snap(c, log); finish() } party.event(k, a, b);
  }
  const hid = []; function hideMan(o) { for (const m of mt.g.children) if (m.isInstancedMesh) for (let i = 0; i < m.count; i++) { m.getMatrixAt(i, m4); if (Math.abs(m4.elements[12] - o.x) < .01 && Math.abs(m4.elements[14] + o.d) < .01) { hid.push([m, i, m4.clone()]); m.setMatrixAt(i, m4.makeScale(0, 0, 0)); m.instanceMatrix.needsUpdate = true; return } } }
  function standMen() { for (const [m, i, a] of hid) { m.setMatrixAt(i, a); m.instanceMatrix.needsUpdate = true } hid.length = 0 }

  let lastRun = null; function finish() {
    finishedAt = T; for (let i = 0; i < 3; i++) burst(26, c.x + (i - 1) * 4, c.y + 3, c.d + 1, HUES, 9, 9, 1.6, 1.6); [523, 659, 784, 1047].forEach((f, i) => beep(f, f, .2, 'square', .06, i * .1)); put('snow-runs', get('snow-runs', 0) + 1);
    const g = b64(log), look = my.look, old = bests()[M.seed], best = party.on ? false : saveBest(M.seed, c.t, g, look); lastRun = { d: Int16Array.from(log), t: c.t, look, name: 'You' }; const p = pay(c, nyDay(), best && !!old); if (party.on) return party.finish(c.t, p);
    $('sehead').textContent = M.name; $('sbig').textContent = clock(c.t); $('sesub').textContent = !old ? 'Your first time down this one.' : best ? `New best, by ${clock(old.t - c.t)}!` : `${clock(c.t - old.t)} behind your best of ${clock(old.t)}.`; $('sepay').innerHTML = `<b class="coin num">+${p.n}</b> <small class="quiet">${p.l.map(([n, k]) => `${n} ${k}`).join(', ')}</small>`; $('setrick').hidden = !c.tricks; $('setrick').textContent = `Tricks: ${c.score} points from ${c.tricks}. Best: ${c.best.toLowerCase()}, ${c.bestP}.`; $('serank').textContent = ''; $('sebox').hidden = mode !== 'daily';
    const mine = run; setTimeout(() => { if (run === mine && root.dataset.s === 'play') { show('end'); $('seagain').focus({ preventScroll: true }) } }, 1300); if (mode === 'daily') post(day, c.t, g, look);
  }

  // ---------- today's leaderboard ----------
  let board = null; async function ask(path, body) { for (let k = 0; ; k++) { try { const r = await fetch(API + path, body ? { method: 'POST', headers: { 'content-type': 'text/plain' }, body: JSON.stringify(body) } : {}); if (r.ok) return await r.json(); if (r.status < 500 || k) throw new Error(r.status) } catch (e) { if (k || /^\d+$/.test(e.message)) throw e } await wait(900) } }
  async function post(dy, t, g, look) { $('serank').textContent = 'Saving your time…'; try { const b = await ask('/ski', { v: C.BOARD, day: dy, id: me, name: get('dc-nick', '') || 'Skier', t, g, ks: String(look) }); board = { day: dy, ...b }; $('serank').textContent = b.rank ? `You're number ${b.rank} of ${b.count} today.` : ''; boards() } catch (e) { $('serank').textContent = e.message === '422' ? "The server couldn't check this run, so it isn't on the board." : "Couldn't reach the leaderboard. Your time is saved in this browser." } }
  async function fetchBoard() { const dy = day; try { const b = await ask(`/ski?v=${C.BOARD}&day=${dy}&id=${me}`); board = { day: dy, ...b }; boards(); const b0 = bests()[C.daySeed(dy)]; if (b0 && (!b.mine || b0.t < b.mine.t)) post(dy, b0.t, b0.g, b0.look) } catch { board = null; $('sboard').innerHTML = "<li><span>Can't reach the leaderboard right now.</span></li>" } }
  function boards() {
    const l = board?.top || [], html = l.length ? l.map(x => `<li class="${x.me ? 'me' : ''}"><em>${x.r}</em><span>${esc(x.name)}${x.me ? ' (you)' : ''}</span><b class="num">${clock(x.t)}</b><button type="button" data-g="${x.n}" aria-pressed="${ghosts.has('n' + x.n)}" title="Race this ghost">Ghost</button><button type="button" data-w="${x.n}" title="Watch this run">Watch</button></li>`).join('') : '<li><span>Nobody has finished yet. Be the first!</span></li>';
    for (const id of ['sboard', 'seboard']) { $(id).innerHTML = html; for (const b of $(id).querySelectorAll('button')) b.onclick = async () => { const n = b.dataset.g || b.dataset.w, k = 'n' + n; if (b.dataset.g && ghosts.has(k)) { dropGhost(k); return boards() } b.disabled = true; try { const r = await ask(`/ski/ghost?v=${C.BOARD}&day=${board.day}&n=${n}`), d = un64(r.g), look = +r.ks || 0; if (b.dataset.w) return replay({ d, t: r.t, look, name: r.name }); if (ghosts.size > 4) dropGhost([...ghosts.keys()].find(k => k !== 'me')); addGhost(k, r.name, d, look, r.t); boards() } catch { b.textContent = 'Not loaded' } b.disabled = false } }
  }

  // ---------- replays ----------
  let rep = null; const RV = [.5, 1, 2, 4];
  function replay(r) { if (!r || party.on) return; rep = { ...r, at: 0, v: 1, pause: false, back: root.dataset.s }; audio(); snapCam = true; clearTracks(); clearSlides(); standMen(); my.wear(r.look); $('srname').textContent = r.name; $('srbar').max = r.t; $('srv').textContent = '1×'; $('srp').textContent = 'Pause'; show('replay'); root.focus({ preventScroll: true }) }
  const repPause = () => { if (rep.at >= rep.t) { rep.at = 0; rep.pause = false; clearTracks() } else rep.pause = !rep.pause; $('srp').textContent = rep.pause ? 'Play' : 'Pause' }; $('srp').onclick = repPause; $('srv').onclick = () => { rep.v = RV[(RV.indexOf(rep.v) + 1) % RV.length]; $('srv').textContent = (rep.v === .5 ? '½' : rep.v) + '×' }; $('srbar').oninput = () => { rep.at = +$('srbar').value; snapCam = true; track.break(); $('srp').textContent = rep.pause ? 'Play' : 'Pause' };
  function repStop() { const b = rep.back; rep = null; my.wear(lookNo(wallet.look)); clearTracks(); snapCam = true; b === 'end' ? show('end') : menu() } $('srx').onclick = repStop;

  // ---------- the camera ----------
  const STAGE = 16; let snapCam = true, camA = 0, camV = 0; const eye = new THREE.Vector3(), look = new THREE.Vector3(), eyeTo = new THREE.Vector3();
  function follow(q, dt) {
    const v = Math.hypot(q.vx, q.vd), way = v > 2 ? Math.atan2(q.vx, Math.max(q.vd, .5)) : q.a || 0; if (snapCam) { camA = clamp(way, -1, 1); camV = v } camA += (clamp(way * .8, -1.1, 1.1) - camA) * (1 - Math.exp(-dt * 3.6)); camV += (v - camV) * (1 - Math.exp(-dt * 2.5)); const back = 6.6 + camV * .055 - zoom * 2, sx = Math.sin(camA), sd = Math.cos(camA), ex = q.x - sx * back, ed = q.d - sd * back, gy = C.height(M, ex, ed, true), up = q.air ? Math.max(0, q.y - C.height(M, q.x, q.d)) : 0, low = q.y - Math.min(up * .5, 1.1), y = Math.max(low + 3.7, gy + 2.2);
    eyeTo.set(ex, y, -ed); if (snapCam) eye.copy(eyeTo); else { eye.x = eyeTo.x; eye.z = eyeTo.z; eye.y += (eyeTo.y - eye.y) * (1 - Math.exp(-dt * 12)) } const fx = q.x + sx * 11, fd = q.d + sd * 11, fy = C.fall(M, fd); look.set(fx, (Math.max(fy, q.y - 9 + Math.min(up, 7)) + low) / 2 + 1.1, -fd); snapCam = false; shake = Math.max(0, shake - dt * 1.6); const s = still ? 0 : shake * shake * .5; cam.position.set(eye.x + (Math.random() - .5) * s, eye.y + (Math.random() - .5) * s, eye.z); cam.lookAt(look); if (!still) { cam.rotateZ(-(q.st || 0) * Math.min(.05, camV * .002)); if (q.dizzy) cam.rotateZ(Math.sin(T * 2.6) * .16) }
    const fov = 62 + Math.min(20, camV * .5) + (still ? 0 : kick) + (cam.aspect < .8 ? 10 : 0); if (Math.abs(cam.fov - fov) > .05) cam.fov = fov; cam.clearViewOffset(); cam.updateProjectionMatrix();
  }
  // on the menus: whoever is there turns round to face you, with the whole valley behind them
  function stage(n, close) { const w = root.clientWidth, h = root.clientHeight, wide = w > 720, pw = wide ? close || party.on ? 390 : 350 : 0, ph = wide ? 0 : h * (close || party.on ? .6 : .42), a = still ? .1 : Math.sin(T * .22) * .13, t = Math.tan(22 * Math.PI / 180), span = Math.max(2.6, n * 1.25 + 1.4), dist = close ? wide ? 6 : 9.5 : Math.max(8.5, span / (t * (w - pw) / h) * .62 + 3), x = C.centre(M, STAGE), y = C.height(M, x, STAGE), cx = x + Math.sin(a) * dist, cd = STAGE - Math.cos(a) * dist; cam.fov = 44; cam.position.set(cx, Math.max(y + (close ? 2.1 : 2.9), C.height(M, cx, cd) + 1.1), -cd); look.set(x, y + (close ? .9 : 1.5), -STAGE); cam.lookAt(look); cam.setViewOffset(w, h, -pw / 2, ph / 2, w, h); cam.updateProjectionMatrix() }

  // ---------- every frame ----------
  let slowF = 0, frames = 0; function frame(now) {
    requestAnimationFrame(frame); const dt = Math.min(.1, (now - last) / 1000); last = now; if (document.hidden || !M) return; T = now / 1000; const s = root.dataset.s; if (++frames > 60 && dt < .1) { slowF += dt > .027 ? 1 : -.6; slowF = Math.max(0, slowF); if (slowF > 90 && ratio > .7) { ratio = Math.max(.7, ratio * .8); slowF = 0; resize() } }
    let focus = c; if (toastT && now > toastT) { $('stoast').classList.remove('on'); toastT = 0 } if (warnT && now > warnT) warn('');
    if (s === 'play' || s === 'end') {
      if (live) {
        const left = goAt - now, n = Math.ceil(left / 1000); if (left > 0) { if (n !== counted && n <= 3) { counted = n; $('scount').textContent = n; beep(440, 440, .12, 'square', .06) } c.st += ((inp.r - inp.l) - c.st) * .1 } else {
          if (counted !== 0) { counted = 0; $('scount').textContent = 'GO!'; beep(880, 880, .35, 'square', .07); setTimeout(() => { if (counted === 0) $('scount').textContent = '' }, 700); if (inp.tuck) { c.vd = 5; c.flow = .15 } setTimeout(() => { $('shint').hidden = true }, 5000) }
          // after a pause (a hidden tab, a slow moment) the clock goes on from where it was
          if (-left - lag > 250) goAt += -left - lag - 1000 / 60; const until = now - goAt; while (lag < until) { stepOnce(); lag += 1000 / C.TPS; if (c.done && T - finishedAt > 6) { live = false; break } } }
      }
      const k = live && goAt < now ? clamp(1 - (lag - (now - goAt)) / (1000 / C.TPS), 0, 1) : 1, far = Math.hypot(c.x - prev.x, c.d - prev.d) > 3, q = { ...c, x: far ? c.x : prev.x + (c.x - prev.x) * k, d: far ? c.d : prev.d + (c.d - prev.d) * k, y: far ? c.y : prev.y + (c.y - prev.y) * k, tuck: c.tuck > .5, brake: inp.brake || c.done, reach: c.grabbing ? 1 : 0, wave: c.done ? 1 + Math.sin(T * 9) * .4 : 0, grab: c.held > 0, hold: party.hold || 0 }; focus = q; place(my, q, dt); flair(q, dt); my.g.visible = !(c.safe > 0 && !c.down && c.safe % 24 > 15); tracks(q);
      const v = C.speed(c); if (!c.air && !c.down && v > 4 && live) spray(q, v, c.on === 'powder' ? 1.8 : c.on === 'ice' ? .25 : 1, dt);
      if (c.flow > .98 && live && Math.random() < .4) puff(q.x, q.y + .5, q.d - .6, '#ffe14d', 0, 1, c.vd * .6, .4, .9, 0);
      hum(v, live && s === 'play'); hud(q, v); moveSlides(c.slides); follow(q, dt);
    } else if (s === 'replay') {
      if (!rep.pause) rep.at = Math.min(rep.t, rep.at + dt * C.TPS * rep.v); if (rep.at >= rep.t) $('srp').textContent = 'Again'; if (document.activeElement !== $('srbar') || !rep.pause) $('srbar').value = rep.at; const q = sample(rep.d, rep.at, rep.t); focus = q; place(my, q, dt); flair(q, rep.pause ? 0 : dt); my.g.visible = true; tracks(q); follow(q, dt); if (!rep.pause && !q.air && !q.down) spray(q, Math.hypot(q.vx, q.vd), 1, dt); hum(0, false);
    } else { hum(0, false); const n = party.on ? party.count : 1; const mx = c.x - C.centre(M, 0) + C.centre(M, STAGE); place(my, { x: mx, d: STAGE, y: C.height(M, mx, STAGE), a: Math.PI, st: Math.sin(T * 1.3) * .12, vx: 0, vd: 0, wave: 0 }, dt); my.g.visible = true; focus = { x: mx, d: STAGE, y: C.height(M, mx, STAGE) }; if (s === 'shop') { my.g.rotation.y = Math.PI + (still ? .5 : T * .7); my.g.position.x = C.centre(M, STAGE) } stage(s === 'shop' ? 1 : n, s === 'shop') }
    // ghosts ski beside you in a run, and are nowhere else
    for (const [k, g] of ghosts) { const on = (s === 'play' || s === 'end') && live && !party.on && c.t > 0; g.s.g.visible = on; if (!on) continue; const q = sample(g.d, Math.min(c.t, g.t), g.t); place(g.s, q, dt); g.s.mat.opacity = clamp(Math.hypot(q.x - c.x, q.d - c.d) / 14, .12, .6); dot(k, q.d, COLORS[readLook(g.s.look).color][1]) }
    party.frame(now, dt, s); moveBits(dt); moveFall(dt); if (s === 'end' || c.done || c.d > M.len - 200) mt.cheer(T);
    // whatever the haze hides completely isn't drawn
    if (frames % 12 === 0) for (const m of mt.g.children) { const b = m.isInstancedMesh ? m.boundingSphere : m.isMesh ? m.geometry.boundingSphere : null; if (b && m.frustumCulled) m.visible = b.center.distanceTo(cam.position) - b.radius < scene.fog.far }
    mt.tick(T, focus.d); mt.sky.position.copy(cam.position); mt.sun.position.set(focus.x, focus.y || 0, -focus.d).addScaledVector(mt.sunV, 95); mt.sun.target.position.set(focus.x, focus.y || 0, -focus.d - 12); gl.render(scene, cam);
  }
  let hudT = 0; function hud(q, v) {
    root.classList.toggle('blind', c.blind > 0); root.classList.toggle('dizzy', c.dizzy > 0); root.classList.toggle('fast', v > 29 && !still); $('sclock').textContent = clock(c.t); { const n = c.air > 12 && !c.down ? C.trickName(c.spin, c.flip, c.reach) : ''; if (n !== $('strick').textContent) $('strick').textContent = n; $('sscore').hidden = !c.score; $('sscore').firstChild.textContent = c.score; if (TOUCH) { $('tb').textContent = c.air > 6 ? 'Flip' : 'Brake'; $('tg').hidden = !c.air && ![...press.values()].includes('grab') } } if (T - hudT < .08) return; hudT = T; $('skm').textContent = Math.round(v * 3.6); $('sflow').firstChild.style.width = c.flow * 100 + '%'; $('sflow').classList.toggle('full', c.flow > .98); dot('*', q.d, COLORS[readLook(my.look).color][1], true); for (const [k, e] of dots) if (T - e.seen > 3) { e.remove(); dots.delete(k) }
    // how far ahead or behind the closest ghost you are, in seconds
    if (!party.on && ghosts.size && c.t > 120 && !c.done) { const g = ghosts.get('me') || [...ghosts.values()][0], n = g.d.length / 5; let i = g.gate || 0; while (i < n - 1 && g.d[i * 5 + 1] / 16 < c.d) i++; g.gate = i; const w = (c.t - i * C.GHOST_EVERY) / C.TPS, e = $('sgap'); e.textContent = (w > 0 ? '+' : '−') + Math.abs(w).toFixed(1) + (ghosts.size > 1 || !ghosts.has('me') ? ' ' + g.name : ''); e.className = w > 0 ? 'dn' : 'up' }
  }

  // ---------- menus ----------
  function menu() { if (party.on) return; live = false; standMen(); clearDrops(); clearSlides(); clearTracks(); root.classList.remove('blind', 'dizzy', 'fast'); ready(); my.wear(lookNo(wallet.look)); about('smname', 'smlv', 'sminfo'); $('sdaily').hidden = mode !== 'daily'; $('smbest').textContent = ''; $('stoday').setAttribute('aria-pressed', mode === 'daily'); $('sseed').value = mode === 'seed' ? seed : ''; const b = bests()[M.seed]; if (b) { $('smbest').textContent = `Your best: ${clock(b.t)}`; addGhost('me', 'Your best', un64(b.g), b.look, b.t) } show('menu'); boards() }
  async function go(m, s) { mode = m; if (m === 'daily') { day = LOCAL && new URLSearchParams(location.search).get('day') || nyDay(); s = C.daySeed(day); history.replaceState(null, '', location.pathname) } else { seed = s; history.replaceState(null, '', '?seed=' + encodeURIComponent(s)) } await busyLoad(s); if (party.on) return; menu(); if (m === 'daily') { $('sboard').innerHTML = '<li><span>Loading…</span></li>'; fetchBoard() } }
  const number = () => String(1 + Math.floor(Math.random() * 999999999));
  $('splay').onclick = () => { name(); standMen(); if (mode === 'daily' && day !== nyDay() && !new URLSearchParams(location.search).get('day')) return go('daily').then(start); start() }; $('stoday').onclick = () => go('daily'); $('srandom').onclick = () => go('seed', number()); $('sseedf').onsubmit = e => { e.preventDefault(); const t = C.tidySeed($('sseed').value); if (t) go('seed', t) };
  $('sagain').onclick = $('seagain').onclick = () => { standMen(); const b = bests()[M.seed]; if (b) addGhost('me', 'Your best', un64(b.g), b.look, b.t); start() }; $('squit').onclick = $('semenu').onclick = menu; $('sereplay').onclick = () => replay(lastRun);
  $('seshare').onclick = async () => { const u = new URL(location.pathname, location.href); if (mode === 'seed') u.searchParams.set('seed', M.seed); const text = `Snowdown: ${M.name} in ${clock(lastRun.t)}. Can you beat it? ${u}`, b = $('seshare'); try { if (TOUCH && navigator.share) await navigator.share({ text }); else { await navigator.clipboard.writeText(text); b.textContent = 'Copied!' } } catch { b.textContent = 'Not copied' } setTimeout(() => { b.textContent = 'Share' }, 1500) };
  const name = () => { const i = $('sname'), v = i.value.trim().slice(0, 14); if (v && rudeName(v)) { $('sbnote').textContent = "That name isn't allowed. Pick another one."; return } $('sbnote').textContent = 'Everyone can see your nickname, so skip your real name.'; if (v) put('dc-nick', v) }; $('sname').value = get('dc-nick', ''); $('sname').onchange = name;
  $('sfriends').onclick = () => { name(); if (typeof Lobby === 'undefined') { $('sbnote').textContent = "Parties didn't load. Reload the page to try again."; return } audio(); Lobby.open() };

  // ---------- outfits ----------
  let tab = 'hat', shopBack = 'menu', tryOn = null;
  function shop() { const own = wallet.look, l = tryOn || own; my.wear(lookNo(l)); $('scoins').textContent = wallet.coins; $('scolors').innerHTML = COLORS.map(([n, a], i) => `<button type="button" style="--c:${a}" aria-label="${n}" title="${n}" aria-pressed="${l.color === i}"></button>`).join(''); [...$('scolors').children].forEach((b, i) => { b.onclick = () => { if (tryOn) tryOn.color = i; wear({ ...own, color: i }) } }); for (const b of $('stabs').children) { b.setAttribute('aria-pressed', b.dataset.k === tab); b.onclick = () => { tab = b.dataset.k; tryOn = null; $('sshopn').textContent = ''; shop() } }
    const [, list] = SETS.find(s => s[0] === tab); $('sset').innerHTML = list.map(([n, cost], i) => { const has = wallet.owns(tab, i), on = l[tab] === i; return `<button type="button" aria-pressed="${on}">${n}<small${has ? '' : ' class="coin"'}>${has ? own[tab] === i ? 'Wearing' : 'Yours' : on ? `Buy for ${cost}` : cost}</small></button>` }).join('');
    [...$('sset').children].forEach((b, i) => { b.onclick = () => { $('sshopn').textContent = ''; if (wallet.owns(tab, i)) { tryOn = null; return wear({ ...own, [tab]: i }) } if (l[tab] === i) { if (wallet.buy(tab, i)) { tryOn = null; audio(); beep(700, 1200, .2, 'triangle', .08); return wear({ ...own, [tab]: i }) } $('sshopn').textContent = `You need ${list[i][1] - wallet.coins} more coins.`; return } tryOn = { ...own, [tab]: i }; $('sshopn').textContent = 'Just trying it on. Press it again to buy it.'; shop() } }) }
  function wear(l) { wallet.wear(l); party.wear(lookNo(l)); shop() }
  const openShop = () => { shopBack = root.dataset.s; tryOn = null; $('sshopn').textContent = ''; show('shop'); shop() }; $('soutfit').onclick = $('spout').onclick = openShop; $('sshopx').onclick = () => { my.wear(lookNo(wallet.look)); if (party.on) party.back(); else shopBack === 'menu' ? menu() : show(shopBack) };

  const party = makeParty({ THREE, C, art, scene, $, root, esc, get, put, clock, clamp, show, busyLoad, begin, ready, trail: () => snow.trail(LITE ? 30 : 90), addDrop, takeDrop, clearDrops, burst, puff, toast, warn, feed, beep, thud, audio, dot, place, slope, inp, my, wear: n => my.wear(n), number, about, TOUCH, get M() { return M }, get c() { return c }, get goAt() { return goAt }, get T() { return T }, get live() { return live }, set live(v) { live = v }, standMen, clearGhosts, menuAgain: () => go(mode, seed) });
  Object.assign(SQ, { party: party.update, live: party.moved, heard: party.heard, home: () => { if (!party.on && root.dataset.s !== 'menu') menu() } });
  if (LOCAL) window.SNOW = { C, party, get c() { return c }, get M() { return M }, get gl() { return gl }, get ratio() { return ratio }, start, replay, go };
  addEventListener('visibilitychange', () => { if (document.hidden) hum(0, false) });
  const sd = C.tidySeed(new URLSearchParams(location.search).get('seed') || ''), waiting = SQ.p; $('sbusyt').textContent = 'Building the mountain…'; if (waiting) { day = nyDay(); party.update(...waiting) } else await go(sd ? 'seed' : 'daily', sd); $('sbusy').hidden = true; requestAnimationFrame(frame);
}
