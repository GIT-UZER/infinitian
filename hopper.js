// Hopper: the game itself. Map and car: hopper-core.js. Looks: hopper-art.js.
// Three ways to play: the daily map (with a leaderboard), any map from a seed or a player, and parties with friends (hopper-party.js), where the host picks the maps.
import * as C from './hopper-core.js?v=13';
import { makeArt, LOOK, lookOf } from './hopper-art.js?v=14';
import { rudeName, nickname } from './names.js?v=2';
import * as Club from './club.js?v=4';
import { makeLive } from './hopper-live.js?v=3';
import { makeParty, idOf } from './hopper-party.js?v=3';
import { carOf } from './hopper-cars.js?v=1';
import { makeShop, TRICK } from './hopper-shop.js?v=2';
import { makeLook } from './hopper-look.js?v=1';
import { makeControls } from './hopper-controls.js?v=2';
const $ = id => document.getElementById(id), get = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d } catch { return d } }, put = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)) } catch {} };
const API = /^(localhost|127\.0\.0\.1)$/.test(location.hostname) ? 'http://localhost:8787' : 'https://deepcut-answers.logankao99.workers.dev';
const LITE = get('dc-lite', null) ?? (/\bCrOS\b/.test(navigator.userAgent) || navigator.deviceMemory <= 4 || navigator.hardwareConcurrency <= 2), still = matchMedia('(prefers-reduced-motion:reduce)').matches;
const nyDay = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York' }).format(new Date()), esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const clock = (t, n = 2) => { const s = t / C.TPS, m = Math.floor(s / 60); return m + ':' + (s - m * 60).toFixed(n).padStart(n + 3, '0') }, clamp = (v, a, b) => Math.min(b, Math.max(a, v)), LOCAL = /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
// a pause that lets the page draw and answer clicks, without the wait a timer adds
const mc = new MessageChannel(), waits = []; mc.port1.onmessage = () => waits.shift()?.(); const tick = () => new Promise(r => { waits.push(r); mc.port2.postMessage(0) });
// a random code for this browser, so only you can improve your own time
const me = (() => { let v = get('hop-id', ''); if (!/^[a-z0-9]{12,40}$/.test(v)) { v = [...crypto.getRandomValues(new Uint8Array(12))].map(b => b.toString(16).padStart(2, '0')).join(''); put('hop-id', v) } return v })();
const b64 = a => { const u = new Uint8Array(Int16Array.from(a).buffer); let s = ''; for (const b of u) s += String.fromCharCode(b); return btoa(s) }, un64 = s => { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return new Int16Array(u.buffer) };
// the keys of a run, kept next to its ghost: [when it changed, what is held], as small numbers. 1 W, 2 S, 4 A, 8 D, 16 Q, 32 E, 64 jump, 128 drift; 256 it jumped, 512 it got a boost
const packKeys = l => { let s = '', was = 0; const put = v => { while (v > 127) { s += String.fromCharCode(v & 127 | 128); v >>= 7 } s += String.fromCharCode(v) }; for (const [t, m] of l) { put(t - was); put(m); was = t } return btoa(s) };
const readKeys = s => { const l = [], n = []; let v = 0, k = 0, t = 0; try { for (const c of atob(s || '')) { const b = c.charCodeAt(0); v |= (b & 127) << k; if (b & 128) k += 7; else { n.push(v); v = k = 0 } } } catch {} for (let i = 0; i + 1 < n.length; i += 2) l.push([t += n[i], n[i + 1]]); return l };
const runOf = (g, ks) => Object.assign(typeof g === 'string' ? un64(g) : Int16Array.from(g), { ks: ks || '' });

const q = new URLSearchParams(location.search), root = $('game'), HQ = window.HQ ||= {}, STOP = new Error('replaced');
const busy = t => { $('hbusy').hidden = !t; $('hbusyt').textContent = t || ''; $('hgo').disabled = !!t; $('hgo').innerHTML = t ? 'LOADING…' : '<svg width="24" height="26" viewBox="0 0 24 26" aria-hidden="true"><path d="M3 2.500v21a1.500 1.500 0 0 0 2.300 1.300l17-10.500a1.500 1.500 0 0 0 0-2.600l-17-10.500A1.500 1.500 0 0 0 3 2.500z" fill="currentColor"/></svg>Play' };
const fail = why => { busy(''); $('hgo').hidden = true; $('hbnote').textContent = why; if (!$('hagain')) { const b = document.createElement('button'); b.id = 'hagain'; b.className = 'big'; b.textContent = 'TRY AGAIN'; b.onclick = () => location.reload(); $('hgo').after(b) } };

main().catch(e => { console.error(e); fail(/WebGL/i.test(e.message) ? "This browser can't show 3D right now. Close some tabs, or try another browser." : "The game didn't load. Check your connection.") });

async function main() {
  busy('Loading the 3D parts…');
  const THREE = await import('https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.min.js');
  const gl = new THREE.WebGLRenderer({ antialias: !LITE, powerPreference: 'high-performance' }), cam = new THREE.PerspectiveCamera(62, 1, .25, 2400), art = makeArt(THREE, LITE);
  root.prepend(gl.domElement); gl.domElement.addEventListener('webglcontextlost', e => { e.preventDefault(); playing = false; show('menu'); fail('The 3D picture stopped. Your best time is saved.') });
  let ratio = Math.min(devicePixelRatio, LITE ? 1 : 2), shadows = !LITE, range = LITE ? 48 : 85;
  const resize = () => { const w = root.clientWidth || 1, h = root.clientHeight || 1; gl.setPixelRatio(ratio); gl.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix() }; new ResizeObserver(resize).observe(root); resize();
  gl.toneMapping = THREE.ACESFilmicToneMapping; gl.toneMappingExposure = 1.12; if (shadows) { gl.shadowMap.enabled = true; gl.shadowMap.type = THREE.PCFSoftShadowMap }
  const looks = makeLook(THREE, gl, LITE), matte = looks.wrap(art.matte(), 'land'), solid = looks.wrap(art.matte(), 'prop'), leafy = looks.wrap(art.matte(), 'leaf'), gloss = looks.wrap(art.paint(), 'car'), LEAFY = new Set(['oak', 'pine', 'palm', 'giant', 'bush', 'grass', 'flowers', 'lavender', 'fern', 'reeds', 'leaves', 'cactus']), roadM = o => looks.wrap(art.matte(o), 'land'), SUN = new THREE.Vector3(-.5, .8, -.42).normalize(), UP = new THREE.Vector3(0, 1, 0), m4 = new THREE.Matrix4(), q4 = new THREE.Quaternion(), v3 = new THREE.Vector3(), s3 = new THREE.Vector3(), tint = new THREE.Color(), lean = new THREE.Euler(), KEEP = new Set([matte, solid, leafy, gloss]);

  // ---------- the jeep, the ghosts and the other players: made once and moved from map to map ----------
  const keep = o => { o.traverse(x => { x.userData.keep = true }); return o };
  const glow = new THREE.MeshBasicMaterial({ vertexColors: true }), WH = [[-1.02, -1.42], [1.02, -1.42], [-1.02, 1.42], [1.02, 1.42]];
  // the hull leans and dips on its springs, while the wheels stay where the ground is
  const jeep = new THREE.Group(), hull = new THREE.Group(), body = new THREE.Mesh(new THREE.BufferGeometry(), gloss), lampM = new THREE.Mesh(new THREE.BufferGeometry(), glow), ringG = new THREE.Group(); body.castShadow = body.receiveShadow = true; jeep.add(hull); hull.add(body, lampM, ringG); ringG.add(new THREE.Mesh(art.join(art.ring()), solid));
  const rg = art.ringGlow(), coreM = new THREE.MeshBasicMaterial({ color: '#7fe6ff', side: THREE.DoubleSide }), haloM = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true, fog: false }); ringG.add(new THREE.Mesh(rg.core, coreM), new THREE.Mesh(rg.halo, haloM));
  // the jump comes out of the ring: a jet of light that shoots down from it and stretches as the car lifts off
  const jetG = new THREE.CylinderGeometry(.5, 1.05, 1, 20, 1, true).translate(0, -.5, 0), jetC = new Float32Array(jetG.attributes.position.count * 4); for (let i = 0; i < jetC.length / 4; i++) { const k = jetG.attributes.position.getY(i) > -.5 ? 1 : 0; jetC.set([.02 + .1 * k, .5 + .3 * k, 1, k * .95 + .05], i * 4) } jetG.setAttribute('color', new THREE.BufferAttribute(jetC, 4));
  const jetM = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true, fog: false }), jet = new THREE.Mesh(jetG, jetM); jet.position.y = -.46; jet.scale.y = .01; ringG.add(jet);
  const springGeo = art.join(art.spring()), springs = WH.map(([x, z]) => { const m = new THREE.Mesh(springGeo, solid); m.position.set(x * .74, -.1, z); jeep.add(m); return m });
  const LEAN = { p: 0, r: 0, y: 0, vp: 0, vr: 0, vy: 0, a: 0, was: 0, lit: 1 };
  // the ring of light left on the ground by a jump, and streaks of wind at speed
  const pop1 = new THREE.Mesh(new THREE.RingGeometry(.72, 1, 28).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#19b4ff', transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true })); let popT = 0; const JET = .55;
  const NW = LITE ? 16 : 34, windP = new Float32Array(NW * 6), windG = new THREE.BufferGeometry(), windM = new THREE.LineBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0, depthWrite: false, fog: false }), wind = new THREE.LineSegments(windG, windM), WS = Array.from({ length: NW }, () => ({ d: Math.random() * 46 - 8, a: Math.random() * 6.283, r: 3.4 + Math.random() * 7 })); windG.setAttribute('position', new THREE.BufferAttribute(windP, 3)); wind.frustumCulled = false;
  const wheels = WH.map(([x, z]) => { const h = new THREE.Group(), w = new THREE.Mesh(new THREE.BufferGeometry(), gloss); w.castShadow = true; h.add(w); h.position.set(x, -.67, z); jeep.add(h); return { h, w } });
  // which car it is, and its paint. The driving never changes with it
  function dress(n) { const c = carOf(n), swap = (m, parts) => { m.geometry.dispose(); m.geometry = art.join(parts) }; swap(body, art.cars.body(n)); swap(lampM, art.cars.lamps(n)); const g = art.join(art.cars.wheel(n)); wheels[0].w.geometry.dispose(); for (const { w } of wheels) w.geometry = g; ringG.position.y = c.ring; for (const m of springs) m.visible = !!c.spring; keep(jeep) }
  const blob = new THREE.Mesh(new THREE.PlaneGeometry(3.7, 5.8).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: (() => { const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = c.height = 64; const r = g.createRadialGradient(32, 32, 6, 32, 32, 32); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(.55, 'rgba(255,255,255,.72)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c) })(), color: '#120d20', transparent: true, opacity: .3, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }));
  const label = (text, color) => { const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = 256; c.height = 56; g.font = "700 34px 'Pixelify Sans',sans-serif"; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 8; g.lineJoin = 'round'; g.strokeStyle = '#1b1430'; g.strokeText(text, 128, 28, 240); g.fillStyle = color; g.fillText(text, 128, 28, 240); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: false, fog: false })); s.scale.set(4.2, .92, 1); s.position.y = 2.9; return s };
  const HUES = ['#4fc3ff', '#ffd23c', '#b98aff', '#7ee081', '#ff8ac2', '#ff9a4a', '#6ff0e0'], ghosts = new Map(), others = new Map(); let ghostGeo = null;
  const twin = (name, color, op) => { if (!ghostGeo) { const parts = [...art.jeep('#ffffff', '#dddddd')]; for (const [x, z] of WH) for (const p of art.wheel()) { p.g.translate(x, -.67, z); parts.push(p) } ghostGeo = art.join(parts) }
    const g = new THREE.Group(), m = new THREE.Mesh(ghostGeo, new THREE.MeshLambertMaterial({ color, vertexColors: true, transparent: op < 1, opacity: op })); g.add(m, label(name, color)); keep(g); scene?.add(g); return { g, m, color, name } };
  const undo = o => { scene?.remove(o.g); o.m.material.dispose(); o.g.children[1].material.map.dispose(); o.g.children[1].material.dispose() };
  function addGhost(key, name, data, color) { if (ghosts.has(key)) return; color ||= HUES.find(h => ![...ghosts.values()].some(g => g.color === h)) || HUES[0]; ghosts.set(key, { ...twin(name, color, .5), d: data, n: data.length / 5 }) }
  function dropGhost(key) { const g = ghosts.get(key); if (!g) return; undo(g); ghosts.delete(key) }
  const sb = v => (v & 255) << 24 >> 24, qa = new THREE.Quaternion(), qb = new THREE.Quaternion(), readQ = (d, i, q) => q.set(sb(d[i + 3]) / 127, sb(d[i + 3] >> 8) / 127, sb(d[i + 4]) / 127, sb(d[i + 4] >> 8) / 127).normalize();
  const along = (g, d, a, k) => { g.g.position.set((d[a] + (d[a + 5] - d[a]) * k) / 16, (d[a + 1] + (d[a + 6] - d[a + 1]) * k) / 64, (d[a + 2] + (d[a + 7] - d[a + 2]) * k) / 16); g.m.quaternion.slerpQuaternions(readQ(d, a, qa), readQ(d, a + 5, qb), k) };
  const moveGhosts = t => { for (const g of ghosts.values()) { const f = clamp(t / C.GHOST_EVERY, 0, g.n - 1.001), i = Math.floor(f), k = f - i, a = i * 5, d = g.d; along(g, d, a, k); const near = g.g.position.distanceTo(jeep.position); g.m.material.opacity = clamp(near / 14, .16, .55); g.g.visible = near > (root.dataset.s === 'menu' ? 9 : 1.2) } };
  // the other players in a party, about three times a second; shown one step behind, so they glide
  function heard(name, d) { if (!pty.on || building || root.dataset.s !== 'play') return; let o = others.get(name); const now = performance.now(), hue = pty.hueOf(name); if (o && o.hue !== hue) { undo(o); others.delete(name); o = null } if (!o) { o = { ...pty.jeep(name, hue), a: d, b: d, ta: now - 200, tb: now }; scene.add(o.g); others.set(name, o) } else { o.a = o.b; o.b = d; o.ta = o.tb; o.tb = now } }
  const moveOthers = now => { for (const [k, o] of others) { if (now - o.tb > 7000) { undo(o); others.delete(k); continue } const f = clamp((now - o.tb) / Math.max(60, Math.min(600, o.tb - o.ta)), 0, 1.15), { a, b } = o, p = i => a[i] + (b[i] - a[i]) * f; if (Math.hypot(b[0] - a[0], b[2] - a[2]) > 30) o.g.position.set(b[0], b[1], b[2]); else o.g.position.set(p(0), p(1), p(2)); o.m.quaternion.slerpQuaternions(qa.set(a[3], a[4], a[5], a[6]), qb.set(b[3], b[4], b[5], b[6]), Math.min(1, f)); const near = o.g.position.distanceTo(jeep.position); o.m.material.opacity = clamp(near / 9, .22, 1); o.g.visible = near > 1.5 } };

  // ---------- everyone else on today's map, live ----------
  // A drive arrives in pieces of a ghost, a second or more at a time, and plays a moment behind, so it glides on any connection. Nobody can bump into anybody.
  const peers = new Map(), MAXP = LITE ? 6 : 16; let runNo = 0, sentTo = 0, sentAt = 0, chose = 0;
  const gone = o => { if (o.g) { undo(o); o.g = null } };
  const live = makeLive(API, C.BOARD, {
    moves(i, name, m) {
      let d; try { d = un64(m.d) } catch { return } if (d.length % 5) return; const now = performance.now(); let o = peers.get(i); if (!o) peers.set(i, o = { color: HUES[i % HUES.length], r: null });
      if (o.name !== name) { gone(o); o.name = name } if (o.r !== m.r || m.s > o.s + o.d.length / 5 || m.s < o.s) { o.r = m.r; o.s = m.s; o.d = []; o.p = m.s; o.lead = 0; o.end = '' }   // a new try, or a piece went missing
      const from = o.s + o.d.length / 5 - m.s; for (let k = Math.max(0, from) * 5; k < d.length; k++) o.d.push(d[k]); if (m.e) o.end = m.e; o.at = now;
      const old = Math.floor(o.p) - o.s - 20; if (old > 100) { o.d.splice(0, old * 5); o.s += old } if (o.d.length > 4000) { o.d = o.d.slice(-1000); o.s = m.s + d.length / 5 - 200; o.p = Math.max(o.p, o.s) }
    },
    out(i) { const o = peers.get(i); if (o) gone(o); peers.delete(i) }, clear() { for (const o of peers.values()) gone(o); peers.clear() },
    count(n) { $('hlive').hidden = n < 2; $('hlive').textContent = `${n} here now` }, focus() { root.focus({ preventScroll: true }) }, typing() { keys.clear(); letGo() },
  });
  function movePeers(now, dt) {
    if (!peers.size) return; const show = root.dataset.s !== 'replay';
    for (const [i, o] of peers) {
      const n = o.d.length / 5, last = o.s + n - 1; if (now - o.at > 9000 || o.fin && now - o.fin > 2500 && o.end) { gone(o); peers.delete(i); continue }
      // hold the last known place when a piece is late, and hurry a little when too far behind
      o.p = Math.min(last, Math.max(o.s, o.p + dt * 10 * (last - o.p > live.every / 100 + 14 ? 1.3 : last - o.p < 3 && !o.end ? .7 : 1))); if (o.p >= last && o.end) { if (!o.fin) { o.fin = now; if (o.g?.visible) o.end === 'wet' ? burst(20, o.g.position.x, .3, o.g.position.z, ['#ffffff', L.sea[1]], 7, 9, .9, 1.2, 22) : burst(30, o.g.position.x, o.g.position.y + 2, o.g.position.z, HUES, 9, 9, 1.6, .8, 12) } } else o.fin = 0;
      const a = Math.floor(o.p - o.s) * 5; o.x = o.d[a] / 16; o.z = o.d[a + 2] / 16; o.far = Math.hypot(o.x - pos.x, o.z - pos.z);
    }
    if (now - chose > 400) { chose = now; let k = 0; for (const o of [...peers.values()].sort((a, b) => a.far - b.far)) o.pick = k++ < MAXP; for (const o of peers.values()) if (!o.pick) gone(o); const o = [...peers.values()].find(o => o.pick && !o.g); if (o) Object.assign(o, twin(o.name, o.color, .5)) }
    for (const o of peers.values()) if (o.g) { const f = clamp(o.p - o.s, 0, o.d.length / 5 - 1.001), i = Math.max(0, Math.floor(f)); if (o.d.length > 5) along(o, o.d, i * 5, f - i); const near = o.g.position.distanceTo(jeep.position); o.m.material.opacity = clamp(near / 12, .18, .95); o.g.visible = show && near > 1.6 && !(o.fin && o.end === 'wet') }
  }
  function tellLive(now, e) {   // only while driving, and only when somebody is there to see it
    if (mode !== 'daily' || !live.on || live.n < 2) return; if (!e && now - sentAt < live.every) return; const n = log.length / 5; if (n <= sentTo && !e) return;
    sentAt = now; const s = Math.max(sentTo, n - 40); live.send({ t: 'm', r: runNo, s, d: b64(log.slice(s * 5)), ...(e ? { e } : {}) }); sentTo = n;
  }

  // ---------- replays: any finished drive, seen again ----------
  let rep = null, lastRun = null; const RS = [.5, 1, 1.5, 2, 4], keyEls = [...document.querySelectorAll('#hrkeys kbd')], times = v => (v === .5 ? '½' : v) + '×';
  // A run is ten rounded snapshots a second. Drawn as they are, the jeep jolts at every one, so first take out the rounding (never moving a point further than it was rounded),
  // then run one curve through them all whose speed and turning never change suddenly
  const ROUND = [1 / 32, 1 / 128, 1 / 32, 1 / 254, 1 / 254, 1 / 254, 1 / 254];
  function curves(d) {
    const n = d.length / 5, m = n - 1, ch = ROUND.map(() => new Float64Array(n));   // the last snapshot is the finish, less than a full step after the one before
    for (let i = 0; i < n; i++) { const a = i * 5; ch[0][i] = d[a] / 16; ch[1][i] = d[a + 1] / 64; ch[2][i] = d[a + 2] / 16; readQ(d, a, qa); if (i && qa.x * ch[3][i - 1] + qa.y * ch[4][i - 1] + qa.z * ch[5][i - 1] + qa.w * ch[6][i - 1] < 0) qa.set(-qa.x, -qa.y, -qa.z, -qa.w); ch[3][i] = qa.x; ch[4][i] = qa.y; ch[5][i] = qa.z; ch[6][i] = qa.w }
    return ch.map((y, c) => {
      const x = y.slice(), g = new Float64Array(n), b = new Float64Array(n), u = new Float64Array(n), h = ROUND[c];
      for (let k = 0; k < 80; k++) { g.fill(0); for (let i = 0; i < m - 3; i++) { const e = x[i + 3] - 3 * x[i + 2] + 3 * x[i + 1] - x[i]; g[i] -= e; g[i + 1] += 3 * e; g[i + 2] -= 3 * e; g[i + 3] += e } for (let i = 1; i < m; i++) x[i] = clamp(x[i] - g[i] / 40, y[i] - h, y[i] + h) }
      for (let i = 1; i < m - 1; i++) { const p = .5 * b[i - 1] + 2; b[i] = -.5 / p; u[i] = (3 * (x[i + 1] - 2 * x[i] + x[i - 1]) - .5 * u[i - 1]) / p } b[m - 1] = 0; for (let i = m - 2; i >= 0; i--) b[i] = b[i] * b[i + 1] + u[i];
      return { x, b };
    });
  }
  const repAt = t => {
    const E = C.GHOST_EVERY, l = rep.d.length / 5 - 2, i = Math.min(l, Math.floor(t / E)), end = i === l, span = end ? Math.max(1, rep.t1 - l * E) : E, k = clamp((t - i * E) / span, 0, 1), a = 1 - k, s = C.TPS / span;
    const on = ({ x, b }) => { const p = x[i], q = x[i + 1]; if (end) { const v = (p - x[i - 1] + b[i - 1] / 6) * span / E, w = q - p; return [p + k * (v + k * (2 * w - 2 * v + k * (v - w))), v + k * (4 * (w - v) + k * 3 * (v - w))] } return [a * p + k * q + ((a * a * a - a) * b[i] + (k * k * k - k) * b[i + 1]) / 6, q - p + ((1 - 3 * a * a) * b[i] + (3 * k * k - 1) * b[i + 1]) / 6] };
    const [x, y, z, qx, qy, qz, qw] = rep.c.map(on); qb.set(qx[0], qy[0], qz[0], qw[0]).normalize(); return { x: x[0], y: y[0], z: z[0], vx: x[1] * s, vy: y[1] * s, vz: z[1] * s, qx: qb.x, qy: qb.y, qz: qb.z, qw: qb.w };
  };
  function replay(d, t, name) {
    if (building || race || !scene || d.length < 10) return; const back = root.dataset.s; audio(); au?.x.resume?.(); live.close(); standAll(); const sp = get('hop-rv', 1.5); rep = { d, c: curves(d), ks: readKeys(d.ks), ki: -1, km: -1, trail: 0, t1: t, t: 0, v: RS.includes(sp) ? sp : 1.5, pause: false, name, back, car, ended: false }; car = C.newCar(M); prev = car; snapCam = true; camYaw = P.yaw; $('hrname').textContent = name; $('hrbar').max = t; $('hrv').textContent = times(rep.v); $('hrkeys').classList.toggle('none', !rep.ks.length); show('replay'); repBtn(); root.focus({ preventScroll: true });
  }
  const repBtn = () => { const b = $('hrp'), w = rep.t >= rep.t1 ? 'Watch again' : rep.pause ? 'Play' : 'Pause'; b.dataset.k = w === 'Pause' ? 'pause' : w === 'Play' ? 'play' : 'again'; b.setAttribute('aria-label', w) };
  const repSeek = t => { t = clamp(t, 0, rep.t1); if (t < rep.t) standAll(); if (Math.abs(t - rep.t) > 60) snapCam = true; rep.t = t; rep.ki = -1; while (rep.ks[rep.ki + 1]?.[0] <= t) rep.ki++; if (t < rep.t1) rep.ended = false; repBtn() };
  const repPause = () => { if (rep.t >= rep.t1) { repSeek(0); rep.pause = false } else rep.pause = !rep.pause; repBtn() }, repSpeed = () => { rep.v = RS[(RS.indexOf(rep.v) + 1) % RS.length]; put('hop-rv', rep.v); $('hrv').textContent = times(rep.v) };
  function repStop() { const r = rep; if (!r) return; rep = null; car = r.car; prev = { ...car }; standAll(); snapCam = true; if (r.back === 'end') show('end'); else menu() }
  function repStep(dt) {
    const go = rep.pause || rep.t >= rep.t1 ? 0 : dt * C.TPS * rep.v; rep.t = Math.min(rep.t1, rep.t + go); const c = repAt(rep.t), g = C.groundAt(M, c.x, c.y, c.z).y, yaw = Math.atan2(2 * (c.qx * c.qz + c.qy * c.qw), 1 - 2 * (c.qx * c.qx + c.qy * c.qy)); Object.assign(car, c, { t: rep.t });
    const v = Math.hypot(c.vx, c.vz), loop = (M.loops || []).findIndex(l => { const x = c.x - l.x, z = c.z - l.z, f = -(x * l.s + z * l.c); return c.y > l.y + 1.6 && f > -l.R * .6 && f < l.R + l.g * .6 && Math.abs(x * l.c - z * l.s) < 6 }) + 1, up = !!loop || c.y - g < 1.25; car.rl = loop; car.on = up ? 4 : 0; car.can = up; car.comp.fill(up ? .13 : 0); let w = yaw - (rep.yaw ?? yaw); w -= Math.round(w / 6.2832) * 6.2832; rep.yaw = yaw; if (go) { car.steer += (clamp(-w / (go / C.TPS) * 2.2 / Math.max(4, v), -1, 1) - car.steer) * Math.min(1, dt * 8); car.spin += v * go / C.TPS / .5; knock() } else car.vx = car.vy = car.vz = 0;
    // jumps, boosts and dust, as in the drive itself; then the keys. A quick tap stays lit long enough to see
    let ev = 0; while (rep.ks[rep.ki + 1]?.[0] <= rep.t) ev |= rep.ks[++rep.ki][1]; if (go) { if (ev & 256) fxJump(); if (ev & 512) fxZip(); rep.trail += go; if (rep.trail > (LITE ? 16 : 7)) { rep.trail = 0; car.surf = C.groundAt(M, car.x, car.y, car.z).s ?? car.surf; fxTrail() } }
    let km = rep.ks[rep.ki]?.[1] || 0; for (let i = rep.ki; i > 0 && rep.ks[i][0] > rep.t - 16 * rep.v; i--) km |= rep.ks[i - 1][1]; inp.gas = (km & 1) - (km >> 1 & 1); km &= 255; if (km !== rep.km) { rep.km = km; keyEls.forEach(e => e.classList.toggle('on', !!(km & +e.dataset.b))) }
    if (!rep.drag) $('hrbar').value = rep.t; if (rep.t >= rep.t1 && !rep.ended) { rep.ended = true; repBtn(); burst(60, car.x, car.y + 3, car.z, HUES, 12, 12, 2.2, .9, 12) }
  }

  // ---------- dust, splashes and confetti ----------
  const NP = LITE ? 60 : 160, bits = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(.3, 0), new THREE.MeshBasicMaterial(), NP), PT = Array.from({ length: NP }, () => ({ l: 0 })); bits.frustumCulled = false; bits.setColorAt(0, tint.set('#fff')); let pi = 0;
  const puff = (x, y, z, c, vx, vy, vz, l, s, g = 0) => { const p = PT[pi]; Object.assign(p, { x, y, z, vx, vy, vz, l, t: l, s, g }); bits.setColorAt(pi, tint.set(c)); bits.instanceColor.needsUpdate = true; pi = (pi + 1) % NP };
  const burst = (n, x, y, z, cs, sp, up, l, s, g) => { for (let i = 0; i < (LITE ? n / 2 : n); i++) { const a = Math.random() * 6.283, v = Math.random() * sp; puff(x, y, z, cs[Math.random() * cs.length | 0], Math.cos(a) * v, up * (.4 + Math.random() * .8), Math.sin(a) * v, l * (.6 + Math.random() * .6), s * (.6 + Math.random()), g) } };
  const moveBits = dt => { for (let i = 0; i < NP; i++) { const p = PT[i]; if (p.l > 0) { p.l -= dt; p.vy -= p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt } const s = p.l > 0 ? p.s * Math.min(1, p.l / p.t * 1.6) : 0; bits.setMatrixAt(i, m4.makeScale(s, s, s).setPosition(p.x || 0, p.y || -50, p.z || 0)) } bits.instanceMatrix.needsUpdate = true };
  for (const o of [jeep, blob, bits, pop1, wind]) keep(o);

  // ---------- rocks, barrels, fences and signs don't stop you: they fly out of the way, and stand again after a restart ----------
  const FLY = Array.from({ length: LITE ? 8 : 16 }, () => { const m = new THREE.Mesh(new THREE.BufferGeometry(), matte); m.visible = false; m.castShadow = shadows; keep(m); return { m, l: 0, v: new THREE.Vector3(), ax: new THREE.Vector3(), w: 0 } }), down1 = [], NOWHERE = new Float32Array(16); let fi = 0;
  const lay = (o, a) => { o.mat.set(a, o.i * 16); lx = 1e9 };
  const standAll = () => { for (const [o, a] of down1) { o.gone = false; lay(o, a) } down1.length = 0; for (const f of FLY) { f.l = 0; f.m.visible = false } };
  function knock() {
    if (!M.loose) return; const cx = Math.floor(car.x / 12), cz = Math.floor(car.z / 12), fx = -2 * (car.qx * car.qz + car.qy * car.qw), fz = -(1 - 2 * (car.qx * car.qx + car.qy * car.qy)), v = Math.hypot(car.vx, car.vz);
    for (let a = cx - 1; a <= cx + 1; a++) for (let b = cz - 1; b <= cz + 1; b++) for (const o of M.loose.get(a * 4096 + b) || []) {
      if (o.gone || !o.im) continue; const dx = o.x - car.x, dz = o.z - car.z, w = o.k === 'fence' ? 1.3 : o.k === 'rock' ? .9 : .45, al = dx * fx + dz * fz, ac = dx * fz - dz * fx; if (Math.abs(al) > 2.1 + w || Math.abs(ac) > 1.15 + w || car.y - 1 > o.y + (o.k === 'rock' || o.k === 'stump' || o.k === 'fence' ? 1.1 : 2.6) * o.s || car.y < o.y - 2) continue;
      const was = o.mat.slice(o.i * 16, o.i * 16 + 16), f = FLY[fi = (fi + 1) % FLY.length], side = Math.sign(ac) || 1, up = 3 + Math.min(8, v * .28); o.gone = true; down1.push([o, was]); lay(o, NOWHERE);
      m4.fromArray(was).decompose(f.m.position, f.m.quaternion, f.m.scale); f.m.geometry = o.im.geometry; f.m.visible = true; f.l = 1.5; f.y = o.y; f.s = f.m.scale.x; f.v.set(car.vx * 1.05 + fz * side * (2 + v * .16), up, car.vz * 1.05 - fx * side * (2 + v * .16)); f.ax.set(fz, .25 * side, -fx).normalize(); f.w = -(3 + v * .22); whoosh(700, .12, .14); shake = Math.max(shake, .07); burst(5, o.x, o.y + .5, o.z, [DUST[car.surf]], 4, 2, .5, .7, 4) }
  }
  const moveFly = dt => { for (const f of FLY) { if (f.l <= 0) continue; f.l -= dt; if (f.l <= 0) { f.m.visible = false; continue } f.v.y -= 20 * dt; f.m.position.addScaledVector(f.v, dt); const g = C.height(M, f.m.position.x, f.m.position.z); if (f.m.position.y < g && g > 0 && f.v.y < 0) { f.m.position.y = g; f.v.y *= -.35; f.v.x *= .6; f.v.z *= .6; f.w *= .6 } f.m.quaternion.premultiply(qa.setFromAxisAngle(f.ax, f.w * dt)); f.m.scale.setScalar(f.s * Math.min(1, f.l / .35)) } };

  // ---------- a map: built in small steps, so a slow computer never freezes ----------
  let warm = null, lavas = null, P, M, L, scene = null, sky, sea, sun, beam, mills = [], sets = [], land = [], DUST = [], pic = null, mode = 'daily', spec = null, key = '', jobs = 0, building = false, day = LOCAL && q.get('day') || nyDay(), level = 'n', best = null, race = null;
  const SMALL = new Set(['grass', 'flowers', 'lavender', 'mushroom', 'pebbles', 'bones', 'stump', 'leaves', 'fern', 'shell', 'reeds', 'bush', 'shard']), BIG = new Set(['wall', 'bastion', 'post', 'arch', 'keep', 'pyramid', 'obelisk', 'giant', 'barn', 'mill', 'light', 'tower', 'house0', 'house1', 'house2', 'house3', 'boat', 'searock']), CELL = 20;
  // a seed somebody typed: Inky drives it out of sight first, and if it can't be finished the number gets another stir. Seeds from the list are known to be good
  async function proven(sp, run, ok, tell) {
    if (sp.six) { if (sp.v6 !== undefined) return C.seeded6(sp.seed, sp.v6, sp.level === 'p' ? 'p' : ''); tell('Turning your seed into a map…'); let first = null; for (let v = 0; v < 20; v++) { const P = C.seeded6(sp.seed, v), m = await run(C.build(P)); P.built = m; first ||= P; if (m.messy) continue; const d = await run(C.driving(m, m.routes[0], C.TPS * 200, 3)); if (d.done) { sp.v6 = v; return P } } sp.v6 = 0; return first }
    if (sp.v5 === undefined) { const k = C.known5(sp.seed, sp.level); if (k >= 0) sp.v5 = k }
    if (sp.v5 !== undefined) return C.seeded(sp.seed, sp.lv ?? sp.level, sp.w, sp.v5);
    tell('Turning your seed into a map…'); let first = null; for (let v = 0; v < 8; v++) { const P = C.seeded(sp.seed, sp.level, sp.w, v), m = await run(C.build(P)); if (!ok()) throw STOP; P.built = m; first ||= P; if (m.messy) continue; const d = await run(C.driving(m, m.routes[0], C.TPS * 200, 3)); if (d.done) { sp.v5 = v; return P } } sp.v5 = 0; return first;
  }
  // the slow half of a map, without drawing it: a party makes the map the host picked while everyone is still in the lobby. The last one is kept
  let pre = null; const slices = ok => { let t0 = performance.now(); const rest = async () => { if (performance.now() - t0 > 9) { await tick(); if (!ok()) throw STOP; t0 = performance.now() } }; return { rest, run: async g => { let r; do { r = g.next(); await rest() } while (!r.done); return r.value } } };
  function ahead(sp) { if (pre?.k === sp.k) return pre.made; const mine = pre = { k: sp.k }, ok = () => pre === mine; mine.made = (async () => { const { run } = slices(ok), p = sp.d ? C.custom(sp.d) : sp.level ? await proven(sp, run, ok, () => {}) : C.daily(sp.day), m = p.built || await run(C.build(p)), T = await run(art.tones(m)), pc = await run(art.picture(m, T, LITE ? 400 : 640)); return { p, m, T, pc } })().catch(e => { if (e !== STOP) console.error(e); if (ok()) pre = null; return null }); return mine.made }
  async function world(sp) {
    const job = ++jobs, name = 'Building the islands…'; building = true; playing = false; race = null; rep = null; lastRun = null; live.leave(); keys.clear(); busy(name); $('hpic').classList.add('wait');
    const ok = () => job === jobs, { rest, run } = slices(ok), early = sp.k ? await ahead(sp) : null; if (!ok()) throw STOP;
    const B = sp.v === 3 ? await old() : C, p = early ? early.p : sp.seed !== undefined ? await proven(sp, run, ok, busy) : sp.d ? C.custom(sp.d) : sp.level ? (B === C ? C.numbered(sp.level, sp.no, sp.w) : B.plan(sp.no, 0, sp.level)) : C.daily(sp.day), l = p.G ? lookOf(p) : LOOK[p.biome]; if (job !== jobs) throw STOP;
    const m = early?.m || p.built || await run(B.build(p)), T = early?.T || await run(art.tones(m)), pc = early?.pc || await run(art.picture(m, T, LITE ? 400 : 640)); preview(m, pc); busy('Painting the islands…');
    const sc = new THREE.Scene(); sc.fog = new THREE.Fog(l.fog, 140, LITE ? 620 : 1250); sc.background = new THREE.Color(l.fog); sc.add(new THREE.HemisphereLight('#cfe2f5', l.g[0], 1.4)); const sn = new THREE.DirectionalLight(l.sun, 3.2); sc.add(sn, sn.target);
    if (!LITE) { sn.castShadow = shadows; sn.shadow.mapSize.set(2048, 2048); Object.assign(sn.shadow.camera, { left: -60, right: 60, top: 60, bottom: -60, near: 1, far: 220 }); sn.shadow.bias = -.0008; sn.shadow.normalBias = .12 }
    const sk = art.sky(m), se = looks.sea(m, lookOf(m), C.STEP), st = [], by = {}, themes = m.themes || [p.biome], shapes = themes.map(w => art.props(w, p.season)), hot = m.themes && art.pools(m); sc.add(sk, se); if (hot) sc.add(hot); await rest(); await run(art.ground(m, sc, matte, T, roadM));
    // things on the ground: every kind is one shape drawn many times, and only those near you
    for (const o of m.props) { const k = (o.k === 'house' ? 'house' + (o.v * 4 | 0) : o.k) + (o.b ? '|' + o.b : ''); (by[k] ||= []).push(o) }
    for (const id in by) {
      const [k, bi = 0] = id.split('|'), list = by[id], small = SMALL.has(k), big = BIG.has(k), cell = o => Math.floor(o.x / CELL) * 8192 + Math.floor(o.z / CELL); if (!big || LITE) list.sort((a, b) => cell(a) - cell(b));
      const n = list.length, mat = new Float32Array(n * 16), col = new Float32Array(n * 3), cells = [];
      for (let i = 0; i < n; i++) { const o = list[i]; if (i % 200 === 199) await rest(); m4.compose(v3.set(o.x, o.y - (small ? .03 : .1), o.z), o.tilt ? q4.setFromEuler(lean.set(o.tilt, o.yaw, 0, 'YXZ')) : q4.setFromAxisAngle(UP, o.yaw), s3.setScalar(o.s)).toArray(mat, i * 16); const b = .9 + o.v * .16; tint.setRGB(b * (p.biome === 'autumn' && k === 'oak' ? .95 + o.v * .2 : 1), b, b * .98); tint.toArray(col, i * 3); if (C.LOOSE.has(k)) o.i = i; const c = cell(o); if (!cells.length || cells.at(-1).c !== c) cells.push({ c, x: (Math.floor(o.x / CELL) + .5) * CELL, z: (Math.floor(o.z / CELL) + .5) * CELL, i, n: 1 }); else cells.at(-1).n++ }
      const im = new THREE.InstancedMesh(art.join(shapes[bi][k]), LEAFY.has(k) ? leafy : solid, n); im.instanceMatrix.array.set(mat); im.instanceColor = new THREE.InstancedBufferAttribute(col.slice(), 3); im.frustumCulled = false; im.castShadow = shadows && !small; im.receiveShadow = shadows && big; sc.add(im); if (C.LOOSE.has(k)) for (const o of list) { o.im = im; o.mat = mat }
      if (!big || LITE) { im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); im.instanceColor.setUsage(THREE.DynamicDrawUsage); st.push({ im, mat, col, cells, small, far: () => small ? range : big ? 520 : range * 2.6 }) }
      await rest();
    }
    const put3 = geo => { const o = new THREE.Mesh(geo, solid); o.castShadow = o.receiveShadow = shadows; const g = new THREE.Group(); g.add(o); sc.add(g); return g }, dg = art.decks(m); if (dg) put3(dg); await rest();
    const [ga, gb] = m.gates || [{ w: 6.1 }, { w: 5.6 }], sg = put3(art.join([...art.checks(9.4, 2, .16), ...(m.gates ? art.gate('#f2efe6', ga.w) : [])])); sg.position.set(-Math.sin(p.yaw) * 3.4, C.height(m, -Math.sin(p.yaw) * 3.4, -Math.cos(p.yaw) * 3.4) + .02, -Math.cos(p.yaw) * 3.4); sg.rotation.y = p.yaw;
    const goal = put3(art.join([...art.gate('#ff6a4a', gb.w), ...art.checks(11, 5, .16)])); goal.position.set(m.goal.x, m.goal.y + .05, m.goal.z); goal.rotation.y = p.isl[p.main - 1].a;
    const bm = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.2, 260, 16, 1, true), new THREE.MeshBasicMaterial({ color: '#fff3a0', transparent: true, opacity: .3, side: THREE.DoubleSide, forceSinglePass: true, depthWrite: false, fog: false })); bm.position.set(m.goal.x, m.goal.y + 128, m.goal.z); sc.add(bm);
    const ring = new THREE.Mesh(new THREE.RingGeometry(C.GOAL_R - .5, C.GOAL_R, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ffe066', transparent: true, opacity: .9, depthWrite: false })); ring.position.set(m.goal.x, m.goal.y + .35, m.goal.z); sc.add(ring);
    const ml = [...(by.mill || []), ...(by['mill|1'] || [])].map(o => { const g = new THREE.Mesh(art.join(art.sails()), solid); g.position.set(o.x + Math.sin(o.yaw) * 2.2 * o.s, o.y + 7.4 * o.s, o.z + Math.cos(o.yaw) * 2.2 * o.s); g.rotation.set(0, o.yaw, 0, 'YXZ'); g.scale.setScalar(o.s); sc.add(g); return g });
    const clouds = new THREE.InstancedMesh(art.join(art.cloud()), new THREE.MeshLambertMaterial({ color: '#ffffff', emissive: l.fog, emissiveIntensity: .5, transparent: true, opacity: .82, fog: false }), 22); { const rr = C.mulberry(p.seed); for (let i = 0; i < 22; i++) { const a = i / 22 * 6.283 + rr(), d = 420 + rr() * 700; clouds.setMatrixAt(i, m4.compose(v3.set(Math.cos(a) * d + m.goal.x / 2, 210 + rr() * 170, Math.sin(a) * d + m.goal.z / 2), q4.setFromAxisAngle(UP, rr() * 6), s3.set(1.6 + rr() * 2.6, .9 + rr(), 1.4 + rr() * 2))) } } clouds.frustumCulled = false; sc.add(clouds); await rest();
    // the old map goes, the new one takes its place
    for (const k of [...ghosts.keys()]) dropGhost(k); for (const o of others.values()) undo(o); others.clear(); if (scene) { const old = scene; for (const o of [jeep, blob, bits, pop1, wind, warm.g]) old.remove(o); old.traverse(o => { if (o.userData.keep) return; o.geometry?.dispose(); if (o.isInstancedMesh) o.dispose(); if (o.material && !KEEP.has(o.material)) { o.material.uniforms?.map?.value?.dispose(); o.material.dispose() } if (o.isLight) o.shadow?.map?.dispose() }) }
    down1.length = 0; for (const f of FLY) f.m.visible = false; P = p; M = m; L = l; scene = sc; looks.dress(l); sc.add(...FLY.map(f => f.m)); sky = sk; sea = se; lavas = hot; sun = sn; beam = bm; mills = ml; sets = st; pic = pc; land = LITE ? sc.children.filter(o => o.userData.land) : []; DUST = [L.g[0], L.sand[0], L.road, '#c9c4d2', '#e4f8ff', L.mud[0], '#d9b27c']; for (const t of PT) t.l = 0; sc.add(pop1, wind, jeep, blob, bits); document.body.dataset.biome = p.biome;
    spec = sp; mode = sp.k ? 'party' : sp.d ? 'made' : sp.level ? 'random' : sp.old ? 'old' : 'daily'; key = sp.six ? '6-' + sp.seed.toLowerCase() : sp.seed !== undefined ? '5' + sp.level + sp.seed.toLowerCase() + '-' + sp.w : (sp.level || '') + (sp.no ?? sp.day) + (sp.w ? '-' + sp.w : ''); car = C.newCar(M); prev = { ...car }; started = false; lx = 1e9; camYaw = P.yaw; snapCam = true; smallMap(); dataOf.clear();
    // ready the card for the new shapes off to one side, where the browser can
    warm ||= twin('Inky', '#4fc3ff', .5); sc.add(warm.g); await tick();
    if (gl.compileAsync) await Promise.race([gl.compileAsync(sc, cam).catch(() => {}), new Promise(r => setTimeout(r, 4000))]); if (job !== jobs) throw STOP;
    // draw the start line once, ghost and all, while the loading sign is still up: the first drawing is the slow one
    sc.add(warm.g); warm.g.visible = true; const wy = C.height(m, 0, 0); warm.g.position.set(-Math.sin(P.yaw) * -8, wy + 1.4, -Math.cos(P.yaw) * -8); jeep.position.set(0, wy + 1.4, 0); jeep.visible = true; bits.count = NP; gather(0, 0); cam.position.set(-Math.sin(P.yaw) * 10, wy + 6, -Math.cos(P.yaw) * 10); cam.lookAt(0, wy + 2, 0); cam.updateMatrixWorld(); sky.position.copy(cam.position); sea.position.set(cam.position.x, 0, cam.position.z);
    await tick(); if (job !== jobs) throw STOP; looks.mirror(sc, cam, sea); gl.render(sc, cam); gl.getContext().flush(); await tick(); await tick(); if (job !== jobs) throw STOP; warm.g.visible = false;
    building = false; $('hpic').classList.remove('wait'); busy('');
  }
  let lx = 1e9, lz = 1e9;
  const gather = (x, z) => { if (Math.hypot(x - lx, z - lz) < 9) return; lx = x; lz = z; for (const m of land) { const c = m.geometry.boundingSphere.center; m.visible = Math.hypot(c.x - x, c.z - z) < 660 }
    for (const s of sets) { const R = s.far() + CELL * .7; let n = 0; for (const c of s.cells) { const dx = c.x - x, dz = c.z - z; if (dx * dx + dz * dz > R * R) continue; s.im.instanceMatrix.array.set(s.mat.subarray(c.i * 16, (c.i + c.n) * 16), n * 16); s.im.instanceColor.array.set(s.col.subarray(c.i * 3, (c.i + c.n) * 3), n * 3); n += c.n }
      s.im.count = n; s.im.visible = n > 0; for (const [a, w] of [[s.im.instanceMatrix, 16], [s.im.instanceColor, 3]]) { a.clearUpdateRanges(); a.addUpdateRange(0, Math.max(1, n) * w); a.needsUpdate = true } } };

  // ---------- sound: made from tones, nothing to download ----------
  let au = null, mute = get('dc-mute', false); const vol = () => opt.set.vol / 100;
  const audio = () => { if (au || mute) return au; try { const x = new AudioContext(), out = x.createGain(); out.gain.value = .5 * vol(); out.connect(x.destination); const e = x.createOscillator(), e2 = x.createOscillator(), f = x.createBiquadFilter(), g = x.createGain(); e.type = 'sawtooth'; e2.type = 'square'; f.type = 'lowpass'; f.frequency.value = 400; g.gain.value = 0; e.connect(f); e2.connect(f); f.connect(g).connect(out); e.start(); e2.start(); const nb = x.createBuffer(1, x.sampleRate, x.sampleRate), d = nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; const ns = x.createBufferSource(), nf = x.createBiquadFilter(), ng = x.createGain(); ns.buffer = nb; ns.loop = true; nf.type = 'bandpass'; nf.frequency.value = 900; ng.gain.value = 0; ns.connect(nf).connect(ng).connect(out); ns.start(); au = { x, out, e, e2, f, g, nf, ng, nb } } catch {} return au };
  const beep = (f0, f1, d, type = 'square', v = .12, at = 0) => { if (!au || mute) return; const t = au.x.currentTime + at, o = au.x.createOscillator(), g = au.x.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + d); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.001, t + d); o.connect(g).connect(au.out); o.start(t); o.stop(t + d) };
  const whoosh = (f, d, v) => { if (!au || mute) return; const s = au.x.createBufferSource(), q = au.x.createBiquadFilter(), g = au.x.createGain(), t = au.x.currentTime; s.buffer = au.nb; q.type = 'lowpass'; q.frequency.value = f; g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.001, t + d); s.connect(q).connect(g).connect(au.out); s.start(t); s.stop(t + d) };
  const hum = () => { if (!au) return; const t = au.x.currentTime, on = (playing || rep && !rep.pause && rep.t < rep.t1) && !mute && !car.wet && !car.done, v = Math.hypot(car.vx, car.vz), f = 48 + (v % 12) * 5 + v * 2.2; au.e.frequency.setTargetAtTime(f, t, .05); au.e2.frequency.setTargetAtTime(f / 2, t, .05); au.f.frequency.setTargetAtTime(280 + v * 26 + (inp.gas > 0 ? 260 : 0), t, .06); au.g.gain.setTargetAtTime(on ? .07 + (inp.gas ? .035 : 0) : 0, t, .05); au.ng.gain.setTargetAtTime(on && car.on > 1 && car.slip > .3 && v > 5 ? .09 : 0, t, .04) };

  // ---------- driving ----------
  const keys = new Set(), touch = {}, inp = { gas: 0, steer: 0, tilt: 0, jump: false, slide: false, moves: true }; let car = { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, comp: [0, 0, 0, 0], qw: 1 }, prev = car, playing = false, started = false, acc = 0, log = [], over = 0, view = get('hop-cam', 0) % 4, jumpQ = 0, sent = null;
  const VIEWS = ['Chase', 'High', 'Hood', 'Bird']; const down = (...k) => k.some(x => keys.has(x));
  // by touch, the thumb stick drives: pushed any way it goes, sideways steers by how far, and pulled back it brakes, then reverses.
  // In the air up and down tip the nose, but only once pushed there: a stick still held from the ground keeps the car flat
  const stick = { id: null, x: 0, y: 0, x0: 0, y0: 0, go: 0, hold: 0 }; let tap = false;
  const nose = () => { const y = stick.y, z = Math.abs(y) > (stick.hold && Math.sign(y) === stick.hold ? .25 : .45) ? Math.sign(y) : 0; if (car.on || !started) { stick.hold = z; return 0 } if (z !== stick.hold) stick.hold = 0; return z === stick.hold ? 0 : z };
  let last = 0, drawn = 0, slow = 0, lost = 0, full = null, capped = false;
  const opt = makeControls({ $, get, put, root, changed: set => { keys.clear(); letGo(); if (looks.plain === set.plain) return; looks.plain = set.plain; looks.fx = set.plain ? 0 : 2; shadows = !LITE && !set.plain; if (sun) sun.castShadow = shadows; slow = lost = 0; full = null; capped = false }, closed: () => { last = performance.now(); if (root.dataset.s === 'play') root.focus({ preventScroll: true }); else $('hgearm').focus({ preventScroll: true }) }, sound: { off: () => mute, set: v => setMute(!v) } });
  let ks = 0, kt = 0;   // a held key turns the wheels at once, or bit by bit when its sensitivity is turned down
  const keySteer = () => { const want = (down('KeyD', 'ArrowRight') ? 1 : 0) - (down('KeyA', 'ArrowLeft') ? 1 : 0), now = performance.now(), dt = Math.min(.1, (now - kt) / 1000); kt = now; if (opt.set.keys >= 100 || !want) return ks = want; if (ks * want < 0) ks = 0; const d = dt * 7 * opt.set.keys / 100; return ks = clamp(ks + want * d, -1, 1) };
  let held8 = 0, keyLog = [], keyWas = 0;   // what is held right now, and every change of it in this run
  const read = () => {
    const go = stick.go || (tap && opt.set.auto && (started || stick.id !== null) ? 1 : 0);
    inp.gas = (down('KeyW', 'ArrowUp') || go > 0 && !touch.brake ? 1 : 0) - (down('KeyS', 'ArrowDown') || touch.brake || stick.go < 0 ? 1 : 0); inp.steer = clamp(keySteer() + stick.x, -1, 1); inp.tilt = (down('KeyE') || touch.tr ? 1 : 0) - (down('KeyQ') || touch.tl ? 1 : 0); inp.jump = down('Space') || !!touch.jump || jumpQ > 0; inp.slide = down('ShiftLeft', 'ShiftRight') || !!touch.slide;
    const tip = nose(), up = tap && started && !car.on && tip; held8 = (up ? up < 0 ? 1 : 2 : (down('KeyW', 'ArrowUp') || go > 0 && !touch.brake ? 1 : 0) | (down('KeyS', 'ArrowDown') || touch.brake || stick.go < 0 ? 2 : 0)) | (down('KeyA', 'ArrowLeft') || stick.x < -.25 ? 4 : 0) | (down('KeyD', 'ArrowRight') || stick.x > .25 ? 8 : 0) | (inp.tilt < 0 ? 16 : 0) | (inp.tilt > 0 ? 32 : 0) | (inp.jump ? 64 : 0) | (inp.slide ? 128 : 0);
    if (tap && started && !car.on) inp.gas = tip ? (opt.set.flip ? tip : -tip) * .98 : car.gas0 === 2 ? 0 : car.gas0;
    else if (!tap && opt.set.flip && started && !car.on && inp.gas && inp.gas !== car.gas0) inp.gas *= -.98;
    return inp.gas || inp.steer || inp.tilt || inp.jump };
  function restart() { if (!M || building) return; standAll(); car = C.newCar(M); prev = { ...car }; acc = 0; log = []; keyLog = []; keyWas = 0; started = false; over = 0; jumpQ = 0; sent = null; rep = null; runNo++; sentTo = 0; airT = 0; cutAt = null; did.clear(); shop.reset(); show('play'); playing = true; camYaw = P.yaw; snapCam = true; $('hhint').hidden = !!race; $('hhintb').textContent = pty.on ? 'Drive wherever you like' : 'The clock starts when you move'; root.classList.toggle('free', pty.on && !race); moveGhosts(0) }
  function show(s) { if (s !== 'replay') rep = null; opt.close(); if (s === 'menu' || s === 'wait') live.close(); root.dataset.s = s; document.body.classList.toggle('driving', s === 'play' || s === 'replay'); if (s !== 'play') { playing = s === 'end'; keys.clear(); letGo() } }
  addEventListener('keydown', e => { if (e.target.closest?.('input,textarea,select') || e.ctrlKey || e.metaKey || e.altKey) return; const s = root.dataset.s, code = opt.code(e);
    if (document.body.classList.contains('menu') || Lobby.active || root.classList.contains('picking')) return;
    if (pty.on && !e.repeat && (s === 'play' || s === 'party') && /^Digit[1-6]$/.test(e.code) && code === e.code) { pty.emote(e.code.slice(5) - 1); return }
    if ((e.code === 'Enter' || code === 'KeyT') && !e.repeat && live.chat && (s === 'party' || s === 'play' || s === 'end' || s === 'replay') && !e.target.closest?.('button')) { e.preventDefault(); live.open(); return }
    if (s === 'party') { if (code === 'KeyM' && !e.repeat) $('hmute').click(); return }
    if (s === 'replay') { const k = { ArrowLeft: -2, ArrowRight: 2 }[e.code]; if (k) { e.preventDefault(); repSeek(rep.t + k * C.TPS); return } if (e.code === 'Escape') { repStop(); return } if (e.code === 'Space' && !e.target.closest?.('button')) { e.preventDefault(); if (!e.repeat) repPause(); return } }
    if (code === 'KeyC' && !e.repeat) { nextCam(); return } if (code === 'KeyM' && !e.repeat) { $('hmute').click(); return } if (e.code === 'KeyN' && !e.repeat && s === 'menu' && tab === 'random') { $('hnew').click(); return }
    if (code === 'KeyR' && !e.repeat && s !== 'menu' && s !== 'wait') { if (!car.done || !race) restart(); return } if (e.code === 'Escape' && s === 'play' && !pty.on) { menu(); return }
    if (/^(Arrow|Space|Key[WASDQE]|Shift)/.test(code)) { if (s === 'play') { e.preventDefault(); audio(); tapMode(false); keys.add(code); if (code === 'Space' && !e.repeat) jumpQ = 3 } } });
  addEventListener('keyup', e => keys.delete(opt.code(e))); addEventListener('blur', () => keys.clear());
  // ---------- touch ----------
  const tapMode = v => { if (tap !== v) { tap = v; root.classList.toggle('tap', v) } }; if (matchMedia('(hover:none) and (pointer:coarse)').matches) tapMode(true);
  root.addEventListener('pointerdown', e => { if (e.pointerType === 'touch') tapMode(true) }, true);
  const zone = $('hzone'), pad = $('hpad'), knob = pad.firstElementChild, btns = [...document.querySelectorAll('#htouch [data-t]')], held = new Map(); let spots = [];
  let REACH = 46; const curve = v => { const s = opt.set.sens / 100, a = Math.max(0, Math.min(1, Math.abs(v) * Math.max(1, s)) - .1) / .9; return Math.sign(v) * Math.pow(a, 1.35 / Math.min(1, s)) };   // more sensitive: full lock comes sooner. Less: small pushes turn less, and all the way is still full lock
  const lift = () => { stick.id = null; stick.x = stick.y = stick.go = 0; pad.style.transform = knob.style.transform = ''; pad.classList.remove('on') };
  zone.addEventListener('pointerdown', e => { if (stick.id !== null) return; e.preventDefault(); audio(); REACH = 46 * opt.ui(); stick.id = e.pointerId; try { zone.setPointerCapture(e.pointerId) } catch {} stick.x0 = e.clientX; stick.y0 = e.clientY; pad.style.transform = ''; const b = pad.getBoundingClientRect(); pad.style.transform = `translate(${e.clientX - b.left - b.width / 2}px,${e.clientY - b.top - b.height / 2}px)`; pad.classList.add('on') });
  zone.addEventListener('pointermove', e => { if (e.pointerId !== stick.id) return; let x = e.clientX - stick.x0, y = e.clientY - stick.y0;
    if (Math.abs(x) > REACH * 1.5) { stick.x0 += x - Math.sign(x) * REACH * 1.5; x = Math.sign(x) * REACH * 1.5 } if (Math.abs(y) > REACH * 1.5) { stick.y0 += y - Math.sign(y) * REACH * 1.5; y = Math.sign(y) * REACH * 1.5 }   // pushed too far: the middle follows, so turning back is quick
    stick.x = curve(x / REACH); stick.y = clamp(y / REACH, -1, 1); const far = Math.hypot(x, y), back = stick.go < 0 ? y > REACH * .3 && y > Math.abs(x) * .6 : y > REACH * .45 && y > Math.abs(x); stick.go = back ? -1 : far > REACH * .22 ? 1 : 0; const k = Math.min(1, REACH / (far || 1)); knob.style.transform = `translate(${x * k}px,${y * k}px)` });
  for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) zone.addEventListener(n, e => { if (e.pointerId === stick.id) lift() });
  // the buttons share one set of fingers: a thumb between two presses both
  const press = () => { for (const b of btns) { const k = b.dataset.t; let v = false; for (const h of held.values()) if (h.on.has(k)) v = true; if (v && !touch[k] && k === 'jump') jumpQ = 3; if (!!touch[k] !== v) { touch[k] = v; b.classList.toggle('on', v) } } };
  const under = e => { const h = held.get(e.pointerId); if (!h) return; const near = new Set(); for (const [k, x, y, R] of spots) if (Math.hypot(e.clientX - x, e.clientY - y) < R + 13) near.add(k); if (!near.size) for (const k of h.on) near.add(k); h.on = near; press() };
  for (const b of btns) { b.addEventListener('pointerdown', e => { e.preventDefault(); audio(); spots = btns.map(o => { const q = o.getBoundingClientRect(); return [o.dataset.t, q.left + q.width / 2, q.top + q.height / 2, q.width / 2] }); held.set(e.pointerId, { on: new Set([b.dataset.t]) }); try { b.setPointerCapture(e.pointerId) } catch {} under(e) }); b.addEventListener('pointermove', under); for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(n, e => { if (held.delete(e.pointerId)) press() }) }
  const letGo = () => { held.clear(); press(); lift() };
  for (const n of ['contextmenu', 'touchstart', 'touchmove']) $('htouch').addEventListener(n, e => e.preventDefault(), { passive: false });
  for (const n of ['gesturestart', 'dblclick']) root.addEventListener(n, e => { if (root.dataset.s === 'play') e.preventDefault() }, { passive: false });
  addEventListener('blur', letGo); document.addEventListener('visibilitychange', letGo); addEventListener('resize', letGo);
  let flash = 0; const toast = (t, ms = 1300) => { $('htoast').textContent = t; $('htoast').hidden = false; clearTimeout(flash); flash = setTimeout(() => { $('htoast').hidden = true }, ms) };
  const nextCam = () => { view = (view + 1) % 4; put('hop-cam', view); snapCam = true; toast('Camera: ' + VIEWS[view]) };
  $('hrp').onclick = repPause; $('hrv').onclick = repSpeed; $('hrc').onclick = nextCam; $('hrx').onclick = repStop; $('hrbar').oninput = () => { rep.drag = true; repSeek(+$('hrbar').value) }; $('hrbar').onchange = () => { if (rep) rep.drag = false; root.focus({ preventScroll: true }) }; $('hwatch').onclick = () => lastRun && replay(...lastRun);
  $('hcam').onclick = nextCam; $('hre').onclick = () => { if (!car.done || !race) restart(); root.focus({ preventScroll: true }) }; $('hquit').onclick = () => menu();
  const setMute = v => { mute = v; put('dc-mute', mute); $('hmute').textContent = mute ? 'SOUND OFF' : 'SOUND ON'; $('hmute').classList.toggle('off', mute); if (au) au.out.gain.value = mute ? 0 : .5 * vol(); else audio() }; $('hmute').onclick = () => { if (mute && !opt.set.vol) { opt.open(); return } setMute(!mute) }; $('hgear').onclick = $('hgearm').onclick = () => opt.open(); $('hmute').textContent = mute ? 'SOUND OFF' : 'SOUND ON'; $('hmute').classList.toggle('off', mute);
  function fxJump() { const y = car.y - .9; beep(240, 620, .16, 'square', .1); popT = JET; LEAN.lit = 1.7; LEAN.vy -= .9;
      // sparks leave from the edge of the ring, straight out of the car's underside, and the ring of light lands right below it
      qa.set(car.qx, car.qy, car.qz, car.qw); const n = LITE ? 7 : 14; for (let i = 0; i < n; i++) { const a = i / n * 6.283, p = v3.set(Math.cos(a) * .5, -.5, Math.sin(a) * .5).applyQuaternion(qa), d = f3.set(Math.cos(a) * 3.4, -7, Math.sin(a) * 3.4).applyQuaternion(qa); puff(car.x + p.x, car.y + p.y, car.z + p.z, i % 3 ? '#27b9ff' : '#ffffff', car.vx * .8 + d.x, d.y, car.vz * .8 + d.z, .34, .5) }
      const p = v3.set(0, -.5, 0).applyQuaternion(qa); pop1.position.set(car.x + p.x, y + .25, car.z + p.z); burst(6, car.x + p.x, y, car.z + p.z, [DUST[car.surf]], 5, 1.4, .5, .9, 3) }
  // a nose-down jump: a blast out of the back, and streaks of wind straight away
  function fxZip() { const h = Math.hypot(car.vx, car.vz) || 1, X = car.vx / h, Z = car.vz / h; for (let i = 0; i < (LITE ? 8 : 18); i++) puff(car.x - X * 2 + (Math.random() - .5) * 1.6, car.y - .2 + Math.random() * .5, car.z - Z * 2 + (Math.random() - .5) * 1.6, ['#ffd84a', '#ff9a3a', '#ffffff'][i % 3], -X * (4 + Math.random() * 9), 1 + Math.random() * 2, -Z * (4 + Math.random() * 9), .45, .7); windM.opacity = still ? 0 : .8; whoosh(1700, .4, .32); beep(180, 900, .28, 'sawtooth', .07); toast('BOOST!', 700) }
  function fxTrail() { if (car.on > 1 && car.surf < 6) { const v = Math.hypot(car.vx, car.vz); if (v > 9) { const w = Math.random() < .5 ? 1 : -1, sy = Math.sin(camYaw), cy = Math.cos(camYaw); puff(car.x + sy * 1.7 + cy * w, car.y - .8, car.z + cy * 1.7 - sy * w, DUST[car.surf], car.vx * .18, 1.1 + Math.random(), car.vz * .18, .55, .35 + v * .02, 1) } } }
  // tricks: a loop, a long flight, a nose-down boost, a shortcut. Each loop and shortcut counts once a run
  let airT = 0, cutAt = null; const did = new Set(), won = (k, id) => { if (id !== undefined) { if (did.has(id)) return; did.add(id) } shop.trick(k); if (k !== 'zip') { toast(`${TRICK[k][0].toUpperCase()}! +${TRICK[k][1]}`, 900); beep(740, 1100, .12, 'square', .07) } };
  function tricks(e) {
    if (prev.rl && !car.rl && e & C.EV.zip) won('loop', 'l' + prev.rl); else if (e & C.EV.zip && !car.rl) won('zip');
    if (car.on) { if (airT > 1.5 * C.TPS && !car.wet) won('air'); airT = 0 } else airT++;
    if (M.cuts?.length && car.t % 6 === 0 && !car.wet) { for (const c of M.cuts) if (c !== cutAt?.c && Math.hypot(car.x - c.ex, car.z - c.ez) < 6) cutAt = { c, t: car.t }; if (cutAt && car.on && Math.hypot(car.x - cutAt.c.fx, car.z - cutAt.c.fz) < 9) { won('cut', 'c' + M.cuts.indexOf(cutAt.c)); cutAt = null } else if (cutAt && car.t - cutAt.t > 12 * C.TPS) cutAt = null }
  }
  function sim() {
    if (car.t % C.GHOST_EVERY === 0) C.snap(car, log); const at = car.t; C.step(car, inp, M); knock(); if (jumpQ) jumpQ--; const e = car.ev, y = car.y - .9, m = held8 | (e & C.EV.jump ? 256 : 0) | (e & C.EV.zip ? 512 : 0); if (m !== keyWas) keyLog.push([at, keyWas = m]);
    if (e & C.EV.jump) fxJump(); if (e & C.EV.zip) fxZip(); tricks(e);
    // swerving: bright sparks off the back wheels once it's really pushing
    if (car.zip > .45 && car.on > 1 && car.t % (LITE ? 12 : 6) === 0) { const w = car.t & 8 ? 1 : -1, sy = Math.sin(camYaw), cy = Math.cos(camYaw); puff(car.x + sy * 1.7 + cy * w, y + .15, car.z + cy * 1.7 - sy * w, car.zip > .75 ? '#6ff0e0' : '#ffd84a', car.vx * .4, 1.6, car.vz * .4, .32, .34) }
    if (e & C.EV.land && prevVy < -2.5) LEAN.vy += Math.max(-1.5, prevVy * .11); if (e & C.EV.land && prevVy < -7) { whoosh(420, .16, .16); burst(8, car.x, y, car.z, [DUST[car.surf]], 5, 1.6, .5, .9, 4) } if (e & C.EV.bump) { whoosh(900, .16, .25); shake = .18 }
    if (car.on > 1 && car.slip > .3 && car.t % 5 === 0) puff(car.x + (Math.random() - .5) * 2, y, car.z + (Math.random() - .5) * 2, DUST[car.surf], 0, 1.4, 0, .5, .9);
    if (car.t % (LITE ? 16 : 7) === 0) fxTrail();
    prevVy = car.vy;
    if (e & C.EV.splash) { over = 1; tellLive(performance.now(), 'wet'); tries.wet++; if (mode === 'daily') put('hop-tries', tries); whoosh(1400, .7, .45); beep(500, 90, .5, 'sine', .15); burst(50, car.x, car.hot ? car.y : .3, car.z, car.hot ? ['#ffd23c', '#ff7a2c', '#c2281a'] : ['#ffffff', L.sea[1], '#d6fbff'], 8, 12, 1, 1.5, 22); toast(car.hot ? 'LAVA! Back to the start' : 'SPLASH! Back to the start') }
    if (e & C.EV.goal) { C.snap(car, log); if (!race) { lastRun = [runOf(log, packKeys(keyLog)), car.t, 'Your run']; tellLive(performance.now(), 'done') } [523, 659, 784, 1047].forEach((f, i) => beep(f, f, .2, 'square', .12, i * .1)); burst(100, car.x, car.y + 3, car.z, HUES, 12, 12, 2.2, .9, 12); finish() }
  }
  let loopAt = null, loopK = 0; let prevVy = 0, shake = 0, camYaw = 0, snapCam = true, menuT = 0; const camP = new THREE.Vector3(), look = new THREE.Vector3(), f3 = new THREE.Vector3(), pos = new THREE.Vector3(), quat = new THREE.Quaternion();
  function camera(dt) {
    const s = root.dataset.s; if (cam.view && s !== 'menu') cam.clearViewOffset();
    // the menu: the jeep is parked on the start line and looks at you, next to the panel; while a party's next map loads, a slow turn around the goal
    if (s === 'menu') { menuT += dt * (still ? 0 : 1); const w = root.clientWidth, h = root.clientHeight, a = P.yaw + .3 + Math.sin(menuT * .16) * .16, d = w < 760 ? 13 : 9.2, x = Math.sin(a) * d, z = Math.cos(a) * d, y = C.height(M, 0, 0), side = w > 640 ? $('hmenu').getBoundingClientRect().right / 2 : 0; cam.position.set(x, Math.max(y + 2.9, C.height(M, x, z) + 1.6), z); cam.up.copy(UP); cam.lookAt(0, y + 1.9, 0); cam.fov = 48; cam.setViewOffset(w, h, -side, 0, w, h); snapCam = true; return v3.set(0, y, 0) }
    if (s === 'wait') { menuT += dt * (still ? 0 : .07); const y = M.goal.y, R = 74 + Math.sin(menuT * .7) * 8, a = P.yaw + .5 + menuT, x = M.goal.x + Math.sin(a) * R, z = M.goal.z + Math.cos(a) * R; cam.position.set(x, Math.max(y + 29, C.height(M, x, z) + 14), z); cam.up.copy(UP); cam.lookAt(M.goal.x, y, M.goal.z); cam.fov = 55; cam.updateProjectionMatrix(); return v3.set(M.goal.x, y, M.goal.z) }
    const v = Math.hypot(car.vx, car.vz), tall = cam.aspect < .8; f3.set(0, 0, -1).applyQuaternion(quat); let want = Math.atan2(-f3.x, -f3.z); if (car.rl) want = camYaw; else if (!car.on && v > 6) want = Math.atan2(-car.vx, -car.vz); let d = want - camYaw; d -= Math.round(d / (2 * Math.PI)) * 2 * Math.PI; if (Math.hypot(f3.x, f3.z) > .3 || !car.on) camYaw += d * (snapCam ? 1 : 1 - Math.exp(-dt * (car.on ? 5.5 : 2.5)));
    const sx = Math.sin(camYaw), sz = Math.cos(camYaw), k = snapCam ? 1 : 1 - Math.exp(-dt * 11);
    if (view === 2) { cam.position.copy(v3.set(0, 1.42, -.65).applyQuaternion(quat)).add(pos); look.set(0, 1.2, -12).applyQuaternion(quat).add(pos); cam.up.set(0, 1, 0).applyQuaternion(quat).lerp(UP, .35).normalize() }
    else { const [back, up, ahead, lh] = view === 1 ? [15, 9.5, 5, .5] : view === 3 ? [10, 40, 9, 0] : [(tall ? 10.4 : 7.9) + v * .02 + (still ? 0 : clamp(LEAN.a, -10, 16) * .07), tall ? 5 : 3.75, tall ? 5 : 5.5, tall ? -.9 : .95]; v3.set(pos.x + sx * back, pos.y + up, pos.z + sz * back); const fy = Math.max(C.height(M, v3.x, v3.z), 0) + 1.3; if (v3.y < fy) v3.y = fy; if (snapCam) camP.copy(v3); else { camP.x = v3.x; camP.z = v3.z; camP.y += (v3.y - camP.y) * k } cam.position.copy(camP); look.set(pos.x - sx * ahead, pos.y + lh, pos.z - sz * ahead); cam.up.copy(UP) }
    // through a loop the camera swings out to the side, so you see the car go all the way around
    if (car.rl) loopAt = M.loops[car.rl - 1]; loopK = snapCam ? +!!car.rl : clamp(loopK + (car.rl ? dt * 3 : -dt * 2), 0, 1); if (loopK > 0 && loopAt && view !== 2) { const l = loopAt, t = loopK * loopK * (3 - 2 * loopK), o = -l.side * (l.R * 1.1 + 7), b = -5; v3.set(l.x + l.c * o + l.s * b, l.y + l.R * 1.1, l.z - l.s * o + l.c * b); v3.y = Math.max(v3.y, C.height(M, v3.x, v3.z) + 2); cam.position.lerp(v3, t); look.lerp(pos, t) }
    if (!still && v > 22 && car.on) cam.position.y += Math.sin(car.t * .9) * (v - 22) * .0022; if (shake > 0 && !still) { shake -= dt; cam.position.y += Math.sin(shake * 70) * shake * .4 } cam.lookAt(look); cam.fov += ((view === 2 ? tall ? 82 : 72 : tall ? 74 : 60) + (still ? 0 : v * (tall ? .4 : .8)) - cam.fov) * (snapCam ? 1 : Math.min(1, dt * 5)); cam.updateProjectionMatrix(); snapCam = false; return pos;
  }

  // ---------- the map pictures, and the sign over the goal ----------
  function preview(m, pc) { const c = $('hbig'), g = c.getContext('2d'); c.width = pc.cv.width; c.height = pc.cv.height; g.drawImage(pc.cv, 0, 0); for (const [id, x, z] of [['hps', 0, 0], ['hpf', m.goal.x, m.goal.z]]) { const [X, Y] = pc.at(x, z); $(id).style.left = X / c.width * 100 + '%'; $(id).style.top = Y / c.height * 100 + '%' } }
  const mm = $('hmap'), mg = mm.getContext('2d'), base = document.createElement('canvas'); let MS = 1;
  function smallMap() { MS = 210 / pic.cv.width; mm.width = base.width = Math.ceil(pic.cv.width * MS); mm.height = base.height = Math.ceil(pic.cv.height * MS); const g = base.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(pic.cv, 0, 0, base.width, base.height) }
  const dot = (x, z, r, c, line = '#fff') => { const [X, Y] = pic.at(x, z); mg.beginPath(); mg.arc(X * MS, Y * MS, r, 0, 7); mg.fillStyle = c; mg.fill(); mg.lineWidth = 1.5; mg.strokeStyle = line; mg.stroke() };
  const flag = (x, z) => { const p = pic.at(x, z), X = p[0] * MS - 6, Y = p[1] * MS - 6; mg.fillStyle = '#fff'; mg.fillRect(X - 1, Y - 1, 14, 14); mg.fillStyle = '#241d1a'; for (let i = 0; i < 16; i++) if ((i + (i >> 2)) % 2) mg.fillRect(X + i % 4 * 3, Y + (i >> 2) * 3, 3, 3) };
  // GOAL stays on the screen: over the goal when you can see it, at the edge with an arrow when you can't
  const mark = $('hmark'), arrow = $('hmarka'); let mt = '';
  let signW = root.clientWidth, signH = root.clientHeight; new ResizeObserver(() => { signW = root.clientWidth; signH = root.clientHeight }).observe(root);   // measuring every frame is slow
  function goalSign() {
    const w = signW, h = signH; v3.set(M.goal.x, M.goal.y + 9, M.goal.z); const away = v3.distanceTo(cam.position); v3.applyMatrix4(cam.matrixWorldInverse); const front = v3.z < 0; let x = v3.x, y = v3.y; if (front) { v3.applyMatrix4(cam.projectionMatrix); x = v3.x * w / 2; y = v3.y * h / 2 } else { const k = w * 2 / (Math.hypot(x, y) || 1); x *= k; y = Math.min(y * k, -h * .2) }
    const wide = w > h, X = w / 2 - (tap && wide ? 200 : 46), up = h / 2 - (tap && !wide ? 215 : tap && pty.on ? 150 : 104), dn = h / 2 - (tap && !wide ? 235 : 90), f = Math.min(1, X / Math.max(1, Math.abs(x)), (y > 0 ? up : dn) / Math.max(1, Math.abs(y))), out = f < 1; mark.style.transform = `translate(${(w / 2 + x * f).toFixed(1)}px,${(h / 2 - y * f).toFixed(1)}px) translate(-50%,-100%)`;
    arrow.style.transform = `rotate(${out ? Math.atan2(x, y) + Math.PI : 0}rad)`; const t = Math.round(Math.hypot(M.goal.x - pos.x, M.goal.z - pos.z)) + ' m'; if (t !== mt) $('hdist').textContent = mt = t; mark.style.opacity = away < 26 ? .35 : 1;
  }
  let hudT = 0; const raceT = now => Math.max(0, (Math.min(now, race.over || now) - race.go) / 1000) * C.TPS;
  const hud = now => { $('htime').textContent = clock(race ? raceT(now) : car.t); goalSign(); if (++hudT % 4) return; $('hspd').textContent = Math.round(Math.hypot(car.vx, car.vy, car.vz) * 3.6); $('hsurf').textContent = car.on ? C.GROUNDS[car.surf] : 'Air'; $('hjump').classList.toggle('on', car.can); if (tap) $('tjump').classList.toggle('rdy', car.can);
    if (LITE && hudT % 12) return; mg.clearRect(0, 0, mm.width, mm.height); mg.drawImage(base, 0, 0); flag(M.goal.x, M.goal.z); for (const g of [...ghosts.values(), ...others.values(), ...[...peers.values()].filter(o => o.g?.visible)]) dot(g.g.position.x, g.g.position.z, 3, g.color, '#241d1a'); dot(pos.x, pos.z, 4.5, '#ff5f45') };

  // ---------- the loop: fixed steps for the car, as many pictures as the computer can manage ----------
  function spring(dt, s) {
    const on = s === 'play' && started && !car.wet && !car.done || rep && !rep.pause && !rep.ended, speed = rep ? rep.v : 1, fx = -2 * (car.qx * car.qz + car.qy * car.qw), fz = -(1 - 2 * (car.qx * car.qx + car.qy * car.qy)), vf = car.vx * fx + car.vz * fz, a = on ? clamp((vf - LEAN.was) / dt / speed, -26, 30) : 0; LEAN.was = vf; LEAN.a += (a - LEAN.a) * Math.min(1, dt * 9);
    const grip = car.on ? 1 : .25, P = clamp(LEAN.a * .0052 * grip, -.12, .13), R = on ? clamp(-vf * car.wy * .0016 * grip, -.04, .04) : 0;
    for (let t = Math.min(dt, .1); t > 0; t -= 1 / 120) { const h = Math.min(t, 1 / 120); LEAN.vp += ((P - LEAN.p) * 130 - LEAN.vp * 21) * h; LEAN.p += LEAN.vp * h; LEAN.vr += ((R - LEAN.r) * 130 - LEAN.vr * 21) * h; LEAN.r += LEAN.vr * h; LEAN.vy += (-LEAN.y * 170 - LEAN.vy * 27) * h; LEAN.y = clamp(LEAN.y + LEAN.vy * h, -.13, .1) }
    hull.rotation.set(LEAN.p, 0, LEAN.r); hull.position.y = LEAN.y;
    // the ring is bright when a jump is ready, and dim in the air
    LEAN.lit += ((car.can || s !== 'play' ? 1 : .22) - LEAN.lit) * Math.min(1, dt * 14); coreM.color.setRGB(.07 * LEAN.lit, .6 * LEAN.lit, .85 * LEAN.lit); haloM.opacity = LEAN.lit;
    popT = Math.max(0, popT - dt); pop1.visible = popT > 0; pop1.material.opacity = popT * 2; pop1.scale.setScalar(.7 + (JET - popT) * 9); jet.visible = popT > 0; { const k = 1 - popT / JET; jet.scale.set(1 + k * .5, .3 + 2.6 * Math.sin(Math.min(1, k * 1.5) * 1.57), 1 + k * .5); jetM.opacity = Math.min(1, (1 - k) * 1.5) }
    const v = Math.hypot(car.vx, car.vy, car.vz), show = on && !still && view !== 3 ? clamp((v - 15) / 17, 0, 1) * .55 : 0; windM.opacity += (show - windM.opacity) * Math.min(1, dt * 6); wind.visible = windM.opacity > .01; if (!wind.visible) return;
    const l = v || 1, X = car.vx / l, Y = car.vy / l, Z = car.vz / l, k = Math.hypot(X, Z) || 1, rx = -Z / k, rz = X / k, L1 = 1 + v * .07; WS.forEach((w, i) => { w.d -= v * dt * 1.5 * speed; if (w.d < -10) { w.d += 48; w.a = Math.random() * 6.283; w.r = 3.4 + Math.random() * 7 } const c = Math.cos(w.a) * w.r, u = Math.abs(Math.sin(w.a)) * w.r, o = i * 6; windP[o] = pos.x + X * w.d + rx * c; windP[o + 1] = pos.y + Y * w.d + u; windP[o + 2] = pos.z + Z * w.d + rz * c; windP[o + 3] = windP[o] + X * L1; windP[o + 4] = windP[o + 1] + Y * L1; windP[o + 5] = windP[o + 2] + Z * L1 }); windG.attributes.position.needsUpdate = true;
  }
  let pace = .016, paceWas = 0, seaT = 0, count = 0, told = 0, toldAt = [1e9, 0, 0];
  function frame(now) {
    requestAnimationFrame(frame); if (!document.hidden && (Lobby.active || root.dataset.s === 'party' || root.dataset.s === 'shop')) { last = now; if (now - drawn >= (LITE ? 60 : 15)) { drawn = now; pty.draw(now); hum() } return }
    if (document.hidden || building || !scene) { last = now; return }
    // the menu's view turns slowly, so it needs far fewer pictures than driving does
    const s = root.dataset.s, idle = s === 'menu' || s === 'wait' || document.body.classList.contains('menu'); if (idle && now - drawn < (LITE ? 95 : 30)) return;
    const raw = (now - last) / 1000 || .016; last = drawn = now; const dt = Math.min(raw, .1);
    // too slow for this computer: fewer dots, then no shadows, then shorter grass; it never stops moving
    // when that doesn't help, the browser itself is holding back (a laptop saving its battery draws 30 a second), so it all comes back and only a really slow picture counts from then on
    if (raw < .5 && !idle) { pace += (raw - pace) * .04; if (raw > (capped ? .045 : .03)) slow += raw; else slow = Math.max(0, slow - raw * .7);
      if (slow > 1.6) { slow = 0; if (!capped && lost === 2 && pace > paceWas * .93) { capped = true; lost = 0; shadows = full[0]; sun.castShadow = shadows; ratio = full[1]; range = full[2]; looks.fx = full[3]; lx = 1e9; resize() } else { if (!lost) { paceWas = pace; full = [shadows, ratio, range, looks.fx] } lost++; if (looks.fx > 1) looks.fx = 1; else if (shadows) { shadows = false; sun.castShadow = false } else if (looks.fx) looks.fx = 0; else if (ratio > .55) { ratio = Math.max(.5, ratio * .78); resize() } else if (range > 30) { range *= .7; lx = 1e9 } } } }
    if (race && !race.over && s === 'play') { const n = Math.ceil((race.go - now) / 1000); if (n !== count) { count = n; if (n > 0 && n < 4) { toast(String(n)); beep(440, 440, .12) } else if (n === 0) { toast('GO!'); beep(880, 880, .3) } } if (now >= race.go && !started && !car.done && !car.wet) { started = true; ran() } }
    // where I am, for the others: three times a second while moving, every few seconds when parked, never when alone. A party can last for hours and the free plan is shared
    if (pty.on && s === 'play') { const n = pty.s.players.filter(p => p.online).length; if (n > 1 && now - told > (n > 4 ? 450 : 300)) { const far = Math.hypot(car.x - toldAt[0], car.y - toldAt[1], car.z - toldAt[2]); if (far > .05 || now - told > 2500) { told = now; const r = v => Math.round(v * 1000) / 1000; Lobby.at(toldAt = [r(car.x), r(car.y), r(car.z), r(car.qx), r(car.qy), r(car.qz), r(car.qw), car.done ? 1 : 0]) } } }
    if (playing && (race || !opt.on && !document.body.classList.contains('menu'))) { const any = read(); if (!race && !started && any && s === 'play') { started = true; ran(); tries.n++; if (mode === 'daily') put('hop-tries', tries); $('hhint').hidden = true }
      if (started && !car.done && !car.wet) { acc += dt; while (acc >= 1 / C.TPS && !car.done && !car.wet) { Object.assign(prev, car); sim(); acc -= 1 / C.TPS } } else acc = 0;
      if (car.wet) { over -= dt; if (over <= 0) restart() } }
    if (rep) repStep(Math.min(raw, .5)); else if (started && s === 'play' && !race) tellLive(now);
    const k = rep || car.done || car.wet || !started ? 1 : acc * C.TPS; pos.set(prev.x + (car.x - prev.x) * k, prev.y + (car.y - prev.y) * k, prev.z + (car.z - prev.z) * k); quat.set(prev.qx, prev.qy, prev.qz, prev.qw).slerp(q4.set(car.qx, car.qy, car.qz, car.qw), k);
    if (car.wet) pos.y -= (1 - over) * 3; jeep.position.copy(pos); jeep.quaternion.copy(s === 'menu' ? q4.setFromAxisAngle(UP, P.yaw + Math.PI - .32) : quat); const inCar = view === 2 && (s === 'play' || s === 'replay'); jeep.visible = !inCar;
    spring(dt, s);
    wheels.forEach(({ h, w }, i) => { const y = -.8 + Math.min(.45, car.comp[i]); h.position.y += (y - h.position.y) * Math.min(1, dt * 30); const c = springs[i], top = -.02 + LEAN.y - Math.sin(LEAN.p) * WH[i][1] + Math.sin(LEAN.r) * WH[i][0] * .74; c.position.y = top; c.scale.y = Math.max(.2, top - h.position.y); if (i < 2) h.rotation.y = -car.steer * .5; w.rotation.x = -car.spin });
    const g = C.groundAt(M, pos.x, pos.y, pos.z), gy = Math.max(g.y, 0), up = pos.y - gy; blob.position.set(pos.x, gy + .1, pos.z); blob.quaternion.setFromUnitVectors(UP, v3.set(g.y < 0 ? 0 : g.nx, g.y < 0 ? 1 : g.ny, g.y < 0 ? 0 : g.nz)); f3.set(0, 0, -1).applyQuaternion(jeep.quaternion); blob.quaternion.multiply(q4.setFromAxisAngle(UP, Math.atan2(-f3.x, -f3.z))); blob.scale.setScalar(clamp(1.1 - up * .03, .5, 1.1)); blob.material.opacity = car.wet ? 0 : up > 1.8 || !shadows ? .55 : .5;
    moveGhosts(s === 'menu' ? (now / 1000 * C.TPS) % 7200 : car.t + (rep || car.done || car.wet || !started ? 0 : acc * C.TPS)); moveOthers(now); movePeers(now, dt); moveBits(dt); moveFly(dt); const at = camera(dt); gather(at.x, at.z);
    if (!still) { seaT += dt; for (const m of mills) m.rotation.z += dt * .8; beam.material.opacity = .24 + Math.sin(seaT * 2) * .08 } sea.material.uniforms.t.value = seaT; looks.time(seaT); if (lavas) lavas.material.uniforms.t.value = seaT; sea.material.uniforms.eye.value.copy(cam.position); sea.position.set(cam.position.x, 0, cam.position.z); sky.position.copy(cam.position);
    sun.target.position.copy(at); sun.position.copy(at).addScaledVector(SUN, 110); cam.updateMatrixWorld(); if (s === 'play' || rep) hud(now); hum();
    // what isn't worth a second drawing for the picture in the water
    looks.mirror(scene, cam, sea, looks.fx > 1 ? [bits, wind, blob, pop1, beam, ...FLY.map(f => f.m), ...sets.filter(x => x.small).map(x => x.im)] : []); gl.render(scene, cam);
  }

  // ---------- times, ghosts and the board ----------
  let board = null, rank = 0, tab = 'daily', tries = { n: 0, wet: 0 }; const dataOf = new Map(), pick = new Set(['me']);
  // one hiccup isn't an outage: a request that gets no answer, or a server error, is sent once more. Saving the same time twice changes nothing
  const ask = async (path, body) => { const r = await fetch(API + path, { ...(body ? { method: 'POST', headers: { 'content-type': 'text/plain' }, body: JSON.stringify(body) } : {}), signal: AbortSignal.timeout(9000) }); if (!r.ok) throw new Error(r.status); return r.json() };
  const call = async (path, body) => { try { return await ask(path, body) } catch (e) { if (/^4\d\d$/.test(e.message)) throw e; await new Promise(r => setTimeout(r, 1200)); return ask(path, body) } };
  // your best on this map: today's, or one of the last forty maps you finished
  const boardOf = () => mode === 'daily' ? day : mode === 'made' && spec.code ? 'm-' + spec.code : '', placed = () => `You're #${rank} of ${board.count}${mode === 'daily' ? ' today' : ''}`;   // only the daily map and published maps have a shared board
  const ver = () => spec?.v === 3 ? '3b' : C.BOARD + (!spec?.day && M?.loops?.length ? 'L2' : ''), saved = () => { if (mode === 'daily') { const b = get('hop-best3', null); return b?.day === day && b.v === C.BOARD ? b : null } if (spec.draft) { const r = spec.draft.run; return r?.of === Club.mark(spec.d) ? { k: key, v: C.BOARD, t: r.t, g: r.g, ks: r.ks } : null } return get('hop-maps', []).find(b => b.k === key && b.v === ver()) || null };
  const keepTime = () => put('hop-maps', [best, ...get('hop-maps', []).filter(b => b.k !== key || b.v !== ver())].slice(0, 40));   // a daily map's time stays here too, for when it's an old one
  const save = () => { if (mode === 'daily') { put('hop-best3', best); keepTime() } else if (spec.draft) { spec.draft.run = { t: best.t, g: best.g, ks: best.ks, of: Club.mark(spec.d) }; Club.saveDraft(spec.draft) } else keepTime() };
  async function load() { const k = key; try { const b = await call(`/hopper?day=${boardOf()}&id=${me}&v=${C.BOARD}`); if (k !== key) return; board = b; rank = b.rank; if (best && !b.mine || best && b.mine.t > best.t) await send(); $('hbnote').textContent = '' } catch { if (k === key) $('hbnote').textContent = "Can't reach the leaderboard right now. You can still drive, and your best time is kept." } if (k === key) paint() }
  async function send() { const k = key, to = boardOf(); if (!best || !to) return; const r = await call('/hopper', { v: C.BOARD, day: to, id: me, name: nickname(), t: best.t, g: best.g, ks: best.g.length + (best.ks || '').length < 59000 && best.ks || '' }); if (k === key) { board = r; rank = r.rank } }
  async function toggle(k, name) { if (pick.has(k)) { pick.delete(k); dropGhost(k) } else { if (pick.size >= 6) { $('hbnote').textContent = 'You can race 6 ghosts at once. Take one off first.'; return } pick.add(k); await wake(k, name) } paint() }
  async function wake(k, name) { const w = key; if (!dataOf.has(k)) { if (k === 'me') return; try { const g = await call(`/hopper/ghost?day=${boardOf()}&n=${k}&v=${C.BOARD}`); if (w !== key) return; dataOf.set(k, runOf(g.g, g.ks)) } catch { pick.delete(k); $('hbnote').textContent = "That ghost didn't load. Try again."; return } } if (pick.has(k)) addGhost(k, name, dataOf.get(k), k === 'me' ? '#ffffff' : '') }
  async function watch(k, name, t) { const w = key; if (!dataOf.has(k)) { try { if (k === 'me') throw 0; const g = await call(`/hopper/ghost?day=${boardOf()}&n=${k}&v=${C.BOARD}`); if (w !== key) return; dataOf.set(k, runOf(g.g, g.ks)); t = g.t } catch { $('hbnote').textContent = $('hevs').textContent = "That run didn't load. Try again."; return } } const s = root.dataset.s; if (w === key && (s === 'menu' || s === 'end')) replay(dataOf.get(k), t, k === 'me' ? 'Your best' : name) }
  function paint() {
    const rows = (boardOf() && board?.top || []).map(r => ({ k: r.me ? 'me' : String(r.n), name: r.name, t: r.t, me: r.me, r: r.r })); if (best && !rows.some(r => r.me)) rows.push({ k: 'me', name: nickname(), t: best.t, me: true, r: boardOf() && rank || '–' }); rows.sort((a, b) => a.t - b.t);
    for (const el of document.querySelectorAll('.hboard')) { el.innerHTML = rows.length ? rows.map(r => `<li class="${r.me ? 'me' : ''}"><em>${{ 1: '🥇', 2: '🥈', 3: '🥉' }[r.r] || r.r}</em><span>${esc(r.name)}</span><b>${clock(r.t)}</b><button type="button" data-k="${r.k}" data-n="${esc(r.name)}" aria-pressed="${pick.has(r.k)}">${pick.has(r.k) ? 'RACING' : 'RACE'}</button><button type="button" class="hw" data-w="${r.k}" data-n="${esc(r.name)}" data-t="${r.t}" title="Watch" aria-label="Watch ${esc(r.name)}'s run"><svg width="13" height="14" viewBox="0 0 24 26" aria-hidden="true"><path d="M3 2.5v21l19-10.500z" fill="currentColor"/></svg></button></li>`).join('') : '<li><span>No times yet. Be the first!</span></li>'; el.querySelectorAll('[data-w]').forEach(b => { b.onclick = () => watch(b.dataset.w, b.dataset.n, +b.dataset.t) }); el.querySelectorAll('[data-k]').forEach(b => { b.onclick = () => toggle(b.dataset.k, b.dataset.k === 'me' ? 'Your best' : b.dataset.n) }) }
    const t = best || boardOf() && board?.top?.[0]; $('hbest').textContent = t ? clock(t.t, 3) : ''; $('hbestw').textContent = best ? 'your best' : t ? 'fastest' : ''; $('hrank').textContent = !boardOf() ? (spec.draft ? '' : nameOf(spec)) : best && rank ? placed() + '.' : board?.count ? `${board.count} on the board${mode === 'daily' ? ' today' : ''}.` : '';
    const st = get('hop-streak', { n: 0, last: '' }), on = st.n > 1 && Date.parse(day) - Date.parse(st.last) <= 864e5; $('hstreak').hidden = !on; $('hstreak').textContent = `${st.n} days in a row`;
  }
  function menu() { show('menu'); paint(); playing = false; Lobby.ping?.() }
  // coins for getting there. A drive under twenty seconds pays less, so a tiny map isn't a coin machine
  const pay = isBest => shop.earn({ of: key || spec.k, level: P.level || spec.level, part: Math.min(1, car.t / C.TPS / 20), isBest, daily: mode === 'daily', day, streak: get('hop-streak', { n: 1 }).n });
  async function finish() {
    ran(car.t);
    if (pty.on) return race ? raceDone() : freeDone();
    let coins = null;
    const t = car.t, old = best?.t, isBest = !best || t < best.t, daily = mode === 'daily', shared = !!boardOf(); started = false; if (isBest) { best = { k: key, v: ver(), day, t, g: b64(log), ks: packKeys(keyLog) }; save(); dropGhost('me'); dataOf.set('me', runOf(log, best.ks)) }
    if (daily) { const st = get('hop-streak', { n: 0, last: '' }); if (st.last !== day) { const y = new Date(Date.parse(day) - 864e5).toISOString().slice(0, 10); put('hop-streak', { n: st.last === y ? st.n + 1 : 1, last: day }) } }
    if (!spec.draft) coins = pay(isBest && !!old);
    $('hetime').textContent = clock(t); $('hehead').textContent = isBest ? (old ? 'NEW BEST!' : 'YOU MADE IT!') : 'FINISHED!'; const vs = old && !isBest ? `${((t - old) / C.TPS).toFixed(2)} s behind your best` : old ? `${((old - t) / C.TPS).toFixed(2)} s faster than before` : ''; $('hevs').textContent = vs;
    $('herank').textContent = spec.draft ? 'Your map can be finished, so you can publish it now!' : !shared ? `${nameOf(spec)}${M.score ? ` · score ${M.score}` : ''}` : isBest ? 'Saving your time…' : rank ? placed() : ''; const run = sent = {}; setTimeout(() => { if (sent === run && car.done) { show('end'); shop.card(coins); if (pick.has('me')) wake('me', 'Your best'); paint() } }, 1100);
    const days = get('hop-streak', { n: 1 }).n; $('hestreak').textContent = `Try ${tries.n} · ${tries.wet} splash${tries.wet === 1 ? '' : 'es'}${daily ? ` · ${days} day${days === 1 ? '' : 's'} in a row` : ''}`; $('henew').hidden = daily; $('hshare').hidden = !!spec.draft; $('henew').textContent = spec.draft ? 'BACK TO THE EDITOR' : mode === 'made' ? 'MORE PLAYER MAPS' : 'NEW MAP';
    if (isBest && shared) { const k = key; try { await send(); if (k !== key) return; $('herank').textContent = rank ? placed() : '' } catch (e) { if (k !== key) return; $('herank').textContent = e.message === '429' ? 'Too many times sent from this network. Yours is saved on this computer.' : "Couldn't reach the leaderboard. Your time is saved and will be sent next time." } paint() }
  }
  function nameOf(sp) { return sp.d ? sp.title : sp.seed !== undefined ? String(sp.seed) : sp.day ? new Date(sp.day + 'T12:00').toLocaleDateString('en-US', { month: 'long', day: 'numeric' }) : 'Map ' + sp.no }
  const SITE = 'https://logdegret.github.io/infinitian/hopper.html', code = sp => sp.six ? '6-' + encodeURIComponent(sp.seed) : sp.seed !== undefined ? '5' + sp.level + sp.w + '-' + encodeURIComponent(sp.seed) : sp.d ? 'm-' + sp.code : sp.v === 3 ? (sp.level === 'x' ? 'x' : '') + sp.no : 4 + sp.level + sp.no + (sp.w ? '-' + sp.w : ''), link = () => mode === 'daily' || mode === 'old' || spec.draft ? SITE : `${SITE}?map=${code(spec)}`;   // links from before (v3) had no version in them
  const copy = async (b, text, was) => { try { await navigator.clipboard.writeText(text); b.textContent = 'COPIED!' } catch { prompt('Copy this:', text) } setTimeout(() => { b.textContent = was }, 1600) };
  $('hshare').onclick = () => { const w = Math.min(8, tries.wet); copy($('hshare'), `Hopper ${mode === 'daily' ? day.slice(5).replace('-', '/') : spec.d ? spec.title : spec.seed ? `“${spec.seed}”` : mode === 'old' ? spec.day.slice(5).replace('-', '/') : 'map ' + spec.no}\n🚙${'💦'.repeat(w)}${tries.wet > w ? '…' : ''}🏁 ${clock(best.t)}${boardOf() && rank ? `\n🏆 #${rank} of ${board.count}` : ''}\n${link()}`, 'SHARE') };
  const nick = $('hname'); nick.value = nickname(); nick.onchange = () => { const v = nick.value.trim().slice(0, 14), no = rudeName(v); $('hnnote').textContent = no ? "That name isn't allowed. Pick another one." : ''; if (no) { nick.select(); return } if (v) { put('dc-nick', v); live.name(v) } if (best) send().then(paint, () => {}) };
  $('hgo').onclick = $('heagain').onclick = () => { if (building) return; if (mode === 'daily' && !(LOCAL && q.get('day')) && nyDay() > day) return location.reload(); audio(); au?.x.resume?.(); restart(); root.focus() }; $('hemenu').onclick = menu;
  const nyClock = new Intl.DateTimeFormat('en-GB', { timeZone: 'America/New_York', hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false });
  const next = () => { const [h, m, c] = nyClock.format(new Date()).split(':').map(Number), l = 86400 - (h % 24) * 3600 - m * 60 - c, two = n => String(n).padStart(2, '0'), t = mode === 'made' ? (spec.draft ? (best ? 'Ready to publish' : 'Reach the goal to publish it') : 'By ' + esc(spec.by)) : mode === 'random' ? (M?.score ? `Map score <b class="num">${M.score}</b>` : 'From the old map maker') : mode === 'old' ? 'A daily map from before' : nyDay() !== day ? "Today's new map is ready!" : `New map in <b class="num">${two(l / 3600 | 0)}:${two((l / 60 | 0) % 60)}:${two(l % 60)}</b>`; document.querySelectorAll('.hnext').forEach(e => { if (e.innerHTML !== t) e.innerHTML = t }) }; setInterval(() => { if (!document.hidden && root.dataset.s !== 'play') next() }, 1000);

  // ---------- daily and random ----------
  const quiet = f => f.catch(e => { if (e !== STOP) { console.error(e); fail("The map didn't load. Try again.") } });
  const NAMES = { e: 'Easy', n: 'Normal', h: 'Hard', x: 'Extreme' }, SHADE = { e: '#2f8a63', n: '#8d9384', h: '#efae48', x: '#ee5a41' }; let maker = 6, made = null;
  const old = () => made ? Promise.resolve(made) : import('./hopper-core3.js?v=1').then(m => made = m);
  const meter = v => { $('hsc').style.setProperty('--v', v); $('hsc').dataset.b = v < 39 ? 0 : v < 75 ? 1 : 2; $('hscv').style.left = clamp(v, 11, 88) + '%'; $('hscv').textContent = v };
  const same = (a, b) => a.level === b.level && a.no === b.no && !a.six === !b.six && (a.seed || '').toLowerCase() === (b.seed || '').toLowerCase() && (a.w || '') === (b.w || '') && (a.v || C.MAPS) === (b.v || C.MAPS), kept = () => get('hop-saved', []).filter(m => NAMES[m.level] && (Number.isInteger(m.no) || typeof m.seed === 'string')).slice(0, 12);
  const list = l => { const n = {}; for (const x of l) n[x] = (n[x] || 0) + 1; return Object.keys(n).map(x => n[x] > 1 ? `${x} ×${n[x]}` : x).join(', ') };
  function settings() {   // what this map is like. Nothing here can be picked: the seed decides it all
    $('hlv').style.setProperty('--lv', SHADE[level]); $('hlv').children[1].textContent = NAMES[level]; for (const b of $('hdif').children) b.setAttribute('aria-current', b.dataset.lv === level); $('hno').classList.toggle('words', !/^\d{1,10}$/.test($('hno').value));
    if (M && P && !building) { const s = M.score, t = C.statsOf(M), six = !!spec?.six; $('hsc').style.opacity = s ? 1 : .35; if (s) { meter(s); $('hscv').previousElementSibling.style.opacity = +(s > 9); $('hscv').nextElementSibling.style.opacity = +(s < 88); $('hsc').setAttribute('aria-label', `Map score ${s} of 100: how much there is to do on the way`) }
      const rows = [['Theme', (P.themes || [P.biome]).map(b => LOOK[b]?.name).filter(Boolean).join(' and ')], P.season && ['Season', P.season[0].toUpperCase() + P.season.slice(1)], ['Length', t.length < 1000 ? t.length + ' m' : (t.length / 1000).toFixed(1) + ' km'], ['Jumps', t.jumps], ['Ways to go', t.ways], six && ['Wonders', list(t.wonders) || 'None'], six && ['Shortcuts', list(t.cuts) || 'None'], !six && ['Map maker', spec?.seed !== undefined ? 'Old (v5)' : spec?.v === 3 ? 'Old (v3)' : 'Old (v4)']].filter(Boolean);
      $('hstats').innerHTML = rows.map(([k, v]) => `<dt>${k}</dt><dd>${esc(String(v))}</dd>`).join(''); $('hseednote').textContent = six ? 'The seed decides all of this. Change the seed to get another map.' : 'This is an older map. New seeds use the new map maker.' }
    const l = kept(); $('hsave').setAttribute('aria-pressed', !!spec?.level && l.some(m => same(m, spec))); $('hsaved').innerHTML = l.map((m, i) => `<button type="button" class="num" data-i="${i}" style="--lv:${SHADE[m.level]}"><i></i>${esc(m.seed ?? String(m.no))}</button>`).join(''); for (const b of $('hsaved').children) b.onclick = () => again(l[b.dataset.i]);
  }
  const pop = on => { $('hset').hidden = !on; $('hlv').setAttribute('aria-expanded', on) }, board_ = on => { $('hmain').hidden = on; $('hlbv').hidden = !on; $('hplv').hidden = $('hpav').hidden = true };
  async function open(sp) {
    tab = sp.d ? 'made' : sp.level ? 'random' : sp.old ? 'old' : 'daily'; const rnd = tab === 'random', made = tab === 'made'; board_(false); $('hpav').hidden = true; $('hmade').hidden = !made; if (made) { pop(false); $('hmt').textContent = sp.title; $('hmx').textContent = sp.draft ? 'Edit' : 'Report'; $('hmx').disabled = false } for (const b of document.querySelectorAll('.hfoot [data-m]')) b.hidden = b.dataset.m === tab && !made; document.querySelector('.hfoot .hrow').classList.toggle('four', made || tab === 'old'); $('hrnd').hidden = $('hlv').hidden = $('hsave').hidden = !rnd; $('hday').hidden = rnd; $('hmain').classList.toggle('rnd', rnd || made); $('hbnote').textContent = ''; show('menu'); for (const id of ['hbest', 'hbestw', 'hrank']) $(id).textContent = ''; $('hlbt').textContent = $('hlbh').textContent = rnd || sp.old || sp.draft ? 'Times' : 'Leaderboard'; document.querySelectorAll('.hboard').forEach(e => { e.innerHTML = '<li><span>…</span></li>' });
    if (rnd) { if (sp.six) sp.level = C.dna6(sp.seed).lv; level = sp.level; $('hno').value = sp.seed ?? sp.no; settings() } else if (made) { $('hday').textContent = sp.draft ? 'Test drive' : 'Player map'; $('hday').title = '' } else { const d = sp.day; pop(false); $('hday').textContent = '#' + (Math.round((Date.parse(d) - Date.parse(C.DAY0)) / 864e5) + 1) + (sp.old ? ' · ' + nameOf(sp) : ''); $('hday').title = new Date(d + 'T12:00').toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' }) }
    try { if (!/lobby=/.test(location.search) && !LOCAL) history.replaceState(null, '', sp.draft ? '?draft=' + sp.draft.id : rnd || made ? `?map=${code(sp)}` : location.pathname) } catch {}
    $('hdna').hidden = true; await world(sp); if (sp.six) level = sp.level = P.level; if (rnd) settings(); if ((tab === 'daily' || tab === 'old') && P.G) $('hday').textContent += ' · ' + NAMES[P.level]; genes(); best = saved(); board = null; rank = 0; tries = tab === 'daily' && get('hop-tries', null)?.day === day ? get('hop-tries') : { day, n: 0, wet: 0 }; pick.clear(); pick.add('me'); if (best) { dataOf.set('me', runOf(best.g, best.ks)); wake('me', 'Your best') } next(); paint(); if (tab === 'daily') live.join(day); if (boardOf()) await load();
  }
  // how this map was made: the big number, and what each part of it decided
  const HUE = { shape: '#e2574c', hills: '#c77a1a', land: '#8a6bd1', season: '#2f8a63', road: '#a0653a', pieces: '#2f78c4', nature: '#5f8f1f', level: '#c23a22', wonders: '#b0489a', cuts: '#1f8a94' };
  function genes() { const G = P?.G; $('hdna').hidden = !G; if (!G) { $('hdnav').hidden = true; return } const l = C.genesOf(P), names = {}; for (const p of M.pieces) { const n = C.PIECES[p.id].name; names[n] = (names[n] || 0) + 1 } const kinds = Object.keys(names);
    $('hdnas').textContent = mode === 'daily' ? "Today's seed" : `“${G.text}”`; $('hdnan').innerHTML = l.map(([k, d]) => `<b style="color:${HUE[k]}">${d}</b>`).join('');
    $('hdnal').innerHTML = l.map(([k, d, name, what]) => `<li><i style="background:${HUE[k]}"></i><span>${name}</span><b>${k === 'pieces' ? `${M.pieces.length} on the road` : k === 'nature' ? `${M.props.length.toLocaleString('en-US')} things` : k === 'cuts' ? list(C.statsOf(M).cuts) || 'None' : k === 'season' && G.v === 6 ? `${what}, ${LOOK[P.biome].name}` : what}</b></li>`).join('');
    $('hdnap').textContent = kinds.map(n => names[n] > 1 ? `${n} ×${names[n]}` : n).join(', ') + '.'; $('hdnat').textContent = G.v === 6 ? `The seed also picked the theme: ${LOOK[P.biome].name}. The same seed is always the same map.` : `${LOOK[P.biome].name} is only the theme. It isn't in the number: the same seed in another theme is the same map.` }
  $('hdna').onclick = () => { $('hdnav').hidden = false; $('hdnax').focus() }; $('hdnax').onclick = () => { $('hdnav').hidden = true; $('hdna').focus() }; $('hdnav').addEventListener('keydown', e => { if (e.key === 'Escape') $('hdnax').click() });
  const daily = () => quiet(open({ day })), random = (no, lv = level, free = false, w = '') => quiet(open({ level: lv, no, free, ...(w && maker !== 3 ? { w } : {}), ...(maker === 3 ? { v: 3 } : {}) }));
  // the same words are always the same map. seed is for maps from before v6
  const six = (text, v6) => quiet(open({ level: C.dna6(text).lv, seed: C.tidySeed(text), six: true, free: false, ...(v6 === undefined ? {} : { v6 }) })), seed = (text, lv = level, w = '', v5) => quiet(open({ level: lv, seed: C.tidySeed(text), w, free: false, ...(v5 === undefined ? {} : { v5 }) }));
  // any of three billion numbers, each a map of its own
  const fresh = () => six(C.number6()), typed = () => { const t = C.tidySeed($('hno').value); if (t && t.toLowerCase() !== String(spec?.seed ?? spec?.no).toLowerCase()) six(t); else if (spec?.level) $('hno').value = spec.seed ?? spec.no };
  $('hnew').onclick = fresh; $('henew').onclick = () => spec.draft ? edit() : mode === 'made' ? (menu(), players()) : fresh(); $('hno').onchange = typed; $('hno').onkeydown = e => { if (e.key === 'Enter') $('hno').blur() }; $('hlink').onclick = () => copy($('hlink'), link(), 'COPY MAP LINK');
  $('hlv').onclick = () => pop($('hset').hidden); $('hmenu').addEventListener('pointerdown', e => { if (!$('hset').hidden && !e.target.closest('#hset,#hlv')) pop(false) }); $('hset').addEventListener('keydown', e => { if (e.key === 'Escape') { pop(false); $('hlv').focus() } });
  $('hsave').onclick = () => { if (!spec?.level || building) return; const l = kept(), m = { level: spec.level, no: spec.no, ...(spec.seed !== undefined ? spec.six ? { seed: spec.seed, six: true, v6: spec.v6 } : { seed: spec.seed, v5: spec.v5 } : {}), ...(spec.w ? { w: spec.w } : {}), ...(spec.v ? { v: spec.v } : {}) }; put('hop-saved', l.some(x => same(x, m)) ? l.filter(x => !same(x, m)) : [m, ...l].slice(0, 12)); settings() };

  // ---------- maps you've driven: the last sixty, newest first, only in this browser ----------
  // each one is {k: its key, m: how to open it again, c: colour, n: tries, t: best time, v: which driving that time is from, at: when}
  function ran(t) {
    if (!spec || spec.draft || !key || spec.level === 'p') return;   // a short party map can't be opened outside the party
    const l = past(), was = l.find(x => x.k === key), best = was?.v === ver() ? was.t : 0, c = LOOK[P.biome]?.g?.[0];
    const m = spec.d ? { code: spec.code, title: spec.title, by: spec.by } : spec.level ? { level: spec.level, no: spec.no, seed: spec.seed, six: spec.six, v6: spec.v6, v5: spec.v5, w: spec.w || undefined, v: spec.v } : { day: spec.day };
    put('hop-past', [{ k: key, m, c, n: (was?.n || 0) + (t ? 0 : 1), t: t && best ? Math.min(t, best) : t || best, v: ver(), at: Date.now() }, ...l.filter(x => x.k !== key)].slice(0, 60));
  }
  // the first time, the list starts with the maps whose times or bookmarks were already kept here
  function past() {
    const l = get('hop-past', null); if (Array.isArray(l)) return l.filter(x => x?.k && x.m); const out = [], add = (k, m, b) => { if (m && !out.some(x => x.k === k)) out.push({ k, m, n: 0, t: b?.t || 0, v: b?.v, at: 0 }) }, d = get('hop-best3', null); if (d?.day) add(d.day, { day: d.day }, d);
    for (const b of get('hop-maps', [])) { const k = String(b.k), o = k.match(/^([enhx])(\d+)$/); add(k, /^c[A-Z2-9]{6}$/.test(k) ? { code: k.slice(1), title: 'Player map ' + k.slice(1), by: '' } : k.startsWith('6-') ? { level: 'n', seed: k.slice(2), six: true } : o ? { level: o[1], no: +o[2], ...(b.v === '3b' ? { v: 3 } : {}) } : null, b) }
    for (const m of kept()) add(m.six ? '6-' + m.seed.toLowerCase() : m.seed !== undefined ? '5' + m.level + m.seed.toLowerCase() + '-' + (m.w || '') : m.level + m.no + (m.w ? '-' + m.w : ''), m);
    return out;
  }
  const ago = at => { if (!at) return 'Earlier'; const d = Math.round((Date.parse(nyDay()) - Date.parse(new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York' }).format(at))) / 864e5); return d < 1 ? 'Today' : d === 1 ? 'Yesterday' : d < 7 ? d + ' days ago' : new Date(at).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) };
  const again = m => { if (building) return; if (m.day) return m.day === day ? daily() : quiet(open({ day: m.day, old: true })); if (m.code) { board_(false); return play(m.code) } if (m.six) six(m.seed, m.v6); else if (m.seed !== undefined) seed(m.seed, m.level, m.w, m.v5); else { maker = m.v || C.MAPS; random(m.no, m.level, true, m.w) } };
  function pasts() {
    const l = past(); $('hmain').hidden = $('hlbv').hidden = $('hplv').hidden = true; $('hpav').hidden = false; $('hpaw').textContent = l.length ? '' : 'Maps you drive show up here, so you can go back to them.';
    $('hpal').innerHTML = l.map((x, i) => { const m = x.m, name = m.day ? 'Daily · ' + nameOf(m) : nameOf({ ...m, d: m.code }), kind = m.code ? m.by ? 'by ' + m.by : 'Player map' : m.day ? '' : m.six ? 'Seed' : NAMES[m.level]; return `<li><i style="background:${esc(x.c || SHADE[m.level] || '#8d9384')}"></i><span><b>${esc(name)}</b><small>${[kind, ago(x.at), x.t ? 'best ' + clock(x.t) : x.n ? 'not finished yet' : ''].filter(Boolean).map(esc).join(' · ')}</small></span><button type="button" data-i="${i}" aria-label="Play ${esc(name)}">PLAY</button></li>` }).join(''); for (const b of $('hpal').querySelectorAll('button')) b.onclick = () => again(l[b.dataset.i].m); $('hpax').focus();
  }
  $('hpastb').onclick = pasts; $('hpax').onclick = () => { board_(false); $('hpastb').focus() };

  // ---------- maps by players ----------
  const edit = () => { location.href = 'hopper-edit.html' + (spec?.draft ? '?draft=' + spec.draft.id : '') };
  const play = no => quiet((async () => { busy('Loading the map…'); let m; try { m = await Club.map(no) } catch { busy(''); $('hplw').textContent = $('hbnote').textContent = "Can't reach the player maps right now. Try again in a moment."; if (!scene) await daily(); return } const d = m && C.tidy(m.d); if (!d) { busy(''); if (!scene) await daily(); $('hbnote').textContent = 'That player map was taken down.'; return } await open({ level: 'c', no, code: no, d, title: m.title, by: m.by, free: true }) })());
  let sort = 'new';
  async function players() {
    $('hmain').hidden = $('hlbv').hidden = $('hpav').hidden = true; $('hplv').hidden = false; const want = sort; for (const b of $('hpls').children) b.setAttribute('aria-pressed', b.dataset.s === sort); $('hplw').textContent = 'Loading…'; $('hpll').innerHTML = '';
    try { const l = await Club.list(sort); if (want !== sort) return; $('hplw').textContent = l.length ? '' : 'Nobody has published a map yet. Yours could be the first!';
      $('hpll').innerHTML = l.map(m => `<li><i style="background:${LOOK[m.b]?.g[0] || '#8d9384'}"></i><span><b>${esc(m.title)}</b><small>by ${esc(m.by)} · ${m.n === 1 ? '1 finish' : m.n + ' finishes'}${m.best ? ' · best ' + clock(m.best) : ''}</small></span><button type="button" data-c="${esc(m.code)}" aria-label="Play ${esc(m.title)}">PLAY</button></li>`).join(''); for (const b of $('hpll').querySelectorAll('button')) b.onclick = () => { if (!building) play(b.dataset.c) } } catch { if (want === sort) $('hplw').textContent = "Can't reach the player maps right now. Try again in a moment." }
  }
  for (const b of $('hpls').children) b.onclick = () => { sort = b.dataset.s; players() }; $('hplx').onclick = () => { board_(false); $('hgo').focus() }; $('hmake').onclick = () => { location.href = 'hopper-edit.html' };
  $('hmx').onclick = async () => { const b = $('hmx'), c = spec?.code; if (spec?.draft) return edit(); if (!c || !confirm('Report this map for a rude name or something nasty?')) return; b.disabled = true; try { await Club.ask('report', { code: c }); b.textContent = 'Reported' } catch { b.disabled = false; $('hbnote').textContent = "The report didn't go through. Try again." } };
  $('hlb').onclick = () => { board_(true); $('hlbx').focus() }; $('hlbx').onclick = () => { board_(false); $('hlb').focus() };
  for (const b of document.querySelectorAll('[data-m]')) b.onclick = () => { board_(false); if (b.dataset.m === 'party') Lobby.open(); else if (b.dataset.m === 'made') players(); else if (b.dataset.m !== tab) b.dataset.m === 'daily' ? daily() : fresh() };

  // ---------- parties: the host picks a map and how to play it, and everyone drives it together ----------
  // k names the map, so it isn't built twice. The room only says which map it is; every computer builds the same one
  const clubs = new Map(), spOf = async m => { const k = idOf(m); if (m.k === 'day') return { k, day: m.day }; if (m.k === 'seed') return { k, level: m.short ? 'p' : C.dna6(m.seed).lv, seed: m.seed, six: true, ...(m.v6 === undefined ? {} : { v6: m.v6 }) }; const c = clubs.get(m.code) || await Club.map(m.code), d = c && C.tidy(c.d); if (!d) throw new Error('no map'); clubs.set(m.code, c); return { k, level: 'c', no: m.code, code: m.code, d, title: c.title, by: c.by } };
  let onRun = 0; const cover = (a, b) => { $('hbig2').hidden = !a; if (a) { $('hbig2').firstElementChild.textContent = a; $('hbig2').lastElementChild.textContent = b } };
  const halt = () => { jobs++; if (building) { building = false; busy('') } race = null; onRun = 0; cover(''); for (const [k, o] of others) { undo(o); others.delete(k) } };
  async function begin() {
    const s = pty.s, run = s.run, same = () => pty.s?.phase === 'play' && pty.s.run === run; onRun = 0; race = null; show('wait'); cover(s.mode === 'race' ? 'RACE' : 'FREE DRIVE', pty.title(s.map));
    try { const sp = await spOf(s.map); if (!same()) return; if (building || !scene || spec?.k !== sp.k) await world(sp) } catch (e) { if (e === STOP || !same()) return; console.error(e); halt(); cover("This map didn't load", pty.s.isHost ? 'Pick another one with MAPS, at the top.' : 'The host can pick another one.'); return }
    if (!same()) return; cover(''); best = null; board = null; tries = { n: 0, wet: 0 }; count = 99; toldAt = [1e9, 0, 0]; onRun = run;
    if (s.mode === 'race' && pty.you?.time == null) race = { go: pty.goAt(run), over: 0 }; restart(); root.focus({ preventScroll: true }); pty.loaded(); if (race) toast(race.go === Infinity ? 'Waiting for everyone to load…' : 'Get ready!', race.go === Infinity ? 26e3 : 1300);
  }
  // after a race's goal, drive around while the others finish
  function raceDone() { const at = raceT(performance.now()), c = car; race.over = performance.now(); started = false; pty.done(at); toast(`Finished in ${clock(at)}! +${pay().sum} coins`, 4000); setTimeout(() => { if (pty.on && car === c) { race = null; restart() } }, 4200) }
  function freeDone() { const c = car; started = false; toast(`You made it in ${clock(car.t)}! +${pay().sum} coins`, 3000); setTimeout(() => { if (pty.on && car === c) restart() }, 3200) }
  const pty = makeParty({ THREE, gl, art, looks, C, Club, LITE, still, $, get, put, esc, clock, label, live, beep, audio: () => { audio(); au?.x.resume?.() }, wheels: WH, shadows: () => shadows, begin, isLoaded: run => onRun === run,
    repaint: h => dress(h), owns: id => shop.owns(id), inkFor: (c, k) => shop.inkFor(c, k),
    ahead: async m => { try { const sp = await spOf(m), r = await ahead(sp); return { title: sp.title, pic: r?.pc.cv, v6: r?.p.G?.variant } } catch { return null } },
    enter() { halt(); live.leave() }, lobby() { halt(); show('party') }, exit() { halt(); pre = null; root.classList.remove('free'); show('menu') },
    go(t) { if (race) { race.go = t; toast('Get ready!') } },
    carOf: n => n === pty.you?.name ? jeep : others.get(n)?.g, farOf: n => others.get(n)?.g.position.distanceTo(jeep.position) || 0 });
  const shop = makeShop({ $, get, put, party: pty, still, beep: (...a) => { audio(); beep(...a) }, show, home: menu }); dress(shop.worn());
  HQ.party = (s, act) => s ? pty.update(s, act) : pty.leave();
  HQ.home = () => { show('menu'); if (mode === 'party' || !scene || building) { tab === 'random' ? fresh() : daily() } else { paint(); if (mode === 'daily') live.join(day) } };
  HQ.live = heard; HQ.heard = m => pty.heard(m);

  opt.apply(); requestAnimationFrame(frame);
  if (LOCAL) window.HOP = { pty, shop, dress, looks, get scene() { return scene }, get sea() { return sea }, inp, opt, peers, live, replay, get rep() { return rep }, get log() { return log }, get keyLog() { return keyLog }, get cam() { return cam }, C, get M() { return M }, get car() { return car }, keys, restart, gl, ghosts, others, get race() { return race }, get building() { return building }, get mode() { return mode }, get spec() { return spec }, get stats() { return { lost, fx: looks.fx, ratio, shadows, range, tris: gl.info.render.triangles, calls: gl.info.render.calls, geos: gl.info.memory.geometries, tex: gl.info.memory.textures } } };
  const o = HQ.p, w = (q.get('map') || '').match(/^(?:4([enhx])|(x?))(\d{1,9})(?:-([slfjm]))?$/), mine = (q.get('map') || '').match(/^m-([A-Z2-9]{6})$/), dr = Club.drafts().find(x => x.id === q.get('draft')), dd = dr && C.tidy(dr.d); HQ.p = null;
  const s6 = (q.get('map') || '').match(/^6-(.{1,60})$/u), s5 = (q.get('map') || '').match(/^5([enhx])([gdtusflj]?)-(.{1,60})$/u); if (o) HQ.party(...o); else if (s6 && C.tidySeed(s6[1])) await six(s6[1]); else if (s5 && C.tidySeed(s5[3])) { await seed(s5[3], s5[1], s5[2]) } else if (w) { maker = w[1] ? C.MAPS : 3; await random(+w[3], w[1] || w[2] || 'n', true, w[1] && w[4] || '') } else if (mine) await play(mine[1]); else if (dd && !C.trouble(dd).length) await quiet(open({ level: 'c', no: 'draft-' + dr.id, d: dd, draft: { ...dr, d: dd }, title: dr.title || 'Your map', by: '', free: true })); else await daily();
}
