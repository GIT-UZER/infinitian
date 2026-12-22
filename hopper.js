// Island Hopper: the game itself. Map and car: hopper-core.js. Looks: hopper-art.js.
// Three ways to play: the daily map (with a leaderboard), any numbered map, and races against friends in a party (lobby.js).
import * as C from './hopper-core.js?v=3';
import { makeArt, LOOK } from './hopper-art.js?v=3';
const $ = id => document.getElementById(id), get = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d } catch { return d } }, put = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)) } catch {} };
const API = /^(localhost|127\.0\.0\.1)$/.test(location.hostname) ? 'http://localhost:8787' : 'https://deepcut-answers.logankao99.workers.dev';
const LITE = get('dc-lite', null) ?? (/\bCrOS\b/.test(navigator.userAgent) || navigator.deviceMemory <= 4 || navigator.hardwareConcurrency <= 2), still = matchMedia('(prefers-reduced-motion:reduce)').matches;
const nyDay = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York' }).format(new Date()), esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const clock = t => { const s = t / C.TPS, m = Math.floor(s / 60); return m + ':' + (s - m * 60).toFixed(2).padStart(5, '0') }, clamp = (v, a, b) => Math.min(b, Math.max(a, v)), LOCAL = /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
// a pause that lets the page draw and answer clicks, without the wait a timer adds
const mc = new MessageChannel(), waits = []; mc.port1.onmessage = () => waits.shift()?.(); const tick = () => new Promise(r => { waits.push(r); mc.port2.postMessage(0) });
// a random code for this browser, so only you can improve your own time
const me = (() => { let v = get('hop-id', ''); if (!/^[a-z0-9]{12,40}$/.test(v)) { v = [...crypto.getRandomValues(new Uint8Array(12))].map(b => b.toString(16).padStart(2, '0')).join(''); put('hop-id', v) } return v })();
const b64 = a => { const u = new Uint8Array(Int16Array.from(a).buffer); let s = ''; for (const b of u) s += String.fromCharCode(b); return btoa(s) }, un64 = s => { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return new Int16Array(u.buffer) };

const q = new URLSearchParams(location.search), root = $('game'), HQ = window.HQ ||= {}, STOP = new Error('replaced');
const busy = t => { $('hbusy').hidden = !t; $('hbusyt').textContent = t || ''; $('hgo').disabled = !!t; $('hgo').textContent = t ? 'LOADING…' : 'PLAY' };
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
  const matte = art.matte(), gloss = art.paint(), SUN = new THREE.Vector3(-.5, .8, -.42).normalize(), UP = new THREE.Vector3(0, 1, 0), m4 = new THREE.Matrix4(), q4 = new THREE.Quaternion(), v3 = new THREE.Vector3(), s3 = new THREE.Vector3(), tint = new THREE.Color(), KEEP = new Set([matte, gloss]);

  // ---------- the jeep, the ghosts and the other players: made once and moved from map to map ----------
  const keep = o => { o.traverse(x => { x.userData.keep = true }); return o };
  const bodyGeo = art.join(art.jeep()), lampGeo = art.join(art.lamps()), wheelGeo = art.join(art.wheel()), glow = new THREE.MeshBasicMaterial({ vertexColors: true }), WH = [[-1.02, -1.42], [1.02, -1.42], [-1.02, 1.42], [1.02, 1.42]];
  const jeep = new THREE.Group(), body = new THREE.Mesh(bodyGeo, gloss); body.castShadow = true; jeep.add(body, new THREE.Mesh(lampGeo, glow));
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
  const moveGhosts = t => { for (const g of ghosts.values()) { const f = clamp(t / C.GHOST_EVERY, 0, g.n - 1.001), i = Math.floor(f), k = f - i, a = i * 5, d = g.d; g.g.position.set((d[a] + (d[a + 5] - d[a]) * k) / 16, (d[a + 1] + (d[a + 6] - d[a + 1]) * k) / 64, (d[a + 2] + (d[a + 7] - d[a + 2]) * k) / 16); g.m.quaternion.slerpQuaternions(readQ(d, a, qa), readQ(d, a + 5, qb), k); const near = g.g.position.distanceTo(jeep.position); g.m.material.opacity = clamp(near / 14, .16, .55); g.g.visible = near > 1.2 || !playing } };
  // the other players in a party, about three times a second; shown one step behind, so they glide
  function heard(name, d) { if (!race && !raceSoon) return; let o = others.get(name); const now = performance.now(); if (!o) { if (!scene) return; o = { ...twin(name, HUES[others.size % HUES.length], 1), a: d, b: d, ta: now - 200, tb: now }; others.set(name, o) } else { o.a = o.b; o.b = d; o.ta = o.tb; o.tb = now } }
  const moveOthers = now => { for (const [k, o] of others) { if (now - o.tb > 7000) { undo(o); others.delete(k); continue } const f = clamp((now - o.tb) / Math.max(60, Math.min(600, o.tb - o.ta)), 0, 1.15), { a, b } = o, p = i => a[i] + (b[i] - a[i]) * f; if (Math.hypot(b[0] - a[0], b[2] - a[2]) > 30) o.g.position.set(b[0], b[1], b[2]); else o.g.position.set(p(0), p(1), p(2)); o.m.quaternion.slerpQuaternions(qa.set(a[3], a[4], a[5], a[6]), qb.set(b[3], b[4], b[5], b[6]), Math.min(1, f)) } };

  // ---------- dust, splashes and confetti ----------
  const NP = LITE ? 60 : 160, bits = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(.3, 0), new THREE.MeshBasicMaterial(), NP), PT = Array.from({ length: NP }, () => ({ l: 0 })); bits.frustumCulled = false; bits.setColorAt(0, tint.set('#fff')); let pi = 0;
  const puff = (x, y, z, c, vx, vy, vz, l, s, g = 0) => { const p = PT[pi]; Object.assign(p, { x, y, z, vx, vy, vz, l, t: l, s, g }); bits.setColorAt(pi, tint.set(c)); bits.instanceColor.needsUpdate = true; pi = (pi + 1) % NP };
  const burst = (n, x, y, z, cs, sp, up, l, s, g) => { for (let i = 0; i < (LITE ? n / 2 : n); i++) { const a = Math.random() * 6.283, v = Math.random() * sp; puff(x, y, z, cs[Math.random() * cs.length | 0], Math.cos(a) * v, up * (.4 + Math.random() * .8), Math.sin(a) * v, l * (.6 + Math.random() * .6), s * (.6 + Math.random()), g) } };
  const moveBits = dt => { for (let i = 0; i < NP; i++) { const p = PT[i]; if (p.l > 0) { p.l -= dt; p.vy -= p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt } const s = p.l > 0 ? p.s * Math.min(1, p.l / p.t * 1.6) : 0; bits.setMatrixAt(i, m4.makeScale(s, s, s).setPosition(p.x || 0, p.y || -50, p.z || 0)) } bits.instanceMatrix.needsUpdate = true };
  for (const o of [jeep, blob, bits]) keep(o);

  // ---------- a map: built in small steps, so a slow computer never freezes ----------
  let warm = null, P, M, L, scene = null, sky, sea, sun, beam, mills = [], sets = [], land = [], DUST = [], pic = null, mode = 'daily', spec = null, key = '', jobs = 0, building = false, day = LOCAL && q.get('day') || nyDay(), level = 'n', inky = null, inkyP = null, best = null, race = null, raceSoon = false;
  const SMALL = new Set(['grass', 'flowers', 'lavender', 'mushroom', 'pebbles', 'bones', 'stump', 'leaves', 'fern', 'shell', 'reeds', 'bush']), BIG = new Set(['barn', 'mill', 'light', 'tower', 'house0', 'house1', 'house2', 'house3', 'boat', 'searock']), CELL = 20;
  async function world(sp) {
    const job = ++jobs, name = sp.level === 'p' ? 'Building the next map…' : 'Building the islands…'; building = true; playing = false; race = null; keys.clear(); busy(name); $('hpic').classList.add('wait');
    let t0 = performance.now(); const rest = async () => { if (performance.now() - t0 > 9) { await tick(); if (job !== jobs) throw STOP; t0 = performance.now() } }, run = async g => { let r; do { r = g.next(); await rest() } while (!r.done); return r.value };
    const p = sp.level ? C.plan(sp.no, 0, sp.level) : C.plan(sp.day, C.dayInfo(sp.day).variant), l = LOOK[p.biome]; $('hkind').textContent = `${l.name} · ${C.KINDS[p.kind]}`;
    const m = await run(C.build(p)), T = await run(art.tones(m)), pc = await run(art.picture(m, T, LITE ? 420 : 760)); preview(m, pc); busy('Painting the islands…');
    const sc = new THREE.Scene(); sc.fog = new THREE.Fog(l.fog, 140, LITE ? 620 : 1250); sc.background = new THREE.Color(l.fog); sc.add(new THREE.HemisphereLight('#cfe2f5', l.g[0], 1.4)); const sn = new THREE.DirectionalLight(l.sun, 3.2); sc.add(sn, sn.target);
    if (!LITE) { sn.castShadow = shadows; sn.shadow.mapSize.set(2048, 2048); Object.assign(sn.shadow.camera, { left: -60, right: 60, top: 60, bottom: -60, near: 1, far: 220 }); sn.shadow.bias = -.0008; sn.shadow.normalBias = .12 }
    const sk = art.sky(m), se = art.sea(m, LITE), st = [], by = {}, shapes = art.props(p.biome); sc.add(sk, se); await rest(); await run(art.ground(m, sc, matte, T));
    // things on the ground: every kind is one shape drawn many times, and only those near you
    for (const o of m.props) { const k = o.k === 'house' ? 'house' + (o.v * 4 | 0) : o.k; (by[k] ||= []).push(o) }
    for (const k in by) {
      const list = by[k], small = SMALL.has(k), big = BIG.has(k), cell = o => Math.floor(o.x / CELL) * 8192 + Math.floor(o.z / CELL); if (!big || LITE) list.sort((a, b) => cell(a) - cell(b));
      const n = list.length, mat = new Float32Array(n * 16), col = new Float32Array(n * 3), cells = [];
      for (let i = 0; i < n; i++) { const o = list[i]; if (i % 200 === 199) await rest(); m4.compose(v3.set(o.x, o.y - (small ? .03 : .1), o.z), q4.setFromAxisAngle(UP, o.yaw), s3.setScalar(o.s)).toArray(mat, i * 16); const b = .9 + o.v * .16; tint.setRGB(b * (p.biome === 'autumn' && k === 'oak' ? .95 + o.v * .2 : 1), b, b * .98); tint.toArray(col, i * 3); const c = cell(o); if (!cells.length || cells.at(-1).c !== c) cells.push({ c, x: (Math.floor(o.x / CELL) + .5) * CELL, z: (Math.floor(o.z / CELL) + .5) * CELL, i, n: 1 }); else cells.at(-1).n++ }
      const im = new THREE.InstancedMesh(art.join(shapes[k]), matte, n); im.instanceMatrix.array.set(mat); im.instanceColor = new THREE.InstancedBufferAttribute(col.slice(), 3); im.frustumCulled = false; im.castShadow = shadows && !small; im.receiveShadow = shadows && big; sc.add(im);
      if (!big || LITE) { im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); im.instanceColor.setUsage(THREE.DynamicDrawUsage); st.push({ im, mat, col, cells, far: () => small ? range : big ? 520 : range * 2.6 }) }
      await rest();
    }
    const put3 = geo => { const o = new THREE.Mesh(geo, matte); o.castShadow = o.receiveShadow = shadows; const g = new THREE.Group(); g.add(o); sc.add(g); return g }, dg = art.decks(m); if (dg) put3(dg); await rest();
    const sg = put3(art.join(art.checks(9.4, 2, .1))); sg.position.set(-Math.sin(p.yaw) * 3.4, C.height(m, -Math.sin(p.yaw) * 3.4, -Math.cos(p.yaw) * 3.4) + .02, -Math.cos(p.yaw) * 3.4); sg.rotation.y = p.yaw;
    const goal = put3(art.join([...art.gate('#ff6a4a'), ...art.checks(11, 5, .06)])); goal.position.set(m.goal.x, m.goal.y + .05, m.goal.z); goal.rotation.y = p.isl[p.main - 1].a;
    const bm = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.2, 260, 16, 1, true), new THREE.MeshBasicMaterial({ color: '#fff3a0', transparent: true, opacity: .3, side: THREE.DoubleSide, depthWrite: false, fog: false })); bm.position.set(m.goal.x, m.goal.y + 128, m.goal.z); sc.add(bm);
    const ring = new THREE.Mesh(new THREE.RingGeometry(C.GOAL_R - .5, C.GOAL_R, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ffe066', transparent: true, opacity: .9, depthWrite: false })); ring.position.set(m.goal.x, m.goal.y + .35, m.goal.z); sc.add(ring);
    const ml = (by.mill || []).map(o => { const g = new THREE.Mesh(art.join(art.sails()), matte); g.position.set(o.x + Math.sin(o.yaw) * 2.2 * o.s, o.y + 7.4 * o.s, o.z + Math.cos(o.yaw) * 2.2 * o.s); g.rotation.set(0, o.yaw, 0, 'YXZ'); g.scale.setScalar(o.s); sc.add(g); return g });
    const clouds = new THREE.InstancedMesh(art.join(art.cloud()), new THREE.MeshLambertMaterial({ color: '#ffffff', emissive: l.fog, emissiveIntensity: .5, transparent: true, opacity: .82, fog: false }), 22); { const rr = C.mulberry(p.seed); for (let i = 0; i < 22; i++) { const a = i / 22 * 6.283 + rr(), d = 420 + rr() * 700; clouds.setMatrixAt(i, m4.compose(v3.set(Math.cos(a) * d + m.goal.x / 2, 210 + rr() * 170, Math.sin(a) * d + m.goal.z / 2), q4.setFromAxisAngle(UP, rr() * 6), s3.set(1.6 + rr() * 2.6, .9 + rr(), 1.4 + rr() * 2))) } } clouds.frustumCulled = false; sc.add(clouds); await rest();
    // the old map goes, the new one takes its place
    for (const k of [...ghosts.keys()]) dropGhost(k); for (const o of others.values()) undo(o); others.clear(); if (scene) { const old = scene; for (const o of [jeep, blob, bits, warm.g]) old.remove(o); old.traverse(o => { if (o.userData.keep) return; o.geometry?.dispose(); if (o.isInstancedMesh) o.dispose(); if (o.material && !KEEP.has(o.material)) { o.material.uniforms?.map?.value?.dispose(); o.material.dispose() } if (o.isLight) o.shadow?.map?.dispose() }) }
    P = p; M = m; L = l; scene = sc; sky = sk; sea = se; sun = sn; beam = bm; mills = ml; sets = st; pic = pc; land = LITE ? sc.children.filter(o => o.userData.land) : []; DUST = [L.g[0], L.sand[0], L.road, '#c9c4d2', '#e4f8ff', L.mud[0], '#d9b27c']; for (const t of PT) t.l = 0; sc.add(jeep, blob, bits); document.body.dataset.biome = p.biome;
    spec = sp; mode = sp.level === 'p' ? 'party' : sp.level ? 'random' : 'daily'; key = (sp.level || '') + (sp.no ?? sp.day); car = C.newCar(M); prev = { ...car }; started = false; lx = 1e9; camYaw = P.yaw; snapCam = true; smallMap(); inky = null; dataOf.clear();
    // ready the card for the new shapes off to one side, where the browser can
    warm ||= twin('Inky', '#4fc3ff', .5); sc.add(warm.g); await tick();
    if (gl.compileAsync) await Promise.race([gl.compileAsync(sc, cam).catch(() => {}), new Promise(r => setTimeout(r, 4000))]); if (job !== jobs) throw STOP;
    // draw the start line once, ghost and all, while the loading sign is still up: the first drawing is the slow one
    sc.add(warm.g); warm.g.visible = true; const wy = C.height(m, 0, 0); warm.g.position.set(-Math.sin(P.yaw) * -8, wy + 1.4, -Math.cos(P.yaw) * -8); jeep.position.set(0, wy + 1.4, 0); jeep.visible = true; bits.count = NP; gather(0, 0); cam.position.set(-Math.sin(P.yaw) * 10, wy + 6, -Math.cos(P.yaw) * 10); cam.lookAt(0, wy + 2, 0); cam.updateMatrixWorld(); sky.position.copy(cam.position); sea.position.set(cam.position.x, 0, cam.position.z);
    await tick(); if (job !== jobs) throw STOP; gl.render(sc, cam); gl.getContext().flush(); await tick(); await tick(); if (job !== jobs) throw STOP; warm.g.visible = false;
    building = false; $('hpic').classList.remove('wait'); busy('');
    inkyP = (async () => { const g = C.driving(m, m.routes[0], C.TPS * 200, sp.free ? 3 : 6); let r, t = performance.now(); do { r = g.next(); if (performance.now() - t > 4) { await new Promise(k => setTimeout(k, 8)); if (job !== jobs) return null; t = performance.now() } } while (!r.done); return r.value.done ? r.value : null })();
    inkyP.then(r => { if (job !== jobs) return; inky = r; if (r) dataOf.set('inky', Int16Array.from(r.ghost)); else if (mode === 'random') $('hbnote').textContent = "Inky never made it to the end of this one. Can you?"; if (mode !== 'party' && pick.has('inky')) wake('inky', 'Inky'); paint() });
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
  const hum = () => { if (!au) return; const t = au.x.currentTime, on = playing && !mute && !car.wet && !car.done, v = Math.hypot(car.vx, car.vz), f = 48 + (v % 12) * 5 + v * 2.2; au.e.frequency.setTargetAtTime(f, t, .05); au.e2.frequency.setTargetAtTime(f / 2, t, .05); au.f.frequency.setTargetAtTime(280 + v * 26 + (inp.gas > 0 ? 260 : 0), t, .06); au.g.gain.setTargetAtTime(on ? .07 + (inp.gas ? .035 : 0) : 0, t, .05); au.ng.gain.setTargetAtTime(on && car.on > 1 && car.slip > .3 && v > 5 ? .09 : 0, t, .04) };

  // ---------- driving ----------
  const keys = new Set(), touch = {}, inp = { gas: 0, steer: 0, tilt: 0, jump: false, slide: false }; let car = { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, comp: [0, 0, 0, 0], qw: 1 }, prev = car, playing = false, started = false, acc = 0, log = [], over = 0, view = get('hop-cam', 0) % 4, jumpQ = 0, sent = null;
  const VIEWS = ['Chase', 'High', 'Hood', 'Bird']; const down = (...k) => k.some(x => keys.has(x));
  const read = () => { inp.gas = (down('KeyW', 'ArrowUp') || touch.gas ? 1 : 0) - (down('KeyS', 'ArrowDown') || touch.brake ? 1 : 0); inp.steer = (down('KeyD', 'ArrowRight') || touch.right ? 1 : 0) - (down('KeyA', 'ArrowLeft') || touch.left ? 1 : 0); inp.tilt = (down('KeyE') || touch.tr ? 1 : 0) - (down('KeyQ') || touch.tl ? 1 : 0); inp.jump = down('Space') || !!touch.jump || jumpQ > 0; inp.slide = down('ShiftLeft', 'ShiftRight') || !!touch.slide; return inp.gas || inp.steer || inp.tilt || inp.jump };
  function restart() { if (!M || building) return; car = C.newCar(M); prev = { ...car }; acc = 0; log = []; started = false; over = 0; jumpQ = 0; sent = null; show('play'); playing = true; camYaw = P.yaw; snapCam = true; $('hhint').hidden = !!race; moveGhosts(0) }
  function show(s) { root.dataset.s = s; document.body.classList.toggle('driving', s === 'play'); if (s !== 'play') { playing = s === 'end'; keys.clear() } }
  addEventListener('keydown', e => { if (e.target.closest?.('input,textarea,select') || e.ctrlKey || e.metaKey || e.altKey) return; const s = root.dataset.s;
    if (document.body.classList.contains('menu') || Lobby.active) return;
    if (e.code === 'KeyC' && !e.repeat) { nextCam(); return } if (e.code === 'KeyM' && !e.repeat) { $('hmute').click(); return } if (e.code === 'KeyN' && !e.repeat && s === 'menu' && tab === 'random') { $('hnew').click(); return }
    if (e.code === 'KeyR' && !e.repeat && s !== 'menu' && s !== 'wait') { if (!car.done || !race) restart(); return } if (e.code === 'Escape' && s === 'play' && !race) { menu(); return }
    if (/^(Arrow|Space|Key[WASDQE]|Shift)/.test(e.code)) { if (s === 'play') { e.preventDefault(); audio(); keys.add(e.code); if (e.code === 'Space' && !e.repeat) jumpQ = 3 } } });
  addEventListener('keyup', e => keys.delete(e.code)); addEventListener('blur', () => { keys.clear(); for (const k in touch) touch[k] = false });
  for (const b of document.querySelectorAll('[data-t]')) { const k = b.dataset.t, set = v => e => { e.preventDefault(); touch[k] = v; b.classList.toggle('on', v); if (v) { audio(); if (k === 'jump') jumpQ = 3; try { b.setPointerCapture(e.pointerId) } catch {} } }; b.addEventListener('pointerdown', set(true)); for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(n, set(false)); b.addEventListener('contextmenu', e => e.preventDefault()) }
  let flash = 0; const toast = (t, ms = 1300) => { $('htoast').textContent = t; $('htoast').hidden = false; clearTimeout(flash); flash = setTimeout(() => { $('htoast').hidden = true }, ms) };
  const nextCam = () => { view = (view + 1) % 4; put('hop-cam', view); snapCam = true; toast('Camera: ' + VIEWS[view]) };
  $('hcam').onclick = nextCam; $('hre').onclick = restart; $('hquit').onclick = () => menu();
  $('hmute').onclick = () => { mute = !mute; put('dc-mute', mute); $('hmute').textContent = mute ? 'SOUND OFF' : 'SOUND ON'; if (au) au.out.gain.value = mute ? 0 : .5; else audio() }; $('hmute').textContent = mute ? 'SOUND OFF' : 'SOUND ON';
  function sim() {
    if (car.t % C.GHOST_EVERY === 0) C.snap(car, log); C.step(car, inp, M); if (jumpQ) jumpQ--; const e = car.ev, y = car.y - .9;
    if (e & C.EV.jump) { beep(240, 620, .16, 'square', .1); burst(8, car.x, y, car.z, ['#ffffff', DUST[car.surf]], 4, 2, .5, .9, 3) }
    if (e & C.EV.land && prevVy < -7) { whoosh(420, .16, .16); burst(8, car.x, y, car.z, [DUST[car.surf]], 5, 1.6, .5, .9, 4) } if (e & C.EV.bump) { whoosh(900, .16, .25); shake = .18 }
    if (car.on > 1 && car.slip > .3 && car.t % 5 === 0) puff(car.x + (Math.random() - .5) * 2, y, car.z + (Math.random() - .5) * 2, DUST[car.surf], 0, 1.4, 0, .5, .9);
    prevVy = car.vy;
    if (e & C.EV.splash) { over = 1; tries.wet++; if (mode === 'daily') put('hop-tries', tries); whoosh(1400, .7, .45); beep(500, 90, .5, 'sine', .15); burst(50, car.x, .3, car.z, ['#ffffff', L.sea[1], '#d6fbff'], 8, 12, 1, 1.5, 22); toast('SPLASH! Back to the start') }
    if (e & C.EV.goal) { C.snap(car, log); [523, 659, 784, 1047].forEach((f, i) => beep(f, f, .2, 'square', .12, i * .1)); burst(100, car.x, car.y + 3, car.z, HUES, 12, 12, 2.2, .9, 12); finish() }
  }
  let prevVy = 0, shake = 0, camYaw = 0, snapCam = true, menuT = 0; const camP = new THREE.Vector3(), look = new THREE.Vector3(), f3 = new THREE.Vector3(), pos = new THREE.Vector3(), quat = new THREE.Quaternion();
  function camera(dt) {
    if (root.dataset.s === 'menu' || root.dataset.s === 'wait') { menuT += dt * (still ? 0 : .07); const end = root.dataset.s === 'wait', g = M.gaps[0], at = end ? [M.goal.x, M.goal.z] : M.path[g ? g.from : 20], y = end ? M.goal.y : 5, mid = v3.set(at[0], y, at[1]), R = 74 + Math.sin(menuT * .7) * 8, a = P.yaw + .5 + menuT, x = mid.x + Math.sin(a) * R, z = mid.z + Math.cos(a) * R, sh = end || innerWidth < 760 ? 0 : 16; cam.position.set(x, Math.max(y + 29, C.height(M, x, z) + 14), z); cam.up.copy(UP); cam.lookAt(mid.x - Math.cos(a) * sh, y, mid.z + Math.sin(a) * sh); cam.fov = 55; cam.updateProjectionMatrix(); return mid }
    const v = Math.hypot(car.vx, car.vz); f3.set(0, 0, -1).applyQuaternion(quat); let want = Math.atan2(-f3.x, -f3.z); if (!car.on && v > 6) want = Math.atan2(-car.vx, -car.vz); let d = want - camYaw; d -= Math.round(d / (2 * Math.PI)) * 2 * Math.PI; if (Math.hypot(f3.x, f3.z) > .3 || !car.on) camYaw += d * (snapCam ? 1 : 1 - Math.exp(-dt * (car.on ? 5.5 : 2.5)));
    const sx = Math.sin(camYaw), sz = Math.cos(camYaw), k = snapCam ? 1 : 1 - Math.exp(-dt * 11);
    if (view === 2) { cam.position.copy(v3.set(0, 1.42, -.65).applyQuaternion(quat)).add(pos); look.set(0, 1.2, -12).applyQuaternion(quat).add(pos); cam.up.set(0, 1, 0).applyQuaternion(quat).lerp(UP, .35).normalize() }
    else { const [back, up, ahead, lh] = view === 1 ? [15, 9.5, 5, .5] : view === 3 ? [10, 40, 9, 0] : [8.8 + v * .05, 4.3, 5, .9]; v3.set(pos.x + sx * back, pos.y + up, pos.z + sz * back); const fy = Math.max(C.height(M, v3.x, v3.z), 0) + 1.3; if (v3.y < fy) v3.y = fy; if (snapCam) camP.copy(v3); else { camP.x = v3.x; camP.z = v3.z; camP.y += (v3.y - camP.y) * k } cam.position.copy(camP); look.set(pos.x - sx * ahead, pos.y + lh, pos.z - sz * ahead); cam.up.copy(UP) }
    if (shake > 0 && !still) { shake -= dt; cam.position.y += Math.sin(shake * 70) * shake * .4 } cam.lookAt(look); cam.fov += ((view === 2 ? 72 : 60) + (still ? 0 : v * .42) - cam.fov) * (snapCam ? 1 : Math.min(1, dt * 5)); cam.updateProjectionMatrix(); snapCam = false; return pos;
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
    const X = w / 2 - 46, up = h / 2 - 104, dn = h / 2 - 90, f = Math.min(1, X / Math.max(1, Math.abs(x)), (y > 0 ? up : dn) / Math.max(1, Math.abs(y))), out = f < 1; mark.style.transform = `translate(${(w / 2 + x * f).toFixed(1)}px,${(h / 2 - y * f).toFixed(1)}px) translate(-50%,-100%)`;
    arrow.style.transform = `rotate(${out ? Math.atan2(x, y) + Math.PI : 0}rad)`; const t = Math.round(Math.hypot(M.goal.x - pos.x, M.goal.z - pos.z)) + ' m'; if (t !== mt) $('hdist').textContent = mt = t; mark.style.opacity = away < 26 ? .35 : 1;
  }
  let hudT = 0; const raceT = now => Math.max(0, (Math.min(now, race.over || now) - race.go) / 1000) * C.TPS;
  const hud = now => { $('htime').textContent = clock(race ? raceT(now) : car.t); goalSign(); if (++hudT % 4) return; $('hspd').textContent = Math.round(Math.hypot(car.vx, car.vy, car.vz) * 3.6); $('hsurf').textContent = car.on ? C.GROUNDS[car.surf] : 'Air'; $('hjump').classList.toggle('on', car.can);
    if (LITE && hudT % 12) return; mg.clearRect(0, 0, mm.width, mm.height); mg.drawImage(base, 0, 0); flag(M.goal.x, M.goal.z); for (const g of [...ghosts.values(), ...others.values()]) dot(g.g.position.x, g.g.position.z, 3, g.color, '#241d1a'); dot(pos.x, pos.z, 4.5, '#ff5f45') };

  // ---------- the loop: fixed steps for the car, as many pictures as the computer can manage ----------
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
    const k = car.done || car.wet || !started ? 1 : acc * C.TPS; pos.set(prev.x + (car.x - prev.x) * k, prev.y + (car.y - prev.y) * k, prev.z + (car.z - prev.z) * k); quat.set(prev.qx, prev.qy, prev.qz, prev.qw).slerp(q4.set(car.qx, car.qy, car.qz, car.qw), k);
    if (car.wet) pos.y -= (1 - over) * 3; jeep.position.copy(pos); jeep.quaternion.copy(quat); const inCar = view === 2 && s === 'play'; jeep.visible = !inCar;
    wheels.forEach(({ h, w }, i) => { const y = -.8 + Math.min(.45, car.comp[i]); h.position.y += (y - h.position.y) * Math.min(1, dt * 30); if (i < 2) h.rotation.y = -car.steer * .5; w.rotation.x = -car.spin });
    const g = C.groundAt(M, pos.x, pos.y, pos.z), gy = Math.max(g.y, 0), up = pos.y - gy; blob.position.set(pos.x, gy + .1, pos.z); blob.quaternion.setFromUnitVectors(UP, v3.set(g.y < 0 ? 0 : g.nx, g.y < 0 ? 1 : g.ny, g.y < 0 ? 0 : g.nz)); blob.scale.setScalar(clamp(1.1 - up * .03, .5, 1.1)); blob.material.opacity = car.wet ? 0 : up > 1.8 || !shadows ? .4 : .12;
    moveGhosts(s === 'menu' ? (now / 1000 * C.TPS) % 7200 : car.t + (car.done || car.wet || !started ? 0 : acc * C.TPS)); moveOthers(now); moveBits(dt); const at = camera(dt); gather(at.x, at.z);
    if (!still) { seaT += dt; for (const m of mills) m.rotation.z += dt * .8; beam.material.opacity = .24 + Math.sin(seaT * 2) * .08 } sea.material.uniforms.t.value = seaT; sea.material.uniforms.eye.value.copy(cam.position); sea.position.set(cam.position.x, 0, cam.position.z); sky.position.copy(cam.position);
    sun.target.position.copy(at); sun.position.copy(at).addScaledVector(SUN, 110); cam.updateMatrixWorld(); if (s === 'play') hud(now); hum(); gl.render(scene, cam);
  }

  // ---------- times, ghosts and the board ----------
  let board = null, rank = 0, tab = 'daily', tries = { n: 0, wet: 0 }; const dataOf = new Map(), pick = new Set(['inky', 'me']);
  const call = async (path, body) => { const r = await fetch(API + path, { ...(body ? { method: 'POST', headers: { 'content-type': 'text/plain' }, body: JSON.stringify(body) } : {}), signal: AbortSignal.timeout(9000) }); if (!r.ok) throw new Error(r.status); return r.json() };
  // your best on this map: today's, or one of the last twelve numbered maps you finished
  const saved = () => { if (mode === 'daily') { const b = get('hop-best3', null); return b?.day === day && b.v === C.MAPS ? b : null } return get('hop-maps', []).find(b => b.k === key && b.v === C.MAPS) || null };
  const save = () => { if (mode === 'daily') put('hop-best3', best); else put('hop-maps', [best, ...get('hop-maps', []).filter(b => b.k !== key)].slice(0, 12)) };
  async function load() { const k = key; try { const b = await call(`/hopper?day=${day}&id=${me}&v=${C.MAPS}`); if (k !== key) return; board = b; rank = b.rank; if (best && !b.mine || best && b.mine > best.t) await send(); $('hbnote').textContent = '' } catch { if (k === key) $('hbnote').textContent = "Can't reach the leaderboard right now. You can still drive, and your best time is kept." } if (k === key) paint() }
  async function send() { if (!best || mode !== 'daily') return; const r = await call('/hopper', { v: C.MAPS, day, id: me, name: get('dc-nick', 'Driver'), t: best.t, g: best.g }); if (mode === 'daily') { board = r; rank = r.rank } }
  async function toggle(k, name) { if (pick.has(k)) { pick.delete(k); dropGhost(k) } else { if (pick.size >= 6) { $('hbnote').textContent = 'You can race 6 ghosts at once. Take one off first.'; return } pick.add(k); await wake(k, name) } paint() }
  async function wake(k, name) { const w = key; if (!dataOf.has(k)) { if (k === 'me' || k === 'inky') return; try { const g = un64((await call(`/hopper/ghost?day=${day}&n=${k}&v=${C.MAPS}`)).g); if (w !== key) return; dataOf.set(k, g) } catch { pick.delete(k); $('hbnote').textContent = "That ghost didn't load. Try again."; return } } if (pick.has(k)) addGhost(k, name, dataOf.get(k), k === 'me' ? '#ffffff' : k === 'inky' ? '#ff7a6a' : '') }
  function paint() {
    const rows = (mode === 'daily' && board?.top || []).map(r => ({ k: r.me ? 'me' : String(r.n), name: r.name, t: r.t, me: r.me, r: r.r })); if (best && !rows.some(r => r.me)) rows.push({ k: 'me', name: get('dc-nick', 'You'), t: best.t, me: true, r: mode === 'daily' && rank || '–' }); if (inky) rows.push({ k: 'inky', name: 'Inky (robot)', t: inky.t, r: '🐙' }); rows.sort((a, b) => a.t - b.t);
    for (const el of document.querySelectorAll('.hboard')) { el.innerHTML = rows.length ? rows.map(r => `<li class="${r.me ? 'me' : ''}"><em>${{ 1: '🥇', 2: '🥈', 3: '🥉' }[r.r] || r.r}</em><span>${esc(r.name)}</span><b>${clock(r.t)}</b><button type="button" data-k="${r.k}" data-n="${esc(r.name)}" aria-pressed="${pick.has(r.k)}">${pick.has(r.k) ? 'RACING' : 'RACE'}</button></li>`).join('') : '<li><span>No times yet. Be the first!</span></li>'; el.querySelectorAll('button').forEach(b => { b.onclick = () => toggle(b.dataset.k, b.dataset.k === 'me' ? 'Your best' : b.dataset.k === 'inky' ? 'Inky' : b.dataset.n) }) }
    $('hbest').textContent = best ? `Your best ${clock(best.t)}${mode === 'daily' && rank ? ` · #${rank} of ${board.count}` : ''}` : inky ? `Inky's time to beat: ${clock(inky.t)}` : ' ';
  }
  function menu() { show('menu'); paint(); playing = false; Lobby.ping?.() }
  async function finish() {
    if (race) return raceDone();
    const t = car.t, old = best?.t, isBest = !best || t < best.t, daily = mode === 'daily'; started = false; if (isBest) { best = { k: key, v: C.MAPS, day, t, g: b64(log) }; save(); dropGhost('me'); dataOf.set('me', Int16Array.from(log)) }
    if (daily) { const st = get('hop-streak', { n: 0, last: '' }); if (st.last !== day) { const y = new Date(Date.parse(day) - 864e5).toISOString().slice(0, 10); put('hop-streak', { n: st.last === y ? st.n + 1 : 1, last: day }) } }
    $('hetime').textContent = clock(t); $('hehead').textContent = isBest ? (old ? 'NEW BEST!' : 'YOU MADE IT!') : 'FINISHED!'; const vs = old && !isBest ? `${((t - old) / C.TPS).toFixed(2)} s behind your best` : old ? `${((old - t) / C.TPS).toFixed(2)} s faster than before` : ''; const vi = inky ? (t <= inky.t ? `You beat Inky by ${((inky.t - t) / C.TPS).toFixed(2)} s` : `Inky was ${((t - inky.t) / C.TPS).toFixed(2)} s faster`) : ''; $('hevs').textContent = [vs, vi].filter(Boolean).join(' · ');
    $('herank').textContent = !daily ? `Map ${spec.no}` : isBest ? 'Saving your time…' : rank ? `You're #${rank} of ${board.count} today` : ''; const run = sent = {}; setTimeout(() => { if (sent === run && car.done) { show('end'); if (pick.has('me')) wake('me', 'Your best'); paint() } }, 1100);
    const days = get('hop-streak', { n: 1 }).n; $('hestreak').textContent = `Try ${tries.n} · ${tries.wet} splash${tries.wet === 1 ? '' : 'es'}${daily ? ` · ${days} day${days === 1 ? '' : 's'} in a row` : ''}`; $('henew').hidden = daily;
    if (isBest && daily) { try { await send(); $('herank').textContent = rank ? `You're #${rank} of ${board.count} today` : '' } catch (e) { $('herank').textContent = e.message === '429' ? 'Too many times sent from this network. Yours is saved on this computer.' : "Couldn't reach the leaderboard. Your time is saved and will be sent next time." } paint() }
  }
  const SITE = 'https://logdegret.github.io/infinitian/hopper.html', link = () => mode === 'daily' ? SITE : `${SITE}?map=${level === 'x' ? 'x' : ''}${spec.no}`;
  const copy = async (b, text, was) => { try { await navigator.clipboard.writeText(text); b.textContent = 'COPIED!' } catch { prompt('Copy this:', text) } setTimeout(() => { b.textContent = was }, 1600) };
  $('hshare').onclick = () => { const w = Math.min(8, tries.wet); copy($('hshare'), `Island Hopper ${mode === 'daily' ? day.slice(5).replace('-', '/') : 'map ' + spec.no}\n🚙${'💦'.repeat(w)}${tries.wet > w ? '…' : ''}🏁 ${clock(best.t)}${mode === 'daily' && rank ? `\n🏆 #${rank} of ${board.count}` : ''}\n${link()}`, 'SHARE') };
  const nick = $('hname'); nick.value = get('dc-nick', ''); nick.onchange = () => { const v = nick.value.trim().slice(0, 14); if (v) put('dc-nick', v); if (best) send().then(paint, () => {}) };
  $('hgo').onclick = $('heagain').onclick = () => { if (building) return; if (mode === 'daily' && !(LOCAL && q.get('day')) && nyDay() > day) return location.reload(); audio(); au?.x.resume?.(); restart(); root.focus() }; $('hemenu').onclick = menu;
  const next = () => { const [h, m] = new Intl.DateTimeFormat('en-GB', { timeZone: 'America/New_York', hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date()).split(':').map(Number), l = 1440 - (h % 24) * 60 - m; document.querySelectorAll('.hnext').forEach(e => { e.textContent = mode === 'random' ? 'Send someone the number and they get the same map.' : nyDay() !== day ? "Today's new map is ready!" : `New map in ${l / 60 | 0} h ${l % 60} min` }) }; setInterval(next, 30e3);

  // ---------- daily and random ----------
  const quiet = f => f.catch(e => { if (e !== STOP) { console.error(e); fail("The map didn't load. Try again.") } });
  async function open(sp) {
    tab = sp.level ? 'random' : 'daily'; for (const b of document.querySelectorAll('[data-m]')) b.setAttribute('aria-pressed', b.dataset.m === tab); $('hrnd').hidden = tab !== 'random'; $('hday').hidden = tab === 'random'; $('hbnote').textContent = ''; show('menu'); $('hbest').textContent = ' '; document.querySelectorAll('.hboard').forEach(e => { e.innerHTML = '<li><span>…</span></li>' });
    if (sp.level) { level = sp.level; $('hno').value = sp.no; for (const b of document.querySelectorAll('[data-lv]')) b.setAttribute('aria-pressed', b.dataset.lv === level) } else $('hday').textContent = new Date(day + 'T12:00').toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });
    try { if (!/lobby=/.test(location.search) && !LOCAL) history.replaceState(null, '', sp.level ? `?map=${level === 'x' ? 'x' : ''}${sp.no}` : location.pathname) } catch {}
    await world(sp); best = saved(); board = null; rank = 0; tries = tab === 'daily' && get('hop-tries', null)?.day === day ? get('hop-tries') : { day, n: 0, wet: 0 }; pick.clear(); pick.add('inky').add('me'); if (best) { dataOf.set('me', un64(best.g)); wake('me', 'Your best') } next(); paint(); if (tab === 'daily') await load();
  }
  const daily = () => quiet(open({ day })), random = (no, lv = level, free = false) => quiet(open({ level: lv, no, free })), fresh = () => random(C.anyMap(level, Math.random()));
  const typed = () => { const v = $('hno').value.replace(/\D/g, '').slice(0, 9); if (v && +v !== spec?.no) random(+v, level, true); else if (spec?.level) $('hno').value = spec.no };
  $('hnew').onclick = fresh; $('henew').onclick = fresh; $('hno').onchange = typed; $('hno').onkeydown = e => { if (e.key === 'Enter') $('hno').blur() }; $('hlink').onclick = () => copy($('hlink'), link(), 'COPY LINK');
  for (const b of document.querySelectorAll('[data-lv]')) b.onclick = () => { if (level !== b.dataset.lv) { level = b.dataset.lv; fresh() } };
  for (const b of document.querySelectorAll('[data-m]')) b.onclick = () => { if (b.dataset.m === 'party') Lobby.open(); else if (b.dataset.m !== tab) b.dataset.m === 'daily' ? daily() : fresh() };

  // ---------- party: the same map for everyone, everyone at once ----------
  const SECS = 180, HEAD = 12;   // a round, and how much of it is for getting ready
  HQ.play = async o => {
    race = null; raceSoon = true; clearTimeout(HQ.t); show('wait'); $('hbig2').hidden = false; $('hbig2').firstElementChild.textContent = `RACE ${o.round + 1} OF ${o.rounds}`; const end = Date.now() + o.left, go = end - (SECS - HEAD) * 1000, rnd = Lobby.rng(o.seed); let x = 0; for (let i = 0; i <= o.round; i++) x = rnd();
    try { await world({ level: 'p', no: C.anyMap('p', x) }) } catch (e) { if (e !== STOP) { console.error(e); o.submit(0, "the map didn't load") } return }
    $('hbig2').hidden = true; best = null; board = null; tries = { n: 0, wet: 0 }; audio(); const wait = Math.max(3300, go - Date.now()), total = Math.hypot(M.goal.x, M.goal.z); count = 99; race = { go: performance.now() + wait, over: 0, submit: o.submit, near: total, total }; raceSoon = false; restart(); if (wait > 4500) toast('Get ready!'); root.focus();
    const r = race; HQ.t = setTimeout(() => { if (race === r && !r.over) { r.over = performance.now(); const d = Math.hypot(M.goal.x - car.x, M.goal.z - car.z); r.submit(Math.round(300 * clamp(1 - d / total, 0, 1)), Math.round(d) + ' m to go'); toast("Time's up!") } }, Math.max(1000, end - Date.now() - 1500));
  };
  async function raceDone() { const r = race, T = raceT(performance.now()); r.over = performance.now(); clearTimeout(HQ.t); started = false; toast(`Finished in ${clock(T)}! Waiting for the others…`, 9e3); const ink = await Promise.race([inkyP, new Promise(k => setTimeout(k, 3000))]), par = ink ? ink.t : 45 * C.TPS; r.submit(clamp(Math.round(300 + 700 * par / T), 400, 2000), clock(T).replace(':', 'm ') + 's') }
  HQ.stop = () => { clearTimeout(HQ.t); race = null; raceSoon = false; playing = false; $('hbig2').hidden = true; if (scene) show('wait') };
  HQ.home = () => { HQ.stop(); show('menu'); if (mode === 'party' || !scene || building) { tab === 'random' ? fresh() : daily() } else paint() };
  HQ.live = heard;

  requestAnimationFrame(frame);
  if (LOCAL) window.HOP = { C, get M() { return M }, get car() { return car }, keys, restart, gl, ghosts, others, get inky() { return inky }, get race() { return race }, get building() { return building }, get mode() { return mode }, get spec() { return spec }, get stats() { return { lost, ratio, shadows, range, tris: gl.info.render.triangles, calls: gl.info.render.calls, geos: gl.info.memory.geometries, tex: gl.info.memory.textures } } };
  const o = HQ.o, w = (q.get('map') || '').match(/^(x?)(\d{1,9})$/); HQ.o = null;
  if (o) await HQ.play(o); else if (w) await random(+w[2], w[1] || 'n', true); else await daily();
}
