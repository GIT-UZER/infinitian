// Island Hopper: the day's map and the car, with no graphics, so the page, the server and tools/hopper-days.mjs all share it.
// Everything comes from the date: same day, same map for everyone. No AI and no downloads are involved.
export const TPS = 120;          // physics steps a second; times are counted in steps
export const GHOST_EVERY = 12;   // a ghost is one snapshot every this many steps
export const GOAL_R = 7;
export const MAPS = 4;             // goes up when the map maker changes, so times from different maps never share a board
export const BOARD = MAPS + 'b';      // the letter goes up when the car drives differently, for the same reason

export function mulberry(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296 } }
export function hashStr(s) { let h = 2166136261; for (const c of s) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619) } return h >>> 0 }
const lerp = (a, b, t) => a + (b - a) * t, clamp = (v, a, b) => v < a ? a : v > b ? b : v, smooth = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t) };

function noise(seed) {
  const r = mulberry(seed), p = [...Array(256).keys()];
  for (let i = 255; i > 0; i--) { const j = r() * (i + 1) | 0; [p[i], p[j]] = [p[j], p[i]] }
  const perm = new Uint8Array(512), vals = new Float64Array(256);
  for (let i = 0; i < 512; i++) perm[i] = p[i & 255]; for (let i = 0; i < 256; i++) vals[i] = r();
  const n2 = (x, y) => {
    const xi = Math.floor(x), yi = Math.floor(y), a = x - xi, b = y - yi, xf = a * a * (3 - 2 * a), yf = b * b * (3 - 2 * b);
    const v = (i, j) => vals[perm[(xi + i & 255) + perm[yi + j & 255]]];
    return lerp(lerp(v(0, 0), v(1, 0), xf), lerp(v(0, 1), v(1, 1), xf), yf);
  };
  const fbm = (x, y, o) => { let s = 0, a = 1, n = 0; for (let i = 0; i < o; i++) { s += n2(x, y) * a; n += a; a *= .5; x = x * 2.03 + 17.1; y = y * 2.03 + 5.7 } return s / n };
  return { n2, fbm };
}

// ---------- the plan of a map: islands, the way through them, start and goal ----------
export const BIOMES = ['meadow', 'desert', 'snow', 'autumn', 'tropic'];
export const KINDS = { dots: 'Hundreds of tiny islands', isles: 'Scattered islands', big: 'Big islands', mixed: 'Big and small islands' };
// level: '' for the daily map, 'e' easy, 'n' normal, 'h' hard, 'x' extreme, 'p' the shorter ones for a party
// gap: metres of water between islands; size: how big islands are; hill: how high; steep: the steepest road; bridge: how often a gap gets one;
// far: how long the way is; kinds: where scattered islands end and big ones begin
const NORMAL = { gap: [9, 19], size: 1, hill: 1, steep: .6, bridge: .17, kinds: [.42, .72] };
const LEVELS = { e: { gap: [7, 11.5], size: 1.2, hill: .5, steep: .32, bridge: .4, far: [620, 1200], kinds: [.2, .62] }, h: { gap: [12, 21], size: .85, hill: 1.3, steep: .62, bridge: .04, far: [1100, 2500], kinds: [.56, .74] } };
const levelOf = l => LEVELS[l] || NORMAL;
export function plan(day, variant = 0, level = '') {
  const seed = hashStr('island-hopper:' + level + day + ':' + variant), r = mulberry(seed), rnd = (a, b) => a + r() * (b - a);
  const k = r(), V = levelOf(level), [ga, gb] = V.gap, dots = level === 'x', kind = dots ? 'dots' : k < V.kinds[0] ? 'isles' : k < V.kinds[1] ? 'big' : 'mixed', biome = dots ? (r() < .55 ? 'dusk' : BIOMES[r() * BIOMES.length | 0]) : BIOMES[r() * BIOMES.length | 0];
  const target = dots ? 520 + r() * 420 : V.far ? rnd(...V.far) : level === 'p' ? 650 + r() * 450 : 900 + Math.pow(r(), 1.2) * 1900;   // how far it is: some days a sprint, some days a journey
  const size = () => dots ? rnd(14, 24) : V.size * (kind === 'isles' ? rnd(34, 66) : kind === 'big' ? rnd(125, 205) : r() < .45 ? rnd(110, 170) : rnd(34, 64));
  const isl = []; let a = rnd(0, 6.283), len = 0;
  const r0 = dots ? 30 : kind === 'isles' ? 44 : 75;
  isl.push({ x: -Math.sin(a) * r0 * .5, z: -Math.cos(a) * r0 * .5, r: r0, e: 3.2, main: true, a });
  while (len < target && isl.length < 40) {
    const p = isl[isl.length - 1]; let ok = null;
    for (let t = 0; t < 14 && !ok; t++) {
      const na = p.a + rnd(-1, 1) * (.75 + t * .06), rr = size(), d = p.r + rr + (dots ? rnd(6, 11) : rnd(ga, gb)), x = p.x - Math.sin(na) * d, z = p.z - Math.cos(na) * d;
      if (isl.every((q, i) => i === isl.length - 1 || Math.hypot(q.x - x, q.z - z) > q.r + rr + (dots ? 7 : 34))) ok = { x, z, r: rr, e: clamp(p.e + rnd(-1.4, 1.4), 2.6, 6.5), main: true, a: na };
    }
    if (!ok) break;
    p.out = ok.a; len += Math.hypot(ok.x - p.x, ok.z - p.z); isl.push(ok);
  }
  const main = isl.length, last = isl[main - 1];
  // side routes: chains of islands that leave the main way and join it again further on, with roads of their own
  const sides = [], ang = (p, q) => Math.atan2(-(q.x - p.x), -(q.z - p.z)), dist = (p, q) => Math.hypot(q.x - p.x, q.z - p.z);
  const ssize = () => dots ? rnd(13, 23) : kind === 'isles' ? rnd(28, 54) : kind === 'big' ? rnd(48, 105) : rnd(30, 82);
  for (let i = 0; i < main - 2 && sides.length < 5;) {
    let got = null, j = 0;
    for (let t = 0; t < 90 && !got; t++) {
      j = Math.min(main - 1, i + 2 + (r() * 3 | 0)); const T = isl[j], s = t & 1 ? 1 : -1, ch = []; let c = isl[i], len = 0, way = 0; for (let k = i; k < j; k++) way += dist(isl[k], isl[k + 1]);
      for (let q = 0; q < 9; q++) {
        const g = dist(c, T) - c.r - T.r, aT = ang(c, T); if (ch.length && g >= 7 && g <= 20) { len += dist(c, T); if (len > way * .62 && len < way * 1.4) got = ch; break } if (g < 7) break;
        let rr = ssize(), a = aT + s * (ch.length ? rnd(-.15, .75) : rnd(.6, 1.4)), gap = dots ? rnd(6, 11) : rnd(ga, gb - 1); if (ch.length && g < 2 * rr + 40) { gap = Math.min(13, g * .2); rr = (g - 2 * gap) / 2; a = aT; if (rr < (dots ? 12 : 18)) break }
        const d = c.r + rr + gap, n = { x: c.x - Math.sin(a) * d, z: c.z - Math.cos(a) * d, r: rr, e: clamp(c.e + rnd(-1.2, 1.2), 2.6, 6.5), a };
        if (!isl.every(o => o === c || dist(o, n) > o.r + rr + (o === T ? 7 : dots ? 6 : 15)) || !ch.every(o => o === c || dist(o, n) > o.r + rr + (dots ? 6 : 15))) break;
        len += dist(c, n); ch.push(n); c = n;
      }
    }
    if (got) { const from = isl.length; isl.push(...got); sides.push({ i, j, seq: [...Array(i + 1).keys(), ...got.map((_, k) => from + k), ...Array.from({ length: main - j }, (_, k) => j + k)] }); i = r() < .5 ? j - 1 : j } else i++;
  }
  const roads = isl.length;
  // small extra islands, for shortcuts only some people will spot
  for (let i = 0, want = Math.ceil(main * (kind === 'big' ? 1.5 : .9)); i < want * 6 && isl.length < roads + want; i++) {
    const p = isl[r() * roads | 0], rr = rnd(16, 38), an = rnd(0, 6.283), d = p.r + rr + rnd(9, 18), x = p.x - Math.sin(an) * d, z = p.z - Math.cos(an) * d;
    if (isl.every(q => Math.hypot(q.x - x, q.z - z) > q.r + rr + 7)) isl.push({ x, z, r: rr, e: clamp(p.e + rnd(-1, 1.5), 2.6, 7), a: an });
  }
  // extreme maps: tiny islands everywhere, so you pick your own way, and a few mountains out at sea
  if (dots) for (let t = 0, n = 0; t < 2600 && n < 170; t++) {
    const p = isl[r() * isl.length | 0], big = n < 3, rr = big ? rnd(46, 72) : rnd(9, 19), an = rnd(0, 6.283), d = p.r + rr + (big ? rnd(30, 60) : rnd(6, 13)), x = p.x - Math.sin(an) * d, z = p.z - Math.cos(an) * d;
    if (isl.every(q => { const e = Math.hypot(q.x - x, q.z - z); return e > q.r + rr + (big ? 14 : 5.5) }) && Math.hypot(x, z) > rr + 8) { isl.push({ x, z, r: rr, e: clamp(p.e + rnd(-1, 1.2), 2.6, 7), a: an }); n++ }
  }
  const goal = { x: last.x - Math.sin(last.a) * last.r * .3, z: last.z - Math.cos(last.a) * last.r * .3 };
  // the way: control points, straight where it crosses water, wandering across the bigger islands
  for (const p of isl) p.mid = rnd(-.5, .5) * p.r;
  const wayOf = seq => through(isl, seq, goal);
  const ways = [wayOf([...Array(main).keys()]), ...sides.map(q => wayOf(q.seq))], path = ways[0];
  const yaw = Math.atan2(-(path[4][0]), -(path[4][1]));
  return { day, variant, seed, kind, biome, isl, main, roads, goal, path, ways, yaw, level, rnd: r };
}

// a road from the start through these islands to the goal
function through(isl, seq, goal) {
  const ang = (p, q) => Math.atan2(-(q.x - p.x), -(q.z - p.z));
  const cp = [[0, 0]], m = seq.length;
  for (let i = 0; i < m; i++) {
    const p = isl[seq[i]], A = i ? ang(isl[seq[i - 1]], p) : 0, O = i < m - 1 ? ang(p, isl[seq[i + 1]]) : 0, ld = Math.min(20, p.r * .5);
    if (i) cp.push([p.x + Math.sin(A) * p.r, p.z + Math.cos(A) * p.r], [p.x + Math.sin(A) * (p.r - ld), p.z + Math.cos(A) * (p.r - ld)]);
    if (p.r > 55 && i && i < m - 1) cp.push([p.x + Math.cos(p.a) * p.mid, p.z - Math.sin(p.a) * p.mid]);
    if (i < m - 1) cp.push([p.x - Math.sin(O) * (p.r - ld), p.z - Math.cos(O) * (p.r - ld)], [p.x - Math.sin(O) * p.r, p.z - Math.cos(O) * p.r]);
  }
  cp.push([goal.x, goal.z]);
  const path = []; let px = null, pz = 0;
  for (let i = 0; i < cp.length - 1; i++) {
    const A = cp[Math.max(0, i - 1)], B = cp[i], C = cp[i + 1], D = cp[Math.min(cp.length - 1, i + 2)], n = Math.max(2, Math.ceil(Math.hypot(C[0] - B[0], C[1] - B[1]) / 1.5));
    // tangents scaled by the distance, so uneven points don't make loops
    const L = Math.hypot(C[0] - B[0], C[1] - B[1]), tan = (P, Q) => { const d = Math.hypot(Q[0] - P[0], Q[1] - P[1]) || 1; return [(Q[0] - P[0]) / d * L, (Q[1] - P[1]) / d * L] }, t1 = tan(A, C), t2 = tan(B, D);
    for (let j = 0; j < n; j++) {
      const t = j / n, t2_ = t * t, t3 = t2_ * t, h = [2 * t3 - 3 * t2_ + 1, t3 - 2 * t2_ + t, -2 * t3 + 3 * t2_, t3 - t2_];
      const x = h[0] * B[0] + h[1] * t1[0] + h[2] * C[0] + h[3] * t2[0], z = h[0] * B[1] + h[1] * t1[1] + h[2] * C[1] + h[3] * t2[1];
      if (px === null || Math.hypot(x - px, z - pz) >= 1.5) { path.push([x, z]); px = x; pz = z }
    }
  }
  path.push([goal.x, goal.z]); return path;
}

// ---------- maps made by players in the editor (hopper-edit.js) ----------
// {b: look, s: seed, i: [[x, z, radius, hills 0-3], ...], n: how many of those the road goes through, in order, t: [[thing, x, z, turn], ...]}
export const THINGS = ['ramp', 'house', 'barn', 'mill', 'light', 'tower', 'tent', 'oak', 'pine', 'palm', 'cactus', 'rock', 'well', 'hay', 'snowman'];
export const LOOKS = [...BIOMES, 'dusk'], GAP = [6, 42];
// a design with everything out of bounds taken out, or null when it isn't one. The server uses this too, so nothing odd is ever stored
export function tidy(d) {
  const num = (v, a, b, q = 10) => typeof v === 'number' && v >= a && v <= b ? Math.round(v * q) / q : NaN;
  if (!d || !LOOKS.includes(d.b) || !Array.isArray(d.i) || d.i.length < 2 || d.i.length > 40 || !Number.isInteger(d.n) || d.n < 2 || d.n > d.i.length || !Array.isArray(d.t) || d.t.length > 80) return null;
  const i = d.i.map(a => Array.isArray(a) ? [num(a[0], -1900, 1900), num(a[1], -1900, 1900), num(a[2], 14, 180), num(a[3], 0, 3, 1)] : [NaN]), t = d.t.map(a => Array.isArray(a) && THINGS.includes(a[0]) ? [a[0], num(a[1], -2000, 2000), num(a[2], -2000, 2000), num(a[3], -7, 7, 100)] : [NaN]);
  if (i.flat().some(Number.isNaN) || t.some(a => a.length < 4 || a.slice(1).some(Number.isNaN))) return null;
  return { b: d.b, s: (d.s >>> 0) % 1e9, i, n: d.n, t };
}
// what still has to change before a design can be driven: [the island, why]
export function trouble(d) {
  const out = [], gap = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]) - a[2] - b[2]; let area = 0, x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
  d.i.forEach((p, k) => { area += p[2] * p[2] * 3.14; x0 = Math.min(x0, p[0] - p[2]); x1 = Math.max(x1, p[0] + p[2]); z0 = Math.min(z0, p[1] - p[2]); z1 = Math.max(z1, p[1] + p[2]);
    for (let q = 0; q < k; q++) if (gap(p, d.i[q]) < GAP[0] - .2) out.push([k, 'Two islands are too close together.']); if (k && k < d.n && gap(p, d.i[k - 1]) > GAP[1] + .2) out.push([k, "There's too much water between two islands on the road."]) });
  if (d.i[0][2] < 28) out.push([0, 'The first island has to be bigger, so there is room for the start.']); if (d.i[d.n - 1][2] < 20) out.push([d.n - 1, 'The last island has to be bigger, so there is room for the goal.']);
  if (area > 520000) out.push([-1, "That's too much land. Make some islands smaller."]); if ((x1 - x0 + 60) * (z1 - z0 + 60) > 3.6e6) out.push([-1, 'The islands are spread too far apart.']);
  return out;
}
export function custom(d) {
  const [a, b] = d.i, yaw = Math.atan2(-(b[0] - a[0]), -(b[1] - a[1])), ox = a[0] + Math.sin(yaw) * a[2] * .5, oz = a[1] + Math.cos(yaw) * a[2] * .5, r = mulberry(d.s ^ 0x77f1), rnd = (p, q) => p + r() * (q - p);   // the start is the middle of the world
  const isl = d.i.map(([x, z, R, up], k) => ({ x: x - ox, z: z - oz, r: R, e: rnd(3, 4.8), up, main: k < d.n, a: yaw })), main = d.n;
  for (let k = 1; k < main; k++) isl[k].a = Math.atan2(-(isl[k].x - isl[k - 1].x), -(isl[k].z - isl[k - 1].z)); for (const p of isl) p.mid = rnd(-.45, .45) * p.r;
  const last = isl[main - 1], goal = { x: last.x - Math.sin(last.a) * last.r * .3, z: last.z - Math.cos(last.a) * last.r * .3 }, path = through(isl, [...Array(main).keys()], goal);
  return { day: 'made', variant: 0, seed: d.s, kind: 'isles', biome: d.b, isl, main, roads: isl.length, goal, path, ways: [path], yaw: Math.atan2(-path[4][0], -path[4][1]), level: 'c', rnd: r, ox, oz, extra: d.t.map(([k, x, z, t]) => [k, x - ox, z - oz, t]) };
}

// ---------- the ground ----------
export const STEP = 3;
export const GRASS = 0, SAND = 1, ROAD = 2, ROCK = 3, ICE = 4, MUD = 5, WOOD = 6;
// how each kind of ground drives: [grip, drag, engine]
const FEEL = [[1, .16, 1], [.72, .42, .88], [1.12, .05, 1.08], [1.05, .12, 1], [.38, .03, .8], [.62, .75, .8], [1.05, .05, 1.05]];
export const GROUNDS = ['Grass', 'Sand', 'Dirt road', 'Rock', 'Ice', 'Mud', 'Wood'];

// a generator, so a slow computer can build the map in small steps behind the loading screen
export function* build(P) {
  const { n2, fbm } = noise(P.seed ^ 0x51ab), r = mulberry(P.seed ^ 0x9e3779b9), rnd = (a, b) => a + r() * (b - a), { isl, path } = P, V = levelOf(P.level);
  let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
  for (const i of isl) { x0 = Math.min(x0, i.x - i.r * 1.3); x1 = Math.max(x1, i.x + i.r * 1.3); z0 = Math.min(z0, i.z - i.r * 1.3); z1 = Math.max(z1, i.z + i.r * 1.3) }
  x0 = Math.floor(x0 / STEP - 6) * STEP; z0 = Math.floor(z0 / STEP - 6) * STEP;
  const NX = Math.ceil((x1 - x0) / STEP) + 7, NZ = Math.ceil((z1 - z0) / STEP) + 7, N = NX * NZ;
  const H = new Float32Array(N).fill(-9), IN = new Float32Array(N).fill(-99), SF = new Uint8Array(N), RD = new Float32Array(N).fill(99);
  for (const i of isl) { i.hill = i.r > 100 ? rnd(36, 66) : i.r > 55 ? rnd(24, 42) : i.r > 30 ? rnd(12, 26) : rnd(2, 9); i.hill *= V.hill; i.flat = r() < .1; if (i.up !== undefined) { i.hill *= [.12, .55, 1, 1.5][i.up]; i.flat = false } }
  // inside: metres from the shore, wobbled so no island is a circle
  const inside = (i, x, z) => i.r - Math.hypot(x - i.x, z - i.z) - (fbm(x * .03 + 9, z * .03 + 4, 3) - .5) * Math.min(34, i.r * .75);
  for (const i of isl) {
    const R = i.r * 1.3 + 9, a0 = Math.max(0, Math.floor((i.x - R - x0) / STEP)), a1 = Math.min(NX - 1, Math.ceil((i.x + R - x0) / STEP)), b0 = Math.max(0, Math.floor((i.z - R - z0) / STEP)), b1 = Math.min(NZ - 1, Math.ceil((i.z + R - z0) / STEP));
    for (let b = b0; b <= b1; b++) {
      for (let a = a0; a <= a1; a++) {
        const x = x0 + a * STEP, z = z0 + b * STEP, t = inside(i, x, z), k = b * NX + a; if (t < -9) continue;
        const up = smooth((t - 9) / Math.min(48, i.r * .7)), hill = i.flat ? .25 : 1;
        const h = -9 + (9 + i.e) * smooth((t + 5) / 8) + up * hill * i.hill * Math.pow(fbm(x * .0155 + 31, z * .0155 + 8, 4), 1.7) * 1.75 + smooth(t / 12) * (n2(x * .09, z * .09) - .5) * 1.1;
        if (h > H[k]) H[k] = h; if (t > IN[k]) IN[k] = t;
      }
      if (!(b & 3)) yield;
    }
  }
  // the road: level along the way, right up to the edge of each island
  // landforms: craters, ringed hills, long ridges and ponds, so big islands have places to remember
  const pts = P.ways.flat().filter((_, i) => i % 4 === 0), clear = (x, z) => { let d = 1e9; for (const p of pts) d = Math.min(d, Math.hypot(p[0] - x, p[1] - z)); return d }, forms = [];
  for (const i of isl) { if (i.r < 46) continue;
    for (let q = 0, want = Math.round(i.r * i.r / 2600), got = 0; q < want * 9 && got < want; q++) { if (q % 24 === 23) yield;
      const an = rnd(0, 6.283), D = Math.sqrt(r()) * i.r * .8, x = i.x + Math.cos(an) * D, z = i.z + Math.sin(an) * D, kind = pickOne(r, ['crater', 'rings', 'ridge', 'ridge', 'pond']), R = kind === 'ridge' ? rnd(24, i.r * .55) : kind === 'pond' ? rnd(8, 17) : rnd(17, Math.min(44, i.r * .36)), c = clear(x, z);
      if (inside(i, x, z) < (kind === 'ridge' ? 14 : R + 7) || c < (kind === 'pond' ? R + 15 : kind === 'ridge' ? 0 : R * .75) || forms.some(f => Math.hypot(f.x - x, f.z - z) < f.R + R + 4)) continue;
      const f = { kind, x, z, R, up: kind === 'crater' ? rnd(6, 13) : kind === 'rings' ? rnd(14, 28) : rnd(5, 10), a: rnd(0, 3.14), base: 0 }; f.c = Math.cos(f.a); f.s = Math.sin(f.a); f.base = H[clamp(Math.round((z - z0) / STEP), 0, NZ - 1) * NX + clamp(Math.round((x - x0) / STEP), 0, NX - 1)]; forms.push(f); got++;
      const E = R + 24, a0 = Math.max(0, Math.floor((x - E - x0) / STEP)), a1 = Math.min(NX - 1, Math.ceil((x + E - x0) / STEP)), b0 = Math.max(0, Math.floor((z - E - z0) / STEP)), b1 = Math.min(NZ - 1, Math.ceil((z + E - z0) / STEP));
      for (let b = b0; b <= b1; b++) for (let a = a0; a <= a1; a++) { const k = b * NX + a, dx = x0 + a * STEP - x, dz = z0 + b * STEP - z, w = (n2(dx * .06 + x, dz * .06) - .5) * 7, d = Math.hypot(dx, dz) + w; if (IN[k] < 3) continue; const shore = smooth((IN[k] - 3) / 9);
        if (kind === 'crater') { const rim = Math.exp(-(((d - R) / 5.5) ** 2)), floor = 1 - smooth((d - R + 13) / 10); H[k] = lerp(H[k], Math.max(f.base - f.up * .5, i.e), floor * .85) + rim * f.up * shore }
        else if (kind === 'rings') { const u = clamp(1 - d / R, 0, 1) * 4, s = Math.floor(u); H[k] += (s + smooth((u - s) / .42)) / 5 * f.up * shore }
        else if (kind === 'ridge') { const l = dx * f.c + dz * f.s, q = -dx * f.s + dz * f.c + w * .6; H[k] += f.up * (1 - smooth((Math.abs(l) - R + 9) / 9)) * (1 - smooth((Math.abs(q) - 2.5) / 5.5)) * shore }
        else { const o = d - R; H[k] = lerp(H[k], i.e * .7, 1 - smooth(o / 22)); if (o < 0) H[k] = lerp(H[k], -4, smooth(-o / 5)); if (o < 6) IN[k] = Math.min(IN[k], o) } }
    } yield }
  const at = (x, z) => clamp(Math.round((z - z0) / STEP), 0, NZ - 1) * NX + clamp(Math.round((x - x0) / STEP), 0, NX - 1), routes = [];
  const isAt = (x, z) => { let best = -99, e = 3; for (const i of isl) { if (Math.abs(x - i.x) > i.r * 1.4 || Math.abs(z - i.z) > i.r * 1.4) continue; const t = inside(i, x, z); if (t > best) { best = t; e = i.e } } return [best, e] };
  for (const path of P.ways) {
    const n = path.length, py = new Float32Array(n), land = new Uint8Array(n), own = new Uint8Array(n).fill(1), join = new Array(n);
    for (let i = 0; i < n; i++) { const [t, e] = isAt(...path[i]); land[i] = t > 1 ? 1 : 0; py[i] = Math.max(e, H[at(...path[i])]) }
    for (let i = 0; i < 6; i++) land[i] = 1;
    for (let i = 0; i < n;) { if (!land[i]) { i++; continue } let j = i; while (j < n && land[j]) j++;   // even out each stretch of land
      const s = py.slice(i, j); for (let k = i; k < j; k++) { let sum = 0, c = 0; for (let q = Math.max(i, k - 9); q <= Math.min(j - 1, k + 9); q++) { sum += s[q - i]; c++ } py[k] = sum / c }
      // steep, but never steeper than the jeep can climb, and level where it meets the water, for the jumps
      const lim = k => .06 + V.steep * Math.min(1, Math.min(k - i, j - 1 - k) / 16); for (let k = i + 1; k < j; k++) py[k] = Math.min(py[k], py[k - 1] + lim(k)); for (let k = j - 2; k >= i; k--) py[k] = Math.min(py[k], py[k + 1] + lim(k)); i = j }
    // where a side road splits off or joins, it takes the height of the road that's already there
    if (routes.length) { for (let i = 0; i < n; i++) { if (i % 150 === 149) yield; let d = 30, h = 0, w = null; for (const o of routes) for (let k = 0; k < o.path.length; k++) { const ax = o.path[k][0] - path[i][0]; if (ax > d || ax < -d) continue; const e = Math.hypot(ax, o.path[k][1] - path[i][1]); if (e < d) { d = e; h = o.py[k]; w = [o, k] } } if (d < 12) join[i] = w; if (d < 1.2) own[i] = 0; if (d < 30) py[i] = lerp(h, py[i], smooth((d - 1) / 28)) } }
    routes.push({ path, py, land, own, join, gaps: [] }); yield;
  }
  yield;
  const RY = new Float32Array(N), END = new Uint8Array(N), HALF = 5;
  for (const { path, py, land, own } of routes) for (let i = 0; i < path.length; i++) if (land[i] && own[i]) {
    if (i % 100 === 99) yield; const [x, z] = path[i], A = path[Math.max(0, i - 2)], B = path[Math.min(path.length - 1, i + 2)], L = Math.hypot(B[0] - A[0], B[1] - A[1]) || 1, ux = (B[0] - A[0]) / L, uz = (B[1] - A[1]) / L, c = Math.ceil(24 / STEP), a = Math.round((x - x0) / STEP), b = Math.round((z - z0) / STEP);
    for (let q = b - c; q <= b + c; q++) for (let p = a - c; p <= a + c; p++) if (p >= 0 && q >= 0 && p < NX && q < NZ) { const d = Math.hypot(x0 + p * STEP - x, z0 + q * STEP - z), k = q * NX + p; if (d < 8.6 && Math.abs((x0 + p * STEP - x) * ux + (z0 + q * STEP - z) * uz) < 3.4) END[k] = 1; if (d < RD[k]) { RD[k] = d; RY[k] = py[i] } }
  }
  yield; for (let k = 0; k < N; k++) if (RD[k] < 24 && (IN[k] > -2.5 || END[k])) { H[k] = lerp(H[k], RY[k], 1 - smooth((RD[k] - HALF - (END[k] ? 3 : .5)) / 17)); if (END[k]) IN[k] = Math.max(IN[k], .5) }   // the whole width of a road reaches the water's edge
  yield;
  // where two roads meet, or a road turns sharply up, the ground under them is smoothed out, so it can't come up through the road
  const near = []; for (let k = 0; k < N; k++) if (RD[k] < 10.5 && IN[k] > 1) near.push(k); const soft = new Float32Array(near.length);
  for (let t = 0; t < 5; t++) { near.forEach((k, i) => { soft[i] = (H[k] * 4 + H[k - 1] + H[k + 1] + H[k - NX] + H[k + NX]) / 8 }); near.forEach((k, i) => { if (Math.min(H[k - 1], H[k + 1], H[k - NX], H[k + NX]) > 0) H[k] = soft[i] }); yield }
  // the start and the goal stand on level ground
  const FL = new Uint8Array(N), M0 = { x0, z0, NX, NZ, H, IN, RD, FL }; pad(M0, 0, 0, height(M0, 0, 0), 9, 9); pad(M0, P.goal.x, P.goal.z, height(M0, P.goal.x, P.goal.z), GOAL_R + 2.5, 9);
  // what the ground is made of
  const B = P.biome;
  for (let b = 0; b < NZ; b++) { for (let a = 0; a < NX; a++) {
    const k = b * NX + a; if (H[k] < -4) continue; const x = x0 + a * STEP, z = z0 + b * STEP;
    const sl = Math.hypot(H[k + (a < NX - 1 ? 1 : 0)] - H[k - (a ? 1 : 0)], H[k + (b < NZ - 1 ? NX : 0)] - H[k - (b ? NX : 0)]) / (2 * STEP), m = fbm(x * .021 + 70, z * .021 + 30, 3);
    let s = B === 'desert' ? SAND : GRASS;
    if (B === 'desert') { if (m > .6) s = GRASS; else if (m < .36) s = ROCK } else if (B === 'snow') { if (m > .59) s = ICE; else if (m < .35) s = ROCK } else if (B === 'tropic') { if (m > .56) s = SAND; else if (m < .33) s = MUD } else if (m > .62) s = MUD; else if (m < .33) s = SAND;
    if (IN[k] < 6 && B !== 'snow') s = SAND;
    if (sl > .62) s = ROCK;
    if (RD[k] < HALF) s = ROAD;
    SF[k] = s;
  } if (!(b & 7)) yield }

  const M = { ...P, x0, z0, NX, NZ, H, IN, SF, RD, FL, routes, py: routes[0].py, land: routes[0].land, gaps: routes[0].gaps, forms, decks: [], props: [], bins: new Map() }, known = [];
  // crossings: short gaps are left to the jump, wider ones get a ramp, and the widest (and a few others) a bridge
  for (const { path, py, land, gaps } of routes) for (let i = 1, n = path.length; i < n - 1; i++) if (land[i - 1] && !land[i]) {
    let j = i; while (j < n && !land[j]) j++; if (j >= n) break;
    let e = i - 1, f = j; while (e > 0 && height(M, ...path[e]) < py[i - 1] - .45) e--; while (f < n - 1 && height(M, ...path[f]) < py[j] - .45) f++;
    const [ax, az] = path[e], [bx, bz] = path[f], w = Math.hypot(bx - ax, bz - az), ya = py[e], yb = py[f], yaw = Math.atan2(-(bx - ax), -(bz - az)), g = { from: e, to: f, w, how: 'jump' }, dx = (bx - ax) / w, dz = (bz - az) / w;
    const same = known.find(o => Math.hypot(o.ax - ax, o.az - az) < 7 && Math.hypot(o.bx - bx, o.bz - bz) < 9); if (same) g.how = same.how;
    else if (w > 27 || (w > 12 && r() < V.bridge)) { g.how = 'bridge'; M.decks.push({ kind: 'bridge', x: (ax + bx) / 2, z: (az + bz) / 2, yaw, hw: 2.7, hl: w / 2 + 2.2, y0: ya + .12, y1: yb + .12 }) }
    else if (w > 13.5 || yb > ya + 1.2) { g.how = 'ramp'; const l = 11; M.decks.push({ kind: 'ramp', x: ax - dx * (l / 2 - 1), z: az - dz * (l / 2 - 1), yaw, hw: 3.6, hl: l / 2, y0: height(M, ax - dx * (l - 1), az - dz * (l - 1)) - .05, y1: ya + 1.5 + Math.max(0, w - 15) * .07 }) }
    if (g.how !== 'jump' && !same) { const D = M.decks.at(-1), hit = M.decks.slice(0, -1).filter(o => cross(o, D)); D.gap = g; if (hit.length) { if (D.kind === 'ramp') { M.decks.pop(); g.how = 'jump' } else { for (const o of hit) if (o.kind === 'ramp') { M.decks.splice(M.decks.indexOf(o), 1); o.gap.how = 'jump' } else M.messy = true } } }
    if (!same) known.push({ ax, az, bx, bz, how: g.how }); gaps.push(g); i = j;
  }
  // more ramps, off the road: they fling you towards the extra islands
  for (const q of isl.slice(P.roads)) {
    let p = null, d = 1e9; for (const m of isl) if (m !== q) { const e = Math.hypot(m.x - q.x, m.z - q.z) - m.r; if (e < d) { d = e; p = m } }
    if (r() < (P.kind === 'dots' ? .9 : .3)) continue; const w = Math.hypot(q.x - p.x, q.z - p.z), dx = (q.x - p.x) / w, dz = (q.z - p.z) / w; let s = Math.max(0, p.r * .4); while (s < w && isAt(p.x + dx * s, p.z + dz * s)[0] > 2) s += 1.5;
    const ex = p.x + dx * (s - 2), ez = p.z + dz * (s - 2), l = 10; if (RD[at(ex - dx * 5, ez - dz * 5)] < 9 || s < 9) continue;
    M.decks.push({ kind: 'ramp', x: ex - dx * (l / 2 - 1), z: ez - dz * (l / 2 - 1), yaw: Math.atan2(-dx, -dz), hw: 3.2, hl: l / 2, y0: height(M, ex - dx * (l - 1), ez - dz * (l - 1)) - .05, y1: height(M, ex, ez) + 1.9 });
    if (M.decks.slice(0, -1).some(o => cross(o, M.decks.at(-1)))) M.decks.pop();
  }
  // ramps a player put down
  M.refused = []; M.put = {}; (P.extra || []).forEach(([k, x, z, yaw], n) => { if (k !== 'ramp') return; const l = 11, dx = -Math.sin(yaw), dz = -Math.cos(yaw), d = { kind: 'ramp', x, z, yaw, hw: 3.6, hl: l / 2, y0: 0, y1: 0 }, rear = [-3.6, 0, 3.6].map(q => height(M, x - dx * l / 2 - dz * q, z - dz * l / 2 + dx * q)); d.y0 = Math.max(...rear) - .05; d.y1 = Math.max(d.y0 + 1.2, height(M, x + dx * l / 2, z + dz * l / 2)) + 1.7;
    if (d.y0 - Math.min(...rear) > 1.1 || Math.min(d.y0, height(M, x, z), d.y1 - 3) < .6 || d.y1 - d.y0 > 6.5 || Math.hypot(x, z) < 13 || Math.hypot(x - P.goal.x, z - P.goal.z) < 15 || M.decks.some(o => cross(o, d))) M.refused.push(n); else M.decks.push(d) });
  yield;
  // the ground under a ramp or a bridge stays below its planks
  for (const d of M.decks) { const c = Math.cos(d.yaw), n = Math.sin(d.yaw), R = d.hl + d.hw + 8, ramp = d.kind === 'ramp';
    for (let b = Math.max(1, Math.floor((d.z - R - z0) / STEP)); b <= Math.min(NZ - 2, (d.z + R - z0) / STEP); b++) for (let a = Math.max(1, Math.floor((d.x - R - x0) / STEP)); a <= Math.min(NX - 2, (d.x + R - x0) / STEP); a++) {
      const dx = x0 + a * STEP - d.x, dz = z0 + b * STEP - d.z, f = -(dx * n + dz * c), q = Math.abs(dx * c - dz * n), k = b * NX + a; if (q > d.hw + 4.4 || f > d.hl + 4.4 || f < -d.hl - (ramp ? 7 : 4.4)) continue;
      const y = d.y0 + (d.y1 - d.y0) * (clamp(f, -d.hl, d.hl) + d.hl) / (2 * d.hl); H[k] = Math.min(H[k], y - .14 + (ramp ? Math.max(0, -d.hl - f) * .2 : 0));   // behind a ramp the ground comes down to its foot in a gentle slope
      FL[k] = 1 } }
  yield* decorate(M, r, rnd, fbm);
  M.score = scoreOf(busy(M), SPREAD[M.level || 'd']);
  M.start = { x: 0, y: height(M, 0, 0) + 1.24, z: 0, yaw: P.yaw };
  M.goal = { ...P.goal, y: height(M, P.goal.x, P.goal.z) };
  return M;
}

// level ground around a spot, eased into what's around it. Roads, shores and ground that's already level keep their height
function pad(M, x, z, y, R, fall, guard) {
  const { x0, z0, NX, NZ, H, IN, RD, FL, SF } = M, E = R + fall, dirt = M.biome === 'desert' ? SAND : GRASS;
  for (let b = Math.max(0, Math.floor((z - E - z0) / STEP)); b <= Math.min(NZ - 1, (z + E - z0) / STEP); b++) for (let a = Math.max(0, Math.floor((x - E - x0) / STEP)); a <= Math.min(NX - 1, (x + E - x0) / STEP); a++) {
    const k = b * NX + a; if (FL[k]) continue; const d = Math.hypot(x0 + a * STEP - x, z0 + b * STEP - z); let w = (1 - smooth((d - R) / fall)) * smooth(guard ? (IN[k] - .5) / 3.5 : (IN[k] + 2) / 2.5); if (guard) w *= smooth((RD[k] - 5.5) / 3.5); if (w <= 0) continue;
    H[k] = lerp(H[k], y, w); if (d < R + 2.2) { FL[k] = 1; if (SF && SF[k] === ROCK) SF[k] = dirt } }
}
// do two ramps or bridges cut into each other?
function cross(p, q) { for (const [a, b] of [[p, q], [q, p]]) { const c = Math.cos(a.yaw), s = Math.sin(a.yaw), C = Math.cos(b.yaw), S = Math.sin(b.yaw); for (let f = -1; f <= 1; f += .1) for (let w = -1; w <= 1; w += .5) { const x = a.x - s * f * a.hl + c * w * a.hw - b.x, z = a.z - c * f * a.hl - s * w * a.hw - b.z; if (Math.abs(x * S + z * C) < b.hl + 1 && Math.abs(x * C - z * S) < b.hw + 1) return true } } return false }

// ---------- map score, 1 to 100: how much there is to do on the way, next to other maps of the same difficulty ----------
// jumps, side roads, climbs, bends and landmarks. SPREAD holds how busy maps usually are: one tenth of them fall between each pair of numbers (from tools/hopper-days.mjs)
export const SPREAD = { d: [14.2, 23.2, 27.6, 31.2, 34.7, 38.4, 42.1, 45.5, 49, 54.1, 73.7], e: [10.8, 16.6, 19, 20.8, 22.5, 23.5, 24.4, 25.5, 26.5, 28.2, 33.3], n: [12.7, 23.9, 28.4, 32.5, 36.4, 39.4, 42.7, 46, 49.2, 54.7, 75.3], h: [17.3, 24.2, 27.4, 30.6, 33.4, 37, 40.7, 44.5, 49.1, 54.3, 68.6], x: [15.3, 20, 21.2, 23, 24.8, 26.3, 27.5, 28.6, 30, 31.6, 35.7], p: [10.3, 16.1, 18.7, 20.6, 22.3, 24.1, 26, 28.3, 30, 33.6, 42.8] };
export function busy(M) { const { path, py, land, gaps } = M.routes[0]; let up = 0, turn = 0; for (let i = 8; i < path.length; i += 8) { if (land[i] && land[i - 8]) up += Math.abs(py[i] - py[i - 8]); if (i > 15) { let d = Math.atan2(path[i][0] - path[i - 8][0], path[i][1] - path[i - 8][1]) - Math.atan2(path[i - 8][0] - path[i - 16][0], path[i - 8][1] - path[i - 16][1]); d -= Math.round(d / 6.2832) * 6.2832; turn += Math.abs(d) } }
  return gaps.filter(g => g.how !== 'bridge').length + (M.routes.length - 1) * 2 + up / 14 + turn / 3 + Math.min(12, M.forms.length * .25) }
export function scoreOf(b, S) { if (!S) return 50; let i = 0; while (i < 9 && b > S[i + 1]) i++; return clamp(Math.round((i + clamp((b - S[i]) / (S[i + 1] - S[i] || 1), 0, 1)) * 10), 1, 100) }

// ---------- the road's surface: a strip laid on the ground, cut finer wherever the ground under it isn't even, so no grass comes through ----------
const ROADW = [-4.7, -4.2, -2.5, -1.2, 1.2, 2.5, 4.2, 4.7], LIFT = .13;
export function* ribbon(M, quad) {
  const on = (x, z) => [x, height(M, x, z) + LIFT, z], mix = (p, q, t) => lerp(p, q, t);
  // one piece of road, cut into sixteen where the ground under it is uneven, so the ground never shows through
  const lay = (a, b, c, d, k, drop = 0) => {
        const at = (u, v) => [mix(mix(a[0], b[0], u), mix(c[0], d[0], u), v), mix(mix(a[2], b[2], u), mix(c[2], d[2], u), v)], low = (u, v) => height(M, ...at(u, v)) > (u + v <= 1 ? a[1] + (b[1] - a[1]) * u + (c[1] - a[1]) * v : d[1] + (c[1] - d[1]) * (1 - u) + (b[1] - d[1]) * (1 - v)) - .05;
        if (low(.5, .5) || low(.25, .5) || low(.75, .5) || low(.5, .25) || low(.5, .75)) { for (let u = 0; u < 4; u++) for (let v = 0; v < 4; v++) { const q = [on(...at(u / 4, v / 4)), on(...at((u + 1) / 4, v / 4)), on(...at(u / 4, (v + 1) / 4)), on(...at((u + 1) / 4, (v + 1) / 4))]; for (const o of q) o[1] -= drop; const m = height(M, (q[1][0] + q[2][0]) / 2, (q[1][2] + q[2][2]) / 2) - (q[1][1] + q[2][1]) / 2; if (m > .3) continue; if (m > -.03) for (const o of q) o[1] += m + .04; quad(...q, k) } } else quad(a, b, c, d, k)
  };
  for (const { path, land, own, join } of M.routes) { const n = path.length,
    // where another road already lies, this one runs just underneath it, so two strips never flicker through each other
    under = (i, x, z) => { const j = join?.[i]; if (!j) return 9; const [o, k] = j; let d = 9; for (let q = Math.max(0, k - 8); q <= Math.min(o.path.length - 1, k + 8); q++) if (o.land[q]) d = Math.min(d, Math.hypot(o.path[q][0] - x, o.path[q][1] - z)); return d };
    // the first road starts with a round end behind the start line
    if (M.routes[0].path === path) { const l = Math.hypot(path[2][0], path[2][1]) || 1, ux = path[2][0] / l, uz = path[2][1] / l, row = t => { const w = Math.sqrt(1 - t * t); return ROADW.map(q => on(-ux * 4.7 * t - uz * q * w, -uz * 4.7 * t + ux * q * w)) }; let a = row(0); for (const t of [.35, .62, .82, .95, 1]) { const b = row(t); for (let k = 0; k < 7; k++) lay(b[k], b[k + 1], a[k], a[k + 1], k); a = b } }
    const edge = i => { const p = path[Math.max(0, i - 2)], q = path[Math.min(n - 1, i + 2)], l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, nx = -(q[1] - p[1]) / l, nz = (q[0] - p[0]) / l; return ROADW.map(w => { const e = on(path[i][0] + nx * w, path[i][1] + nz * w); if (join?.[i]) e[1] -= .045; return e }) };
    let last = null; for (let i = 0; i < n; i++) { if (i % 80 === 79) yield; const e = land[i] && (own[i] || own[Math.min(n - 1, i + 3)] || own[Math.max(0, i - 3)]) ? edge(i) : null;
      if (e && last) for (let k = 0; k < 7; k++) { const a = last[k], b = last[k + 1], c = e[k], d = e[k + 1]; if (Math.min(a[1], b[1], c[1], d[1]) < .4) continue; if (join?.[i] && under(i, (b[0] + c[0]) / 2, (b[2] + c[2]) / 2) < 3) continue;
        lay(a, b, c, d, k, join?.[i] ? .045 : 0) }
      last = e } }
}

// the height of the drawn triangles, so the wheels sit on exactly what you see
export function height(M, x, z) {
  const fx = (x - M.x0) / STEP, fz = (z - M.z0) / STEP; if (!(fx >= 0 && fz >= 0 && fx < M.NX - 1 && fz < M.NZ - 1)) return -9;
  const i = fx | 0, j = fz | 0, tx = fx - i, tz = fz - j, k = j * M.NX + i, a = M.H[k], b = M.H[k + 1], c = M.H[k + M.NX], d = M.H[k + M.NX + 1];
  return tx + tz <= 1 ? a + (b - a) * tx + (c - a) * tz : d + (c - d) * (1 - tx) + (b - d) * (1 - tz);
}

// ---------- decoration: houses, trees, flowers, fences, poles... Solid things also get a collider ----------
// solid: [radius, height] at size 1; a house is a box [half width, half depth, height]
const SOLID = { pine: [.55, 7], oak: [.6, 6], palm: [.45, 7], cactus: [.5, 3.4], dead: [.4, 4], rock: [1.15, 1.7], well: [1.2, 2.4], hay: [.85, 1.3], barrel: [.5, 1.2], pole: [.36, 7], snowman: [.8, 2.4], crate: [.6, 1.1], sign: [.2, 1.6], lamp: [.2, 3], stump: [.42, .9] };
export const BOXES = { house: [3.4, 2.8, 5.4], barn: [4.2, 5.4, 7], mill: [2.4, 2.4, 10], light: [2.1, 2.1, 14], tent: [1.7, 1.9, 2], tower: [1.8, 1.8, 8] };
// how much room each thing takes up as it's drawn, leaves, roofs and sails included (radius at size 1). No two may share any of it.
const SPAN = { house: 5.15, barn: 7.2, mill: 5.2, light: 2.9, tent: 3.3, tower: 2.9, pine: 1.62, oak: 2.1, palm: 3.05, cactus: 1.1, dead: 1.5, rock: 1.55, well: 1.3, hay: .98, barrel: .47, crate: .7, pole: .55, snowman: .85, bush: 1, sign: .68, lamp: .35, stump: .48, grass: .32, flowers: .68, lavender: .42, mushroom: .62, pebbles: .48, bones: .57, leaves: .64, fern: .95, shell: .52, reeds: .52, boat: 2.6, buoy: 1, searock: 2.9 };
// how wide it is where it meets the ground: it stands on the lowest point under that, so nothing hangs in the air on a slope
const FOOT = { pine: .32, oak: .36, palm: .3, cactus: .45, dead: .32, rock: .7, well: 1.2, hay: .95, barrel: .46, crate: .7, pole: .45, snowman: .7, bush: .4, stump: .46, sign: .3, lamp: .3 };
const TREES = { meadow: ['oak', 'oak', 'pine'], desert: ['cactus', 'cactus', 'dead'], snow: ['pine', 'pine', 'dead'], autumn: ['oak', 'pine', 'oak'], tropic: ['palm', 'palm', 'oak'], dusk: ['oak', 'pine', 'dead'] };
function* decorate(M, r, rnd, fbm) {
  const { isl, props, biome, NX, NZ } = M, cells = new Map(), CELL = 17;
  // a value from the grid at any spot, not only at its corners
  const read = (A, x, z) => { const fx = clamp((x - M.x0) / STEP, 0, NX - 1.01), fz = clamp((z - M.z0) / STEP, 0, NZ - 1.01), i = fx | 0, j = fz | 0, k = j * NX + i, u = fx - i, v = fz - j; return lerp(lerp(A[k], A[k + 1], u), lerp(A[k + NX], A[k + NX + 1], u), v) };
  const claim = (x, z, R) => { const k = Math.floor(x / CELL) * 4096 + Math.floor(z / CELL); let l = cells.get(k); if (!l) cells.set(k, l = []); l.push([x, z, R]) };
  const open = (x, z, R) => { const a = Math.floor(x / CELL), b = Math.floor(z / CELL); for (let i = a - 1; i <= a + 1; i++) for (let j = b - 1; j <= b + 1; j++) { const l = cells.get(i * 4096 + j); if (l) for (const q of l) { const dx = q[0] - x, dz = q[1] - z, d = q[2] + R; if (dx * dx + dz * dz < d * d) return false } } return true };
  // room for something R wide: on land, off the road, away from ramps, bridges, the start and the goal, and touching nothing
  const free = (x, z, R, shore = 2.5, road = 5.5) => {
    if (Math.hypot(x, z) < 11 + R || Math.hypot(x - M.goal.x, z - M.goal.z) < 11 + R || read(M.IN, x, z) < shore + R || read(M.RD, x, z) < road + R || !open(x, z, R)) return false;
    for (const d of M.decks) { const ax = x - d.x, az = z - d.z, far = d.hl + R + 34; if (ax > far || ax < -far || az > far || az < -far) continue; const c = Math.cos(d.yaw), s = Math.sin(d.yaw), f = -(ax * s + az * c), q = Math.abs(ax * c - az * s); if (q < d.hw + R + .6 && f < d.hl + R + 2 && f > -d.hl - R - (d.kind === 'ramp' ? 30 : 2)) return false }   // with a clear run-up to every ramp
    return true;
  };
  // the lowest and highest ground around a spot
  const span = (x, z, R) => { let lo = 1e9, hi = -1e9; for (let i = 0; i < 9; i++) { const q = i ? R : 0, h = height(M, x + Math.cos(i * .7854) * q, z + Math.sin(i * .7854) * q); if (h < lo) lo = h; if (h > hi) hi = h } return [lo, hi] };
  const put = (k, x, z, s, yaw = rnd(0, 6.283), extra) => { const p = { k, x, y: 0, z, s, yaw, v: r(), ...extra }; props.push(p); return p };
  const bin = (h, R) => { for (let a = Math.floor((h.x - R - 3) / 12); a <= Math.floor((h.x + R + 3) / 12); a++) for (let q = Math.floor((h.z - R - 3) / 12); q <= Math.floor((h.z + R + 3) / 12); q++) { const key = a * 4096 + q; let l = M.bins.get(key); if (!l) M.bins.set(key, l = []); l.push(h) } };
  const solid = p => { const b = p.k === 'fence' ? [.1, 1.5, .95] : BOXES[p.k], c = SOLID[p.k]; if (b) bin(p.hit = { box: true, x: p.x, z: p.z, c: Math.cos(p.yaw), s: Math.sin(p.yaw), hw: b[0] * p.s, hd: b[1] * p.s, top: p.y + b[2] * p.s }, Math.hypot(b[0], b[1]) * p.s); else if (c) bin(p.hit = { x: p.x, z: p.z, r: c[0] * p.s, top: p.y + c[1] * p.s }, c[0] * p.s) };
  // one thing, if there's room for it and the ground is even enough: false when there isn't
  const place = (k, x, z, s, even = .8, shore, yaw, hang = 1.5) => { const R = SPAN[k] * s; if (!free(x, z, R, shore)) return false; const F = (FOOT[k] || .2) * s, [lo, hi] = span(x, z, Math.max(F, .5)); if (hi - lo > even * 2 * Math.max(F, .5)) return false;
    if (R > 1.4 && span(x, z, R * .8)[1] - lo > hang * s) return false;   // a hillside would cut into its leaves
    const p = put(k, x, z, s, yaw); p.y = F > .25 ? lo + .08 : height(M, x, z); claim(x, z, R); solid(p); return p };
  // a building goes on ground that's made level for it first
  const build = (k, x, z, s, yaw, slope = 5.5) => { const b = BOXES[k], wide = Math.hypot(b[0], b[1]) * s, R = SPAN[k] * s; if (!free(x, z, R, 4) || read(M.RD, x, z) < 9.2 + wide || read(M.IN, x, z) < 4.5 + wide) return false;
    const [lo, hi] = span(x, z, wide + 2); if (hi - lo > slope || lo < 1.2) return false; const y = (lo + hi) / 2; pad(M, x, z, y, wide + 1.6, 7, true); const [a, c] = span(x, z, wide); if (c - a > .3) return false;
    const p = put(k, x, z, s, yaw); p.y = a + .05; claim(x, z, R); solid(p); return p };
  // things on both sides of the start and goal lines
  M.gates = [{ x: -Math.sin(M.yaw) * 3.4, z: -Math.cos(M.yaw) * 3.4, yaw: M.yaw, w: 6.1 }, { x: M.goal.x, z: M.goal.z, yaw: isl[M.main - 1].a, w: 6.4 }];
  for (const g of M.gates) for (const e of [-1, 1]) { const x = g.x + Math.cos(g.yaw) * g.w * e, z = g.z - Math.sin(g.yaw) * g.w * e; bin({ x, z, r: .4, top: height(M, x, z) + 7 }, .4) }
  // what a player put down comes before everything else
  const mine = []; for (const big of [true, false]) (M.extra || []).forEach(([k, x, z, yaw], n) => { if (k === 'ramp' || !!BOXES[k] !== big) return; let p = null, at;   // where it was put, or else the nearest spot with room
    for (const d of [0, 2, 4, 6, 9, 12]) { for (let a = 0; a < (d ? 8 : 1) && !p; a++) { at = [x + Math.cos(a * .785) * d, z + Math.sin(a * .785) * d]; p = big ? build(k, ...at, 1, yaw, 8.5) : place(k, ...at, 1.1, 1.6, 2, yaw, 4) } if (p) break }
    if (!p) M.refused.push(n); else { M.put[n] = at; if (!big) mine.push(p) } });
  // buildings first, on every island, because they change the ground: a landmark each, and more on the bigger ones
  const homes = [];
  for (const i of isl) {
    if (i.r < 30 && isl.length > 90 && r() < .6) continue;   // on extreme maps most tiny islands stay clear to drive on
    const want = Math.max(1, Math.round(i.r * i.r / 560)), first = i.r > 40 ? pickOne(r, ['mill', 'barn', 'house', 'tower']) : pickOne(r, ['house', 'light', 'tent', 'tower', 'house']);
    // little towns on some of the big ones
    if (i.r > 85 && r() < .7) for (let q = 0; q < 24; q++) { const a = rnd(0, 6.283), d = Math.sqrt(r()) * i.r * .7, X = i.x + Math.cos(a) * d, Z = i.z + Math.sin(a) * d, [lo, hi] = span(X, Z, 16); if (hi - lo > 8 || lo < 1.5) continue;
      const t = rnd(0, 1.57); for (let u = -3; u <= 3; u++) for (let v = -3; v <= 3; v++) { if (u * u + v * v > 10 || r() < .12) continue; const x = X + u * 14 * Math.cos(t) + v * 13.5 * Math.sin(t), z = Z - u * 14 * Math.sin(t) + v * 13.5 * Math.cos(t), p = build('house', x, z, rnd(.9, 1.05), t + (r() * 4 | 0) * Math.PI / 2); if (p) homes.push(p) } break }
    for (let t = 0, got = 0; t < want * 18 && got < want; t++) {
      const kind = got ? pickOne(r, biome === 'desert' ? ['house', 'tent', 'tower', 'house'] : ['house', 'house', 'house', 'barn', 'tent']) : t > want * 9 ? 'tent' : first, a = rnd(0, 6.283), d = Math.sqrt(r()) * i.r * .9, p = build(kind, i.x + Math.cos(a) * d, i.z + Math.sin(a) * d, rnd(.92, 1.1), (r() * 8 | 0) * .7854); if (p) { homes.push(p); got++ }
    }
    yield;
  }
  // buildings may have changed the ground next to a player's trees
  for (const p of mine) { const F = (FOOT[p.k] || .2) * p.s, y = F > .25 ? span(p.x, p.z, Math.max(F, .5))[0] + .08 : height(M, p.x, p.z); if (p.hit) p.hit.top += y - p.y; p.y = y }
  // along the road: poles with lamps, and fences whose ends meet
  for (const { path, land, own } of M.routes) for (let i = 8, n = path.length; i < n - 6; i++) if (land[i] && own[i] && land[i - 5] && land[Math.min(n - 1, i + 5)]) {
    if (i % 40 === 0) yield; const side = (i / 40 | 0) % 2 ? 1 : -1, off = (j, e) => { const p = path[j - 2], q = path[j + 2], l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1; return [path[j][0] - (q[1] - p[1]) / l * e, path[j][1] + (q[0] - p[0]) / l * e] }, yaw = Math.atan2(-(path[i + 1][0] - path[i][0]), -(path[i + 1][1] - path[i][1]));
    if (i % 17 === 0) place('pole', ...off(i, side * 7.2), 1, .5, 2.5, yaw + (side > 0 ? 0 : Math.PI));
    else if (i % 2 === 0 && (i / 26 | 0) % 3 === 1) { const A = off(i - 1, -side * 6.9), B = off(i + 1, -side * 6.9), l = Math.hypot(B[0] - A[0], B[1] - A[1]), ya = height(M, ...A), yb = height(M, ...B), x = (A[0] + B[0]) / 2, z = (A[1] + B[1]) / 2;
      if (Math.abs(l - 3) < .3 && Math.abs(yb - ya) < 1.1 && Math.abs(height(M, x, z) - (ya + yb) / 2) < .12 && [A, [x, z], B].every(q => free(q[0], q[1], .12, 2.5, 5.6))) { const p = put('fence', x, z, 1, Math.atan2(-(B[0] - A[0]), -(B[1] - A[1])), { tilt: Math.atan2(yb - ya, l), ends: [A, B] }); p.y = (ya + yb) / 2; solid(p) } }
  }
  for (const p of props) if (p.ends) { for (const [x, z] of [...p.ends, [p.x, p.z]]) claim(x, z, .8); delete p.ends }
  // a garden: things people leave around a house
  for (const h of homes) for (let q = 0; q < 8; q++) { const a = rnd(0, 6.283), e = SPAN[h.k] * h.s + rnd(1, 4.5); place(pickOne(r, ['barrel', 'bush', 'flowers', 'hay', 'crate', 'sign', 'lamp', biome === 'snow' ? 'snowman' : 'well']), h.x + Math.cos(a) * e, h.z + Math.sin(a) * e, rnd(.85, 1.15), .3) }
  yield;
  // woods and rocks, thicker in some places than others
  for (const i of isl) {
    const area = 3.14 * i.r * i.r, nT = area / (isl.length > 90 && i.r < 30 ? 200 : 62);
    for (let t = 0; t < nT; t++) { if (t % 60 === 59) yield;
      const a = rnd(0, 6.283), d = Math.sqrt(r()) * i.r * 1.05, x = i.x + Math.cos(a) * d, z = i.z + Math.sin(a) * d; if (fbm(x * .03 + 200, z * .03 + 90, 2) < .43 && r() < .7) continue;
      const k = r() < .16 ? 'rock' : pickOne(r, TREES[biome]); place(k, x, z, k === 'rock' ? rnd(.6, 1.9) : rnd(.75, 1.35));
    }
    // ground cover: soft things you can drive through
    const cover = { meadow: ['grass', 'grass', 'flowers', 'lavender', 'mushroom', 'bush', 'reeds'], desert: ['grass', 'pebbles', 'pebbles', 'bush', 'bones', 'flowers'], snow: ['pebbles', 'grass', 'bush', 'reeds', 'stump'], autumn: ['grass', 'mushroom', 'mushroom', 'leaves', 'bush', 'stump', 'flowers'], tropic: ['grass', 'flowers', 'fern', 'fern', 'shell', 'bush', 'flowers'], dusk: ['grass', 'mushroom', 'mushroom', 'lavender', 'bush', 'pebbles'] }[biome];
    for (let t = 0, nC = area / (i.r > 90 ? 15 : 9); t < nC; t++) { if (t % 250 === 249) yield; const a = rnd(0, 6.283), d = Math.sqrt(r()) * i.r * 1.08; place(pickOne(r, cover), i.x + Math.cos(a) * d, i.z + Math.sin(a) * d, rnd(.7, 1.35), .7, 1.2) }
    yield;
  }
  // small stones and grass at the edge of the road
  for (const { path, land, own } of M.routes) for (let i = 10, n = path.length; i < n - 6; i += 4) if (land[i] && own[i]) { if (i % 200 === 10) yield; const s = r() < .5 ? 1 : -1, dx = path[i + 1][0] - path[i][0], dz = path[i + 1][1] - path[i][1], l = Math.hypot(dx, dz) || 1, e = s * rnd(5.7, 7.2); place(pickOne(r, ['pebbles', 'grass', 'flowers', 'grass']), path[i][0] - dz / l * e, path[i][1] + dx / l * e, rnd(.7, 1.1), .7, 1.2) }
  // out at sea: boats, buoys and rocks, clear of the land, of each other and of every way across
  const lane = []; for (const { path } of M.routes) for (let i = 0; i < path.length; i += 4) lane.push(path[i]);
  for (let i = 0; i < 40 + isl.length * 1.5; i++) { if (i % 20 === 19) yield; const q = isl[r() * isl.length | 0], a = rnd(0, 6.283), d = q.r * 1.2 + rnd(10, 60), x = q.x + Math.cos(a) * d, z = q.z + Math.sin(a) * d, k = pickOne(r, ['boat', 'buoy', 'searock', 'searock', 'boat']), s = rnd(.8, 1.5), R = SPAN[k] * s;
    if (span(x, z, R + 2)[1] > -5 || !open(x, z, R + 1) || lane.some(p => Math.hypot(p[0] - x, p[1] - z) < R + 9) || M.decks.some(e => Math.hypot(e.x - x, e.z - z) < e.hl + R + 12)) continue; put(k, x, z, s); claim(x, z, R) }
}
const pickOne = (r, a) => a[r() * a.length | 0];

// ---------- the car ----------
// A springy box on four wheels. x right, y up, z back; it drives towards -z. It can only jump while it's touching the ground.
const G = 24, REST = .5, WR = .58, WX = 1.02, WY = -.3, WZ = 1.42, KS = 33, CS = 4.5;
const WHEELS = [[-WX, -WZ], [WX, -WZ], [-WX, WZ], [WX, WZ]];
const CORNERS = []; for (const x of [-.95, .95]) for (const y of [-.42, 1.02]) for (const z of [-2, 2]) CORNERS.push([x, y, z * (y > 0 ? .62 : 1)]);
// a jump is as high as ever, but gravity is lighter until the car lands, so it lasts longer and carries further
const FLOAT = .56;
export const JUMP = 10.2 * Math.sqrt(FLOAT), VMAX = 36, PULL = 5.4;
// how fast the car can go on each kind of ground. The extra push that gets it moving fades to nothing there, so it picks up sooner but never goes faster
const TOP = FEEL.map(f => { let a = 5, b = VMAX; for (let i = 0; i < 40; i++) { const v = (a + b) / 2; PULL * f[2] * (1 - Math.pow(v / VMAX, 2.4)) > v * f[1] * .25 + .00048 * v * v ? a = v : b = v } return a });
export function newCar(M) {
  const s = M.start, c = { x: s.x, y: s.y, z: s.z, vx: 0, vy: 0, vz: 0, wx: 0, wy: 0, wz: 0, qx: 0, qy: Math.sin(s.yaw / 2), qz: 0, qw: Math.cos(s.yaw / 2), steer: 0, t: 0, on: 4, touch: false, can: true, left: true, jt: -999, held: false, hop: false, gas0: 0, ask: 0, brk: 0, roof: 0, surf: 2, slip: 0, comp: [.13, .13, .13, .13], spin: 0, ev: 0, done: false, wet: false };
  return c;
}
export const EV = { jump: 1, land: 2, bump: 4, splash: 8, goal: 16 };
const hit = { y: 0, nx: 0, ny: 1, nz: 0, s: 0 };
function ground(M, x, y, z) {
  const fx = (x - M.x0) / STEP, fz = (z - M.z0) / STEP; hit.y = -9; hit.nx = hit.nz = 0; hit.ny = 1; hit.s = SAND;
  if (fx >= 0 && fz >= 0 && fx < M.NX - 1 && fz < M.NZ - 1) {
    const i = fx | 0, j = fz | 0, tx = fx - i, tz = fz - j, k = j * M.NX + i, a = M.H[k], b = M.H[k + 1], c = M.H[k + M.NX], d = M.H[k + M.NX + 1]; let gx, gz;
    if (tx + tz <= 1) { gx = b - a; gz = c - a; hit.y = a + gx * tx + gz * tz } else { gx = d - c; gz = d - b; hit.y = d - gx * (1 - tx) - gz * (1 - tz) }
    gx /= STEP; gz /= STEP; const l = 1 / Math.sqrt(gx * gx + gz * gz + 1); hit.nx = -gx * l; hit.ny = l; hit.nz = -gz * l; hit.s = M.SF[k + (tx > .5 ? 1 : 0) + (tz > .5 ? M.NX : 0)];
  }
  for (const d of M.decks) {
    const ax = x - d.x, az = z - d.z; if (ax > d.hl + 4 || ax < -d.hl - 4 || az > d.hl + 4 || az < -d.hl - 4) continue;
    if (d.c === undefined) { d.c = Math.cos(d.yaw); d.s = Math.sin(d.yaw); d.g = (d.y1 - d.y0) / (2 * d.hl) }
    const f = -(ax * d.s + az * d.c), s = ax * d.c - az * d.s; if (f > d.hl || f < -d.hl || s > d.hw || s < -d.hw) continue;
    const h = d.y0 + d.g * (f + d.hl); if (h > hit.y && y > h - .75) { const l = 1 / Math.sqrt(1 + d.g * d.g); hit.y = h; hit.nx = d.s * d.g * l; hit.ny = l; hit.nz = d.c * d.g * l; hit.s = WOOD }
  }
  return hit;
}
export const groundAt = (M, x, y, z) => ground(M, x, y, z);
const INV = [.8, .62, 1.15];   // how easily it turns about its own x, y and z
// inp: gas -1..1, steer -1 (left)..1, tilt -1..1, jump, slide (handbrake)
export function step(c, inp, M) {
  c.ev = 0; if (c.done || c.wet) return c;
  const dt = 1 / TPS, { qx, qy, qz, qw } = c;
  const m00 = 1 - 2 * (qy * qy + qz * qz), m01 = 2 * (qx * qy - qz * qw), m02 = 2 * (qx * qz + qy * qw), m10 = 2 * (qx * qy + qz * qw), m11 = 1 - 2 * (qx * qx + qz * qz), m12 = 2 * (qy * qz - qx * qw), m20 = 2 * (qx * qz - qy * qw), m21 = 2 * (qy * qz + qx * qw), m22 = 1 - 2 * (qx * qx + qy * qy);
  let ax = 0, ay = c.hop ? -G * FLOAT : -G, az = 0, tx = 0, ty = 0, tz = 0;
  const push = (px, py, pz, fx, fy, fz) => { ax += fx; ay += fy; az += fz; tx += py * fz - pz * fy; ty += pz * fx - px * fz; tz += px * fy - py * fx };
  const fwd = -(c.vx * m02 + c.vy * m12 + c.vz * m22), speed = Math.sqrt(c.vx * c.vx + c.vy * c.vy + c.vz * c.vz), was = c.on;
  c.steer += clamp(inp.steer - c.steer, -dt * 7, dt * 7);
  const lock = c.steer * (.56 / (1 + Math.abs(fwd) * .055)), cs = Math.cos(lock), sn = Math.sin(lock);
  c.brk = inp.gas < 0 ? Math.min(1, c.brk + dt * 6) : 0;   // the brakes bite over a moment, not all at once
  c.on = 0; c.touch = false; let slip = 0, ux0 = 0, uy0 = 0, uz0 = 0;
  for (let i = 0; i < 4; i++) {
    const w = WHEELS[i], px = m00 * w[0] + m01 * WY + m02 * w[1], py = m10 * w[0] + m11 * WY + m12 * w[1], pz = m20 * w[0] + m21 * WY + m22 * w[1]; c.comp[i] = 0; if (m11 < .15) continue;
    let l = REST + WR, g = null; for (let q = 0; q < 2; q++) { g = ground(M, c.x + px - m01 * l, c.y + py - m11 * (l - WR), c.z + pz - m21 * l); l = clamp((c.y + py - g.y) / m11, -.4, REST + WR + .4) }
    const comp = REST + WR - l; if (comp <= 0) continue;
    c.on++; c.comp[i] = Math.min(comp, REST + .1); c.surf = g.s; const feel = FEEL[g.s], { nx, ny, nz } = g; ux0 += nx; uy0 += ny; uz0 += nz;
    // where the tyre touches, and how that point moves
    const rx = px - m01 * l, ry = py - m11 * l, rz = pz - m21 * l, ux = c.vx + c.wy * rz - c.wz * ry, uy = c.vy + c.wz * rx - c.wx * rz, uz = c.vz + c.wx * ry - c.wy * rx, vn = ux * nx + uy * ny + uz * nz;
    let N = KS * comp - CS * vn * (vn > 0 ? 1.15 : .8) + (comp > .46 ? (comp - .46) * 130 : 0); if (N < 0) N = 0; if (N > 90) N = 90;
    push(px, py, pz, nx * N, ny * N, nz * N);
    // forwards and sideways along the ground
    let hx = -m02, hy = -m12, hz = -m22; if (i < 2) { const X = m00 * sn, Y = m10 * sn, Z = m20 * sn; hx = hx * cs + X; hy = hy * cs + Y; hz = hz * cs + Z }
    const dn = hx * nx + hy * ny + hz * nz; hx -= dn * nx; hy -= dn * ny; hz -= dn * nz; const hl = Math.sqrt(hx * hx + hy * hy + hz * hz) || 1; hx /= hl; hy /= hl; hz /= hl;
    const sx = hy * nz - hz * ny, sy = hz * nx - hx * nz, sz = hx * ny - hy * nx, vf = ux * hx + uy * hy + uz * hz, vs = ux * sx + uy * sy + uz * sz;
    const load = Math.min(N, 13), rear = i > 1, grip = feel[0] * (rear ? (inp.slide ? .42 : 2.7) : inp.slide ? 1.62 : 2.5) * load;
    let fs = -vs * (inp.slide ? 6.5 : 13); if (fs > grip) { slip += 1; fs = grip } else if (fs < -grip) { slip += 1; fs = -grip }
    let ff = -vf * feel[1] * (inp.gas ? .25 : .15);
    if (inp.gas > 0) ff += vf < -1 ? 9 : PULL * feel[2] * inp.gas * (Math.max(0, 1 - Math.pow(Math.max(0, vf) / VMAX, 2.4)) + .9 * Math.max(0, 1 - (vf / TOP[g.s]) ** 2)); else if (inp.gas < 0) ff += vf > 1.5 ? -4.8 * Math.min(1, feel[0] + .15) * c.brk : -3.4 * Math.max(0, 1 + vf / 13); else ff -= vf * .036;
    if (inp.slide && rear) ff -= clamp(vf, -1, 1) * 2.2 * feel[0];
    // held up near the middle of the car, so quick turns lean it instead of rolling it over
    const ky = -.12; push(px - m01 * l * .1, ky, pz - m21 * l * .1, sx * fs + hx * ff, sy * fs + hy * ff, sz * fs + hz * ff);
  }
  c.slip = slip / 4;
  if (c.on > 1) { // help the nose go where it's steered. Normally it turns only as fast as the tyres can follow, so the car grips; a slide lets it swing further
    const most = inp.slide ? 3.1 / (1 + Math.max(0, speed - 14) * .018) : Math.min(2.35, 46 * Math.min(1, FEEL[c.surf][0]) / Math.max(8, speed)), want = -c.steer * clamp(fwd / 7, -1, 1) * most, have = c.wx * m01 + c.wy * m11 + c.wz * m21, a = (want - have) * (inp.slide ? 5 : 6.5) * Math.min(1, FEEL[c.surf][0] + .25); tx += m01 * a; ty += m11 * a; tz += m21 * a;
    if (speed > 8) ay -= Math.min(5, speed * .12) * m11;   // pressed to the ground at speed
  }
  // hard to tip: with wheels down, the car is pulled flat to the ground under it, harder the fewer wheels are holding it
  if (c.on) { const l = Math.sqrt(ux0 * ux0 + uy0 * uy0 + uz0 * uz0) || 1, x = ux0 / l, y = uy0 / l, z = uz0 / l, cx = m11 * z - m21 * y, cy = m21 * x - m01 * z, cz = m01 * y - m11 * x, r = cx * m02 + cy * m12 + cz * m22, k = c.on < 3 ? 48 : 28, wr = (c.wx * m02 + c.wy * m12 + c.wz * m22) * 5; tx += m02 * (r * k - wr); ty += m12 * (r * k - wr); tz += m22 * (r * k - wr) }
  // body against the ground: bumper, roof and corners
  let imp = 0;
  for (const p of CORNERS) {
    const px = m00 * p[0] + m01 * p[1] + m02 * p[2], py = m10 * p[0] + m11 * p[1] + m12 * p[2], pz = m20 * p[0] + m21 * p[1] + m22 * p[2], g = ground(M, c.x + px, c.y + py + .3, c.z + pz), pen = (g.y - c.y - py) * g.ny; if (pen <= 0) continue;
    c.touch = true; const ux = c.vx + c.wy * pz - c.wz * py, uy = c.vy + c.wz * px - c.wx * pz, uz = c.vz + c.wx * py - c.wy * px, { nx, ny, nz } = g, vn = ux * nx + uy * ny + uz * nz; if (-vn > imp) imp = -vn;
    const N = Math.max(0, Math.min(pen, .5) * 200 - vn * (vn > 0 ? 22 : 13)), tX = ux - vn * nx, tY = uy - vn * ny, tZ = uz - vn * nz, tl = Math.sqrt(tX * tX + tY * tY + tZ * tZ) || 1, f = Math.min(N * .2, tl * 5) / tl; push(px, py, pz, nx * N - tX * f, ny * N - tY * f, nz * N - tZ * f);
  }
  if (c.on) c.touch = true;
  // wheels down: soak up leftover rocking and rolling, so a landing settles instead of bucking
  if (c.on) { const sp = c.wx * m01 + c.wy * m11 + c.wz * m21, k = c.on * .85; tx -= (c.wx - sp * m01) * k; ty -= (c.wy - sp * m11) * k; tz -= (c.wz - sp * m21) * k }
  // it can jump only while a wheel or the body is on the ground, and has to have left the ground since the last jump
  if (!c.touch) c.left = true; else if (c.left) c.hop = false; c.can = c.touch && (c.left || c.t - c.jt > TPS * .3);
  if (c.on) c.gas0 = inp.gas;
  if (inp.jump && !c.held) c.ask = TPS * .1; c.held = !!inp.jump;   // pressed a moment before landing still counts
  if (!c.on) { // in the air: Q and E tilt, steering turns, and it slowly levels itself.
    // W tips the nose down and S lifts it, once pressed in the air: gas still held from the ground only nudges it, so a normal jump stays flat
    if (inp.gas !== c.gas0) c.gas0 = 2; const tip = c.gas0 === 2 ? inp.gas : 0
    const T = inp.tilt * 11, Y = -c.steer * 3.2, Pp = -(tip ? tip * 9 : inp.gas * .8); tx += m02 * -T + m01 * Y + m00 * Pp; ty += m12 * -T + m11 * Y + m10 * Pp; tz += m22 * -T + m21 * Y + m20 * Pp;
    const lv = inp.tilt || tip ? 0 : 8; tx += m21 * lv * -1; tz += m01 * lv;
    const dr = 1.9; tx -= c.wx * dr; ty -= c.wy * dr; tz -= c.wz * dr;
  }
  if (c.ask > 0) { c.ask--; if (c.can) { c.vx += m01 * JUMP * .25; c.vy = Math.max(c.vy, 0) * .5 + JUMP; c.vz += m21 * JUMP * .25; c.can = false; c.left = false; c.hop = true; c.ask = 0; c.jt = c.t; c.ev |= EV.jump } }
  // turn it: torque in the car's own directions, then back to the world
  const bx = (m00 * tx + m10 * ty + m20 * tz) * INV[0], by = (m01 * tx + m11 * ty + m21 * tz) * INV[1], bz = (m02 * tx + m12 * ty + m22 * tz) * INV[2];
  c.wx += (m00 * bx + m01 * by + m02 * bz) * dt; c.wy += (m10 * bx + m11 * by + m12 * bz) * dt; c.wz += (m20 * bx + m21 * by + m22 * bz) * dt;
  const wl = Math.sqrt(c.wx * c.wx + c.wy * c.wy + c.wz * c.wz); if (wl > 9) { const k = 9 / wl; c.wx *= k; c.wy *= k; c.wz *= k }
  c.vx += ax * dt; c.vy += ay * dt; c.vz += az * dt; const ad = 1 - .0016 * speed * dt * 1.2; c.vx *= ad; c.vz *= ad;
  c.x += c.vx * dt; c.y += c.vy * dt; c.z += c.vz * dt;
  // trees, rocks and houses: the car is three balls in a row
  const list = M.bins.get(Math.floor(c.x / 12) * 4096 + Math.floor(c.z / 12));
  if (list) for (const o of list) { if (c.y - .55 > o.top) continue; for (let q = -1; q <= 1; q++) {
    const cx = c.x + m02 * q * 1.15, cz = c.z + m22 * q * 1.15; let nx, nz, d;
    if (o.box) { const lx = cx - o.x, lz = cz - o.z, u = lx * o.c - lz * o.s, v = lx * o.s + lz * o.c, cu = clamp(u, -o.hw, o.hw), cv = clamp(v, -o.hd, o.hd); let du = u - cu, dv = v - cv; d = Math.hypot(du, dv);
      if (d > 1) continue; if (d < 1e-6) { const eu = o.hw - Math.abs(u), ev = o.hd - Math.abs(v); if (eu < ev) { du = Math.sign(u) || 1; dv = 0; d = -eu } else { du = 0; dv = Math.sign(v) || 1; d = -ev } } else { du /= d; dv /= d } nx = du * o.c + dv * o.s; nz = -du * o.s + dv * o.c; d = 1 - d }
    else { nx = cx - o.x; nz = cz - o.z; const l = Math.hypot(nx, nz) || 1e-6; d = 1 + o.r - l; if (d <= 0) continue; nx /= l; nz /= l }
    c.x += nx * d; c.z += nz * d; const vn = c.vx * nx + c.vz * nz; if (vn < 0) { c.vx -= nx * vn * 1.15; c.vz -= nz * vn * 1.15; c.wy += (nx * m22 - nz * m02) * q * vn * -.06; if (-vn > imp) imp = -vn }
  } }
  if (imp > 5) c.ev |= EV.bump;
  // turn by the spin
  const hx = c.wx * dt * .5, hy = c.wy * dt * .5, hz = c.wz * dt * .5; let nX = qx + hx * qw + hy * qz - hz * qy, nY = qy + hy * qw + hz * qx - hx * qz, nZ = qz + hz * qw + hx * qy - hy * qx, nW = qw - hx * qx - hy * qy - hz * qz; const ql = 1 / Math.sqrt(nX * nX + nY * nY + nZ * nZ + nW * nW);
  c.qx = nX * ql; c.qy = nY * ql; c.qz = nZ * ql; c.qw = nW * ql;
  // stuck on its roof or side: it rolls back onto its wheels
  if (c.touch && !c.on && speed < 4) { if (++c.roof > TPS * .7) { const yaw = Math.atan2(m02, m22); c.qx = c.qz = 0; c.qy = Math.sin(yaw / 2); c.qw = Math.cos(yaw / 2); c.y += 1.3; c.wx = c.wy = c.wz = 0; c.vy = 2; c.roof = 0 } } else c.roof = 0;
  if (!was && c.on) c.ev |= EV.land;
  c.spin += fwd * dt / WR; c.t++;
  if (c.y < .25 && height(M, c.x, c.z) < .6) { c.wet = true; c.ev |= EV.splash }
  const gx = c.x - M.goal.x, gz = c.z - M.goal.z; if (gx * gx + gz * gz < GOAL_R * GOAL_R && c.y < M.goal.y + 9) { c.done = true; c.ev |= EV.goal }
  return c;
}

// ---------- Inky at the wheel: follows the road, to prove a map can be finished and to give everyone a ghost to race ----------
// styles: [how far ahead it looks, how fast it takes corners, how late it jumps]
const STYLES = [[.32, 15, .07], [.24, 10, .05], [.4, 12, .1], [.2, 7, .03], [.28, 20, .12], [.34, 6, .07]];
export function driver(M, R = M.routes[0], [AHEAD, CORNER, EARLY] = STYLES[0]) {
  const { path, land } = R, n = path.length; let at = 0;
  const jumps = R.gaps.filter(g => g.how !== 'bridge'), cur = new Float32Array(n), top = new Float32Array(n);
  for (let i = 6; i < n - 6; i++) { const a = Math.atan2(path[i][0] - path[i - 6][0], path[i][1] - path[i - 6][1]), b = Math.atan2(path[i + 6][0] - path[i][0], path[i + 6][1] - path[i][1]); let d = Math.abs(a - b); if (d > Math.PI) d = 2 * Math.PI - d; cur[i] = d / 9; if (land[i - 6] && land[i + 6]) top[i] = Math.max(0, (2 * R.py[i] - R.py[i - 6] - R.py[i + 6]) / 81) }
  return c => {
    let best = 1e9; for (let i = Math.max(0, at - 5); i < Math.min(n, at + 40); i++) { const d = Math.hypot(path[i][0] - c.x, path[i][1] - c.z); if (d < best) { best = d; at = i } }
    const v = Math.hypot(c.vx, c.vz), look = Math.min(n - 1, at + Math.round((6 + v * AHEAD) / 1.5)), dx = path[look][0] - c.x, dz = path[look][1] - c.z, fx = -2 * (c.qx * c.qz + c.qy * c.qw), fz = -(1 - 2 * (c.qx * c.qx + c.qy * c.qy));
    let a = Math.atan2(dx, dz) - Math.atan2(fx, fz); while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI;
    let want = 40; for (let i = at; i < Math.min(n, at + 34); i++) { const k = cur[i], h = top[i]; if (h > .004) want = Math.min(want, Math.sqrt(24 / (h + k * 1.5) + Math.max(0, i - at - 2) * 1.5 * 14)); if (k > .004) want = Math.min(want, Math.sqrt(CORNER / k + Math.max(0, i - at - 4) * 1.5 * 16)) }
    let jump = false; const j = jumps.find(g => g.to > at); if (j) { const d = (j.from - at) * 1.5; if (d < 30 && at <= j.from + 1) want = Math.max(want, 17); if (d <= Math.max(1.5, v * EARLY) && at >= j.from - 4 && c.on) jump = true }
    return { gas: !c.on ? 0 : v < want - 1 ? 1 : v > want + 3 ? -1 : .3, steer: clamp(-a * 2.6, -1, 1), tilt: 0, jump, slide: false };
  };
}
// a generator too: Inky's drive is worked out a little at a time
export function* driving(M, R = M.routes[0], max = TPS * 200, styles = STYLES.length) { let r; for (const st of STYLES.slice(0, styles)) { const c = newCar(M), d = driver(M, R, st), log = []; while (!c.done && !c.wet && c.t < max) { if (c.t % GHOST_EVERY === 0) snap(c, log); step(c, d(c), M); if (c.t % 240 === 0) yield } snap(c, log); r = { t: c.t, done: c.done, wet: c.wet, x: c.x, z: c.z, ghost: log }; if (c.done) break } return r }
export function drive(M, R, max) { const g = driving(M, R, max); let q; do q = g.next(); while (!q.done); return q.value }

// ---------- ghosts: x, y, z and the way it's turned, five small numbers a snapshot ----------
export function snap(c, log) { const s = c.qw < 0 ? -1 : 1, b = v => Math.round(v * s * 127) & 255; log.push(clamp(Math.round(c.x * 16), -32767, 32767), clamp(Math.round(c.y * 64), -32767, 32767), clamp(Math.round(c.z * 16), -32767, 32767), (b(c.qx) | b(c.qy) << 8) << 16 >> 16, (b(c.qz) | b(c.qw) << 8) << 16 >> 16) }
// is this ghost a drive that could have happened? It starts at the start, ends at the goal, and never moves faster than a car can
export function plausible(g, t, goal) {
  const n = g.length / 5; if (n !== Math.floor(n) || Math.abs(n - (Math.floor((t - 1) / GHOST_EVERY) + 2)) > 1 || n < 20) return false;
  if (Math.hypot(g[0], g[2]) / 16 > 2) return false; const e = (n - 1) * 5; if (Math.hypot(g[e] / 16 - goal.x, g[e + 2] / 16 - goal.z) > GOAL_R + 1.5) return false;
  for (let i = 5; i < g.length; i += 5) if (Math.hypot(g[i] - g[i - 5], g[i + 2] - g[i - 3]) / 16 > 6.2 || g[i + 1] < -64 * 4 || g[i + 1] > 64 * 260) return false;
  return true;
}

// ---------- which version of a day's map is used: worked out beforehand by tools/hopper-days.mjs, so every map is known to be finishable ----------
// each day is [version digit][Inky's time in tenths of a second, 3 characters, base 36]
export const DAY0 = '2026-12-21';
export const DAYS = '20iw00mg10je00hp00ev00if70kb20dq00py00dy10h830po30qu20t310m800ec10gd00l220ec10km00f140l000p120k160hj20qb20f810j620g400dd00hc70pz20em80fw00fo10fd20omd0e4109p00is20sv20xi20hy10nw10gu00oq00e320eg00gc20cc20cg00e600fx00p710fm10l540ud60hq00lz20df00a920lv10s050b420gq20fc20du00om10ec30m810da70e630df00dx10dx00l540ik00ie90nq20gq60md30nd50jb00bn20pp30jr00al50ga10jz30lq10lq00ia00ba70hm10gl30dd10m700cf00l200cw60d160aa20ja00ld20vc10vr00jl10eq00lq00cz30wa00bz00ex10o900hc00m410jz00en00fh30xy20na00ke00hl00ff10d140h200b930le00nf20f220b200gu00lq20e220dr80h1009h30np10e700v520p800gf10cs20kb70ea20qm10orb0fp20n730jc10cl00oq30iu20gl20n300lk00mu00gb20m700dx00ej90jn30ei20tp10dg50gh20pu00rt60cl00vw00vk30qo30l910c540ed70hkb0hb10bja0io00m220s000c300lm20dw00de00p540gv00nc10rv00dd20ia20d310l800f610fz10i600ji10p800od20jn00lv50q800rq20l400cd60r710dq00dv50eo10f640us10ht60ty00p610bm00lg10qu00em00m5c0hd70it50j450jv10ku00lg10qu20fh40oh10ms30nv00b410fy30d640nc90em30f700gm30sl00c760ok10cg20hz60nk20jm00di00mg20ny20td30nl00hg10ot00eb20moe0jt00on40bt10ta50f000c630btf0jr40gx00aj00ky30r750ke00kh00ia30uo20f770q810lk30jd40hu00b230kf00i210qt00pe50bo00g910j830bl90f860ge00lx00jw00fg50mn90n300nm00tn00df10g110mk00w660pk00tb40ij00bt20ph10nr10hr00m700mm00qv40d900d920th50hs00do00gv00bm30if00d760lo60ek00iz40wb10ls60gx20c600l110n830df10nq00ge40fog0om10np50f730m860gj50hh30b210dx40a700by00rj00dh00eq00rs00r660ly10nd00fz00g520fsf0qx00gw00ni90ld10r520ql00na00il40e410eg30r900gt30hr00j010td60o230kn10g320dk00b810jw10mb10ln20lz00oj80mb80qv10mx10ni10mf00mn20au50in10fx00sa20fj00dr00j100bv60qb30bn10nu20gt00ed10fe10cf20kx10ax50pz10qu70jm00lp10lq00fic0ne20ik10a600bs10nz00bk30m210j010fa00bd70ku10b010cp10er00cv10g020il00dl20nj30m700dx00cw30k900d340ew20e000e810hi00dv20j800n300js00vf30bk00lq00sh00pv00cn30i220ty00mh20ta30l050gn00n700i500mg20kt10an00hl30n810e200wb10v320ci00h210iw20i310in60js10bj40ug30d660ne10ca10c060e940kn00ti00iw40me00jy00mu00rg00ba00qe10ab20w920g100eu00qt20n110kw70pf20l060fl20n420lk10m900lp00tk10h930bq20vg20g110pc20s700ff00dc10uh30pl00j500cp00s810g130b800bc20hh20mp70h410ct30ch30rd10pp00mx60vz00hg00ry00e610mf20n920n160tq30dw10np50o700dr20ds40f220rq00bb20l710bs30oq00pr10qq40je00m330f620l640oo10m800i510c910op00cq10g000l300ef20ht10nl20ka20pm00lx00qf00g140f430or00gm10jj50qv30k840fo50ez00bm10s710dc00dl00e020jc00kw30cd00fs20cx00pr20fm10im10nc10cs00jn70h800wj20q400hl00lm40if00oi10fo40jv70ho30jb10bw00fa30mj70ay30g010j030gx00lm50r120lt50i100kz00ew10kb00cm40nr20hr60la10lh20ko10c500do70n300jt70dn00tq20gt00nf40e320nx50qp90lf50m180cr00j050c120qh00g160g110fz30is40t130c720ao10ie20l600f810nn20id10ju20eh00j500ie20fj10l510av10o1a0cd20ds10ox40ll20ln10cv00lr10py10fw50rk30n100gb10eb20je40er10kq80se10cv30l420hq00lh00f200k900fr00t900eu10s980f200bc00bi10gq20gq10cy20ee10nk10m330fm30p110qs30oj10fu10hb30cv40ea00qp00by20m630pe00lp10h160do10de10jl00j900he30ks10hq20rx10eb00oa70np10h800sc20az10g450j420q500jz00il80eb00eh40cd00t800kf20f200i820rx10gn00dp20ps10kt30dv20c600cq10sy00on30ia00d460ec00pu00fi10eq20fz00oe40eb10df10ll00d100j000mg30lx30uq00e730hb10ji00v700ie00mr10pya0rp00gx00ee00bg20gn10nw00n000f200d860eo10kob0rq50ca00jx70qz00lc00k010g400em30k710et40gi00e1309u10gv10c810iw10dt10pj20gb70qe20fp00li40kg70gl00kb50dz00bz10fm00n000dm10pb10fc90dfb0ju10hx40kd40dk40n500bm00bg00pi10hr00cv409t10hp60h010jf40ore0lq20gn00pv10hz00cq10ma20n600s130eo00s660el10ex80ch30bu50c230m610o010hk30f860c2g0kk30jg30g360mt30is10et10hp30jv40js10hg10bw00r800fv20i750nz00f020ea20b030eq00c800b620by00g710iq70i710gv30co00v000ic00bt00v700n210j410cy20k900lo10pr00k210jh00f800b950ex30fg30mp00gn80f400qu20by10bx10hx50g410gs00jr10sw10nz00ng00o900gm10io00ew20he30l000nl50dw20lo50ei00ce00jb20iy70p800c210nq30la20fg20fh30fw00fn00dc00el20l600k910gx10nj10esb0kz00hc00gz10nj00ik00lg30bg10i500du20cf20q430ef00ju20oh40f710g400li00bl00dd90tu10hz20ef60eq00tu00fj00rl30jc10qf40gfc0nb00eq30p600w120j940eq00li00o820f620c100g300na00nf10fz10ln40c500nhc0bn40l320i710al60ml10ij10j110es10kh10ke90ko10to00uc10ck30el00j220tc20qv00if00kq00dr40rl00jh10gm10cm00dvc0lh00e620ac20d210kf10p110bq10ef20al00jf00kp30g820cx00d610ma20g810cl40cl00p800m300i400mj10e440lo00v000ay40j800nf60gt10gm50er30os10k830jd00bt20fb40l000ci00g710kh00bg70pm20cv20tr30ap00e100ni40ih10ee20hb50r700sd50c110h820g120cc10mt10m370ig10f950pb00sn00d170d400j430f630ge20bu00ky00q600hc30kk30it50nq20ek10bl00g410bv00cg30jig0kv00a400wi00cq10lr80ha10i160ry20b950bb00c500nf00e700mi30jt30mi10cs20k340md50j700o000k410hb50jl50eq00cr20as10l700h210l950ia20gz10m200p200je10ou00dy40j380nz00gs10bb00aq40h760h310hq10ap00fq00m500qj20ba10fn00ek30l230ql50ec00jr10ci00il20kw20an10l410l510bt00hca0l0a0sw00t400f700e900hs10k800bn20gz30i830ek50c700mb30fg00is00py10mt00dv10i820k200c940ri30nh00d120dv20la20gs50v800h900d110mz10ln20mp00n010hs10di10dg00rt10cy10iu00ej40oq00s270hs00qa10df30e500rx10lu00eu00bm30ma10ea00dx50m000c700oa10lr20jg00e800ea30fp00pk40kf20ng10o310t620gy10cx40v020cg40of00jm00ax00ju30gf00k310j960u8108y10po20by00he00n200ka00k830n000ht00fb20nb40g700cf10f500n310nn30ec10j450nq90s920mq00bl20dn10vd50ll30f930hd20ei50lv00ew20km20az40v440f900sb00ni10g360aq10op40eq30nb10d500jp10ax50hr10c700l310bi00f990cj00kd60mp30cs40ef20rc20hr10n500k120qe60rn20mg70l820cg00bb10mu30l300d020jx10f810kn50ls00cp20mp30di00o700j320i740ha20ce00sz00ib20us40di50gv00ha10d500oo10i010op10n0a0vk00hm40q560iu60ih00kl00ip30ba20cj30ho10dka0cb00j230ky10qk10j940nl70gn20lp30th10nc50ja10kl20ek00dr10hd30a420de10c020c930em20du00h540or10co60bc40k0c0jx00h700ap30p320lc20eo10kz30dr00k720ky10sx00e710f010jg30e550lz00w210c690cd20ff10ig20l900dg20mt00cx00or10d600ct10t450et00j120g870pj00iw10fw20n460p300g640gf00d600d910d550d200ix80f410gs10nc10bq30ra10ct10a920m130c410kk00eo00c200rb20d400jn20ln00kd10gq10t400ma30om50l730du00f600aw00bi10e330dr20er10q010pz00g420ep00i500az00c630e570d010nf50ib00tn00d110bc20mp10km10bz60ln70k940bv70v100g940jj10e300dv10ex00os40qj30qf00pq10rc00pc10g500up00u700h900h020ie00cn30jd20o800bf00lz50jw00fm40l720i400ke50o630au10n100jf20ia80m670np10f100d110br20qz10h300ea00py30eu20d510ll00mw30dl00ia20kp20f000sk00j810i150fd10k900bb00hn30h780so00re40gb10lm10ie20wv00hu00dm20eg10gx40ip20l450db40h340nq00m400a110ec20ci30is30hs00en10ca00kl50ju40jy10dq00i500k320lp40of20rf00ds00o810h700et00f920m330ki00bf30km00p040bu00o600nh20em20l400j400h900fz00jk20dc00hb60br00ko20cy40e730nf10atd0d720bu10m420gka0ri10iz10tn10mn50ca20ld00mg50w310q030fh00f710ox20d820p560f650e300h610ga00ay10g840w100w700p000hc30w000c750c110e800nu10it10oy10e800nm10nz00wn10t900ar30ll00e090qp20hh00c610lq60pj40ja40iz90mv50j530au60hg00cn00f260mb00nnc0ka20e510mn50lr40ib00oc00mm90ju10kf00cm10uj10ll00m530i890di00f530h420et10on40e720ez10fb00fp00v620kv50id10bq50hc00la20lbe0tg20g700fx20hv10j260tr00h700bt20is10ga60i330e600if50dw40hh10it90p700jc50e120o110f080fb30px00nz00qv30gl10kf10hq00j120ey00dc70gq20pb60az00kb00c160dj00f820jv40kz30hy10tn40vd00jp10d010ly00cg00lx20ar10fm30gl60ff10de10oh00kp00ca00g430ef20bm10f700dj00m700jt20o280nv00fb10b730az60x700ld10ua30h700lz00bk10nl00mx00fd10ew10a210kb00je00ph00ck10op30jd40dh20b600oe10dt60j020g830jg00fo00mq00k420g300ga00ks40gq10gn00m080lae0e120r110iw10qi00r450cc00t620iy40ck10si20ea20od10n820jf00ku40s630gz00ke60ma30px80s500da00mbc0km00lb00c030b960h100m310j550o810dw10ow10aa30gi50wq20kh00jq40tl60hd00te10h010n400m950l520ge00h0b0vz00ld00ej10c820cy00hp40i230df00rf20c570iu00h110r720o100ip10ks20dm20nf20sp10cd10cf00q510rb00gf10h900gf00el50cg10le30by00o160cf40dv00l600iw';
export function dayInfo(day) { const i = Math.round((Date.parse(day) - Date.parse(DAY0)) / 864e5) * 4, s = i >= 0 ? DAYS.slice(i, i + 4) : ''; return s ? { variant: parseInt(s[0], 36), par: parseInt(s.slice(1), 36) / 10 } : { variant: 0, par: 0 } }
// ---------- numbered maps, for random mode and parties. Any number makes a map; the ones below are known to be finishable (one character each) ----------
export const POOL = { e: '0010000010000000000000000010000100000000001000010100200000001100000001000020100000000000000000000000000000100000000000001000001000000000000000000100000021000004010000100000000000000000000200000020000000020101001100000000000000000001001000000000100000000000001000000100000001001000001010100001000000000000010000010000000000000000000000000000000000001012000100000000010000000000100001000001100010000000', n: '015a02001091120100020011023000033030525221121710407301123331520800010032070051812014340210116004317001203022121120600001111d2000202630002220b25001021205060703035101d12065112133500500323400210320001001319023022411111751357a0221700200401400223101000413190122400912114020330440230007046001070350190001021520120023130900001135040010001240204511011041444113031111203301203033132152003050018042011302010200', h: '41142e704410362312b2611041152210514102x0c39201006o857091412e020143306239048102610311b2538460b3763222652027983j410400j010d340622a82189642e100245k264100ih0634111f642555307133270061204461303i9dhd365413150399000a10434032420171035b34010472bb341a76225422aa10a360260016116r623300721160a95417dg880426730fc212001920d101b5q010334522131335c313121b727693605a43043102201944372c22270h077342j731b33b2b0025102501u830', x: '0010100000010000001000110000100010000000000012000000021000000001000101200000000100010011020000000120000000000102000100001111000000000100010000000000100000000200000000010000001010000000000010000000000102000000000000100000000001000000000010200000000001000100000000000000001100000011000000100000000100100001000001010000001000101120210000110100000000100000110000000000010100000000000110100000100000000000', p: '0010000000201100110000000100100000011002000012021111130010030200000000100000000010000000011010100120000000001120001002000100000300001010000111000200000103111000000010001001002100020200000000000200001010100000001100000000001100001012000000010100000002201000010030000001101203011100100110001101000001111002301000301210210000000000140300000101020110100010301201002313000111101001000000100001101010010000' };
// a '_' in the pool is a place where no clean map was found: the next one is used instead
export const mapNo = (level, k, v = parseInt(POOL[level][k], 36)) => v !== v ? mapNo(level, (k + 1) % POOL[level].length) : hashStr('hopper-map:' + level + k) % 27000000 * 36 + v;
export const anyMap = (level, x) => mapNo(level, Math.min(POOL[level].length - 1, Math.floor(x * POOL[level].length)));
// the score of every map in the pool, two characters each, so a map can be picked by its score: one of the 20 closest to what was asked for
export const SCORES = { e: '0b2j2i0h12232d061y1z060f1i0j13170u1m1j231k0i0d0f2s1a2i1p0a1o1d0k291g2n2i13170i1m1k1k110j1g0i2k2i0h1p060t1i110u1c2j2o0l261l1f29071z180z210x0p0m2b070q0k141l0s092i1a271k0l0a152e28071a281w0y0n1d2i0i1v2e051x1w1r0k0p0x281r28231x2j0k2r0w2h081r250506092m1p1m12151c1u2b2r2m2i251o2q2e1e0n2m192h1t0t0v1d17161g292s091v0q242n211b0a0r0q28092j0f0z1a2k1y24090q1q0y061v1i051d0k1e0r251i2m0z1y2i2c1j0z080i121v2d1m092j1z0u0l1c2j2s0c0r2j2f0p2k0q210s0k0m1d1115241810101t281j19011a160x0n0c0h1n1m1i1j0v1u2m1v0f1j1v0z1r2b0x132a0a2o10212o1q1x1e16090f0s1y1q0x1j24102617091p1p130v1r24271d230i22182i0l1y2j062n0k0h2b2q2f1w0a1e291n0j270h1o0s0p2f232a2j010r1p200i1h2b020r2j2606120u1a1b1l1y0c280n09131o0z1r0d202m0l1v150a1u2k0e0813060l0t0b270e2d2j1z0x1p0g0g2f082a2e0z1d1929071e0l29211v2e0r081h0w2g2m090e1m0q0h0y1x2l1o1b091a2k1725082f0n', n: '200d1h090m1s0i2g131n260m1j27091k1y0x1a16230f2b2811031f1j291u1i1n2i2k1606140u0i251z152i0n2j090q2l0g1d0h1h0g0n16251r0l220z0g252e201a170m131t0z1o071s0q1g0i0u0c0n1e0u212m1q1u19060t1x100p070o282423242o1o122d0j0k0a150v0u2c2i2k1r120p2s0w0v210p0r2j0z2h2g2k0x1d2b130e111m2g2d1m1p1u172c2f1p2o1f0r12182e1y0n100n1y0a1705162a1q061q292g1r1l0a0o2i0e2k1e2e1c1h2h091r0d1a0j2e0a1211080d1a1l0x2o0v0f0f291b06091k271b232d0a0n0d2k200a2208150n20101m2i1f170m1b2b232q13252l1w09010p1q1y141d0s0m0f1g1u06091k2j2k1k102n1w1e2k221x1a241j1v2h180f1e161l1n1n0n1r1e23290g262e0b1n1i1p0825160p0s250x2o0h1k1u1j2m19061e2j1w2l221p2j0a0o0c1f091y1j0e1a29090i2j0g082k0t2e28082h292j0t1g0g1z2i0a22091b261l2j251p08120d0i1306122c0h0z05280r1u23180i291v0g070f1b060q1f1w2n0z0p200e2s1w091b131o2m102h2m2h1p0b140v2c0n2i18281q0d2k0w0l0n082c0m2m1w03122j1u', h: '2d0i23270k0c182l0o101f2f041f0h2q211u211a0l0b061m1u081z2i1f0p04212h0d2j0z211u1x0o1x261t2b1q0u1r1w0k0h0a12170n0v2r0n031e2008131s011x0c241u0q2r120c081y2j2g150o1p212j1u281s1l0u191a1s2s222k2i1k1f1a0e2a1l2l2b2o0x2a1r0f2l0j09152l0i2o230g0r0x1e1e2m1808100e180a0i0n2f1d0w1w070b1d121r2f1i0s2g1g180v2d1j0u1n260u15111y0a28072h1k1t0i1t101o1j1z1d0h1d052h251d1i292b0k282d24151s1o0y0h0m0k1n1l292e1h2o182o1g0d0r0108230809081o1l042k270w151q2o111v2o0d2m0m061f0h1t091e291p1g2b0q08161q0h182i0e1a291z11010m192i1s1w14290b12100o1h1l1x0d2n0a0g2k0m0q1h2316081z2j042c041m14220q0t0w0s1p0h0r2r0c2c1l1c0v202n0x2l0w0k132a1m2l1x1b0q202l2a0u120x231f1m182j1t0k0f1a2r1e1n2c1l1o2k28102i1l1j0i2g0p141i0e091b0x29262r2b082426161q2c231o0q271t08151009110o0e0n0s1i0x262024290y2b040f182i200m1m1324030o050m180n20090e2l0p0911082c2k160a062a0t0h28', x: '241z1a1e07280c2b13111u0v1414081a2e282k260e1n1q2c12212n2j270a2e0a0u2i091b0g2i2g282d19091e0v20171h1o1l080a1j0x1c120p0k0k0v1n17250c0q2j1a1y1f1g2j1d2h0p2d0u231s1v2n0v1j1t2i2l1x1s2r0p1u0g200e1v0i2m1o0w1p0x240w0z2k292m20021n1f08200i112j172c282h0j0n171w0o0t1q28200q0n0g052i1j030y1u1f23291o2i2b082j0j1w1j290g1l1h220n0i2q0o0g09132g0q0z0717081d2k0u01201y0v1y2h1m0k1l2j1r0n1h2f22260x090d1h2h1l031l101p1l2d0l1s1t0p081o110a1u221f2j2h0i1e1y100o24210o0h07280s1e2e1i2l0r2g1c1m2j150y2k0d1p111t0c2214142i22091s2m1d2m15052j1y0c1s2m0k1f060q022a1w0t2a121p14290i0n030r0t211y040n071c0b2i0k0b2m020q122c1707080f2g03090c090z0o0e151620241x112l0s1o111j240p122i041v1q0k2i072i1f090p180i1y1z2j0v261a19282k10252d090j1i0n2g0k1t05112e2s260r0y0g0w1l170d0s1r0w0k261q1n0l2i0v0s1n171b1o1o020i0b20092c1y1z1z1x2e0s16171o2l0z181m141o1h0n142n', p: '1a2n1p092l030h1b091w2i0z2j1b121o2k0w0c2n0i1p2b0y0d0f201q181i162009220418181e0y2k0a21280s152s1613261n280w0u170k0g090710060s1e01122a1w0m1k2l0s2i0e0n1h2j271y260m0q1h0s20050g11110e12060r1m0o19172j0a0w2h090l2120061h0a2d1826140s0n0l130g2i0y1g0h0w0g192o032m0x271n0v09132j2j2d1i151t01171l1n1k2d0k0e1v0i2h110g0y291r1o0u091008092m20181f0p2e1x0f2g0f13171z220h2l0y0a270g1l1g2j0l211q2h190o2a2b0v090h1o0o181f1e280d111w2m072o0r1q1n072b220h03201m1d0f1u0b0a1e0a0w2k0v17090a0m2k112i1v0g240o0c09081s1g171f1r1n0w1r0i1c0x2q2925260r1b0g18090m2d2f2p150l252m1m1x060m1n1h1k1s0w1j0l0x2n271v2d072f0l0r0q2g2j2a2m2028090l280s2911222f1u1v2e0l1q070k29201h2i1c1m1z0l1d1w051x2f2e2j0d1v031t2l24151x0s1q2j192f2a1t212j2j0j280f2i1d1w2c1o1f1f2k13121t142b212m1i2n1w0p082n1w1k0m1n131z132a1l0r292n081n040s1o1a0h1z0j0b2l20281k1q17150j1a1m1y24' };
export function mapLike(level, want, x) { const s = SCORES[level], l = [...POOL[level]].map((_, i) => [Math.abs(parseInt(s.slice(i * 2, i * 2 + 2), 36) - want), i]).filter(a => POOL[level][a[1]] !== '_').sort((a, b) => a[0] - b[0] || a[1] - b[1]); return mapNo(level, l[Math.floor(x * 20)][1]) }
export const goalOf = day => plan(day, dayInfo(day).variant).goal;
