// Hopper's cars: what they're called, what they cost and how they look. Every car drives exactly like the jeep, so times on the board stay fair.
// Front is -z. The wheels are always in the same four places, because the driving in hopper-core.js puts them there.
export const PAINT = [['Red', '#c23a35', '#8e2320', '#d4615a', '#ff8a78'], ['Orange', '#e07a2a', '#a8521a', '#eda05f', '#ffae5e'], ['Yellow', '#e6b82a', '#a8821a', '#f0d272', '#ffdc55'], ['Green', '#4c9a4f', '#2f6b38', '#78b97a', '#8fe28f'], ['Teal', '#1fa597', '#137065', '#5cc4b8', '#6ff0e0'],
  ['Blue', '#3a76c9', '#244f92', '#6f9fdd', '#7ec0ff'], ['Purple', '#7d55c0', '#54378a', '#a384d6', '#c3a2ff'], ['Pink', '#e0709f', '#a84672', '#ec9dbd', '#ff9ccb'], ['White', '#e9e6df', '#b5b0a8', '#f6f4ef', '#ffffff'], ['Black', '#34323c', '#1d1c24', '#55525f', '#c9c6d6']];
// own: the paint it comes in. spring: whether its springs show. ring: how high its jump ring sits
export const CARS = [
  { id: 'jeep', name: 'Jeep', price: 0, about: 'The one that started it all.', ring: 0, spring: true },
  { id: 'frog', name: 'Ribbit', price: 120, about: 'Big eyes, bigger hops.', ring: -.3, own: ['Frog green', '#78c02c', '#4a8a1c', '#a2dc5e', '#b4f06a'] },
  { id: 'rosso', name: 'Rosso', price: 350, about: 'A 60s racer with number 20 on the door.', ring: -.36, own: ['Racing red', '#d3141a', '#8c0d12', '#ea4a4c', '#ff7a74'] },
  { id: 'silver', name: 'Quicksilver', price: 550, about: 'Open wheels, open top, eight loud trumpets.', ring: -.3, own: ['Bare silver', '#aeb4c0', '#747b8a', '#d8dce4', '#e4ebf7'] },
  { id: 'vortex', name: 'Vortex', price: 800, about: 'A jet fighter that lost its wings.', ring: -.36, own: ['Steel blue', '#9fb4c2', '#6f8594', '#c4d4de', '#ffa04a'] },
];
// what you drive is one small number, the only thing a party has to share: the car times 20, plus its paint (10 is the paint it comes in). 0 to 9 are the jeep's colours, as they always were
export const OWN = 10, carOf = n => CARS[Math.floor(n / 20)] || CARS[0], inkOf = n => { const c = carOf(n), k = n % 20; return k < 10 ? k : c.own ? OWN : 0 }, lookNo = (car, ink) => CARS.indexOf(car) * 20 + ink, paintOf = n => { const c = carOf(n), k = inkOf(n); return k === OWN ? c.own : PAINT[k] || PAINT[0] };

export function makeCars({ THREE, part, box, cyl, ball, wedge, jeep, lamps, wheel: jeepWheel }) {
  const PI = Math.PI, DARK = '#15161c', BLACK = '#1f2027', GLASS = '#26323d', STEEL = '#b9c2cc', V2 = (x, y) => new THREE.Vector2(x, y);
  // finishes: [roughness, metalness]
  const FIN = { paint: [.3, .22], glass: [.06, .5], chrome: [.16, .95], rubber: [.95, 0], black: [.6, .1], lamp: [.12, .1] }, as = (f, ...l) => l.flat().map(p => Object.assign(p, { m: FIN[f] })), soft = (f, ...l) => l.flat().map(p => Object.assign(p, { m: FIN[f], s: 1 }));
  const mirror = f => [-1, 1].flatMap(f), up = (a, b, t) => a + (b - a) * t;
  // a smooth body: ovals strung along z. keys: [z, half width, bottom, top, how square]. A spot on it is z and how far around it is: 0 the belly, 1 the top
  const cut = (keys, z) => { let i = 0; while (i < keys.length - 2 && z > keys[i + 1][0]) i++; const a = keys[i], b = keys[i + 1], p = keys[i - 1] || a, q = keys[i + 2] || b, h = b[0] - a[0], t = Math.min(1, Math.max(0, (z - a[0]) / h)), t2 = t * t, t3 = t2 * t;
    return a.map((v, k) => { if (!k) return z; const s0 = p === a ? (b[k] - v) / h : (b[k] - p[k]) / (b[0] - p[0]), s1 = q === b ? (b[k] - v) / h : (q[k] - v) / (q[0] - a[0]); return (2 * t3 - 3 * t2 + 1) * v + (t3 - 2 * t2 + t) * h * s0 + (3 * t2 - 2 * t3) * b[k] + (t3 - t2) * h * s1 }) };
  const on = (keys, z, g, fat = 0) => { const [, w, lo, hi, e = 2.4] = cut(keys, z), s = Math.sin(g * PI), k = -Math.cos(g * PI); return [Math.sign(s) * Math.abs(s) ** (2 / e) * (Math.max(.001, w) + fat), (lo + hi) / 2 + Math.sign(k) * Math.abs(k) ** (2 / e) * (Math.max(.001, (hi - lo) / 2) + fat), z] };
  const mesh = (pos, idx, color) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos.flat(), 3)); g.setIndex(idx); g.computeVertexNormals(); return part(g, color) };
  // top: only from this far around, over the top and down to the same height on the other side, for glass laid on a body
  function hull(keys, color, { n = 34, m = 22, top = 0, fat = 0, z0 = keys[0][0], z1 = keys.at(-1)[0], cap = !top } = {}) {
    const pos = [], idx = [], row = m * 2 + 1; for (let i = 0; i <= n; i++) for (let j = 0; j < row; j++) { const u = j / m - 1; pos.push(on(keys, up(z0, z1, i / n), top ? 1 + u * (1 - top) : u, fat)) }
    for (let i = 0; i < n; i++) for (let j = 0; j < row - 1; j++) { const a = i * row + j, b = a + row; idx.push(a, a + 1, b, a + 1, b + 1, b) }
    if (cap) for (const i of [0, n]) { const c = pos.length, q = cut(keys, i ? z1 : z0); pos.push([0, (q[2] + q[3]) / 2, q[0]]); for (let j = 0; j < row - 1; j++) i ? idx.push(c, i * row + j, i * row + j + 1) : idx.push(c, i * row + j + 1, i * row + j) }
    return mesh(pos, idx, color);
  }
  // a round patch (or a ring, with a hole) stuck on a body, on the right with s = 1. sq makes it squarer, tip leans it
  function patch(keys, color, s, z, g, rz, rg, { hole = 0, fat = .015, sq = 2, tip = 0, n = 40, m = 6 } = {}) {
    const pos = [], idx = []; for (let i = 0; i <= m; i++) for (let j = 0; j <= n; j++) { const a = j / n * PI * 2, r = up(hole, 1, i / m), c = Math.cos(a), k = Math.sin(a), y = Math.sign(k) * Math.abs(k) ** (2 / sq) * r; pos.push(on(keys, z + Math.sign(c) * Math.abs(c) ** (2 / sq) * r * rz + y * tip, s * (g + y * rg), fat * (hole ? Math.sin((i / m) * PI) + .25 : 1))) }
    for (let i = 0; i < m; i++) for (let j = 0; j < n; j++) { const a = i * (n + 1) + j, b = a + n + 1; s > 0 ? idx.push(a, a + 1, b, a + 1, b + 1, b) : idx.push(a, b, a + 1, a + 1, b, b + 1) } return mesh(pos, idx, color);
  }
  const line = (keys, spots, r, color, fat = 0) => part(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(spots.map(([z, g]) => new THREE.Vector3(...on(keys, z, g, fat)))), 48, r, 8), color);
  // a sharp body: cuts along z, each a list of [x, y] from the belly to the top, joined with flat faces. side 0 makes both halves, 1 or -1 a pod on one side
  function shard(cuts, color, side = 0) {
    const pos = [], put = (...p) => pos.push(...p.flat()), n = cuts[0].length - 1;
    for (const s of side ? [side] : [-1, 1]) { const P = (c, k) => [c[k + 1][0] * s, c[k + 1][1], c[0]], tri = (a, b, c) => s > 0 ? put(a, b, c) : put(a, c, b);
      for (let i = 0; i < cuts.length - 1; i++) for (let k = 0; k < n - (side ? 0 : 1); k++) { const j = (k + 1) % n, a = P(cuts[i], k), b = P(cuts[i], j), c = P(cuts[i + 1], k), d = P(cuts[i + 1], j); tri(a, b, c); tri(b, d, c) }
      for (const [c, f] of [[cuts[0], 1], [cuts.at(-1), 0]]) { const l = [...Array(n).keys()].map(k => P(c, k)), o = side ? null : [0, (l[0][1] + l[n - 1][1]) / 2, c[0]]; if (o) l.push([0, l[n - 1][1], c[0]]), l.unshift([0, l[0][1], c[0]]); const mid = o || l.reduce((a, b) => a.map((v, i) => v + b[i] / n), [0, 0, 0]); for (let k = 0; k < l.length - (side ? 0 : 1); k++) f ? tri(mid, l[(k + 1) % l.length], l[k]) : tri(mid, l[k], l[(k + 1) % l.length]) } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); return part(g, color);
  }
  const disc = (r, w, c, x, y, z, n = 28) => cyl(r, r, w, n, c, x, y, z, 0, 0, PI / 2), hoop = (R, r, c, x, y, z, arc = PI * 2, ry = 0, rx = 0, rz = 0) => part(new THREE.TorusGeometry(R, r, 8, 28, arc), c, x, y, z, rx, ry, rz);
  const rod = (a, b, r, c, n = 7) => { const d = new THREE.Vector3(...b).sub(new THREE.Vector3(...a)), g = new THREE.CylinderGeometry(r, r, d.length(), n), q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize()); g.applyQuaternion(q); return part(g, c, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2) };
  // the dark hole a wheel sits in, with a painted lip over it
  const arches = (c, x, { r = .6, y = -.68, lip = .06 } = {}) => mirror(s => [-1.42, 1.42].flatMap(z => [...as('rubber', disc(r, .1, '#0d0e12', s * x, y, z)), ...soft('paint', hoop(r + .01, lip, c, s * (x + .03), y, z, PI, PI / 2))]));

  const FROG = [[-1.98, .62, -.62, -.18, 2.6], [-1.8, .93, -.78, .08, 2.8], [-1.3, 1.05, -.84, .34, 2.6], [-.6, 1.07, -.84, .82, 2.3], [.2, 1.07, -.84, 1.02, 2.2], [1, 1.05, -.84, .86, 2.3], [1.65, .96, -.8, .42, 2.5], [1.98, .66, -.66, -.02, 2.6]];
  function frog(a, b, c) {
    const keys = FROG;
    return [...soft('paint', hull(keys, a, { n: 40, m: 26 })), ...soft('glass', hull(keys, GLASS, { top: .7, fat: .014, z0: -1.12, z1: -.3, n: 14, m: 14 }), hull(keys, GLASS, { top: .74, fat: .014, z0: .9, z1: 1.5, n: 10, m: 14 })),
      // the round side windows, with a warm seat behind each
      ...mirror(s => [...soft('glass', patch(keys, '#2b3138', s, .16, .59, .74, .215, { fat: .016 })), ...soft('glass', patch(keys, '#b5642c', s, .3, .55, .3, .1, { fat: .022, sq: 3 })), ...soft('black', patch(keys, DARK, s, .16, .59, .82, .24, { hole: .9, fat: .035 }))]),
      // eyes
      ...mirror(s => [...soft('paint', ball(.36, 3, a, s * .66, .46, -1.2)), ...soft('chrome', hoop(.25, .045, '#dfe5ea', s * .71, .5, -1.49, PI * 2, -s * .22)), ...soft('lamp', part(new THREE.SphereGeometry(.24, 20, 14), '#f6f8f4', s * .7, .49, -1.42, 0, 0, 0, [1, 1, .5]), part(new THREE.SphereGeometry(.15, 18, 12), '#14161a', s * .72, .49, -1.51, 0, 0, 0, [1, 1, .4]), ball(.045, 2, '#ffffff', s * .72 - .05, .56, -1.575))]),
      // the mouth, the bumper and little nostrils
      ...soft('black', line(keys, [[-1.34, .6], [-1.62, .66], [-1.84, .76], [-1.9, 1], [-1.84, 1.24], [-1.62, 1.34], [-1.34, 1.4]], .024, '#1c3a0c')), ...as('black', box(1.1, .16, .1, DARK, 0, -.52, -1.96), box(1.2, .12, .2, BLACK, 0, -.76, -1.82), box(1.2, .14, .2, BLACK, 0, -.72, 1.86)), ...as('chrome', box(.8, .025, .05, STEEL, 0, -.52, -2.02)),
      ...arches(b, 1.0), ...as('black', ...mirror(s => box(.12, .14, 1.55, BLACK, s * 1.03, -.8, 0))), ...soft('paint', ...mirror(s => part(new THREE.SphereGeometry(.13, 14, 10), a, s * 1.12, .26, -.78, 0, 0, 0, [1.2, .7, .8])))];
  }
  const frogLamps = () => mirror(s => [patch(FROG, '#fffbe0', s, -1.86, .42, .05, .05), patch(FROG, '#ff3b3b', s, 1.8, .66, .07, .1, { sq: 3 })]);

  function rosso(a, b, c) {
    const low = [[-2.32, .34, -.62, -.4, 2.1], [-2.2, .62, -.76, -.24, 2.3], [-1.9, .84, -.84, -.08, 2.5], [-1.42, .95, -.86, .02, 2.7], [-.6, .98, -.86, .1, 2.9], [.3, 1, -.86, .14, 3], [1.1, 1, -.84, .16, 2.8], [1.7, .92, -.78, .14, 2.6], [2.06, .78, -.62, .12, 2.4]];
    const roof = [[-.86, .66, -.1, .06, 2.4], [-.45, .73, -.1, .38, 2.7], [-.1, .74, -.1, .6, 2.8], [.35, .74, -.1, .64, 2.7], [.9, .7, -.1, .54, 2.5], [1.45, .6, -.1, .34, 2.4], [1.95, .46, -.1, .12, 2.3]];
    const fender = (z, w, h, l) => mirror(s => part(new THREE.SphereGeometry(1, 26, 18), a, s * .8, -.36, z, 0, 0, 0, [w, h, l]));
    return [...soft('paint', hull(low, a, { n: 44, m: 24 }), ...fender(-1.4, .33, .62, .98), ...fender(1.36, .37, .68, .86), hull(roof, a, { n: 30, m: 18 })),
      // the windscreen, side windows and back window, laid over the cabin
      ...soft('glass', hull(roof, '#6f8996', { top: .64, fat: .014, z0: -.74, z1: -.2, n: 14, m: 14 }), hull(roof, '#3c4a55', { top: .7, fat: .014, z0: .98, z1: 1.62, n: 10, m: 12 })), ...as('glass', ...mirror(s => wedge(.03, .34, .78, .03, .6, '#7d95a2', s * .752, .3, .24, .05))), ...as('chrome', ...mirror(s => box(.025, .4, .035, STEEL, s * .765, .28, -.19)), ...mirror(s => box(.03, .025, .8, STEEL, s * .765, .12, .24))),
      // the kicked-up tail, the bonnet bulge with its louvres, and the slots behind the front wheels
      ...soft('paint', part(new THREE.SphereGeometry(1, 28, 16), a, 0, .08, 1.95, -.32, 0, 0, [.92, .075, .3])), ...soft('paint', part(new THREE.SphereGeometry(1, 20, 14), a, 0, -.02, -1.2, 0, 0, 0, [.26, .17, .95])),
      ...as('black', ...[-.2, 0, .2].map(x => box(.13, .03, .07, DARK, x, -.115 - Math.abs(x) * .1, -1.98, .3))), ...as('black', ...mirror(s => [-.52, -.34].map(z => box(.03, .42, .08, DARK, s * .99, -.3, z, -.16)))),
      // the oval mouth, spotlights and teardrop headlamps
      ...soft('chrome', part(new THREE.TorusGeometry(1, .09, 8, 36), STEEL, 0, -.47, -2.33, 0, 0, 0, [.46, .17, .5])), ...soft('black', part(new THREE.SphereGeometry(1, 24, 12), DARK, 0, -.47, -2.31, 0, 0, 0, [.44, .155, .05])),
      ...mirror(s => [...soft('chrome', part(new THREE.TorusGeometry(1, .08, 8, 30), STEEL, s * .8, .05, -2.05, .95, 0, s * .1, [.17, .3, .3])), ...soft('lamp', part(new THREE.SphereGeometry(1, 20, 14), '#dfeaf0', s * .8, .03, -2.03, .95, 0, s * .1, [.16, .285, .1]))]),
      // number 20, on a white disc
      ...mirror(s => as('lamp', disc(.33, .02, '#f7f6f0', s * 1.005, -.3, .42, 36))), ...mirror(s => as('black', ...digits('20', s, 1.02, -.3, .42))), ...arches(b, .97, { lip: .045 }), ...as('chrome', ...mirror(s => [-.28, -.42].map(x => cyl(.055, .055, .4, 12, STEEL, s * -x, -.86, 2.02, PI / 2)))), ...as('chrome', rod([-.5, .14, -.82], [.02, .22, -.62], .012, STEEL, 4), rod([.1, .14, -.82], [.55, .22, -.6], .012, STEEL, 4))];
  }
  // blocky figures for a door: seven strokes, like a clock's
  const SEG = { 0: 'abcdef', 2: 'abged' }, digits = (t, s, x, y, z) => [...t].flatMap((d, i) => { const o = (i - .5) * .27 * s * -1, w = .085, h = .16, L = { a: [0, h, 1], b: [w, h / 2, 0], c: [w, -h / 2, 0], d: [0, -h, 1], e: [-w, -h / 2, 0], f: [-w, h / 2, 0], g: [0, 0, 1] }; return [...SEG[d]].map(k => { const [u, v, flat] = L[k]; return box(.012, flat ? .05 : h + .05, flat ? w * 2 + .05 : .05, DARK, s * x, y + v, z + o - u * s) }) });
  const rossoLamps = () => [...mirror(s => [ball(.1, 2, '#fffbe0', s * .8, .02, -2.12), box(.2, .12, .06, '#fff4c8', s * .62, -.62, -2.27), box(.04, .05, .13, '#ff9a2c', s * .985, -.2, -1.98), disc(.06, .02, '#ff3b3b', 0, 0, 0)].slice(0, 3)), ...mirror(s => [cyl(.075, .075, .05, 14, '#ff3b3b', s * .58, -.12, 2.08, PI / 2), cyl(.055, .055, .05, 14, '#ffb21f', s * .38, -.12, 2.1, PI / 2)])];

  function silver(a, b, c) {
    const tub = [[-2.5, .34, -.62, -.36, 2.6], [-2.2, .4, -.7, -.22, 2.5], [-1.5, .47, -.78, 0, 2.5], [-.8, .55, -.82, .18, 2.6], [-.2, .6, -.84, .26, 2.7], [.5, .6, -.84, .26, 2.8], [.95, .54, -.82, .2, 2.7]], arm = (x0, y0, z0, x1, y1, z1, r = .026) => mirror(s => rod([s * x0, y0, z0], [s * x1, y1, z1], r, STEEL));
    return [...soft('paint', hull(tub, a, { n: 38, m: 20, cap: false })), ...soft('black', part(new THREE.SphereGeometry(1, 22, 12), '#0c0d11', 0, -.49, -2.47, 0, 0, 0, [.32, .12, .06])), ...soft('chrome', part(new THREE.TorusGeometry(1, .07, 8, 34), '#e3e7ee', 0, -.49, -2.49, 0, 0, 0, [.34, .135, .4])),
      // the cockpit: a dark hole, a smoked screen, the driver, the hoop
      ...soft('black', part(new THREE.SphereGeometry(1, 24, 14), '#101117', 0, .2, .14, 0, 0, 0, [.4, .1, .62])), ...soft('glass', part(new THREE.CylinderGeometry(.42, .52, .26, 28, 1, true, PI * .52, PI * .96), '#39454f', 0, .32, -.02, 0, 0, 0, [1, 1, 1.25]), part(new THREE.CylinderGeometry(.41, .51, .26, 28, 1, true, PI * .52, PI * .96).scale(-1, 1, 1), '#39454f', 0, .32, -.02, 0, 0, 0, [1, 1, 1.25])),
      ...soft('paint', ball(.23, 3, '#f2efe6', 0, .5, .3)), ...as('black', box(.36, .11, .1, DARK, 0, .5, .1)), ...soft('paint', part(new THREE.TorusGeometry(.215, .035, 6, 24), '#d8392e', 0, .55, .3, PI / 2)), ...as('black', box(.44, .3, .3, '#2b4f9c', 0, .2, .36)),
      ...soft('chrome', hoop(.3, .032, '#dfe4ea', 0, .42, .78, PI), rod([-.3, .42, .78], [-.3, .1, .78], .032, '#dfe4ea'), rod([.3, .42, .78], [.3, .1, .78], .032, '#dfe4ea'), rod([-.2, .64, .78], [-.3, .05, 1.5], .022, '#dfe4ea'), rod([.2, .64, .78], [.3, .05, 1.5], .022, '#dfe4ea')),
      ...mirror(s => [...soft('chrome', part(new THREE.SphereGeometry(.11, 16, 12), '#e6eaf0', s * .68, .36, -.36, 0, 0, 0, [1, .85, 1.3])), ...as('chrome', rod([s * .52, .2, -.3], [s * .66, .33, -.34], .016, STEEL))]),
      // the engine, out in the open
      ...as('black', box(.62, .5, 1.05, '#24262e', 0, -.4, 1.42), wedge(.3, .3, .95, .24, .95, BLACK, -.26, -.02, 1.4), wedge(.3, .3, .95, .24, .95, BLACK, .26, -.02, 1.4)), ...as('chrome', box(.36, .36, .5, '#9aa1ac', 0, -.42, 2.12)), ...[1.05, 1.28, 1.51, 1.74].flatMap(z => mirror(s => soft('chrome', cyl(.085, .045, .3, 14, '#e8ecf1', s * .11, .28, z, 0, 0, s * -.12)))),
      ...mirror(s => [...[1.1, 1.33, 1.56, 1.79].flatMap(z => soft('chrome', rod([s * .38, -.12, z], [s * .56, -.36, z + .12], .035, '#d9c9ae', 8))), ...soft('chrome', rod([s * .56, -.38, 1.2], [s * .5, -.42, 2.6], .055, '#d9c9ae', 12), cyl(.085, .07, .3, 14, '#c9ccd2', s * .5, -.42, 2.66, PI / 2))]),
      // arms out to the wheels
      ...as('chrome', ...arm(.4, -.24, -1.62, .98, -.5, -1.42), ...arm(.44, -.24, -1.15, .98, -.5, -1.42), ...arm(.4, -.7, -1.68, .98, -.84, -1.42), ...arm(.46, -.7, -1.1, .98, -.84, -1.42), ...arm(.3, -.2, 1.05, .98, -.5, 1.42), ...arm(.2, -.3, 2.1, .98, -.5, 1.42), ...arm(.3, -.74, 1.1, .98, -.84, 1.42), ...arm(.2, -.6, 2.15, .98, -.84, 1.42)), ...mirror(s => [-1.32, 1.6].flatMap(z => [...as('black', rod([s * .5, -.12, z], [s * .82, -.76, z], .03, '#2b2d35')), ...[0, 1, 2, 3, 4, 5].map(i => Object.assign(hoop(.065, .018, '#d8dde4', s * up(.56, .76, i / 5), up(-.24, -.64, i / 5), z, PI * 2, 0, PI / 2), { m: FIN.chrome }))]))];
  }
  const silverLamps = () => [box(.16, .1, .06, '#ff3b3b', 0, -.3, 2.4)];

  function vortex(a, b, c) {
    const O = '#ff6a1c';
    return [...as('paint',
      // the pointed middle, two pods over the front wheels, and the broad back
      shard([[-2.42, [.05, -.6], [.3, -.52], [.24, -.42], [.0, -.38]], [-1.9, [.2, -.76], [.44, -.5], [.34, -.2], [0, -.16]], [-1.1, [.4, -.82], [.6, -.36], [.46, .04], [0, .1]], [-.3, [.6, -.84], [.72, -.3], [.6, .16], [0, .26]]], a),
      ...mirror(s => shard([[-2.24, [.62, -.56], [1.0, -.62], [.98, -.4], [.7, -.36]], [-1.95, [.6, -.6], [1.1, -.66], [1.08, -.2], [.72, -.1]], [-1.42, [.6, -.5], [1.13, -.5], [1.1, .02], [.76, .14]], [-.75, [.6, -.6], [1.12, -.6], [1.06, .02], [.66, .16]], [-.2, [.5, -.6], [.98, -.6], [.94, -.02], [.5, .22]]], a, s)),
      shard([[-.5, [.6, -.86], [.92, -.7], [.8, -.06], [.5, .2]], [.35, [.8, -.86], [1.0, -.62], [.98, .1], [.52, .42]], [1.1, [.8, -.84], [1.12, -.5], [1.1, .22], [.5, .5]], [1.75, [.8, -.76], [1.12, -.46], [1.02, .24], [.46, .4]], [2.2, [.6, -.5], [.98, -.36], [.88, .1], [.4, .22]]], a),
      shard([[.3, [.4, .3], [.5, .36], [.38, .66], [0, .7]], [1.1, [.4, .3], [.46, .42], [.3, .62], [0, .66]], [2, [.3, .1], [.34, .22], [.2, .34], [0, .36]]], c)),
      // the canopy: orange glass with black frames
      ...as('glass', shard([[-1.24, [.02, .06], [.3, .06], [.26, .08], [0, .1]], [-.62, [.3, .1], [.56, .16], [.4, .38], [0, .42]], [-.05, [.4, .1], [.62, .2], [.42, .64], [0, .7]], [.5, [.4, .1], [.6, .24], [.4, .66], [0, .71]]], '#b8431a')), ...as('black', shard([[-1.7, [.02, -.12], [.2, -.1], [.18, -.08], [0, -.06]], [-1.24, [.02, .04], [.33, .06], [.28, .1], [0, .115]], [-.98, [.1, .06], [.4, .1], [.33, .18], [0, .2]]], BLACK), ...mirror(s => [rod([s * .4, .39, -.62], [s * .43, .67, -.03], .022, BLACK, 4), rod([s * .43, .66, -.05], [s * .63, .2, .02], .024, BLACK, 4), rod([s * .43, .67, -.03], [s * .4, .68, .52], .022, BLACK, 4)])),
      // the blades along the ground, the dark cuts in the sides, the lamps
      ...as('black', ...mirror(s => [shard([[-2.52, [.56, -.86], [1.12, -.84], [1.1, -.8], [.56, -.8]], [-1.9, [.4, -.92], [1.2, -.92], [1.2, -.7], [.4, -.76]]], BLACK, s), shard([[-2.5, [1.08, -.86], [1.14, -.86], [1.14, -.74], [1.08, -.74]], [-1.96, [1.1, -.9], [1.2, -.9], [1.2, -.48], [1.12, -.48]]], BLACK, s), box(.1, .16, 1.9, BLACK, s * 1.02, -.88, 0), shard([[-.72, [.94, -.62], [1.125, -.62], [1.1, -.2], [.94, -.2]], [-.1, [.9, -.72], [1.03, -.72], [1.0, -.42], [.9, -.42]]], DARK, s), shard([[.05, [.9, -.72], [1.03, -.72], [1.02, -.62], [.9, -.62]], [.72, [.94, -.62], [1.1, -.62], [1.09, -.06], [.94, -.06]]], DARK, s), box(.3, .16, .06, '#30333c', s * .84, -.5, -2.25)]), box(.42, .12, .1, '#30333c', 0, -.56, -2.38), box(1.5, .3, .2, BLACK, 0, -.62, 2.12), ...[-.5, -.25, 0, .25, .5].map(x => box(.04, .3, .5, DARK, x, -.7, 2.2)), ...mirror(s => box(.05, .3, .5, BLACK, s * .82, .34, 2.02, -.1)), box(1.72, .05, .36, BLACK, 0, .5, 2.12, -.12)),
      ...as('lamp', ...mirror(s => [box(.05, .26, .05, O, s * .66, -.5, -2.27), box(.36, .05, .05, O, s * .84, -.62, -2.28)]), box(.3, .03, .06, O, 0, -.13, -1.62, -.2)), ...as('chrome', ...mirror(s => cyl(.12, .12, .2, 6, '#8b9099', s * .16, -.3, 2.24, PI / 2))), ...arches('#2a2c34', 1.07, { r: .57, lip: .02 })];
  }
  const vortexLamps = () => mirror(s => [box(.34, .045, .06, '#ffffff', s * .84, -.385, -2.26), box(.44, .05, .05, '#ff3b2b', s * .62, -.06, 2.22), box(.05, .16, .05, '#ff3b2b', s * .84, -.14, 2.2)]);

  // wheels: a round tyre with a groove or two, and a rim of its own for every car
  const tyre = (w, r = .5) => [...soft('rubber', part(new THREE.LatheGeometry([V2(.3, -w / 2), V2(r - .07, -w / 2), V2(r - .01, -w / 2 + .06), V2(r, -w * .2), V2(r, w * .2), V2(r - .01, w / 2 - .06), V2(r - .07, w / 2), V2(.3, w / 2)], 36), '#1c1d23', 0, 0, 0, 0, 0, PI / 2)), ...as('rubber', ...[-.25, 0, .25].map(k => disc(r + .004, .016, '#0d0d11', k * w, 0, 0, 36)))];
  const rim = (w, c, back = '#17181d') => [...as('black', disc(.31, w * .86, back, 0, 0, 0)), ...mirror(s => soft('chrome', hoop(.32, .035, c, s * w * .48, 0, 0, PI * 2, PI / 2)))], spokes = (n, w, c, f) => mirror(s => [...Array(n).keys()].flatMap(i => { const g = i / n * PI * 2; return f(s * w * .47, g, s) }).map(p => Object.assign(p, { m: FIN.chrome }))), bar = (x, g, r0, r1, t, c, skew = 0) => rod([x, Math.cos(g) * r0, Math.sin(g) * r0], [x, Math.cos(g + skew) * r1, Math.sin(g + skew) * r1], t, c, 4);
  const wheels = {
    jeep: () => jeepWheel().map((p, i) => Object.assign(p, { m: i === 1 ? FIN.chrome : FIN.rubber })),
    frog: () => [...tyre(.36), ...rim(.36, '#dfe4ea'), ...spokes(5, .36, 0, (x, g) => [bar(x, g - .16, .06, .31, .032, '#dfe4ea', .1), bar(x, g + .16, .06, .31, .032, '#dfe4ea', -.1)]), ...as('chrome', disc(.075, .4, '#eef1f4', 0, 0, 0, 14))],
    rosso: () => [...tyre(.38), ...rim(.38, '#d5dae0', '#3a3d45'), ...spokes(18, .38, 0, (x, g) => [bar(x * .96, g, .05, .31, .009, '#dfe4ea', .5), bar(x * .8, g, .05, .31, .009, '#dfe4ea', -.5)]), ...as('chrome', disc(.07, .44, '#eef1f4', 0, 0, 0, 12), box(.46, .22, .045, '#eef1f4'), box(.46, .045, .22, '#eef1f4'))],
    silver: () => [...tyre(.56, .53), ...rim(.56, '#eceff3', '#8d939d'), ...spokes(6, .56, 0, (x, g) => [bar(x * .8, g, .05, .3, .035, '#cfd5dc')]), ...as('chrome', disc(.09, .52, '#eef1f4', 0, 0, 0, 12))],
    vortex: () => [...tyre(.4, .52), ...rim(.4, '#ff6a1c'), ...spokes(5, .4, 0, (x, g, s) => [bar(x, g, .05, .22, .05, '#ff6a1c'), bar(x, g, .18, .34, .034, '#ff7a2c', .3 * s), bar(x, g, .18, .34, .034, '#ff7a2c', -.22 * s)]), ...as('black', disc(.07, .43, '#22242b', 0, 0, 0, 10))],
  };
  // the jeep's own parts get a shine that suits them: glass, steel, and rubber for the rest
  const SHINE = { '#c9dbe6': FIN.glass, '#53688a': FIN.glass, '#86b3c4': FIN.glass };
  const bodies = { jeep: (a, b, c) => jeep(a, b, c).map(p => Object.assign(p, { m: SHINE[p.hex] || FIN.paint })), frog, rosso, silver, vortex }, lights = { jeep: lamps, frog: frogLamps, rosso: rossoLamps, silver: silverLamps, vortex: vortexLamps };
  return { body: (n, a, b, c) => { const p = paintOf(n); return bodies[carOf(n).id](a || p[1], b || p[2], c || p[3]) }, lamps: n => lights[carOf(n).id](), wheel: n => wheels[carOf(n).id]() };
}
