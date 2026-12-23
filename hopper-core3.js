// Island Hopper: the map maker as it was in version 3, so numbers and links from back then still open the same map. New maps come from hopper-core.js.
export const TPS = 120;          // physics steps a second; times are counted in steps
export const GHOST_EVERY = 12;   // a ghost is one snapshot every this many steps
export const GOAL_R = 7;
const MAPS = 3;             // goes up when the map maker changes, so times from different maps never share a board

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
// level: '' for the daily map, 'n' normal, 'x' extreme, 'p' the shorter ones for a party
export function plan(day, variant = 0, level = '') {
  const seed = hashStr('island-hopper:' + level + day + ':' + variant), r = mulberry(seed), rnd = (a, b) => a + r() * (b - a);
  const k = r(), dots = level === 'x', kind = dots ? 'dots' : k < .42 ? 'isles' : k < .72 ? 'big' : 'mixed', biome = dots ? (r() < .55 ? 'dusk' : BIOMES[r() * BIOMES.length | 0]) : BIOMES[r() * BIOMES.length | 0];
  const target = dots ? 520 + r() * 420 : level === 'p' ? 650 + r() * 450 : 900 + Math.pow(r(), 1.2) * 1900;   // how far it is: some days a sprint, some days a journey
  const size = () => dots ? rnd(14, 24) : kind === 'isles' ? rnd(34, 66) : kind === 'big' ? rnd(125, 205) : r() < .45 ? rnd(110, 170) : rnd(34, 64);
  const isl = []; let a = rnd(0, 6.283), len = 0;
  const r0 = dots ? 30 : kind === 'isles' ? 44 : 75;
  isl.push({ x: -Math.sin(a) * r0 * .5, z: -Math.cos(a) * r0 * .5, r: r0, e: 3.2, main: true, a });
  while (len < target && isl.length < 40) {
    const p = isl[isl.length - 1]; let ok = null;
    for (let t = 0; t < 14 && !ok; t++) {
      const na = p.a + rnd(-1, 1) * (.75 + t * .06), rr = size(), d = p.r + rr + (dots ? rnd(6, 11) : rnd(9, 19)), x = p.x - Math.sin(na) * d, z = p.z - Math.cos(na) * d;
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
        let rr = ssize(), a = aT + s * (ch.length ? rnd(-.15, .75) : rnd(.6, 1.4)), gap = dots ? rnd(6, 11) : rnd(9, 18); if (ch.length && g < 2 * rr + 40) { gap = Math.min(13, g * .2); rr = (g - 2 * gap) / 2; a = aT; if (rr < (dots ? 12 : 18)) break }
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
  const wayOf = seq => {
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
  path.push([goal.x, goal.z]); return path };
  const ways = [wayOf([...Array(main).keys()]), ...sides.map(q => wayOf(q.seq))], path = ways[0];
  const yaw = Math.atan2(-(path[4][0]), -(path[4][1]));
  return { day, variant, seed, kind, biome, isl, main, roads, goal, path, ways, yaw, level, rnd: r };
}

// ---------- the ground ----------
export const STEP = 3;
export const GRASS = 0, SAND = 1, ROAD = 2, ROCK = 3, ICE = 4, MUD = 5, WOOD = 6;
// how each kind of ground drives: [grip, drag, engine]
const FEEL = [[1, .16, 1], [.72, .42, .88], [1.12, .05, 1.08], [1.05, .12, 1], [.38, .03, .8], [.62, .75, .8], [1.05, .05, 1.05]];
export const GROUNDS = ['Grass', 'Sand', 'Dirt road', 'Rock', 'Ice', 'Mud', 'Wood'];

// a generator, so a slow computer can build the map in small steps behind the loading screen
export function* build(P) {
  const { n2, fbm } = noise(P.seed ^ 0x51ab), r = mulberry(P.seed ^ 0x9e3779b9), rnd = (a, b) => a + r() * (b - a), { isl, path } = P;
  let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
  for (const i of isl) { x0 = Math.min(x0, i.x - i.r * 1.3); x1 = Math.max(x1, i.x + i.r * 1.3); z0 = Math.min(z0, i.z - i.r * 1.3); z1 = Math.max(z1, i.z + i.r * 1.3) }
  x0 = Math.floor(x0 / STEP - 6) * STEP; z0 = Math.floor(z0 / STEP - 6) * STEP;
  const NX = Math.ceil((x1 - x0) / STEP) + 7, NZ = Math.ceil((z1 - z0) / STEP) + 7, N = NX * NZ;
  const H = new Float32Array(N).fill(-9), IN = new Float32Array(N).fill(-99), SF = new Uint8Array(N), RD = new Float32Array(N).fill(99);
  for (const i of isl) { i.hill = i.r > 100 ? rnd(36, 66) : i.r > 55 ? rnd(24, 42) : i.r > 30 ? rnd(12, 26) : rnd(2, 9); i.flat = r() < .1 }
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
    const n = path.length, py = new Float32Array(n), land = new Uint8Array(n), own = new Uint8Array(n).fill(1);
    for (let i = 0; i < n; i++) { const [t, e] = isAt(...path[i]); land[i] = t > 1 ? 1 : 0; py[i] = Math.max(e, H[at(...path[i])]) }
    for (let i = 0; i < 6; i++) land[i] = 1;
    for (let i = 0; i < n;) { if (!land[i]) { i++; continue } let j = i; while (j < n && land[j]) j++;   // even out each stretch of land
      const s = py.slice(i, j); for (let k = i; k < j; k++) { let sum = 0, c = 0; for (let q = Math.max(i, k - 9); q <= Math.min(j - 1, k + 9); q++) { sum += s[q - i]; c++ } py[k] = sum / c }
      // steep, but never steeper than the jeep can climb, and level where it meets the water, for the jumps
      const lim = k => .06 + .6 * Math.min(1, Math.min(k - i, j - 1 - k) / 16); for (let k = i + 1; k < j; k++) py[k] = Math.min(py[k], py[k - 1] + lim(k)); for (let k = j - 2; k >= i; k--) py[k] = Math.min(py[k], py[k + 1] + lim(k)); i = j }
    // where a side road splits off or joins, it takes the height of the road that's already there
    if (routes.length) { for (let i = 0; i < n; i++) { if (i % 150 === 149) yield; let d = 30, h = 0; for (const o of routes) for (let k = 0; k < o.path.length; k++) { const ax = o.path[k][0] - path[i][0]; if (ax > d || ax < -d) continue; const e = Math.hypot(ax, o.path[k][1] - path[i][1]); if (e < d) { d = e; h = o.py[k] } } if (d < 1.2) own[i] = 0; if (d < 30) py[i] = lerp(h, py[i], smooth((d - 1) / 28)) } }
    routes.push({ path, py, land, own, gaps: [] }); yield;
  }
  yield;
  const RY = new Float32Array(N), HALF = 5;
  for (const { path, py, land, own } of routes) for (let i = 0; i < path.length; i++) if (land[i] && own[i]) {
    if (i % 100 === 99) yield; const [x, z] = path[i], c = Math.ceil(24 / STEP), a = Math.round((x - x0) / STEP), b = Math.round((z - z0) / STEP);
    for (let q = b - c; q <= b + c; q++) for (let p = a - c; p <= a + c; p++) if (p >= 0 && q >= 0 && p < NX && q < NZ) { const d = Math.hypot(x0 + p * STEP - x, z0 + q * STEP - z), k = q * NX + p; if (d < RD[k]) { RD[k] = d; RY[k] = py[i] } }
  }
  yield; for (let k = 0; k < N; k++) if (RD[k] < 24 && IN[k] > -2.5) H[k] = lerp(H[k], RY[k], 1 - smooth((RD[k] - HALF - .5) / 17));
  yield;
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

  const M = { ...P, x0, z0, NX, NZ, H, IN, SF, RD, routes, py: routes[0].py, land: routes[0].land, gaps: routes[0].gaps, forms, decks: [], props: [], bins: new Map() }, known = [];
  // crossings: short gaps are left to the jump, wider ones get a ramp, and the widest (and a few others) a bridge
  for (const { path, py, land, gaps } of routes) for (let i = 1, n = path.length; i < n - 1; i++) if (land[i - 1] && !land[i]) {
    let j = i; while (j < n && !land[j]) j++; if (j >= n) break;
    let e = i - 1, f = j; while (e > 0 && height(M, ...path[e]) < py[i - 1] - .45) e--; while (f < n - 1 && height(M, ...path[f]) < py[j] - .45) f++;
    const [ax, az] = path[e], [bx, bz] = path[f], w = Math.hypot(bx - ax, bz - az), ya = py[e], yb = py[f], yaw = Math.atan2(-(bx - ax), -(bz - az)), g = { from: e, to: f, w, how: 'jump' }, dx = (bx - ax) / w, dz = (bz - az) / w;
    const same = known.find(o => Math.hypot(o.ax - ax, o.az - az) < 7 && Math.hypot(o.bx - bx, o.bz - bz) < 9); if (same) g.how = same.how;
    else if (w > 27 || (w > 12 && r() < .17)) { g.how = 'bridge'; M.decks.push({ kind: 'bridge', x: (ax + bx) / 2, z: (az + bz) / 2, yaw, hw: 2.7, hl: w / 2 + 2.2, y0: ya + .12, y1: yb + .12 }) }
    else if (w > 13.5 || yb > ya + 1.2) { g.how = 'ramp'; const l = 11; M.decks.push({ kind: 'ramp', x: ax - dx * (l / 2 - 1), z: az - dz * (l / 2 - 1), yaw, hw: 3.6, hl: l / 2, y0: height(M, ax - dx * (l - 1), az - dz * (l - 1)) - .05, y1: ya + 1.5 + Math.max(0, w - 15) * .07 }) }
    if (!same) known.push({ ax, az, bx, bz, how: g.how }); gaps.push(g); i = j;
  }
  // more ramps, off the road: they fling you towards the extra islands
  for (const q of isl.slice(P.roads)) {
    let p = null, d = 1e9; for (const m of isl) if (m !== q) { const e = Math.hypot(m.x - q.x, m.z - q.z) - m.r; if (e < d) { d = e; p = m } }
    if (r() < (P.kind === 'dots' ? .9 : .3)) continue; const w = Math.hypot(q.x - p.x, q.z - p.z), dx = (q.x - p.x) / w, dz = (q.z - p.z) / w; let s = Math.max(0, p.r * .4); while (s < w && isAt(p.x + dx * s, p.z + dz * s)[0] > 2) s += 1.5;
    const ex = p.x + dx * (s - 2), ez = p.z + dz * (s - 2), l = 10; if (RD[at(ex - dx * 5, ez - dz * 5)] < 9 || s < 9) continue;
    M.decks.push({ kind: 'ramp', x: ex - dx * (l / 2 - 1), z: ez - dz * (l / 2 - 1), yaw: Math.atan2(-dx, -dz), hw: 3.2, hl: l / 2, y0: height(M, ex - dx * (l - 1), ez - dz * (l - 1)) - .05, y1: height(M, ex, ez) + 1.9 });
  }
  yield;
  yield* decorate(M, r, rnd, fbm);
  M.start = { x: 0, y: height(M, 0, 0) + 1.24, z: 0, yaw: P.yaw };
  M.goal = { ...P.goal, y: height(M, P.goal.x, P.goal.z) };
  return M;
}

// the height of the drawn triangles, so the wheels sit on exactly what you see
export function height(M, x, z) {
  const fx = (x - M.x0) / STEP, fz = (z - M.z0) / STEP; if (!(fx >= 0 && fz >= 0 && fx < M.NX - 1 && fz < M.NZ - 1)) return -9;
  const i = fx | 0, j = fz | 0, tx = fx - i, tz = fz - j, k = j * M.NX + i, a = M.H[k], b = M.H[k + 1], c = M.H[k + M.NX], d = M.H[k + M.NX + 1];
  return tx + tz <= 1 ? a + (b - a) * tx + (c - a) * tz : d + (c - d) * (1 - tx) + (b - d) * (1 - tz);
}

// ---------- decoration: houses, trees, flowers, fences, poles... Solid things also get a collider ----------
// solid: [radius, height] at size 1; a house is a box [half width, half depth, height]
const SOLID = { pine: [.55, 7], oak: [.6, 6], palm: [.45, 7], cactus: [.5, 3.4], dead: [.4, 4], rock: [1.15, 1.7], well: [1.2, 2.4], hay: [.85, 1.3], barrel: [.5, 1.2], pole: [.22, 7], snowman: [.8, 2.4] };
export const BOXES = { house: [3.4, 2.8, 5.4], barn: [4.2, 5.4, 7], mill: [2.4, 2.4, 10], light: [2.1, 2.1, 14], tent: [1.7, 1.9, 2], tower: [1.8, 1.8, 8] };
const TREES = { meadow: ['oak', 'oak', 'pine'], desert: ['cactus', 'cactus', 'dead'], snow: ['pine', 'pine', 'dead'], autumn: ['oak', 'pine', 'oak'], tropic: ['palm', 'palm', 'oak'], dusk: ['oak', 'pine', 'dead'] };
function* decorate(M, r, rnd, fbm) {
  const { isl, props, biome } = M, take = [];
  const free = (x, z, rad, road = 7.5) => {
    const k = clamp(Math.round((z - M.z0) / STEP), 0, M.NZ - 1) * M.NX + clamp(Math.round((x - M.x0) / STEP), 0, M.NX - 1);
    if (M.IN[k] < 3 + rad || M.RD[k] < road + rad || Math.hypot(x, z) < 14 + rad || Math.hypot(x - M.goal.x, z - M.goal.z) < 13 + rad) return false;
    for (const d of M.decks) if (Math.hypot(x - d.x, z - d.z) < d.hl + 5 + rad) return false;
    // keep the run-up to a ramp clear too
    for (const d of M.decks) if (d.kind === 'ramp') { const bx = x - d.x, bz = z - d.z, f = bx * Math.sin(d.yaw) + bz * Math.cos(d.yaw), s = Math.abs(bx * Math.cos(d.yaw) - bz * Math.sin(d.yaw)); if (f > 0 && f < 32 && s < 5 + rad) return false }
    return take.every(q => Math.hypot(q[0] - x, q[1] - z) > q[2] + rad);
  };
  const put = (k, x, z, s = 1, yaw = rnd(0, 6.283), extra) => { const y = height(M, x, z), p = { k, x, y, z, s, yaw, v: r(), ...extra }; props.push(p); return p };
  const solid = p => {
    const b = BOXES[p.k], c = SOLID[p.k]; p.hit = b ? { box: true, x: p.x, z: p.z, c: Math.cos(p.yaw), s: Math.sin(p.yaw), hw: b[0] * p.s, hd: b[1] * p.s, top: p.y + b[2] * p.s } : { x: p.x, z: p.z, r: c[0] * p.s, top: p.y + c[1] * p.s };
    const R = b ? Math.hypot(b[0], b[1]) * p.s : c[0] * p.s;
    for (let a = Math.floor((p.x - R - 2) / 12); a <= Math.floor((p.x + R + 2) / 12); a++) for (let q = Math.floor((p.z - R - 2) / 12); q <= Math.floor((p.z + R + 2) / 12); q++) { const key = a * 4096 + q; let l = M.bins.get(key); if (!l) M.bins.set(key, l = []); l.push(p.hit) }
    take.push([p.x, p.z, R + .8]);
  };
  const flat = (x, z, s) => { let a = 1e9, b = -1e9; for (const [p, q] of [[0, 0], [s, s], [-s, s], [s, -s], [-s, -s]]) { const h = height(M, x + p, z + q); a = Math.min(a, h); b = Math.max(b, h) } return b - a };
  // every island gets a landmark; bigger ones get hamlets
  for (const i of isl) {
    if (i.r < 30 && isl.length > 90 && r() < .6) continue;   // on extreme maps most tiny islands stay clear to drive on
    const want = Math.max(1, Math.round(i.r * i.r / 520)), first = i.r > 40 ? pickOne(r, ['mill', 'barn', 'house', 'tower']) : pickOne(r, ['house', 'light', 'tent', 'tower', 'house']);
    // packed little towns on some of the big ones
    let town = null; if (i.r > 85 && r() < .7) for (let q = 0; q < 24 && !town; q++) { const a = rnd(0, 6.283), d = Math.sqrt(r()) * i.r * .7, x = i.x + Math.cos(a) * d, z = i.z + Math.sin(a) * d; if (flat(x, z, 14) < 7 && height(M, x, z) > 1.5) town = { x, z, a: rnd(0, 1.57) } }
    if (town) for (let u = -4; u <= 4; u++) for (let v = -4; v <= 4; v++) { if (u * u + v * v > 17 || r() < .16) continue; const X = u * 11.5 + rnd(-1, 1), Z = v * 10 + rnd(-1, 1), x = town.x + X * Math.cos(town.a) + Z * Math.sin(town.a), z = town.z - X * Math.sin(town.a) + Z * Math.cos(town.a); if (!free(x, z, 3.9, 4) || flat(x, z, 3.4) > 3.4) continue; const p = put('house', x, z, rnd(.85, 1), town.a + (r() * 4 | 0) * Math.PI / 2); p.y = Math.min(p.y, height(M, x + 3, z + 3), height(M, x - 3, z - 3), height(M, x + 3, z - 3), height(M, x - 3, z + 3)); solid(p) }
    for (let t = 0, got = 0; t < want * 14 && got < want; t++) {
      const kind = got ? pickOne(r, biome === 'desert' ? ['house', 'tent', 'tower', 'house'] : ['house', 'house', 'house', 'barn', 'tent']) : first, b = BOXES[kind], R = Math.hypot(b[0], b[1]), a = rnd(0, 6.283), d = Math.sqrt(r()) * i.r * .9, x = i.x + Math.cos(a) * d, z = i.z + Math.sin(a) * d;
      if (!free(x, z, R, 5.5) || flat(x, z, b[0]) > 2.6) continue;
      const p = put(kind, x, z, rnd(.9, 1.15), (r() * 8 | 0) * .7854); let lo = 1e9; for (const [u, v] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) lo = Math.min(lo, height(M, x + u * b[0], z + v * b[1])); p.y = lo; solid(p); got++;
      // a garden: things people leave around a house
      for (let q = 0; q < 7; q++) { const an = rnd(0, 6.283), e = R + rnd(1.2, 5), gx = x + Math.cos(an) * e, gz = z + Math.sin(an) * e, kk = pickOne(r, ['barrel', 'bush', 'flowers', 'hay', 'crate', 'sign', 'lamp', biome === 'snow' ? 'snowman' : 'well']); if (free(gx, gz, .9, 5)) { const g = put(kk, gx, gz, rnd(.85, 1.15)); if (SOLID[kk]) solid(g) } }
    }
    yield;
  }
  // woods and rocks, thicker in some places than others
  for (const i of isl) {
    const area = 3.14 * i.r * i.r, nT = area / (isl.length > 90 && i.r < 30 ? 260 : 95);
    for (let t = 0; t < nT; t++) { if (t % 60 === 59) yield;
      const a = rnd(0, 6.283), d = Math.sqrt(r()) * i.r * 1.05, x = i.x + Math.cos(a) * d, z = i.z + Math.sin(a) * d, w = fbm(x * .03 + 200, z * .03 + 90, 2);
      if (w < .43 && r() < .7) continue; if (!free(x, z, 1.1, 6.5)) continue;
      const k = r() < .16 ? 'rock' : pickOne(r, TREES[biome]); solid(put(k, x, z, k === 'rock' ? rnd(.6, 2) : rnd(.75, 1.4)));
    }
    // ground cover: nothing here can be bumped into
    const cover = { meadow: ['grass', 'grass', 'flowers', 'lavender', 'mushroom', 'bush', 'reeds'], desert: ['grass', 'pebbles', 'pebbles', 'bush', 'bones', 'flowers'], snow: ['pebbles', 'grass', 'bush', 'reeds', 'stump'], autumn: ['grass', 'mushroom', 'mushroom', 'leaves', 'bush', 'stump', 'flowers'], tropic: ['grass', 'flowers', 'fern', 'fern', 'shell', 'bush', 'flowers'], dusk: ['grass', 'mushroom', 'mushroom', 'lavender', 'bush', 'pebbles'] }[biome];
    for (let t = 0, nC = area / (i.r > 90 ? 22 : 13); t < nC; t++) { if (t % 250 === 249) yield;
      const a = rnd(0, 6.283), d = Math.sqrt(r()) * i.r * 1.08; let x = i.x + Math.cos(a) * d, z = i.z + Math.sin(a) * d; const kk = clamp(Math.round((z - M.z0) / STEP), 0, M.NZ - 1) * M.NX + clamp(Math.round((x - M.x0) / STEP), 0, M.NX - 1);
      if (M.IN[kk] < 1.5 || M.RD[kk] < 5.6) continue; const k = pickOne(r, cover); put(k, x, z, rnd(.7, 1.35)); if (r() < .5) put(k, x + rnd(-1.6, 1.6), z + rnd(-1.6, 1.6), rnd(.6, 1.1));
    }
    yield;
  }
  // along the road: poles with lamps, fences, signs, stones
  for (const { path, land, own } of M.routes) for (let i = 8, n = path.length; i < n - 6; i++) if (land[i] && own[i] && land[i - 5] && land[Math.min(n - 1, i + 5)]) {
    if (i % 40 === 0) yield; const [x, z] = path[i], dx = path[i + 1][0] - x, dz = path[i + 1][1] - z, l = Math.hypot(dx, dz) || 1, nx = -dz / l, nz = dx / l, yaw = Math.atan2(-dx, -dz), side = (i / 40 | 0) % 2 ? 1 : -1;
    if (i % 17 === 0) { const X = x + nx * side * 7.2, Z = z + nz * side * 7.2; if (free(X, Z, .3, 6)) solid(put('pole', X, Z, 1, yaw + (side > 0 ? 0 : Math.PI))) }
    else if (i % 2 === 0 && (i / 26 | 0) % 3 === 1) { const X = x - nx * side * 6.8, Z = z - nz * side * 6.8; if (free(X, Z, .2, 5.6)) put('fence', X, Z, 1, yaw) }
    if (i % 5 === 0) { const s = r() < .5 ? 1 : -1, X = x + nx * s * rnd(5.4, 7), Z = z + nz * s * rnd(5.4, 7); if (height(M, X, Z) > 1.5) put(pickOne(r, ['pebbles', 'grass', 'flowers', 'grass']), X, Z, rnd(.7, 1.2)) }
  }
  // out at sea: boats, buoys and rocks
  for (let i = 0; i < 26 + isl.length; i++) { const q = isl[r() * isl.length | 0], a = rnd(0, 6.283), d = q.r * 1.2 + rnd(10, 60), x = q.x + Math.cos(a) * d, z = q.z + Math.sin(a) * d; if (height(M, x, z) < -7) props.push({ k: pickOne(r, ['boat', 'buoy', 'searock', 'searock', 'boat']), x, y: 0, z, s: rnd(.8, 1.5), yaw: rnd(0, 6.283), v: r() }) }
}
const pickOne = (r, a) => a[r() * a.length | 0];

export const POOL = { n: '0183020415715100000d001100300300303044521112271000420181033192020001003202005182201434001011600331000130322202802060000111102000202330024241c250a002020523070303210133205511213358050341322021252002134431902d012401171721057a11012000004014002230110002131e01124002211040205101102600058433010703511400010410501000211303000041052000100010400444010110412441120321112037212020031121320030600180400103020102255130121000422001004013070042100502230083010001010300321113125105633117217311102400151036000020041191', x: '0010000000010000000000000000000002100000000012000000010000000000000100010000000110110001000000000120000000000100100000000011000000000000000000000000100000000000000000010000000000010000000000000000000101000000000000100000100001000000000010200000000001100100000000000000001000000011000100100000000000100100000000000000001000121010000000000120000000100010101000000000000000000000000100000100000000000000' };
export const mapNo = (level, k, v = parseInt(POOL[level][k], 36)) => hashStr('hopper-map:' + level + k) % 27000000 * 36 + v;
export const anyMap = (level, x) => mapNo(level, Math.min(POOL[level].length - 1, Math.floor(x * POOL[level].length)));
