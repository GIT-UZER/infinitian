// The picture of a mountain on Snowdown's menu: the run from top to bottom, like the painted map at a ski resort.
import * as C from './snowdown-core.js?v=4';
export function trailMap(canvas, M, L, level) {
  const k = Math.min(2, devicePixelRatio || 1) , W = canvas.clientWidth, H = canvas.clientHeight; canvas.width = W * k; canvas.height = H * k; const g = canvas.getContext('2d'), r = C.rng(M.seed + '|map'); g.scale(k, k);
  const shape = (l, c) => { g.beginPath(); l.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.closePath(); g.fillStyle = c; g.fill() };
  const sky = g.createLinearGradient(0, 0, 0, H * .5); sky.addColorStop(0, L.top); sky.addColorStop(1, L.low); g.fillStyle = sky; g.fillRect(0, 0, W, H);
  // ridges far away, then the mountain itself
  const ridge = (y, h, n, c) => { const l = [[0, H]]; for (let i = 0; i <= n; i++) l.push([W * i / n, y - (i % 2 ? h : h * .2) * (.6 + r() * .6)]); l.push([W, H]); shape(l, c) };
  ridge(H * .4, H * .24, 7, L.peak); const top = [W * .5, H * .1]; shape([top, [W * .6, H * .17], [W * .7, H * .2], [W * .86, H * .34], [W, H * .4], [W, H], [0, H], [0, H * .43], [W * .16, H * .33], [W * .28, H * .21], [W * .41, H * .16]], L.pow);
  shape([top, [W * .6, H * .17], [W * .7, H * .2], [W * .86, H * .34], [W, H * .4], [W, H * .62], [W * .72, H * .4], [W * .58, H * .24]], L.sh + '66');
  // where a spot on the run is in the picture: the near end is wider
  let big = 1; for (let d = 0; d <= M.len; d += 10) big = Math.max(big, Math.abs(C.centre(M, d))); const y0 = H * .19, y1 = H - 44, near = t => .4 + .6 * t;
  const at = (d, side = 0) => { const t = d / M.len, s = near(t); return [W / 2 + C.centre(M, d) / big * W * .3 * s + side * C.half(M, d) / 12 * 9 * s, y0 + (y1 - y0) * Math.pow(t, 1.12)] };
  const band = (a, b, c, w = 1) => { g.strokeStyle = c; g.lineCap = 'round'; for (let d = a; d < b; d += 5) { const e = Math.min(b, d + 5); g.lineWidth = C.half(M, d) * .95 * near(d / M.len) * w; g.beginPath(); g.moveTo(...at(d)); g.lineTo(...at(e)); g.stroke() } };
  // the forest, back to front, off the run
  const run = []; for (let d = 0; d <= M.len; d += 6) run.push(at(d)); const trees = [];
  for (let i = 0; i < 420; i++) { const t = r(), y = H * .24 + H * .78 * t, x = r() * W, s = (4.5 + 8 * t) * (.8 + r() * .5); if (Math.abs(x - W / 2) > W * (.12 + (y / H - .2) * .95) || run.some(([a, b]) => Math.abs(a - x) < 13 * near(t) + s * .6 && b > y - s * 2.2 && b < y + 5)) continue; trees.push([x, y, s]) }
  band(0, M.len, level, 1.45); band(0, M.len, L.snow); for (const z of M.zones) if (z.k === 'ice') band(z.a, z.b, '#a5dcff');
  for (const [x, y, s] of trees.sort((a, b) => a[1] - b[1])) { const c = L.tree[r() < .5 ? 0 : 1]; for (let j = 0; j < 2; j++) shape([[x, y - s * (2.2 - j * .7)], [x + s * (.5 + j * .18), y - s * (1 - j)], [x - s * (.5 + j * .18), y - s * (1 - j)]], c); shape([[x, y - s * 2.2], [x + s * .2, y - s * 1.7], [x - s * .2, y - s * 1.7]], L.snow) }
  // jumps, gates, and the two ends
  for (const q of M.ramps) { const [x, y] = at(q.a), s = near(q.a / M.len) * (q.big ? 7 : 4.5); shape([[x - s, y + s * .7], [x, y - s * .7], [x + s, y + s * .7]], q.big ? '#ff9d2e' : '#ffc93c') }
  for (const q of M.gates) { const [x, y] = at(q.d, q.o / 8); g.fillStyle = q.c ? '#2f7bff' : '#e5383b'; g.fillRect(x - 1.5, y - 4, 3, 5) }
  const [sx, sy] = at(0), [fx, fy] = at(M.len); g.beginPath(); g.arc(sx, sy, 7, 0, 7); g.fillStyle = '#e5383b'; g.fill(); g.lineWidth = 2.5; g.strokeStyle = '#fff'; g.stroke();
  g.fillStyle = '#17122b'; g.fillRect(fx - 14, fy - 7, 28, 14); g.fillStyle = '#fff'; for (let i = 0; i < 6; i++) for (let j = 0; j < 3; j++) if ((i + j) % 2) g.fillRect(fx - 12 + i * 4, fy - 6 + j * 4, 4, 4);
}
