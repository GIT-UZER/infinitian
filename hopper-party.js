// Hopper parties: everyone in the room plays together, and the host alone picks the map, how it's played, and when it stops.
// This file holds the 3D lobby (the jeeps parked side by side), its panel, the colours and the emotes. hopper.js loads the maps and drives. The room itself is in worker.js.
import { nickname } from './names.js?v=2';
import { LOOK } from './hopper-art.js?v=14';
import { PAINT, CARS, OWN, paintOf, carOf, inkOf, lookNo } from './hopper-cars.js?v=1';
export const EMOTES = [['📯', 'Horn'], ['👋', 'Wave'], ['😂', 'Laugh'], ['😮', 'Wow'], ['❤️', 'Love'], ['👍', 'Nice']];
// the paints a car can have, as buttons
export const swatches = h => { const car = carOf(h), ink = inkOf(h); return [...(car.own ? [[OWN, car.own]] : []), ...PAINT.map((p, i) => [i, p])].map(([k, [n, c]]) => `<button type="button" data-k="${k}" style="--c:${c}" title="${n}" aria-label="${n}" aria-pressed="${k === ink}"></button>`).join('') };
const LEVELS = { e: 'Easy', n: 'Normal', h: 'Hard', x: 'Extreme' };
export const idOf = m => m.k === 'day' ? 'day:' + m.day : m.k === 'made' ? 'made:' + m.code : `seed:${m.short ? 'p' : ''}:${m.seed.toLowerCase()}`;

// x: what hopper.js lends: {THREE, gl, art, C, Club, LITE, still, $, get, put, esc, clock, label, live, beep, audio, shadows, wheels, ahead, enter, begin, go, lobby, exit, repaint}
export function makeParty(x) {
  const { THREE, gl, art, C, Club, LITE, still, $, get, put, esc, label, live } = x, root = $('game'), box = $('hparty'), stageBox = $('hpstage'), chat = $('hchat'), emo = $('hemo');
  let s = null, act = null, me = '', goRun = 0, goT = Infinity, want = null, tab = 'day', size = 'short', timer = 0, shownMap = '', strip = '', note = 0, show = null, worn = get('hop-hue', 0) || 0;
  const party = {
    get on() { return !!s }, get s() { return s }, get racing() { return s?.phase === 'play' && s.mode === 'race' }, get you() { return s?.players[s.you] }, get draw() { return draw },
    hueOf: name => s?.players.find(p => p.name === name)?.hue ?? 0, goAt: run => goRun === run ? goT : Infinity,
    send: m => act?.send(m), done: at => act?.send({ t: 'done', n: s.run, at }), loaded, emote, heard, update, leave, pick: v => picking(v), title: m => title(m),
  };

  // ---------- jeeps in any colour, wheels and all, as one shape each ----------
  const bodies = new Map();
  function shape(h) { let g = bodies.get(h); if (!g) { const ring = art.ring(), parts = [...art.cars.body(h), ...art.cars.lamps(h), ...ring]; for (const p of ring) p.g.translate(0, carOf(h).ring, 0); for (const [wx, wz] of x.wheels) for (const p of art.cars.wheel(h)) { p.g.translate(wx, -.67, wz); parts.push(p) } for (const k of bodies.keys()) if (bodies.size > 11 && k !== show && !s?.players.some(p => p.hue === k)) { bodies.get(k).dispose(); bodies.delete(k) } bodies.set(h, g = art.join(parts)) } return g }
  party.jeep = (name, h) => { const g = new THREE.Group(), m = new THREE.Mesh(shape(h), x.looks.wrap(art.paint({ transparent: true }), 'car')); m.castShadow = m.receiveShadow = true; g.add(m, label(name, paintOf(h)[4])); g.traverse(o => { o.userData.keep = true }); return { g, m, color: paintOf(h)[4], name, hue: h } };

  // ---------- emotes: a bubble over the jeep, and the horn makes a sound ----------
  const faces = []; const face = e => faces[e] ||= (() => { const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = c.height = 128; g.fillStyle = '#fffaf1'; g.strokeStyle = '#1b1430'; g.lineWidth = 6; g.beginPath(); g.arc(64, 56, 48, .62 * Math.PI, 2.38 * Math.PI); g.lineTo(64, 124); g.closePath(); g.fill(); g.stroke(); g.font = '56px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(EMOTES[e][0], 64, 60); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t })();
  party.bubble = (g, e) => { if (!g) return; g.userData.pop?.(); const b = new THREE.Sprite(new THREE.SpriteMaterial({ map: face(e), depthTest: false, fog: false, toneMapped: false })); b.position.y = 4.5; b.scale.setScalar(2); b.renderOrder = 5; b.userData.keep = true; g.add(b); const pop = g.userData.pop = () => { clearTimeout(t); g.remove(b); b.material.dispose(); g.userData.pop = null }, t = setTimeout(pop, 2600) };
  const honk = far => { x.audio(); const v = .13 / (1 + far / 25); for (const f of [349, 440]) { x.beep(f, f * .99, .16, 'sawtooth', v); x.beep(f, f * .98, .34, 'sawtooth', v, .2) } };
  let felt = 0; function emote(e) { if (!s || performance.now() - felt < 550) return; felt = performance.now(); x.audio(); act.send({ t: 'em', e }) }   // shown when the room sends it back, so everyone sees the same
  emo.append(...EMOTES.map(([f, n], i) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = f; b.title = `${n} (${i + 1})`; b.setAttribute('aria-label', n); b.onclick = () => { emote(i); if (root.dataset.s === 'play') { emo.classList.remove('on'); root.focus({ preventScroll: true }) } }; return b }));
  $('hemb').onclick = () => emo.classList.toggle('on');
  function heard(m) {
    if (!s) return; if (m.t === 'c') return live.hear({ i: m.n, name: m.n, x: m.x });
    if (m.t === 'say') { if (m.chat) return live.warn(m.x); if (s.isHost) { want = { map: s.map, mode: want?.mode || s.mode }; $('hpseed').value = s.map.k === 'seed' ? s.map.seed : ''; paint() } say(m.x); return }
    const g = root.dataset.s === 'party' ? cars.get(m.n)?.g : x.carOf(m.n), c = cars.get(m.n); if (c) c.hop = performance.now(); party.bubble(g, m.e); if (m.e === 0) honk(root.dataset.s === 'party' ? 0 : x.farOf(m.n));
  }

  // ---------- the lobby in 3D: a little beach where everyone's jeep is parked ----------
  let scene = null, sea, sky, sign, signOf = '', lights; const cam = new THREE.PerspectiveCamera(40, 1, .5, 2400), cars = new Map();
  function build() {
    scene = new THREE.Scene(); const n = 72, span = 170, IN = new Float32Array(n * n), half = span / 2, edge = (px, pz) => { const a = Math.atan2(pz + 4, px); return 1 - Math.hypot(px / 38, (pz + 4) / 24) + Math.sin(a * 3 + 1) * .05 + Math.sin(a * 5) * .035 };   // how far inside the beach a spot is: 0 at the water
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) IN[j * n + i] = edge((i + .5) / n * span - half, (j + .5) / n * span - half) * 26;
    const M = { NX: n, NZ: n, x0: -half, z0: -half, IN, biome: 'tropic' }; scene.fog = new THREE.Fog('#cbeae8', 140, 900); scene.add(sky = art.sky(M), sea = x.looks.sea(M, LOOK.tropic, 1)); sea.material.uniforms.o.value.set(-half, -half, span, span); sea.position.y = -.9;
    scene.add(new THREE.HemisphereLight('#d6e8f8', '#d8c48c', 1.5)); const sun = new THREE.DirectionalLight('#fff0d0', 3.1); sun.position.set(-14, 26, 20); scene.add(sun); if (x.shadows()) { sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -24, right: 24, top: 18, bottom: -18, near: 1, far: 70 }); sun.shadow.bias = -.0008; sun.shadow.normalBias = .1 }
    const up = (px, pz) => { const e = edge(px, pz); return e < .16 ? (e - .16) * 9 : Math.min(1.6, Math.max(0, -pz - 9) * .16) + (Math.abs(px) > 15 ? Math.sin(px * .4) * Math.sin(pz * .5) * .18 : 0) }, geo = new THREE.PlaneGeometry(100, 72, LITE ? 40 : 66, LITE ? 30 : 48).rotateX(-Math.PI / 2).translate(0, 0, -4).toNonIndexed(), p = geo.attributes.position, col = new Float32Array(p.count * 3), k = new THREE.Color();
    for (let i = 0; i < p.count; i++) p.setY(i, up(p.getX(i), p.getZ(i)));
    for (let i = 0; i < p.count; i += 3) { const px = (p.getX(i) + p.getX(i + 1) + p.getX(i + 2)) / 3, pz = (p.getZ(i) + p.getZ(i + 1) + p.getZ(i + 2)) / 3, r = Math.abs(Math.sin(i * 12.9898) * 43758.5) % 1, e = edge(px, pz); k.set(e < .2 ? '#d9c18a' : pz + Math.sin(px * .35) * 1.6 < -11 && e > .26 ? ['#66ad5b', '#5aa150', '#76ba69'][r * 3 | 0] : ['#efdcab', '#e8d29d', '#f4e5bb'][r * 3 | 0]); for (let j = 0; j < 3; j++) k.toArray(col, (i + j) * 3) }
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3)); geo.computeVertexNormals(); const land = new THREE.Mesh(geo, x.looks.wrap(art.matte(), 'land')); land.receiveShadow = true; scene.add(land);
    // planks for the second row, a post at each side with a string of lights between, palms, rocks and flowers
    const parts = []; for (let i = 0; i < 11; i++) parts.push(art.box(25, .22, .56, i % 2 ? '#b98654' : '#a87546', 0, 1.02, -8.7 + i * .6)); for (const px of [-11.6, -5.8, 0, 5.8, 11.6]) for (const pz of [-8.4, -3.2]) parts.push(art.cyl(.22, .26, 1.5, 7, '#7a4d34', px, .3, pz));
    for (const px of [-13.6, 13.6]) parts.push(art.cyl(.2, .28, 8.4, 8, '#8a5a3a', px, 4, -9.6)); for (const px of [-5.2, 5.2]) parts.push(art.cyl(.17, .22, 8.2, 8, '#8a5a3a', px, 4, -10)); parts.push(art.box(11, 2.6, .24, '#8a5535', 0, 6.9, -10), art.box(10.4, 2, .3, '#a56f3e', 0, 6.9, -9.96));
    const things = art.props('tropic', ''), add = (id, px, pz, sc = 1, ry = 0) => { if (!things[id]) return; for (const q of things[id]) { const g = q.g.clone(); g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(px, up(px, pz) - .05, pz), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), ry), new THREE.Vector3(sc, sc, sc))); parts.push({ g, c: q.c }) } };
    for (const [px, pz, sc, ry] of [[-17, -8, 1.35, 1], [-21, -12, 1.6, 3], [18, -9, 1.5, .4], [23, -11, 1.2, 2], [-9.5, -16, 1.5, 5], [10, -17, 1.7, 4], [1, -19, 1.3, 2.6], [-26, -3, 1.2, 0], [27, -2, 1.35, 3.6]]) add('palm', px, pz, sc, ry);
    for (const [px, pz, sc, ry] of [[-16, -2, .8, 1], [20, -3.5, 1.1, 2], [-23, -7, 1.2, 4], [14, -13, 1, 5]]) add('rock', px, pz, sc, ry); for (let i = 0; i < 16; i++) add(i % 3 ? 'flowers' : 'bush', -22 + i * 2.9, -13.5 - (i * 7 % 5), .9 + i % 4 * .15, i); for (const [px, pz] of [[-7, 5.5], [9, 6], [16, 3], [-19, 4]]) add('shell', px, pz, 1.2, px);
    const props = new THREE.Mesh(art.join(parts), x.looks.wrap(art.matte(), 'prop')); props.castShadow = props.receiveShadow = true; scene.add(props);
    lights = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(.17, 0), new THREE.MeshBasicMaterial({ color: '#ffffff', toneMapped: false }), 34); const m4 = new THREE.Matrix4(); for (let i = 0; i < 34; i++) { const t = i / 33, lap = (t * 2) % 1; m4.setPosition(-13.6 + 27.2 * t, 8 - Math.sin(lap * Math.PI) * 1.3, -9.4); lights.setMatrixAt(i, m4); lights.setColorAt(i, k.set(['#ffd84a', '#ff8a5c', '#6ff0e0', '#ff9ccb'][i % 4])) } scene.add(lights);
    const cv = document.createElement('canvas'); cv.width = 640; cv.height = 124; const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace; sign = new THREE.Mesh(new THREE.PlaneGeometry(10.1, 1.95), new THREE.MeshBasicMaterial({ map: tx, transparent: true, toneMapped: false })); sign.position.set(0, 6.9, -9.78); scene.add(sign);
    const cl = new THREE.InstancedMesh(art.join(art.cloud()), new THREE.MeshLambertMaterial({ color: '#ffffff', emissive: '#cbeae8', emissiveIntensity: .5, transparent: true, opacity: .85, fog: false }), 9); for (let i = 0; i < 9; i++) cl.setMatrixAt(i, m4.compose(new THREE.Vector3(-420 + i * 105, 95 + i * 37 % 80, -430 - i * 53 % 160), new THREE.Quaternion(), new THREE.Vector3(1.6 + i % 3 * .5, 1.3, 1.5))); cl.frustumCulled = false; scene.add(cl);
  }
  function write(text) { if (signOf === text) return; signOf = text; const c = sign.material.map.image, g = c.getContext('2d'); g.clearRect(0, 0, c.width, c.height); g.font = "700 88px 'Pixelify Sans',monospace"; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 14; g.lineJoin = 'round'; g.strokeStyle = '#3d2412'; g.strokeText(text, 320, 66, 610); g.fillStyle = '#ffe9c4'; g.fillText(text, 320, 66, 610); sign.material.map.needsUpdate = true }
  // where the n jeeps go: one row of up to four, then a second one on the planks. The host is in the middle of the front
  function spots(n) { const row = (k, y, z) => [...Array(k).keys()].map(i => ({ x: (i - (k - 1) / 2) * 3.7, y, z })).sort((a, b) => Math.abs(a.x) - Math.abs(b.x) || a.x - b.x), f = n <= 4 ? n : Math.ceil(n / 2); return [...row(f, 0, .6), ...row(n - f, 1.13, -5.6)] }
  let was = 0, rect = [0, 0, 0, 0], looked = 0, dist = 0; const at = new THREE.Vector3(), here = new THREE.Vector3();
  // show: the car the shop has up on the beach, alone and turning
  party.show = n => { if (show !== n && (show == null || n == null)) looked = dist = 0; show = n };
  function draw(now) {
    if (!scene) build(); const dt = Math.min(.1, (now - was) / 1000), T = still ? 0 : now / 1000, w = root.clientWidth || 1, h = root.clientHeight || 1; was = now;
    const l = s ? s.players.map((p, i) => ({ ...p, i })).filter(p => p.online).sort((a, b) => (b.i === s.host) - (a.i === s.host)) : [{ name: nickname(), hue: show ?? (get('hop-hue', 0) || 0), i: 0 }], pl = spots(l.length); write(s ? 'PARTY ' + s.code : show != null ? carOf(show).name.toUpperCase() : 'HOPPER');
    const seen = new Set(); l.forEach((p, i) => {
      seen.add(p.name); const tag = (s && p.i === s.host ? '★ ' : '') + p.name; let c = cars.get(p.name); if (c && (c.hue !== p.hue || c.tag !== tag)) { const n = party.jeep(tag, p.hue); if (carOf(n.hue) !== carOf(c.hue)) c.hop = now; n.g.position.copy(c.g.position); n.g.rotation.copy(c.g.rotation); drop(c); c = Object.assign(n, { tag, in: c.in, hop: c.hop }); cars.set(p.name, c); scene.add(c.g) }
      if (!c) { c = Object.assign(party.jeep(tag, p.hue), { tag, in: still ? 0 : 1, hop: 0 }); c.g.position.set(pl[i].x, pl[i].y, pl[i].z); cars.set(p.name, c); scene.add(c.g) }
      // they drive in from the right, slide along when somebody joins, and hop when they say something
      c.in = Math.max(0, c.in - dt * .9); const e = c.in * c.in, k = 1 - Math.exp(-dt * 5), hop = Math.max(0, 1 - (now - c.hop) / 500), o = c.at ||= { ...pl[i] }; o.x += (pl[i].x - o.x) * k; o.y += (pl[i].y - o.y) * k; o.z += (pl[i].z - o.z) * k;
      c.g.position.set(o.x + e * 26, o.y + 1.2 + (c.hop && hop ? Math.sin(hop * Math.PI) * .7 : 0) + Math.sin(T * 9 + i) * .008, o.z + e * 4); c.g.rotation.set(0, Math.PI - o.x * .035 + (show != null ? .55 + T * .35 : 0) + (c.in > .02 ? -1.35 * Math.min(1, c.in * 3) : 0), c.in > .02 ? 0 : Math.sin(T * 2.2 + i * 2) * .006);
    });
    for (const c of cars.values()) c.g.children[1].visible = show == null;
    for (const [n, c] of cars) if (!seen.has(n)) { drop(c); cars.delete(n) }
    // the camera backs away until every jeep fits in the part of the screen the panel leaves free
    if (now - looked > 300) { looked = now; const shop = show != null, r = (shop ? $('hsstage') : stageBox).getBoundingClientRect(), pb = document.querySelector('#party.full .pb')?.getBoundingClientRect(); rect = r.width ? [r.left, r.top, r.width, r.height - (r.height < 520 && !shop ? $('hpbar').offsetHeight : 0)] : pb && w > 1000 ? [pb.right, 0, w - pb.right, h] : [0, 0, w, h] }
    const [rx, ry, rw, rh] = rect, wide = Math.max(1.7, ...pl.map(p => Math.abs(p.x) + 1.9)), t = Math.tan(cam.fov * Math.PI / 360), fit = Math.max(wide / (t * (w / h) * (rw / w)), 3.7 / (t * (rh / h) * (rh < 420 ? .62 : .8)), 11) * (show != null ? .74 : 1) + (l.length > 4 ? 3 : 1.5); dist = dist && !still ? dist + (fit - dist) * (1 - Math.exp(-dt * 3)) : fit;
    cam.aspect = w / h; cam.setViewOffset(w, h, w / 2 - (rx + rw / 2), h / 2 - (ry + rh / 2), w, h); const a = Math.sin(T * .22) * .13; at.set(0, l.length > 4 ? 2.5 : 2.1, -1); here.set(Math.sin(a) * dist, 1.9 + dist * .16, Math.cos(a) * dist); cam.position.copy(here); cam.lookAt(at); cam.updateProjectionMatrix();
    sea.material.uniforms.t.value = T; sea.material.uniforms.eye.value.copy(cam.position); sky.position.copy(cam.position); lights.visible = still || Math.sin(T * 40) > -.995; x.looks.dress(LOOK.tropic); x.looks.time(T); x.looks.mirror(scene, cam, sea); gl.render(scene, cam);
  }
  function drop(c) { c.g.userData.pop?.(); scene.remove(c.g); c.m.material.dispose(); c.g.children[1].material.map.dispose(); c.g.children[1].material.dispose() }

  const wear = h => { if (h !== worn) { worn = h; x.repaint(h) } };   // your own jeep out on the map

  // ---------- the panel ----------
  const names = new Map(), title = m => m.k === 'day' ? "Today's map" : m.k === 'made' ? names.get(m.code) || 'Player map' : /^\d+$/.test(m.seed) ? `Seed ${m.seed}` : `“${m.seed}”`, detail = m => m.k === 'seed' ? (m.short ? 'Short map' : LEVELS[C.dna6(m.seed).lv]) : m.k === 'day' ? 'The same one as the daily' : 'Made by a player', MODE = { free: 'Free drive', race: 'Race' };
  const say = t => { $('hpmsg').textContent = t; clearTimeout(note); if (t) note = setTimeout(() => { $('hpmsg').textContent = '' }, 5000) };
  // the cars you own, and the paints for the one you're in
  let shelf = ''; party.drive = h => { put('hop-hue', h); act?.send({ t: 'hue', h }); wear(h); if (s) paint() };
  function garage() {
    const h = party.you?.hue ?? 0, car = carOf(h), mine = CARS.filter(c => x.owns(c.id)), id = h + mine.map(c => c.id).join(); if (shelf === id) return; shelf = id;
    $('hpcars').hidden = mine.length < 2; $('hpcars').innerHTML = mine.map(c => `<button type="button" data-c="${c.id}" aria-pressed="${c === car}">${c.name}</button>`).join(''); for (const b of $('hpcars').children) b.onclick = () => { const c = CARS.find(c => c.id === b.dataset.c); party.drive(lookNo(c, x.inkFor(c))) };
    $('hphues').innerHTML = swatches(h); for (const b of $('hphues').children) b.onclick = () => { x.inkFor(car, +b.dataset.k); party.drive(lookNo(car, +b.dataset.k)) };
  }
  const picked = () => s.isHost && want || { map: s.map, mode: s.mode }, seed = text => ({ k: 'seed', seed: text }),
    // short maps were all tested beforehand. v6 is which try of the seed can be finished
    random = () => { if (size === 'full') return seed(C.number6()); const i = C.party6(Math.random()); return { k: 'seed', seed: C.numberOf('p', i), short: true, v6: parseInt(C.POOL6[i], 36) } };
  // the host's picks show on everyone's screen, a moment after the last click. A new seed gets its test drive on the host's computer first, so nobody else has to do it
  function choose(map, mode) { if (!s?.isHost) return; want = { map: map || want.map, mode: mode || want.mode }; paint(); if (s.phase !== 'lobby') return; clearTimeout(timer); const mine = want, ready = () => want === mine && s?.isHost && s.phase === 'lobby'; timer = setTimeout(async () => { if (!ready()) return; const m = mine.map; if (m.k === 'seed' && m.v6 === undefined) { const r = await x.ahead(m); if (r?.v6 !== undefined) m.v6 = r.v6; if (!ready()) return } act.send({ t: 'pick', ...want }) }, 350) }
  for (const b of $('hpmodes').children) b.onclick = () => choose(null, b.dataset.v);
  for (const b of $('hptabs').children) b.onclick = () => { tab = b.dataset.v; if (tab === 'day') choose({ k: 'day', day: s.map.k === 'day' ? s.map.day : '' }); else if (tab === 'seed') choose(want.map.k === 'seed' ? want.map : random()); else { paint(); list() } };
  for (const b of $('hpsize').children) b.onclick = () => { size = b.dataset.v; choose(random()) }; $('hpnew').onclick = () => choose(random());
  $('hpseed').onchange = () => { const t = C.tidySeed($('hpseed').value); if (t) choose(seed(t)) }; $('hpseedf').onsubmit = e => { e.preventDefault(); $('hpseed').blur() };
  async function list() { const ul = $('hplist'); ul.innerHTML = '<li><small>Loading…</small></li>'; let l; try { l = await Club.list('new') } catch { ul.innerHTML = "<li><small>Can't reach the player maps right now.</small></li>"; return } for (const m of l) names.set(m.code, m.title); ul.innerHTML = l.length ? l.map(m => `<li><button type="button" data-c="${esc(m.code)}"><b>${esc(m.title)}</b><small>by ${esc(m.by)}</small></button></li>`).join('') : '<li><small>Nobody has published a map yet.</small></li>'; for (const b of ul.querySelectorAll('button')) b.onclick = () => choose({ k: 'made', code: b.dataset.c }); paint() }
  let busy = false; const open = async again => {
    if (!s?.isHost || busy) return; clearTimeout(timer); x.audio(); if (again) { act.send({ t: 'open' }); picking(false); return }
    const mine = want, m = mine.map; if (m.k === 'seed' && m.v6 === undefined) { busy = true; paint(); const r = await x.ahead(m); busy = false; if (r?.v6 !== undefined) m.v6 = r.v6; if (!s?.isHost || want !== mine) { paint(); return } }   // a new seed's test drive isn't done yet: finish it here first
    act.send({ t: 'open', ...mine }); picking(false); paint();
  };
  $('hpgo').onclick = () => open(false); $('hpleave').onclick = () => act.leave(); $('hpshut').onclick = () => picking(false); $('hpchat').onclick = () => live.open();
  $('hpcopy').onclick = async () => { const b = $('hpcopy'); try { await navigator.clipboard.writeText(act.url()); b.textContent = 'Copied!' } catch { b.textContent = s.code } setTimeout(() => { b.textContent = 'Copy link' }, 1600) };
  function picking(v) { if (v && !(s?.isHost && s.phase === 'play')) return; if (v) { want = { map: s.map, mode: s.mode }; tab = s.map.k } root.classList.toggle('picking', v); if (v) { if (tab === 'made') list(); paint(); $('hpgo').focus({ preventScroll: true }) } else if (root.dataset.s === 'play') root.focus({ preventScroll: true }) }
  addEventListener('keydown', e => { if (e.key === 'Escape' && root.classList.contains('picking')) { e.preventDefault(); picking(false) } });

  function preview(m) {   // the map from above. Making it here also means the map is ready sooner once it starts
    const id = idOf(m); if (shownMap === id) return; shownMap = id; const c = $('hpcv'); c.getContext('2d').clearRect(0, 0, c.width, c.height); $('hppic').classList.add('wait');
    x.ahead(m).then(r => { if (m.k === 'seed' && m.v6 === undefined && r?.v6 !== undefined) m.v6 = r.v6; if (shownMap !== id || !s) return; if (r?.title) { names.set(m.code, r.title); paint() } if (!r?.pic && (root.dataset.s === 'party' || root.classList.contains('picking'))) { say("That map didn't load. Pick another one."); return } if (!r?.pic) return; $('hppic').classList.remove('wait'); c.width = r.pic.width; c.height = r.pic.height; c.getContext('2d').drawImage(r.pic, 0, 0) });
  }
  function paint() {
    if (!s) return; const host = s.isHost, { map, mode } = picked(), n = s.players.filter(p => p.online), boss = s.players[s.host]?.name || 'the host', lobby = s.phase === 'lobby', set = (el, k, v) => { for (const b of el.children) b.setAttribute('aria-pressed', b.dataset[k] === v) };
    $('hpcode').textContent = s.code; $('hpkind').textContent = `${s.pub ? 'Public' : 'Private'} party · ${n.length} of 8`; $('hpwho').innerHTML = n.map(p => { const i = s.players.indexOf(p); return `<li style="--c:${paintOf(p.hue)[1]}"><i></i>${esc(p.name)}${i === s.you ? ' (you)' : ''}${i === s.host ? ' <b>host</b>' : ''}</li>` }).join('');
    $('hpname').innerHTML = `<b>${esc(title(map))}</b><small>${detail(map)}</small>`; $('hpmode').textContent = MODE[mode]; $('hpmode').hidden = host; box.classList.toggle('boss', host); set($('hpmodes'), 'v', mode); $('hpmodet').textContent = mode === 'race' ? 'Everyone starts at the same time. First to the goal wins.' : 'Drive around together with no clock. Restart whenever you like.';
    if (host) { set($('hptabs'), 'v', tab); $('hpseeds').hidden = tab !== 'seed'; $('hplist').hidden = tab !== 'made'; if (map.k === 'seed') { size = map.short ? 'short' : 'full'; if (document.activeElement !== $('hpseed')) $('hpseed').value = map.seed } set($('hpsize'), 'v', size); for (const b of $('hplist').querySelectorAll('button')) b.setAttribute('aria-pressed', map.k === 'made' && b.dataset.c === map.code) }
    $('hpgo').hidden = !host; $('hpgo').disabled = busy; $('hpgo').textContent = busy ? 'GETTING READY…' : lobby ? 'START' : 'OPEN MAP'; $('hpwait').hidden = host; $('hpwait').textContent = `Waiting for ${boss} to start…`; $('hpleave').hidden = !lobby; $('hpshut').hidden = lobby;
    garage(); $('hpchat').hidden = !s.chat; if (lobby || root.classList.contains('picking')) preview(map);
    // the bar across the top while a map is open: only the host gets the buttons that change something
    if (!lobby) { const h = `${act.tag(s.game)}<b>${s.code}</b><span class="hpx"> · ${MODE[s.mode]} · ${n.length} here</span>|${host ? '<button type="button" data-a="maps">maps</button><button type="button" data-a="stop">lobby</button>' : ''}<button type="button" data-a="leave">leave</button>`; if (h !== strip || !act.strip.querySelector('[data-a]')) { strip = h; const [a, b] = h.split('|'); act.strip.innerHTML = `<span>${a}</span><span>${b}</span>`; for (const el of act.strip.querySelectorAll('[data-a]')) el.onclick = () => ({ maps: () => picking(!root.classList.contains('picking')), stop: () => act.send({ t: 'stop' }), leave: () => { if (confirm('Leave this party?')) act.leave() } })[el.dataset.a]() } }
    // a race's times: shown once somebody has finished
    const race = party.racing, done = race ? s.players.filter(p => p.time != null).sort((a, b) => a.time - b.time) : [], left = race ? n.filter(p => p.time == null) : []; $('hpres').hidden = !done.length; if (!done.length) return;
    $('hpres').innerHTML = `<h2>${left.length ? 'Race' : 'Race over'}</h2><ol>${done.map((p, i) => `<li class="${p === party.you ? 'me' : ''}"><em>${['🥇', '🥈', '🥉'][i] || i + 1}</em><span>${esc(p.name)}</span><b class="num">${x.clock(p.time)}</b></li>`).join('')}${left.map(p => `<li class="${p === party.you ? 'me' : ''}"><em></em><span>${esc(p.name)}</span><small>driving</small></li>`).join('')}</ol>${host ? '<button type="button">RACE AGAIN</button>' : left.length ? '' : `<small>${esc(boss)} picks what's next.</small>`}`; const b = $('hpres').querySelector('button'); if (b) b.onclick = () => open(true);
  }

  // ---------- what the room says ----------
  function loaded() { if (party.racing && party.you && !party.you.here) act.send({ t: 'here', n: s.run }) }
  function update(now, a) {
    const old = s; s = now; act = a; me = party.you?.name; if (party.you) wear(party.you.hue); if (!old) { shownMap = ''; strip = ''; goRun = 0; want = null; x.enter() } act.show(); live.party(me, s.chat, t => act.send({ t: 'c', x: t }));
    if (s.isHost && (!want || !old?.isHost)) { want = { map: s.map, mode: s.mode }; tab = s.map.k; if (tab === 'made') list() } if (!s.isHost) { want = null; root.classList.remove('picking') }
    if (s.phase === 'lobby') { if (old?.phase !== 'lobby') { root.classList.remove('picking'); emo.classList.remove('on'); stageBox.prepend(chat); $('hpbar').prepend(emo); if (s.isHost) want = { map: s.map, mode: s.mode }; x.lobby() } }
    else if (old?.phase !== 'play' || old.run !== s.run) { root.append(chat, emo); root.classList.remove('picking'); x.begin() } else if (x.isLoaded(s.run)) loaded();
    if (party.racing && s.go != null && goRun !== s.run) { goRun = s.run; goT = performance.now() + s.go; x.go(goT) }
    paint();
  }
  function leave() { if (!s) return; clearTimeout(timer); s = null; act = null; want = null; root.classList.remove('picking'); emo.classList.remove('on'); $('hpres').hidden = true; root.append(chat, emo); live.party(null); wear(get('hop-hue', 0) || 0); x.exit() }
  return party;
}
