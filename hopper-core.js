// Island Hopper: the day's map and the car, with no graphics, so the page, the server and tools/hopper-days.mjs all share it.
// Everything comes from the date: same day, same map for everyone. No AI and no downloads are involved.
export const TPS = 120;          // physics steps a second; times are counted in steps
export const GHOST_EVERY = 12;   // a ghost is one snapshot every this many steps
export const GOAL_R = 7;
export const MAPS = 4;             // goes up when the map maker changes, so times from different maps never share a board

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
export const SPREAD = { d: [14.2, 23.2, 27.4, 31, 34.6, 38.3, 41.9, 45.3, 48.9, 54, 73.7], e: [10.8, 16.6, 19, 20.8, 22.5, 23.5, 24.4, 25.5, 26.5, 28.2, 33.3], n: [12.7, 23.9, 28.4, 32.5, 36.4, 39.4, 42.7, 46, 49.2, 54.7, 75.3], h: [17.3, 24, 27.3, 30.2, 33.3, 37, 40.4, 44.3, 49.1, 54.3, 68.6], x: [15.3, 20, 21.3, 23.1, 24.8, 26.5, 27.5, 28.6, 30, 31.6, 35.7], p: [10.3, 16, 18.6, 20.3, 22.2, 24.1, 25.8, 28.1, 30, 33.5, 42.8] };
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
// A springy box on four wheels. x right, y up, z back; it drives towards -z. One jump, ready again the moment anything touches the ground.
const G = 24, REST = .5, WR = .58, WX = 1.02, WY = -.3, WZ = 1.42, KS = 44, CS = 6.6;
const WHEELS = [[-WX, -WZ], [WX, -WZ], [-WX, WZ], [WX, WZ]];
const CORNERS = []; for (const x of [-.95, .95]) for (const y of [-.42, 1.02]) for (const z of [-2, 2]) CORNERS.push([x, y, z * (y > 0 ? .62 : 1)]);
export const JUMP = 10.2, VMAX = 36;
export function newCar(M) {
  const s = M.start, c = { x: s.x, y: s.y, z: s.z, vx: 0, vy: 0, vz: 0, wx: 0, wy: 0, wz: 0, qx: 0, qy: Math.sin(s.yaw / 2), qz: 0, qw: Math.cos(s.yaw / 2), steer: 0, t: 0, on: 4, touch: false, can: true, left: true, jt: -999, held: false, roof: 0, surf: 2, slip: 0, comp: [.13, .13, .13, .13], spin: 0, ev: 0, done: false, wet: false };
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
  let ax = 0, ay = -G, az = 0, tx = 0, ty = 0, tz = 0;
  const push = (px, py, pz, fx, fy, fz) => { ax += fx; ay += fy; az += fz; tx += py * fz - pz * fy; ty += pz * fx - px * fz; tz += px * fy - py * fx };
  const fwd = -(c.vx * m02 + c.vy * m12 + c.vz * m22), speed = Math.sqrt(c.vx * c.vx + c.vy * c.vy + c.vz * c.vz), was = c.on;
  c.steer += clamp(inp.steer - c.steer, -dt * 7, dt * 7);
  const lock = c.steer * (.56 / (1 + Math.abs(fwd) * .055)), cs = Math.cos(lock), sn = Math.sin(lock);
  c.on = 0; c.touch = false; let slip = 0;
  for (let i = 0; i < 4; i++) {
    const w = WHEELS[i], px = m00 * w[0] + m01 * WY + m02 * w[1], py = m10 * w[0] + m11 * WY + m12 * w[1], pz = m20 * w[0] + m21 * WY + m22 * w[1]; c.comp[i] = 0; if (m11 < .15) continue;
    let l = REST + WR, g = null; for (let q = 0; q < 2; q++) { g = ground(M, c.x + px - m01 * l, c.y + py - m11 * (l - WR), c.z + pz - m21 * l); l = clamp((c.y + py - g.y) / m11, -.4, REST + WR + .4) }
    const comp = REST + WR - l; if (comp <= 0) continue;
    c.on++; c.comp[i] = Math.min(comp, REST + .1); c.surf = g.s; const feel = FEEL[g.s], { nx, ny, nz } = g;
    // where the tyre touches, and how that point moves
    const rx = px - m01 * l, ry = py - m11 * l, rz = pz - m21 * l, ux = c.vx + c.wy * rz - c.wz * ry, uy = c.vy + c.wz * rx - c.wx * rz, uz = c.vz + c.wx * ry - c.wy * rx, vn = ux * nx + uy * ny + uz * nz;
    let N = KS * comp - CS * vn * (vn > 0 ? 1.15 : .8) + (comp > .42 ? (comp - .42) * 130 : 0); if (N < 0) N = 0; if (N > 90) N = 90;
    push(px, py, pz, nx * N, ny * N, nz * N);
    // forwards and sideways along the ground
    let hx = -m02, hy = -m12, hz = -m22; if (i < 2) { const X = m00 * sn, Y = m10 * sn, Z = m20 * sn; hx = hx * cs + X; hy = hy * cs + Y; hz = hz * cs + Z }
    const dn = hx * nx + hy * ny + hz * nz; hx -= dn * nx; hy -= dn * ny; hz -= dn * nz; const hl = Math.sqrt(hx * hx + hy * hy + hz * hz) || 1; hx /= hl; hy /= hl; hz /= hl;
    const sx = hy * nz - hz * ny, sy = hz * nx - hx * nz, sz = hx * ny - hy * nx, vf = ux * hx + uy * hy + uz * hz, vs = ux * sx + uy * sy + uz * sz;
    const load = Math.min(N, 13), rear = i > 1, grip = feel[0] * (rear ? (inp.slide ? .42 : 1.3) : 1.62) * load;
    let fs = -vs * 6.5; if (fs > grip) { slip += 1; fs = grip } else if (fs < -grip) { slip += 1; fs = -grip }
    let ff = -vf * feel[1] * .25;
    if (inp.gas > 0) ff += vf < -1 ? 9 : 5.4 * feel[2] * inp.gas * Math.max(0, 1 - Math.pow(Math.max(0, vf) / VMAX, 2.4)); else if (inp.gas < 0) ff += vf > 1.5 ? -7.5 * Math.min(1, feel[0] + .15) : -3.4 * Math.max(0, 1 + vf / 13); else ff -= vf * .06;
    if (inp.slide && rear) ff -= clamp(vf, -1, 1) * 2.2 * feel[0];
    // held up near the middle of the car, so quick turns lean it instead of rolling it over
    const ky = -.12; push(px - m01 * l * .1, ky, pz - m21 * l * .1, sx * fs + hx * ff, sy * fs + hy * ff, sz * fs + hz * ff);
  }
  c.slip = slip / 4;
  if (c.on > 1) { // help the nose go where it's steered; a slide lets it swing further
    const want = -c.steer * clamp(fwd / 7, -1, 1) * (inp.slide ? 3.1 : 2.35) / (1 + Math.max(0, speed - 14) * .018), have = c.wx * m01 + c.wy * m11 + c.wz * m21, a = (want - have) * (inp.slide ? 5 : 6.5) * Math.min(1, FEEL[c.surf][0] + .25); tx += m01 * a; ty += m11 * a; tz += m21 * a;
    if (speed > 8) ay -= Math.min(5, speed * .12) * m11;   // pressed to the ground at speed
  }
  // body against the ground: bumper, roof and corners
  let imp = 0;
  for (const p of CORNERS) {
    const px = m00 * p[0] + m01 * p[1] + m02 * p[2], py = m10 * p[0] + m11 * p[1] + m12 * p[2], pz = m20 * p[0] + m21 * p[1] + m22 * p[2], g = ground(M, c.x + px, c.y + py + .3, c.z + pz), pen = (g.y - c.y - py) * g.ny; if (pen <= 0) continue;
    c.touch = true; const ux = c.vx + c.wy * pz - c.wz * py, uy = c.vy + c.wz * px - c.wx * pz, uz = c.vz + c.wx * py - c.wy * px, { nx, ny, nz } = g, vn = ux * nx + uy * ny + uz * nz; if (-vn > imp) imp = -vn;
    const N = Math.max(0, Math.min(pen, .5) * 200 - vn * (vn > 0 ? 22 : 13)), tX = ux - vn * nx, tY = uy - vn * ny, tZ = uz - vn * nz, tl = Math.sqrt(tX * tX + tY * tY + tZ * tZ) || 1, f = Math.min(N * .35, tl * 8) / tl; push(px, py, pz, nx * N - tX * f, ny * N - tY * f, nz * N - tZ * f);
  }
  if (c.on) c.touch = true;
  // wheels down: soak up leftover rocking and rolling, so a landing settles instead of bucking
  if (c.on) { const sp = c.wx * m01 + c.wy * m11 + c.wz * m21, k = c.on * .85; tx -= (c.wx - sp * m01) * k; ty -= (c.wy - sp * m11) * k; tz -= (c.wz - sp * m21) * k }
  // one jump: it's ready again as soon as anything touches the ground, but the car has to have left the ground first
  if (!c.touch) c.left = true; else if (c.left || c.t - c.jt > TPS * .3) c.can = true;
  if (!c.on) { // in the air: Q and E tilt, steering turns, gas and brake nudge the nose, and it slowly levels itself
    const T = inp.tilt * 11, Y = -c.steer * 3.2, Pp = -inp.gas * 1.6; tx += m02 * -T + m01 * Y + m00 * Pp; ty += m12 * -T + m11 * Y + m10 * Pp; tz += m22 * -T + m21 * Y + m20 * Pp;
    const lv = inp.tilt ? 0 : 5; tx += m21 * lv * -1; tz += m01 * lv;
    const dr = 1.9; tx -= c.wx * dr; ty -= c.wy * dr; tz -= c.wz * dr;
  }
  if (inp.jump && !c.held && c.can) { const n = c.on ? 1 : .6; c.vx += m01 * JUMP * .25 * n; c.vy = Math.max(c.vy, 0) * .5 + JUMP; c.vz += m21 * JUMP * .25 * n; c.can = false; c.left = false; c.jt = c.t; c.ev |= EV.jump }
  c.held = !!inp.jump;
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
    c.x += nx * d; c.z += nz * d; const vn = c.vx * nx + c.vz * nz; if (vn < 0) { c.vx -= nx * vn * 1.35; c.vz -= nz * vn * 1.35; c.wy += (nx * m22 - nz * m02) * q * vn * -.06; if (-vn > imp) imp = -vn }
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
    return { gas: v < want - 1 ? 1 : v > want + 3 ? -1 : .3, steer: clamp(-a * 2.6, -1, 1), tilt: 0, jump, slide: false };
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
export const DAYS = '20jo00o610kb00ig00fi00j670l520eb00r400ek10ix30qo30qz20u310n400fg10h200m120ex10lj00fr40mr00q720ks60in20rg20fx10k220gt00dz00hy70r120gt80ho00gk10fy20pjd0el10a700jn20u320z120ja10oi10hi00pk00ep20f200h620cy20d000es00ge00q410h610m340vd60ih00o220e700am20mp10td50bn20hd20g220ea00po10fb30n910dw70et30ef00en10ej00m140jb00ja90or20hf60nf30o450k200c220qh30kq00b150gv10kp30mp10mw00j400bu70ib10hb30dz10mw00cy00lp00f060dm60an20lc00mk20wg10wj00kb10fg00mp00di30xq00cj00fm10p200hx00o410kl00g800h330yh20oo00m800i700g410dp40hu00bp30n300p720fm20bf00hd00mi20et20eo80hv009t30op10ev00wl20qj00gx10dy20l170gm20s710pzb0gz20pi30l510d100py30jm20i920o500me00nt00h120n600ek00f290kk30f820vc10dy50g420qr00vo60d800x700wr30ry30m610cn40f070iab0i210c1a0jn00nb20tn00cj00mi20fi00ei00q440hh00o710ss00dt20j320dj10mq00fd10gm10k300kk10ra00pn20kk00mr50r300u320m100cx60sa10ee00eb50fb10fq40vy10j860v000q510c300m810sw00fk00n9c0i470l750jz50kq10lt00m810st20g740q410np30oq00bk10gh30do40o890fc30g700hc30ue00cw60po10cx20iq60or20kd00eb00nk20q620un30q500i310pv00et20nle0ko00po40cc10vl50fk00cn30ctf0kj40hr00ay00mg30s750lc00l900j730vr20fn70ql10mg30k940ii00bh30l800ix10s700qb50cg00h110ke30c490fx60hz00mt00kz00fx50ng90nv00om00v200e310gt10nh00xo60qj00ug40jc00ce20r710oy10ie00n500o800su40ez00de20ur50ij00e900hm00ce30ky00e360mi60f800j940yl10mu60hl20co00ly10o530dy10pw00h040gag0q510oi50fv30py60hf50io30br10ek40ay00cd00ty00e800gs00su00tn60mz10np00gx00gs20gef0rw00hm00og90m710su20s100r500j140eo10f330t500hk30im00js10uj60p230lk10gr20e300bm10kt10n810mn20mw00pq80nh80t010nt10og10nk00np20bf50jh10gp00tm20g000ec00jt00cb60re30ce10oy20hm00f010g010e720lw10cc50rb10rv70km00mr10mt00grc0oi20jc10ap00c710p100c230no10jz10g000bu70ly10bs10d910fb00dj10go20lh00e520o330n700ec00de30l100ds40fm20ek00f510is00eg20k000q000kq00xx30bz00mx00to00r800d830iz20wg00nf20ud30ls50j300o500iz00nf20ln10az00im30o210el00yb10wb20dw00hs10jl20io10jk60kn10c040vm30dp60oi10e810ch60ds40lr00un00js40nb00kp00nm00so00bp00rm10ao20x820gu00fi00rm20nw10ls70qc20lx60g720o620ms10n800mm00w110hz30c820ws20gp10qd20t600g100dy10vq30qn00jv00d900t510gv30bk00bw20ib20nq70hv10dp30d530sn10qy00o260xa00i200sz00er10ni20o620o160ut30eg10oz50rb00en20e940fl20tg00br20mc10c730pj00qw10rk40k700n330fm20lx40si10n900iw10d510qx00d910gs00ll00f420j310os20kz20q700mt00rf00gw40h730sm00hz10ke50s030m940ig50fe00c610st10dv00er00f220k500m130dh00gk20dk00qw20ga10jb10pm10e100ka70hy00y920qz00ig00ng40jc00pj10gd40kp70ik30k110ce00g030nh70bg30i610k130hk00mp50rw20mr50jv00lx00fh10kx00d340om20ik60m710ma20lm10da00ei70o700l970e900v520hk00oy40eo20qo50rv90m250n280dd00js50cp20rk00go60gp10gt30jp40ve30du20bn10je20m500ft10oy20j410l620fj00k100ja20g810o810be10oza0d120ee10rl40mi20n810db00om10r310gm50tn30o300h310fe20k340fe10lj80tr10df30m120ih00mg00fq00la00gs00ur00fl10tq80fv00bu00as10hv20h710fq20ez10oy10nd30gb30q210st30pf10gg10i030db40fk00rv00cf20na30ra00mf10hq60e710ee10ke00jy00i330lp10im20ts10ev00q170oq10hz00tn20be10hr50k020r500kc00jf80ey00g840cq00uc00l920fs00j420t210i000ee20qm10ll30ef20cq00ea10vd00pn30j600e860f800rd00g410f720gk00p840ez10dy10nd00dn00k200nm30mr30wk00eu30i210kg00wc00ja00nw10r3a0sy00i200f200bz20hc10ow00o100fu00ea60fd10lpb0sr50cq00ky70rz00m700kr10gr00f530kw10fj40h700e730a610ht10co10jw10eg10qf20gw70sh20gd00mf40le70h700l750ej00cd10g100nz00e210qb10g090dwb0ks10im40l740e940ou00c200c100qg10is00dc40a510ia60hm10k640pxe0mm20h800r110iv00d910n220o700t930fk00t860fk10fl80d230ci50cr30n710p510i930g360cgg0ld30k930gp60ok30k110ff10ij30lb40m710hz10cm00s600gm20j250p400fu20ev20bf30fe00d300bk20ck00gw10k970ix10i430d900w100j400cf00x200o810jy10e420li00mg10qp00kx10kh00fw00bz50g230g130o200hb80fz00s020ch10ch10iq50gx10hg00ky10vl10os00oc00p500h810jn00fo20i330lw00pn50e620mj50f300cv00k620jo70pm00cl10ph30mb20gb20g630gn00gt00dy00f620m100l410hn10ol00dnb0ls00hx00hr10ov00jw00m530bw10j300g820cw20qw30h000ko20pp40fu10i500m500c100e090vs10ir20fk60ff00vu00gk00sp30k910rw40h5c0ok00fa30qa00xk20k740fb00mk00pg20fo20ci00gk00oj00oq10gq10mo40co00pic0c540lq20iy10az60nn10jj10kd10ey10lb10ll90mb10w600vj10d230f800jo20ue20rt00jc00lk00ef40td00ke10ie10d700eic0mb00et20ar20dm10l610q210cb10fn20b400ju00lp30gu20dd00dq00tp20gv10d440d600qv00n800iz00na10eh40mm00w800bf40kb00op60hc10h950fy30rq10l230k500cb20fz40lv00d100gw10m300bw70qq20de20v230b700ev00od40j610ez20i050s500t850cl10hu20gv20ct10nl00dz70k510fv50qz20ej00do70dk00ka30fv30ho20cj00m900r600im30lb30jl50p820f810c400gu10cc00cy30k5g0lr00aj00xs00df10mx80i210js60t320bl50bt00cx00pb00ew00nm30lc30ny10db20kq40nl50jx00oy00kq10ih50ke50fh00dl20b610m900hx10m350iw20hn10o400qm00ku10pz00ei40k280pw00jg10bt00ba40hv60ht10id10b400gd00n400r620bj10ga00f730lv30rp50f200kt10d200jj20lm20b010m310ny10dn00hwa0lxa0vi00tz00fw00es00iv10lc00cz20if30j230f350co00nd30g800jk00qw10nt00el10j820li00cp40u430o100dk20eg20o820i250wh00j200e110nr10mk20nt00o110ie10e910eq00th10db10ju00gz40pu00t670ih00ru10e030f000t610mu00fa00c830na10gt00eg50ms00cq00rf10my20kf00et00f230gb00r540lk20oi00dd10tx20ho10e740w520cv40q000kf00cp00kt30he00kl10k260vw109910qd20cl00hy00o400l100l030ok00ij00gv20p240gx00do10fv00ob10ol30f110kv50oy90tw20np00bz20ej10xp50mj30fu30hz20g250mt00fh20ls20be40w740fs00ta00ou10gu60b410qe40fa30p410dn00l510bd50j410cn00m110by00fv90d100lb60nj30df40ez20sg20if10qm00kt20r460vq20nm70n820cx00bq10nn30m400dn20kt10g910n050ng00dc20nl30e200p800j220j040i020cw00u600ix20wz40eb50hh00i010dm00pk10jc10pp10o0a0wt00ic40qx60jv60jb00ln00ju30br20ch30ii10e5a0e500jt30ma10rz10o740oz70hi20mw30uo10oj50jh10li20fd00e810i430ag20dz10cm20cx30f920el00hv40pt10d660bx40kqc0ku00hz00b230q320n620ga10lv30ed00l520or10u590eu10fp00e330eh50o200w510co90cv20g210j220ms00e120nu00dh00po10dr00dr10ud50ff00jt20gx70qm00jl10h420nx60q700gs40h700dm00dv10d750dm00jl80fq10is10o610cr30s410fy10am20mv30cj10ld00fb00cs00rk20dq00kk20ml00l910hl10ub00mv30pv50ma30eh00ft00bp00dd10el30ea20fe10ra10rc00h020ff00iz00br00cl30eu70di10oj50j900va00dq10bw20nf10lu10cj60mh70l940ce70w500h840k810eo00e210fe00qv40rm30rc00s410sv00qg10gp00wi00v800i300hs20jf00d630kb20p200bt00n050lv00gd40lz20jt00l650pc30b710nz00ka20iy80n770or10ex00dg10c920sg10hx00ez00qw30fe20dn10mo00np30e400k720lg20fl00u100jv10jj50fy10l300bp00if30hs80tn00sj40gv10mo80p220yd00ik00f420gf10hs40lc20md50dv40hw40o800n300ac10f320d330jx30in00f910cp00mi50kg40l810ee00j100l020ms40ol20sm00ed00pn10ih00fc00fv20n030le00bw30ld00qb40d100p600oa20fp20mi00k100hw00gm00kb20ea00i460ca00lk20df40hu30of10bad0dq20e510nq20haa0sk10jl10ut10np50cs20ma00o650x510rc30g000fu10pw20dq10ju60fy50eo00i110gs00bd10h440zm00wx00q000i130xh00co50cg10ex00o410jl10rk10f000oi10ou00y910ud00bg10ff00en90rb20i700cr10lz60qo40k040jt90o650ks30ba60jl00d600fn60n900pnc0l520et10nl50mu40j200pb00ng90kp10l600dc10vd10mi00mz30j290e500fv30hz20ga10ph40ep20fq10fs00gd00w320lr50jz10c650hx00mc20mce0ul20h500gh20il00ds60w800hv00c720jq10h060iq30et00j250el40j810jh90qn00jm50er20p410fu80fz30r100os00t730ha10l310ii00k320fj00e270hr20qh60bb00lc00cl60e500fx20ko40mr30j910ux40v200kg10di10ms00cx00mx20bj10gc30hm60fy10dx10pt00mf00dz00h630f020c510fz00e400mz00kd20pa80pp00fy10bo30be60ye00mx10vn30ic00mv00c210ok00nr00g310fg10ah10lb00kj00qa00d010pq30jn40ee20bk00pc10eh60lz20h130k700gh00nq00lb20if00h000lc40hd10id00mu80m6e0ez20s110jn10rv00s950cs00u320jq40d210u920es20pb10of20k800m240ta30hl00l460n130r480ug00dv00ncc0lj00m600ck30br60ho00n010jx50p410ee10q610ao30h650y620m800kh40uk60ib00un10j510p300n750m120h500hjb0yz00mh00f410cy20dm00ih40jc30e500tv20cp70jm00hs10se20pi00ji10nv20eh20on20we10cv10cw00r610sa00h610i400h600f450ct10mx30cg00pm60cw40eg00lu00jp';
export function dayInfo(day) { const i = Math.round((Date.parse(day) - Date.parse(DAY0)) / 864e5) * 4, s = i >= 0 ? DAYS.slice(i, i + 4) : ''; return s ? { variant: parseInt(s[0], 36), par: parseInt(s.slice(1), 36) / 10 } : { variant: 0, par: 0 } }
// ---------- numbered maps, for random mode and parties. Any number makes a map; the ones below are known to be finishable (one character each) ----------
export const POOL = { e: '0010000010000000000000000010000100000000001000010100200000001100000001000020100000000000000000000000000000100000000000001000001000000000000000000100000021000004010000100000000000000000000200000020000000020101001100000000000000000001001000000000100000000000001000000100000001001000001010100001000000000000010000010000000000000000000000000000000000001012000100000000010000000000100001000001100010000000', n: '015a02001091120100020011023000033030525221121710407301123331520800010032070051812014340210116004317001203022121120600001111d2000202630002220b25001021205060703035101d12065112133500500323400210320001001319023022411111751357a0221700200401400223101000413190122400912114020330440230007046001070350190001021520120023130900001135040010001240204511011041444113031111203301203033132152003050018042011302010200', h: '41142e704410362312b2611041152210514102x0c39201006o857091412e020143306239048102610311b2138460b3763222652027983j410400j010d340622a82189642e100245k264100ih0634111f642555307133270061204461303i9dhd365413150399000a10434032420171035b34010472bb341a76225422aa00a360260016146r623300721160a95417dg880426730fc212001920d101b5q010334522131335c313121b727693605a43043102201944372c22270h077342j731b33b2b0025102501u830', x: '0010100000010000001000010000100000000000000012000000020000000001000101200000000100010011020000000120000000000102000100000111000000000100000000000000100000000200000000010000001010000000000010000000000102000000000000100000000001000000000010000000000001000100000000000000001100000011000000100000000100100001000001010000000000101120210000110100000000100000110000000000010100000000000110100000100000000000', p: '0010000000202100110000000100100000011002000022021111130010030200000000100000000010000000011010100120000000001120001002000110000300001010000111000200000103111000000010001001002100020200000000000200001010100000001100000000001000001012000000010100000002201000010030000001101203011000100110001101000001111002301000301210200000000000140300000101020110100010301201002313000011101001000000100001101010010000' };
// a '_' in the pool is a place where no clean map was found: the next one is used instead
export const mapNo = (level, k, v = parseInt(POOL[level][k], 36)) => v !== v ? mapNo(level, (k + 1) % POOL[level].length) : hashStr('hopper-map:' + level + k) % 27000000 * 36 + v;
export const anyMap = (level, x) => mapNo(level, Math.min(POOL[level].length - 1, Math.floor(x * POOL[level].length)));
// the score of every map in the pool, two characters each, so a map can be picked by its score: one of the 20 closest to what was asked for
export const SCORES = { e: '0b2j2i0h12232d061y1z060f1i0j13170u1m1j231k0i0d0f2s1a2i1p0a1o1d0k291g2n2i13170i1m1k1k110j1g0i2k2i0h1p060t1i110u1c2j2o0l261l1f29071z180z210x0p0m2b070q0k141l0s092i1a271k0l0a152e28071a281w0y0n1d2i0i1v2e051x1w1r0k0p0x281r28231x2j0k2r0w2h081r250506092m1p1m12151c1u2b2r2m2i251o2q2e1e0n2m192h1t0t0v1d17161g292s091v0q242n211b0a0r0q28092j0f0z1a2k1y24090q1q0y061v1i051d0k1e0r251i2m0z1y2i2c1j0z080i121v2d1m092j1z0u0l1c2j2s0c0r2j2f0p2k0q210s0k0m1d1115241810101t281j19011a160x0n0c0h1n1m1i1j0v1u2m1v0f1j1v0z1r2b0x132a0a2o10212o1q1x1e16090f0s1y1q0x1j24102617091p1p130v1r24271d230i22182i0l1y2j062n0k0h2b2q2f1w0a1e291n0j270h1o0s0p2f232a2j010r1p200i1h2b020r2j2606120u1a1b1l1y0c280n09131o0z1r0d202m0l1v150a1u2k0e0813060l0t0b270e2d2j1z0x1p0g0g2f082a2e0z1d1929071e0l29211v2e0r081h0w2g2m090e1m0q0h0y1x2l1o1b091a2k1725082f0n', n: '200d1h090m1s0i2g131n260m1j27091k1y0x1a16230f2b2811031f1j291u1i1n2i2k1606140u0i251z152i0n2j090q2l0g1d0h1h0g0n16251r0l220z0g252e201a170m131t0z1o071s0q1g0i0u0c0n1e0u212m1q1u19060t1x100p070o282423242o1o122d0j0k0a150v0u2c2i2k1r120p2s0w0v210p0r2j0z2h2g2k0x1d2b130e111m2g2d1m1p1u172c2f1p2o1f0r12182e1y0n100n1y0a1705162a1q061q292g1r1l0a0o2i0e2k1e2e1c1h2h091r0d1a0j2e0a1211080d1a1l0x2o0v0f0f291b06091k271b232d0a0n0d2k200a2208150n20101m2i1f170m1b2b232q13252l1w09010p1q1y141d0s0m0f1g1u06091k2j2k1k102n1w1e2k221x1a241j1v2h180f1e161l1n1n0n1r1e23290g262e0b1n1i1p0825160p0s250x2o0h1k1u1j2m19061e2j1w2l221p2j0a0o0c1f091y1j0e1a29090i2j0g082k0t2e28082h292j0t1g0g1z2i0a22091b261l2j251p08120d0i1306122c0h0z05280r1u23180i291v0g070f1b060q1f1w2n0z0p200e2s1w091b131o2m102h2m2h1p0b140v2c0n2i18281q0d2k0w0l0n082c0m2m1w03122j1u', h: '2d0i23270l0d182l0p111g2f051g0h2q221v211a0l0c061n1u091z2i1f0q04212h0e2j10211v1y0p1y261u2b1r0w1s1x0k0h0b13180o0w2r0o031e2109141t021x0d251v0r2r130c081y2j2g150o1q212j1v281t1m0v021a1t2s222k2i1l1f1a0f2a1m2l2b2o0y2a1r0f2l0j09152l0j2o230h0s0y1e1e2m1808110f180a0j0n2f1d0x1x070c1d131s2f1i0t2g1g180w2d1j0v1n260w15111y0a28072h1l1t0i1t111p1j201d0h1d052h251d1i292b0l282d24161s1p0z0h0m0k1o1m292e1h2o182o1h0e0s0108230809091p1m042k270x151r2o121w2o0d2m0m061f0h1t0a1e291p1g2b0r09161r0h192i0e1a291z12010m192i1t1x15290c13170o1h1m1y0e2n0b0h2k0n0r1h0p16081z2j042c041n14220r0u0x0t1q0h0s2r0d2c1l1c0x202n0y2l0x0k132a1m2l1x1b0r212l2a0w130y231f1n182j1t0k0g1a2r1e1o2c1m1p2k28112i1m1j0i2g0p141i0e091b0y29262r2b082526161r2c231p0r271t08151109120p0f0n0t1i0y262024290z2b040f182i200m1n1425030p050m180o210a0f2l0q0912082c2k160a062a0u0h28', x: '241z191d07280c2b12111u0u141408192e282k260e1m202c12212n2j270a2e0a1x2i091a0g2i2g282d19091c0v20161f1o1k080a1i0x0o120o0j0k0v1n17250c0q2j191y1e1f2j1c2h0o2d0t231s1v2n0u1i1t2i2l1x1s2r0o1u0g200e1v0h2m1o0w1p0x240w0z2k292m20021n1e08200i102j172c282h0j1p161w0o0s1q28200p0m0g052i1i030y1u1t23291o2i2b082j0j1w1i290f1k1f220m0h2q0o0f09132g0p0y0717081c2k0t01201y0u1y2h1m0j1k2j1r0m1g2f22260x090d1g2h1l031k101p1l2d0l1s1t0o081n100a1u221d2j2h0i1d1y100n24210n0g07280s1d2e1h2l0r2g1b1l2j150x2k0d1p111t252214142i22091s2m1c2m15052j1y0c1s2m0j1e060q022a1w0t2a121p14290h0m030q0t211y040m071b0b2i0j0b2m020p122c1707080e2g03090c090z0n0d151620241x112l0s1o111h240p122i041v1c0j2i072i1e090p180h1y1z2j0v261919282k10252d090i1h0m2g0j1t05102e2s260q0y0g0w1k170d0r1r0w0j261q1m0l2i0u0s1n161a1o1o020h0b20092c1y1z1z1x2e0s15171o2l0z181m141o1f0n142n', p: '1a2n1q092m030h1b091x2i101f1b131p2k0x0d2n0i1q2c0z0e0f211r181j162109230418181e0z2k0a21280u0s2s1613261o280x0w180k0g090811060u1e01132a1w0n1l2l0u2i0e0o1i2j271z270n0s1h0u21050h11120e13060t1n0p19172j0a0x2i090m2121061i0b2d1926150u0n0l140g2i0z1g0h0x0h190i032m0z271o0w0a132j2j2d1j161u01171m1o1l2d0k0e1w0i2h120h10291s1p0v091108092m21181f0q2f1y0g2g0f141820230h2l0z0a270h1m1g2j0m221r2h1a0p2a2b0x090h1p0q181f1e280d121x2m072o0s1r1o072b230i03201n1d0f1v0b0b1e0a0x2i0w17090a0n2k122i1w0g240q0c09091t1g171f1s1o0y1s0i1c0y2q2926270t1c0g18090m2d2f2p160m252m1n1y060n1o1i1k1t0x1k0k0y2n271w2d072f0l0t0s2h2j2b2m2128090l280u2912232f1v1w2e0m1r070k2a211h2i1c1m200l1a1x051y2g2e2j0d1w031u2l24151x0t1r2j1a2g2a1u222j2j0j280f2i1d1x2c1p1f1f2k14131t142b212m1j2n1x0q092n1x080n1o1420132a1m0s292n081o040u1p1a0i200j0b2l21281l1r18160j1a1n1z25' };
export function mapLike(level, want, x) { const s = SCORES[level], l = [...POOL[level]].map((_, i) => [Math.abs(parseInt(s.slice(i * 2, i * 2 + 2), 36) - want), i]).filter(a => POOL[level][a[1]] !== '_').sort((a, b) => a[0] - b[0] || a[1] - b[1]); return mapNo(level, l[Math.floor(x * 20)][1]) }
export const goalOf = day => plan(day, dayInfo(day).variant).goal;
