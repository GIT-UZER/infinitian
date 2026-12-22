// Island Hopper: the game itself. Map and car: hopper-core.js. Looks: hopper-art.js.
import * as C from './hopper-core.js?v=2';
import { makeArt, LOOK } from './hopper-art.js?v=2';
const $ = id => document.getElementById(id), get = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d } catch { return d } }, put = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)) } catch {} };
const API = /^(localhost|127\.0\.0\.1)$/.test(location.hostname) ? 'http://localhost:8787' : 'https://deepcut-answers.logankao99.workers.dev';
const LITE = get('dc-lite', null) ?? (/\bCrOS\b/.test(navigator.userAgent) || navigator.deviceMemory <= 4 || navigator.hardwareConcurrency <= 2), still = matchMedia('(prefers-reduced-motion:reduce)').matches;
const nyDay = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York' }).format(new Date()), esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const clock = t => { const s = t / C.TPS, m = Math.floor(s / 60); return m + ':' + (s - m * 60).toFixed(2).padStart(5, '0') }, tick = () => new Promise(r => setTimeout(r)), clamp = (v, a, b) => Math.min(b, Math.max(a, v));
// a random code for this browser, so only you can improve your own time
const me = (() => { let v = get('hop-id', ''); if (!/^[a-z0-9]{12,40}$/.test(v)) { v = [...crypto.getRandomValues(new Uint8Array(12))].map(b => b.toString(16).padStart(2, '0')).join(''); put('hop-id', v) } return v })();
const b64 = a => { const u = new Uint8Array(Int16Array.from(a).buffer); let s = ''; for (const b of u) s += String.fromCharCode(b); return btoa(s) }, un64 = s => { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return new Int16Array(u.buffer) };

const day = (/^(localhost|127\.0\.0\.1)$/.test(location.hostname) && new URLSearchParams(location.search).get('day')) || nyDay(), info = C.dayInfo(day), root = $('game'), say = t => { $('hload').textContent = t };
let best = get('hop-best2', null); if (best?.day !== day) best = null;
let tries = get('hop-tries', null); if (tries?.day !== day) tries = { day, n: 0, wet: 0 };
const fail = why => { say(why); $('hgo').hidden = true; if (!$('hagain')) { const b = document.createElement('button'); b.id = 'hagain'; b.textContent = 'TRY AGAIN'; b.onclick = () => location.reload(); $('hload').after(b) } };

main().catch(e => { console.error(e); fail(/WebGL/i.test(e.message) ? "This browser can't show 3D right now. Close some tabs, or try another browser." : "The game didn't load. Check your connection.") });

async function main() {
  $('hday').textContent = new Date(day + 'T12:00').toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });
  const P = C.plan(day, info.variant); $('hkind').textContent = `${LOOK[P.biome].name} · ${C.KINDS[P.kind]}`; document.body.dataset.biome = P.biome;
  say('Loading the 3D parts…'); const lib = import('https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.min.js');
  // the map is built in small steps, so a slow computer never freezes
  const gen = C.build(P); let r, t0 = performance.now(); do { r = gen.next(); if (performance.now() - t0 > 12) { await tick(); t0 = performance.now() } } while (!r.done);
  const M = r.value, THREE = await lib; say('Painting the islands…');
  const gl = new THREE.WebGLRenderer({ antialias: !LITE, powerPreference: 'high-performance' }), scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(62, 1, .25, 2400), art = makeArt(THREE, LITE), L = LOOK[P.biome];
  root.prepend(gl.domElement); gl.domElement.addEventListener('webglcontextlost', e => { e.preventDefault(); playing = false; show('menu'); fail('The 3D picture stopped. Your best time is saved.') });
  let ratio = Math.min(devicePixelRatio, LITE ? 1 : 2), shadows = !LITE, range = LITE ? 48 : 85;
  const resize = () => { const w = root.clientWidth || 1, h = root.clientHeight || 1; gl.setPixelRatio(ratio); gl.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix() }; new ResizeObserver(resize).observe(root); resize();
  gl.toneMapping = THREE.ACESFilmicToneMapping; gl.toneMappingExposure = 1.12; scene.fog = new THREE.Fog(L.fog, 140, LITE ? 620 : 1250); scene.background = new THREE.Color(L.fog);
  scene.add(new THREE.HemisphereLight('#c4dcf5', L.g[0], 1.35)); const sun = new THREE.DirectionalLight(L.sun, 3.3); scene.add(sun, sun.target); const SUN = new THREE.Vector3(-.5, .8, -.42).normalize();
  if (shadows) { gl.shadowMap.enabled = true; gl.shadowMap.type = THREE.PCFSoftShadowMap; sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -60, right: 60, top: 60, bottom: -60, near: 1, far: 220 }); sun.shadow.bias = -.0008; sun.shadow.normalBias = .12 }
  const matte = art.matte(), gloss = art.paint(), sky = art.sky(M), sea = art.sea(M, LITE); scene.add(sky, sea);
  for (const _ of art.ground(M, scene, matte)) if (performance.now() - t0 > 12) { await tick(); t0 = performance.now() }

  // ---------- things on the ground: every kind is one shape drawn many times, and only those near you ----------
  const SMALL = new Set(['grass', 'flowers', 'lavender', 'mushroom', 'pebbles', 'bones', 'stump', 'leaves', 'fern', 'shell', 'reeds', 'bush']), BIG = new Set(['barn', 'mill', 'light', 'tower', 'house0', 'house1', 'house2', 'house3', 'boat', 'searock']), CELL = 20;
  const shapes = art.props(P.biome), by = {}, sets = [], m4 = new THREE.Matrix4(), q4 = new THREE.Quaternion(), v3 = new THREE.Vector3(), s3 = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0), tint = new THREE.Color();
  for (const p of M.props) { const k = p.k === 'house' ? 'house' + (p.v * 4 | 0) : p.k; (by[k] ||= []).push(p) }
  for (const k in by) {
    const list = by[k], small = SMALL.has(k), big = BIG.has(k), key = p => Math.floor(p.x / CELL) * 8192 + Math.floor(p.z / CELL); if (!big || LITE) list.sort((a, b) => key(a) - key(b));
    const n = list.length, mat = new Float32Array(n * 16), col = new Float32Array(n * 3), cells = [];
    list.forEach((p, i) => { m4.compose(v3.set(p.x, p.y - (small ? .03 : .1), p.z), q4.setFromAxisAngle(UP, p.yaw), s3.setScalar(p.s)).toArray(mat, i * 16); const b = .9 + p.v * .16; tint.setRGB(b * (P.biome === 'autumn' && k === 'oak' ? .95 + p.v * .2 : 1), b, b * .98); tint.toArray(col, i * 3); const c = key(p); if (!cells.length || cells.at(-1).c !== c) cells.push({ c, x: (Math.floor(p.x / CELL) + .5) * CELL, z: (Math.floor(p.z / CELL) + .5) * CELL, i, n: 1 }); else cells.at(-1).n++ });
    const geo = art.join(shapes[k]), im = new THREE.InstancedMesh(geo, matte, n); im.instanceMatrix.array.set(mat); im.instanceColor = new THREE.InstancedBufferAttribute(col.slice(), 3); im.frustumCulled = false; im.castShadow = shadows && !small; im.receiveShadow = shadows && big; scene.add(im);
    if (!big || LITE) { im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); im.instanceColor.setUsage(THREE.DynamicDrawUsage); sets.push({ im, mat, col, cells, far: () => small ? range : big ? 520 : range * 2.6 }) }
    if (performance.now() - t0 > 12) { await tick(); t0 = performance.now() }
  }
  // weak computers don't draw ground that's lost in the haze anyway
  const land = LITE ? scene.children.filter(m => m.userData.land) : [];
  let lx = 1e9, lz = 1e9;
  const gather = (x, z) => { if (Math.hypot(x - lx, z - lz) < 9) return; lx = x; lz = z; for (const m of land) { const c = m.geometry.boundingSphere.center; m.visible = Math.hypot(c.x - x, c.z - z) < 660 }
    for (const s of sets) { const R = s.far() + CELL * .7; let n = 0; for (const c of s.cells) { const dx = c.x - x, dz = c.z - z; if (dx * dx + dz * dz > R * R) continue; s.im.instanceMatrix.array.set(s.mat.subarray(c.i * 16, (c.i + c.n) * 16), n * 16); s.im.instanceColor.array.set(s.col.subarray(c.i * 3, (c.i + c.n) * 3), n * 3); n += c.n }
      s.im.count = n; s.im.visible = n > 0; for (const [a, w] of [[s.im.instanceMatrix, 16], [s.im.instanceColor, 3]]) { a.clearUpdateRanges(); a.addUpdateRange(0, Math.max(1, n) * w); a.needsUpdate = true } } };
  const put3 = geo => { const m = new THREE.Mesh(geo, matte); m.castShadow = m.receiveShadow = shadows; const g = new THREE.Group(); g.add(m); scene.add(g); return g };
  const dg = art.decks(M); if (dg) put3(dg);
  const sg = put3(art.join(art.checks(9.4, 2, .1))); sg.position.set(-Math.sin(P.yaw) * 3.4, C.height(M, -Math.sin(P.yaw) * 3.4, -Math.cos(P.yaw) * 3.4) + .02, -Math.cos(P.yaw) * 3.4); sg.rotation.y = P.yaw;
  const la = P.isl[P.main - 1].a, goal = put3(art.join([...art.gate('#e8443f'), ...art.checks(11, 5, .06)])); goal.position.set(M.goal.x, M.goal.y + .05, M.goal.z); goal.rotation.y = la;
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.2, 260, 16, 1, true), new THREE.MeshBasicMaterial({ color: '#fff3a0', transparent: true, opacity: .3, side: THREE.DoubleSide, depthWrite: false, fog: false })); beam.position.set(M.goal.x, M.goal.y + 128, M.goal.z); scene.add(beam);
  const ring = new THREE.Mesh(new THREE.RingGeometry(C.GOAL_R - .5, C.GOAL_R, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ffe066', transparent: true, opacity: .9, depthWrite: false })); ring.position.set(M.goal.x, M.goal.y + .35, M.goal.z); scene.add(ring);
  const mills = (by.mill || []).map(p => { const g = new THREE.Mesh(art.sailGeo ||= art.join(art.sails()), matte); g.position.set(p.x + Math.sin(p.yaw) * 2.2 * p.s, p.y + 7.4 * p.s, p.z + Math.cos(p.yaw) * 2.2 * p.s); g.rotation.set(0, p.yaw, 0, 'YXZ'); g.scale.setScalar(p.s); scene.add(g); return g });
  const cg = art.join(art.cloud()), clouds = new THREE.InstancedMesh(cg, new THREE.MeshLambertMaterial({ color: '#ffffff', emissive: L.fog, emissiveIntensity: .5, transparent: true, opacity: .82, fog: false }), 22); { const rr = C.mulberry(P.seed); for (let i = 0; i < 22; i++) { const a = i / 22 * 6.283 + rr(), d = 420 + rr() * 700; clouds.setMatrixAt(i, m4.compose(v3.set(Math.cos(a) * d + M.goal.x / 2, 210 + rr() * 170, Math.sin(a) * d + M.goal.z / 2), q4.setFromAxisAngle(UP, rr() * 6), s3.set(1.6 + rr() * 2.6, .9 + rr(), 1.4 + rr() * 2))) } } clouds.frustumCulled = false; scene.add(clouds);

  // ---------- the jeep and the ghosts ----------
  const bodyGeo = art.join(art.jeep()), lampGeo = art.join(art.lamps()), wheelGeo = art.join(art.wheel()), glow = new THREE.MeshBasicMaterial({ vertexColors: true }), WH = [[-1.02, -1.42], [1.02, -1.42], [-1.02, 1.42], [1.02, 1.42]];
  const jeep = new THREE.Group(), body = new THREE.Mesh(bodyGeo, gloss); body.castShadow = true; jeep.add(body, new THREE.Mesh(lampGeo, glow));
  const wheels = WH.map(([x, z]) => { const h = new THREE.Group(), w = new THREE.Mesh(wheelGeo, matte); w.castShadow = true; h.add(w); h.position.set(x, -.67, z); jeep.add(h); return { h, w } }); scene.add(jeep);
  const blob = new THREE.Mesh(new THREE.CircleGeometry(1.5, 20).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#1b1430', transparent: true, opacity: .3, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 })); scene.add(blob);
  const label = (text, color) => { const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = 256; c.height = 56; g.font = "700 34px 'Pixelify Sans',sans-serif"; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 8; g.lineJoin = 'round'; g.strokeStyle = '#1b1430'; g.strokeText(text, 128, 28, 240); g.fillStyle = color; g.fillText(text, 128, 28, 240); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: false, fog: false })); s.scale.set(4.2, .92, 1); s.position.y = 2.9; return s };
  const HUES = ['#4fc3ff', '#ffd23c', '#b98aff', '#7ee081', '#ff8ac2', '#ff9a4a'], ghosts = new Map(); let ghostGeo = null;
  function addGhost(key, name, data, color) { if (ghosts.has(key)) return; if (!ghostGeo) { const parts = [...art.jeep('#ffffff', '#dddddd')]; for (const [x, z] of WH) for (const p of art.wheel()) { p.g.translate(x, -.67, z); parts.push(p) } ghostGeo = art.join(parts) }
    color ||= HUES.find(h => ![...ghosts.values()].some(g => g.color === h)) || HUES[0]; const g = new THREE.Group(), m = new THREE.Mesh(ghostGeo, new THREE.MeshLambertMaterial({ color, vertexColors: true, transparent: true, opacity: .5 })); g.add(m, label(name, color)); scene.add(g); ghosts.set(key, { g, d: data, n: data.length / 5, color, name, m }) }
  function dropGhost(key) { const g = ghosts.get(key); if (!g) return; scene.remove(g.g); g.m.material.dispose(); g.g.children[1].material.map.dispose(); g.g.children[1].material.dispose(); ghosts.delete(key) }
  const sb = v => (v & 255) << 24 >> 24, qa = new THREE.Quaternion(), qb = new THREE.Quaternion(), readQ = (d, i, q) => q.set(sb(d[i + 3]) / 127, sb(d[i + 3] >> 8) / 127, sb(d[i + 4]) / 127, sb(d[i + 4] >> 8) / 127).normalize();
  const moveGhosts = t => { for (const g of ghosts.values()) { const f = clamp(t / C.GHOST_EVERY, 0, g.n - 1.001), i = Math.floor(f), k = f - i, a = i * 5, d = g.d; g.g.position.set((d[a] + (d[a + 5] - d[a]) * k) / 16, (d[a + 1] + (d[a + 6] - d[a + 1]) * k) / 64, (d[a + 2] + (d[a + 7] - d[a + 2]) * k) / 16); g.m.quaternion.slerpQuaternions(readQ(d, a, qa), readQ(d, a + 5, qb), k); const near = g.g.position.distanceTo(jeep.position); g.m.material.opacity = clamp(near / 14, .16, .55); g.g.visible = near > 1.2 || !playing } };

  // ---------- dust, splashes and confetti ----------
  const NP = LITE ? 60 : 160, bits = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(.3, 0), new THREE.MeshBasicMaterial(), NP), PT = Array.from({ length: NP }, () => ({ l: 0 })); bits.frustumCulled = false; bits.setColorAt(0, tint.set('#fff')); scene.add(bits); let pi = 0;
  const puff = (x, y, z, c, vx, vy, vz, l, s, g = 0) => { const p = PT[pi]; Object.assign(p, { x, y, z, vx, vy, vz, l, t: l, s, g }); bits.setColorAt(pi, tint.set(c)); bits.instanceColor.needsUpdate = true; pi = (pi + 1) % NP };
  const burst = (n, x, y, z, cs, sp, up, l, s, g) => { for (let i = 0; i < (LITE ? n / 2 : n); i++) { const a = Math.random() * 6.283, v = Math.random() * sp; puff(x, y, z, cs[Math.random() * cs.length | 0], Math.cos(a) * v, up * (.4 + Math.random() * .8), Math.sin(a) * v, l * (.6 + Math.random() * .6), s * (.6 + Math.random()), g) } };
  const moveBits = dt => { for (let i = 0; i < NP; i++) { const p = PT[i]; if (p.l > 0) { p.l -= dt; p.vy -= p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt } const s = p.l > 0 ? p.s * Math.min(1, p.l / p.t * 1.6) : 0; bits.setMatrixAt(i, m4.makeScale(s, s, s).setPosition(p.x || 0, p.y || -50, p.z || 0)) } bits.instanceMatrix.needsUpdate = true };
  const DUST = [L.g[0], '#f3d79a', L.road, '#c9c4d2', '#e4f8ff', '#8a5f3e', '#d9b27c'];

  // ---------- sound: made from tones, nothing to download ----------
  let au = null, mute = get('dc-mute', false);
  const audio = () => { if (au || mute) return au; try { const x = new AudioContext(), out = x.createGain(); out.gain.value = .5; out.connect(x.destination); const e = x.createOscillator(), e2 = x.createOscillator(), f = x.createBiquadFilter(), g = x.createGain(); e.type = 'sawtooth'; e2.type = 'square'; f.type = 'lowpass'; f.frequency.value = 400; g.gain.value = 0; e.connect(f); e2.connect(f); f.connect(g).connect(out); e.start(); e2.start(); const nb = x.createBuffer(1, x.sampleRate, x.sampleRate), d = nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; const ns = x.createBufferSource(), nf = x.createBiquadFilter(), ng = x.createGain(); ns.buffer = nb; ns.loop = true; nf.type = 'bandpass'; nf.frequency.value = 900; ng.gain.value = 0; ns.connect(nf).connect(ng).connect(out); ns.start(); au = { x, out, e, e2, f, g, nf, ng, nb } } catch {} return au };
  const beep = (f0, f1, d, type = 'square', v = .12, at = 0) => { if (!au || mute) return; const t = au.x.currentTime + at, o = au.x.createOscillator(), g = au.x.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + d); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.001, t + d); o.connect(g).connect(au.out); o.start(t); o.stop(t + d) };
  const whoosh = (f, d, v) => { if (!au || mute) return; const s = au.x.createBufferSource(), q = au.x.createBiquadFilter(), g = au.x.createGain(), t = au.x.currentTime; s.buffer = au.nb; q.type = 'lowpass'; q.frequency.value = f; g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.001, t + d); s.connect(q).connect(g).connect(au.out); s.start(t); s.stop(t + d) };
  const hum = () => { if (!au) return; const t = au.x.currentTime, on = playing && !mute && !car.wet && !car.done, v = Math.hypot(car.vx, car.vz), f = 48 + (v % 12) * 5 + v * 2.2; au.e.frequency.setTargetAtTime(f, t, .05); au.e2.frequency.setTargetAtTime(f / 2, t, .05); au.f.frequency.setTargetAtTime(280 + v * 26 + (inp.gas > 0 ? 260 : 0), t, .06); au.g.gain.setTargetAtTime(on ? .07 + (inp.gas ? .035 : 0) : 0, t, .05); au.ng.gain.setTargetAtTime(on && car.on > 1 && car.slip > .3 && v > 5 ? .09 : 0, t, .04) };

  // ---------- driving ----------
  const keys = new Set(), touch = {}, inp = { gas: 0, steer: 0, tilt: 0, jump: false, slide: false }; let car = C.newCar(M), prev = { ...car }, playing = false, started = false, acc = 0, log = [], over = 0, view = get('hop-cam', 0) % 4, jumpQ = 0;
  const VIEWS = ['Chase', 'High', 'Hood', 'Bird']; const down = (...k) => k.some(x => keys.has(x));
  const read = () => { inp.gas = (down('KeyW', 'ArrowUp') || touch.gas ? 1 : 0) - (down('KeyS', 'ArrowDown') || touch.brake ? 1 : 0); inp.steer = (down('KeyD', 'ArrowRight') || touch.right ? 1 : 0) - (down('KeyA', 'ArrowLeft') || touch.left ? 1 : 0); inp.tilt = (down('KeyE') || touch.tr ? 1 : 0) - (down('KeyQ') || touch.tl ? 1 : 0); inp.jump = down('Space') || !!touch.jump || jumpQ > 0; inp.slide = down('ShiftLeft', 'ShiftRight') || !!touch.slide; return inp.gas || inp.steer || inp.tilt || inp.jump };
  function restart() { car = C.newCar(M); prev = { ...car }; acc = 0; log = []; started = false; over = 0; jumpQ = 0; sent = null; show('play'); playing = true; camYaw = P.yaw; snapCam = true; $('hhint').hidden = false; moveGhosts(0) }
  function show(s) { root.dataset.s = s; document.body.classList.toggle('driving', s === 'play'); if (s !== 'play') { playing = s === 'end'; keys.clear() } }
  addEventListener('keydown', e => { if (e.target.closest?.('input,textarea') || e.ctrlKey || e.metaKey || e.altKey) return; const s = root.dataset.s;
    if (document.body.classList.contains('menu')) return;
    if (e.code === 'KeyC' && !e.repeat) { nextCam(); return } if (e.code === 'KeyM' && !e.repeat) { $('hmute').click(); return }
    if (e.code === 'KeyR' && !e.repeat && s !== 'menu') { restart(); return } if (e.code === 'Escape' && s === 'play') { menu(); return }
    if (/^(Arrow|Space|Key[WASDQE]|Shift)/.test(e.code)) { if (s === 'play') { e.preventDefault(); audio(); keys.add(e.code); if (e.code === 'Space' && !e.repeat) jumpQ = 3 } } });
  addEventListener('keyup', e => keys.delete(e.code)); addEventListener('blur', () => { keys.clear(); for (const k in touch) touch[k] = false });
  for (const b of document.querySelectorAll('[data-t]')) { const k = b.dataset.t, set = v => e => { e.preventDefault(); touch[k] = v; b.classList.toggle('on', v); if (v) { audio(); if (k === 'jump') jumpQ = 3; try { b.setPointerCapture(e.pointerId) } catch {} } }; b.addEventListener('pointerdown', set(true)); for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(n, set(false)); b.addEventListener('contextmenu', e => e.preventDefault()) }
  let flash = 0; const toast = t => { $('htoast').textContent = t; $('htoast').hidden = false; clearTimeout(flash); flash = setTimeout(() => { $('htoast').hidden = true }, 1300) };
  const nextCam = () => { view = (view + 1) % 4; put('hop-cam', view); snapCam = true; toast('Camera: ' + VIEWS[view]) };
  $('hcam').onclick = nextCam; $('hre').onclick = restart; $('hquit').onclick = () => menu();
  $('hmute').onclick = () => { mute = !mute; put('dc-mute', mute); $('hmute').textContent = mute ? 'SOUND OFF' : 'SOUND ON'; if (au) au.out.gain.value = mute ? 0 : .5; else audio() }; $('hmute').textContent = mute ? 'SOUND OFF' : 'SOUND ON';
  function sim() {
    if (car.t % C.GHOST_EVERY === 0) C.snap(car, log); C.step(car, inp, M); if (jumpQ) jumpQ--; const e = car.ev, y = car.y - .9;
    if (e & C.EV.jump) { beep(240, 620, .16, 'square', .1); burst(8, car.x, y, car.z, ['#ffffff', DUST[car.surf]], 4, 2, .5, .9, 3) }
    if (e & C.EV.land && prevVy < -5) { whoosh(500, .18, .22); burst(10, car.x, y, car.z, [DUST[car.surf]], 5, 2, .5, 1, 4) } if (e & C.EV.bump) { whoosh(900, .16, .3); shake = .35 }
    if (car.on > 1 && car.slip > .3 && car.t % 5 === 0) puff(car.x + (Math.random() - .5) * 2, y, car.z + (Math.random() - .5) * 2, DUST[car.surf], 0, 1.4, 0, .5, .9);
    prevVy = car.vy;
    if (e & C.EV.splash) { over = 1; tries.wet++; put('hop-tries', tries); whoosh(1400, .7, .45); beep(500, 90, .5, 'sine', .15); burst(50, car.x, .3, car.z, ['#ffffff', L.sea[1], '#d6fbff'], 8, 12, 1, 1.5, 22); toast('SPLASH! Back to the start') }
    if (e & C.EV.goal) { C.snap(car, log); [523, 659, 784, 1047].forEach((f, i) => beep(f, f, .2, 'square', .12, i * .1)); burst(100, car.x, car.y + 3, car.z, HUES, 12, 12, 2.2, .9, 12); finish() }
  }
  let prevVy = 0, shake = 0, camYaw = P.yaw, snapCam = true, menuT = 0; const camP = new THREE.Vector3(), look = new THREE.Vector3(), f3 = new THREE.Vector3(), pos = new THREE.Vector3(), quat = new THREE.Quaternion();
  function camera(dt) {
    if (root.dataset.s === 'menu') { menuT += dt * (still ? 0 : .07); const g = M.gaps[0], at = M.path[g ? g.from : 20], mid = v3.set(at[0], 5, at[1]), R = 74 + Math.sin(menuT * .7) * 8, a = P.yaw + .5 + menuT, x = mid.x + Math.sin(a) * R, z = mid.z + Math.cos(a) * R; cam.position.set(x, Math.max(34, C.height(M, x, z) + 14), z); cam.lookAt(mid.x - Math.cos(a) * 16, 5, mid.z + Math.sin(a) * 16); cam.fov = 55; cam.updateProjectionMatrix(); return mid }
    const v = Math.hypot(car.vx, car.vz); f3.set(0, 0, -1).applyQuaternion(quat); let want = Math.atan2(-f3.x, -f3.z); if (!car.on && v > 6) want = Math.atan2(-car.vx, -car.vz); let d = want - camYaw; d -= Math.round(d / (2 * Math.PI)) * 2 * Math.PI; if (Math.hypot(f3.x, f3.z) > .3 || !car.on) camYaw += d * (snapCam ? 1 : 1 - Math.exp(-dt * (car.on ? 5.5 : 2.5)));
    const sx = Math.sin(camYaw), sz = Math.cos(camYaw), k = snapCam ? 1 : 1 - Math.exp(-dt * 11);
    if (view === 2) { cam.position.copy(v3.set(0, 1.42, -.65).applyQuaternion(quat)).add(pos); look.set(0, 1.2, -12).applyQuaternion(quat).add(pos); cam.up.set(0, 1, 0).applyQuaternion(quat).lerp(UP, .35).normalize() }
    else { const [back, up, ahead, lh] = view === 1 ? [15, 9.5, 5, .5] : view === 3 ? [10, 40, 9, 0] : [8.8 + v * .05, 4.3, 5, .9]; v3.set(pos.x + sx * back, pos.y + up, pos.z + sz * back); const fy = Math.max(C.height(M, v3.x, v3.z), 0) + 1.3; if (v3.y < fy) v3.y = fy; if (snapCam) camP.copy(v3); else { camP.x = v3.x; camP.z = v3.z; camP.y += (v3.y - camP.y) * k } cam.position.copy(camP); look.set(pos.x - sx * ahead, pos.y + lh, pos.z - sz * ahead); cam.up.copy(UP) }
    if (shake > 0 && !still) { shake -= dt; cam.position.y += Math.sin(shake * 70) * shake * .4 } cam.lookAt(look); cam.fov += ((view === 2 ? 72 : 60) + (still ? 0 : v * .42) - cam.fov) * (snapCam ? 1 : Math.min(1, dt * 5)); cam.updateProjectionMatrix(); snapCam = false; return pos;
  }

  // ---------- the little map, and the arrow to the goal ----------
  const mm = $('hmap'), mg = mm.getContext('2d'), base = document.createElement('canvas'), MS = 170 / Math.max(M.NX, M.NZ); mm.width = base.width = Math.ceil(M.NX * MS); mm.height = base.height = Math.ceil(M.NZ * MS);
  { const g = base.getContext('2d'), im = g.createImageData(base.width, base.height), c2 = {}; const hex = h => c2[h] || (c2[h] = [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16))), K = [L.g[0], '#fbe3a4', L.road, '#b3adbd', '#9fe2fb', '#a2714a']; for (let y = 0; y < base.height; y++) for (let x = 0; x < base.width; x++) { const k = Math.min(M.NZ - 1, y / MS | 0) * M.NX + Math.min(M.NX - 1, x / MS | 0); if (M.H[k] > 0) im.data.set([...hex(K[M.SF[k]]), 255], (y * base.width + x) * 4) } g.putImageData(im, 0, 0);
    g.fillStyle = '#e8743c'; for (const d of M.decks) { g.save(); g.translate((d.x - M.x0) / C.STEP * MS, (d.z - M.z0) / C.STEP * MS); g.rotate(-d.yaw); g.fillStyle = d.kind === 'ramp' ? '#ff7a2c' : '#8a5a3a'; const w = Math.max(2, d.hw * 2 / C.STEP * MS), h = d.hl * 2 / C.STEP * MS; g.fillRect(-w / 2, -h / 2, w, h); g.restore() } }
  const dot = (x, z, r, c) => { mg.beginPath(); mg.arc((x - M.x0) / C.STEP * MS, (z - M.z0) / C.STEP * MS, r, 0, 7); mg.fillStyle = c; mg.fill(); mg.lineWidth = 1.5; mg.strokeStyle = '#1b1430'; mg.stroke() };
  let hudT = 0; const hud = () => { $('htime').textContent = clock(car.t); if (++hudT % 4) return; $('hspd').textContent = Math.round(Math.hypot(car.vx, car.vy, car.vz) * 3.6); $('hsurf').textContent = car.on ? C.GROUNDS[car.surf] : 'Air'; $('hjump').classList.toggle('on', car.can);
    const dx = M.goal.x - pos.x, dz = M.goal.z - pos.z; $('hdist').textContent = Math.round(Math.hypot(dx, dz)) + ' m'; cam.getWorldDirection(f3); $('harrow').style.transform = `rotate(${Math.atan2(dx, -dz) - Math.atan2(f3.x, -f3.z)}rad)`;
    mg.clearRect(0, 0, mm.width, mm.height); mg.drawImage(base, 0, 0); dot(0, 0, 3, '#ffffff'); dot(M.goal.x, M.goal.z, 4.5, '#ffe066'); for (const g of ghosts.values()) dot(g.g.position.x, g.g.position.z, 2.5, g.color); dot(pos.x, pos.z, 4, '#e8443f') };

  // ---------- the loop: fixed steps for the car, as many pictures as the computer can manage ----------
  let last = 0, slow = 0, fast = 0, seaT = 0, lost = 0;
  function frame(now) {
    requestAnimationFrame(frame); if (document.hidden) { last = now; return } const raw = (now - last) / 1000 || .016; last = now; const dt = Math.min(raw, .1), s = root.dataset.s;
    // too slow for this computer: fewer dots, then no shadows, then shorter grass; it never stops moving
    if (raw < .5) { if (raw > .03) slow += raw; else slow = Math.max(0, slow - raw * .7); if (slow > 1.6) { slow = 0; lost++; if (shadows) { shadows = false; sun.castShadow = false } else if (ratio > .55) { ratio = Math.max(.5, ratio * .78); resize() } else if (range > 30) { range *= .7; lx = 1e9 } } }
    if (playing && !document.body.classList.contains('menu')) { const any = read(); if (!started && any && s === 'play') { started = true; tries.n++; put('hop-tries', tries); $('hhint').hidden = true }
      if (started && !car.done && !car.wet) { acc += dt; while (acc >= 1 / C.TPS && !car.done && !car.wet) { Object.assign(prev, car); sim(); acc -= 1 / C.TPS } } else acc = 0;
      if (car.wet) { over -= dt; if (over <= 0) restart() } }
    const k = car.done || car.wet || !started ? 1 : acc * C.TPS; pos.set(prev.x + (car.x - prev.x) * k, prev.y + (car.y - prev.y) * k, prev.z + (car.z - prev.z) * k); quat.set(prev.qx, prev.qy, prev.qz, prev.qw).slerp(q4.set(car.qx, car.qy, car.qz, car.qw), k);
    if (car.wet) pos.y -= (1 - over) * 3; jeep.position.copy(pos); jeep.quaternion.copy(quat); const inCar = view === 2 && s === 'play'; jeep.visible = !inCar;
    wheels.forEach(({ h, w }, i) => { const y = -.8 + Math.min(.45, car.comp[i]); h.position.y += (y - h.position.y) * Math.min(1, dt * 30); if (i < 2) h.rotation.y = -car.steer * .5; w.rotation.x = -car.spin });
    const g = C.groundAt(M, pos.x, pos.y, pos.z), gy = Math.max(g.y, 0), up = pos.y - gy; blob.position.set(pos.x, gy + .1, pos.z); blob.quaternion.setFromUnitVectors(UP, v3.set(g.y < 0 ? 0 : g.nx, g.y < 0 ? 1 : g.ny, g.y < 0 ? 0 : g.nz)); blob.scale.setScalar(clamp(1.1 - up * .03, .5, 1.1)); blob.material.opacity = car.wet ? 0 : up > 1.8 || !shadows ? .4 : .12;
    moveGhosts(s === 'menu' ? (now / 1000 * C.TPS) % 7200 : car.t + (car.done || car.wet || !started ? 0 : acc * C.TPS)); moveBits(dt); const at = camera(dt); gather(at.x, at.z);
    if (!still) { seaT += dt; for (const m of mills) m.rotation.z += dt * .8; beam.material.opacity = .24 + Math.sin(seaT * 2) * .08 } sea.material.uniforms.t.value = seaT; sea.material.uniforms.eye.value.copy(cam.position); sea.position.set(cam.position.x, 0, cam.position.z); sky.position.copy(cam.position);
    sun.target.position.copy(at); sun.position.copy(at).addScaledVector(SUN, 110); if (s === 'play') hud(); hum(); gl.render(scene, cam);
  }

  // ---------- the board ----------
  const INKY = { key: 'inky', name: 'Inky' }, inky = await (async () => { await tick(); const r = C.drive(M); return r.done ? r : null })(); let board = null, sent = null, rank = 0, pick = new Set(get('hop-pick2', { day: '' }).day === day ? get('hop-pick2').k : ['inky', 'me']), dataOf = new Map();
  if (inky) dataOf.set('inky', Int16Array.from(inky.ghost)); if (best) dataOf.set('me', un64(best.g));
  const call = async (path, body) => { const r = await fetch(API + path, { ...(body ? { method: 'POST', headers: { 'content-type': 'text/plain' }, body: JSON.stringify(body) } : {}), signal: AbortSignal.timeout(9000) }); if (!r.ok) throw new Error(r.status); return r.json() };
  async function load() { try { board = await call(`/hopper?day=${day}&id=${me}`); rank = board.rank; if (best && !board.mine || best && board.mine > best.t) await send(); $('hbnote').textContent = '' } catch { $('hbnote').textContent = "Can't reach the leaderboard right now. You can still drive, and your best time is kept." } paint() }
  async function send() { if (!best) return; const r = await call('/hopper', { day, id: me, name: get('dc-nick', 'Driver'), t: best.t, g: best.g }); board = r; rank = r.rank }
  async function toggle(k, name) { if (pick.has(k)) { pick.delete(k); dropGhost(k) } else { if (pick.size >= 6) { $('hbnote').textContent = 'You can race 6 ghosts at once. Take one off first.'; return } pick.add(k); await wake(k, name) } put('hop-pick2', { day, k: [...pick] }); paint() }
  async function wake(k, name) { if (!dataOf.has(k)) { if (k === 'me' || k === 'inky') return; try { dataOf.set(k, un64((await call(`/hopper/ghost?day=${day}&n=${k}`)).g)) } catch { pick.delete(k); $('hbnote').textContent = "That ghost didn't load. Try again."; return } } if (pick.has(k)) addGhost(k, name, dataOf.get(k), k === 'me' ? '#ffffff' : k === 'inky' ? '#ff7a6a' : '') }
  function paint() {
    const rows = (board?.top || []).map(r => ({ k: r.me ? 'me' : String(r.n), name: r.name, t: r.t, me: r.me, r: r.r })); if (best && !rows.some(r => r.me)) rows.push({ k: 'me', name: get('dc-nick', 'You'), t: best.t, me: true, r: rank || '–' }); if (inky) rows.push({ k: 'inky', name: 'Inky (robot)', t: inky.t, r: '🐙' }); rows.sort((a, b) => a.t - b.t);
    for (const el of document.querySelectorAll('.hboard')) { el.innerHTML = rows.length ? rows.map(r => `<li class="${r.me ? 'me' : ''}"><em>${{ 1: '🥇', 2: '🥈', 3: '🥉' }[r.r] || r.r}</em><span>${esc(r.name)}</span><b>${clock(r.t)}</b><button type="button" data-k="${r.k}" data-n="${esc(r.name)}" aria-pressed="${pick.has(r.k)}">${pick.has(r.k) ? 'RACING' : 'RACE'}</button></li>`).join('') : '<li><span>No times yet. Be the first!</span></li>'; el.querySelectorAll('button').forEach(b => { b.onclick = () => toggle(b.dataset.k, b.dataset.k === 'me' ? 'Your best' : b.dataset.k === 'inky' ? 'Inky' : b.dataset.n) }) }
    $('hbest').textContent = best ? `Your best ${clock(best.t)}${rank ? ` · #${rank} of ${board.count}` : ''}` : inky ? `Inky's time to beat: ${clock(inky.t)}` : '';
  }
  function menu() { show('menu'); paint(); playing = false; Lobby.ping?.() }
  async function finish() {
    const t = car.t, old = best?.t, isBest = !best || t < best.t; started = false; if (isBest) { best = { day, t, g: b64(log) }; put('hop-best2', best); dropGhost('me'); dataOf.set('me', Int16Array.from(log)) }
    const st = get('hop-streak', { n: 0, last: '' }); if (st.last !== day) { const y = new Date(Date.parse(day) - 864e5).toISOString().slice(0, 10); put('hop-streak', { n: st.last === y ? st.n + 1 : 1, last: day }) }
    $('hetime').textContent = clock(t); $('hehead').textContent = isBest ? (old ? 'NEW BEST!' : 'YOU MADE IT!') : 'FINISHED!'; const vs = old && !isBest ? `${((t - old) / C.TPS).toFixed(2)} s behind your best` : old ? `${((old - t) / C.TPS).toFixed(2)} s faster than before` : ''; const vi = inky ? (t <= inky.t ? `You beat Inky by ${((inky.t - t) / C.TPS).toFixed(2)} s` : `Inky was ${((t - inky.t) / C.TPS).toFixed(2)} s faster`) : ''; $('hevs').textContent = [vs, vi].filter(Boolean).join(' · ');
    $('herank').textContent = isBest ? 'Saving your time…' : rank ? `You're #${rank} of ${board.count} today` : ''; const run = sent = {}; setTimeout(() => { if (sent === run && car.done) { show('end'); if (pick.has('me')) wake('me', 'Your best'); paint() } }, 1100);
    const line = st => { const s = get('hop-streak', { n: 1 }); $('hestreak').textContent = `Try ${tries.n} · ${tries.wet} splash${tries.wet === 1 ? '' : 'es'} · ${s.n} day${s.n === 1 ? '' : 's'} in a row` }; line();
    if (isBest) { try { await send(); $('herank').textContent = rank ? `You're #${rank} of ${board.count} today` : '' } catch (e) { $('herank').textContent = e.message === '429' ? 'Too many times sent from this network. Yours is saved on this computer.' : "Couldn't reach the leaderboard. Your time is saved and will be sent next time." } paint() }
  }
  $('hshare').onclick = async () => { const w = Math.min(8, tries.wet), text = `Island Hopper ${day.slice(5).replace('-', '/')}\n🚙${'💦'.repeat(w)}${tries.wet > w ? '…' : ''}🏁 ${clock(best.t)}${rank ? `\n🏆 #${rank} of ${board.count}` : ''}\nhttps://logdegret.github.io/infinitian/hopper.html`; try { await navigator.clipboard.writeText(text); $('hshare').textContent = 'COPIED!' } catch { prompt('Copy your result:', text) } setTimeout(() => { $('hshare').textContent = 'SHARE' }, 1600) };
  const nick = $('hname'); nick.value = get('dc-nick', ''); nick.onchange = () => { const v = nick.value.trim().slice(0, 14); if (v) put('dc-nick', v); if (best) send().then(paint, () => {}) };
  $('hgo').onclick = $('heagain').onclick = () => { if (nyDay() > day) return location.reload(); audio(); au?.x.resume?.(); restart(); root.focus() }; $('hemenu').onclick = menu;
  const next = () => { const [h, m] = new Intl.DateTimeFormat('en-GB', { timeZone: 'America/New_York', hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date()).split(':').map(Number), l = 1440 - (h % 24) * 60 - m; document.querySelectorAll('.hnext').forEach(e => { e.textContent = nyDay() !== day ? "Today's new map is ready!" : `New map in ${l / 60 | 0} h ${l % 60} min` }) }; next(); setInterval(next, 30e3);
  for (const k of [...pick]) if (k === 'inky' || k === 'me') await wake(k, k === 'me' ? 'Your best' : 'Inky');
  gl.compile(scene, cam); show('menu'); say(''); $('hgo').hidden = false; $('hgo').disabled = false; paint(); requestAnimationFrame(frame);
  load().then(async () => { for (const k of [...pick]) if (!ghosts.has(k)) { const r = board?.top.find(x => String(x.n) === k); if (r) await wake(k, r.name); else if (k !== 'me' && k !== 'inky') pick.delete(k) } paint() });
  if (/^(localhost|127\.0\.0\.1)$/.test(location.hostname)) window.HOP = { M, C, get car() { return car }, keys, restart, gl, ghosts, inky, get stats() { return { lost, ratio, shadows, range, tris: gl.info.render.triangles, calls: gl.info.render.calls } } };
}
