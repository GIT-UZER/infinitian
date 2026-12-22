// Island Hopper: the day's map and the car, with no graphics, so the page, the server and tools/hopper-days.mjs all share it.
// Everything comes from the date: same day, same map for everyone. No AI and no downloads are involved.
export const TPS = 120;          // physics steps a second; times are counted in steps
export const GHOST_EVERY = 12;   // a ghost is one snapshot every this many steps
export const GOAL_R = 7;
export const MAPS = 3;             // goes up when the map maker changes, so times from different maps never share a board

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
export const DAYS = '00lya0c010l000j400fq00jl30fp10bv00rzk0kc10jj80hv30t520ul10o800ff10ht00mm80rs10n200fy40mg30tk30vj60j420t320gg10l210i100ew00im010y30it40en00gh10g820q440kx10ae00k520uk60wp20jv10po30kw00q100f320fn00hj20df20d700f900gl00qh10gy00d610jd20lw00nd20ej20cn00ud30zo00mj10sq20gv20em00q410fr30nz10ec10i730ew00f010ey00mj40k400k780fa20hv60op30og20cq00ce30n730ln00bg60od00p730n800tv00kc00bz00qt10hk20ve10nh00dc00m100e760ef60as20l730e140hm10yv00ks10ft00n800dv10h300cr00gf10pp00i500od00vi00fj00h310wk50jy30p500iw00gq10fm40ie00c130oa00qm10bv20br00hs10mo60ty20f530un00a030q710fi30ff20rx00hb20qo20lh30i820ss10qy70ri30hm30n010d900qy30k320hv00kg00mq00on50ir20o310cya0kw40f430fe60ue10ef90p820r600wb60dg00y310ev30rr30mt10ct40fh00cr10jj10c410gq00ow20ut00cr00nf20fk20bz00ql40hx00oh00vv00e320jj20dx10nl40i910gw00lb00l020hg00q120ll00na50rj00t120mq00da00do10ii00ei30po10g340wo30mq20f800qi10cg00mw10tv00fu00ny90h7a0rp10jj20ob40tk40cj20kl40pg40qm20kt30qy00c010gy30e000ou90fv00vl00ht30uy00dc60qr10d520j910sk20ko00en00nz00eu20w020fj10ba10qa00f430dve0mx40in20nh10up50fs00db30di50bn00mg10n900n950eu30rw00m800jj30w920fr70sl10n650lr20x500bm30lk00jb90d000qt30hw00gw10kv10r440gn60io00n810mw00g120jka0fc00oz00w200e710h810oe30vp60qw00w140kg10s020rt10pg10ir00o420im00th40ek90px20xi50je00ej00ig30xl30kw00ec60n400p310iq30u710nj10ke20d400mu10os00ds10q000hf40h160jv10q850gl30od50qx70fn30bu10fb10cv00ct00u600e700fp00v230fi10lb10op00hj00hk00cu30h600hy00sh90me10tk20sp40pu00jd00vs10fa30t100hx30kj00l000ug40dr00sy00iv00il00dp10mx10oe10nj20ne00q520py80ul70ls10p210o700oc20bm00co20jk00uu20ge00ep00k300cg40pd00lw20nu00v000fi10g410dr20mg30ih00pq10sr70lk00tf10n600gc20s900od10bc00cb00ug00c800lv00mv10g600c120il00ru10dk10fg00dn00h010gz00eb60k730oe00ei10st30ln00ek40g320f900ez90e330tz20kk00q600lb10kf30c400nq00uo00sy00dq30jh10kt00of20us30mpe0i100ol00jt00o700fl10b400jr40ni60f7010l30pz80ju00i030dd10qx20pk10us10ca40wp10nc70gz10ei10co60f840mb00v100m340or00l500nx00w600ct00su10at00js20h900fk00s520p510md20p120nm10id20ph20mp10oa00ne00xx70p930cc00wf20hn10qs40qg00jd50pw40fg30rk20e700dj00ti10hc10qh00c520iu20ox30gn10e230ds20z110rl00pk60xr00ih50nq00ey00sx20pf20pc00uu30hm10pz50rv00gg20ej60rd20td00bx70la10cd30qq00s640iy40ko00o010pd20mn40t210no50dj10dr10s230mv10h340ev00g130l020c220la20rd00nu00sm20bw20im20d360rz10lc40t230mg30dj50fr00cd10vn10ed00et00g720km00mn30d610lc20f830uq20gr10jv30c010dd00l470jcc0jq20rt00ja00o040k000rw00hk40ld70j230l550he40gt30o670c030hq00lt30hu10j210ay50fq10hx00m900fo20dz00dd40pf20iw50ya10mhb0vn10cy40rq30no60kb00ts00wf20hv00p740ex30ok10rz00ge50np40h860h950d830if00gz60hg20hmc0gl10lm00dx20br10k120ny00iy10pi20ju50qf20fs20kq50x190dl20ot10bz10pq70dt20et10s640n120ng10dj10l910tp10ht00j120cs00h410fw20mk40fu10m070qf20cq30n300e000nr00gb00m600h000vh00fz30g140gx00bz00b410ha20hs10e1c0nk10pd10ol40h130rc10st70l210gx10id30dl40gp00sq00crd0en30rt20iw10hy80ei10eq10kt10dc00im10g610j220u110ez00qj40l910ip00uf30q710js20ng20rl10hi00jn10bp20vd20bz00uvb0r320fw00jr20ty10hw00es20r710mo30ei20d410v510vb00q330k810bx10do20ue30pm10fg60q200q010jn10e620bf00dx00k500oj50tb00rm40d930ih10l100wy00jp10ja10s500ky00ib00fi10px20ii10qh00ow00gda0hj50ie30hzc0dr10ig10im60qn10id20op30v200fb30l610g940hp00fc30ac10i110cr10kh10et20oh00sf20ss20h300mw40m120h400lr70do00cl10g300om30lu10qy10ge90e4b0nv10iv40lu10oq30oo40n610jb90lo10lq00d840ad10ix60i310kc40qo10pf20ib00tx10l700dg10nf20p720de30ga00tp40d210g520ej30ck00ob30oj00i710j230gz00mdg0lm00oc00ez60oy30kj10g310iw30lp40n440s810d730ev00h020jf20ll00gc20f930jb10ig00eu00bs20cr00gp10km30e810hz30dk20ix00jf00cz00x500od00gn10e120lm00ms10rh00lb10l500gb00ca30pf30g680oq00hq20hn00s620cn10cm10j610k210hr00lg20oz10p850mf00pd00i910kj00g620ij40np00ph50ee80rq50f900d200kr40rx00tl00d6a0rx40g020gt20gn30h700hc00e300fb00y400m310hy10p300dz40im00i600ih10o700jq40n010nx60lw00gz20d600q000q500lk20qv40g220p800mg00ca00e980rz10je20h610ru00xs00h600tj00u4e0bp90fs90nt00fb20ew10rx20k640fq00n240kw20g260s020h610iu00pr10ib10nb40ct00plb0m210bs00pp10b160oy00jo30mxf0uo10ly10mk40ly10yc00wa10dk70lz00k510na20ry00jq10gp00fk10sw00kt00d8011s00eqa0sf00fa00f320dp10lo10qb10cg00tc70el00l700mw30h430tl00dz00v820h710dc40di00qo00oc00jp00og10en30h200wp00bm40kx10ln60hna0m050f840jj70hf30kh00cf00g720f300db10jh30dz00c180t820dw20wo30bg00ex00p240ji10f200pq40rv00tz50cx10j020hq20cy10o6c0cz50m360js60eo00u500e000jc60m430gv10gp20cz00mq00rx00is30lm90yq10vw20fi10c800ha70g200d820r020h020n230tq00e510ni20jz00jpa0dg20bq30it10lq00pb00ey00o730ki60jd10dn20l550nr50ku00pr00l360do20gu50g300ff20b800lu60ml10me30fh00rb10p500r900l700jl00ew40kx80qs00hz10c400bf40i140fg90cy10b700gi00od20dm20ce10gq00fa10hx30s530pm00ml10da00kr20m700ml20rf10o810cb00i510cr80i800vm00gg00ez00jc10lr00d830dj30k430fz50cv00oy30gm00ko00sz70nc00fb10jk10bq00d440v910vx00dx20es30kt20ir50wl00j300ec10o540df20oc00p410ik00bc30g090gp10dt00w630il40qc00v370j500so10ee20rd00wf10qp10iw00ce30o010jp30el50na00cta0hl10n510rc80nt10gv30gr20ce40mb20q300dk10u200id10do00nr00lg10vt00l220i710nd30hu00kz10km40c4109c10qt20di30gt00pm30cx00p840gg00it00i170hn50vv00dj10g800pr40ju30gx30hf50qr20sq20oi30p8e0iy30ts20qp30g120na20f850nb00fv20mk20bj40ws60xl00u200p210hn20dc00x240gr30ro10dw00lc10cy50jf10d600mi10c400gb10qf00lna0lt30dv40f920t220iq10rk00l520rqb0g320on70pz20d700bx10ok30mp00e120lq10gq00lm10pp30r220or30ec00pk00l820ja40in20d400ux00j210da40eh00i910pb10dr10p810js10q510re00sd00iq80rx60k420mc00mi40jj30bw20d930j200g5a0d900kd30mn10sd20qr90nu00fb40st40qx10ph50kb20ld20gi00ej10il30am20eb10ct20d730fo60n200il60e410do40d2d0k7c0lk00ib00be30qo20nyb0dn10ml30eq00lk30f060kz90f010g550ed70l420iq10ld10cu80ci10f310jk00rp00ed20p700dq00q410e100eb80tx20nr00kd30iq30j210hi10ir30hn60qv90cz10ig00e700e610dg60to00kr60ly40q610om00gf00sd10en10av30r930cp10lt00fu00cz00s620e200l340ph00lx10hi10xl00nl30q220p520ty00g700bm30h710eo30el10jq10sd30kn00h820fw10bn00ce00cp00k940g710pe60ce00xmb0b740iw20ny60r410cv60n470mf10xtb0l450xz00s210fg00eb10fs90pn40u510lx40cz10su10m080i300xj00vh00kn00i920jw10kx40k620rs00c000nw50l400go70gp80nz00mt30st00xi10oh00kq20j840bn10ic00pn00dr10ce20tp10id00fb00rh70mg20dx10o010do30eg00jy20ly20g500vp00kd20jn00bk20ps00bu00j530i740c200sr40h310njd0gc50ih00is00f420h920gz40lv00vq50ed60je90q200nn00ag10fn30rt30kh00qk00ft10cq10hd50ld40lg10fa00j200mw00cw40ok20th00ek50gn10j300fm00gf20nq30m400c240gw10ok40d800pj00ola0h220n200kp40wd00hj00kj10id00im00wn00nn20dk40fl30p260q3d0e030su50ki00sz30f810jv10vl10ol50cx20mp30r450xy10sh30g900g610qs10pj10iha0fo20r100im10h600bg10hs40zm00xi90ck00ii30y100cp50cj10f300pw00h930en20nm00p020hp00z450gu00bw50ru50l2d0ba20ii00ct10q510bx10k740k550rn10ld30bd60k700d900fw40oa00pc10ok00wt10oe50pr40jh00r100nra0cc10lj00dk10y210n770b630jt80qw00g630ik20ge10qe40et20gd10g000h900y520o480mg10ca10wp00mu30ame0vc80hg00gm20j620b060wn00it00cn20ki10hp60j930ez00jd20dg50er10jt90r900k150fo20pu10gl80gg00qf20h200t600qy00gd10j100kf20gi40bg70k220rb10gt20rt00ct50gu00g820l410r130k010vs40w500kt10dp10n100dv00nt10eg10h830i060g610e4012810lv00e700hd30fz30g700d740r300ni00l520ow60i610rw20cq30bp610e10q610wk40hs00n310u110p400o700gm10fo10an10mf40f400ql00d710qg10r240es00eu00qe10er60lf00id00iy00h0m0ll00lp20hd00ht00m200xm10kj00nl00tv40kh20sy10k130v400ti50d600ud00tw20b010u000mq20q380d410sd00mv40u080ch20cn00xh30sb30jc30dp00n910hb00n300cw40vl60i000o810km30mv10eq10qx10az30i6a0fx40cu00ko40v960iv00vn10j330fs00nu20nh20hs00i260v600mr00fj10da911v00is40k730f730r120cy70k510ef10std0nl00jv10ne20f630rc20wq00h000z400si10sh00hu10iz10p600fa50d000nf30cn60h430h520h200nv00jy';
export function dayInfo(day) { const i = Math.round((Date.parse(day) - Date.parse(DAY0)) / 864e5) * 4, s = i >= 0 ? DAYS.slice(i, i + 4) : ''; return s ? { variant: parseInt(s[0], 36), par: parseInt(s.slice(1), 36) / 10 } : { variant: 0, par: 0 } }
// ---------- numbered maps, for random mode and parties. Any number makes a map; the ones below are known to be finishable (one character each) ----------
export const POOL = { n: '0183020415715100000d001100300300303044521112271000420181033192020001003202005182201434001011600331000130322202802060000111102000202330024241c250a002020523070303210133205511213358050341322021252002134431902d012401171721057a11012000004014002230110002131e01124002211040205101102600058433010703511400010410501000211303000041052000100010400444010110412441120321112037212020031121320030600180400103020102255130121000422001004013070042100502230083010001010300321113125105633117217311102400151036000020041191', x: '0010000000010000000000000000000002100000000012000000010000000000000100010000000110110001000000000120000000000100100000000011000000000000000000000000100000000000000000010000000000010000000000000000000101000000000000100000100001000000000010200000000001100100000000000000001000000011000100100000000000100100000000000000001000121010000000000120000000100010101000000000000000000000000100000100000000000000', p: '0010002000203100100000100000000000001002000002011110123010030400000100000000000010001000210000100020000000001120000002000110000300000000000200000000000101100000000110101001000000012220100110000000001020000000000100000000111000101010000030010110001003200001000010000001101103010200200100000101001001011000001000121200020000010000120500000001020120100020310201001104010261001000000000100001101010010000' };
export const mapNo = (level, k, v = parseInt(POOL[level][k], 36)) => hashStr('hopper-map:' + level + k) % 27000000 * 36 + v;
export const anyMap = (level, x) => mapNo(level, Math.min(POOL[level].length - 1, Math.floor(x * POOL[level].length)));
export const goalOf = day => plan(day, dayInfo(day).variant).goal;
