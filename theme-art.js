// The worlds of the themed Infinitians, drawn instead of the ocean (infinitian.html's draw() calls ThemeWorld.draw).
// Same pixel canvas and helpers as the ocean: cx, W, H, R(x,y,w,h,color), cam (0 = home, 1 = the bottom, or the top).
//   minecraft: dig down from the grass through dirt, stone and deepslate, past ores and torches, to the lava
//   chemistry: sink through a giant beaker whose solution changes colour, past molecules and atoms, to the burner flame
//   aerospace: fly UP from the runway, through the clouds and the edge of space, past satellites and the Moon
//   english:   fall down a well of bookshelves, past floating letters and paper planes, into a pool of ink
(() => {
  const ID = window.THEME_ID; if (!ID) return;
  const ramp = (v, a, b) => Math.max(0, Math.min(1, (v - a) / (b - a))), mod = (a, n) => ((a % n) + n) % n;
  const hash = (a, b = 0) => { let h = Math.imul(a ^ 0x9e3779b9, 374761393) ^ Math.imul(b + 7, 668265263); h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296 };
  const blend = (list, v) => { let i = 0; while (i < list.length - 2 && v > list[i + 1][0]) i++; const [a, p] = list[i], [b, q] = list[i + 1], k = ramp(v, a, b); return p.map((c, j) => c + (q[j] - c) * k) };
  const rgb = c => `rgb(${c.map(v => v | 0)})`, hex = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16));
  const shade = (c, k) => rgb(hex(c).map(v => Math.min(255, v * k)));
  // soft lights, added after everything else
  const lamps = {}; let glows = [];
  const glow = (x, y, r, c, a = 1) => glows.push([x, y, r, c, a]);
  const lamp = c => lamps[c] || (lamps[c] = (() => { const q = document.createElement('canvas'); q.width = q.height = 64; const g = q.getContext('2d'), s = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    s.addColorStop(0, `rgba(${c},.75)`); s.addColorStop(.35, `rgba(${c},.28)`); s.addColorStop(1, `rgba(${c},0)`); g.fillStyle = s; g.fillRect(0, 0, 64, 64); return q })());
  function lights() {
    cx.globalCompositeOperation = 'lighter';
    for (const [x, y, r, c, a] of glows) if (y > -r && y < H + r) { cx.globalAlpha = Math.max(0, Math.min(1, a)); cx.drawImage(lamp(c), x - r, y - r, r * 2, r * 2) }
    cx.globalAlpha = 1; cx.globalCompositeOperation = 'source-over'; glows = [];
  }
  function dark(k, c = '3,2,14') {
    if (k <= 0) return;
    const g = cx.createRadialGradient(W / 2, H * .5, H * .16, W / 2, H * .5, Math.max(W, H) * .62);
    g.addColorStop(0, `rgba(${c},0)`); g.addColorStop(1, `rgba(${c},${k})`); cx.fillStyle = g; cx.fillRect(0, 0, W, H);
  }
  const art = (rows, pal) => { const c = document.createElement('canvas'); c.width = Math.max(...rows.map(r => r.length)); c.height = rows.length; const g = c.getContext('2d');
    rows.forEach((r, j) => [...r].forEach((ch, i) => { if (pal[ch]) { g.fillStyle = pal[ch]; g.fillRect(i, j, 1, 1) } })); return c };
  const stamp = (im, x, y, flip) => { x |= 0; y |= 0; if (!flip) return cx.drawImage(im, x, y); cx.save(); cx.translate(x + im.width, y); cx.scale(-1, 1); cx.drawImage(im, 0, 0); cx.restore() };
  const SCALE = () => H * 5;               // world pixels from home to the bottom
  const down = d => H * .5 + (d - cam) * SCALE();   // screen y of a depth
  const dust = [...Array(50)].map(() => ({ x: Math.random(), y: Math.random(), z: .5 + Math.random(), p: Math.random() * 7 }));
  function motes(t, speed, color, top = 0, dir = 1) {
    const v = Math.abs(speed) * SCALE();
    for (const p of dust) { const y = mod(p.y * H - dir * cam * SCALE() * p.z, H); if (y < top) continue; const len = Math.min(H * .3, v * p.z * 2.5);
      cx.globalAlpha = len > 2 ? .4 : .2 + .14 * Math.sin(t / 900 + p.p); R(p.x * W + Math.sin(t / 2400 + p.p) * 3, len > 2 && dir < 0 ? y - len : y, 1, Math.max(1, len), color) }
    cx.globalAlpha = 1;
  }

  // ======================= MINECRAFT =======================
  const MC = (() => {
    const B = 8;
    const LAYERS = { grass: '#5d9b3a', dirt: '#86603c', stone: '#7d7d7d', deep: '#4c4c55', bedrock: '#3a3a3a' };
    const ORES = [['#2b2b2b', 0], ['#d8af93', .08], ['#e0763c', .12], ['#f5d33b', .34], ['#2a4fd0', .42], ['#ff2a2a', .5], ['#5ff0e8', .72], ['#2ee06a', .6]];
    const creeper = art(['.gggg.', '.gkgk.', '.ggkg.', '.gkkg.', '..gg..', '..gg..', '..gg..', '..gg..', '.g..g.', '.g..g.'], { g: '#4fc04a', k: '#142a12' });
    const zombie = art(['.cccc.', '.ckck.', '.cccc.', 'bbbbbb', 'cbbbbc', 'cbbbbc', '.pppp.', '.p..p.', '.p..p.', '.n..n.'], { c: '#5fa04e', k: '#122', b: '#2f8fa0', p: '#3a3a9a', n: '#555' });
    const skel = art(['.wwww.', '.wkwk.', '.wwww.', '..ww..', 'w.ww.w', 'w.ww.w', '..ww..', '.w..w.', '.w..w.', '.w..w.'], { w: '#d8d8d0', k: '#222' });
    const ender = art(['.kkkk.', '.pkkp.', '.kkkk.', '..kk..', 'k.kk.k', 'k.kk.k', 'k.kk.k', '..kk..', '.k..k.', '.k..k.', '.k..k.', '.k..k.'], { k: '#141018', p: '#d070ff' });
    const bat = [art(['k.....k', 'kk.k.kk', '.kkkkk.', '..k.k..'], { k: '#3a2f2a' }), art(['..k.k..', '.kkkkk.', 'kk...kk', 'k.....k'], { k: '#3a2f2a' })];
    const MOBS = [[.27, creeper, 0], [.42, zombie, 1], [.58, skel, 0], [.74, ender, 1], [.9, creeper, 1]];
    function block(x, y, base, bx, by) {
      R(x, y, B, B, base);
      for (let i = 0; i < 6; i++) { const h = hash(bx * 31 + i, by * 17 + i); R(x + (h * 8 | 0), y + (hash(bx + i * 7, by - i) * 8 | 0), 1 + (h > .7), 1, h < .5 ? shade(base, .8) : shade(base, 1.18)) }
    }
    function draw(t, speed) {
      const top = cam * SCALE() - H * .5, surf = down(-.028);
      // sky
      if (surf > 0) {
        for (let y = 0; y < surf; y += 3) R(0, y, W, 3, rgb(blend([[0, [120, 170, 255]], [1, [180, 215, 255]]], y / Math.max(1, surf))));
        R(W * .78, surf - H * .5, 12, 12, '#fff6a0'); R(W * .78 + 2, surf - H * .5 + 2, 8, 8, '#ffe066');
        for (let i = 0; i < 5; i++) { const x = mod(i * 97 + t / 120, W + 60) - 40, y = surf - H * (.15 + .07 * (i % 3)); R(x, y, 24 + i % 3 * 8, 4, '#fff'); R(x + 4, y - 3, 12, 3, '#fff') }
        // trees on the grass
        for (let i = 0; i < 4; i++) { const x = (W * (.1 + i * .27)) | 0; if (Math.abs(x - W / 2) < W * .18) continue; R(x, surf - 14, 3, 14, '#6b4a2a'); R(x - 6, surf - 24, 15, 11, '#3f8f2a'); R(x - 3, surf - 28, 9, 4, '#4fa83a') }
      }
      // blocks: solid walls, and a cave down the middle where you dig
      const r0 = Math.floor(top / B);
      for (let by = r0; by * B < top + H + B; by++) {
        const wy = by * B, y = wy - top, d = (wy) / SCALE() - .028 + .028; if (y + B < surf) continue;
        const row = by - Math.floor((-.028 * SCALE() + H * 0) / B);
        const dd = (wy - (-.028 * SCALE())) / SCALE();
        const base = dd < .006 ? LAYERS.grass : dd < .05 ? LAYERS.dirt : dd < .55 ? LAYERS.stone : dd < 1.05 ? LAYERS.deep : LAYERS.bedrock;
        const hw = dd < .03 ? W * .07 : W * (.16 + .06 * Math.sin(wy / 53) + .04 * Math.sin(wy / 17)) * (dd > 1.02 ? 2.2 : 1);
        for (let bx = 0; bx * B < W; bx++) {
          const x = bx * B, cxm = x + B / 2, air = Math.abs(cxm - W / 2) < hw && dd > .004;
          if (air) { R(x, y, B, B, shade(base === LAYERS.grass ? LAYERS.dirt : base, .42)); continue }
          block(x, y, base, bx, by);
          // an ore now and then: which kinds can show up depends on the depth, diamonds deepest
          if (dd > .02 && base !== LAYERS.bedrock && hash(bx, by + 999) < .06) { const can = ORES.filter(o => dd > o[1]), c = can[hash(bx * 3, by) * can.length | 0][0];
            R(x + 1, y + 2, 2, 2, c); R(x + 5, y + 1, 2, 2, c); R(x + 3, y + 5, 2, 2, c); R(x + 6, y + 5, 1, 1, c); if (c === '#5ff0e8' || c === '#ff2a2a' || c === '#2ee06a') glow(x + 4, y + 4, 8, c === '#ff2a2a' ? '255,60,60' : '90,240,230', .5) }
          if (base === LAYERS.grass) R(x, y, B, 2, '#4f8f2f');
        }
        // a torch on the cave wall every few blocks
        if (dd > .05 && by % 7 === 0) for (const s of [-1, 1]) { const x = W / 2 + s * hw + (s > 0 ? -2 : 0); R(x, y + 2, 2, 5, '#8a6a3a'); R(x, y, 2, 2, (t / 150 | 0) % 2 ? '#ffd040' : '#ffa020'); glow(x + 1, y + 1, 16 + Math.sin(t / 200 + by) * 1.5, '255,190,90', .8) }
        // lava falls and lava at the bottom
        if (dd > .82 && by % 23 === 5) { const x = W / 2 + (by % 2 ? -1 : 1) * hw * .8; R(x, y, 3, B * 3, '#ff7a1a'); glow(x, y + B, 12, '255,110,30', .6) }
      }
      const lava = down(1.08);
      if (lava < H) { for (let x = 0; x < W; x += 2) R(x, lava + Math.sin(x / 7 + t / 400) * 1.5, 2, H, (x / 2 | 0) % 5 ? '#ff6a10' : '#ffb030'); glow(W / 2, lava, W * .5, '255,100,20', .7) }
      // mobs in the cave
      for (const [d, im, s] of MOBS) { const y = down(d); if (y < -20 || y > H + 20) continue; const x = W / 2 + (s ? 1 : -1) * W * .1 + Math.sin(t / 1400 + d * 9) * W * .05; stamp(im, x, y, Math.cos(t / 1400 + d * 9) < 0); if (im === ender) glow(x + 2, y + 1, 6, '210,110,255', .7) }
      for (let i = 0; i < 6; i++) { const d = .15 + i * .11, y = down(d) + Math.sin(t / 300 + i) * 4; if (y < -10 || y > H + 10) continue; stamp(bat[(t / 120 + i | 0) % 2], mod(i * 53 + t / (30 + i * 4), W + 20) - 10, y) }
      motes(t, speed, '#bfb6a8', Math.max(0, surf));
      dark(ramp(cam, .1, .9) * .7, '6,4,4');
      lights();
    }
    return { draw };
  })();

  // ======================= CHEMISTRY =======================
  const CHEM = (() => {
    const LIQ = [[0, [110, 230, 190]], [.22, [60, 180, 220]], [.45, [80, 90, 210]], [.68, [150, 60, 180]], [.88, [210, 50, 90]], [1.1, [255, 120, 50]]];
    const C = { O: '#ff4a4a', H: '#f2f2f2', C: '#303038', N: '#4a7aff', S: '#ffd84a', Cl: '#5ae05a', Na: '#b070ff' };
    const MOL = [  // atoms [x, y, kind], bonds between atom indexes
      { a: [[0, 0, 'O'], [-5, 4, 'H'], [5, 4, 'H']], b: [[0, 1], [0, 2]] },                         // water
      { a: [[0, 0, 'C'], [-7, 0, 'O'], [7, 0, 'O']], b: [[0, 1], [0, 2]] },                         // carbon dioxide
      { a: [[0, 0, 'C'], [0, -6, 'H'], [6, 2, 'H'], [-6, 2, 'H'], [0, 6, 'H']], b: [[0, 1], [0, 2], [0, 3], [0, 4]] },   // methane
      { a: [[0, 0, 'N'], [-5, 4, 'H'], [5, 4, 'H'], [0, -6, 'H']], b: [[0, 1], [0, 2], [0, 3]] },   // ammonia
      { a: [...Array(6)].map((_, i) => [Math.cos(i * 1.047) * 7, Math.sin(i * 1.047) * 7, 'C']), b: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 0]] },   // benzene ring
      { a: [[0, 0, 'Na'], [8, 0, 'Cl']], b: [[0, 1]] },                                              // salt
      { a: [[0, 0, 'S'], [-6, -4, 'O'], [6, -4, 'O'], [-6, 4, 'O'], [6, 4, 'O']], b: [[0, 1], [0, 2], [0, 3], [0, 4]] },   // sulfate
    ];
    const things = [...Array(26)].map((_, i) => ({ d: .02 + i * .041, x: hash(i, 1), k: i % MOL.length, v: (hash(i, 2) - .5) * 8, p: hash(i, 3) * 7, atom: i % 4 === 3 }));
    let bubbles = [];
    function molecule(m, x, y, t, p) {
      const ang = t / 2600 + p, ca = Math.cos(ang), sa = Math.sin(ang), at = m.a.map(([a, b, k]) => [x + a * ca - b * sa, y + a * sa + b * ca, k]);
      for (const [i, j] of m.b) { const [x1, y1] = at[i], [x2, y2] = at[j]; for (let s = 0; s <= 1; s += .12) R(x1 + (x2 - x1) * s, y1 + (y2 - y1) * s, 1, 1, '#d8d8e8') }
      for (const [a, b, k] of at) { const r = k === 'H' ? 1 : 2; R(a - r, b - r, r * 2 + 1, r * 2 + 1, C[k]); R(a - r, b - r, 1, 1, '#ffffff') }
    }
    function atom(x, y, t, p) {
      R(x - 2, y - 2, 5, 5, '#ff7040'); R(x - 1, y - 1, 2, 2, '#ffd0a0'); glow(x, y, 10, '255,140,80', .8);
      for (let o = 0; o < 3; o++) { const tilt = o * 1.05 + p; for (let s = 0; s < 6.28; s += .14) { const ex = Math.cos(s) * 12, ey = Math.sin(s) * 4; R(x + ex * Math.cos(tilt) - ey * Math.sin(tilt), y + ex * Math.sin(tilt) + ey * Math.cos(tilt), 1, 1, '#9fe8ff66') }
        const s = t / 400 * (1 + o * .3) + o, ex = Math.cos(s) * 12, ey = Math.sin(s) * 4, ax = x + ex * Math.cos(tilt) - ey * Math.sin(tilt), ay = y + ex * Math.sin(tilt) + ey * Math.cos(tilt);
        R(ax - 1, ay - 1, 2, 2, '#9fe8ff'); glow(ax, ay, 5, '120,220,255', .9) }
    }
    function draw(t, speed) {
      const surf = down(-.028), wall = W * (W < 160 ? .06 : .1);
      // the lab above the beaker
      if (surf > 0) {
        for (let y = 0; y < surf; y += 3) R(0, y, W, 3, rgb(blend([[0, [92, 84, 128]], [1, [124, 114, 160]]], y / Math.max(1, surf))));
        for (let x = 0; x < W; x += 16) R(x, surf - H * .32, 15, 1, "#8a80b0");
        const sh = surf - H * .22; R(0, sh, W, 3, '#8a7a9a');
        [[.08, '#ff7aa0', 10], [.2, '#7ad8ff', 14], [.8, '#b8ff7a', 12], [.92, '#ffd07a', 9]].forEach(([fx, c, h]) => { const x = W * fx; R(x - 4, sh - h, 9, h, '#ffffff66'); R(x - 3, sh - h * .55, 7, h * .55, c); R(x - 1, sh - h - 4, 3, 4, '#ffffff88') });
        R(wall - 3, surf - 6, W - wall * 2 + 6, 3, '#e8f4ff');   // the beaker's rim
      }
      // the solution, row by row
      for (let y = Math.max(0, surf) | 0; y < H; y += 3) R(0, y, W, 3, rgb(blend(LIQ, cam + (y / H - .5) / 5)));
      if (surf > 0) for (let x = 0; x < W; x += 3) R(x, surf + Math.sin(x / 9 + t / 500) * 1.5, 3, 2, '#e8fff8');
      // glass walls with measuring marks
      const top = cam * SCALE();
      for (const s of [0, 1]) { const x = s ? W - wall : 0; R(x, Math.max(0, surf - 4), wall, H, '#ffffff22'); R(s ? W - wall : wall - 2, Math.max(0, surf - 4), 2, H, '#ffffff66'); R(s ? W - wall + 3 : 3, Math.max(0, surf), 1, H, '#ffffff33') }
      for (let k = Math.floor(top / 12); k * 12 < top + H; k++) { const y = k * 12 - top + H * .5; if (y < surf + 4) continue; R(wall, y, k % 5 ? 4 : 9, 1, '#ffffffaa') }
      // crystals on the glass, deeper down
      for (let i = 0; i < 18; i++) { const d = .45 + i * .035, y = down(d); if (y < -30 || y > H + 10) continue; const s = i % 2, h = 8 + hash(i, 5) * 18 | 0, c = ['#ff8ad8', '#9a8aff', '#7affe8'][i % 3];
        for (let j = 0; j < h; j++) { const w = Math.max(1, 5 - j * 5 / h * 1.2); R(s ? W - wall - w - j * .5 : wall + j * .5, y - j, w, 1, j % 4 ? c : '#ffffff') } glow(s ? W - wall - 3 : wall + 3, y - h / 2, h, s ? '160,140,255' : '255,140,220', .5) }
      // molecules and atoms drifting
      for (const o of things) { const y = down(o.d) + Math.sin(t / 1300 + o.p) * 3; if (y < Math.max(-20, surf + 6) || y > H + 20) continue;
        const x = wall + 10 + mod(o.x * (W - wall * 2 - 20) + o.v * t / 1000, W - wall * 2 - 20); if (o.atom) atom(x, y, t, o.p); else molecule(MOL[o.k], x, y, t, o.p) }
      // bubbles rise all the time, more while you sink
      if (Math.random() < (.3 + Math.abs(speed) * 400) * step) bubbles.push({ x: wall + 4 + Math.random() * (W - wall * 2 - 8), y: H + 4, v: .4 + Math.random(), s: Math.random() < .3 ? 3 : 2 });
      for (const b of bubbles) { b.y -= (b.v + Math.max(0, speed) * SCALE() * 1.1) * step; R(b.x + Math.sin(b.y / 8) * 1.2, b.y, b.s, 1, '#ffffffaa'); R(b.x + Math.sin(b.y / 8) * 1.2, b.y + b.s - 1, b.s, 1, '#ffffff66') }
      bubbles = bubbles.filter(b => b.y > Math.max(-4, surf)).slice(-200);
      // the burner under the beaker
      const bottom = down(1.08);
      if (bottom < H + 40) { R(0, bottom, W, 3, '#e8f4ff'); R(0, bottom + 3, W, H, '#2a2030');
        for (let i = 0; i < 5; i++) { const x = W * (.3 + i * .1), h = 10 + Math.sin(t / 90 + i) * 3; R(x - 3, bottom + 4, 6, h * .5, '#4a8aff'); R(x - 1, bottom + 4, 2, h, '#9fd8ff'); glow(x, bottom + 6, 18, '90,150,255', .9) } }
      motes(t, speed, '#ffffff', Math.max(0, surf));
      dark(ramp(cam, .4, .95) * .45, '20,4,30');
      lights();
    }
    return { draw };
  })();

  // ======================= AEROSPACE (up) =======================
  const AERO = (() => {
    const SKY = [[-.1, [150, 215, 255]], [.12, [100, 180, 255]], [.28, [50, 120, 220]], [.42, [24, 60, 150]], [.56, [10, 22, 70]], [.72, [4, 8, 26]], [1.2, [2, 2, 10]]];
    const up = d => H * .62 + (cam - d) * SCALE();     // screen y of an altitude: things you rise past slide down
    const stars = [...Array(140)].map(() => ({ x: Math.random(), y: Math.random(), b: Math.random(), p: Math.random() * 7 }));
    const plane = art(['.......kk.........', '......kwwk........', 'k....kwwwwkkkkk...', 'kkkkkwwwwwwwwwwwkk', '.kkkbbbbbbbbbbbbbbk', '......kwwwk.......', '.......kwk........'], { k: '#3a4a6a', w: '#f4f6fa', b: '#3a7ad8' });
    const jet = art(['k.........', 'kk..kk....', 'kkkkkkkkk.', '.kkkkkkkkk', 'kk..kk....', 'k.........'], { k: '#5a6478' });
    const bird = [art(['k...k', '.k.k.', '..k..'], { k: '#2a2a3a' }), art(['.....', 'kk.kk', '..k..'], { k: '#2a2a3a' })];
    const sat = art(['bbb.....bbb', 'bbb.....bbb', 'bbbkgggkbbb', 'bbb.ggg.bbb', 'bbb..w..bbb'], { b: '#3a6ad8', g: '#d8c070', k: '#888', w: '#fff' });
    const balloon = art(['..rrrr..', '.ryyyyr.', 'rryyyyrr', 'ryyrryyr', 'rryyyyrr', '.ryyyyr.', '..r..r..', '...rr...', '...bb...'], { r: '#e04040', y: '#ffd84a', b: '#8a5a2a' });
    const astro = art(['.www.', 'wgggw', 'wgggw', '.www.', 'wwwww', 'w.w.w', '.w.w.', '.w.w.'], { w: '#f4f4f4', g: '#ffb84a' });
    const CLOUDS = [...Array(16)].map((_, i) => ({ d: .02 + i * .018 + hash(i, 4) * .01, x: hash(i, 5), w: 30 + hash(i, 6) * 40, v: 2 + hash(i, 7) * 5 }));
    function cloud(x, y, w, a) { cx.globalAlpha = a; R(x, y, w, 6, '#ffffff'); R(x + w * .15, y - 4, w * .45, 4, '#ffffff'); R(x + w * .45, y - 7, w * .3, 7, '#ffffff'); R(x, y + 5, w, 2, '#dfe8f4'); cx.globalAlpha = 1 }
    function draw(t, speed) {
      // sky, by the altitude of each row
      for (let y = 0; y < H; y += 3) R(0, y, W, 3, rgb(blend(SKY, cam + (H * .62 - y) / SCALE())));
      // stars come out as the air thins
      const st = ramp(cam, .38, .62);
      if (st) for (const s of stars) { const y = mod(s.y * H + cam * SCALE() * .08, H); cx.globalAlpha = st * (.4 + .6 * s.b) * (.7 + .3 * Math.sin(t / 700 + s.p)); R(s.x * W, y, s.b > .9 ? 2 : 1, s.b > .9 ? 2 : 1, s.b > .95 ? '#ffe8a0' : '#ffffff') }
      cx.globalAlpha = 1;
      // the Earth below, curving away once you are high enough
      const ek = ramp(cam, .36, .6) - ramp(cam, .74, 1) * .9;   // rises into view, then falls away as you leave orbit
      if (ek) { const ey = H * (1.55 - ek * .55) + 0, r = W * 1.6;
        for (let y = Math.max(0, ey - r * .06) | 0; y < H; y += 2) { const dy = y - (ey + r * .94), half = Math.sqrt(Math.max(0, r * r - dy * dy)); if (!half) continue; const band = (y - ey) / 30;
          R(W / 2 - half, y, half * 2, 2, band < .15 ? '#9fe0ff' : (hash(y >> 2, 3) < .25 ? '#3f9a4a' : hash(y >> 2, 4) < .2 ? '#f0f4ff' : '#2a6ad0')) }
        glow(W / 2, ey + 6, W * .6, '120,200,255', .35) }
      // the ground and the runway
      const g = up(0);
      if (g < H + 20) {
        R(0, g, W, H, '#5aa84a'); R(0, g, W, 2, '#7ac85a');
        for (let i = 0; i < 6; i++) { const x = W * (i / 5), h = 10 + hash(i, 9) * 18; R(x - 20, g - h * .4, 40, h * .4, '#4a8a3a') }
        R(0, g + 4, W, 10, '#4a4a52'); for (let x = 0; x < W; x += 14) R(x, g + 8, 7, 2, '#f4f4f4');
        const tx = W * .14; R(tx, g - 26, 6, 26, '#d8d8e0'); R(tx - 3, g - 32, 12, 6, '#3a7ad8'); R(tx - 2, g - 31, 10, 3, '#9fe8ff');
        const px = W * .84; for (let j = 0; j < 40; j += 4) { R(px, g - j, 2, 4, '#c04040'); R(px + 8, g - j, 2, 4, '#c04040'); R(px, g - j, 10, 1, '#c04040') } R(px - 4, g - 2, 18, 3, '#6a6a72');
        if (cam < .05) { for (let i = 0; i < 8; i++) { const a = (t / 300 + i) % 1; cx.globalAlpha = 1 - a; R(W / 2 - 6 + i * 1.5, g - 2 - a * 6, 3, 3, '#e8e0d0') } cx.globalAlpha = 1 }
      }
      // clouds (some in front of Inky, some behind)
      for (const c of CLOUDS) { const y = up(c.d); if (y < -12 || y > H + 12) continue; cloud(mod(c.x * (W + 120) + c.v * t / 1000, W + 120) - 80, y, c.w, .85) }
      // things in the sky, lowest first
      for (let i = 0; i < 5; i++) { const y = up(.015 + i * .008); if (y > -5 && y < H + 5) stamp(bird[(t / 180 + i | 0) % 2], mod(i * 37 + t / 60, W + 20) - 10, y + Math.sin(t / 400 + i) * 2) }
      let y = up(.07); if (y > -10 && y < H + 10) stamp(balloon, W * .2 + Math.sin(t / 3000) * 6, y + Math.sin(t / 900) * 2);
      y = up(.13); if (y > -10 && y < H + 10) stamp(plane, mod(t / 40, W + 40) - 20, y);
      y = up(.21); if (y > -10 && y < H + 10) stamp(plane, W - mod(t / 30, W + 40), y, true);
      y = up(.31); if (y > -10 && y < H + 10) { const x = mod(t / 14, W + 80) - 40; stamp(jet, x, y); for (let i = 1; i < 30; i++) R(x - i * 2, y + 2, 2, 1, `rgba(255,255,255,${.6 - i * .02})`) }
      // the aurora at the edge of space
      y = up(.47); if (y > -40 && y < H + 40) for (let x = 0; x < W; x += 2) { const h = 14 + Math.sin(x / 13 + t / 900) * 6; cx.globalAlpha = .25 + .15 * Math.sin(x / 7 + t / 600); R(x, y - h + Math.sin(x / 21 + t / 1500) * 6, 2, h, x % 6 ? '#5af0a0' : '#a070ff') }
      cx.globalAlpha = 1;
      // satellites, the space station, an astronaut
      for (let i = 0; i < 4; i++) { y = up(.56 + i * .05); if (y > -10 && y < H + 10) { const x = mod(i * 71 + t / (50 + i * 15), W + 30) - 15; stamp(sat, x, y); if ((t / 400 | 0) % 2) { R(x + 5, y + 4, 1, 1, '#ff4040'); glow(x + 5, y + 4, 4, '255,60,60', .8) } } }
      y = up(.68); if (y > -20 && y < H + 20) { const x = W * .66; R(x - 22, y, 44, 2, '#c8c8d0'); for (const s of [-22, -12, 8, 18]) R(x + s, y - 8, 6, 18, '#3a5ab8'); R(x - 4, y - 3, 8, 8, '#e0e0e8'); glow(x, y, 10, '255,255,255', .3) }
      y = up(.76); if (y > -10 && y < H + 10) { const x = W * .25 + Math.sin(t / 2000) * 10; stamp(astro, x, y + Math.sin(t / 1100) * 3); R(x + 5, y + 2, 14, 1, '#888') }
      // the Moon, then a ringed planet, then a galaxy
      y = up(.88); if (y > -40 && y < H + 40) { const x = W * .3, r = Math.min(26, W * .12); for (let j = -r; j < r; j++) { const h = Math.sqrt(r * r - j * j); R(x - h, y + j, h * 2, 1, '#d8d8d0') }
        [[-8, -6, 4], [6, 4, 6], [-3, 10, 3], [10, -9, 3]].forEach(([a, b, c]) => R(x + a - c / 2, y + b - c / 2, c, c, '#b0b0a8')); glow(x, y, r * 2, '230,230,210', .25) }
      y = up(.98); if (y > -30 && y < H + 30) { const x = W * .72, r = 12; for (let j = -r; j < r; j++) { const h = Math.sqrt(r * r - j * j); R(x - h, y + j, h * 2, 1, j % 5 ? '#e8c87a' : '#d0a860') } R(x - 26, y - 1, 52, 2, '#f0e0b0'); R(x - 20, y + 1, 40, 1, '#c8b080') }
      y = up(1.08); if (y > -40 && y < H + 40) { for (let i = 0; i < 260; i++) { const a = i / 18 + t / 6000, rr = i * .14; R(W / 2 + Math.cos(a) * rr * 1.6, y + Math.sin(a) * rr * .6, 1, 1, i % 3 ? '#c8b0ff' : '#ffffff') } glow(W / 2, y, 30, '200,170,255', .8) }
      // speed lines while climbing
      motes(t, speed, st > .3 ? '#ffffff' : '#e8f4ff', 0, -1);
      lights();
    }
    // Inky rides a little rocket flame on the way up
    function after(t, ox, oy, speed) {
      if (speed <= .0004) return;
      for (let i = 0; i < 6; i++) { const h = 6 + Math.random() * 8; R(ox + 4 + i, oy + 14, 1, h * (1 - Math.abs(i - 2.5) / 3.5), i % 2 ? '#ffd84a' : '#ff7a2a') }
      glow(ox + 7, oy + 18, 14, '255,160,60', 1); lights();
    }
    return { draw, after, up: true };
  })();

  // ======================= ENGLISH =======================
  const ENG = (() => {
    const AIR = [[0, [241, 226, 184]], [.25, [216, 184, 120]], [.5, [122, 90, 58]], [.75, [44, 34, 56]], [1, [18, 12, 32]], [1.2, [10, 10, 40]]];
    const SPINES = ['#b03a3a', '#3a6ab0', '#3a8a5a', '#c08a2a', '#6a3a8a', '#2a2a4a', '#8a5a3a', '#c85a7a', '#4a8a9a', '#e0c070'];
    const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ&?!';
    const words = [...Array(30)].map((_, i) => ({ d: .03 + i * .034, x: hash(i, 11), c: LETTERS[hash(i, 12) * LETTERS.length | 0], v: (hash(i, 13) - .5) * 10, p: hash(i, 14) * 7 }));
    const planeArt = art(['ww.......', '.wwww....', '..wwwwwww', '.wwgg....', 'wg.......'], { w: '#ffffff', g: '#c8c8d0' });
    function draw(t, speed) {
      const surf = down(-.028), top = cam * SCALE() - H * .5;
      for (let y = 0; y < H; y += 3) R(0, y, W, 3, rgb(blend(AIR, cam + (y / H - .5) / 5)));
      // the open book you fall into
      if (surf > 0) {
        for (let y = 0; y < surf - 6; y += 3) R(0, y, W, 3, rgb(blend([[0, [120, 80, 50]], [1, [160, 110, 70]]], y / Math.max(1, surf))));
        R(W * .1, surf - H * .32, 18, 24, '#ffe8a0'); R(W * .1 + 8, surf - H * .32, 2, 24, '#8a5a3a'); R(W * .1, surf - H * .32 + 11, 18, 2, '#8a5a3a');
        R(0, surf - 6, W, 6, '#5a3a22');
        R(W * .08, surf - 10, W * .84, 8, '#fbf6e8'); R(W / 2 - 1, surf - 11, 2, 9, '#c8b890');
        for (let i = 0; i < 4; i++) { R(W * .12, surf - 9 + i * 2, W * .3, 1, '#a09078'); R(W * .58, surf - 9 + i * 2, W * .3, 1, '#a09078') }
        R(W * .78, surf - 22, 2, 14, '#3a2a2a'); R(W * .78 - 3, surf - 24, 6, 3, '#e8e0c0');
      }
      // bookshelves down both walls
      const wall = W * (W < 160 ? .2 : .24) * (.8 + .4 * ramp(cam, 0, 1));
      const row = 20, r0 = Math.floor(top / row);
      for (let k = r0; k * row < top + H + row; k++) { const y = k * row - top, d = (k * row + H * .5) / SCALE() - .5 + cam - cam; if (y + row < surf) continue;
        for (const s of [0, 1]) { const base = s ? W - wall : 0; R(base, y, wall, row, '#4a2e1a');
          let x = 2; for (let i = 0; x < wall - 3; i++) { const w = 3 + (hash(k * 13 + i, s) * 4 | 0), h = row - 5 - (hash(k + i * 7, s + 3) * 6 | 0), c = SPINES[hash(k * 5 + i, s + 9) * SPINES.length | 0];
            R(base + x, y + row - 3 - h, w, h, c); R(base + x, y + row - 3 - h + 3, w, 1, '#f0d890'); R(base + x, y + row - 3 - h, 1, h, shade(c, 1.25)); x += w + (hash(i, k) < .1 ? 3 : 0) }
          R(base, y + row - 3, wall, 3, '#7a5030'); R(s ? base : base + wall - 2, y, 2, row, '#2e1c10') }
        if (k % 4 === 0) { const s = k % 8 === 0, x = s ? W - wall - 4 : wall + 1, cy = y + row - 9; R(x, cy, 3, 6, '#f0e8d0'); R(x + 1, cy - 2, 1, 2, (t / 160 | 0) % 2 ? '#ffd040' : '#ffa020'); glow(x + 1, cy - 2, 14 + Math.sin(t / 220 + k) * 1.5, '255,190,100', .6 + ramp(cam, .3, .8) * .4) } }
      // floating letters, drifting paper planes
      cx.font = 'bold 9px monospace'; cx.textBaseline = 'middle';
      for (const o of words) { const y = down(o.d) + Math.sin(t / 1200 + o.p) * 4; if (y < Math.max(-10, surf + 4) || y > H + 10) continue;
        const x = wall + 6 + mod(o.x * (W - wall * 2 - 12) + o.v * t / 1000, W - wall * 2 - 12), deep = o.d > .55;
        cx.fillStyle = deep ? '#9ff0ff' : '#3a2a20'; cx.fillText(o.c, x, y); if (deep) glow(x + 3, y, 8, '120,230,255', .6) }
      for (let i = 0; i < 4; i++) { const y = down(.08 + i * .09) + Math.sin(t / 700 + i) * 6; if (y < surf || y > H + 10) continue; stamp(planeArt, mod(i * 61 + t / (35 + i * 6), W + 20) - 10, y) }
      // ink at the bottom, with glowing words in it
      const ink = down(1.07);
      if (ink < H) { for (let x = 0; x < W; x += 2) R(x, ink + Math.sin(x / 9 + t / 600) * 1.5, 2, H, '#0a0a26'); for (let i = 0; i < 6; i++) glow(W * (.2 + i * .12), ink + 8, 10, '120,160,255', .5 + .3 * Math.sin(t / 500 + i)) }
      motes(t, speed, '#fff4d0', Math.max(0, surf));
      dark(ramp(cam, .45, .95) * .55, '8,6,20');
      lights();
    }
    return { draw };
  })();

  window.ThemeWorld = { minecraft: MC, chemistry: CHEM, aerospace: AERO, english: ENG }[ID] || null;
})();
