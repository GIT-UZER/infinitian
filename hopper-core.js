// Island Hopper: the day's map and the car, with no graphics, so the page, the server and tools/hopper-days.mjs all share it.
// Everything comes from the date: same day, same map for everyone. No AI and no downloads are involved.
export const TPS = 120;          // physics steps a second; times are counted in steps
export const GHOST_EVERY = 12;   // a ghost is one snapshot every this many steps
export const GOAL_R = 7;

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
export const KINDS = { isles: 'Scattered islands', big: 'Big islands', mixed: 'Big and small islands' };
export function plan(day, variant = 0) {
  const seed = hashStr('island-hopper:' + day + ':' + variant), r = mulberry(seed), rnd = (a, b) => a + r() * (b - a);
  const k = r(), kind = k < .42 ? 'isles' : k < .72 ? 'big' : 'mixed', biome = BIOMES[r() * BIOMES.length | 0];
  const target = 900 + Math.pow(r(), 1.2) * 1900;   // how far it is: some days a sprint, some days a journey
  const size = () => kind === 'isles' ? rnd(34, 66) : kind === 'big' ? rnd(125, 205) : r() < .45 ? rnd(110, 170) : rnd(34, 64);
  const isl = []; let a = rnd(0, 6.283), len = 0;
  const r0 = kind === 'isles' ? 44 : 75;
  isl.push({ x: -Math.sin(a) * r0 * .5, z: -Math.cos(a) * r0 * .5, r: r0, e: 3.2, main: true, a });
  while (len < target && isl.length < 40) {
    const p = isl[isl.length - 1]; let ok = null;
    for (let t = 0; t < 14 && !ok; t++) {
      const na = p.a + rnd(-1, 1) * (.75 + t * .06), rr = size(), d = p.r + rr + rnd(9, 19), x = p.x - Math.sin(na) * d, z = p.z - Math.cos(na) * d;
      if (isl.every((q, i) => i === isl.length - 1 || Math.hypot(q.x - x, q.z - z) > q.r + rr + 34)) ok = { x, z, r: rr, e: clamp(p.e + rnd(-1.4, 1.4), 2.6, 6.5), main: true, a: na };
    }
    if (!ok) break;
    p.out = ok.a; len += Math.hypot(ok.x - p.x, ok.z - p.z); isl.push(ok);
  }
  const main = isl.length, last = isl[main - 1];
  // extra islands beside the way: other routes, and shortcuts for whoever spots them
  for (let i = 0, want = Math.ceil(main * (kind === 'big' ? 2.2 : 1.1)); i < want * 6 && isl.length < main + want; i++) {
    const p = isl[r() * main | 0], rr = rnd(16, 38), an = rnd(0, 6.283), d = p.r + rr + rnd(9, 18), x = p.x - Math.sin(an) * d, z = p.z - Math.cos(an) * d;
    if (isl.every(q => Math.hypot(q.x - x, q.z - z) > q.r + rr + 7)) isl.push({ x, z, r: rr, e: clamp(p.e + rnd(-1, 1.5), 2.6, 7), a: an });
  }
  const goal = { x: last.x - Math.sin(last.a) * last.r * .3, z: last.z - Math.cos(last.a) * last.r * .3 };
  // the way: control points, straight where it crosses water, wandering across the bigger islands
  const cp = [[0, 0]];
  for (let i = 0; i < main; i++) {
    const p = isl[i];
    if (i) { const ld = Math.min(20, p.r * .5); cp.push([p.x + Math.sin(p.a) * p.r, p.z + Math.cos(p.a) * p.r], [p.x + Math.sin(p.a) * (p.r - ld), p.z + Math.cos(p.a) * (p.r - ld)]) }
    if (p.r > 55 && i && i < main - 1) { const s = rnd(-.5, .5) * p.r; cp.push([p.x + Math.cos(p.a) * s, p.z - Math.sin(p.a) * s]) }
    if (i < main - 1) { const ld = Math.min(20, p.r * .5); cp.push([p.x - Math.sin(p.out) * (p.r - ld), p.z - Math.cos(p.out) * (p.r - ld)], [p.x - Math.sin(p.out) * p.r, p.z - Math.cos(p.out) * p.r]) }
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
  path.push([goal.x, goal.z]);
  const yaw = Math.atan2(-(path[4][0]), -(path[4][1]));
  return { day, variant, seed, kind, biome, isl, main, goal, path, yaw, rnd: r };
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
  const n = path.length, py = new Float32Array(n), land = new Uint8Array(n), at = (x, z) => clamp(Math.round((z - z0) / STEP), 0, NZ - 1) * NX + clamp(Math.round((x - x0) / STEP), 0, NX - 1);
  const isAt = (x, z) => { let best = -99, e = 3; for (const i of isl) { if (Math.abs(x - i.x) > i.r * 1.4 || Math.abs(z - i.z) > i.r * 1.4) continue; const t = inside(i, x, z); if (t > best) { best = t; e = i.e } } return [best, e] };
  for (let i = 0; i < n; i++) { const [t, e] = isAt(...path[i]); land[i] = t > 1 ? 1 : 0; py[i] = Math.max(e, H[at(...path[i])]) }
  for (let i = 0; i < 6; i++) land[i] = 1;
  for (let i = 0; i < n;) { if (!land[i]) { i++; continue } let j = i; while (j < n && land[j]) j++;   // even out each stretch of land
    const s = py.slice(i, j); for (let k = i; k < j; k++) { let sum = 0, c = 0; for (let q = Math.max(i, k - 9); q <= Math.min(j - 1, k + 9); q++) { sum += s[q - i]; c++ } py[k] = sum / c }
    // steep, but never steeper than the jeep can climb, and level where it meets the water, for the jumps
    const lim = k => .06 + .6 * Math.min(1, Math.min(k - i, j - 1 - k) / 16); for (let k = i + 1; k < j; k++) py[k] = Math.min(py[k], py[k - 1] + lim(k)); for (let k = j - 2; k >= i; k--) py[k] = Math.min(py[k], py[k + 1] + lim(k)); i = j }
  yield;
  const RY = new Float32Array(N), HALF = 5;
  for (let i = 0; i < n; i++) if (land[i]) {
    const [x, z] = path[i], c = Math.ceil(24 / STEP), a = Math.round((x - x0) / STEP), b = Math.round((z - z0) / STEP);
    for (let q = b - c; q <= b + c; q++) for (let p = a - c; p <= a + c; p++) if (p >= 0 && q >= 0 && p < NX && q < NZ) { const d = Math.hypot(x0 + p * STEP - x, z0 + q * STEP - z), k = q * NX + p; if (d < RD[k]) { RD[k] = d; RY[k] = py[i] } }
  }
  for (let k = 0; k < N; k++) if (RD[k] < 24 && IN[k] > -2.5) H[k] = lerp(H[k], RY[k], 1 - smooth((RD[k] - HALF - .5) / 17));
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
  } if (!(b & 15)) yield }

  const M = { ...P, x0, z0, NX, NZ, H, IN, SF, RD, py, land, decks: [], props: [], bins: new Map(), gaps: [] };
  // crossings: short gaps are left to the jump, wider ones get a ramp, and the widest (and a few others) a bridge
  for (let i = 1; i < n - 1; i++) if (land[i - 1] && !land[i]) {
    let j = i; while (j < n && !land[j]) j++; if (j >= n) break;
    let e = i - 1, f = j; while (e > 0 && height(M, ...path[e]) < py[i - 1] - .45) e--; while (f < n - 1 && height(M, ...path[f]) < py[j] - .45) f++;
    const [ax, az] = path[e], [bx, bz] = path[f], w = Math.hypot(bx - ax, bz - az), ya = py[e], yb = py[f], yaw = Math.atan2(-(bx - ax), -(bz - az)), g = { from: e, to: f, w, how: 'jump' }, dx = (bx - ax) / w, dz = (bz - az) / w;
    if (w > 27 || (w > 12 && r() < .17)) { g.how = 'bridge'; M.decks.push({ kind: 'bridge', x: (ax + bx) / 2, z: (az + bz) / 2, yaw, hw: 2.7, hl: w / 2 + 2.2, y0: ya + .12, y1: yb + .12 }) }
    else if (w > 13.5 || yb > ya + 1.2) { g.how = 'ramp'; const l = 11; M.decks.push({ kind: 'ramp', x: ax - dx * (l / 2 - 1), z: az - dz * (l / 2 - 1), yaw, hw: 3.6, hl: l / 2, y0: height(M, ax - dx * (l - 1), az - dz * (l - 1)) - .05, y1: ya + 1.5 + Math.max(0, w - 15) * .07 }) }
    M.gaps.push(g); i = j;
  }
  // more ramps, off the road: they fling you towards the extra islands
  for (const q of isl.slice(P.main)) {
    let p = null, d = 1e9; for (const m of isl) if (m !== q) { const e = Math.hypot(m.x - q.x, m.z - q.z) - m.r; if (e < d) { d = e; p = m } }
    if (r() < .3) continue; const w = Math.hypot(q.x - p.x, q.z - p.z), dx = (q.x - p.x) / w, dz = (q.z - p.z) / w; let s = Math.max(0, p.r * .4); while (s < w && isAt(p.x + dx * s, p.z + dz * s)[0] > 2) s += 1.5;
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
const TREES = { meadow: ['oak', 'oak', 'pine'], desert: ['cactus', 'cactus', 'dead'], snow: ['pine', 'pine', 'dead'], autumn: ['oak', 'pine', 'oak'], tropic: ['palm', 'palm', 'oak'] };
function* decorate(M, r, rnd, fbm) {
  const { isl, path, props, biome } = M, take = [];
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
    const want = Math.max(1, Math.round(i.r * i.r / 520)), first = i.r > 40 ? pickOne(r, ['mill', 'barn', 'house', 'tower']) : pickOne(r, ['house', 'light', 'tent', 'tower', 'house']);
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
    const area = 3.14 * i.r * i.r, nT = area / 95;
    for (let t = 0; t < nT; t++) {
      const a = rnd(0, 6.283), d = Math.sqrt(r()) * i.r * 1.05, x = i.x + Math.cos(a) * d, z = i.z + Math.sin(a) * d, w = fbm(x * .03 + 200, z * .03 + 90, 2);
      if (w < .43 && r() < .7) continue; if (!free(x, z, 1.1, 6.5)) continue;
      const k = r() < .16 ? 'rock' : pickOne(r, TREES[biome]); solid(put(k, x, z, k === 'rock' ? rnd(.6, 2) : rnd(.75, 1.4)));
    }
    // ground cover: nothing here can be bumped into
    const cover = { meadow: ['grass', 'grass', 'flowers', 'lavender', 'mushroom', 'bush', 'reeds'], desert: ['grass', 'pebbles', 'pebbles', 'bush', 'bones', 'flowers'], snow: ['pebbles', 'grass', 'bush', 'reeds', 'stump'], autumn: ['grass', 'mushroom', 'mushroom', 'leaves', 'bush', 'stump', 'flowers'], tropic: ['grass', 'flowers', 'fern', 'fern', 'shell', 'bush', 'flowers'] }[biome];
    for (let t = 0, nC = area / (i.r > 90 ? 22 : 13); t < nC; t++) {
      const a = rnd(0, 6.283), d = Math.sqrt(r()) * i.r * 1.08; let x = i.x + Math.cos(a) * d, z = i.z + Math.sin(a) * d; const kk = clamp(Math.round((z - M.z0) / STEP), 0, M.NZ - 1) * M.NX + clamp(Math.round((x - M.x0) / STEP), 0, M.NX - 1);
      if (M.IN[kk] < 1.5 || M.RD[kk] < 5.6) continue; const k = pickOne(r, cover); put(k, x, z, rnd(.7, 1.35)); if (r() < .5) put(k, x + rnd(-1.6, 1.6), z + rnd(-1.6, 1.6), rnd(.6, 1.1));
    }
    yield;
  }
  // along the road: poles with lamps, fences, signs, stones
  const n = path.length;
  for (let i = 8; i < n - 6; i++) if (M.land[i] && M.land[i - 5] && M.land[Math.min(n - 1, i + 5)]) {
    const [x, z] = path[i], dx = path[i + 1][0] - x, dz = path[i + 1][1] - z, l = Math.hypot(dx, dz) || 1, nx = -dz / l, nz = dx / l, yaw = Math.atan2(-dx, -dz), side = (i / 40 | 0) % 2 ? 1 : -1;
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
const G = 24, REST = .5, WR = .58, WX = 1.02, WY = -.3, WZ = 1.42, KS = 46, CS = 4.1;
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
    let N = KS * comp - CS * vn * (vn > 0 ? .75 : 1) + (comp > .42 ? (comp - .42) * 220 : 0); if (N < 0) N = 0; if (N > 90) N = 90;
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
    const N = Math.max(0, Math.min(pen, .5) * 260 - vn * 11), tX = ux - vn * nx, tY = uy - vn * ny, tZ = uz - vn * nz, tl = Math.sqrt(tX * tX + tY * tY + tZ * tZ) || 1, f = Math.min(N * .35, tl * 8) / tl; push(px, py, pz, nx * N - tX * f, ny * N - tY * f, nz * N - tZ * f);
  }
  if (c.on) c.touch = true;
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
export function driver(M) {
  const { path, land } = M, n = path.length; let at = 0;
  const jumps = M.gaps.filter(g => g.how !== 'bridge'), cur = new Float32Array(n), top = new Float32Array(n);
  for (let i = 6; i < n - 6; i++) { const a = Math.atan2(path[i][0] - path[i - 6][0], path[i][1] - path[i - 6][1]), b = Math.atan2(path[i + 6][0] - path[i][0], path[i + 6][1] - path[i][1]); let d = Math.abs(a - b); if (d > Math.PI) d = 2 * Math.PI - d; cur[i] = d / 9; if (land[i - 6] && land[i + 6]) top[i] = Math.max(0, (2 * M.py[i] - M.py[i - 6] - M.py[i + 6]) / 81) }
  return c => {
    let best = 1e9; for (let i = Math.max(0, at - 5); i < Math.min(n, at + 40); i++) { const d = Math.hypot(path[i][0] - c.x, path[i][1] - c.z); if (d < best) { best = d; at = i } }
    const v = Math.hypot(c.vx, c.vz), look = Math.min(n - 1, at + Math.round((6 + v * .32) / 1.5)), dx = path[look][0] - c.x, dz = path[look][1] - c.z, fx = -2 * (c.qx * c.qz + c.qy * c.qw), fz = -(1 - 2 * (c.qx * c.qx + c.qy * c.qy));
    let a = Math.atan2(dx, dz) - Math.atan2(fx, fz); while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI;
    let want = 40; for (let i = at; i < Math.min(n, at + 34); i++) { const k = cur[i], h = top[i]; if (h > .004) want = Math.min(want, Math.sqrt(24 / (h + k * 1.5) + Math.max(0, i - at - 2) * 1.5 * 14)); if (k > .004) want = Math.min(want, Math.sqrt(15 / k + Math.max(0, i - at - 4) * 1.5 * 16)) }
    let jump = false; const j = jumps.find(g => g.to > at); if (j) { const d = (j.from - at) * 1.5; if (d < 30 && at <= j.from + 1) want = Math.max(want, 17); if (d <= Math.max(1.5, v * .07) && at >= j.from - 4 && c.on) jump = true }
    return { gas: v < want - 1 ? 1 : v > want + 3 ? -1 : .3, steer: clamp(-a * 2.6, -1, 1), tilt: 0, jump, slide: false };
  };
}
export function drive(M, max = TPS * 200) { const c = newCar(M), d = driver(M), log = []; while (!c.done && !c.wet && c.t < max) { if (c.t % GHOST_EVERY === 0) snap(c, log); step(c, d(c), M) } snap(c, log); return { t: c.t, done: c.done, wet: c.wet, x: c.x, z: c.z, ghost: log } }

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
export const DAYS = '20lk111x00oc10bh00fs00k300g210c100qs00ea10jf00gl10ha00hh10pg00h800tb00m300uz10nl10np00eq00pp00b400cw00na00o000yo10jj10h800n110mv00ks00t900kk10fm00oj00ji00xy00li00sl00wy00xr10nt30iz00r410xh20he00gy00tc10rb00ff00gy20f300x100dz20s100jw10wb00ej10kr00wx00jd20jl30il10zd10s900qg00c800hi10ed00d8111q00fa00w700m500y300jk00q110rm00l200jq00os00c000j900mb00ej00zb20h100qf00ss00kl10l600ty00v700ic00xh00ct10cx10j6011d10f5116g20wh00sx00sy00iv00kp00oo00fm00h400d000h800iz00it10e910lb20rc20v600jq20oi00lz00k300g640cr20s000cs00p210t200fa10n900j500o400re00d110cj20gm30oy00ap10yo20r500h600y900ne00ro00lr10tt00qt00pc00ie10dv00s900eu10es00n500m500p700hl10l610cm00fa10qw00rf10pd10f910oz00fj10f300vq011f00yh20xn10pz00nl00xu10fm00jf00wa00nu00p310o6312500n700i900hh00s020io00ni00wu00f300os10k810oj10s920h500ks10dx20jd10hz10ud00ou00qz20v200tt00d900d300va10x820dw10h010s510nl00g310n600rq00n900q900mq40rp00qs00m300la00t100ik00oa00xh00dm10cr00ry00ur00c500sa00i520x320yc00xb00hq010r00ep10uk10dx00rp20ot10fu00gk00om00ia00yg10nt20ee10su20ej00dz20k900p530j900c400sh00dl00bn10qi20wc20p600nw00t510xx00ln00ju00hs10g320ux10ne00uy10i400bk10l400l900sd00qo20gu00g910o700jo10i5114d10tf00kr00gm40i300xa00r100vr00e810gl00qn012800v300vt10yu10rv00bp10rr10jj00mg10gu20gh10zo00ff10wt00ol00en10h300dj10ia00gd00ov00o700l330rx00w100ep00xe00uw00xb00f6010600h500yf00iz00ju00y710ge10gc20jj10u500w310bk10uf20m510g500fp10nj00tj00u800my00fo00hc00fe00na00jt00pj00wm10rg20uw00n400lm00zm10fr00q720rt00np00kh00uj00fu00u800i500m200bt00qq10q000v400cd10hi110200l500f700x000pb00pd10ol00eq00wi00tj40ed20us00kf00e000tl00lf00s300y100ht10j420l410gk10c500rq00p310em00n700zl00gk10se00p600mq00c810oi00bg00m600mp00gs00dv00fp10b600pl00j420vs00g000h600du00ui00dq00ez00d130rm00i120k400p000fe10k800gd10yg10vg00nk10li00fo00sm00t300wj00gl00vk10l2310i00t600d8211600oi00ji50ut00ff20ff10n000wy00em013800nx30i100hk00rj00ih00vt10zw00u430x800xe10nw00hl10f020da00yt00ut10kl20zw00l900qa00v250s110q310d900kg00q300fc00vp00fr00k000pg00ph00tm10fo00xj00m600pk20gj30pk00el00xs00gk010n00vv10kz00eb10tx00v400jx00dg00v310j7010s00c700qb00tb00t200rz20vm00sl10qh012j50vi30dy10vc00h200tt00r120qs00u220f610r310ze00h200h9010w00eb00bt00ki10co00tr00qo00t200ny00ow10oz00v210xf00mm00ik212r00js00cr10fz20wv40by00tm00d220l200fp00o900sh10r920nd00ph00p000pn010d00ds00kn211l00fw00ow10ib10eo00fx20k000nh00zc10no00d010mq10y200gt20bk20le00o4012800xg00jd00ll00nw30ug00qk00k100p500l3010e00xz210810pr211d00vl00le00ug00lp00hc00e930sk00r000g100xx00dd10oo20kk00o200v000uu00fi00gb00z600ki00yd00v720hc00ua20qe00fg00ip10md10ws20yh00lp40e100mi00h9011d00hx00gq00vr00c200tt00pr00zp10hr00ll10uy10k600cw00k200jw20m910lt00jp00ql20gq00ww00nq00uc00oi00ud00rj012820kd00nv00x200gt00d610fg10ws10pa10ml00jv00sl00e000mk00eu00np10q800yk00hi00th00xx00bg00ct10h400e700na00os10oz00g910lp00qk00i010wa10gi00wf113210yu016e00bo00qo00vn00ne00ib00u400br10lr00lj00is10g300by00ro00eg00sg00ze20m620bi00b800cw10wj10fu00j620rd00bx40f500fy00u700p900qd00k310g910l300ge00sn10kr00p600yg00e910wg10s200lp10cs00e300tu00gt10fo00uu00qp011910d100qr00da30e300q500yv00ok00el00f710jk10dr00ji00ol10q400k800kh00fn00f400fg00nu012k00fd20r200sr00j410rj10hi10ic00fa00ms00m520bb00ey00j500mi10tf00fo10ui10na00mw10kk10ft10rs10hq10te00tu00qn012200e800mh00l300cs010s00pk10vk00hi00f210py00lu00ul10wi00vn00ju00dv00cr00ut00vp00dj00ha10jl00p200yp00z710rx00qp20dr00ws00ch00e200gi10db20qa214n20de10fw10bk20m400nx10io00i500ui00il00mn10qc10tu00h720mk20bt00n800xc00wc30i500si00w100uy10ob00rb20mt00ha10he50na00uy60z900bc10tb00gr10n100j950gd00pq00yx10ds00dh00v700qj00gz00hl10m000o300rf00jv00nq00gl00b500wr00d720w220jv10ec10h210uw10c410ku00qn10ko00i600xe00oj00ol20dd00j400fe00gt00s6112r00rh30m000pu00um00e900j100qb10r300ec00sw10x800y500mk015c10qe00de00ez10bx310n00dh00j800h710yq00hn60ql10qv00mv00lp10mt00sd00p000yb00nw00qc00lr00ql30t520ow10k100bg00fr00mg00e020e300wy00u320qc20l1118p20np00c800e300fm10i4016z30ry10p300nf00r000tt00na20i300q600q6012d10o030i500p200jo00hw10g310b030dk00hr00q300hl00i610qd10t910wi10k300yh00kb00kf00j910jf00kv00qn00ei00n800jv00fb10cn00hm00jf00fa00e0011p30jh00sk10dc10f700jm00k200le00k300no00eb20dt00z900rc20gv111c00nz00kg00sj10fu00wb10py00al10b330nd20fk10l400rw30vr00cf10jh00co00j220d500cn00fz00iy00ct10zz20fx20zr00b500go10o110fs00v510sm010u00yu00an10jh10qm20cz00pc00e020mr10is00f300u500ie00l900mq00wu011530w910gd00r900ke00op213l00cm20ex00q300iw00u800cn00d120fc00al10lw10uj00s700ib00k840xj00x300vv00dh00n100f700o800ok10ne10dq30l130it00jn00ph00o800gp00ph30if10ea00w210m900ib30w000tt00rz00pa00ri00l220mg00en00j200q200i210dn20wd30cq00xb010z00l010z500pc00v500mw00km00el00n640xn00l100mf20yc00kq10go00pq00eo00sy00q400iy10cx00um20ey00gb00go00p4212c00do00eh00gz10w010v600p410l600l730ce00l200dg00s700kn00e300l810xw00dn00om00fh00yl20kg20jb00db00hu00de00eu00n500lc00cp10fg10gi00tp10ls00f500qw10mx10oy10gm00zu10fr311t00tc00gz00cl00dj00ta10ei214i00cr00zi00s710rn00fk10i1010800t000y400x600gf20hr20g400lm00m400mm20kz00ko00bb00k610sq00m320mh10pc109j00gf10th00ks00os10dc00nn40i530kc00io10md40he00d2014d00nf00s300zb00ia00dr40se00fe00ct00w5212630p220ru10np10kz00y600hr20m120b820s3015800tx00o210h500we010d116a20ny10eu00mu00sa00hr30ia00n100n000fm00hm00p020o900wd10w310si00dt10q600l800fm00qz10t800dq00qi00d410nv00nx00dv00g210g000oc10sv10nq30j200p400qk00js00x300kj00no20yg00m010dz00vz00i3013n10dz00wz00hq00sy30h700sb10vr20yu00kc10ft00nl00jw10wy20e700jn00i400wx30vp10w020o400hm10x000el00uy20gc00g810gn20o010u400h300r220hy015610hk00ra00wf10id00i920e010dl00hx00di00ww00gt00ce00lq00vu10fp00nw00sy00l510r550xz00f200xy50dm00i900i910ki10e000wu10fy10jc00tj00e220rd10im00rr00yl00hi20e9313r00lc20ha00x100kw10fi00b000qn10lr10ic00d410m740fn20um20hu10fv00xv10tb00h210em10co10aw00nw00xk00o600fn10e800ri20cx10dg10lt00j220f010wr20vf10ij00lq20s210mk00ca10hq00wm011o00p1015b10v700hc00xx00i420zh20km00l300e400tb10ef00u300ds10bv20ms00qr00xq00zr10um110o30vv10ga00tf00cj00fb00ve40sa00mm00gs10pb40qi00ts00kp00y800v220x110b620l000e000xr00xf20o900oa00io00fz00l600os10wz00sa010a00r600mb00g800fz20z010f020gw10e010uj20xi00f110ea00r900dz30ne00qd00wp00k2111m00of10va00ln00ek00ca20qw00cm00ke00i100tx00rw30u400pp60d000ej00k800hi20e400gl10mk00yu10oz00b420mp10lf00bu00pv00te00n600qm00fy00zr00nc00qc10dj10i700ks00kn10t500y200rx00f420qi10ju00fz111200gy00i800do00u710kx10gv00rp00rt00qn10wn00kt00jl00i510ip00uk00m730u300pr00kc10zl10k200bb010n00ny00cw00vh210j00u820uk00lc00v500fo10eq10o720b200ur00fx00y940k300vg00qu00st00iw00gt00af00oa10vr00yq20pr00ip10yq00ft20ka10gj00ps00hv00dg00s800r600wq012f00pu00cp00ge00fe10q400ev00ct00iy014x10k500t400ie10lz112y00mh20w200gv10gi00p400dj00wp00mf00co10xz00p600my00ib10lx00cz00gn10nz00q110wz00gc00ig00fz10i420n300rk10gk00nc10s540hi00w000z300p900pl00lu10yi00m900g300ha00fx00e5410j00j800co10oe10j8011z00ea00lg30ua00e300dn00g500lm00i530rf00kj10fj10n310f600wf10vp30st10l210ju00k000dc00z010rh10ed00ly00bx00ub00gf00wj00e230i900g000eb30qp10du00va10le00n700uj00tx210b00y700zo20qe00kl00df00ij20kd00v100ci00cy00nb10le00w500eh00gv00vc00g910ls00mr00kn10jg00oo00cp20yf00pf00go10f400ee10lw00k700th00h210tc00rl00ne00gq00r700ll20lc10vz00h900j520vn10hd00ff00h900lu00ud00ym00nw00z810vx10xb00qh10t200u5010400un00t020bw10vr00pw20p800v000vx00m900d810oi00lv00xn10z130he00e400q600ua10xq00do50u600lk00ot00rq10iw10fh10qr10bc00pj10ed00tc00mf20x4012y00wk20nc00qe10gx00tc114900k100tv00q100h800tn00xt00lx00nv00uu10f220d220el00hf00pw10et00jd00hu00ly10bv00v810de10d300sg10ue00jo00p000i100fj00zc111v10qc00n100fw00h300mu10ew';
export function dayInfo(day) { const i = Math.round((Date.parse(day) - Date.parse(DAY0)) / 864e5) * 4, s = i >= 0 ? DAYS.slice(i, i + 4) : ''; return s ? { variant: parseInt(s[0], 36), par: parseInt(s.slice(1), 36) / 10 } : { variant: 0, par: 0 } }
export const goalOf = day => plan(day, dayInfo(day).variant).goal;
