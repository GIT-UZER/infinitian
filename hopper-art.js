// Island Hopper's looks: the jeep, every prop, the ground, the sea and the sky. All of it is made here from simple shapes, so there are no model files to download.
import { height, ribbon, mulberry, GRASS, SAND, ROAD, ROCK, ICE, MUD, STEP, BOXES } from './hopper-core.js?v=15';
import { makeBuild } from './hopper-build.js?v=4';
import { makeCars } from './hopper-cars.js?v=1';

// the look: turquoise sea, soft plains, and steep ground in one deep colour, so every ridge and crater reads from far away
export const LOOK = {
  meadow: { sky: ['#4f9fd0', '#dcf0ec'], sea: ['#2b8f9c', '#7fd2cb'], g: ['#91ad50', '#86a248', '#9fba5c'], sand: ['#ecd9a4', '#e4cf98', '#f3e3b4'], spot: ['#c4b184', '#b8a478', '#cfbd92'], mud: ['#a98058', '#9c744e', '#b58c64'], cliff: '#5f567f', road: '#d2aa7c', fog: '#cfe6e4', sun: '#ffedd0', name: 'Meadow' },
  desert: { sky: ['#55a2cc', '#f0e2c4'], sea: ['#339d9f', '#86d4ca'], g: ['#c3b75c', '#b7ab52', '#cfc46a'], sand: ['#e2c96f', '#d9be64', '#ead47f'], spot: ['#dca281', '#d29673', '#e6b090'], mud: ['#a86a44', '#9c603c', '#b4764e'], cliff: '#8c4227', road: '#d58f62', fog: '#dde4cc', sun: '#ffe3b4', name: 'Desert' },
  snow: { sky: ['#5ba4cb', '#dfeff0'], sea: ['#2f97a4', '#80d3d0'], g: ['#e9e7ef', '#dfdeea', '#f3f1f5'], sand: ['#ecdfd8', '#e4d5d0', '#f3e8e2'], spot: ['#dcc4d4', '#d0b7ca', '#e6d1de'], mud: ['#a98f86', '#9c837b', '#b49c92'], cliff: '#4d559f', road: '#c9a795', fog: '#d3e8ec', sun: '#fff0dc', name: 'Snow' },
  autumn: { sky: ['#5a9fc4', '#f0dfc6'], sea: ['#2c8a94', '#7ccac2'], g: ['#c79445', '#b98639', '#d5a454'], sand: ['#e8d29c', '#dfc78f', '#f0ddac'], spot: ['#b8674a', '#aa5b40', '#c57657'], mud: ['#96603c', '#895534', '#a26b46'], cliff: '#6d2f3a', road: '#e6c69c', fog: '#dfe0d0', sun: '#ffdcae', name: 'Autumn' },
  tropic: { sky: ['#3f9ed4', '#d8f2ee'], sea: ['#1f93a4', '#7fdcd2'], g: ['#66ad5b', '#5aa150', '#76ba69'], sand: ['#f1dfae', '#ead5a0', '#f7e9c0'], spot: ['#d6ae8a', '#caa07c', '#e0bc9a'], mud: ['#a9744c', '#9c6943', '#b58058'], cliff: '#3f5f80', road: '#d3aa7a', fog: '#cbeae8', sun: '#fff2d2', name: 'Tropical' },
  dusk: { sky: ['#69407f', '#f2aa88'], sea: ['#592450', '#a94f70'], g: ['#7d8650', '#717a47', '#8a935c'], sand: ['#e0a284', '#d69678', '#e9b094'], spot: ['#c9a7b8', '#bd9aad', '#d5b5c5'], mud: ['#8a4a3c', '#7e4134', '#965547'], cliff: '#46285f', road: '#e0a27c', fog: '#d48a86', sun: '#ffb888', name: 'Sunset', regions: [['#b05b3c', '#a45234', '#bd6847'], ['#ddd3e8', '#d2c7df', '#e8dff1']] },
  sands: { sky: ['#3f8fc4', '#f7dcae'], sea: ['#1f8f9a', '#7fd6c6'], g: ['#cdb25a', '#c2a64f', '#d8bf68'], sand: ['#edc878', '#e4bc6a', '#f4d48a'], spot: ['#d98f5c', '#ce8351', '#e39c6a'], mud: ['#b0683c', '#a45d34', '#bb7446'], cliff: '#a04a26', road: '#e2b07a', fog: '#f0ddb4', sun: '#ffd99a', name: 'Desert castles' },
  lava: { sky: ['#3a2a3c', '#e0764a'], sea: ['#2c2433', '#6e3b44'], g: ['#4d4650', '#443d47', '#575059'], sand: ['#6e5a58', '#63504f', '#7a6562'], spot: ['#38323c', '#302b34', '#423b46'], mud: ['#6e3a30', '#623229', '#7b4438'], cliff: '#1f1a26', road: '#a2806c', fog: '#8f5247', sun: '#ffb37a', name: 'Volcano' },
  frost: { sky: ['#3d7fc0', '#d8f0f8'], sea: ['#1f6f9c', '#7cc8e0'], g: ['#e6f0f8', '#d8e6f2', '#f4f8fc'], sand: ['#cfe2ee', '#c2d8e8', '#dcebf4'], spot: ['#a9cbe4', '#9bbfdb', '#b8d6ea'], mud: ['#8fa6c0', '#8299b4', '#9db2ca'], cliff: '#3f62a8', road: '#b7c3d6', fog: '#cfe6f4', sun: '#fff4e6', name: 'Frozen kingdom' },
  jungle: { sky: ['#3a93b8', '#d4eed0'], sea: ['#147a7c', '#5fc9ae'], g: ['#4c9440', '#428838', '#58a24a'], sand: ['#dcc78c', '#d2bc80', '#e6d29a'], spot: ['#8f9a62', '#848f58', '#9ba66e'], mud: ['#7c5636', '#704c2f', '#89613e'], cliff: '#2f4a44', road: '#bd925f', fog: '#bfe0c8', sun: '#fff0c0', name: 'Jungle temples' },
};


// the season shifts a theme's colours: fresh greens in spring, gold in autumn, a dusting of snow in winter. Summer is the theme as it is
const SEASON = { spring: { g: ['#8fd45f', .22], spot: ['#f0b8d0', .16] }, autumn: { g: ['#d08a34', .42], spot: ['#b8583a', .3], sand: ['#e0b878', .15] }, winter: { g: ['#f1f3f8', .62], sand: ['#f0eef4', .45], spot: ['#d5dbe8', .5], mud: ['#b0a6ac', .3], road: ['#d8cdc8', .3], sky: ['#cfe4f0', .25] } }, looks = new Map();
// one time of day for the whole map. It changes the sky, the sea and the light, never the colours of the ground
const mixed = (a, b, t) => { const p = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)), q = p(b); return '#' + p(a).map((v, i) => Math.round(v + (q[i] - v) * t).toString(16).padStart(2, '0')).join('') }, TIMES = {
  dawn: L => ({ sky: [mixed(L.sky[0], '#8f8fd8', .6), '#ffd9cc'], fog: mixed(L.fog, '#f2c8c8', .7), sea: [mixed(L.sea[0], '#5f78b0', .4), mixed(L.sea[1], '#e8b8c0', .45)], sun: '#ffd2b4', light: 2.7, hemi: ['#ead4ee', 1.35], sunAt: [.72, .36, -.6], cloud: ['#fff0ea', '#c8a4c0'] }),
  gold: L => ({ sky: [mixed(L.sky[0], '#6478b4', .55), '#ffc47e'], fog: mixed(L.fog, '#f0b888', .72), sea: [mixed(L.sea[0], '#3c5f82', .45), mixed(L.sea[1], '#e8a878', .45)], sun: '#ffb468', light: 3.5, hemi: ['#d8c4e4', 1.15], sunAt: [-.76, .32, -.57], cloud: ['#ffe2bc', '#b07a8c'] }),
  night: L => ({ sky: ['#0b1434', '#2a4674'], fog: '#1f335a', sea: [mixed(L.sea[0], '#0a1b3c', .74), mixed(L.sea[1], '#17406a', .72)], sun: '#c4d4ff', light: 1.6, hemi: ['#8ba4e0', 1.5], sunAt: [-.5, .62, -.6], cloud: ['#5a74ac', '#1c2c54'], dim: .3, lamp: 3.2, night: true }) };
export function lookOf(M, w = M.biome) {
  const L = season(M, w), t = TIMES[M.time]; if (!t) return L; const id = w + M.season + M.time; if (!looks.has(id)) looks.set(id, { ...L, ...t(L) }); return looks.get(id);
}
function season(M, w) {
  const S = SEASON[M.season]; if (!S) return LOOK[w]; const id = w + M.season; if (looks.has(id)) return looks.get(id);
  const part = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)), mix = (a, [b, t]) => { const p = part(a), q = part(b), k = w === 'lava' ? t * .35 : w === 'sands' || w === 'desert' ? t * .6 : t; return '#' + p.map((v, i) => Math.round(v + (q[i] - v) * k).toString(16).padStart(2, '0')).join('') }, L = { ...LOOK[w] };
  for (const k in S) L[k] = Array.isArray(L[k]) ? L[k].map(c => mix(c, S[k])) : mix(L[k], S[k]); looks.set(id, L); return L;
}
export function makeArt(THREE, lite) {
  const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), V = new THREE.Vector3(), S = new THREE.Vector3(), COL = {};
  const rgb = c => COL[c] || (COL[c] = (k => { const l = k.r * .3 + k.g * .59 + k.b * .11; return [k.r, k.g, k.b].map(v => (l + (v - l) * .8) * .86) })(new THREE.Color(c)));
  const part = (geo, color, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s = 1) => { const g = geo.index ? geo.toNonIndexed() : geo; Q.setFromEuler(E.set(rx, ry, rz)); Array.isArray(s) ? S.set(...s) : S.setScalar(s); g.applyMatrix4(M4.compose(V.set(x, y, z), Q, S)); return { g, c: rgb(color), hex: color } };
  const box = (w, h, d, c, ...at) => part(new THREE.BoxGeometry(w, h, d), c, ...at);
  const cyl = (a, b, h, n, c, ...at) => part(new THREE.CylinderGeometry(a, b, h, n), c, ...at);
  const ball = (r, d, c, ...at) => part(new THREE.IcosahedronGeometry(r, d), c, ...at);
  // a box whose top is a different size: cabins, bonnets, roofs
  const wedge = (w, h, d, tw, td, c, x = 0, y = 0, z = 0, shift = 0, ry = 0) => { const g = new THREE.BoxGeometry(w, h, d), p = g.attributes.position; for (let i = 0; i < p.count; i++) if (p.getY(i) > 0) p.setXYZ(i, p.getX(i) * tw / w, p.getY(i), p.getZ(i) * td / d + shift); return part(g, c, x, y, z, 0, ry) };
  const roof = (w, h, d, c, y, z = 0) => wedge(w, h, d, .05, d, c, 0, y, z);
  // join parts into one shape with flat faces and a color for each part. s: keep the part's own soft shading; m: how rough and how metal it is, for cars
  const SHINE = { '#7fd3f7': 1.5, '#8fd0e6': 1.5, '#ffe88a': 2.2, '#fff3b0': 2.4, '#fff2a0': 2.6, '#ff9a3c': 1.4, '#5f94ac': .8, '#d6f6ff': 1.4, '#ff7a2c': 1.6, '#ffd97a': .8 }, WARM = /^#(7fd3f7|8fd0e6|5f94ac)$/;   // what is lit up after dark: windows and lamps
  function join(parts, lit) {
    if (lit) lit = parts.some(p => SHINE[p.hex]); let n = 0; for (const p of parts) n += p.g.attributes.position.count;
    const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), CN = lit ? 4 : 3, col = new Float32Array(n * CN), fin = parts.some(p => p.m) ? new Float32Array(n * 2) : null; let o = 0;
    for (const p of parts) { const glow = lit && SHINE[p.hex] || 0, pc = glow && WARM.test(p.hex) ? rgb('#ffc56e') : p.c, a = p.g.attributes.position.array, own = p.s && p.g.attributes.normal.array; if (fin) for (let i = 0, k = o / 3 * 2; i < a.length / 3; i++) { fin[k++] = p.m ? p.m[0] : .5; fin[k++] = p.m ? p.m[1] : .1 }
      for (let i = 0; i < a.length; i += 9) {
        const ux = a[i + 3] - a[i], uy = a[i + 4] - a[i + 1], uz = a[i + 5] - a[i + 2], vx = a[i + 6] - a[i], vy = a[i + 7] - a[i + 1], vz = a[i + 8] - a[i + 2]; let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
        for (let k = 0; k < 9; k += 3) { const q = o + i + k; pos[q] = a[i + k]; pos[q + 1] = a[i + k + 1]; pos[q + 2] = a[i + k + 2]; if (own) { nor[q] = own[i + k]; nor[q + 1] = own[i + k + 1]; nor[q + 2] = own[i + k + 2] } else { nor[q] = nx; nor[q + 1] = ny; nor[q + 2] = nz } const h = q / 3 * CN; col[h] = pc[0]; col[h + 1] = pc[1]; col[h + 2] = pc[2]; if (lit) col[h + 3] = glow ? 2 + glow : 1 }
      }
      o += a.length; p.g.dispose();
    }
    const g = new THREE.BufferGeometry(); for (const [k, a] of [['position', pos], ['normal', nor], ['color', col]]) g.setAttribute(k, new THREE.BufferAttribute(a, k === 'color' ? CN : 3)); if (fin) g.setAttribute('fin', new THREE.BufferAttribute(fin, 2)); return g;
  }

  // ---------- paint: soft light on flat faces, like folded paper models ----------
  const matte = o => lite ? new THREE.MeshLambertMaterial({ vertexColors: true, ...o }) : new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .9, metalness: 0, ...o });
  const paint = o => lite ? matte(o) : new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .48, metalness: .12, ...o });

  // ---------- the jeep (front is -z) ----------
  const RED = '#c23a35', DRED = '#8e2320', NAVY = '#26344a', DARK = '#1d2233', STEEL = '#8fa3b8';
  function jeep(red = RED, dark = DRED, roof = '#d4615a') {
    const p = [
      box(1.66, .5, 3.86, red, 0, .02, 0), box(1.5, .2, 3.4, DARK, 0, -.3, 0),
      wedge(1.66, .26, 1.5, 1.5, 1.3, red, 0, .4, -1.15, .08), box(.72, .07, .8, dark, 0, .56, -1.05),
      wedge(1.62, .74, 2.3, 1.36, 1.84, red, 0, .64, .76, .02), box(1.3, .06, 1.8, roof, 0, 1.03, .78),
      wedge(1.36, .52, .1, 1.2, .1, '#c9dbe6', 0, .64, -.37, .16), wedge(1.4, .4, .1, 1.26, .1, '#53688a', 0, .68, 1.88, -.1),
      wedge(1.67, .46, .82, 1.47, .72, '#86b3c4', 0, .66, .22, .02), wedge(1.67, .46, .8, 1.47, .66, '#86b3c4', 0, .66, 1.16, -.02),
      // face
      box(1.5, .38, .08, '#15151f', 0, .1, -1.95), box(1.86, .24, .26, NAVY, 0, -.24, -2.02), box(.62, .16, .08, '#3d5070', 0, -.22, -2.18), box(1.2, .06, .3, STEEL, 0, -.4, -1.96),
      ...[-.27, -.16, -.05, .06, .17, .28].map(x => box(.045, .28, .05, '#4b5b78', x, .1, -2)),
      ...[-.6, 0, .6].map(x => box(.09, .1, .1, '#ffc93c', x, -.38, -2.14)),
      // back: bumper and the spare wheel
      box(1.86, .22, .24, NAVY, 0, -.24, 2.02), cyl(.44, .44, .24, 14, DARK, 0, .32, 2.12, Math.PI / 2), cyl(.26, .26, .26, 10, '#c9b6b0', 0, .32, 2.14, Math.PI / 2), cyl(.08, .08, .28, 6, '#5a4b50', 0, .32, 2.15, Math.PI / 2),
      // roof rack: blue roll, cans, box, lamps
      ...[-.66, .66].map(x => box(.05, .05, 1.9, DARK, x, 1.2, .78)), ...[-.15, .32, .78, 1.24, 1.7].map(z => box(1.36, .05, .05, DARK, 0, 1.2, z)), ...[[-.66, -.15], [.66, -.15], [-.66, 1.7], [.66, 1.7]].map(([x, z]) => box(.06, .2, .06, DARK, x, 1.12, z)),
      cyl(.19, .19, 1.3, 9, '#2f6bea', 0, 1.42, .3, 0, 0, Math.PI / 2), cyl(.2, .2, .16, 9, '#eef4ff', 0, 1.42, .3, 0, 0, Math.PI / 2), ...[-.66, .66].map(x => cyl(.2, .2, .06, 9, '#bcd0f5', x, 1.42, .3, 0, 0, Math.PI / 2)),
      box(.24, .32, .36, '#5f8a45', -.45, 1.38, .95), box(.24, .32, .36, '#5f8a45', -.15, 1.38, .95), box(.5, .26, .46, '#a56f3e', .35, 1.35, 1.05), box(1.24, .14, .1, DARK, 0, 1.24, -.2),
      // snorkel and aerial
      box(.14, .95, .14, NAVY, -.86, .78, -.42, .12), box(.2, .18, .24, NAVY, -.86, 1.3, -.4), cyl(.018, .018, 1.3, 4, DARK, .74, 1.1, -.5),
      ...[-.9, .9].map(x => box(.14, .12, .2, DARK, x, .55, -.36)),
    ];
    for (const x of [-1, 1]) for (const z of [-1.42, 1.42]) p.push(wedge(.42, .2, 1.36, .4, .86, NAVY, x * .98, .22, z), box(.4, .3, .14, NAVY, x * .98, 0, z - .66), box(.4, .3, .14, NAVY, x * .98, 0, z + .66));
    return p;
  }
  const lamps = () => [...[-.52, .52].flatMap(x => [cyl(.2, .2, .08, 12, '#fffbe0', x, .1, -1.99, Math.PI / 2)]), ...[-.78, .78].flatMap(x => [box(.1, .2, .08, '#ffb21f', x, .1, -1.96), box(.2, .16, .08, '#ff3b3b', x * .88, -.02, 1.95), box(.08, .16, .08, '#ffd23c', x * .66, -.02, 1.95)]), ...[-.45, -.17, .17, .45].map(x => box(.2, .1, .04, '#ffffff', x, 1.24, -.26))];
  // the jump ring under the car: yellow and black stripes around a bright middle, with light spilling out of it
  const ring = () => [...Array(14).keys()].map(i => part(new THREE.TorusGeometry(.58, .15, 6, 2, Math.PI / 7).rotateZ(i * Math.PI / 7), i & 1 ? '#17171d' : '#ffcf1f', 0, -.44, 0, Math.PI / 2));
  function ringGlow() { const core = new THREE.CircleGeometry(.47, 24).rotateX(Math.PI / 2).translate(0, -.47, 0), halo = new THREE.CircleGeometry(1.15, 28).rotateX(Math.PI / 2).translate(0, -.405, 0), n = halo.attributes.position.count, c = new Float32Array(n * 3); c.set([.16, .62, .9]); halo.setAttribute('color', new THREE.BufferAttribute(c, 3)); return { core, halo } }
  // a spring and its damper, one unit long, hanging down from where it's bolted to the body
  const spring = () => [cyl(.055, .055, 1, 6, '#8fa3b8', 0, -.5, 0), ...[...Array(6).keys()].map(i => part(new THREE.TorusGeometry(.15, .042, 5, 9), '#ffc22e', 0, -.1 - i * .15, 0, Math.PI / 2 + .14))];
  function wheel() { const p = [cyl(.5, .5, .38, 16, '#22222e', 0, 0, 0, 0, 0, Math.PI / 2), cyl(.29, .29, .41, 9, '#b9c6d6', 0, 0, 0, 0, 0, Math.PI / 2), cyl(.1, .1, .44, 6, '#5b6880', 0, 0, 0, 0, 0, Math.PI / 2)]; for (let i = 0; i < 13; i++) { const a = i / 13 * Math.PI * 2; p.push(box(.42, .12, .13, '#14141c', 0, Math.cos(a) * .53, Math.sin(a) * .53, a)) } return p }

  // ---------- props ----------
  const leafy = (a, b, c) => [cyl(.2, .34, 2.4, 6, '#8a5a3a', 0, 1.1, 0), ball(1.5, 1, a, 0, 3.4, 0, 0, .4, 0, [1, .85, 1]), ball(1.05, 1, b, .95, 2.9, .3, 0, 1, 0), ball(1, 1, c, -.8, 2.8, -.5, 0, 2, 0), ball(.95, 1, b, -.1, 4.4, .1)];
  const pine = (a, b, snow) => [cyl(.18, .3, 1.6, 6, '#7a4d34', 0, .7, 0), cyl(0, 1.6, 2.2, 8, a, 0, 2.2, 0), cyl(0, 1.3, 2, 8, b, 0, 3.5, 0, 0, .4), cyl(0, .95, 1.8, 8, a, 0, 4.8, 0), ...(snow ? [cyl(0, .5, .95, 8, '#ffffff', 0, 5.28, 0), cyl(.72, 1.02, .3, 8, '#ffffff', 0, 3.2, 0, 0, .4)] : [])];
  const flowers = (a, b, c) => [a, b, c, a, b].flatMap((k, i) => { const x = Math.sin(i * 2.4) * .5, z = Math.cos(i * 2.4) * .5, h = .4 + i % 3 * .12; return [box(.05, h, .05, '#4fa343', x, h / 2, z), cyl(.16, .1, .12, 5, k, x, h + .03, z), cyl(.06, .06, .16, 5, '#ffe066', x, h + .05, z)] });
  const HOUSE = [['#fff1dc', '#e4574c'], ['#ffe08a', '#3f7fd0'], ['#cfeee4', '#e88a3a'], ['#f7c8c2', '#7b5bb5']];
  function house(i, snow) { const [w, r] = HOUSE[i], [hw, hd] = BOXES.house; return [box(hw * 2 + .2, 4, hd * 2 + .2, '#9b8f96', 0, -1.7, 0), box(hw * 2 - .3, 2.9, hd * 2 - .3, w, 0, 1.7, 0), wedge(hw * 2 + .9, 2.2, hd * 2 + 1, hw * 2 - .4, .1, r, 0, 4.2, 0), ...(snow ? [wedge(hw * 2 + .2, 1.3, hd * 1.2, hw * 2 - .4, .16, '#ffffff', 0, 4.75, 0)] : []),
    box(1.1, 2, .14, '#8a5535', -1.2, 1.3, hd - .1), box(.14, .14, .1, '#ffd23c', -.85, 1.3, hd), box(1.5, .3, .8, '#b8adb2', -1.2, .2, hd + .3), ...[[1.4, hd - .1, 0], [1.4, -hd + .1, 0], [-1.4, -hd + .1, 0]].flatMap(([x, z]) => [box(1.3, 1.2, .14, '#ffffff', x, 1.9, z), box(1.05, .95, .18, '#7fd3f7', x, 1.9, z), box(.08, 1, .2, '#ffffff', x, 1.9, z), box(1.3, .22, .4, '#d9804a', x, 1.2, z)]),
    ...[-1, 1].flatMap(s => [box(.14, 1.2, 1.3, '#ffffff', s * (hw - .1), 1.9, 0), box(.18, .95, 1.05, '#7fd3f7', s * (hw - .1), 1.9, 0)]), box(.7, 1.8, .7, '#a86a5a', 1.9, 5, -.8), box(.9, .2, .9, '#7d4a40', 1.9, 5.9, -.8)] }
  // modern homes: white walls, warm wood, big windows and flat roofs. The same room on the ground as the older houses
  function modern(i, snow) { const [hw, hd] = BOXES.house, W = '#f6f3ee', D = '#3b4048', wood = '#b67a48', G = '#8fd0e6', cap = snow ? '#ffffff' : '#d9d5cd', base = box(hw * 2 + .3, 4, hd * 2 + .3, '#8f9298', 0, -1.7, 0), pane = (w, h, x, y, z, side = 0) => side ? [box(.12, h + .2, w + .2, D, x, y, z), box(.18, h, w, G, x, y, z), box(.22, h, .08, D, x, y, z)] : [box(w + .2, h + .2, .12, D, x, y, z), box(w, h, .18, G, x, y, z), box(.08, h, .22, D, x, y, z)], door = (x, z) => [box(1.05, 2.1, .16, wood, x, 1.35, z), box(.08, .7, .24, '#ffd97a', x + .32, 1.4, z)];
    if (i === 0) return [base, box(6.4, 2.7, 5.2, W, 0, 1.65, 0), box(4.3, 2.3, 5.4, '#a8754c', -1.1, 4.1, 0), box(4.5, .2, 5.7, cap, -1.1, 5.3, 0), box(2.4, .2, 5.5, cap, 2.2, 3.08, 0), ...pane(2.6, 1.7, 1.2, 1.7, 2.62), ...pane(3, 1.4, -1.2, 4.1, 2.72), ...pane(2.4, 1.4, -1, 4.1, -2.72), ...pane(2.4, 1.5, -.6, 1.7, -2.62), ...door(-1.9, 2.62), ...pane(2, 1.4, 3.22, 1.7, 0, 1), box(2.2, .7, .08, '#c9e6ee', 2.2, 3.5, 2.6), box(1.2, .14, 1, wood, 2.1, 3.3, 0)];
    if (i === 1) return [base, box(6.2, 2.6, 5.1, wood, 0, 1.6, 0), wedge(6.8, 1.5, 5.8, 6.8, 1.2, D, 0, 3.7, -.5, 0), ...(snow ? [wedge(6.4, .3, 3.4, 6.4, 1.2, '#ffffff', 0, 4.5, -.5)] : [-1.8, 0, 1.8].map(x => box(1.5, .1, 1.8, '#2b4a7c', x, 4.02, 1.55, .58))), box(2.2, 2.65, 5.3, W, -2.1, 1.62, 0), ...pane(3, 1.9, 1.3, 1.6, 2.58), ...door(-2, 2.7), ...pane(1.6, 1.2, 1.4, 1.8, -2.58), ...pane(1.6, 1.2, -1.9, 1.8, -2.68), ...pane(1.8, 1.2, 3.14, 1.8, 0, 1)];
    if (i === 2) return [base, box(3.1, 4.9, 5, W, -1.6, 2.7, 0), box(3.1, 3.9, 4.9, '#d8785a', 1.6, 2.2, 0), box(3.3, .22, 5.2, D, -1.6, 5.2, 0), box(3.3, .22, 5.1, D, 1.6, 4.2, 0), ...pane(1.8, 1.2, -1.6, 4, 2.52), ...pane(1.6, 1.2, 1.7, 3.2, 2.48), ...pane(1.3, 1.4, 2.2, 1.4, 2.48), ...door(-1.9, 2.54), ...door(.7, 2.48), ...pane(1.6, 1.2, -1.6, 4, -2.52), ...pane(1.6, 1.2, 1.6, 2.9, -2.48), box(2.2, .14, 1, D, -1.6, 2.72, 2.8), box(2, .6, .06, '#c9e6ee', -1.6, 3.05, 3.2)];
    return [base, box(6.3, 2.5, 5.1, '#e7ded0', 0, 1.55, 0), box(7, .26, 5.8, D, 0, 2.95, 0), box(3.2, 1.7, 3.4, W, 1.2, 3.9, -.6), box(3.6, .22, 3.8, cap, 1.2, 4.85, -.6), ...pane(2.4, 1, 1.2, 4, 1.14), ...pane(3.4, 1.8, .9, 1.55, 2.58), ...door(-2.2, 2.6), ...pane(1.6, 1.2, -1.6, 1.7, -2.58), ...pane(1.6, 1.2, 1.4, 1.7, -2.58), ...pane(2, 1.3, -3.2, 1.7, 0, 1), box(.7, 1.5, .7, '#a86a5a', -2, 3.7, -1.2), ...[-2.4, -1.4].map(x => ball(.42, 1, '#5cae52', x, 3.35, 1.8))] }
  const RK = { meadow: '#a9a3b5', desert: '#d1845a', snow: '#9fb0c9', autumn: '#a3989a', tropic: '#9d9aa8' };
  // the stone each world is built from: [walls, darker walls, trim, roofs, flags, the light in its windows]
  const STONE = { sands: ['#dcae6c', '#c4934f', '#f0cf94', '#3f8f9c', '#e4574c', '#5a3a28'], lava: ['#45404c', '#332f3a', '#5c5462', '#a8381f', '#ff7a2c', '#ff9a3c'], frost: ['#a9cdea', '#86b0d8', '#e6f5ff', '#4a6fd0', '#7a5ad6', '#d6f6ff'], jungle: ['#8d9a7a', '#74816a', '#a9b592', '#4f8a3c', '#e0a23c', '#2c3a30'], plain: ['#c9bfb4', '#a99f98', '#e6ddd0', '#c8463c', '#3f7fd0', '#5a4636'] };
  function forts(w) {
    const [a, d, t, f, g, lit] = STONE[w], moss = w === 'jungle', ice = w === 'frost', hot = w === 'lava';
    const teeth = (n, r, y, c = t) => [...Array(n).keys()].map(i => { const q = i / n * 6.283; return box(.7, .8, .5, c, Math.sin(q) * r, y, Math.cos(q) * r, 0, q) });
    const cone = (r, h, y) => cyl(0, r, h, 10, f, 0, y + h / 2, 0), flag = y => [cyl(.05, .05, 2, 5, '#5a4636', 0, y, 0), wedge(.05, .7, 1.2, .05, .1, g, 0, y + .55, .62, -.5)];
    const vines = (x, y, z, n = 3) => moss ? [...Array(n).keys()].map(i => box(.3, 1.2 + i % 3 * .7, .3, i % 2 ? '#3f9a45' : '#57b350', x + (i - (n - 1) / 2) * .8, y - (.6 + i % 3 * .35), z)) : [];
    const steps = [[7.2, 3], [5, 3], [2.8, 3.5]]; let y = -.2;
    const pyramid = steps.flatMap(([w2, h], i) => { const p = [wedge(w2 * 2, h, w2 * 2, w2 * 2 - .7, w2 * 2 - .7, i % 2 ? d : a, 0, y + h / 2, 0), box(w2 * 2 - .5, .22, w2 * 2 - .5, t, 0, y + h, 0)]; y += h; return p });
    return {
      wall: [box(1.5, 7.4, 5.6, a, 0, 1.1, 0), box(1.9, .5, 5.6, d, 0, 4.7, 0), ...[-1.7, 0, 1.7].flatMap(z => [box(.45, .8, 1, t, .72, 5.3, z), box(.45, .8, 1, t, -.72, 5.3, z)]), ...[-1, 1].flatMap(q => [box(.12, .5, 1.3, d, q * .76, 1.4, -1.1), box(.12, .5, 1.3, d, q * .76, 3.2, .9), box(.12, .4, 1.1, t, q * .76, 2.4, -.5)]), ...vines(.85, 4.6, 0), ...(ice ? [-1.8, -.6, .5, 1.7].map(z => cyl(.12, 0, .9, 5, '#eefaff', .95, 4.1, z)) : []), ...(hot ? [box(1.56, .14, 3, '#ff6a2a', 0, .9, .3, .25)] : [])],
      bastion: [cyl(2.35, 2.7, 10, 10, a, 0, 3.4, 0), cyl(2.75, 2.4, .8, 10, d, 0, 8.6, 0), ...teeth(9, 2.4, 9.3), ...[0, 1, 2, 3].map(i => box(.4, 1.3, .3, lit, Math.sin(i * 1.571 + .78) * 2.42, 5.6, Math.cos(i * 1.571 + .78) * 2.42, 0, i * 1.571 + .78)), ...(moss ? [cyl(1.9, 2.3, .5, 9, '#4f9a40', 0, 9.2, 0), ...vines(0, 8.4, 2.6)] : [cone(2.5, 4, 9.4), ...flag(14)]), ...(hot ? [cyl(2.62, 2.66, .2, 10, '#ff6a2a', 0, 1.6, 0)] : [])],
      post: [cyl(1.2, 1.4, 9, 8, a, 0, 3.4, 0), cyl(1.55, 1.3, .6, 8, d, 0, 7.8, 0), cyl(1.25, 1.35, .3, 8, t, 0, 3, 0), ...(moss ? [ball(.75, 0, t, 0, 8.6, 0)] : [cone(1.45, 2.4, 8.1)]), ...(hot ? [box(.3, 2.4, .2, '#ff6a2a', 0, 4, 1.25)] : [])],
      arch: [box(12.4, 1.7, 1.7, a, 0, 7.6, 0), box(12.8, .4, 2.1, t, 0, 8.6, 0), box(2.6, 1.3, 2, d, 0, 7.6, 0), ...[-4.6, -2.7, -.9, .9, 2.7, 4.6].map(x => box(.9, .8, 1.8, t, x, 9.1, 0)), wedge(2.2, 1.6, 1.4, 1, 1.4, d, -4.9, 6.2, 0, 0), wedge(2.2, 1.6, 1.4, 1, 1.4, d, 4.9, 6.2, 0, 0), ...[-1, 1].flatMap(q => [box(1, 1, .1, g, 0, 7.6, q * 1.03, 0, 0, .785), ball(.32, 0, hot ? '#ffcf5a' : t, 0, 7.6, q * 1.08)]), ...vines(-3, 6.8, .9, 4), ...vines(3.2, 6.8, -.9, 3), ...(ice ? [-3.4, -2.2, -1, .3, 1.5, 2.8].map((x, i) => cyl(.16, 0, 1 + i % 3 * .5, 5, '#eefaff', x, 6.3 - i % 3 * .25, 0)) : [])],
      keep: moss ? [...[[4.4, 4], [3.5, 3.6], [2.6, 3.4], [1.7, 3]].flatMap(([w2, h], i) => [wedge(w2 * 2, h, w2 * 2, w2 * 2 - .6, w2 * 2 - .6, i % 2 ? d : a, 0, [1.9, 5.7, 9.2, 12.4][i], 0), box(w2 * 2, .3, w2 * 2, t, 0, [3.9, 7.5, 10.9, 13.9][i], 0)]), ...[-1, 1].map(q => box(2, 2.8, .3, lit, 0, 1.4, q * 4.3)), ball(1, 0, g, 0, 15, 0), ...vines(2.4, 7.4, 3.6), ...vines(-2.6, 3.8, -4.5, 4)]
        : [box(8.4, 15, 8.4, a, 0, 5.6, 0), box(9.2, .8, 9.2, d, 0, 12.8, 0), ...[-3.6, -1.2, 1.2, 3.6].flatMap(x => [[x, 4.2], [x, -4.2]].flatMap(([u, v]) => [box(1.2, .9, .6, t, u, 13.6, v), box(.6, .9, 1.2, t, v, 13.6, u)])), ...[-1, 1].flatMap(q => [box(2, 3, .3, '#5a3f30', 0, 1.6, q * 4.2), ...[-2, 2].flatMap(x => [box(.8, 1.7, .3, lit, x, 6, q * 4.2), box(.8, 1.7, .3, lit, x, 10, q * 4.2), box(.3, 1.7, .8, lit, q * 4.2, 6, x), box(.3, 1.7, .8, lit, q * 4.2, 10, x)])]), cyl(2.2, 2.4, 4, 10, a, 0, 15, 0), ...(w === 'sands' ? [ball(2.5, 2, f, 0, 17.4, 0, 0, 0, 0, [1, 1.05, 1]), cyl(0, .3, 1.6, 6, '#ffd23c', 0, 20.6, 0)] : [cone(2.8, 5.4, 17), ...flag(23)]), ...(hot ? [box(8.5, .3, 8.5, '#ff6a2a', 0, 3.6, 0)] : [])],
      pyramid: [...pyramid, ...(moss ? [box(3.4, 2.2, 3.4, a, 0, 10.4, 0), box(4, .5, 4, t, 0, 11.6, 0), ...vines(0, 5.9, 5.1, 5), ...vines(3, 2.9, 7.3, 4)] : [wedge(3.6, 2.6, 3.6, .1, .1, '#ffd98a', 0, 10.6, 0)])],
      obelisk: [box(1.9, 1.2, 1.9, d, 0, .3, 0), wedge(1.4, 8.4, 1.4, .9, .9, a, 0, 5, 0), wedge(.95, 1, .95, .05, .05, hot ? '#ff7a2c' : '#ffd23c', 0, 9.7, 0), ...[2, 3.6, 5.2, 6.8].flatMap(q => [box(.5, .5, 1.36 - q * .045, hot ? '#ff6a2a' : f, 0, q, 0), box(1.36 - q * .045, .5, .5, hot ? '#ff6a2a' : f, 0, q, 0)])],
      column: [cyl(.8, .9, .7, 8, d, 0, .15, 0), cyl(.5, .58, 3.4, 9, a, 0, 2, 0), cyl(.8, .55, .5, 8, t, 0, 3.9, 0), box(1.1, .4, 1, d, .1, 4.2, 0, 0, .3, .08)],
      idol: [box(2.3, 1, 2.1, d, 0, .3, 0), wedge(2, 3.4, 1.7, 1.7, 1.5, a, 0, 2.4, 0), box(2.2, .45, 1.9, t, 0, 4.2, 0), box(1.4, .3, .3, d, 0, 3.3, .8), box(.4, .3, .3, lit, -.42, 2.9, .82), box(.4, .3, .3, lit, .42, 2.9, .82), box(.4, .8, .4, t, 0, 2.5, .95), box(1, .3, .3, lit, 0, 1.7, .9)],
      brazier: [cyl(.12, .3, 1.2, 6, '#3a3440', 0, .5, 0), cyl(.5, .25, .4, 8, '#5b5260', 0, 1.25, 0), cyl(0, .36, .9, 6, ice ? '#8fe8ff' : '#ff8a2c', 0, 1.8, 0), cyl(0, .2, .6, 5, ice ? '#e8fbff' : '#ffe066', .05, 1.75, .1)],
      crystal: [[0, 0, 4, .55, 0, 0], [.7, .2, 2.7, .4, .1, -.35], [-.65, .3, 2.9, .42, .1, .3], [.1, -.7, 2.2, .36, -.4, 0], [-.2, .75, 1.7, .3, .45, .1]].flatMap(([x, z, h, q, u, v], i) => [cyl(q, q * .8, h * .75, 6, i % 2 ? '#8fd4ff' : '#b9e8ff', x, h * .33, z, u, 0, v)]).concat([cyl(0, .55, 1.3, 6, '#e8fbff', 0, 3.4, 0)]),
      shard: [cyl(0, .16, .8, 5, '#a8e0ff', 0, .35, 0, .1), cyl(0, .12, .55, 5, '#d8f4ff', .25, .22, .1, .2, 0, -.4), cyl(0, .11, .5, 5, '#8fd0f8', -.22, .2, .08, 0, 0, .45)],
      vent: [cyl(.85, 1.9, 2.4, 9, a, 0, .9, 0), cyl(.8, .8, .1, 9, '#ff7a2c', 0, 2.08, 0), cyl(.45, .45, .12, 7, '#ffd95a', 0, 2.1, 0), box(.2, 1.6, .2, '#ff6a2a', .2, 1.2, 1.25, -.42), box(.18, 1.3, .18, '#ff6a2a', -1.15, 1.2, -.3, 0, 0, -.42)],
      giant: [cyl(.75, 1.15, 10, 8, '#6d4a30', 0, 4.6, 0), ...[0, 1, 2, 3, 4].map(i => box(.5, 2.4, 1.5, '#5e3f28', Math.sin(i * 1.257) * 1, .5, Math.cos(i * 1.257) * 1, -.55, i * 1.257)), ball(3.4, 1, '#3f9440', 0, 11.2, 0, 0, .4, 0, [1.05, .55, 1]), ball(2.3, 1, '#54ac4c', 1.4, 12.5, .5, 0, 1, 0, [1, .6, 1]), ball(2, 1, '#378838', -1.9, 10.4, -.9, 0, 0, 0, [1, .6, 1]), ...[0, 1, 2, 3, 4, 5].map(i => box(.1, 2.6 + i % 3, .1, '#5cb852', Math.sin(i * 1.05) * 2.4, 9 - i % 3 * .5, Math.cos(i * 1.05) * 2.4))],
    };
  }
  // houses with flat mud roofs, for the desert; dark stone and thatch for the other worlds
  function hut(w) { const [a, d, t, f] = STONE[w], [hw, hd] = BOXES.house, wood = '#7a4d34'; return i => [box(hw * 2 + .2, 4, hd * 2 + .2, d, 0, -1.7, 0), box(hw * 2 - .3, 3.1, hd * 2 - .3, i % 2 ? a : t, 0, 1.8, 0), ...(w === 'jungle' ? [wedge(hw * 2 + 1.1, 2.8, hd * 2 + 1.2, hw * 2 - 3, .2, i % 2 ? '#b8974e' : '#a5853f', 0, 4.6, 0)] : [box(hw * 2 + .1, .4, hd * 2 + .1, d, 0, 3.4, 0), ...[-1, 1].flatMap(q => [box(hw * 2, .6, .3, t, 0, 3.8, q * (hd - .15)), box(.3, .6, hd * 2, t, q * (hw - .15), 3.8, 0)]), box(2.6, 1.9, 2.6, a, -1.4 + i * .5, 4.3, -.6), w === 'sands' && i % 2 ? ball(1.3, 1, f, -1.4 + i * .5, 5.2, -.6) : box(2.8, .3, 2.8, d, -1.4 + i * .5, 5.3, -.6)]), box(1.2, 2.1, .16, wood, -1.2, 1.3, hd - .1), ...[[1.4, hd - .1], [1.4, -hd + .1], [-1.4, -hd + .1]].map(([x, z]) => box(1, 1.1, .16, w === 'lava' ? '#ff9a3c' : '#4a3a34', x, 2, z)), ...(w === 'sands' ? [box(2.2, .1, 1.3, f, 1.4, 2.95, hd + .5, .3)] : [])] }
  const SKIN = { sands: 'desert', lava: 'dusk', frost: 'snow', jungle: 'tropic' };
  function props(world, season) {
    const b = SKIN[world] || world, fall = season === 'autumn' && b !== 'desert', bloom = season === 'spring' && b !== 'desert' && b !== 'snow';
    const snow = b === 'snow' || season === 'winter' && b !== 'desert' && world !== 'lava', rk = STONE[world]?.[world === 'sands' ? 1 : 0] || RK[b], P = {
      pine: pine(...(snow ? ['#4d9c86', '#5bb096', 1] : ['#3f9e58', '#4fb566'])), oak: b === 'autumn' || fall ? leafy('#f08a3c', '#f7a93f', '#e2603c') : bloom ? leafy('#f7a8c8', '#ffc4dc', '#f08db4') : season && snow ? leafy('#dfe9f2', '#f6f9fc', '#c9d8e6') : leafy('#5cc04a', '#6fd257', '#4eb046'),
      palm: [0, 1, 2, 3, 4].map(i => cyl(.2 - i * .02, .25 - i * .02, 1.25, 6, i % 2 ? '#b98654' : '#a87546', .06 * i * i, .6 + i * 1.12, 0, 0, 0, -.1 * i)).concat([0, 1, 2, 3, 4, 5, 6].flatMap(i => { const a = i * .9, x = 1.1, c = i % 2 ? '#3fbf5a' : '#54d169'; return [box(1.5, .09, .55, c, x + Math.cos(a) * .7, 6.05, -Math.sin(a) * .7, 0, a, 0), box(1.2, .08, .4, c, x + Math.cos(a) * 1.85, 5.65, -Math.sin(a) * 1.85, 0, a, -.65)] }), [ball(.22, 0, '#7a4a2a', .9, 5.75, .25), ball(.22, 0, '#7a4a2a', 1.3, 5.7, -.2)]),
      cactus: [cyl(.36, .42, 3, 8, '#4fae62', 0, 1.5, 0), ball(.37, 1, '#4fae62', 0, 3, 0), cyl(.2, .2, .8, 7, '#4fae62', .6, 1.5, 0, 0, 0, Math.PI / 2), cyl(.2, .2, 1, 7, '#5cc070', .95, 1.95, 0), cyl(.2, .2, .7, 7, '#4fae62', -.55, 1.1, 0, 0, 0, Math.PI / 2), cyl(.2, .2, .8, 7, '#5cc070', -.85, 1.45, 0), cyl(.16, .08, .16, 5, '#ff6fa8', 0, 3.4, 0)],
      dead: [cyl(.1, .3, 3, 6, '#9a7a64', 0, 1.5, 0), cyl(.05, .12, 1.7, 5, '#9a7a64', .6, 2.6, 0, 0, 0, -.9), cyl(.04, .1, 1.4, 5, '#a8886f', -.45, 2.3, .1, .2, 0, .8), cyl(.03, .08, 1, 5, '#a8886f', .1, 3.3, .3, .7)],
      rock: [ball(1.15, 1, rk, 0, .45, 0, .3, .6, 0, [1, .85, 1.1]), ball(.6, 0, rk, .95, .2, .4, 1, 0, 0), ...(snow ? [ball(.85, 1, '#ffffff', 0, .95, 0, 0, 0, 0, [1, .5, 1])] : b === 'meadow' ? [ball(.5, 0, '#6cbf4e', -.3, 1.1, .1, 0, 0, 0, [1.2, .35, 1])] : [])],
      searock: [ball(2, 1, rk, 0, .2, 0, .4, .2, 0, [1, .9, 1.2]), ball(1.1, 1, rk, 1.7, 0, .7)],
      bush: [ball(.6, 1, b === 'autumn' ? '#d9713a' : snow ? '#d9ecf7' : b === 'desert' ? '#93a552' : '#4fb04c', 0, .35, 0, 0, 0, 0, [1.1, .8, 1]), ball(.45, 1, b === 'autumn' ? '#eb9440' : snow ? '#ffffff' : b === 'desert' ? '#a5b661' : '#62c458', .5, .3, .15)],
      grass: [0, 1, 2, 3, 4].map(i => cyl(0, .07, .5 + i % 3 * .16, 3, snow ? '#a9cbb8' : b === 'desert' ? '#c9b95a' : b === 'autumn' ? '#d8a93e' : i % 2 ? '#4aa843' : '#5dbd4f', Math.sin(i * 2.2) * .2, .25, Math.cos(i * 2.2) * .2, Math.cos(i * 2.2) * .3, 0, -Math.sin(i * 2.2) * .3)),
      reeds: [0, 1, 2, 3].flatMap(i => [cyl(.03, .04, 1.3, 4, '#a8b06a', i * .2 - .3, .65, Math.sin(i * 3) * .2, 0, 0, .06 * (i - 1.5)), cyl(.07, .07, .3, 5, '#8a5a3a', i * .2 - .3 - .06 * (i - 1.5) * .7, 1.3, Math.sin(i * 3) * .2)]),
      flowers: b === 'tropic' ? flowers('#ff5fa2', '#ff9a3c', '#ffffff') : b === 'desert' ? flowers('#ff7aa8', '#ffd23c', '#ff9a5a') : b === 'autumn' ? flowers('#ff9a3c', '#d95a8a', '#ffd23c') : flowers('#ff6fae', '#ffffff', '#b98aff'),
      lavender: [0, 1, 2, 3, 4].flatMap(i => { const x = Math.sin(i * 2.4) * .3, z = Math.cos(i * 2.4) * .3; return [box(.04, .5, .04, '#4fa343', x, .25, z), cyl(.03, .1, .5, 5, i % 2 ? '#8f6bea' : '#7a5ad6', x, .72, z)] }),
      mushroom: [cyl(.09, .13, .35, 6, '#fff3df', 0, .17, 0), cyl(.05, .32, .24, 8, '#e8443f', 0, .43, 0), box(.09, .05, .09, '#ffffff', .13, .47, .08), box(.09, .05, .09, '#ffffff', -.1, .5, -.08), cyl(.06, .08, .2, 6, '#fff3df', .4, .1, .2), cyl(.03, .2, .15, 8, '#f2783f', .4, .26, .2)],
      pebbles: [ball(.2, 0, rk, 0, .06, 0), ball(.13, 0, rk, .35, .04, .2, 1), ball(.16, 0, rk, -.2, .05, .35, 2)],
      bones: [cyl(.05, .05, .9, 5, '#fff5e0', 0, .1, 0, 0, 0, 1.4), ball(.1, 0, '#fff5e0', .45, .16, 0), ball(.1, 0, '#fff5e0', -.45, .06, 0)],
      stump: [cyl(.36, .46, .5, 9, '#8a5a3a', 0, .22, 0), cyl(.32, .32, .04, 9, '#e8bd84', 0, .48, 0)], leaves: ['#f08a3c', '#e2603c', '#f7c23f', '#d9713a'].map((c, i) => box(.34, .05, .26, c, Math.sin(i * 1.7) * .45, .05, Math.cos(i * 1.7) * .45, 0, i)),
      fern: [0, 1, 2, 3, 4].map(i => box(.95, .05, .24, i % 2 ? '#37ab55' : '#48c468', Math.cos(i * 1.26) * .42, .3, -Math.sin(i * 1.26) * .42, 0, i * 1.26, .45)), shell: [cyl(.03, .22, .16, 7, '#ffc7b8', 0, .08, 0, .5), ball(.12, 0, '#fff0d8', .4, .06, .1)],
      barrel: [cyl(.42, .42, 1.1, 9, '#b0713d', 0, .55, 0), cyl(.45, .45, .1, 9, '#5b6880', 0, .25, 0), cyl(.45, .45, .1, 9, '#5b6880', 0, .85, 0)], crate: [box(.9, .9, .9, '#c98f55', 0, .45, 0), box(.96, .14, .96, '#9b6636', 0, .1, 0), box(.96, .14, .96, '#9b6636', 0, .84, 0)],
      hay: [cyl(.75, .75, 1.1, 11, '#f0c84f', 0, .72, 0, 0, 0, Math.PI / 2), cyl(.45, .45, 1.14, 11, '#dcae38', 0, .72, 0, 0, 0, Math.PI / 2)], sign: [box(.12, 1.5, .12, '#8a5a3a', 0, .75, 0), box(1.1, .5, .1, '#d9a066', .1, 1.4, .08), box(.5, .1, .12, '#fff3df', .1, 1.42, .1)],
      lamp: [cyl(.06, .1, 2.6, 6, NAVY, 0, 1.3, 0), box(.36, .42, .36, '#ffe88a', 0, 2.75, 0), cyl(.05, .34, .22, 4, NAVY, 0, 3.05, 0, 0, .78)],
      well: [cyl(1, 1.05, 1, 10, '#aaa3b0', 0, .5, 0), cyl(.8, .8, .1, 10, '#2b6fa8', 0, .98, 0), box(.12, 1.6, .12, '#8a5a3a', -.8, 1.6, 0), box(.12, 1.6, .12, '#8a5a3a', .8, 1.6, 0), wedge(2.3, .7, 1.7, 2.1, .08, '#e4574c', 0, 2.6, 0)],
      snowman: [ball(.75, 1, '#ffffff', 0, .6, 0), ball(.52, 1, '#ffffff', 0, 1.55, 0), ball(.36, 1, '#ffffff', 0, 2.2, 0), cyl(0, .08, .4, 5, '#ff8a2c', 0, 2.2, .5, Math.PI / 2), cyl(.26, .26, .4, 8, DARK, 0, 2.65, 0), cyl(.4, .4, .06, 8, DARK, 0, 2.46, 0), box(.07, .07, .07, DARK, -.13, 2.32, .33), box(.07, .07, .07, DARK, .13, 2.32, .33), cyl(.4, .4, .14, 8, '#e4574c', 0, 1.95, 0)],
      pole: [box(.62, 1.3, .62, '#a9705c', 0, .5, 0), box(.7, .1, .7, '#e6e6ee', 0, 1.18, 0), cyl(.1, .14, 6, 7, '#a88a3c', 0, 4, 0), box(1.5, .1, .1, '#a88a3c', -.6, 6.8, 0), box(.5, .16, .3, '#7fc4d6', -1.2, 6.7, 0), box(.36, .06, .22, '#fff3b0', -1.2, 6.6, 0)],
      fence: [box(.12, .9, .12, '#ffffff', 0, .45, -1.4), box(.12, .9, .12, '#ffffff', 0, .45, 0), box(.07, .13, 3.05, '#f2efe6', .06, .7, 0), box(.07, .13, 3.05, '#f2efe6', .06, .38, 0)],
      barn: [box(8.2, 4, 10.6, '#8f8790', 0, -1.7, 0), box(7.8, 3.8, 10.2, '#d8453f', 0, 2.1, 0), wedge(8.8, 1.6, 11.2, 5.6, 11.2, '#5a4a5e', 0, 4.7, 0), wedge(5.6, 1.1, 11.2, .1, 11.2, '#6d5a72', 0, 6.05, 0), ...[1, -1].flatMap(s => [box(3, 2.9, .16, '#ffffff', 0, 1.6, s * 5.1), box(2.6, 2.6, .2, '#a8302f', 0, 1.55, s * 5.12), box(3.4, .16, .24, '#ffffff', 0, 1.6, s * 5.12, 0, 0, .78), box(3.4, .16, .24, '#ffffff', 0, 1.6, s * 5.12, 0, 0, -.78), box(1.2, 1, .2, '#ffe08a', 0, 4.5, s * 5.6)]), ...(snow ? [wedge(4.6, .9, 11.4, .1, 11.4, '#ffffff', 0, 6.3, 0)] : [])],
      mill: [cyl(2.6, 2.8, 4, 8, '#9b8f96', 0, -1.6, 0), wedge(4.2, 8, 4.2, 2.6, 2.6, '#fff1dc', 0, 4, 0), wedge(3.2, 1.8, 3.2, .1, .1, '#e4574c', 0, 8.9, 0), box(1.1, 2, .2, '#8a5535', 0, 1.1, 2), box(.9, .9, .2, '#7fd3f7', 0, 4.4, 1.6), cyl(.16, .16, 1, 6, DARK, 0, 7.4, 1.7, Math.PI / 2)],
      light: [cyl(2.6, 2.9, 4, 10, '#9b8f96', 0, -1.6, 0), ...[0, 1, 2, 3, 4].map(i => cyl(1.75 - i * .17, 1.92 - i * .17, 2.1, 12, i % 2 ? '#ffffff' : '#e8443f', 0, 1.4 + i * 2.1, 0)), cyl(1.6, 1.6, .24, 12, NAVY, 0, 11, 0), cyl(.75, .75, 1.3, 8, '#fff2a0', 0, 11.7, 0), cyl(.05, 1.15, 1, 10, '#e8443f', 0, 12.8, 0), box(.9, 1.7, .3, '#8a5535', 0, 1, 1.75)],
      tent: [wedge(3.2, 1.9, 3.6, .08, 3.6, '#ffb03c', 0, .95, 0), wedge(1.4, 1.4, .1, .06, .1, '#7a4a2a', 0, .7, 1.8), cyl(.05, .05, 2.2, 5, '#8a5a3a', 0, 1.1, 1.75), box(.6, .16, .6, '#7d737c', 1.9, .08, 2.2), cyl(0, .22, .5, 5, '#ff7a2c', 1.9, .4, 2.2)],
      tower: [...[[-1.2, -1.2], [1.2, -1.2], [-1.2, 1.2], [1.2, 1.2]].map(([x, z]) => box(.26, 8.5, .26, '#9b6636', x, 2.4, z)), box(3.3, .24, 3.3, '#c98f55', 0, 5.2, 0), box(3.3, .7, .12, '#b57a44', 0, 5.8, 1.6), box(3.3, .7, .12, '#b57a44', 0, 5.8, -1.6), box(.12, .7, 3.3, '#b57a44', 1.6, 5.8, 0), box(.12, .7, 3.3, '#b57a44', -1.6, 5.8, 0), wedge(3.9, 1.4, 3.9, .1, .1, '#3f7fd0', 0, 7.5, 0), box(.1, 3.6, .1, '#b57a44', 0, 2.6, 1.25, 0, 0, .7), box(.1, 3.6, .1, '#b57a44', 0, 2.6, 1.25, 0, 0, -.7)],
      boat: [wedge(1.5, .9, 3.8, 2, 4.6, '#d9804a', 0, .25, 0), box(1.6, .1, 3.8, '#f2d3a0', 0, .62, 0), cyl(.08, .1, 4.6, 6, '#8a5a3a', 0, 2.8, -.2), wedge(.06, 3.4, 2.3, .06, .1, '#ffffff', 0, 2.9, .95, -1), box(.06, .5, .8, '#e8443f', 0, 4.9, .2)],
      buoy: [cyl(.7, .9, .6, 9, '#e8443f', 0, .1, 0), cyl(.3, .6, 1.1, 9, '#ffffff', 0, .9, 0), cyl(.12, .3, .5, 9, '#e8443f', 0, 1.65, 0), ball(.18, 0, '#ffe066', 0, 2, 0)],
    };
    const wet = '#6f6a78';
    P.sail = [wedge(1.7, 1.3, 6.4, 2.5, 7.8, '#f8f6f0', 0, .3, 0), wedge(1.75, .35, 6.6, 1.9, 6.9, '#c8443c', 0, -.15, 0), box(1.9, .12, 6, '#c08a56', 0, .96, 0), box(1.3, .7, 2, '#f8f6f0', 0, 1.3, .9), box(1.36, .26, 1.5, '#5f94ac', 0, 1.4, .9), cyl(.08, .11, 9.6, 6, '#d8d2c4', 0, 5.6, -.5), cyl(.05, .05, 3.6, 5, '#d8d2c4', 0, 1.95, 1.3, Math.PI / 2), wedge(.07, 7.2, 3.3, .07, .12, '#fffaf0', 0, 5.7, 1.05, -1), wedge(.07, 5.8, 2.3, .07, .1, '#f2b632', 0, 4.4, -1.9), box(.05, .5, .9, '#e8443f', 0, 10.1, 0)];
    P.trawler = [wedge(2, 1.7, 7, 3.2, 8.4, '#2f6f9c', 0, .5, 0), wedge(2.1, .5, 7.1, 2.3, 7.4, '#b8483c', 0, -.1, 0), box(3.3, .2, 8.5, '#fff4e2', 0, 1.4, 0), box(2.1, 2, 2.3, '#fff4e2', 0, 2.4, -1.4), box(2.4, .22, 2.8, '#c8443c', 0, 3.5, -1.4), box(2.16, .7, 1.7, '#5f94ac', 0, 2.8, -1.4), box(1.5, .7, 2.36, '#5f94ac', 0, 2.8, -1.4), cyl(.3, .34, 1.5, 8, '#3b4048', .5, 4.2, -.8), cyl(.09, .12, 5, 6, '#d8a24a', 0, 3.8, 1.2), cyl(.07, .07, 4.4, 5, '#d8a24a', 0, 4.4, 2.7, .95), box(1, .6, 1, '#c98f55', -.7, 1.8, 2.6), box(.9, .5, .9, '#d9a05f', .6, 1.7, 3), ...[-2.4, 0, 2.4].flatMap(z => [-1, 1].map(s => cyl(.34, .34, .2, 9, '#2a2a32', s * 1.62, .9, z, 0, 0, Math.PI / 2)))];
    P.stack = [ball(2.6, 1, rk, 0, 1.4, 0, .2, .4, 0, [1.15, 1.5, 1]), ball(2, 1, rk, .5, 4.6, .2, .5, 1.3, .2, [1, 1.45, .95]), ball(1.35, 1, rk, .2, 7.4, 0, .1, 2.2, .3, [1.1, 1.2, 1]), ball(1.2, 1, snow ? '#ffffff' : '#7fa552', .2, 8.35, 0, 0, .6, 0, [1.05, .5, 1]), ball(1.7, 1, rk, 2.7, .9, .9, .3, .8, .1, [.9, 1.7, 1]), ball(1.2, 1, rk, -2.6, .2, 1.4, .2, 0, .4, [1, 1.1, 1.3]), ball(.7, 1, rk, 3.4, 0, -1.6)];
    P.searocks = [ball(2.1, 1, rk, 0, .3, 0, .3, .5, 0, [1.1, 1.3, 1]), ball(1.4, 1, rk, 2.2, .1, .9, 0, 1, .3, [1, 1.1, 1.3]), ball(.9, 1, rk, -2, 0, -.9), ball(.6, 1, rk, -1.4, 0, 1.9), cyl(2.5, 2.7, .3, 9, wet, .2, 0, .1)];
    for (let i = 0; i < 4; i++) P['modern' + i] = modern(i, snow); delete P.house; for (let i = 0; i < 4; i++) P['house' + i] = SKIN[world] && b !== 'snow' ? hut(world)(i) : house(i, snow); if (SKIN[world]) Object.assign(P, forts(world)); else if (season) Object.assign(P, forts('plain')); return P;
  }
  const sails = () => [0, 1, 2, 3].flatMap(i => { const a = i * Math.PI / 2, s = Math.sin(a), c = Math.cos(a); return [box(.16, 4.4, .12, '#8a5a3a', -s * 2.2, c * 2.2, 0, 0, 0, a), box(.95, 3.2, .06, '#ffffff', -s * 2.6 + c * .5, c * 2.6 + s * .5, 0, 0, 0, a)] });

  // ---------- the ground: one set of triangles for every 24 squares, so only what's in view is drawn ----------
  // the colour and slope of every spot on the map, worked out once and used for the ground and for the map picture
  const vn = (x, y) => { const h = (i, j) => { let n = Math.imul(i, 374761393) + Math.imul(j, 668265263) | 0; n = Math.imul(n ^ n >>> 13, 1274126177); return ((n ^ n >>> 16) >>> 0) / 4294967296 }, i = Math.floor(x), j = Math.floor(y); let u = x - i, v = y - j; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); const a = h(i, j), b = h(i + 1, j), c = h(i, j + 1), d = h(i + 1, j + 1); return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v };
  function* tones(M) {
    const raw = h => { const k = new THREE.Color(h); return [k.r * .95, k.g * .95, k.b * .95] }, { NX, NZ, H, SF, RD, IN, BI } = M, N = NX * NZ;
    const sets = (M.themes || [M.biome]).map(w => { const L = lookOf(M, w), rgbs = { [GRASS]: L.g.map(raw), [SAND]: L.sand.map(raw), [ROAD]: L.g.map(raw), [ROCK]: L.spot.map(raw), [ICE]: (w === 'frost' ? ['#8fd8f4', '#a2e2f8', '#80cdee'] : ['#93d8e2', '#87cdd9', '#a5e2ea']).map(raw), [MUD]: L.mud.map(raw) }; if (w === 'desert' || w === 'sands') rgbs[ROAD] = rgbs[SAND]; return { rgbs, cliff: raw(L.cliff), verge: raw(L.road), regions: L.regions?.map(r => r.map(raw)) } });
    const C = new Uint8Array(N * 3), Q = new Float32Array(N * 3);
    for (let j = 0; j < NZ; j++) { for (let i = 0; i < NX; i++) {
      const k = j * NX + i, h = H[k]; if (h < -4) { Q[k * 3 + 1] = 1; continue }
      const dx = H[i ? k - 1 : k] - H[i < NX - 1 ? k + 1 : k], dz = H[j ? k - NX : k] - H[j < NZ - 1 ? k + NX : k], l = Math.sqrt(dx * dx + 4 * STEP * STEP + dz * dz), ny = 2 * STEP / l; Q[k * 3] = dx / l; Q[k * 3 + 1] = ny; Q[k * 3 + 2] = dz / l;
      const { rgbs, cliff, verge, regions } = sets[BI ? BI[k] : 0] || sets[0], w = ((i * 73856093 ^ j * 19349663) >>> 0) % 1000 / 1000, s = SF[k]; let R = (rgbs[s] || rgbs[GRASS])[w * 3 | 0]; if (regions && (s === GRASS || s === ROAD || s === MUD)) { const v = vn(i * .02 + 3, j * .02 + 8); if (v > .56) R = regions[1][w * 3 | 0]; else if (v > .4) R = regions[0][w * 3 | 0] }
      // steep ground takes the deep colour, in soft bands like a painted map
      let st = Math.min(1, Math.max(0, (.93 - ny) / .2)); st = Math.min(.92, st * (.75 + vn(i * .11, h * .22) * .5)); const v = (.95 + w * .08) * (.94 + vn(i * .07, j * .07) * .12) * (h < .7 && s === SAND ? .82 : 1), rd = RD[k] > 4.5 && RD[k] < 10 ? .45 * (1 - (RD[k] - 4.5) / 5.5) : 0;
      for (let q = 0; q < 3; q++) { let a = R[q]; a += (verge[q] - a) * rd; a += (cliff[q] - a) * st; C[k * 3 + q] = Math.min(255, a * v * 255) }
    } if (j % 12 === 11) yield } return { C, Q };
  }
  // the map from above, lit from the top left, as on the menu and in the corner while driving
  function* picture(M, T, w) {
    // land only, without the empty sea around it
    const { NX, NZ, H, IN } = M, L = lookOf(M), hex = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)), h = w; let a0 = NX, a1 = 0, b0 = NZ, b1 = 0; for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) if (H[j * NX + i] > 0) { if (i < a0) a0 = i; if (i > a1) a1 = i; if (j < b0) b0 = j; if (j > b1) b1 = j } yield;
    const turn = false, wide = turn ? b1 - b0 : a1 - a0, tall = turn ? a1 - a0 : b1 - b0, S = Math.min(w * .92 / wide, h * .9 / tall), ca = (a0 + a1) / 2, cb = (b0 + b1) / 2, at = (x, z) => { const i = (x - M.x0) / STEP - ca, j = (z - M.z0) / STEP - cb; return turn ? [w / 2 + j * S, h / 2 - i * S] : [w / 2 + i * S, h / 2 + j * S] };
    const cv = document.createElement('canvas'), g = cv.getContext('2d'); cv.width = w; cv.height = h; const im = g.createImageData(w, h), D = im.data, deep = hex(L.sea[0]), shal = hex(L.sea[1]), G = new Uint8Array(256).map((_, i) => Math.pow(i / 255, 1 / 2.2) * 255), lx = -.5, ly = .74, lz = turn ? .44 : -.44, SS = Math.max(1, Math.min(3, Math.ceil(1 / S))), col = [0, 0, 0];
    const lit = k => Math.max(.42, .3 + 1.02 * (T.Q[k * 3] * lx + T.Q[k * 3 + 1] * ly + T.Q[k * 3 + 2] * lz));
    for (let y = 0; y < h; y++) { for (let x = 0; x < w; x++) {
      // a small map drawn big: blend the four nearest spots, with a clean line where the land ends
      if (S > 1.3) { const X = (x + .5 - w / 2) / S + ca, Y = (y + .5 - h / 2) / S + cb, i = Math.floor(X), j = Math.floor(Y), u = X - i, v = Y - j; if (i >= 0 && j >= 0 && i < NX - 1 && j < NZ - 1) { let up = 0, W = 0, e = 0; const c = [0, 0, 0]; for (let n = 0; n < 4; n++) { const k = (j + (n >> 1)) * NX + i + (n & 1), f = (n & 1 ? u : 1 - u) * (n >> 1 ? v : 1 - v); up += f * Math.max(-3, Math.min(3, H[k])); e += f * Math.max(0, Math.min(1, (IN[k] + 9) / 9)); if (H[k] > 0) { const l = lit(k); W += f; for (let q = 0; q < 3; q++) c[q] += f * Math.min(255, G[T.C[k * 3 + q]] * l) } }
        const o = (y * w + x) * 4, m = 1 - .2 * Math.min(1, Math.hypot(x / w - .5, y / h - .5) * 1.5), t = .5 + .5 * e * e; for (let q = 0; q < 3; q++) D[o + q] = up > 0 && W ? c[q] / W : (deep[q] + (shal[q] - deep[q]) * t) * m; D[o + 3] = 255; continue } }
      const o = (y * w + x) * 4; col[0] = col[1] = col[2] = 0; D[o + 3] = 255;
      for (let u = 0; u < SS; u++) for (let v = 0; v < SS; v++) { const X = (x + (u + .5) / SS - w / 2) / S, Y = (y + (v + .5) / SS - h / 2) / S, i = Math.round((turn ? -Y : X) + ca), j = Math.round((turn ? X : Y) + cb), in_ = i >= 0 && j >= 0 && i < NX && j < NZ, k = j * NX + i;
        if (in_ && H[k] > 0) { const li = Math.max(.42, .3 + 1.02 * (T.Q[k * 3] * lx + T.Q[k * 3 + 1] * ly + T.Q[k * 3 + 2] * lz)); for (let q = 0; q < 3; q++) col[q] += Math.min(255, G[T.C[k * 3 + q]] * li) }
        else { const e = in_ ? Math.max(0, Math.min(1, (IN[k] + 9) / 9)) : 0, m = 1 - .2 * Math.min(1, Math.hypot(x / w - .5, y / h - .5) * 1.5), t = .5 + .5 * e * e; for (let q = 0; q < 3; q++) col[q] += (deep[q] + (shal[q] - deep[q]) * t) * m } }
      for (let q = 0; q < 3; q++) D[o + q] = col[q] / (SS * SS);
    } if (y % 10 === 9) yield } g.putImageData(im, 0, 0);
    const U = S / STEP; g.lineJoin = g.lineCap = 'round';
    for (const [c, W, al] of [[L.cliff, 13, .35], [L.road, 9, 1]]) { g.strokeStyle = c; g.globalAlpha = al; g.lineWidth = Math.max(W > 9 ? 2.6 : 1.5, W * U); for (const { path, land } of M.routes) { g.beginPath(); let on = false; for (let i = 0; i < path.length; i += 3) { if (land[i]) { on ? g.lineTo(...at(...path[i])) : g.moveTo(...at(...path[i])); on = true } else on = false } g.stroke() } } yield;
    const DOT = { pine: '#2f6e57', oak: M.biome === 'autumn' ? '#a5502c' : '#3f7a3c', palm: '#2f7d4a', cactus: '#4f8048', wall: '#f0e2c4', bastion: '#fff2d8', keep: '#fff2d8', pyramid: '#f2dca8', obelisk: '#ffe08a', giant: '#1f5a2c', crystal: '#e8fbff', vent: '#ff7a2c', idol: '#d8dcc0', dead: '#7a5a48', house: '#f3ead8', barn: '#a83a32', mill: '#fff6e4', light: '#e0483e', tower: '#8a5a3a', tent: '#eba03c' };
    M.props.forEach((p, i) => { const c = DOT[p.k]; if (!c) return; const home = p.hit?.box, r = Math.max(home ? 1.1 : .55, (home ? 3.8 : 1.6) * U), [X, Y] = at(p.x, p.z); g.globalAlpha = home ? 1 : .75; g.fillStyle = c; g.fillRect(X - r, Y - r, r * 2, r * 2) }); g.globalAlpha = 1;
    for (const d of M.decks) { g.save(); g.translate(...at(d.x, d.z)); g.rotate(-d.yaw - (turn ? Math.PI / 2 : 0)); g.fillStyle = d.kind === 'way' ? '#ffd23c' : d.beam || d.piece?.dx !== undefined ? '#ff4f9a' : d.bank ? '#4f8fd8' : d.kind === 'ramp' ? '#e2673a' : '#6e4a34'; const a = Math.max(1.6, d.hw * 2 * U), b = Math.max(1.6, d.hl * 2 * U); g.fillRect(-a / 2, -b / 2, a, b); g.restore() }
    return { cv, at };
  }
  // how much sky each spot sees: hollows, the feet of hills, and the ground under trees and walls are darker
  const SHADE = { oak: [4, .3], pine: [3.6, .3], palm: [3.4, .22], giant: [9, .34], bush: [2.4, .2], rock: [2.8, .22], cactus: [2.4, .16], house: [7, .34], barn: [9, .34], mill: [6, .3], tower: [6, .3], keep: [10, .34], bastion: [7, .3], wall: [5, .26], pyramid: [11, .3], light: [5, .3], tent: [4.5, .28] };
  function* hollows(M) {
    const { NX, NZ, H } = M, A = new Uint8Array(NX * NZ).fill(255), at = (i, j) => Math.max(-2, H[Math.min(NZ - 1, Math.max(0, j)) * NX + Math.min(NX - 1, Math.max(0, i))]);
    for (let j = 0; j < NZ; j++) { for (let i = 0; i < NX; i++) { const h = H[j * NX + i]; if (h < -1.4) continue; let o = 0; for (const [r, k] of [[1, 1.1], [3, .8]]) { let up = 0; for (const [x, z] of [[r, 0], [-r, 0], [0, r], [0, -r]]) up += Math.max(-.4, (at(i + x, j + z) - h) / (r * STEP)); o += Math.max(0, up / 4) * k } A[j * NX + i] = 255 * (1 - Math.min(.5, o)) } if (j % 24 === 23) yield }
    for (const p of M.props) { const q = SHADE[p.k]; if (!q) continue; const r = q[0] * (p.s || 1), ci = (p.x - M.x0) / STEP, cj = (p.z - M.z0) / STEP, n = Math.ceil(r / STEP); for (let j = Math.max(0, Math.round(cj) - n); j <= Math.min(NZ - 1, Math.round(cj) + n); j++) for (let i = Math.max(0, Math.round(ci) - n); i <= Math.min(NX - 1, Math.round(ci) + n); i++) { const d = Math.hypot(i - ci, j - cj) * STEP / r; if (d < 1) { const k = j * NX + i; A[k] = Math.max(90, A[k] * (1 - q[1] * (1 - d * d))) } } } return A;
  }
  function* ground(M, scene, mat, T, roadMat = matte) {
    const L = lookOf(M), c = h => rgb(h), CH = 24, { NX, NZ, H } = M, A = yield* hollows(M); let pos, col;
    for (let cz = 0; cz < NZ - 1; cz += CH) { for (let cx = 0; cx < NX - 1; cx += CH) {
      const cells = [], j1 = Math.min(NZ - 1, cz + CH), i1 = Math.min(NX - 1, cx + CH); for (let j = cz; j < j1; j++) for (let i = cx; i < i1; i++) { const k = j * NX + i; if (Math.max(H[k], H[k + 1], H[k + NX], H[k + NX + 1]) >= -1.4) cells.push(k) }
      if (!cells.length) continue; const n = cells.length * 6, P3 = new Float32Array(n * 3), N4 = new Int8Array(n * 4), C4 = new Uint8Array(n * 4); let o = 0;
      const tri = (a, b, d) => { const ax = a % NX, az = a / NX | 0, ux = (b % NX - ax) * STEP, uz = ((b / NX | 0) - az) * STEP, uy = H[b] - H[a], vx = (d % NX - ax) * STEP, vz = ((d / NX | 0) - az) * STEP, vy = H[d] - H[a], nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, l = .35 / Math.sqrt(nx * nx + ny * ny + nz * nz);
        for (let t = 0; t < 3; t++) { const k = t === 0 ? a : t === 1 ? b : d, x = nx * l + T.Q[k * 3] * .65, y = ny * l + T.Q[k * 3 + 1] * .65, z = nz * l + T.Q[k * 3 + 2] * .65, q = 127 / Math.sqrt(x * x + y * y + z * z); P3[o * 3] = M.x0 + k % NX * STEP; P3[o * 3 + 1] = H[k]; P3[o * 3 + 2] = M.z0 + (k / NX | 0) * STEP; N4[o * 4] = x * q; N4[o * 4 + 1] = y * q; N4[o * 4 + 2] = z * q; C4[o * 4] = T.C[k * 3]; C4[o * 4 + 1] = T.C[k * 3 + 1]; C4[o * 4 + 2] = T.C[k * 3 + 2]; C4[o * 4 + 3] = A[k]; o++ } };
      for (const k of cells) { tri(k, k + NX, k + 1); tri(k + 1, k + NX, k + NX + 1) }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P3, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N4, 4, true)); g.setAttribute('color', new THREE.BufferAttribute(C4, 4, true));
      g.computeBoundingSphere(); const m = new THREE.Mesh(g, mat); m.receiveShadow = true; m.userData.land = true; scene.add(m); yield;
    } }
    // the road: a smooth ribbon laid over the ground, with two lighter wheel tracks
    const rc = c(L.road), lt = rc.map(v => Math.min(1, v * 1.14)), dk = rc.map(v => v * .8), OVER = { [MUD]: [c('#6b4630'), c('#7a5238')], [ICE]: [c('#a8e2f0'), c('#c4eef8')], [SAND]: [c('#edd595'), c('#e2c680')], [ROCK]: [c('#8f8b98'), c('#a5a1ae')] }, C = [dk, rc, lt, rc, lt, rc, dk];
    pos = []; col = []; yield* ribbon(M, (a, b, d, f, k) => { pos.push(...a, ...b, ...d, ...b, ...f, ...d); let q = C[k]; if (M.G && k && k < 6) { const s = M.SF[Math.round(((b[2] + d[2]) / 2 - M.z0) / STEP) * NX + Math.round(((b[0] + d[0]) / 2 - M.x0) / STEP)]; if (OVER[s]) q = OVER[s][(k + (pos.length / 18 | 0)) % 2] } for (let t = 0; t < 6; t++) col.push(...q) });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(col), 3)); g.computeVertexNormals(); const N = g.attributes.normal; for (let i = 0; i < N.count; i++) if (N.getY(i) < 0) N.setXYZ(i, -N.getX(i), -N.getY(i), -N.getZ(i));
    const road = new THREE.Mesh(g, roadMat({ side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 })); road.receiveShadow = true; scene.add(road); yield;
  }
  // pools of lava, and the fire inside volcanoes: [where they are, how they glow]
  function pools(M) {
    const l = (M.forms || []).filter(f => M.themes && M.themes[f.b] === 'lava' && (f.kind === 'pond' || f.kind === 'volcano')); const L = M.lava || []; if (!l.length && !L.length) return null;
    const g = join([...L.map(o => { const q = part(new THREE.CircleGeometry(o.r + 1, 24).rotateX(-Math.PI / 2), '#ff7a2c'); q.g.translate(o.x, o.y, o.z); return q }), ...l.map(f => { const up = f.kind === 'volcano', q = part(new THREE.CircleGeometry(up ? f.R * .24 : f.R + 7, 24).rotateX(-Math.PI / 2), '#ff7a2c'); q.g.translate(f.x, up ? height(M, f.x, f.z) + .8 : .3, f.z); return q })]);
    return new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: { t: { value: 0 } }, vertexShader: 'varying vec3 w; void main(){ vec4 p = modelMatrix*vec4(position,1.); w = p.xyz; gl_Position = projectionMatrix*viewMatrix*p; }',
      fragmentShader: `varying vec3 w; uniform float t; float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233)))*43758.5453); } float n(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
        void main(){ float a = n(w.xz*.28+t*.12), b = n(w.xz*.7-t*.1), k = smoothstep(.34,.62,a*.65+b*.35); vec3 c = mix(vec3(1.,.72,.16), vec3(.86,.16,.03), k); c = mix(c, vec3(.2,.04,.04), smoothstep(.62,.8,a*.65+b*.35)); gl_FragColor = vec4(c,1.);\n#include <colorspace_fragment>\n}` }));
  }
  const build = makeBuild({ THREE, part, box, cyl, ball, wedge, height, mulberry, STEP });
  // ramps and bridges
  function decks(M) {
    const p = M.wonders ? build(M) : []; for (const d of M.decks) { if (d.kind === 'way') continue;
      const l = Math.hypot(d.hl * 2, d.y1 - d.y0), tilt = Math.atan2(d.y1 - d.y0, d.hl * 2), n = Math.max(4, Math.round(l / 1.1)), q = [], ramp = d.kind === 'ramp', wall = d.bank, W2 = wall ? d.hw * Math.hypot(1, d.bank) : d.hw;
      for (let i = 0; i < n; i++) { const z = l / 2 - (i + .5) * l / n; q.push(box(W2 * 2, .16, l / n * (wall ? 1 : .92), wall ? (i % 2 ? '#4f8fd8' : '#e9eef6') : ramp ? (i % 3 === 2 ? '#ffcf3f' : '#e8743c') : i % 2 ? '#c98f55' : '#b87f49', 0, -.08, z)) }
      if (ramp) { q.push(box(.24, .3, l, '#ffffff', -d.hw, 0, 0), box(.24, .3, l, '#ffffff', d.hw, 0, 0)); for (const x of [-d.hw + .3, d.hw - .3]) q.push(box(.3, 3, .3, '#9b6636', x, -1.6, -l / 2 + .5)) }
      else if (wall) { const e = Math.sign(d.bank); q.push(box(.26, .3, l, '#ffcf3f', e * W2, .04, 0)) }
      else if (d.kind === 'deck') { for (const x of [-d.hw, d.hw]) q.push(box(.18, .26, l, '#f2d9a8', x, .02, 0)); if (d.end !== 1 || d.hl > 5) for (let i = 1; i < n; i += 4) for (const x of [-d.hw + .25, d.hw - .25]) { const z = l / 2 - i * l / n, up = d.y0 + (d.y1 - d.y0) * (i / n) - height(M, d.x, d.z); if (up > .9) q.push(box(.26, up + .8, .26, '#7a4d34', x, -up / 2 - .45, z)) } }
      else for (let i = 0; i <= n; i += 3) for (const x of [-d.hw, d.hw]) q.push(box(.2, 1.2, .2, '#8a5a3a', x, .4, l / 2 - i * l / n)), i + 3 <= n && q.push(box(.09, .09, 3 * l / n, '#f2d9a8', x, .85, l / 2 - (i + 1.5) * l / n)), i % 6 === 0 && q.push(box(.34, 9, .34, '#7a4d34', x * .9, -4.6, l / 2 - i * l / n));
      M4.compose(V.set(d.x, (d.y0 + d.y1) / 2, d.z), Q.setFromEuler(E.set(tilt, d.yaw, wall ? Math.atan(d.bank) : 0, 'YXZ')), S.setScalar(1)); E.order = 'XYZ'; const m = M4.clone(); for (const x of q) { x.g.applyMatrix4(m); p.push(x) }
      // a wall stands on straight posts under its top edge
      if (wall) { const e = Math.sign(d.bank), up = (d.y0 + d.y1) / 2 + Math.abs(d.bank) * d.hw, X = d.x + Math.cos(d.yaw) * e * (d.hw - .2), Z = d.z - Math.sin(d.yaw) * e * (d.hw - .2), h = Math.max(.6, up - height(M, X, Z) + .5); p.push(box(.32, h, .32, '#7a4d34', X, up - .35 - h / 2, Z)) }
    } return p.length ? join(p) : null;
  }
  const cars = makeCars({ THREE, part, box, cyl, ball, wedge, jeep, lamps, wheel });
  const checks = (w, d, y = 0) => { const p = [], n = Math.round(w / .9); for (let i = 0; i < n; i++) for (let j = 0; j < d; j++) p.push(box(w / n, .1, .9, (i + j) % 2 ? '#ffffff' : '#241d33', (i + .5) * w / n - w / 2, y, (j - (d - 1) / 2) * .9)); return p };
  const gate = (c, w = 5.6) => [...[-w, w].flatMap(x => [cyl(.34, .4, 6.6, 8, c, x, 3, 0), cyl(.5, .5, .5, 8, '#ffffff', x, .4, 0), ball(.5, 1, '#ffd23c', x, 6.6, 0)]), ...(() => { const p = []; for (let i = 0; i < 14; i++) for (let j = 0; j < 2; j++) p.push(box(w * 2 / 14, .7, .3, (i + j) % 2 ? '#ffffff' : '#241d33', (i + .5) * w * 2 / 14 - w, 5.4 + j * .7, 0)); return p })()];

  // ---------- the sea: foam rings around every island ----------
  function sea(M, lite) {
    const t = new Uint8Array(M.NX * M.NZ); for (let i = 0; i < t.length; i++) t[i] = Math.max(0, Math.min(255, (M.IN[i] + 9) / 12 * 255));
    const tex = new THREE.DataTexture(t, M.NX, M.NZ, THREE.RedFormat); tex.minFilter = tex.magFilter = THREE.LinearFilter; tex.unpackAlignment = 1; tex.needsUpdate = true; const L = lookOf(M), col = c => new THREE.Color(c);
    const m = new THREE.ShaderMaterial({ uniforms: { map: { value: tex }, o: { value: new THREE.Vector4(M.x0, M.z0, M.NX * STEP, M.NZ * STEP) }, t: { value: 0 }, deep: { value: col(L.sea[0]) }, shal: { value: col(L.sea[1]) }, fog: { value: col(L.fog) }, eye: { value: new THREE.Vector3() } },
      vertexShader: 'varying vec3 w; void main(){ vec4 p = modelMatrix*vec4(position,1.); w = p.xyz; gl_Position = projectionMatrix*viewMatrix*p; }',
      fragmentShader: `varying vec3 w; uniform sampler2D map; uniform vec4 o; uniform float t; uniform vec3 deep, shal, fog, eye;
        float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233)))*43758.5453); }
        float n(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
        void main(){ vec2 u=(w.xz-o.xy)/o.zw + .5/vec2(${M.NX}.,${M.NZ}.); float e = (u.x<0.||u.y<0.||u.x>1.||u.y>1.) ? 0. : texture2D(map,u).r, d = e*12.-9., wob = n(w.xz*.22+t*.15)*1.6;
          vec3 c = mix(deep, shal, smoothstep(0.,.8,e)*.9);
          float far = length(w-eye);
          vec3 v = normalize(eye-w); vec2 r = vec2(n(w.xz*.35+t*.5)-n(w.xz*.35+vec2(1.2,0.)+t*.5), n(w.xz*.35+t*.5)-n(w.xz*.35+vec2(0.,1.2)+t*.5));
          ${lite ? '' : 'r += .5*vec2(n(w.xz*1.1-t*.8)-n(w.xz*1.1+vec2(1.,0.)-t*.8), n(w.xz*1.1-t*.8)-n(w.xz*1.1+vec2(0.,1.)-t*.8));'}
          vec3 k = normalize(vec3(r.x, 2.6 + far*.012, r.y)); float f = pow(1.-max(dot(v,k),0.),4.);
          c = mix(c, fog*.92, f*.7); c += vec3(1.,.93,.8)*pow(max(dot(reflect(-v,k),normalize(vec3(-.5,.62,-.42))),0.),90.)*.7;
          float foam = smoothstep(-2.4,-.1,d+wob*.8+sin(t*.8+w.x*.05)*.5); c = mix(c, vec3(.93,.97,.97), foam*(.35+.5*n(w.xz*1.4+t*.3)));
          c = mix(c, fog, smoothstep(250.,1500.,far)); gl_FragColor = vec4(c,1.); #include <colorspace_fragment>
        }`.replace('; #include', ';\n#include') });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(6000, 6000).rotateX(-Math.PI / 2), m); mesh.frustumCulled = false; return mesh;
  }
  // the sky: soft clouds painted from one small picture of noise, lit from the sun's side, and far-off land along the horizon. None of it moves
  let puffs = null;
  function noise() { if (puffs) return puffs; const n = 256, d = new Uint8Array(n * n), rnd = (x, y, p) => { let h = Math.imul((x % p + p) % p, 374761393) + Math.imul((y % p + p) % p, 668265263) + p * 97 | 0; h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296 };
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { let v = 0, a = .5; for (let p = 5; p < 130; p *= 2) { const X = x / n * p, Y = y / n * p, i = Math.floor(X), j = Math.floor(Y); let u = X - i, w = Y - j; u = u * u * u * (u * (u * 6 - 15) + 10); w = w * w * w * (w * (w * 6 - 15) + 10); v += a * ((rnd(i, j, p) * (1 - u) + rnd(i + 1, j, p) * u) * (1 - w) + (rnd(i, j + 1, p) * (1 - u) + rnd(i + 1, j + 1, p) * u) * w); a *= .5 } d[y * n + x] = Math.min(255, v * 255) }
    puffs = new THREE.DataTexture(d, n, n, THREE.RedFormat); puffs.wrapS = puffs.wrapT = THREE.RepeatWrapping; puffs.magFilter = THREE.LinearFilter; puffs.minFilter = THREE.LinearMipmapLinearFilter; puffs.generateMipmaps = true; puffs.unpackAlignment = 1; puffs.needsUpdate = true; return puffs }
  function sky(M) { const L = lookOf(M), R = mulberry((M.seed | 0) + 77), a = new THREE.Color(L.sky[0]), b = new THREE.Color(L.fog), gloom = M.biome === 'lava';
    const m = new THREE.Mesh(new THREE.SphereGeometry(1900, 32, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: { a: { value: a }, b: { value: b }, nt: { value: L.night ? 1 : 0 }, w: { value: L.cloud ? new THREE.Color(L.cloud[0]) : new THREE.Color(L.sun).lerp(new THREE.Color(gloom ? '#6a4a48' : '#ffffff'), gloom ? .8 : .72) }, u: { value: L.cloud ? new THREE.Color(L.cloud[1]) : b.clone().lerp(a, .42).multiplyScalar(.93) }, s: { value: new THREE.Vector3(...(L.sunAt || [-.5, .55, -.6])).normalize() }, n1: { value: noise() }, o: { value: new THREE.Vector3(R(), R(), .43 + R() * .075) } }, vertexShader: 'varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: `varying vec3 d; uniform vec3 a,b,s,w,u,o; uniform float nt; uniform sampler2D n1; float hs(vec3 p){ return fract(sin(dot(p, vec3(12.9898,78.233,37.719)))*43758.5453); }
      float puff(vec2 p){ return texture2D(n1,p).r*.62 + texture2D(n1,p*2.9+.31).r*.26 + texture2D(n1,p*8.3+.77).r*.12; }
      void main(){ vec3 n = normalize(d); vec3 c = mix(b,a,pow(smoothstep(-.02,.75,n.y),.7)); float k = dot(n,s); if (nt < .5) c += vec3(1.,.86,.62)*(pow(max(k,0.),12.)*.16+pow(max(k,0.),900.)*1.4);
        else { vec3 q = n*120., i = floor(q); float h = hs(i), big = hs(i + 7.); vec3 e = q - i - .5 - (vec3(hs(i+1.), hs(i+2.), hs(i+3.)) - .5)*.5; c += vec3(.8 + .2*big, .88, 1.)*step(.985, h)*smoothstep(.2 + .16*big, .03, length(e))*(.35 + .8*big*big)*smoothstep(.02,.25,n.y);
          c += vec3(.35,.45,.75)*pow(max(k,0.),40.)*.3; float m = smoothstep(.99895, .99915, k); vec3 mx = normalize(cross(s, vec3(0.,1.,0.))); vec2 mp = vec2(dot(n, mx), dot(n, cross(mx, s)))*4.; float spots = texture2D(n1, mp + .37).r*.7 + texture2D(n1, mp*2.7).r*.3; c = mix(c, vec3(.93,.95,1.)*mix(.62, 1.02, smoothstep(.36,.56,spots)), m); }
        if (n.y > .015) { vec2 p = n.xz/(n.y + .2)*vec2(.15,.19) + o.xy; float q = puff(p), thick = smoothstep(o.z, o.z + .19, q), away = smoothstep(.02,.2,n.y);
          float lit = clamp(.62 + (q - puff(p + s.xz*.022))*5.5, 0., 1.); vec3 cl = mix(u, w, lit*(1. - thick*.18)); cl += vec3(1.,.9,.72)*pow(max(k,0.),8.)*(1.-thick)*(nt > .5 ? .05 : .3);
          c = mix(c, mix(b, cl, .35 + .65*away), thick*away*.93); }
        gl_FragColor = vec4(c,1.);
#include <colorspace_fragment>
}` })); m.frustumCulled = false; m.renderOrder = -3; m.userData.sun = m.material.uniforms.s.value;
    // three rows of hills and mountains, paler the further they are, with open sea between them
    const cliff = new THREE.Color(L.cliff), green = new THREE.Color(L.g[1]), cold = /snow|frost/.test(M.biome) || M.season === 'winter' && M.biome !== 'lava', P = [], K = [], c = new THREE.Color(), N = 220;
    for (let row = 0; row < 3; row++) { const far = 1780 - row * 90, tall = [250, 150, 78][row], ph = R() * 90, haze = [.7, .54, .38][row], land = cliff.clone().lerp(green, [.15, .4, .7][row]), hs = [], at = (i, f) => { const q = i / N * 6.28319; return [Math.sin(q) * far * f, Math.cos(q) * far * f] };
      for (let i = 0; i <= N; i++) { const q = (i % N) / N * 6.28319, v = x => Math.sin(q * x + ph * x), big = .5 + .28 * v(2) + .22 * v(3 + row), jag = .5 + .24 * v(11 + row * 3) + .16 * v(23) + .1 * v(47); hs.push(Math.max(-14, (big - .42 - row * .04) * 1.9 * tall * (.45 + jag * .85))) }
      for (let i = 0; i < N; i++) for (const [p, q, t] of [[0, 0, 0], [1, 0, 0], [1, 1, 0], [0, 0, 0], [1, 1, 0], [0, 1, 0]]) { const h = hs[i + p], y = q ? h : -14, [x, z] = at(i + p, 1); P.push(x, y, z); const slope = (hs[i + 1] - hs[i]) / (tall * .16), light = 1 - Math.max(-.16, Math.min(.2, slope * .12)); c.copy(land).multiplyScalar(light); if (cold && q && h > tall * .45) c.lerp(new THREE.Color(L.night ? '#566ca6' : '#ffffff'), .75); c.lerp(b, q ? haze : Math.min(1, haze + .3)); K.push(c.r, c.g, c.b) } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3)); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(K), 3)); const l = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, depthWrite: false, side: THREE.DoubleSide })); l.frustumCulled = false; l.renderOrder = -2; m.add(l); return m }
  // a hot air balloon: striped cloth, ropes and a basket
  function balloon(i) { const [x, y, z] = [['#e8504a', '#fff4e2', '#f2b632'], ['#3f7fd0', '#fff4e2', '#ffd23c'], ['#8a5ad0', '#ffb0c8', '#fff4e2'], ['#2f9a6a', '#ffe08a', '#e8504a']][i % 4], p = []; for (let k = 0; k < 16; k++) { const from = k / 16 * 6.28319, c = i % 2 ? [x, y][k % 2] : [x, x, y, z][k % 4]; p.push(part(new THREE.SphereGeometry(7, 2, 9, from, .3927, 0, 2.05).scale(1, 1.08, 1), c, 0, 14, 0), part(new THREE.CylinderGeometry(6.2, 1.7, 5.6, 2, 1, true, from, .3927), c, 0, 7.75, 0)) }
    p.push(cyl(1.75, 1.75, .5, 14, z, 0, 5, 0), box(2.5, 1.7, 2.5, '#a8713e', 0, .4, 0), box(2.8, .3, 2.8, '#7a4d2a', 0, 1.3, 0), cyl(.3, .4, .7, 8, '#6d7a8c', 0, 3.3, 0), cone2(.28, 1, '#ffb03c', 0, 4.1, 0)); for (const a of [-1, 1]) for (const b of [-1, 1]) p.push(cyl(.05, .05, 3.8, 4, '#5a4636', a * 1.25, 3.1, b * 1.25)); return p }
  const cone2 = (r, h, c, x, y, z) => cyl(0, r, h, 7, c, x, y, z);
  return { part, ball, wedge, noise, tones, picture, join, matte, paint, cars, jeep, lamps, ring, ringGlow, spring, wheel, props, sails, ground, pools, decks, checks, gate, sea, sky, balloon, box, cyl };
}
