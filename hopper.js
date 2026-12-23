// Island Hopper: the game itself. Map and car: hopper-core.js. Looks: hopper-art.js.
// Three ways to play: the daily map (with a leaderboard), any numbered map, and races against friends in a party (lobby.js).
import * as C from './hopper-core.js?v=8';
import { makeArt, LOOK } from './hopper-art.js?v=8';
import { rudeName } from './names.js?v=1';
import * as Club from './club.js?v=2';
import { makeLive } from './hopper-live.js?v=1';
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
  const matte = art.matte(), gloss = art.paint(), SUN = new THREE.Vector3(-.5, .8, -.42).normalize(), UP = new THREE.Vector3(0, 1, 0), m4 = new THREE.Matrix4(), q4 = new THREE.Quaternion(), v3 = new THREE.Vector3(), s3 = new THREE.Vector3(), tint = new THREE.Color(), lean = new THREE.Euler(), KEEP = new Set([matte, gloss]);

  // ---------- the jeep, the ghosts and the other players: made once and moved from map to map ----------
  const keep = o => { o.traverse(x => { x.userData.keep = true }); return o };
  const bodyGeo = art.join(art.jeep()), lampGeo = art.join(art.lamps()), wheelGeo = art.join(art.wheel()), glow = new THREE.MeshBasicMaterial({ vertexColors: true }), WH = [[-1.02, -1.42], [1.02, -1.42], [-1.02, 1.42], [1.02, 1.42]];
  // the hull leans and dips on its springs, while the wheels stay where the ground is
  const jeep = new THREE.Group(), hull = new THREE.Group(), body = new THREE.Mesh(bodyGeo, gloss); body.castShadow = true; jeep.add(hull); hull.add(body, new THREE.Mesh(lampGeo, glow), new THREE.Mesh(art.join(art.ring()), matte));
  const rg = art.ringGlow(), coreM = new THREE.MeshBasicMaterial({ color: '#7fe6ff', side: THREE.DoubleSide }), haloM = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }); hull.add(new THREE.Mesh(rg.core, coreM), new THREE.Mesh(rg.halo, haloM));
  // the jump comes out of the ring: a jet of light that shoots down from it and stretches as the car lifts off
  const jetG = new THREE.CylinderGeometry(.5, 1.05, 1, 20, 1, true).translate(0, -.5, 0), jetC = new Float32Array(jetG.attributes.position.count * 4); for (let i = 0; i < jetC.length / 4; i++) { const k = jetG.attributes.position.getY(i) > -.5 ? 1 : 0; jetC.set([.02 + .1 * k, .5 + .3 * k, 1, k * .95 + .05], i * 4) } jetG.setAttribute('color', new THREE.BufferAttribute(jetC, 4));
  const jetM = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide, fog: false }), jet = new THREE.Mesh(jetG, jetM); jet.position.y = -.46; jet.scale.y = .01; hull.add(jet);
  const springGeo = art.join(art.spring()), springs = WH.map(([x, z]) => { const m = new THREE.Mesh(springGeo, matte); m.position.set(x * .74, -.1, z); jeep.add(m); return m });
  const LEAN = { p: 0, r: 0, y: 0, vp: 0, vr: 0, vy: 0, a: 0, was: 0, lit: 1 };
  // the ring of light left on the ground by a jump, and streaks of wind at speed
  const pop1 = new THREE.Mesh(new THREE.RingGeometry(.72, 1, 28).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#19b4ff', transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide })); let popT = 0; const JET = .55;
  const NW = LITE ? 16 : 34, windP = new Float32Array(NW * 6), windG = new THREE.BufferGeometry(), windM = new THREE.LineBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0, depthWrite: false, fog: false }), wind = new THREE.LineSegments(windG, windM), WS = Array.from({ length: NW }, () => ({ d: Math.random() * 46 - 8, a: Math.random() * 6.283, r: 3.4 + Math.random() * 7 })); windG.setAttribute('position', new THREE.BufferAttribute(windP, 3)); wind.frustumCulled = false;
  const wheels = WH.map(([x, z]) => { const h = new THREE.Group(), w = new THREE.Mesh(wheelGeo, matte); w.castShadow = true; h.add(w); h.position.set(x, -.67, z); jeep.add(h); return { h, w } });
  const blob = new THREE.Mesh(new THREE.CircleGeometry(1.5, 20).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#1b1430', transparent: true, opacity: .3, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }));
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
  function heard(name, d) { if (!race && !raceSoon) return; let o = others.get(name); const now = performance.now(); if (!o) { if (!scene) return; o = { ...twin(name, HUES[others.size % HUES.length], 1), a: d, b: d, ta: now - 200, tb: now }; others.set(name, o) } else { o.a = o.b; o.b = d; o.ta = o.tb; o.tb = now } }
  const moveOthers = now => { for (const [k, o] of others) { if (now - o.tb > 7000) { undo(o); others.delete(k); continue } const f = clamp((now - o.tb) / Math.max(60, Math.min(600, o.tb - o.ta)), 0, 1.15), { a, b } = o, p = i => a[i] + (b[i] - a[i]) * f; if (Math.hypot(b[0] - a[0], b[2] - a[2]) > 30) o.g.position.set(b[0], b[1], b[2]); else o.g.position.set(p(0), p(1), p(2)); o.m.quaternion.slerpQuaternions(qa.set(a[3], a[4], a[5], a[6]), qb.set(b[3], b[4], b[5], b[6]), Math.min(1, f)) } };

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
  let rep = null, lastRun = null; const RS = [.5, 1, 2, 4];
  const repAt = t => { const d = rep.d, n = d.length / 5, l = n - 2, k0 = Math.min(l, Math.floor(t / C.GHOST_EVERY)), span = k0 === l ? Math.max(1, rep.t1 - l * C.GHOST_EVERY) : C.GHOST_EVERY, k = clamp((t - k0 * C.GHOST_EVERY) / span, 0, 1), a = k0 * 5, P0 = (i, j) => d[clamp(i, 0, n - 1) * 5 + j] / (j === 1 ? 64 : 16);
    const sm = j => { const p0 = P0(k0 - 1, j), p1 = P0(k0, j), p2 = P0(k0 + 1, j), p3 = P0(k0 + 2, j); return p1 + .5 * k * (p2 - p0 + k * (2 * p0 - 5 * p1 + 4 * p2 - p3 + k * (3 * (p1 - p2) + p3 - p0))) };   // a smooth curve through the snapshots
    qb.slerpQuaternions(readQ(d, a, qa), readQ(d, a + 5, qb), k); const s = C.TPS / span; return { x: sm(0), y: sm(1), z: sm(2), vx: (P0(k0 + 1, 0) - P0(k0, 0)) * s, vy: (P0(k0 + 1, 1) - P0(k0, 1)) * s, vz: (P0(k0 + 1, 2) - P0(k0, 2)) * s, qx: qb.x, qy: qb.y, qz: qb.z, qw: qb.w } };
  function replay(d, t, name) {
    if (building || race || !scene || d.length < 10) return; const back = root.dataset.s; audio(); au?.x.resume?.(); live.close(); standAll(); rep = { d, t1: t, t: 0, v: 1, pause: false, name, back, car, ended: false }; car = C.newCar(M); prev = car; snapCam = true; camYaw = P.yaw; $('hrname').textContent = name; $('hrbar').max = t; $('hrv').textContent = '1×'; show('replay'); repBtn(); root.focus({ preventScroll: true });
  }
  const repBtn = () => { const b = $('hrp'), w = rep.t >= rep.t1 ? 'Watch again' : rep.pause ? 'Play' : 'Pause'; b.dataset.k = w === 'Pause' ? 'pause' : w === 'Play' ? 'play' : 'again'; b.setAttribute('aria-label', w) };
  const repSeek = t => { t = clamp(t, 0, rep.t1); if (t < rep.t) standAll(); if (Math.abs(t - rep.t) > 60) snapCam = true; rep.t = t; if (t < rep.t1) rep.ended = false; repBtn() };
  const repPause = () => { if (rep.t >= rep.t1) { repSeek(0); rep.pause = false } else rep.pause = !rep.pause; repBtn() }, repSpeed = () => { rep.v = RS[(RS.indexOf(rep.v) + 1) % RS.length]; $('hrv').textContent = (rep.v === .5 ? '½' : rep.v) + '×' };
  function repStop() { const r = rep; if (!r) return; rep = null; car = r.car; prev = { ...car }; standAll(); snapCam = true; if (r.back === 'end') show('end'); else menu() }
  function repStep(dt) {
    const go = rep.pause || rep.t >= rep.t1 ? 0 : dt * C.TPS * rep.v; rep.t = Math.min(rep.t1, rep.t + go); const c = repAt(rep.t), g = C.groundAt(M, c.x, c.y, c.z).y, yaw = Math.atan2(2 * (c.qx * c.qz + c.qy * c.qw), 1 - 2 * (c.qx * c.qx + c.qy * c.qy)); Object.assign(car, c, { t: rep.t });
    const v = Math.hypot(c.vx, c.vz), up = c.y - g < 1.25; car.on = up ? 4 : 0; car.can = up; car.comp.fill(up ? .13 : 0); let w = yaw - (rep.yaw ?? yaw); w -= Math.round(w / 6.2832) * 6.2832; rep.yaw = yaw; if (go) { car.steer += (clamp(-w / (go / C.TPS) * 2.2 / Math.max(4, v), -1, 1) - car.steer) * Math.min(1, dt * 8); car.spin += v * go / C.TPS / .5; knock() } else car.vx = car.vy = car.vz = 0;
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
  let warm = null, lavas = null, P, M, L, scene = null, sky, sea, sun, beam, mills = [], sets = [], land = [], DUST = [], pic = null, mode = 'daily', spec = null, key = '', jobs = 0, building = false, day = LOCAL && q.get('day') || nyDay(), level = 'n', parP = null, best = null, race = null, raceSoon = false;
  const SMALL = new Set(['grass', 'flowers', 'lavender', 'mushroom', 'pebbles', 'bones', 'stump', 'leaves', 'fern', 'shell', 'reeds', 'bush', 'shard']), BIG = new Set(['wall', 'bastion', 'post', 'arch', 'keep', 'pyramid', 'obelisk', 'giant', 'barn', 'mill', 'light', 'tower', 'house0', 'house1', 'house2', 'house3', 'boat', 'searock']), CELL = 20;
  async function world(sp) {
    const job = ++jobs, name = sp.level === 'p' ? 'Building the next map…' : 'Building the islands…'; building = true; playing = false; race = null; rep = null; lastRun = null; live.leave(); keys.clear(); busy(name); $('hpic').classList.add('wait');
    let t0 = performance.now(); const rest = async () => { if (performance.now() - t0 > 9) { await tick(); if (job !== jobs) throw STOP; t0 = performance.now() } }, run = async g => { let r; do { r = g.next(); await rest() } while (!r.done); return r.value };
    const B = sp.v === 3 ? await old() : C, p = sp.d ? C.custom(sp.d) : sp.level ? (B === C ? C.numbered(sp.level, sp.no, sp.w) : B.plan(sp.no, 0, sp.level)) : C.daily(sp.day), l = LOOK[p.biome]; if (job !== jobs) throw STOP;
    const m = await run(B.build(p)), T = await run(art.tones(m)), pc = await run(art.picture(m, T, LITE ? 400 : 640)); preview(m, pc); busy('Painting the islands…');
    const sc = new THREE.Scene(); sc.fog = new THREE.Fog(l.fog, 140, LITE ? 620 : 1250); sc.background = new THREE.Color(l.fog); sc.add(new THREE.HemisphereLight('#cfe2f5', l.g[0], 1.4)); const sn = new THREE.DirectionalLight(l.sun, 3.2); sc.add(sn, sn.target);
    if (!LITE) { sn.castShadow = shadows; sn.shadow.mapSize.set(2048, 2048); Object.assign(sn.shadow.camera, { left: -60, right: 60, top: 60, bottom: -60, near: 1, far: 220 }); sn.shadow.bias = -.0008; sn.shadow.normalBias = .12 }
    const sk = art.sky(m), se = art.sea(m, LITE), st = [], by = {}, themes = m.themes || [p.biome], shapes = themes.map(w => art.props(w)), hot = m.themes && art.pools(m); sc.add(sk, se); if (hot) sc.add(hot); await rest(); await run(art.ground(m, sc, matte, T));
    // things on the ground: every kind is one shape drawn many times, and only those near you
    for (const o of m.props) { const k = (o.k === 'house' ? 'house' + (o.v * 4 | 0) : o.k) + (o.b ? '|' + o.b : ''); (by[k] ||= []).push(o) }
    for (const id in by) {
      const [k, bi = 0] = id.split('|'), list = by[id], small = SMALL.has(k), big = BIG.has(k), cell = o => Math.floor(o.x / CELL) * 8192 + Math.floor(o.z / CELL); if (!big || LITE) list.sort((a, b) => cell(a) - cell(b));
      const n = list.length, mat = new Float32Array(n * 16), col = new Float32Array(n * 3), cells = [];
      for (let i = 0; i < n; i++) { const o = list[i]; if (i % 200 === 199) await rest(); m4.compose(v3.set(o.x, o.y - (small ? .03 : .1), o.z), o.tilt ? q4.setFromEuler(lean.set(o.tilt, o.yaw, 0, 'YXZ')) : q4.setFromAxisAngle(UP, o.yaw), s3.setScalar(o.s)).toArray(mat, i * 16); const b = .9 + o.v * .16; tint.setRGB(b * (p.biome === 'autumn' && k === 'oak' ? .95 + o.v * .2 : 1), b, b * .98); tint.toArray(col, i * 3); if (C.LOOSE.has(k)) o.i = i; const c = cell(o); if (!cells.length || cells.at(-1).c !== c) cells.push({ c, x: (Math.floor(o.x / CELL) + .5) * CELL, z: (Math.floor(o.z / CELL) + .5) * CELL, i, n: 1 }); else cells.at(-1).n++ }
      const im = new THREE.InstancedMesh(art.join(shapes[bi][k]), matte, n); im.instanceMatrix.array.set(mat); im.instanceColor = new THREE.InstancedBufferAttribute(col.slice(), 3); im.frustumCulled = false; im.castShadow = shadows && !small; im.receiveShadow = shadows && big; sc.add(im); if (C.LOOSE.has(k)) for (const o of list) { o.im = im; o.mat = mat }
      if (!big || LITE) { im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); im.instanceColor.setUsage(THREE.DynamicDrawUsage); st.push({ im, mat, col, cells, far: () => small ? range : big ? 520 : range * 2.6 }) }
      await rest();
    }
    const put3 = geo => { const o = new THREE.Mesh(geo, matte); o.castShadow = o.receiveShadow = shadows; const g = new THREE.Group(); g.add(o); sc.add(g); return g }, dg = art.decks(m); if (dg) put3(dg); await rest();
    const [ga, gb] = m.gates || [{ w: 6.1 }, { w: 5.6 }], sg = put3(art.join([...art.checks(9.4, 2, .16), ...(m.gates ? art.gate('#f2efe6', ga.w) : [])])); sg.position.set(-Math.sin(p.yaw) * 3.4, C.height(m, -Math.sin(p.yaw) * 3.4, -Math.cos(p.yaw) * 3.4) + .02, -Math.cos(p.yaw) * 3.4); sg.rotation.y = p.yaw;
    const goal = put3(art.join([...art.gate('#ff6a4a', gb.w), ...art.checks(11, 5, .16)])); goal.position.set(m.goal.x, m.goal.y + .05, m.goal.z); goal.rotation.y = p.isl[p.main - 1].a;
    const bm = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.2, 260, 16, 1, true), new THREE.MeshBasicMaterial({ color: '#fff3a0', transparent: true, opacity: .3, side: THREE.DoubleSide, depthWrite: false, fog: false })); bm.position.set(m.goal.x, m.goal.y + 128, m.goal.z); sc.add(bm);
    const ring = new THREE.Mesh(new THREE.RingGeometry(C.GOAL_R - .5, C.GOAL_R, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ffe066', transparent: true, opacity: .9, depthWrite: false })); ring.position.set(m.goal.x, m.goal.y + .35, m.goal.z); sc.add(ring);
    const ml = [...(by.mill || []), ...(by['mill|1'] || [])].map(o => { const g = new THREE.Mesh(art.join(art.sails()), matte); g.position.set(o.x + Math.sin(o.yaw) * 2.2 * o.s, o.y + 7.4 * o.s, o.z + Math.cos(o.yaw) * 2.2 * o.s); g.rotation.set(0, o.yaw, 0, 'YXZ'); g.scale.setScalar(o.s); sc.add(g); return g });
    const clouds = new THREE.InstancedMesh(art.join(art.cloud()), new THREE.MeshLambertMaterial({ color: '#ffffff', emissive: l.fog, emissiveIntensity: .5, transparent: true, opacity: .82, fog: false }), 22); { const rr = C.mulberry(p.seed); for (let i = 0; i < 22; i++) { const a = i / 22 * 6.283 + rr(), d = 420 + rr() * 700; clouds.setMatrixAt(i, m4.compose(v3.set(Math.cos(a) * d + m.goal.x / 2, 210 + rr() * 170, Math.sin(a) * d + m.goal.z / 2), q4.setFromAxisAngle(UP, rr() * 6), s3.set(1.6 + rr() * 2.6, .9 + rr(), 1.4 + rr() * 2))) } } clouds.frustumCulled = false; sc.add(clouds); await rest();
    // the old map goes, the new one takes its place
    for (const k of [...ghosts.keys()]) dropGhost(k); for (const o of others.values()) undo(o); others.clear(); if (scene) { const old = scene; for (const o of [jeep, blob, bits, pop1, wind, warm.g]) old.remove(o); old.traverse(o => { if (o.userData.keep) return; o.geometry?.dispose(); if (o.isInstancedMesh) o.dispose(); if (o.material && !KEEP.has(o.material)) { o.material.uniforms?.map?.value?.dispose(); o.material.dispose() } if (o.isLight) o.shadow?.map?.dispose() }) }
    down1.length = 0; for (const f of FLY) f.m.visible = false; P = p; M = m; L = l; scene = sc; sc.add(...FLY.map(f => f.m)); sky = sk; sea = se; lavas = hot; sun = sn; beam = bm; mills = ml; sets = st; pic = pc; land = LITE ? sc.children.filter(o => o.userData.land) : []; DUST = [L.g[0], L.sand[0], L.road, '#c9c4d2', '#e4f8ff', L.mud[0], '#d9b27c']; for (const t of PT) t.l = 0; sc.add(pop1, wind, jeep, blob, bits); document.body.dataset.biome = p.biome;
    spec = sp; mode = sp.d ? 'made' : sp.level === 'p' ? 'party' : sp.level ? 'random' : 'daily'; key = (sp.level || '') + (sp.no ?? sp.day) + (sp.w ? '-' + sp.w : ''); car = C.newCar(M); prev = { ...car }; started = false; lx = 1e9; camYaw = P.yaw; snapCam = true; smallMap(); dataOf.clear();
    // ready the card for the new shapes off to one side, where the browser can
    warm ||= twin('Inky', '#4fc3ff', .5); sc.add(warm.g); await tick();
    if (gl.compileAsync) await Promise.race([gl.compileAsync(sc, cam).catch(() => {}), new Promise(r => setTimeout(r, 4000))]); if (job !== jobs) throw STOP;
    // draw the start line once, ghost and all, while the loading sign is still up: the first drawing is the slow one
    sc.add(warm.g); warm.g.visible = true; const wy = C.height(m, 0, 0); warm.g.position.set(-Math.sin(P.yaw) * -8, wy + 1.4, -Math.cos(P.yaw) * -8); jeep.position.set(0, wy + 1.4, 0); jeep.visible = true; bits.count = NP; gather(0, 0); cam.position.set(-Math.sin(P.yaw) * 10, wy + 6, -Math.cos(P.yaw) * 10); cam.lookAt(0, wy + 2, 0); cam.updateMatrixWorld(); sky.position.copy(cam.position); sea.position.set(cam.position.x, 0, cam.position.z);
    await tick(); if (job !== jobs) throw STOP; gl.render(sc, cam); gl.getContext().flush(); await tick(); await tick(); if (job !== jobs) throw STOP; warm.g.visible = false;
    building = false; $('hpic').classList.remove('wait'); busy('');
    // a party's points need to know what a good time is, so there a robot drives the map in the background. It's never shown
    parP = sp.level !== 'p' ? null : (async () => { const g = C.driving(m, m.routes[0], C.TPS * 200, sp.free ? 3 : 6); let r, t = performance.now(); do { r = g.next(); if (performance.now() - t > 4) { await new Promise(k => setTimeout(k, 8)); if (job !== jobs) return null; t = performance.now() } } while (!r.done); return r.value.done ? r.value : null })();
  }
  let lx = 1e9, lz = 1e9;
  const gather = (x, z) => { if (Math.hypot(x - lx, z - lz) < 9) return; lx = x; lz = z; for (const m of land) { const c = m.geometry.boundingSphere.center; m.visible = Math.hypot(c.x - x, c.z - z) < 660 }
    for (const s of sets) { const R = s.far() + CELL * .7; let n = 0; for (const c of s.cells) { const dx = c.x - x, dz = c.z - z; if (dx * dx + dz * dz > R * R) continue; s.im.instanceMatrix.array.set(s.mat.subarray(c.i * 16, (c.i + c.n) * 16), n * 16); s.im.instanceColor.array.set(s.col.subarray(c.i * 3, (c.i + c.n) * 3), n * 3); n += c.n }
      s.im.count = n; s.im.visible = n > 0; for (const [a, w] of [[s.im.instanceMatrix, 16], [s.im.instanceColor, 3]]) { a.clearUpdateRanges(); a.addUpdateRange(0, Math.max(1, n) * w); a.needsUpdate = true } } };

  // ---------- sound: made from tones, nothing to download ----------
  let au = null, mute = get('dc-mute', false);
  const audio = () => { if (au || mute) return au; try { const x = new AudioContext(), out = x.createGain(); out.gain.value = .5; out.connect(x.destination); const e = x.createOscillator(), e2 = x.createOscillator(), f = x.createBiquadFilter(), g = x.createGain(); e.type = 'sawtooth'; e2.type = 'square'; f.type = 'lowpass'; f.frequency.value = 400; g.gain.value = 0; e.connect(f); e2.connect(f); f.connect(g).connect(out); e.start(); e2.start(); const nb = x.createBuffer(1, x.sampleRate, x.sampleRate), d = nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; const ns = x.createBufferSource(), nf = x.createBiquadFilter(), ng = x.createGain(); ns.buffer = nb; ns.loop = true; nf.type = 'bandpass'; nf.frequency.value = 900; ng.gain.value = 0; ns.connect(nf).connect(ng).connect(out); ns.start(); au = { x, out, e, e2, f, g, nf, ng, nb } } catch {} return au };
  const beep = (f0, f1, d, type = 'square', v = .12, at = 0) => { if (!au || mute) return; const t = au.x.currentTime + at, o = au.x.createOscillator(), g = au.x.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + d); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.001, t + d); o.connect(g).connect(au.out); o.start(t); o.stop(t + d) };
  const whoosh = (f, d, v) => { if (!au || mute) return; const s = au.x.createBufferSource(), q = au.x.createBiquadFilter(), g = au.x.createGain(), t = au.x.currentTime; s.buffer = au.nb; q.type = 'lowpass'; q.frequency.value = f; g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.001, t + d); s.connect(q).connect(g).connect(au.out); s.start(t); s.stop(t + d) };
  const hum = () => { if (!au) return; const t = au.x.currentTime, on = (playing || rep && !rep.pause && rep.t < rep.t1) && !mute && !car.wet && !car.done, v = Math.hypot(car.vx, car.vz), f = 48 + (v % 12) * 5 + v * 2.2; au.e.frequency.setTargetAtTime(f, t, .05); au.e2.frequency.setTargetAtTime(f / 2, t, .05); au.f.frequency.setTargetAtTime(280 + v * 26 + (inp.gas > 0 ? 260 : 0), t, .06); au.g.gain.setTargetAtTime(on ? .07 + (inp.gas ? .035 : 0) : 0, t, .05); au.ng.gain.setTargetAtTime(on && car.on > 1 && car.slip > .3 && v > 5 ? .09 : 0, t, .04) };

  // ---------- driving ----------
  const keys = new Set(), touch = {}, inp = { gas: 0, steer: 0, tilt: 0, jump: false, slide: false, moves: true }; let car = { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, comp: [0, 0, 0, 0], qw: 1 }, prev = car, playing = false, started = false, acc = 0, log = [], over = 0, view = get('hop-cam', 0) % 4, jumpQ = 0, sent = null;
  const VIEWS = ['Chase', 'High', 'Hood', 'Bird']; const down = (...k) => k.some(x => keys.has(x));
  // by touch, a thumb stick steers by how far it's pushed. In the air it tips the nose too, and GO doesn't, so holding GO through a jump keeps the car flat
  const stick = { id: null, x: 0, y: 0, x0: 0, y0: 0 }; let tap = false;
  const read = () => {
    inp.gas = (down('KeyW', 'ArrowUp') || touch.gas && !touch.brake ? 1 : 0) - (down('KeyS', 'ArrowDown') || touch.brake ? 1 : 0); inp.steer = clamp((down('KeyD', 'ArrowRight') ? 1 : 0) - (down('KeyA', 'ArrowLeft') ? 1 : 0) + stick.x, -1, 1); inp.tilt = (down('KeyE') || touch.tr ? 1 : 0) - (down('KeyQ') || touch.tl ? 1 : 0); inp.jump = down('Space') || !!touch.jump || jumpQ > 0; inp.slide = down('ShiftLeft', 'ShiftRight') || !!touch.slide;
    if (tap && started && !car.on) inp.gas = Math.abs(stick.y) > .45 ? -Math.sign(stick.y) * .98 : car.gas0 === 2 ? 0 : car.gas0;
    return inp.gas || inp.steer || inp.tilt || inp.jump };
  function restart() { if (!M || building) return; standAll(); car = C.newCar(M); prev = { ...car }; acc = 0; log = []; started = false; over = 0; jumpQ = 0; sent = null; rep = null; runNo++; sentTo = 0; show('play'); playing = true; camYaw = P.yaw; snapCam = true; $('hhint').hidden = !!race; moveGhosts(0) }
  function show(s) { if (s !== 'replay') rep = null; if (s === 'menu' || s === 'wait') live.close(); root.dataset.s = s; document.body.classList.toggle('driving', s === 'play' || s === 'replay'); if (s !== 'play') { playing = s === 'end'; keys.clear(); letGo() } }
  addEventListener('keydown', e => { if (e.target.closest?.('input,textarea,select') || e.ctrlKey || e.metaKey || e.altKey) return; const s = root.dataset.s;
    if (document.body.classList.contains('menu') || Lobby.active) return;
    if ((e.code === 'Enter' || e.code === 'KeyT') && !e.repeat && live.chat && !race && (s === 'play' || s === 'end' || s === 'replay') && !e.target.closest?.('button')) { e.preventDefault(); live.open(); return }
    if (s === 'replay') { const k = { ArrowLeft: -2, ArrowRight: 2 }[e.code]; if (k) { e.preventDefault(); repSeek(rep.t + k * C.TPS); return } if (e.code === 'Escape') { repStop(); return } if (e.code === 'Space' && !e.target.closest?.('button')) { e.preventDefault(); if (!e.repeat) repPause(); return } }
    if (e.code === 'KeyC' && !e.repeat) { nextCam(); return } if (e.code === 'KeyM' && !e.repeat) { $('hmute').click(); return } if (e.code === 'KeyN' && !e.repeat && s === 'menu' && tab === 'random') { $('hnew').click(); return }
    if (e.code === 'KeyR' && !e.repeat && s !== 'menu' && s !== 'wait') { if (!car.done || !race) restart(); return } if (e.code === 'Escape' && s === 'play' && !race) { menu(); return }
    if (/^(Arrow|Space|Key[WASDQE]|Shift)/.test(e.code)) { if (s === 'play') { e.preventDefault(); audio(); tapMode(false); keys.add(e.code); if (e.code === 'Space' && !e.repeat) jumpQ = 3 } } });
  addEventListener('keyup', e => keys.delete(e.code)); addEventListener('blur', () => keys.clear());
  // ---------- touch ----------
  const tapMode = v => { if (tap !== v) { tap = v; root.classList.toggle('tap', v) } }; if (matchMedia('(hover:none) and (pointer:coarse)').matches) tapMode(true);
  root.addEventListener('pointerdown', e => { if (e.pointerType === 'touch') tapMode(true) }, true);
  const zone = $('hzone'), pad = $('hpad'), knob = pad.firstElementChild, REACH = 46, btns = [...document.querySelectorAll('#htouch [data-t]')], held = new Map(); let spots = [];
  const curve = v => { const a = Math.max(0, Math.min(1, Math.abs(v)) - .1) / .9; return Math.sign(v) * Math.pow(a, 1.35) };
  const lift = () => { stick.id = null; stick.x = stick.y = 0; pad.style.transform = knob.style.transform = ''; pad.classList.remove('on') };
  zone.addEventListener('pointerdown', e => { if (stick.id !== null) return; e.preventDefault(); audio(); stick.id = e.pointerId; try { zone.setPointerCapture(e.pointerId) } catch {} stick.x0 = e.clientX; stick.y0 = e.clientY; pad.style.transform = ''; const b = pad.getBoundingClientRect(); pad.style.transform = `translate(${e.clientX - b.left - b.width / 2}px,${e.clientY - b.top - b.height / 2}px)`; pad.classList.add('on') });
  zone.addEventListener('pointermove', e => { if (e.pointerId !== stick.id) return; let x = e.clientX - stick.x0, y = e.clientY - stick.y0;
    if (Math.abs(x) > REACH * 1.5) { stick.x0 += x - Math.sign(x) * REACH * 1.5; x = Math.sign(x) * REACH * 1.5 }   // pushed too far: the middle follows, so turning back is quick
    stick.x = curve(x / REACH); stick.y = clamp(y / REACH, -1, 1); knob.style.transform = `translate(${clamp(x, -REACH, REACH)}px,${clamp(y, -REACH, REACH) * .6}px)` });
  for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) zone.addEventListener(n, e => { if (e.pointerId === stick.id) lift() });
  // the buttons share one set of fingers: a thumb between two presses both, and one that rolls from GO to JUMP or DRIFT keeps GO held
  const press = () => { for (const b of btns) { const k = b.dataset.t; let v = false; for (const h of held.values()) if (h.on.has(k) || k === 'gas' && h.gas) v = true; if (v && !touch[k] && k === 'jump') jumpQ = 3; if (!!touch[k] !== v) { touch[k] = v; b.classList.toggle('on', v) } } };
  const under = e => { const h = held.get(e.pointerId); if (!h) return; const near = new Set(); for (const [k, x, y, R] of spots) if (Math.hypot(e.clientX - x, e.clientY - y) < R + 13) near.add(k); if (!near.size) { if (h.gas) near.add('gas'); else for (const k of h.on) near.add(k) } h.on = near; h.gas = !near.has('brake') && (h.gas || near.has('gas')); press() };
  for (const b of btns) { b.addEventListener('pointerdown', e => { e.preventDefault(); audio(); spots = btns.map(o => { const q = o.getBoundingClientRect(); return [o.dataset.t, q.left + q.width / 2, q.top + q.height / 2, q.width / 2] }); held.set(e.pointerId, { on: new Set([b.dataset.t]), gas: b.dataset.t === 'gas' }); try { b.setPointerCapture(e.pointerId) } catch {} under(e) }); b.addEventListener('pointermove', under); for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(n, e => { if (held.delete(e.pointerId)) press() }) }
  const letGo = () => { held.clear(); press(); lift() };
  for (const n of ['contextmenu', 'touchstart', 'touchmove']) $('htouch').addEventListener(n, e => e.preventDefault(), { passive: false });
  for (const n of ['gesturestart', 'dblclick']) root.addEventListener(n, e => { if (root.dataset.s === 'play') e.preventDefault() }, { passive: false });
  addEventListener('blur', letGo); document.addEventListener('visibilitychange', letGo); addEventListener('resize', letGo);
  let flash = 0; const toast = (t, ms = 1300) => { $('htoast').textContent = t; $('htoast').hidden = false; clearTimeout(flash); flash = setTimeout(() => { $('htoast').hidden = true }, ms) };
  const nextCam = () => { view = (view + 1) % 4; put('hop-cam', view); snapCam = true; toast('Camera: ' + VIEWS[view]) };
  $('hrp').onclick = repPause; $('hrv').onclick = repSpeed; $('hrc').onclick = nextCam; $('hrx').onclick = repStop; $('hrbar').oninput = () => { rep.drag = true; repSeek(+$('hrbar').value) }; $('hrbar').onchange = () => { if (rep) rep.drag = false; root.focus({ preventScroll: true }) }; $('hwatch').onclick = () => lastRun && replay(...lastRun);
  $('hcam').onclick = nextCam; $('hre').onclick = restart; $('hquit').onclick = () => menu();
  $('hmute').onclick = () => { mute = !mute; put('dc-mute', mute); $('hmute').textContent = mute ? 'SOUND OFF' : 'SOUND ON'; $('hmute').classList.toggle('off', mute); if (au) au.out.gain.value = mute ? 0 : .5; else audio() }; $('hmute').textContent = mute ? 'SOUND OFF' : 'SOUND ON'; $('hmute').classList.toggle('off', mute);
  function sim() {
    if (car.t % C.GHOST_EVERY === 0) C.snap(car, log); C.step(car, inp, M); knock(); if (jumpQ) jumpQ--; const e = car.ev, y = car.y - .9;
    if (e & C.EV.jump) { beep(240, 620, .16, 'square', .1); popT = JET; LEAN.lit = 1.7; LEAN.vy -= .9;
      // sparks leave from the edge of the ring, straight out of the car's underside, and the ring of light lands right below it
      qa.set(car.qx, car.qy, car.qz, car.qw); const n = LITE ? 7 : 14; for (let i = 0; i < n; i++) { const a = i / n * 6.283, p = v3.set(Math.cos(a) * .5, -.5, Math.sin(a) * .5).applyQuaternion(qa), d = f3.set(Math.cos(a) * 3.4, -7, Math.sin(a) * 3.4).applyQuaternion(qa); puff(car.x + p.x, car.y + p.y, car.z + p.z, i % 3 ? '#27b9ff' : '#ffffff', car.vx * .8 + d.x, d.y, car.vz * .8 + d.z, .34, .5) }
      const p = v3.set(0, -.5, 0).applyQuaternion(qa); pop1.position.set(car.x + p.x, y + .25, car.z + p.z); burst(6, car.x + p.x, y, car.z + p.z, [DUST[car.surf]], 5, 1.4, .5, .9, 3) }
    // a nose-down jump: a blast out of the back, and streaks of wind straight away
    if (e & C.EV.zip) { const h = Math.hypot(car.vx, car.vz) || 1, X = car.vx / h, Z = car.vz / h; for (let i = 0; i < (LITE ? 8 : 18); i++) puff(car.x - X * 2 + (Math.random() - .5) * 1.6, car.y - .2 + Math.random() * .5, car.z - Z * 2 + (Math.random() - .5) * 1.6, ['#ffd84a', '#ff9a3a', '#ffffff'][i % 3], -X * (4 + Math.random() * 9), 1 + Math.random() * 2, -Z * (4 + Math.random() * 9), .45, .7); windM.opacity = still ? 0 : .8; whoosh(1700, .4, .32); beep(180, 900, .28, 'sawtooth', .07); toast('BOOST!', 700) }
    // swerving: bright sparks off the back wheels once it's really pushing
    if (car.zip > .45 && car.on > 1 && car.t % (LITE ? 12 : 6) === 0) { const w = car.t & 8 ? 1 : -1, sy = Math.sin(camYaw), cy = Math.cos(camYaw); puff(car.x + sy * 1.7 + cy * w, y + .15, car.z + cy * 1.7 - sy * w, car.zip > .75 ? '#6ff0e0' : '#ffd84a', car.vx * .4, 1.6, car.vz * .4, .32, .34) }
    if (e & C.EV.land && prevVy < -2.5) LEAN.vy += Math.max(-1.5, prevVy * .11); if (e & C.EV.land && prevVy < -7) { whoosh(420, .16, .16); burst(8, car.x, y, car.z, [DUST[car.surf]], 5, 1.6, .5, .9, 4) } if (e & C.EV.bump) { whoosh(900, .16, .25); shake = .18 }
    if (car.on > 1 && car.slip > .3 && car.t % 5 === 0) puff(car.x + (Math.random() - .5) * 2, y, car.z + (Math.random() - .5) * 2, DUST[car.surf], 0, 1.4, 0, .5, .9);
    if (car.on > 1 && car.surf < 6 && car.t % (LITE ? 16 : 7) === 0) { const v = Math.hypot(car.vx, car.vz); if (v > 9) { const w = car.t & 1 ? 1 : -1, sy = Math.sin(camYaw), cy = Math.cos(camYaw); puff(car.x + sy * 1.7 + cy * w, y + .1, car.z + cy * 1.7 - sy * w, DUST[car.surf], car.vx * .18, 1.1 + Math.random(), car.vz * .18, .55, .35 + v * .02, 1) } }
    prevVy = car.vy;
    if (e & C.EV.splash) { over = 1; tellLive(performance.now(), 'wet'); tries.wet++; if (mode === 'daily') put('hop-tries', tries); whoosh(1400, .7, .45); beep(500, 90, .5, 'sine', .15); burst(50, car.x, .3, car.z, ['#ffffff', L.sea[1], '#d6fbff'], 8, 12, 1, 1.5, 22); toast('SPLASH! Back to the start') }
    if (e & C.EV.goal) { C.snap(car, log); if (!race) { lastRun = [Int16Array.from(log), car.t, 'Your run']; tellLive(performance.now(), 'done') } [523, 659, 784, 1047].forEach((f, i) => beep(f, f, .2, 'square', .12, i * .1)); burst(100, car.x, car.y + 3, car.z, HUES, 12, 12, 2.2, .9, 12); finish() }
  }
  let prevVy = 0, shake = 0, camYaw = 0, snapCam = true, menuT = 0; const camP = new THREE.Vector3(), look = new THREE.Vector3(), f3 = new THREE.Vector3(), pos = new THREE.Vector3(), quat = new THREE.Quaternion();
  function camera(dt) {
    const s = root.dataset.s; if (cam.view && s !== 'menu') cam.clearViewOffset();
    // the menu: the jeep is parked on the start line and looks at you, next to the panel; while a party's next map loads, a slow turn around the goal
    if (s === 'menu') { menuT += dt * (still ? 0 : 1); const w = root.clientWidth, h = root.clientHeight, a = P.yaw + .3 + Math.sin(menuT * .16) * .16, d = w < 760 ? 13 : 9.2, x = Math.sin(a) * d, z = Math.cos(a) * d, y = C.height(M, 0, 0), side = w > 640 ? $('hmenu').getBoundingClientRect().right / 2 : 0; cam.position.set(x, Math.max(y + 2.9, C.height(M, x, z) + 1.6), z); cam.up.copy(UP); cam.lookAt(0, y + 1.9, 0); cam.fov = 48; cam.setViewOffset(w, h, -side, 0, w, h); snapCam = true; return v3.set(0, y, 0) }
    if (s === 'wait') { menuT += dt * (still ? 0 : .07); const y = M.goal.y, R = 74 + Math.sin(menuT * .7) * 8, a = P.yaw + .5 + menuT, x = M.goal.x + Math.sin(a) * R, z = M.goal.z + Math.cos(a) * R; cam.position.set(x, Math.max(y + 29, C.height(M, x, z) + 14), z); cam.up.copy(UP); cam.lookAt(M.goal.x, y, M.goal.z); cam.fov = 55; cam.updateProjectionMatrix(); return v3.set(M.goal.x, y, M.goal.z) }
    const v = Math.hypot(car.vx, car.vz), tall = cam.aspect < .8; f3.set(0, 0, -1).applyQuaternion(quat); let want = Math.atan2(-f3.x, -f3.z); if (!car.on && v > 6) want = Math.atan2(-car.vx, -car.vz); let d = want - camYaw; d -= Math.round(d / (2 * Math.PI)) * 2 * Math.PI; if (Math.hypot(f3.x, f3.z) > .3 || !car.on) camYaw += d * (snapCam ? 1 : 1 - Math.exp(-dt * (car.on ? 5.5 : 2.5)));
    const sx = Math.sin(camYaw), sz = Math.cos(camYaw), k = snapCam ? 1 : 1 - Math.exp(-dt * 11);
    if (view === 2) { cam.position.copy(v3.set(0, 1.42, -.65).applyQuaternion(quat)).add(pos); look.set(0, 1.2, -12).applyQuaternion(quat).add(pos); cam.up.set(0, 1, 0).applyQuaternion(quat).lerp(UP, .35).normalize() }
    else { const [back, up, ahead, lh] = view === 1 ? [15, 9.5, 5, .5] : view === 3 ? [10, 40, 9, 0] : [(tall ? 10.4 : 7.9) + v * .02 + (still ? 0 : clamp(LEAN.a, -10, 16) * .07), tall ? 5 : 3.75, tall ? 5 : 5.5, tall ? -.9 : .95]; v3.set(pos.x + sx * back, pos.y + up, pos.z + sz * back); const fy = Math.max(C.height(M, v3.x, v3.z), 0) + 1.3; if (v3.y < fy) v3.y = fy; if (snapCam) camP.copy(v3); else { camP.x = v3.x; camP.z = v3.z; camP.y += (v3.y - camP.y) * k } cam.position.copy(camP); look.set(pos.x - sx * ahead, pos.y + lh, pos.z - sz * ahead); cam.up.copy(UP) }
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
  function goalSign() {
    const w = root.clientWidth, h = root.clientHeight; v3.set(M.goal.x, M.goal.y + 9, M.goal.z); const away = v3.distanceTo(cam.position); v3.applyMatrix4(cam.matrixWorldInverse); const front = v3.z < 0; let x = v3.x, y = v3.y; if (front) { v3.applyMatrix4(cam.projectionMatrix); x = v3.x * w / 2; y = v3.y * h / 2 } else { const k = w * 2 / (Math.hypot(x, y) || 1); x *= k; y = Math.min(y * k, -h * .2) }
    const wide = w > h, X = w / 2 - (tap && wide ? 200 : 46), up = h / 2 - (tap && !wide ? 215 : tap && race ? 150 : 104), dn = h / 2 - (tap && !wide ? 235 : 90), f = Math.min(1, X / Math.max(1, Math.abs(x)), (y > 0 ? up : dn) / Math.max(1, Math.abs(y))), out = f < 1; mark.style.transform = `translate(${(w / 2 + x * f).toFixed(1)}px,${(h / 2 - y * f).toFixed(1)}px) translate(-50%,-100%)`;
    arrow.style.transform = `rotate(${out ? Math.atan2(x, y) + Math.PI : 0}rad)`; const t = Math.round(Math.hypot(M.goal.x - pos.x, M.goal.z - pos.z)) + ' m'; if (t !== mt) $('hdist').textContent = mt = t; mark.style.opacity = away < 26 ? .35 : 1;
  }
  let hudT = 0; const raceT = now => Math.max(0, (Math.min(now, race.over || now) - race.go) / 1000) * C.TPS;
  const hud = now => { $('htime').textContent = clock(race ? raceT(now) : car.t); goalSign(); if (++hudT % 4) return; $('hspd').textContent = Math.round(Math.hypot(car.vx, car.vy, car.vz) * 3.6); $('hsurf').textContent = car.on ? C.GROUNDS[car.surf] : 'Air'; $('hjump').classList.toggle('on', car.can); if (tap) $('tjump').classList.toggle('rdy', car.can);
    if (LITE && hudT % 12) return; mg.clearRect(0, 0, mm.width, mm.height); mg.drawImage(base, 0, 0); flag(M.goal.x, M.goal.z); for (const g of [...ghosts.values(), ...others.values(), ...[...peers.values()].filter(o => o.g?.visible)]) dot(g.g.position.x, g.g.position.z, 3, g.color, '#241d1a'); dot(pos.x, pos.z, 4.5, '#ff5f45') };

  // ---------- the loop: fixed steps for the car, as many pictures as the computer can manage ----------
  function spring(dt, s) {
    const on = s === 'play' && started && !car.wet && !car.done, fx = -2 * (car.qx * car.qz + car.qy * car.qw), fz = -(1 - 2 * (car.qx * car.qx + car.qy * car.qy)), vf = car.vx * fx + car.vz * fz, a = on ? clamp((vf - LEAN.was) / dt, -26, 30) : 0; LEAN.was = vf; LEAN.a += (a - LEAN.a) * Math.min(1, dt * 9);
    const grip = car.on ? 1 : .25, P = clamp(LEAN.a * .0052 * grip, -.12, .13), R = on ? clamp(-vf * car.wy * .0016 * grip, -.04, .04) : 0;
    for (let t = Math.min(dt, .1); t > 0; t -= 1 / 120) { const h = Math.min(t, 1 / 120); LEAN.vp += ((P - LEAN.p) * 130 - LEAN.vp * 21) * h; LEAN.p += LEAN.vp * h; LEAN.vr += ((R - LEAN.r) * 130 - LEAN.vr * 21) * h; LEAN.r += LEAN.vr * h; LEAN.vy += (-LEAN.y * 170 - LEAN.vy * 27) * h; LEAN.y = clamp(LEAN.y + LEAN.vy * h, -.13, .1) }
    hull.rotation.set(LEAN.p, 0, LEAN.r); hull.position.y = LEAN.y;
    // the ring is bright when a jump is ready, and dim in the air
    LEAN.lit += ((car.can || s !== 'play' ? 1 : .22) - LEAN.lit) * Math.min(1, dt * 14); coreM.color.setRGB(.07 * LEAN.lit, .6 * LEAN.lit, .85 * LEAN.lit); haloM.opacity = LEAN.lit;
    popT = Math.max(0, popT - dt); pop1.visible = popT > 0; pop1.material.opacity = popT * 2; pop1.scale.setScalar(.7 + (JET - popT) * 9); jet.visible = popT > 0; { const k = 1 - popT / JET; jet.scale.set(1 + k * .5, .3 + 2.6 * Math.sin(Math.min(1, k * 1.5) * 1.57), 1 + k * .5); jetM.opacity = Math.min(1, (1 - k) * 1.5) }
    const v = Math.hypot(car.vx, car.vy, car.vz), show = on && !still && view !== 3 ? clamp((v - 15) / 17, 0, 1) * .55 : 0; windM.opacity += (show - windM.opacity) * Math.min(1, dt * 6); wind.visible = windM.opacity > .01; if (!wind.visible) return;
    const l = v || 1, X = car.vx / l, Y = car.vy / l, Z = car.vz / l, k = Math.hypot(X, Z) || 1, rx = -Z / k, rz = X / k, L1 = 1 + v * .07; WS.forEach((w, i) => { w.d -= v * dt * 1.5; if (w.d < -10) { w.d += 48; w.a = Math.random() * 6.283; w.r = 3.4 + Math.random() * 7 } const c = Math.cos(w.a) * w.r, u = Math.abs(Math.sin(w.a)) * w.r, o = i * 6; windP[o] = pos.x + X * w.d + rx * c; windP[o + 1] = pos.y + Y * w.d + u; windP[o + 2] = pos.z + Z * w.d + rz * c; windP[o + 3] = windP[o] + X * L1; windP[o + 4] = windP[o + 1] + Y * L1; windP[o + 5] = windP[o + 2] + Z * L1 }); windG.attributes.position.needsUpdate = true;
  }
  let last = 0, drawn = 0, slow = 0, seaT = 0, lost = 0, count = 0, told = 0;
  function frame(now) {
    requestAnimationFrame(frame); if (document.hidden || building || !scene) { last = now; return }
    // the menu's view turns slowly, so it needs far fewer pictures than driving does
    const s = root.dataset.s, idle = s === 'menu' || s === 'wait' || Lobby.active || document.body.classList.contains('menu'); if (idle && now - drawn < (LITE ? 95 : 30)) return; if (Lobby.active) { last = now; return }
    const raw = (now - last) / 1000 || .016; last = drawn = now; const dt = Math.min(raw, .1);
    // too slow for this computer: fewer dots, then no shadows, then shorter grass; it never stops moving
    if (raw < .5 && !idle) { if (raw > .03) slow += raw; else slow = Math.max(0, slow - raw * .7); if (slow > 1.6) { slow = 0; lost++; if (shadows) { shadows = false; sun.castShadow = false } else if (ratio > .55) { ratio = Math.max(.5, ratio * .78); resize() } else if (range > 30) { range *= .7; lx = 1e9 } } }
    if (race && !race.over && s === 'play') { const n = Math.ceil((race.go - now) / 1000); if (n !== count) { count = n; if (n > 0 && n < 4) { toast(String(n)); beep(440, 440, .12) } else if (n === 0) { toast('GO!'); beep(880, 880, .3) } } if (now >= race.go && !started && !car.done && !car.wet) started = true; if (now - told > 300) { told = now; const r = v => Math.round(v * 1000) / 1000; Lobby.at([r(car.x), r(car.y), r(car.z), r(car.qx), r(car.qy), r(car.qz), r(car.qw), car.done ? 1 : 0]) } }
    if (playing && (race || !document.body.classList.contains('menu'))) { const any = read(); if (!race && !started && any && s === 'play') { started = true; tries.n++; if (mode === 'daily') put('hop-tries', tries); $('hhint').hidden = true }
      if (started && !car.done && !car.wet) { acc += dt; while (acc >= 1 / C.TPS && !car.done && !car.wet) { Object.assign(prev, car); sim(); acc -= 1 / C.TPS } } else acc = 0;
      if (car.wet) { over -= dt; if (over <= 0) restart() } }
    if (rep) repStep(dt); else if (started && s === 'play' && !race) tellLive(now);
    const k = rep || car.done || car.wet || !started ? 1 : acc * C.TPS; pos.set(prev.x + (car.x - prev.x) * k, prev.y + (car.y - prev.y) * k, prev.z + (car.z - prev.z) * k); quat.set(prev.qx, prev.qy, prev.qz, prev.qw).slerp(q4.set(car.qx, car.qy, car.qz, car.qw), k);
    if (car.wet) pos.y -= (1 - over) * 3; jeep.position.copy(pos); jeep.quaternion.copy(s === 'menu' ? q4.setFromAxisAngle(UP, P.yaw + Math.PI - .32) : quat); const inCar = view === 2 && (s === 'play' || s === 'replay'); jeep.visible = !inCar;
    spring(dt, s);
    wheels.forEach(({ h, w }, i) => { const y = -.8 + Math.min(.45, car.comp[i]); h.position.y += (y - h.position.y) * Math.min(1, dt * 30); const c = springs[i], top = -.02 + LEAN.y - Math.sin(LEAN.p) * WH[i][1] + Math.sin(LEAN.r) * WH[i][0] * .74; c.position.y = top; c.scale.y = Math.max(.2, top - h.position.y); if (i < 2) h.rotation.y = -car.steer * .5; w.rotation.x = -car.spin });
    const g = C.groundAt(M, pos.x, pos.y, pos.z), gy = Math.max(g.y, 0), up = pos.y - gy; blob.position.set(pos.x, gy + .1, pos.z); blob.quaternion.setFromUnitVectors(UP, v3.set(g.y < 0 ? 0 : g.nx, g.y < 0 ? 1 : g.ny, g.y < 0 ? 0 : g.nz)); blob.scale.setScalar(clamp(1.1 - up * .03, .5, 1.1)); blob.material.opacity = car.wet ? 0 : up > 1.8 || !shadows ? .4 : .12;
    moveGhosts(s === 'menu' ? (now / 1000 * C.TPS) % 7200 : car.t + (rep || car.done || car.wet || !started ? 0 : acc * C.TPS)); moveOthers(now); movePeers(now, dt); moveBits(dt); moveFly(dt); const at = camera(dt); gather(at.x, at.z);
    if (!still) { seaT += dt; for (const m of mills) m.rotation.z += dt * .8; beam.material.opacity = .24 + Math.sin(seaT * 2) * .08 } sea.material.uniforms.t.value = seaT; if (lavas) lavas.material.uniforms.t.value = seaT; sea.material.uniforms.eye.value.copy(cam.position); sea.position.set(cam.position.x, 0, cam.position.z); sky.position.copy(cam.position);
    sun.target.position.copy(at); sun.position.copy(at).addScaledVector(SUN, 110); cam.updateMatrixWorld(); if (s === 'play' || rep) hud(now); hum(); gl.render(scene, cam);
  }

  // ---------- times, ghosts and the board ----------
  let board = null, rank = 0, tab = 'daily', tries = { n: 0, wet: 0 }; const dataOf = new Map(), pick = new Set(['me']);
  const call = async (path, body) => { const r = await fetch(API + path, { ...(body ? { method: 'POST', headers: { 'content-type': 'text/plain' }, body: JSON.stringify(body) } : {}), signal: AbortSignal.timeout(9000) }); if (!r.ok) throw new Error(r.status); return r.json() };
  // your best on this map: today's, or one of the last twelve numbered maps you finished
  const boardOf = () => mode === 'daily' ? day : mode === 'made' && spec.code ? 'm-' + spec.code : '', placed = () => `You're #${rank} of ${board.count}${mode === 'daily' ? ' today' : ''}`;   // only the daily map and published maps have a shared board
  const ver = () => spec?.v === 3 ? '3b' : C.BOARD, saved = () => { if (mode === 'daily') { const b = get('hop-best3', null); return b?.day === day && b.v === C.BOARD ? b : null } if (spec.draft) { const r = spec.draft.run; return r?.of === Club.mark(spec.d) ? { k: key, v: C.BOARD, t: r.t, g: r.g } : null } return get('hop-maps', []).find(b => b.k === key && b.v === ver()) || null };
  const save = () => { if (mode === 'daily') put('hop-best3', best); else if (spec.draft) { spec.draft.run = { t: best.t, g: best.g, of: Club.mark(spec.d) }; Club.saveDraft(spec.draft) } else put('hop-maps', [best, ...get('hop-maps', []).filter(b => b.k !== key || b.v !== ver())].slice(0, 12)) };
  async function load() { const k = key; try { const b = await call(`/hopper?day=${boardOf()}&id=${me}&v=${C.BOARD}`); if (k !== key) return; board = b; rank = b.rank; if (best && !b.mine || best && b.mine.t > best.t) await send(); $('hbnote').textContent = '' } catch { if (k === key) $('hbnote').textContent = "Can't reach the leaderboard right now. You can still drive, and your best time is kept." } if (k === key) paint() }
  async function send() { const k = key, to = boardOf(); if (!best || !to) return; const r = await call('/hopper', { v: C.BOARD, day: to, id: me, name: get('dc-nick', 'Driver'), t: best.t, g: best.g }); if (k === key) { board = r; rank = r.rank } }
  async function toggle(k, name) { if (pick.has(k)) { pick.delete(k); dropGhost(k) } else { if (pick.size >= 6) { $('hbnote').textContent = 'You can race 6 ghosts at once. Take one off first.'; return } pick.add(k); await wake(k, name) } paint() }
  async function wake(k, name) { const w = key; if (!dataOf.has(k)) { if (k === 'me') return; try { const g = un64((await call(`/hopper/ghost?day=${boardOf()}&n=${k}&v=${C.BOARD}`)).g); if (w !== key) return; dataOf.set(k, g) } catch { pick.delete(k); $('hbnote').textContent = "That ghost didn't load. Try again."; return } } if (pick.has(k)) addGhost(k, name, dataOf.get(k), k === 'me' ? '#ffffff' : '') }
  async function watch(k, name, t) { const w = key; if (!dataOf.has(k)) { try { if (k === 'me') throw 0; const g = await call(`/hopper/ghost?day=${boardOf()}&n=${k}&v=${C.BOARD}`); if (w !== key) return; dataOf.set(k, un64(g.g)); t = g.t } catch { $('hbnote').textContent = $('hevs').textContent = "That run didn't load. Try again."; return } } const s = root.dataset.s; if (w === key && (s === 'menu' || s === 'end')) replay(dataOf.get(k), t, k === 'me' ? 'Your best' : name) }
  function paint() {
    const rows = (boardOf() && board?.top || []).map(r => ({ k: r.me ? 'me' : String(r.n), name: r.name, t: r.t, me: r.me, r: r.r })); if (best && !rows.some(r => r.me)) rows.push({ k: 'me', name: get('dc-nick', 'You'), t: best.t, me: true, r: boardOf() && rank || '–' }); rows.sort((a, b) => a.t - b.t);
    for (const el of document.querySelectorAll('.hboard')) { el.innerHTML = rows.length ? rows.map(r => `<li class="${r.me ? 'me' : ''}"><em>${{ 1: '🥇', 2: '🥈', 3: '🥉' }[r.r] || r.r}</em><span>${esc(r.name)}</span><b>${clock(r.t)}</b><button type="button" data-k="${r.k}" data-n="${esc(r.name)}" aria-pressed="${pick.has(r.k)}">${pick.has(r.k) ? 'RACING' : 'RACE'}</button><button type="button" class="hw" data-w="${r.k}" data-n="${esc(r.name)}" data-t="${r.t}" title="Watch" aria-label="Watch ${esc(r.name)}'s run"><svg width="13" height="14" viewBox="0 0 24 26" aria-hidden="true"><path d="M3 2.5v21l19-10.500z" fill="currentColor"/></svg></button></li>`).join('') : '<li><span>No times yet. Be the first!</span></li>'; el.querySelectorAll('[data-w]').forEach(b => { b.onclick = () => watch(b.dataset.w, b.dataset.n, +b.dataset.t) }); el.querySelectorAll('[data-k]').forEach(b => { b.onclick = () => toggle(b.dataset.k, b.dataset.k === 'me' ? 'Your best' : b.dataset.n) }) }
    const t = best || boardOf() && board?.top?.[0]; $('hbest').textContent = t ? clock(t.t, 3) : ''; $('hbestw').textContent = best ? 'your best' : t ? 'fastest' : ''; $('hrank').textContent = !boardOf() ? (spec.draft ? '' : `Map ${spec.no}`) : best && rank ? placed() + '.' : board?.count ? `${board.count} on the board${mode === 'daily' ? ' today' : ''}.` : '';
    const st = get('hop-streak', { n: 0, last: '' }), on = st.n > 1 && Date.parse(day) - Date.parse(st.last) <= 864e5; $('hstreak').hidden = !on; $('hstreak').textContent = `${st.n} days in a row`;
  }
  function menu() { show('menu'); paint(); playing = false; Lobby.ping?.() }
  async function finish() {
    if (race) return raceDone();
    const t = car.t, old = best?.t, isBest = !best || t < best.t, daily = mode === 'daily', shared = !!boardOf(); started = false; if (isBest) { best = { k: key, v: ver(), day, t, g: b64(log) }; save(); dropGhost('me'); dataOf.set('me', Int16Array.from(log)) }
    if (daily) { const st = get('hop-streak', { n: 0, last: '' }); if (st.last !== day) { const y = new Date(Date.parse(day) - 864e5).toISOString().slice(0, 10); put('hop-streak', { n: st.last === y ? st.n + 1 : 1, last: day }) } }
    $('hetime').textContent = clock(t); $('hehead').textContent = isBest ? (old ? 'NEW BEST!' : 'YOU MADE IT!') : 'FINISHED!'; const vs = old && !isBest ? `${((t - old) / C.TPS).toFixed(2)} s behind your best` : old ? `${((old - t) / C.TPS).toFixed(2)} s faster than before` : ''; $('hevs').textContent = vs;
    $('herank').textContent = spec.draft ? 'Your map can be finished, so you can publish it now!' : !shared ? `Map ${spec.no}${M.score ? ` · score ${M.score}` : ''}` : isBest ? 'Saving your time…' : rank ? placed() : ''; const run = sent = {}; setTimeout(() => { if (sent === run && car.done) { show('end'); if (pick.has('me')) wake('me', 'Your best'); paint() } }, 1100);
    const days = get('hop-streak', { n: 1 }).n; $('hestreak').textContent = `Try ${tries.n} · ${tries.wet} splash${tries.wet === 1 ? '' : 'es'}${daily ? ` · ${days} day${days === 1 ? '' : 's'} in a row` : ''}`; $('henew').hidden = daily; $('hshare').hidden = !!spec.draft; $('henew').textContent = spec.draft ? 'BACK TO THE EDITOR' : mode === 'made' ? 'MORE PLAYER MAPS' : 'NEW MAP';
    if (isBest && shared) { const k = key; try { await send(); if (k !== key) return; $('herank').textContent = rank ? placed() : '' } catch (e) { if (k !== key) return; $('herank').textContent = e.message === '429' ? 'Too many times sent from this network. Yours is saved on this computer.' : "Couldn't reach the leaderboard. Your time is saved and will be sent next time." } paint() }
  }
  const SITE = 'https://logdegret.github.io/infinitian/hopper.html', code = sp => sp.d ? 'm-' + sp.code : sp.v === 3 ? (sp.level === 'x' ? 'x' : '') + sp.no : C.MAPS + sp.level + sp.no + (sp.w ? '-' + sp.w : ''), link = () => mode === 'daily' || spec.draft ? SITE : `${SITE}?map=${code(spec)}`;   // links from before (v3) had no version in them
  const copy = async (b, text, was) => { try { await navigator.clipboard.writeText(text); b.textContent = 'COPIED!' } catch { prompt('Copy this:', text) } setTimeout(() => { b.textContent = was }, 1600) };
  $('hshare').onclick = () => { const w = Math.min(8, tries.wet); copy($('hshare'), `Island Hopper ${mode === 'daily' ? day.slice(5).replace('-', '/') : spec.d ? spec.title : 'map ' + spec.no}\n🚙${'💦'.repeat(w)}${tries.wet > w ? '…' : ''}🏁 ${clock(best.t)}${boardOf() && rank ? `\n🏆 #${rank} of ${board.count}` : ''}\n${link()}`, 'SHARE') };
  const nick = $('hname'); nick.value = get('dc-nick', ''); nick.onchange = () => { const v = nick.value.trim().slice(0, 14), no = rudeName(v); $('hnnote').textContent = no ? "That name isn't allowed. Pick another one." : ''; if (no) { nick.select(); return } if (v) { put('dc-nick', v); live.name(v) } if (best) send().then(paint, () => {}) };
  $('hgo').onclick = $('heagain').onclick = () => { if (building) return; if (mode === 'daily' && !(LOCAL && q.get('day')) && nyDay() > day) return location.reload(); audio(); au?.x.resume?.(); restart(); root.focus() }; $('hemenu').onclick = menu;
  const nyClock = new Intl.DateTimeFormat('en-GB', { timeZone: 'America/New_York', hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false });
  const next = () => { const [h, m, c] = nyClock.format(new Date()).split(':').map(Number), l = 86400 - (h % 24) * 3600 - m * 60 - c, two = n => String(n).padStart(2, '0'), t = mode === 'made' ? (spec.draft ? (best ? 'Ready to publish' : 'Reach the goal to publish it') : 'By ' + esc(spec.by)) : mode === 'random' ? (M?.score ? `Map score <b class="num">${M.score}</b>` : 'From the old map maker') : nyDay() !== day ? "Today's new map is ready!" : `New map in <b class="num">${two(l / 3600 | 0)}:${two((l / 60 | 0) % 60)}:${two(l % 60)}</b>`; document.querySelectorAll('.hnext').forEach(e => { if (e.innerHTML !== t) e.innerHTML = t }) }; setInterval(() => { if (!document.hidden && root.dataset.s !== 'play') next() }, 1000);

  // ---------- daily and random ----------
  const quiet = f => f.catch(e => { if (e !== STOP) { console.error(e); fail("The map didn't load. Try again.") } });
  const NAMES = { e: 'Easy', n: 'Normal', h: 'Hard', x: 'Extreme' }, SHADE = { e: '#2f8a63', n: '#8d9384', h: '#efae48', x: '#ee5a41' }; let maker = C.MAPS, want = null, made = null, where = get('hop-world', 'any');
  const old = () => made ? Promise.resolve(made) : import('./hopper-core3.js?v=1').then(m => made = m);
  const meter = v => { $('hsc').style.setProperty('--v', v); $('hsc').dataset.b = v < 39 ? 0 : v < 75 ? 1 : 2; $('hscv').style.left = clamp(v, 11, 88) + '%'; $('hscv').textContent = v };
  const same = (a, b) => a.level === b.level && a.no === b.no && (a.w || '') === (b.w || '') && (a.v || C.MAPS) === (b.v || C.MAPS), kept = () => get('hop-saved', []).filter(m => NAMES[m.level] && Number.isInteger(m.no)).slice(0, 12);
  function settings() {   // the map settings show the map you're looking at
    $('hlv').style.setProperty('--lv', SHADE[level]); $('hlv').children[1].textContent = NAMES[level]; for (const b of document.querySelectorAll('#hdif button')) { b.setAttribute('aria-checked', b.dataset.lv === level); b.disabled = maker === 3 && !'nx'.includes(b.dataset.lv) } $('hver').value = maker;
    const s = spec?.level && M?.score; $('hscore').disabled = maker === 3; $('hsc').style.opacity = maker === 3 ? .35 : 1; if (s && !building) { $('hscore').value = s; meter(s) } $('hany').hidden = want === null || maker === 3;
    const l = kept(); $('hsave').setAttribute('aria-pressed', !!spec?.level && l.some(m => same(m, spec))); $('hsaved').innerHTML = l.map((m, i) => `<button type="button" class="num" data-i="${i}" style="--lv:${SHADE[m.level]}"><i></i>${m.no}</button>`).join(''); for (const b of $('hsaved').children) b.onclick = () => { const m = l[b.dataset.i]; maker = m.v || C.MAPS; random(m.no, m.level, true, m.w) };
    $('hworld').value = where; $('hworld').disabled = maker === 3;
  }
  const pop = on => { $('hset').hidden = !on; $('hlv').setAttribute('aria-expanded', on) }, board_ = on => { $('hmain').hidden = on; $('hlbv').hidden = !on; $('hplv').hidden = true };
  async function open(sp) {
    tab = sp.d ? 'made' : sp.level ? 'random' : 'daily'; const rnd = tab === 'random', made = tab === 'made'; board_(false); $('hmade').hidden = !made; if (made) { pop(false); $('hmt').textContent = sp.title; $('hmx').textContent = sp.draft ? 'Edit' : 'Report'; $('hmx').disabled = false } for (const b of document.querySelectorAll('.hfoot [data-m]')) b.hidden = b.dataset.m === tab && !made; document.querySelector('.hfoot .hrow').classList.toggle('four', made); $('hrnd').hidden = $('hlv').hidden = $('hsave').hidden = !rnd; $('hday').hidden = rnd; $('hmain').classList.toggle('rnd', rnd || made); $('hbnote').textContent = ''; show('menu'); for (const id of ['hbest', 'hbestw', 'hrank']) $(id).textContent = ''; $('hlbt').textContent = $('hlbh').textContent = rnd || sp.draft ? 'Times' : 'Leaderboard'; document.querySelectorAll('.hboard').forEach(e => { e.innerHTML = '<li><span>…</span></li>' });
    if (rnd) { level = sp.level; $('hno').value = sp.no; settings() } else if (made) { $('hday').textContent = sp.draft ? 'Test drive' : 'Player map'; $('hday').title = '' } else { pop(false); $('hday').textContent = '#' + (Math.round((Date.parse(day) - Date.parse(C.DAY0)) / 864e5) + 1); $('hday').title = new Date(day + 'T12:00').toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' }) }
    try { if (!/lobby=/.test(location.search) && !LOCAL) history.replaceState(null, '', sp.draft ? '?draft=' + sp.draft.id : rnd || made ? `?map=${code(sp)}` : location.pathname) } catch {}
    await world(sp); if (rnd) settings(); best = saved(); board = null; rank = 0; tries = tab === 'daily' && get('hop-tries', null)?.day === day ? get('hop-tries') : { day, n: 0, wet: 0 }; pick.clear(); pick.add('me'); if (best) { dataOf.set('me', un64(best.g)); wake('me', 'Your best') } next(); paint(); if (tab === 'daily') live.join(day); if (boardOf()) await load();
  }
  const daily = () => quiet(open({ day })), random = (no, lv = level, free = false, w = '') => quiet(open({ level: lv, no, free, ...(w && maker !== 3 ? { w } : {}), ...(maker === 3 ? { v: 3 } : {}) }));
  const fresh = () => quiet((async () => { let no, w; for (let i = 0; i < 4; i++) { const x = Math.random(); if (maker === 3) { if (!'nx'.includes(level)) level = 'n'; no = (await old()).anyMap(level, x) } else { w = where === 'any' ? C.anyWorld(Math.random()) : where === 'old' ? '' : where; const pool = level + (w && '-' + w); no = want === null ? C.anyMap(pool, x) : C.mapLike(pool, want, x) } if (no !== spec?.no) break } await random(no, level, false, w) })());
  const typed = () => { const v = $('hno').value.replace(/\D/g, '').slice(0, 9); if (v && +v !== spec?.no) random(+v, level, true, spec?.w); else if (spec?.level) $('hno').value = spec.no };
  $('hnew').onclick = fresh; $('henew').onclick = () => spec.draft ? edit() : mode === 'made' ? (menu(), players()) : fresh(); $('hno').onchange = typed; $('hno').onkeydown = e => { if (e.key === 'Enter') $('hno').blur() }; $('hlink').onclick = () => copy($('hlink'), link(), 'COPY MAP LINK');
  $('hlv').onclick = () => pop($('hset').hidden); $('hmenu').addEventListener('pointerdown', e => { if (!$('hset').hidden && !e.target.closest('#hset,#hlv')) pop(false) }); $('hset').addEventListener('keydown', e => { if (e.key === 'Escape') { pop(false); $('hlv').focus() } });
  for (const b of document.querySelectorAll('#hdif button')) b.onclick = () => { if (level !== b.dataset.lv) { level = b.dataset.lv; settings(); fresh() } };
  $('hdif').onkeydown = e => { const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]; if (!d) return; e.preventDefault(); const l = [...$('hdif').children].filter(b => !b.disabled), b = l[clamp(l.findIndex(b => b.dataset.lv === level) + d, 0, l.length - 1)]; b.focus(); b.click() };
  $('hscore').oninput = () => meter(+$('hscore').value); $('hscore').onchange = () => { want = +$('hscore').value; settings(); fresh() }; $('hany').onclick = () => { want = null; settings() };
  $('hworld').onchange = () => { where = $('hworld').value; put('hop-world', where); fresh() };
  $('hver').onchange = () => { maker = +$('hver').value; if (maker === 3 && !'nx'.includes(level)) level = 'n'; settings(); fresh() };
  $('hsave').onclick = () => { if (!spec?.level || building) return; const l = kept(), m = { level: spec.level, no: spec.no, ...(spec.w ? { w: spec.w } : {}), ...(spec.v ? { v: spec.v } : {}) }; put('hop-saved', l.some(x => same(x, m)) ? l.filter(x => !same(x, m)) : [m, ...l].slice(0, 12)); settings() };

  // ---------- maps by players ----------
  const edit = () => { location.href = 'hopper-edit.html' + (spec?.draft ? '?draft=' + spec.draft.id : '') };
  const play = no => quiet((async () => { busy('Loading the map…'); let m; try { m = await Club.map(no) } catch { busy(''); $('hplw').textContent = $('hbnote').textContent = "Can't reach the player maps right now. Try again in a moment."; if (!scene) await daily(); return } const d = m && C.tidy(m.d); if (!d) { busy(''); if (!scene) await daily(); $('hbnote').textContent = 'That player map was taken down.'; return } await open({ level: 'c', no, code: no, d, title: m.title, by: m.by, free: true }) })());
  let sort = 'new';
  async function players() {
    $('hmain').hidden = $('hlbv').hidden = true; $('hplv').hidden = false; const want = sort; for (const b of $('hpls').children) b.setAttribute('aria-pressed', b.dataset.s === sort); $('hplw').textContent = 'Loading…'; $('hpll').innerHTML = '';
    try { const l = await Club.list(sort); if (want !== sort) return; $('hplw').textContent = l.length ? '' : 'Nobody has published a map yet. Yours could be the first!';
      $('hpll').innerHTML = l.map(m => `<li><i style="background:${LOOK[m.b]?.g[0] || '#8d9384'}"></i><span><b>${esc(m.title)}</b><small>by ${esc(m.by)} · ${m.n === 1 ? '1 finish' : m.n + ' finishes'}${m.best ? ' · best ' + clock(m.best) : ''}</small></span><button type="button" data-c="${esc(m.code)}" aria-label="Play ${esc(m.title)}">PLAY</button></li>`).join(''); for (const b of $('hpll').querySelectorAll('button')) b.onclick = () => { if (!building) play(b.dataset.c) } } catch { if (want === sort) $('hplw').textContent = "Can't reach the player maps right now. Try again in a moment." }
  }
  for (const b of $('hpls').children) b.onclick = () => { sort = b.dataset.s; players() }; $('hplx').onclick = () => { board_(false); $('hgo').focus() }; $('hmake').onclick = () => { location.href = 'hopper-edit.html' };
  $('hmx').onclick = async () => { const b = $('hmx'), c = spec?.code; if (spec?.draft) return edit(); if (!c || !confirm('Report this map for a rude name or something nasty?')) return; b.disabled = true; try { await Club.ask('report', { code: c }); b.textContent = 'Reported' } catch { b.disabled = false; $('hbnote').textContent = "The report didn't go through. Try again." } };
  $('hlb').onclick = () => { board_(true); $('hlbx').focus() }; $('hlbx').onclick = () => { board_(false); $('hlb').focus() };
  for (const b of document.querySelectorAll('[data-m]')) b.onclick = () => { board_(false); if (b.dataset.m === 'party') Lobby.open(); else if (b.dataset.m === 'made') players(); else if (b.dataset.m !== tab) b.dataset.m === 'daily' ? daily() : fresh() };

  // ---------- party: the same map for everyone, everyone at once ----------
  const SECS = 180, HEAD = 12;   // a round, and how much of it is for getting ready
  HQ.play = async o => {
    race = null; raceSoon = true; clearTimeout(HQ.t); show('wait'); $('hbig2').hidden = false; $('hbig2').firstElementChild.textContent = `RACE ${o.round + 1} OF ${o.rounds}`; const end = Date.now() + o.left, go = end - (SECS - HEAD) * 1000, rnd = Lobby.rng(o.seed); let x = 0; for (let i = 0; i <= o.round; i++) x = rnd();
    try { const w = C.anyWorld(x * 997 % 1); await world({ level: 'p', no: C.anyMap('p' + (w && '-' + w), x), w }) } catch (e) { if (e !== STOP) { console.error(e); o.submit(0, "the map didn't load") } return }
    $('hbig2').hidden = true; best = null; board = null; tries = { n: 0, wet: 0 }; audio(); const wait = Math.max(3300, go - Date.now()), total = Math.hypot(M.goal.x, M.goal.z); count = 99; race = { go: performance.now() + wait, over: 0, submit: o.submit, near: total, total }; raceSoon = false; restart(); if (wait > 4500) toast('Get ready!'); root.focus();
    const r = race; HQ.t = setTimeout(() => { if (race === r && !r.over) { r.over = performance.now(); const d = Math.hypot(M.goal.x - car.x, M.goal.z - car.z); r.submit(Math.round(300 * clamp(1 - d / total, 0, 1)), Math.round(d) + ' m to go'); toast("Time's up!") } }, Math.max(1000, end - Date.now() - 1500));
  };
  async function raceDone() { const r = race, T = raceT(performance.now()); r.over = performance.now(); clearTimeout(HQ.t); started = false; toast(`Finished in ${clock(T)}! Waiting for the others…`, 9e3); const ink = await Promise.race([parP, new Promise(k => setTimeout(k, 3000))]), par = ink ? ink.t : 45 * C.TPS; r.submit(clamp(Math.round(300 + 700 * par / T), 400, 2000), clock(T).replace(':', 'm ') + 's') }
  HQ.stop = () => { clearTimeout(HQ.t); race = null; raceSoon = false; playing = false; $('hbig2').hidden = true; if (scene) show('wait') };
  HQ.home = () => { HQ.stop(); show('menu'); if (mode === 'party' || !scene || building) { tab === 'random' ? fresh() : daily() } else paint() };
  HQ.live = heard;

  requestAnimationFrame(frame);
  if (LOCAL) window.HOP = { inp, peers, live, replay, get rep() { return rep }, get log() { return log }, get cam() { return cam }, C, get M() { return M }, get car() { return car }, keys, restart, gl, ghosts, others, get race() { return race }, get building() { return building }, get mode() { return mode }, get spec() { return spec }, get stats() { return { lost, ratio, shadows, range, tris: gl.info.render.triangles, calls: gl.info.render.calls, geos: gl.info.memory.geometries, tex: gl.info.memory.textures } } };
  const o = HQ.o, w = (q.get('map') || '').match(/^(?:4([enhx])|(x?))(\d{1,9})(?:-([slfjm]))?$/), mine = (q.get('map') || '').match(/^m-([A-Z2-9]{6})$/), dr = Club.drafts().find(x => x.id === q.get('draft')), dd = dr && C.tidy(dr.d); HQ.o = null;
  if (o) await HQ.play(o); else if (w) { maker = w[1] ? C.MAPS : 3; await random(+w[3], w[1] || w[2] || 'n', true, w[1] && w[4] || '') } else if (mine) await play(mine[1]); else if (dd && !C.trouble(dd).length) await quiet(open({ level: 'c', no: 'draft-' + dr.id, d: dd, draft: { ...dr, d: dd }, title: dr.title || 'Your map', by: '', free: true })); else await daily();
}
