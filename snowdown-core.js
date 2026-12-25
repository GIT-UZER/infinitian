// Snowdown: the mountain and the skiing. No drawing in here: the page, the server (worker.js) and tools/snowdown-seeds.mjs all use it.
// A mountain comes from its seed alone. d is metres down the course, x is metres to the right, y is height.
// If a change makes mountains or skiing different, raise BOARD: times belong to one exact mountain. That empties today's leaderboard, so do it at midnight New York time.
export const TPS = 120, GHOST_EVERY = 12, BOARD = 's2';   // TPS is the same as Hopper's: the party room counts race times in these steps
export const G = 20, SLOPE_G = 15, TOP = 46;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), lerp = (a, b, k) => a + (b - a) * k, smooth = k => { k = clamp(k, 0, 1); return k * k * (3 - 2 * k) };
export const daySeed = day => 'day ' + day;   // the seed of a day's mountain
export const tidySeed = t => String(t ?? '').normalize('NFC').replace(/[^\p{L}\p{N}\p{P}\p{S} ]/gu, ' ').replace(/ +/g, ' ').trim().slice(0, 40).trim();
export function rng(text) {
  let h = 1779033703 ^ text.length; for (let i = 0; i < text.length; i++) { h = Math.imul(h ^ text.charCodeAt(i), 3432918353); h = h << 13 | h >>> 19 }
  let a = h >>> 0; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296 };
}
export const THEMES = ['day', 'dawn', 'sunset', 'night', 'storm', 'candy'], LEVELS = ['Green', 'Blue', 'Black'];
const NAME1 = ['Grumble', 'Whistle', 'Frostbeard', 'Tumble', 'Biscuit', 'Thunder', 'Marmot', 'Icicle', 'Wobble', 'Moonlit', 'Yodel', 'Pickle', 'Avalon', 'Shiver', 'Hollow', 'Crooked', 'Sugar', 'Howling', 'Lantern', 'Goat', 'Silver', 'Dizzy', 'Rumble', 'Penguin'], NAME2 = ['Peak', 'Ridge', 'Drop', 'Pass', 'Horn', 'Gully', 'Run', 'Face', 'Bowl', 'Couloir', 'Shoulder', 'Chute'];
const PRE = 40, AFTER = 150;
const KINDS = { slalom: 1.5, trees: 1.2, rocks: .9, kicker: 1.1, crevasse: .8, moguls: .8, ice: .9, narrow: .8, fork: 1, logs: .8, pipe: .9, steep: 1, cliff: .9, snowmen: .6 };

export function build(seedText) {
  const seed = String(seedText), r = rng(seed.toLowerCase() + '|snowdown1'), pick = l => l[Math.floor(r() * l.length)], R = (a, b) => a + r() * (b - a);
  const len = 1450 + Math.floor(r() * 9) * 50, level = pick([0, 1, 1, 2]), theme = pick(THEMES), name = pick(NAME1) + ' ' + pick(NAME2), N = len + PRE + AFTER + 1;
  const M = { seed, name, len, level, theme, N, CX: new Float64Array(N), W: new Float64Array(N), H: new Float64Array(N), S: new Float64Array(N), zones: [], ramps: [], gates: [], boosts: [], things: [], slides: [], cuts: [] };
  // each mountain likes some kinds of ground more than others, so two days never feel alike
  const deck = Object.entries(KINDS).map(([k, w]) => [k, w * (r() < .3 ? .15 : r() < .3 ? 2.4 : 1)]), draw = not => { let l = deck.filter(([k]) => !not.includes(k)), s = l.reduce((a, b) => a + b[1], 0) * r(); for (const [k, w] of l) if ((s -= w) <= 0) return k; return l[0][0] };
  const secs = []; let at = 78, last = []; const LEN = { slalom: [150, 215], trees: [90, 140], rocks: [80, 120], kicker: [75, 75], crevasse: [70, 70], moguls: [60, 90], ice: [90, 140], narrow: [90, 130], fork: [100, 130], logs: [90, 120], pipe: [110, 150], steep: [90, 130], cliff: [70, 70], snowmen: [70, 100], mega: [146, 146] };
  while (at < len - 150) { const k = secs.length % 3 === 1 ? 'mega' : draw(last), l = Math.round(R(...LEN[k])); if (at + l > len - 45) break; secs.push({ k, a: at, b: at + l }); last = [k, ...last].slice(0, 2); at += l + 34 }
  // ---- the shape: bends, width and steepness, one number a metre
  const waves = [[R(18, 40), R(115, 185)], [R(6, 13), R(52, 80)], [R(8, 26), R(230, 340)]].map(([a, l]) => ({ a, l, p: r() * 6.283 })), W0 = [13.5, 12, 10.5][level], grade = new Float64Array(N), width = new Float64Array(N), base = R(.27, .33) + level * .025;
  const wob = [r() * 6.283, r() * 6.283]; for (let i = 0; i < N; i++) { const d = i - PRE; grade[i] = base + .05 * Math.sin(d / 87 + wob[0]) + .035 * Math.sin(d / 41 + wob[1]); width[i] = W0 + 1.6 * Math.sin(d / 63 + wob[1]) }
  const each = (a, b, f) => { for (let d = Math.max(-PRE, Math.floor(a)); d <= Math.min(len + AFTER, b); d++) f(d + PRE, d) };
  for (const s of secs) {
    if (s.k === 'steep') each(s.a, s.b, i => { grade[i] = .5 }); if (s.k === 'mega') each(s.a, s.b, (i, d) => { grade[i] = d < s.a + 26 ? .38 : d < s.a + 52 ? .3 : d < s.a + 118 ? .5 : .32; width[i] = 16 });   // a big jump: a fast way in, and a steep landing, which is a soft one if (s.k === 'ice') each(s.a, s.b, i => { grade[i] = .23; width[i] = W0 + 2 }); if (s.k === 'narrow') each(s.a, s.b, i => { width[i] = 6.2 });
    if (s.k === 'fork') each(s.a, s.b, i => { width[i] = 21 }); if (s.k === 'pipe') each(s.a, s.b, i => { width[i] = 11; grade[i] = .32 }); if (s.k === 'moguls') each(s.a, s.b, i => { grade[i] = .27 }); if (s.k === 'crevasse' || s.k === 'cliff') each(s.a, s.b, i => { grade[i] = .3; width[i] = 14 });
  }
  each(-PRE, 8, i => { grade[i] = 0; width[i] = 12 }); each(8, 60, i => { grade[i] = .33 }); each(len - 25, len, i => { width[i] = 14 }); each(len + 18, len + AFTER, (i, d) => { grade[i] = d < len + 60 ? -.02 : -.16; width[i] = 20 });
  const blur = (a, k) => { const o = new Float64Array(N); let s = 0; const g = i => a[clamp(i, 0, N - 1)]; for (let i = -k; i <= k; i++) s += g(i); for (let i = 0; i < N; i++) { o[i] = s / (2 * k + 1); s += g(i + k + 1) - g(i - k) } return o };
  const gr = blur(blur(grade, 9), 6); M.W = blur(width, 9);
  for (const s of secs) if (s.k === 'cliff') { const c = s.at = Math.round(s.a + 24), h = [2.6, 3.4, 4.4][level] / 3; for (let i = c + PRE; i < c + PRE + 3; i++) gr[i] += h; M.cuts.push(c, c + 3) }
  let y = 0; for (let i = 0; i < N; i++) { M.H[i] = y; y -= gr[i] } const top = M.H[PRE]; for (let i = 0; i < N; i++) M.H[i] -= top; M.drop = Math.round(-M.H[len + PRE]);
  each(-PRE, len + AFTER, (i, d) => { const e = smooth((d - 5) / 90) * smooth((len + 60 - d) / 90); let x = 0; for (const w of waves) x += w.a * Math.sin(d / w.l * 1 + w.p) - w.a * Math.sin(w.p) * (1 - e); M.CX[i] = x * e });
  // ---- the safe line: a way down that nothing ever blocks. It weaves, so the fastest line isn't always the safe one
  const off = new Float64Array(N); let o = 0, from = -PRE; const W = d => M.W[clamp(Math.round(d) + PRE, 0, N - 1)], cx = d => M.CX[clamp(Math.round(d) + PRE, 0, N - 1)];
  for (const s of secs) { let t = R(-.5, .5) * W((s.a + s.b) / 2); if (s.k === 'narrow' || s.k === 'pipe') t *= .3; if (s.k === 'fork') { s.side = r() < .5 ? -1 : 1; t = s.side * 13 } if (s.k === 'kicker' || s.k === 'crevasse' || s.k === 'cliff' || s.k === 'mega') t *= .5; each(from, s.a - 34, i => { off[i] = o }); each(s.a - 34, s.a, (i, d) => { off[i] = lerp(o, t, smooth((d - s.a + 34) / 34)) }); each(s.a, s.b, i => { off[i] = t }); s.off = o = t; from = s.b }
  each(from, len + AFTER, (i, d) => { off[i] = o * (1 - smooth((d - from) / 40)) });
  for (const s of secs) if (s.k === 'slalom') { const gap = [38, 34, 31][level], amp = [3.4, 4.2, 4.8][level], n = Math.floor((s.b - s.a) / gap); s.n = n; for (let j = 0; j < n; j++) { const d = Math.round(s.a + 10 + j * gap), side = j % 2 ? 1 : -1; M.gates.push({ d, x: 0, o: side * amp, w: [3.4, 3, 2.7][level], c: j % 2, s: secs.indexOf(s) }) } each(s.a - 10, s.b + 14, (i, d) => { const k = (d - s.a - 10) / gap; off[i] = s.off * 0 - Math.cos(k * Math.PI) * amp * smooth((d - s.a + 10) / 18) * smooth((s.b + 14 - d) / 24) }) }
  const so = blur(off, 5); for (let i = 0; i < N; i++) M.S[i] = M.CX[i] + so[i]; for (const g of M.gates) g.x = cx(g.d) + g.o;
  const line = d => M.S[clamp(Math.round(d) + PRE, 0, N - 1)], clear = (x, d, room) => { for (let k = -5; k <= 5; k += 2.5) if (Math.abs(x - line(d + k)) < room) return false; return true };
  const bad = d => M.zones.some(z => (z.k === 'gap') && d > z.a - 46 && d < z.b + 22), put = (k, x, d, q = {}) => { const T = THING[k]; if (!q.force && (!clear(x, d, T.r + 3) || bad(d))) return false; for (const o of M.things) if (Math.abs(o.d - d) < 9 && Math.hypot(o.x - x, o.d - d) < o.r + T.r + (q.gap ?? .8)) return false; M.things.push({ k, x, d, r: T.r, h: T.h, s: q.s || 1, a: q.a ?? r() * 6.283 }); return true };
  // ---- what is on each stretch
  const thick = [.75, 1, 1.3][level];
  for (const s of secs) {
    const mid = (s.a + s.b) / 2, L = s.b - s.a, scatter = (k, n, q) => { for (let i = 0; i < n * thick; i++) { const d = R(s.a, s.b); put(k, cx(d) + R(-.95, .95) * W(d), d, { s: R(.8, 1.2), ...q }) } };
    if (s.k === 'trees') scatter('tree', L * .32, { gap: 2.4 });
    if (s.k === 'rocks') scatter('rock', L * .26, { gap: 2 });
    if (s.k === 'snowmen') scatter('man', L * .2, { gap: 1.6 });
    if (s.k === 'logs') for (let d = s.a + 12; d < s.b - 8; d += 24) { const x = line(d), c = cx(d), w = W(d), l = x > c; put('log', l ? c - w * .45 : c + w * .45, d, { a: R(-.14, .14) }); put('log', l ? c - w * .45 - 7.5 : c + w * .45 + 7.5, d + R(-1, 1), { a: R(-.14, .14), gap: -8 }) }
    if (s.k === 'kicker') { const d = s.a + 22, x = line(d); M.ramps.push({ x, a: d, b: d + 11, w: 4.2, h: [2.2, 2.6, 3][level] }); if (r() < .6) M.boosts.push({ x, d: d - 9 }); for (const q of [-1, 1]) put('rock', x + q * 8.5, d + 6, { force: true }); scatter('tree', L * .08, { gap: 2.5 }) }
    if (s.k === 'mega') { const a = s.a + 26, x = line(a + 8); M.ramps.push({ x, a, b: a + 16, w: 5.6, h: [2.6, 2.9, 3.2][level], big: true }); M.boosts.push({ x, d: a - 12 }) }
    if (s.k === 'crevasse') { const a = s.a + 34, b = a + [7, 8.5, 10][level]; M.zones.push({ k: 'gap', a, b }); M.cuts.push(a, b); M.ramps.push({ x: cx(a - 6), a: a - 12, b: a - .4, w: 16, h: 1.9, all: true }) }
    if (s.k === 'cliff') scatter('tree', 5, { gap: 3 });
    if (s.k === 'moguls') M.zones.push({ k: 'moguls', a: s.a, b: s.b });
    if (s.k === 'pipe') { M.zones.push({ k: 'pipe', a: s.a, b: s.b }); for (let d = s.a + 26; d < s.b - 20; d += 38) M.boosts.push({ x: cx(d) + pick([-1, 1]) * R(4.5, 6.5), d }) }
    if (s.k === 'ice') { M.zones.push({ k: 'ice', a: s.a + 4, b: s.b - 4 }); scatter('rock', L * .05, { gap: 5 }) }
    if (s.k === 'narrow') { for (let d = s.a + 14; d < s.b - 8; d += R(16, 26)) put('rock', cx(d) + pick([-1, 1]) * R(4.4, 6.4), d) }
    if (s.k === 'steep') { scatter('rock', L * .08, { gap: 4 }); M.boosts.push({ x: line(s.a + 14), d: s.a + 14 }) }
    if (s.k === 'fork') { for (let i = 0; i < L * .8; i++) { const d = R(s.a + 6, s.b - 6), t = smooth(Math.min(d - s.a, s.b - d) / 24); put(r() < .75 ? 'tree' : 'rock', cx(d) + R(-1, 1) * 6 * t, d, { s: R(.9, 1.4), gap: .6 }) } const q = -s.side; for (let d = s.a + 26; d < s.b - 16; d += 34) M.boosts.push({ x: cx(d) + q * R(11, 14), d }); for (let i = 0; i < 9 * thick; i++) { const d = R(s.a + 12, s.b - 6); const x = cx(d) + q * R(7.5, 19); if (!M.boosts.some(b => Math.hypot(b.x - x, (b.d - d) * .35) < 3.4)) put('tree', x, d, { gap: 3.4 }) } }
  }
  // ---- the forest along both sides, thicker away from the piste, and a cabin here and there
  const forest = R(.5, 1); for (let d = -30; d < len + 90; d += 2.1 / forest) for (const q of [-1, 1]) { if (r() < .28) continue; const e = 2.6 + Math.pow(r(), .8) * 21; put('tree', cx(d) + q * (W(d) + e), d, { s: R(.8, 1.7), gap: 1.2 }) }
  for (let i = 0; i < 7; i++) { const d = R(120, len), q = pick([-1, 1]); put('cabin', cx(d) + q * (W(d) + R(9, 13)), d, { a: q * .5 + R(-.2, .2), gap: 2.5 }) }
  // ---- slides of snow that come down from one side when somebody skis past the sign
  const ns = r() < .35 ? 0 : r() < .7 ? 1 : 2; for (let i = 0, d = R(320, 600); i < ns && d < len - 330; i++, d += R(420, 700)) M.slides.push({ i, d: Math.round(d), side: r() < .5 ? -1 : 1 });
  // boxes of things to bump into, ten metres each, so a step only looks at what is near
  M.near = new Map(); for (const o of M.things) { const k = Math.floor(o.d / 10); if (!M.near.has(k)) M.near.set(k, []); M.near.get(k).push(o) }
  M.gates.sort((a, b) => a.d - b.d); M.boosts.sort((a, b) => a.d - b.d); M.secs = secs; return M;
}
// r: how wide it is to hit, h: how high you must jump
export const THING = { tree: { r: .6, h: 9 }, rock: { r: 1.15, h: 1.05 }, log: { r: 3.2, h: .75 }, man: { r: .8, h: 1.9 }, cabin: { r: 3.6, h: 6 }, ice: { r: 2.4, h: .4 } };

const at1 = (M, a, d) => { const f = clamp(d + PRE, 0, M.N - 1.001), i = Math.floor(f); return a[i] + (a[i + 1] - a[i]) * (f - i) };
export const centre = (M, d) => at1(M, M.CX, d), half = (M, d) => at1(M, M.W, d), safe = (M, d) => at1(M, M.S, d), fall = (M, d) => at1(M, M.H, d);
export const zoneAt = (M, d) => { for (const z of M.zones) if (d >= z.a && d <= z.b) return z; return null };
// the height of the snow. bare: without the ramps, which are drawn by themselves
export function height(M, x, d, bare) {
  const u = x - centre(M, d), w = half(M, d), e = Math.abs(u) - w; let y = fall(M, d);
  if (e > 0) y += Math.min(e, 6) * .16 + (e > 6 ? (e - 6) * .1 : 0) + (e > 12 ? (Math.min(e, 26) - 12) ** 2 * .045 + Math.max(0, e - 26) * .55 : 0) + Math.sin(x * .55 + d * .21) * Math.sin(d * .37) * .16 * Math.min(1, e / 4);
  for (const z of M.zones) if (d > z.a - .001 && d < z.b + .001) {
    const env = Math.min(1, (d - z.a) / 12, (z.b - d) / 12);
    if (z.k === 'moguls') y += .38 * env * (1 + Math.sin(u * .8) * Math.sin(d * .62)); else if (z.k === 'pipe') { const k = Math.min(1, Math.abs(u) / w); y += 3.6 * k * k * k * env }
    else if (z.k === 'gap' && d > z.a + .02 && d < z.b - .02) return y - 26;
  }
  if (!bare) for (const q of M.ramps) if (d >= q.a && d <= q.b && Math.abs(x - q.x) <= (q.all ? 60 : q.w)) y += q.h * Math.pow((d - q.a) / (q.b - q.a), 1.5);
  return y;
}
export const surface = (M, x, d) => { const z = zoneAt(M, d); if (Math.abs(x - centre(M, d)) > half(M, d) + .6) return 'powder'; return z?.k === 'ice' ? 'ice' : 'snow' };

// ---------- the skier ----------
const POP = 7.4, TURN = Math.PI * 2, TIMES = ['', '', 'Double ', 'Triple ', 'Quad '];
// what the turns so far would be called
export function trickName(spin, flip, reach = 0) { const s = Math.round(Math.abs(spin) / TURN), f = Math.round(Math.abs(flip) / TURN), l = []; if (f) l.push((TIMES[f] ?? f + '× ') + (flip > 0 ? 'backflip' : 'front flip')); if (s) l.push(s * 360 + (f ? '' : ' spin')); if (reach > 16) l.push((f ? flip > 0 ? 'tail' : 'nose' : s ? 'mute' : 'safety') + ' grab'); const t = l.join(' + '); return t.charAt(0).toUpperCase() + t.slice(1) }
function land(c, thud, long) {
  const off = v => Math.abs(v - Math.round(v / TURN) * TURN), f = off(c.flip), s = off(c.spin); if (f > 1.25) return crash(c, 'flip'); if (s > 1.3) { c.vx *= .65; c.vd *= .65; c.flow = 0; c.combo = 0; c.ev.push(['botch']); return }
  const flips = Math.round(Math.abs(c.flip) / TURN), turns = Math.round(Math.abs(c.spin) / TURN), rough = Math.max(f, s) > .65, big = long > 165; let name = trickName(c.spin, c.flip, c.reach); if (!name && big) name = 'Big air';
  if (name) {
    c.combo = c.comboT > 0 ? Math.min(5, c.combo + 1) : 1; c.comboT = 7 * TPS; const plain = flips * flips * 60 + flips * (c.flip > 0 ? 60 : 80) + turns * turns * 25 + turns * 45 + (flips && turns ? 80 : 0) + (c.reach > 16 ? Math.min(100, 30 + Math.round(c.reach / 12) * 10) : 0) + (big ? 50 : 0), p = Math.round(plain * (rough ? .5 : 1) * c.combo / 5) * 5;
    c.score += p; c.tricks++; if (p > c.bestP) { c.bestP = p; c.best = name } c.flow = Math.min(1, c.flow + Math.min(.6, p / 500)); const v = Math.hypot(c.vx, c.vd), k = v < 34 && !rough ? 1 + Math.min(3, p / 90) / Math.max(8, v) : 1; c.vx *= k; c.vd *= k; c.ev.push(['trick', { name, p, combo: c.combo, rough }]);
  }
  if (thud > 21) { c.flow *= .6; const k = 1 - Math.min(.25, (thud - 21) * .03); c.vx *= k; c.vd *= k } c.ev.push(['land', thud]);
}
export function newSkier(M, lane = 0) { const x = centre(M, 0) + lane; return { x, d: 0, y: height(M, x, 0), vx: 0, vd: 0, vy: 0, a: 0, st: 0, air: 0, spin: 0, flip: 0, reach: 0, grabbing: false, grip: 0, hop: 0, buf: 0, score: 0, tricks: 0, combo: 0, comboT: 0, best: '', bestP: 0, t: 0, down: 0, safe: 0, flow: 0, skid: 0, done: false, tuck: 0, gate: 0, row: 0, slip: 0, dizzy: 0, blind: 0, shield: 0, buried: 0, held: 0, coins: 0, crashes: 0, slides: [], ev: [] } }
export const speed = c => Math.hypot(c.vx, c.vd);
function crash(c, why) { if (c.down || c.safe) return; c.down = 100; c.crashes++; c.flow = 0; c.row = 0; c.spin = c.flip = c.reach = 0; c.combo = 0; c.hop = 0; c.ev.push(['crash', why]); c.vx *= .3; c.vd *= .3; if (c.air) c.vy = Math.min(c.vy, 2) }
// what other skiers do to you. false: it was blocked, or you were still safe from the last one
export function strike(c, k, dir = 1) {
  if (c.done) return 'safe'; if (c.shield > 0) { c.shield = 0; c.safe = 90; c.ev.push(['block', k]); return 'block' } if (c.safe > 0 || c.down) return 'safe';
  c.flow *= .3; c.row = 0;
  if (k === 'punch') { c.vx += dir * 7.5; c.vd *= .72; c.slip = 80; c.safe = 260 } else if (k === 'throw') { c.held = 0; c.vx = dir * 10; c.vd *= .6; c.vy = 6; c.air = 1; c.y += .1; c.slip = 110; c.safe = 330 }
  else if (k === 'snow') { c.vx *= .55; c.vd *= .55; c.blind = Math.max(c.blind, 130); c.safe = 240 } else if (k === 'dizzy') { c.dizzy = 380; c.safe = 200 } else if (k === 'storm') { c.blind = Math.max(c.blind, 480) } else if (k === 'ice') { c.slip = 170; c.safe = 230 }
  c.ev.push(['struck', k]); return 'hit';
}
export const WARN = 280, SWEEP = 20, HOLD = 260;   // a slide: steps of warning, metres a second across, and how long it lies there
// where the front of a slide is, as metres from the middle of the piste; it stops short of the far edge, which is the safe side
export function slideAt(M, s, t) { const w = half(M, s.d + 95), from = w + 24, to = w * .3; const k = (t - WARN) / TPS * SWEEP; return { on: t > WARN && t < WARN + (from + to) / SWEEP * TPS + HOLD, u: Math.max(-to, from - k), a: s.d + 45, b: s.d + 135, w } }
export function trigger(c, s) { if (!c.slides.some(q => q.i === s.i)) { c.slides.push({ ...s, t: 0 }); c.ev.push(['slide', s]) } }

// one step. i: {l, r, tuck, brake, jump, back, front, grab}, where l and r can be anything from 0 to 1, and the last three are for tricks in the air. drops: ice and snowmen that others left behind
export function step(M, c, i, drops) {
  const dt = 1 / TPS; if (!c.done) c.t++; for (const k of ['safe', 'slip', 'dizzy', 'blind', 'shield', 'held', 'buf', 'comboT', 'grip']) if (c[k] > 0) c[k]--;
  for (const s of M.slides) if (c.d > s.d && c.d < s.d + 12 && !c.done) trigger(c, s); for (const s of c.slides) s.t++;
  if (i.jump && !c.jumped) c.buf = 16;   // pressed a moment before landing: it goes off as you touch down
  let st = (i.r || 0) - (i.l || 0); if (c.dizzy) st = -st; if (c.down || c.done) st = 0; const tuck = !!i.tuck && !c.down && !c.done, brake = !!i.brake || c.done; c.tuck += ((tuck ? 1 : 0) - c.tuck) * .06; c.st += clamp(st - c.st, -dt * 6.5, dt * 6.5);
  const d0 = c.d, x0 = c.x, was = speed(c);
  if (c.down) { c.down--; const k = Math.pow(.12, dt); c.vx *= k; c.vd *= k; if (!c.down) { c.x = safe(M, c.d); const z = M.zones.find(z => z.k === 'gap' && c.d > z.a - 14 && c.d < z.b + 2); if (z) { c.d = z.b + 3; c.x = safe(M, c.d) } c.y = height(M, c.x, c.d); c.air = 0; c.vx = 0; c.vd = 7; c.vy = 0; c.a = 0; c.safe = 200; c.ev.push(['up']); return c } }
  if (!c.air) {
    const y = height(M, c.x, c.d), g = .35, gx = clamp((height(M, c.x + g, c.d) - height(M, c.x - g, c.d)) / (2 * g), -1.3, 1.3), gd = clamp((y - height(M, c.x, c.d - g)) / g, -1.4, 1.2), n = 1 + gx * gx + gd * gd, sf = surface(M, c.x, c.d); c.on = sf; c.gx = gx; c.gd = gd;
    c.vx -= SLOPE_G * gx / n * dt; c.vd -= SLOPE_G * gd / n * dt;
    let v = speed(c); const icy = sf === 'ice' || c.slip > 0, grip = c.slip > 0 ? 2.2 : icy ? 8 : sf === 'powder' ? 12 : 21, hard = brake && st;
    // full steering is just inside what the edges can hold. Braking while turning swings the skis round further, and they skid
    const most = Math.min(2.5, 21 * (hard ? 2.1 : tuck ? .62 : .96) / Math.max(4, v)) * (c.slip > 0 ? .5 : 1); c.a = clamp(c.a + c.st * most * dt, -1.9, 1.9);
    if (!st && v > 3) { const w = Math.atan2(c.vx, c.vd); c.a += clamp(w - c.a, -1, 1) * dt * 3 }   // hands off: the skis settle along the way you are going
    const fx = Math.sin(c.a), fd = Math.cos(c.a), vs = c.vx * fd - c.vd * fx, cut = clamp(vs, -grip * dt, grip * dt), before = speed(c); c.vx -= fd * cut; c.vd += fx * cut; const left = Math.abs(vs) - Math.abs(cut); c.skid = left > .5 ? Math.min(1, left / 5) : 0;
    v = speed(c); if (v > .1) {
      let to = c.skid ? v : Math.min(before, v + .02); const clean = !c.skid && sf !== 'powder' && !c.slip;
      to -= ((.0088 - .0036 * c.tuck) * (1 - .24 * c.flow) * v * v + .25 + c.skid * (icy ? 2.5 : 8) + (brake && !c.slip ? c.done ? 9 : icy ? 3.5 : 9 : 0) + (sf === 'powder' ? .3 * Math.max(0, v - 6) : 0) + (v > TOP ? 12 : 0)) * dt; const k = Math.max(0, to) / v; c.vx *= k; c.vd *= k;
      c.flow = clamp(c.flow + (clean && v > 13 && !brake ? .045 + .05 * Math.abs(c.st) : c.skid ? -.7 * c.skid : sf === 'powder' ? -.5 : -.12) * dt, 0, 1);
    }
    if (v < 7 && !brake && !c.down) { c.vx += fx * 5 * dt; c.vd += fd * 5 * dt }
    c.vy = c.vx * gx + c.vd * gd; if (c.buf && !c.down && !c.done && !c.held) { c.buf = 0; c.hop = 1; c.vy += POP; c.air = 1; c.y += .02; c.ev.push(['jump']) }
  } else {
    c.air++; c.skid = 0; const rise = c.hop && i.jump && c.air < 44; c.vy -= G * (rise ? .5 : 1) * dt;   // hold the button for a higher jump
    if (c.buf && !c.hop && c.air < 14 && !c.down && !c.held) { c.buf = 0; c.hop = 1; c.vy += POP; c.ev.push(['jump']) }   // a moment late off the edge still counts
    const w = Math.atan2(c.vx, c.vd); c.a += clamp(w - c.a, -1, 1) * dt * 2; c.vx += c.st * 2.2 * dt;
    if (!c.down && !c.done) {
      // tricks: hold a side to spin, back or front to flip. Let go and you finish the turn, or come back if it had hardly begun. Just before the snow you are helped straight
      const h = c.y - height(M, c.x, c.d), t = .16, sink = (h - (c.y + c.vy * t - .5 * G * t * t - height(M, c.x + c.vx * t, c.d + c.vd * t))) / t, soon = sink > 0 && h / sink < .17, fl = (i.back ? 1 : 0) - (i.front ? 1 : 0), ahead = (height(M, c.x + c.vx * .3, c.d + c.vd * .3) - height(M, c.x, c.d)) / .3, up = c.vy - ahead, left = (up + Math.sqrt(Math.max(0, up * up + 2 * G * h))) / G;
      const go = (v, k, rate) => { const near = Math.round(v / TURN) * TURN, n = Math.abs(v) / TURN, whole = Math.round(n);
        if (k && whole && k * v > 0 && Math.abs(n - whole) < .03 && left < .56) return near;   // no time for another one: stay the right way up
        if (n > .97) rate *= 1.2; if (soon && Math.abs(v - near) < 1.2) return v + clamp(near - v, -9 * dt, 9 * dt); if (k) return v + k * rate * dt;
        const to = Math.sign(v) * Math.floor(Math.abs(v) / TURN + .72) * TURN; return v + clamp(to - v, -8.4 * dt, 8.4 * dt) };
      c.spin = go(c.spin, c.air > 6 ? st : 0, 8.6); c.flip = go(c.flip, c.air > 5 ? fl : 0, 8.8); if (i.grab && !c.grabbing) c.grip = 44; c.grabbing = !!i.grab || c.grip > 0; if (c.grabbing) c.reach++;   // a quick tap is a short grab
    }
  }
  c.jumped = !!i.jump; c.x += c.vx * dt; c.d += c.vd * dt; if (c.d < -6) { c.d = -6; c.vd = Math.max(0, c.vd) }
  const u = c.x - centre(M, c.d), lim = half(M, c.d) + 23; if (Math.abs(u) > lim) { c.x -= Math.sign(u) * (Math.abs(u) - lim); c.vx -= Math.sign(u) * Math.max(0, Math.sign(u) * c.vx) * 1.2; c.a *= .9 }
  const y = height(M, c.x, c.d);
  if (c.air) { c.y += c.vy * dt; if (c.y <= y && y - c.y < 3.5) {
    const n = .35, gd = clamp((y - height(M, c.x, c.d - n)) / n, -1.4, 1.2), gx = clamp((height(M, c.x + n, c.d) - height(M, c.x - n, c.d)) / (2 * n), -1.3, 1.3), thud = -(c.vy - c.vd * gd - c.vx * gx), long = c.air; c.y = y; c.air = 0; c.hop = 0; c.vy = c.vd * gd + c.vx * gx; if (!c.down) land(c, thud, long); c.spin = c.flip = c.reach = c.grip = 0; c.grabbing = false;
  } }
  else { const by = c.y + c.vy * dt - .5 * G * dt * dt; if (by > y + .035 && c.vd > 5) { c.air = 1; c.hop = 0; c.y = by } else c.y = y }
  // into a crevasse: you are dug out on the far side
  const z = M.zones.find(z => z.k === 'gap' && c.d > z.a && c.d < z.b); if (z && !c.down && c.y < fall(M, z.b) - 2.2) { c.safe = 0; crash(c, 'gap'); c.vx = c.vd = 0 }
  if (!c.down && !c.done) {
    const ky = Math.floor(c.d / 10); for (let k = ky - 1; k <= ky + 1; k++) for (const o of M.near.get(k) || []) if (Math.abs(o.d - c.d) < o.r + 1.2) hit(M, c, o, y); if (drops) for (const o of drops) if (!o.gone && Math.abs(o.d - c.d) < 4 && !(o.mine && c.t - o.t < 180)) hit(M, c, o, y);
    if (c.air < 40) for (const b of M.boosts) if (c.d > b.d - 2.4 && c.d < b.d + 2.4 && Math.abs(c.x - b.x) < 2 && c.lastB !== b.d + b.x) { c.lastB = b.d + b.x; const v = speed(c), to = Math.min(TOP - 4, v + 8.5), f = to / Math.max(1, v); c.vx *= f; c.vd *= f; c.ev.push(['boost']) }
    for (; M.gates[c.gate] && M.gates[c.gate].d <= c.d; c.gate++) { const q = M.gates[c.gate], k = (q.d - d0) / Math.max(1e-6, c.d - d0), x = x0 + (c.x - x0) * clamp(k, 0, 1); if (Math.abs(x - q.x) <= q.w + .3) { c.row++; c.coins++; c.flow = Math.min(1, c.flow + .1); const f = 1 + Math.min(.07, .025 + .008 * c.row); if (speed(c) < 33) { c.vx *= f; c.vd *= f } c.ev.push(['gate', c.row, c.gate]) } else { if (c.row > 2) c.ev.push(['miss']); c.row = 0; c.flow *= .8 } }
    // under a slide: slow, and carried along with it. High enough in the air it passes below you
    let under = false; for (const s of c.slides) { const q = slideAt(M, s, s.t); if (!q.on || c.d < q.a || c.d > q.b) continue; const u = (c.x - centre(M, c.d)) * s.side; if (u > q.u && c.y < y + 2.4) { under = true; if (!c.buried && !c.safe) { c.ev.push(['buried']); c.flow = 0; c.vx *= .45; c.vd *= .45 } const k = Math.pow(.42, dt); if (speed(c) > 7) { c.vx *= k; c.vd *= k } c.vx -= s.side * 5 * dt } } c.buried = under ? 1 : 0;
    if (c.d >= M.len) { c.done = true; c.ev.push(['done']) }
  }
  return c;
}
function hit(M, c, o, y) {
  const up = c.y - height(M, o.x, o.d, true); if (up > o.h * (o.s > 1 ? 1 : o.s || 1)) return; let dx = c.x - o.x, dd = c.d - o.d;
  if (o.k === 'log') { const co = Math.cos(o.a), si = Math.sin(o.a), al = dx * co + dd * si, ac = -dx * si + dd * co; if (Math.abs(al) > 3.5 || Math.abs(ac) > .75) return } else if (o.k === 'cabin' ? Math.hypot(dx, dd) > 3.7 : Math.hypot(dx, dd) > o.r * (o.k === 'rock' ? o.s || 1 : 1) + .4) return;
  if (o.k === 'ice') { if (c.air) return; o.gone = true; c.ev.push(['drop', o, strike(c, 'ice')]); return }
  if (o.k === 'man') { if (o.i !== undefined) { if (c.safe) return; o.gone = true; const s = c.shield > 0; if (s) { strike(c, 'man') } else crash(c, 'man'); c.ev.push(['drop', o, s ? 'block' : 'hit']); return } if (c.smash === o) return; c.smash = o; c.vx *= .72; c.vd *= .72; c.flow *= .6; c.ev.push(['smash', o]); return }
  if (speed(c) < 5 || c.safe) { const l = Math.hypot(dx, dd) || 1, r = o.r + .45; c.x = o.x + dx / l * r; if (o.k !== 'log') c.d = o.d + dd / l * r; else c.d += .02; c.x += .01; return } crash(c, o.k);
}

// ---------- somebody who skis the safe line: checks every mountain can be finished, and is the pace shown on the menu ----------
export function bot(M, c, brave = 1) {
  const v = speed(c), look = 7 + v * .5, tx = safe(M, c.d + look), want = Math.atan2(tx - c.x, look), e = want - c.a, far = Math.atan2(safe(M, c.d + look * 2) - tx, look), bend = Math.abs(far - want), st = clamp(e * 4, -1, 1), z = M.zones.find(z => z.k === 'gap' && z.a > c.d && z.a - c.d < 60);
  return { l: st < 0 ? -st : 0, r: st > 0 ? st : 0, tuck: Math.abs(e) < .14 && bend < .2 || !!z, brake: !z && v > 13 && (bend > .42 / brave || Math.abs(e) > .5), jump: false };
}
export function drive(M, brave = 1, max = TPS * 240) { const c = newSkier(M); while (!c.done && c.t < max) { step(M, c, bot(M, c, brave)); c.ev.length = 0 } return c }

// how far round a flip is, in 64ths of a turn, on top of the other bits
export const flipBits = f => (Math.round((f || 0) / TURN * 64) & 63) << 9, flipOf = b => (b >> 9 & 63) / 64 * TURN;
// ---------- ghosts: x, d, y, which way it faces, and what it is doing, five small numbers a snapshot ----------
export function snap(c, log) { const i = v => clamp(Math.round(v), -32767, 32767); log.push(i(c.x * 16), i(c.d * 16), i(c.y * 32), i((c.a + c.spin) * 1000), (c.air ? 1 : 0) | (c.down ? 2 : 0) | (c.tuck > .5 ? 4 : 0) | (c.skid ? 8 : 0) | (c.grabbing ? 31 : Math.round((c.st + 1) * 15)) << 4 | flipBits(c.flip)) }
// could this have been a real run? It starts at the gate, ends at the finish, only goes as fast as skis can, and the slope is long enough to need the time it took
export function plausible(g, t, seed) {
  const n = g.length / 5, M = build(seed); if (n !== Math.floor(n) || Math.abs(n - (Math.floor((t - 1) / GHOST_EVERY) + 2)) > 1 || n < 50) return false; if (t < M.len / 38 * TPS) return false;
  if (Math.abs(g[0] - M.CX[PRE] * 16) > 40 || Math.abs(g[1]) > 32) return false; const e = (n - 1) * 5; if (g[e + 1] / 16 < M.len - 1 || g[e + 1] / 16 > M.len + 6) return false; let hops = 0;
  for (let i = 5; i < g.length; i += 5) { const m = Math.hypot(g[i] - g[i - 5], g[i + 1] - g[i - 4]) / 16; if (m > 5.4 && (m > 45 || ++hops > 30)) return false; const x = g[i] / 16, d = g[i + 1] / 16; if (Math.abs(x - centre(M, d)) > half(M, d) + 26) return false; if (g[i + 2] / 32 < fall(M, d) - 32 || g[i + 2] / 32 > fall(M, d) + 45) return false }
  return true;
}
