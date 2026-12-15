// Deep Golf: the precision mode. Nine holes on the sea floor, one question per hole.
// Every answer is a swing: its depth (its points) is how many metres Inky hits the ball, straight at the pin.
// Overshoot and the next swing goes back. The ball has to stop within CUP metres of the pin to drop.
// The 3D scene uses three.js from a CDN; if that can't load, the game still works with the card alone.
// Uses helpers from index.html (DATA, match, judge, loadBig, octoSrc, tier, SFX, store, ...).
const Golf = (() => {
  const HOLES = 9, CUP = 3, THREE_URL = 'https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js';
  const NAMES = { '-3': 'ALBATROSS', '-2': 'EAGLE', '-1': 'BIRDIE', 0: 'PAR', 1: 'BOGEY', 2: 'DOUBLE BOGEY', 3: 'TRIPLE BOGEY' };
  const name = (n, par) => n === 1 ? 'HOLE IN ONE' : NAMES[n - par] || (n - par > 0 ? '+' + (n - par) : 'CONDOR');
  const toPar = n => n === 0 ? 'E' : n > 0 ? '+' + n : String(n);
  let T = null, loadT = null, root = null, holes = [], h = 0, ball = 0, strokes = 0, used = new Set(), card = [], busy = false, run = 0;
  const el = id => document.getElementById(id);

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
#golf .nogl{position:absolute;inset:0;background:linear-gradient(#1a6d8a,#0b2a4e 60%,#06171c)}
@media (max-height:560px){#golf .gcard h2{font-size:1.05rem}#golf .pin b{font-size:1.5rem}}`;
  document.head.appendChild(css);

  // ---- the course: questions with a long enough answer list, so most distances can be hit ----
  function course() {
    const keys = Object.keys(DATA);
    const ok = openOn(dailyKey()).filter(c => !isOpen(c) && (DATA[c].length >= 25 || BIG.has(keys.indexOf(c))));
    const pars = shuffle([3, 3, 3, 4, 4, 4, 5, 4, 3]), rnd = (a, b) => a + Math.round(Math.random() * (b - a));
    return shuffle(ok).slice(0, HOLES).map((cat, i) => {
      const par = pars[i], len = par === 3 ? rnd(95, 165) : par === 4 ? rnd(180, 250) : rnd(265, 330);
      return { cat, par, len };
    });
  }

  function open() {
    if (root) return;
    clearInterval(timer); live = false; clearFx(); meter(false);
    root = document.createElement('div'); root.id = 'golf';
    root.innerHTML = `<div class="nogl"></div><button type="button" class="gquit">quit</button><div class="gtop" id="gtop"></div><div class="panel gcard" id="gcard"></div>`;
    document.body.append(root);
    root.querySelector('.gquit').onclick = close;
    const best = store.get('dc-golf', {}).best;
    el('gcard').innerHTML = `${buddy('happy', 'Grab a club! The rarer the answer, the further I hit it.', 5)}
      <h2>DEEP GOLF</h2><p>Every answer is a swing: its depth is how far the ball flies, in metres. Land within <b>${CUP} m</b> of the pin to sink it.
      Too far and the next swing comes back. Nine holes, lowest score wins.</p>${legend()}
      <button id="gtee">TEE OFF</button><p><small>${best !== undefined ? 'Best round: ' + toPar(best) + ' · ' : ''}Rounds: ${store.get('dc-golf', {}).n || 0}</small></p>`;
    el('gtee').onclick = () => { SFX.click(); newRound() };
    el('gtee').focus();
    load3d();
  }
  function close() {
    if (!root) return;
    run++; View.stop(); root.remove(); root = null; busy = false; home();
  }

  function newRound() {
    holes = course(); h = 0; card = [];
    if (holes.length < HOLES) { el('gcard').innerHTML = `<p>Not enough questions for a course right now.</p><button id="gback">HOME</button>`; el('gback').onclick = close; return }
    startHole();
  }
  function startHole() {
    const H = holes[h]; ball = 0; strokes = 0; used = new Set(); busy = false;
    loadBig(H.cat);
    View.hole(H.len);
    address('');
  }
  const left = () => holes[h].len - ball;
  function top() {
    const done = card.reduce((a, c) => a + c.n - c.par, 0);
    el('gtop').innerHTML = `<span>HOLE <b>${h + 1}</b>/${HOLES}</span><span>PAR <b>${holes[h].par}</b></span><span>STROKE <b>${card[h] ? card[h].n : strokes + 1}</b></span><span>TOTAL <b>${toPar(done)}</b></span>`;
  }
  // waiting for the next swing
  function address(shot) {
    const H = holes[h], d = Math.abs(left()), t = tier(Math.min(100, d));
    top();
    el('gcard').innerHTML = `<small>HOLE ${h + 1} · ${H.len} m · PAR ${H.par}</small><h2>${esc(ask2(H.cat))}</h2>
      <div class="pin" style="--c:${d > 100 ? '#9fcfc4' : t[2]}"><span>TO THE PIN</span><b>${d} m</b><i>${d > 100 ? 'more than one swing' : 'a ' + t[1] + ' answer'}</i></div>
      <div class="row"><input id="ga" aria-label="Your answer" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="go" placeholder="type an answer"><button id="gsw">SWING</button></div>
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
    await loadBig(H.cat); if (id !== run) return;
    let r = match(H.cat, text);
    if (r && r.hint) { busy = false; return say('So close! Check your spelling.', true) }
    if (!r) {
      say('Not on our list… asking the judge.');
      el('ga').readOnly = true; r = await judge(H.cat, text); if (id !== run || !root) return;
      el('ga').readOnly = false;
      if (!r) { busy = false; return say(judgeBusy ? 'The judge is busy right now. Try another!' : 'The judge says no. Try another!', true) }
    }
    const key = r.name.toLowerCase();
    if (used.has(key)) { busy = false; return say('You already hit ' + esc(r.name) + ' on this hole.', true) }
    used.add(key); strokes++;
    bump(x => { x.tiers[TIERS.indexOf(tier(r.pts))]++; if (!x.rarest || r.pts > x.rarest.pts) x.rarest = { name: r.name, cat: H.cat, pts: r.pts } });
    const from = ball, dir = Math.sign(left()) || 1;
    ball = from + dir * r.pts;
    const rest = left(), sunk = Math.abs(rest) <= CUP;
    el('ga').readOnly = true; el('gsw').disabled = true;
    say(`<b style="color:${tier(r.pts)[2]}">${esc(r.name)}</b> · ${r.pts} m`);
    View.mood(r.pts >= 88 ? 'star' : r.pts >= 50 ? 'wow' : 'happy');
    tone(160, .07, { type: 'square', to: 90, vol: .14 }); tone(1300, .05, { type: 'sine', vol: .05, at: .02 });
    await View.shot(from, ball, holes[h].len, sunk); if (id !== run || !root) return;
    if (sunk) { ball = holes[h].len; return holeDone(false) }
    const note = Math.abs(rest) <= 10 ? 'On the green!' : '';
    if (strokes >= 2 * H.par) return holeDone(true);
    busy = false;
    View.mood(Math.abs(rest) <= 10 ? 'happy' : 'think');
    address(`<b style="color:${tier(r.pts)[2]}">${esc(r.name)}</b> · ${r.pts} m · ${Math.abs(rest)} m ${rest > 0 ? 'short' : 'long'}. ${note}`);
  }

  function holeDone(gaveUp) {
    const H = holes[h], n = gaveUp ? 2 * H.par : strokes; busy = true;
    card[h] = { n, par: H.par, cat: H.cat, up: gaveUp };
    const d = n - H.par, word = gaveUp ? 'PICKED UP' : name(n, H.par), good = !gaveUp && d <= 0;
    top();
    if (good) { SFX.end(true); View.mood('star') } else { SFX.end(false); View.mood(gaveUp ? 'sad' : 'idle') }
    const c = gaveUp ? '#ff6b5e' : d < 0 ? '#ffc857' : d === 0 ? '#7ee081' : '#ff9f43';
    el('gcard').innerHTML = `<small>HOLE ${h + 1} · ${esc(H.cat)}</small>${buddy(good ? 'star' : gaveUp ? 'sad' : 'idle', good ? pick(['Right in the cup!', 'Sploosh!', 'What a shot!']) : gaveUp ? 'The ball is sleeping with the fishes.' : pick(['In at last!', 'It counts!']), 4)}
      <div class="big" style="--c:${c}">${word}</div><p>${n} stroke${n === 1 ? '' : 's'} · par ${H.par}</p>
      <button id="gnext">${h + 1 < HOLES ? 'NEXT HOLE' : 'SCORECARD'}</button>`;
    el('gnext').onclick = () => { SFX.click(); ++h < HOLES ? startHole() : scorecard() };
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
    el('gagain').onclick = () => { SFX.click(); newRound() };
    el('ghome').onclick = close;
    const sh = el('gsh'); sh.onclick = () => navigator.clipboard.writeText(share).then(() => sh.textContent = 'copied!', () => sh.textContent = 'copy failed');
  }

  function load3d() {
    if (T) return View.start();
    (loadT || (loadT = import(THREE_URL).then(m => T = m, e => { console.warn('Deep Golf 3D off:', e); return null }))).then(() => { if (T && root) View.start() });
  }

  // ---- the 3D sea floor: 1 unit = 1 metre. The tee is at z=0 and the pin at z=-len ----
  const View = (() => {
    let R = null, scene, cam, raf = 0, clock = 0, last = 0, ground = null, props = [], kelp = [], fish = [], bubbles, inky, club, ballM, flag, flagGeo, beam, tw = [], mood = 'happy', len = 150;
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
      } catch (e) { console.warn('Deep Golf 3D off:', e); return }
      R.domElement.setAttribute('aria-hidden', 'true');
      root.querySelector('.nogl').replaceWith(R.domElement);
      scene = new T.Scene();
      const sea = new T.Color('#0d4f7a'); scene.background = sea; scene.fog = new T.Fog(sea, 25, 230);
      cam = new T.PerspectiveCamera(55, 1, .3, 600);
      scene.add(new T.HemisphereLight('#9ff0ff', '#1a2a3a', 1.6));
      const sun = new T.DirectionalLight('#fff3d0', 1.4); sun.position.set(30, 80, 20); scene.add(sun);
      // light shafts from the surface
      const g = document.createElement('canvas'); g.width = 4; g.height = 64; const gc = g.getContext('2d'), gr = gc.createLinearGradient(0, 0, 0, 64);
      gr.addColorStop(0, 'rgba(200,255,250,.9)'); gr.addColorStop(1, 'rgba(200,255,250,0)'); gc.fillStyle = gr; gc.fillRect(0, 0, 4, 64);
      const shaftMat = new T.MeshBasicMaterial({ map: new T.CanvasTexture(g), transparent: true, opacity: .13, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide, fog: false });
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
      hole(holes[h] ? holes[h].len : 140, true);
      if (holes[h] && ball) { setBall(ball); placeInky(ball, dirAt(ball)); addressCam(ball, false) }
      last = performance.now(); raf = requestAnimationFrame(frame);
    }
    function fit() {
      if (!R) return;
      R.setPixelRatio(Math.min(1, 330 / innerHeight)); R.setSize(innerWidth, innerHeight, false);
      cam.aspect = innerWidth / innerHeight;
      cam.setViewOffset(innerWidth, innerHeight, 0, innerHeight * .24, innerWidth, innerHeight);   // lift the scene above the card
      cam.updateProjectionMatrix();
    }
    function stop() {
      cancelAnimationFrame(raf); raf = 0; removeEventListener('resize', fit); tw = [];
      if (R) { scene.traverse(o => { o.geometry?.dispose(); [].concat(o.material || []).forEach(m => { m.map?.dispose(); m.dispose() }) }); R.dispose(); R.forceContextLoss?.(); }
      R = null; ground = null; props = []; kelp = []; fish = []; Object.keys(texCache).forEach(k => delete texCache[k]);
    }
    const clear = () => { for (const o of props) { scene.remove(o); o.traverse(c => { c.geometry?.dispose(); if (c.material && !c.material.shared) c.material.dispose?.() }) } props = []; kelp = []; fish = [] };
    const add = o => { scene.add(o); props.push(o); return o };

    // build the hole: ground, fairway stripes, green, pin, markers, rocks, coral, kelp and fish
    function hole(L, keepCam) {
      len = L; if (!R) return;
      clear();
      const r = rand(L * 7919 + h * 31), far = L + 90, near = 45, depth = far + near;
      const geo = new T.PlaneGeometry(220, depth, 64, Math.round(depth / 3.5)); geo.rotateX(-Math.PI / 2); geo.translate(0, 0, (near - far) / 2);
      const p = geo.attributes.position, col = new Float32Array(p.count * 3), c = new T.Color();
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i), z = p.getZ(i), y = height(x, z); p.setY(i, y);
        const a = Math.abs(x), dPin = Math.hypot(x, z + L);
        if (dPin < 12) c.set(dPin < 1.6 ? '#0a1a1c' : '#5fe0b0');
        else if (a < 10 && z < 6 && z > -L - 30) c.set(Math.floor(-z / 10) % 2 ? '#2f9a72' : '#278a64');
        else if (a < 15 && z < 10 && z > -L - 36) c.set('#3f7f5c');
        else c.set(y > 6 ? '#7a6a58' : '#c4ac74').offsetHSL(0, 0, (r() - .5) * .06);
        if (z > -4 && z < 4 && a < 4) c.set('#5fb56b');   // the tee box
        col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
      }
      geo.setAttribute('color', new T.BufferAttribute(col, 3)); geo.computeVertexNormals();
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
        const cv = document.createElement('canvas'); cv.width = 64; cv.height = 32; const x = cv.getContext('2d');
        x.fillStyle = '#06171c'; x.fillRect(0, 0, 64, 32); x.fillStyle = d === 50 * Math.round(L / 50) ? '#ffc857' : '#eafff8'; x.font = 'bold 20px monospace'; x.textAlign = 'center'; x.fillText(d + 'm', 32, 23);
        const t = new T.CanvasTexture(cv); t.magFilter = T.NearestFilter;
        for (const s of [-1, 1]) {
          const sp = add(new T.Sprite(new T.SpriteMaterial({ map: t }))); sp.scale.set(3, 1.5, 1); sp.position.set(s * 12.5, 2.2, -d);
          const post = add(new T.Mesh(new T.BoxGeometry(.25, 1.5, .25), new T.MeshStandardMaterial({ color: '#f2ead8' }))); post.position.set(s * 12.5, .75, -d);
        }
      }
      // rocks, coral and kelp, kept off the fairway
      const rockM = new T.MeshStandardMaterial({ color: '#5a6f7e', flatShading: true, roughness: 1 });
      const CORAL = ['#ff7bac', '#ff9f43', '#c58bff', '#ff5e7a', '#ffc857'];
      for (let i = 0; i < 70; i++) {
        const side = r() < .5 ? -1 : 1, x = side * (17 + r() * 60), z = near - r() * depth, y = height(x, z);
        const s = 1 + r() * 4, rock = add(new T.Mesh(new T.IcosahedronGeometry(s, 0), rockM));
        rock.position.set(x, y + s * .3, z); rock.rotation.set(r() * 3, r() * 3, r() * 3); rock.scale.y = .6 + r() * .5;
      }
      for (let i = 0; i < 60; i++) {
        const side = r() < .5 ? -1 : 1, x = side * (15 + r() * 30), z = near - r() * depth, y = height(x, z), m = new T.MeshStandardMaterial({ color: CORAL[i % 5], flatShading: true, roughness: .8 });
        const g = add(new T.Group()); g.position.set(x, y, z);
        for (let k = 0; k < 3 + (r() * 3 | 0); k++) { const b = new T.Mesh(new T.ConeGeometry(.35 + r() * .3, 1.5 + r() * 2.5, 5), m); b.position.set((r() - .5) * 1.6, .9, (r() - .5) * 1.6); b.rotation.set((r() - .5) * .9, 0, (r() - .5) * .9); g.add(b) }
      }
      const kelpM = new T.MeshStandardMaterial({ color: '#3f9a4c', side: T.DoubleSide, flatShading: true, roughness: 1 });
      for (let i = 0; i < 46; i++) {
        const side = r() < .5 ? -1 : 1, x = side * (14 + r() * 24), z = near - r() * depth, hgt = 6 + r() * 12;
        const kg = new T.PlaneGeometry(.9, hgt, 1, 10); kg.translate(0, hgt / 2, 0);
        const k = add(new T.Mesh(kg, kelpM)); k.position.set(x, height(x, z) - .2, z); k.rotation.y = r() * 3;
        k.userData.base = Float32Array.from(kg.attributes.position.array); k.userData.ph = r() * 6; kelp.push(k);
      }
      const fishM = ['#ffc857', '#4fd6b8', '#ff8a65', '#b8e986'].map(c => new T.MeshStandardMaterial({ color: c, flatShading: true }));
      for (let i = 0; i < 12; i++) {
        const f = add(new T.Mesh(new T.ConeGeometry(.35, 1.3, 4), fishM[i % 4])); f.rotation.z = Math.PI / 2;
        f.userData = { cx: (r() - .5) * 50, cz: -r() * (L + 40), rr: 6 + r() * 14, y: 3 + r() * 9, sp: (.25 + r() * .35) * (r() < .5 ? -1 : 1), ph: r() * 6 }; fish.push(f);
      }
      // the camera flies to the new tee
      setBall(0); placeInky(0, 1);
      addressCam(0, !keepCam && !still);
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
      if (!R) return new Promise(ok => setTimeout(ok, 500));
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
      const dt = Math.min(.05, (now - last) / 1000); last = now; clock += dt;
      for (const a of tw.slice()) { const k = Math.min(1, (now - a.t0) / a.ms); a.fn(k); if (k >= 1) { tw.splice(tw.indexOf(a), 1); a.ok() } }
      // Inky's arms wiggle, like everywhere else
      const f = (clock / .42 | 0) % 2; inky.material.map = tex(mood, f);
      if (!still) {
        const b = bubbles.geometry.attributes.position; for (let i = 0; i < b.count; i++) { let y = b.getY(i) + dt * (1 + i % 3); if (y > 60) y = 0; b.setY(i, y) } b.needsUpdate = true;
        for (const k of kelp) { const pa = k.geometry.attributes.position, base = k.userData.base; for (let i = 0; i < pa.count; i++) { const y = base[i * 3 + 1]; pa.setX(i, base[i * 3] + Math.sin(clock * 1.3 + k.userData.ph + y * .25) * y * .06) } pa.needsUpdate = true }
        for (const o of fish) { const u = o.userData, a = clock * u.sp + u.ph; o.position.set(u.cx + Math.cos(a) * u.rr, u.y + Math.sin(a * 2) * .5, u.cz + Math.sin(a) * u.rr); o.rotation.y = -a + (u.sp > 0 ? 0 : Math.PI) }
        if (flagGeo) { const pa = flagGeo.attributes.position; for (let i = 0; i < pa.count; i++) { const x = pa.getX(i) + 1.5; pa.setZ(i, Math.sin(clock * 4 + x * 1.6) * x * .18) } pa.needsUpdate = true }
        for (const p of puffs) { p.life -= dt * .9; const a = p.pts.geometry.attributes.position; p.v.forEach((v, i) => { a.setXYZ(i, a.getX(i) + v[0], a.getY(i) + v[1], a.getZ(i) + v[2]) }); a.needsUpdate = true; p.pts.material.opacity = Math.max(0, p.life) }
        puffs = puffs.filter(p => { if (p.life > 0) return true; scene.remove(p.pts); p.pts.geometry.dispose(); p.pts.material.dispose(); return false });
      }
      scene.traverse(o => { if (o.userData.shaft) o.rotation.y = Math.atan2(cam.position.x - o.position.x, cam.position.z - o.position.z) });
      // camera: chase the ball in flight, otherwise ease to its goal
      if (follow && ballM) {
        const d = follow, b = ballM.position, k = zoom();
        approach(camPos, { x: 6 * d * k, y: b.y * .6 + 5 * k, z: b.z + 16 * d * k }, dt * 3); approach(camLook, { x: 0, y: b.y * .7, z: b.z - 8 * d }, dt * 5);
      } else if (camGoal.p) { approach(camPos, camGoal.p, dt * 2.2); approach(camLook, camGoal.l, dt * 2.2) }
      cam.position.set(camPos.x, camPos.y + Math.sin(clock * .7) * .15, camPos.z); cam.lookAt(camLook.x, camLook.y, camLook.z);
      R.render(scene, cam);
    }
    const approach = (a, b, k) => { k = Math.min(1, k); a.x += (b.x - a.x) * k; a.y += (b.y - a.y) * k; a.z += (b.z - a.z) * k };
    return { start, stop, hole: L => hole(L), shot, mood: m => { mood = m } };
  })();

  return { open, close };
})();
