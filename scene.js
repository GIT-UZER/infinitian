// The sunset-and-sea backdrop from Infinitian, shared by the other games.
// Load with <script src="scene.js" data-scene="plot|geo|wordle|erk"></script> at the end of <body>.
// Drawn small and scaled up so it stays pixel art; each game gets its own landmark on the horizon.
(() => {
  const kind = document.currentScript?.dataset.scene || 'plain';
  const PX = 4, still = matchMedia('(prefers-reduced-motion:reduce)').matches;
  const cv = document.createElement('canvas');
  cv.setAttribute('aria-hidden', 'true');
  cv.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;image-rendering:pixelated;z-index:-1;pointer-events:none';
  document.body.prepend(cv);
  document.documentElement.style.background = '#06171c'; document.body.style.background = 'transparent';
  const g = cv.getContext('2d');
  let W, H, hz, back;

  const hash = (a, b = 0) => { let h = Math.imul(a ^ 0x9e3779b9, 374761393) ^ Math.imul(b + 7, 668265263); h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296 };
  const blend = (list, v) => { let i = 0; while (i < list.length - 2 && v > list[i + 1][0]) i++; const [a, p] = list[i], [b, q] = list[i + 1], k = Math.max(0, Math.min(1, (v - a) / (b - a))); return `rgb(${p.map((c, j) => c + (q[j] - c) * k | 0)})` };
  const SKY = [[0, [44, 34, 96]], [.4, [120, 64, 132]], [.7, [214, 100, 116]], [.88, [246, 140, 104]], [1, [255, 196, 124]]];
  const SEA = [[0, [64, 184, 190]], [.12, [34, 140, 166]], [.4, [20, 88, 134]], [.7, [14, 52, 100]], [1, [8, 22, 52]]];

  const kit = c => {
    const R = (x, y, w, h, col) => { c.fillStyle = col; c.fillRect(Math.round(x), Math.round(y), w, h) };
    const P = (x, y, col) => R(x, y, 1, 1, col);
    const E = (cx, cy, rx, ry, col) => { for (let y = -ry; y <= ry; y++) { const h = Math.round(rx * Math.sqrt(Math.max(0, 1 - (y / ry) ** 2))); R(cx - h, cy + y, 2 * h + 1, 1, col) } };
    const S = (rows, pal, x, y, flip) => rows.forEach((r, j) => [...r].forEach((ch, i) => { if (pal[ch]) P(x + (flip ? r.length - 1 - i : i), y + j, pal[ch]) }));
    return { R, P, E, S };
  };
  const GLYPH = { I: ['111', '010', '010', '010', '111'], N: ['101', '111', '111', '111', '101'], K: ['101', '110', '100', '110', '101'] };
  const FISH = ['t...bbbb..', 'tt.bbbbbk.', 'ttbbbbbbbb', 'tt.bbbbbb.', 't...bbbb..'];
  const FISHC = [['#ffc857', '#e0a030'], ['#ff9ec4', '#d96a9a'], ['#9ff2ff', '#5fc8e0'], ['#ffb37a', '#e07a3a']];

  function size() {
    W = Math.ceil(innerWidth / PX); H = Math.ceil(innerHeight / PX); cv.width = W; cv.height = H;
    hz = Math.max(28, Math.round(H * .3));
    back = document.createElement('canvas'); back.width = W; back.height = H;
    const c = back.getContext('2d'), { R, P, E } = kit(c);
    for (let y = 0; y < hz; y++) R(0, y, W, 1, blend(SKY, y / hz));
    for (let i = 0; i < W * hz / 220; i++) { const x = hash(i, 1) * W | 0, y = hash(i, 2) * hz * .45 | 0; P(x, y, `rgba(255,240,220,${.25 + hash(i, 3) * .5})`) }
    const sx = Math.round(W * .74), sr = Math.max(9, Math.round(H * .07));
    E(sx, hz, sr + 2, sr + 2, '#ffd89a55'); E(sx, hz, sr, sr, '#ffe2a0'); E(sx, hz, sr - 3, sr - 3, '#fff4cf');
    // far islands
    E(Math.round(W * .45), hz, 18, 3, '#6a4a86'); E(Math.round(W * .52), hz, 10, 2, '#7a5390'); E(Math.round(W * .95), hz, 14, 3, '#6a4a86');
    for (let y = hz; y < H; y++) R(0, y, W, 1, blend(SEA, (y - hz) / (H - hz)));
    R(0, hz, W, 1, '#aef0f6');
    for (let k = 1; k < 10; k++) { const w = Math.round(sr * 1.6 * (1 - k / 11)); R(sx - w / 2, hz + k * 2, w, 1, `rgba(255,233,168,${.5 - k * .045})`) }
    // the sea floor
    for (let x = 0; x < W; x++) { const h = 3 + Math.round((Math.sin(x * .07) + 1) * 2 + hash(x, 9) * 1.5); R(x, H - h, 1, h, x % 7 < 1 ? '#1b3d4a' : '#16323f') }
    for (let i = 0; i < W / 26; i++) { const x = hash(i, 11) * W | 0; E(x, H - 3, 3 + hash(i, 12) * 5 | 0, 2 + hash(i, 13) * 2 | 0, '#22485a') }
    for (let i = 0; i < W / 40; i++) { const x = hash(i, 21) * W | 0, h = 4 + hash(i, 22) * 6 | 0, col = ['#ff7b9c', '#ffb37a', '#c58bff'][i % 3]; R(x, H - 4 - h, 1, h, col); R(x - 2, H - 3 - h * .6, 1, h * .5 | 0, col); R(x + 2, H - 3 - h * .7, 1, h * .6 | 0, col) }
    landmark(c, 0, true);
  }

  // each game's thing on the horizon (stat = the parts that never move)
  function landmark(c, t, stat) {
    const { R, P, E, S } = kit(c), x = Math.round(W * .2), y = hz;
    if (kind === 'geo') {
      if (stat) {
        E(x, y + 1, 20, 3, '#c9a466'); E(x, y, 18, 2, '#f0d49a');
        for (let k = 0; k < 18; k++) P(x - 4 + Math.round(Math.sin(k / 6) * 3), y - 1 - k, k % 3 ? '#8a5a2c' : '#6d4223');
        const tx = x - 4 + Math.round(Math.sin(17 / 6) * 3), ty = y - 19;
        [[-1, 0], [1, 0], [-1, .5], [1, .5], [0, -1]].forEach(([dx, dy]) => { for (let k = 0; k < 8; k++) P(tx + dx * k, ty + Math.round(dy * k + (k * k) / 14), k > 5 ? '#2f9e6a' : '#3fbf7f') });
        E(x + 10, y - 1, 3, 1, '#3fbf7f');
      } else {
        const b = Math.round(Math.abs(Math.sin(t * 2.6)) * 4);
        S(['.rrrr.', 'rrwwrr', 'rrwwrr', '.rrrr.', '..rr..', '..rr..', '...r..'], { r: '#e5383b', w: '#fff' }, x + 7, y - 9 - b);
        R(x + 8, y, 4, 1, '#0005');
      }
    } else if (kind === 'plot') {
      if (stat) {
        E(x, y + 1, 22, 3, '#3a5a3a'); E(x, y, 20, 2, '#4f7a46');
        R(x - 10, y - 8, 1, 8, '#5a3820'); R(x + 10, y - 8, 1, 8, '#5a3820');
        R(x - 14, y - 22, 29, 15, '#3d2412'); R(x - 13, y - 21, 27, 13, '#1b2566');
        for (let gx = x - 9; gx < x + 14; gx += 5) R(gx, y - 21, 1, 13, '#9aa6ff33');
        R(x - 12, y - 9, 25, 1, '#cfd6ff'); R(x - 12, y - 21, 1, 13, '#cfd6ff');
        const pts = [[-11, -11], [-7, -12], [-3, -11], [0, -14], [2, -19], [4, -13], [8, -12], [12, -13]];
        for (let i = 1; i < pts.length; i++) { const [a, b] = pts[i - 1], [cc, d] = pts[i]; for (let k = a; k <= cc; k++) P(x + k, y + Math.round(b + (d - b) * (k - a) / Math.max(1, cc - a)), '#ffc857') }
      } else {
        const tw = Math.floor(t * 3) % 2;
        S(tw ? ['..s..', '.sss.', 'sssss', '.sss.', '..s..'] : ['..s..', '..s..', 'sssss', '..s..', '..s..'], { s: '#fff3c4' }, x, y - 27);
      }
    } else if (kind === 'wordle') {
      if (!stat) ['#58c45a', '#e0b13a', '#58c45a'].forEach((col, i) => {
        const bx = x - 14 + i * 11, by = y - 6 + Math.round(Math.sin(t * 2 + i * 1.3) * 1.5);
        R(bx, by, 9, 9, col); R(bx, by, 9, 1, '#ffffff55'); R(bx, by + 8, 9, 1, '#0004');
        S(GLYPH['INK'[i]].map(s => s.replace(/1/g, 'k')), { k: '#fff' }, bx + 3, by + 2);
        R(bx - 1, y + 2, 11, 1, '#aef0f699');
      });
    } else if (kind === 'erk') {
      if (stat) {
        for (let k = 0; k < 4; k++) R(x - 16 + k * 10, y - 4, 2, 10, '#4e2f18');
        R(x - 20, y - 6, 44, 3, '#8a5528'); R(x - 20, y - 6, 44, 1, '#b8773a');
        R(x - 20, y - 18, 1, 12, '#6d4223'); R(x + 23, y - 18, 1, 12, '#6d4223'); R(x - 22, y - 20, 48, 3, '#c42b30'); R(x - 22, y - 18, 48, 1, '#9c1d22');
        S(['...k...', '...k...', '..bkb..', '.bbkbb.', '..bkb..', '.bfkfb.', 'bbbkbbb', 'bbbkbbb', '.bbbbb.', '..bbb..', '...k...'], { k: '#2a160b', b: '#b0662a', f: '#2a160b' }, x - 1, y - 17);
      } else {
        for (let i = 0; i < 3; i++) {
          const p = (t * .35 + i / 3) % 1; c.globalAlpha = 1 - p;
          S(['..kk.', '..k.k', '..k..', 'kkk..', 'kkk..'], { k: i % 2 ? '#ffc857' : '#fff3c4' }, x + 6 + i * 6 + Math.round(Math.sin(t * 2 + i) * 2), y - 20 - p * 22);
          c.globalAlpha = 1;
        }
      }
    }
  }

  const fish = Array.from({ length: 7 }, (_, i) => ({ y: .2 + hash(i, 31) * .65, v: 3 + hash(i, 32) * 6, o: hash(i, 33) * 1000, d: i % 2 ? 1 : -1, c: FISHC[i % 4] }));
  function draw(t) {
    g.drawImage(back, 0, 0);
    const { R, P, S } = kit(g);
    // clouds drifting
    for (let i = 0; i < 4; i++) {
      const cx = ((hash(i, 41) * W + t * (1 + i * .4)) % (W + 40)) - 20, cy = 4 + hash(i, 42) * hz * .5 | 0, w = 12 + hash(i, 43) * 14 | 0;
      R(cx, cy, w, 2, '#ffd8e888'); R(cx + 3, cy - 1, w - 7, 1, '#ffe6ef88'); R(cx + 2, cy + 2, w - 4, 1, '#d89ab888');
    }
    // the surface sparkles
    for (let i = 0; i < W / 9; i++) { const x = (hash(i, 51) * W + Math.floor(t * 4) * (i % 3 + 1)) % W; R(x, hz + 1 + (i % 3) * 2, 2 + i % 2, 1, '#d8fbff' + (i % 2 ? 'aa' : '66')) }
    // seaweed
    for (let i = 0; i < W / 14; i++) {
      const x = Math.round(hash(i, 61) * W), h = 8 + hash(i, 62) * Math.min(26, (H - hz) * .35) | 0;
      for (let k = 0; k < h; k++) P(x + Math.round(Math.sin(k * .45 + t * 1.6 + i) * (k / h) * 2.2), H - 4 - k, k & 2 ? '#3fbf7f' : '#2f9e6a');
    }
    // fish
    for (const f of fish) {
      const span = W + 30, x = f.d > 0 ? ((t * f.v + f.o) % span) - 15 : W + 15 - ((t * f.v + f.o) % span);
      const y = hz + 8 + f.y * (H - hz - 20) + Math.sin(t * 1.5 + f.o) * 2;
      S(FISH, { t: f.c[1], b: f.c[0], k: '#17122b' }, x, y, f.d > 0);
    }
    // bubbles
    for (let i = 0; i < W / 18; i++) {
      const p = (t * (.05 + hash(i, 71) * .06) + hash(i, 72)) % 1, x = hash(i, 73) * W + Math.sin(t * 2 + i) * 2, y = H - 4 - p * (H - hz - 6);
      P(x, y, '#dffcf6aa'); if (i % 3 === 0) { P(x + 1, y, '#dffcf666'); P(x, y + 1, '#dffcf666') }
    }
    landmark(g, t, false);
  }

  size(); draw(2);
  addEventListener('resize', () => { size(); draw(performance.now() / 1000) });
  if (!still) { let last = 0; const loop = now => { if (!document.hidden && now - last > 80) { last = now; draw(now / 1000) } requestAnimationFrame(loop) }; requestAnimationFrame(loop) }
})();
