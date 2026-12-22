// Island Hopper's looks: the jeep, every prop, the ground, the sea and the sky. All of it is made here from simple shapes, so there are no model files to download.
import { height, GRASS, SAND, ROAD, ROCK, ICE, MUD, STEP, BOXES } from './hopper-core.js?v=2';

export const LOOK = {
  meadow: { sky: ['#3f7fc0', '#cfe3ee'], sea: ['#174d70', '#3f9aa0'], g: ['#6f9a48', '#658f42', '#7ba552'], hill: '#5d7f42', road: '#b5976c', fog: '#c9dce6', sun: '#ffedd0', name: 'Meadow' },
  desert: { sky: ['#4d8cc4', '#ecd9bd'], sea: ['#17536f', '#4a9d9c'], g: ['#9a9a58', '#8f8f50', '#a6a562'], hill: '#a87a50', road: '#b58a5e', fog: '#e4d4bb', sun: '#ffe0b0', name: 'Desert' },
  snow: { sky: ['#5585b5', '#dbe6ee'], sea: ['#1d4866', '#4f8ea2'], g: ['#e6ecf0', '#dbe4ea', '#eff3f5'], hill: '#c3cfda', road: '#978775', fog: '#d6e1e9', sun: '#ffeedb', name: 'Snow' },
  autumn: { sky: ['#5583b2', '#ead6bf'], sea: ['#1c4a60', '#4a8c8c'], g: ['#9a8c46', '#8d803f', '#a69850'], hill: '#80703e', road: '#9f7d58', fog: '#dfd0bd', sun: '#ffd9a8', name: 'Autumn' },
  tropic: { sky: ['#2f86c8', '#cbe8ec'], sea: ['#0f5f80', '#45b3ae'], g: ['#5b9b50', '#528f49', '#67a85a'], hill: '#437d45', road: '#cdb283', fog: '#c6e0e4', sun: '#fff0cf', name: 'Tropical' },
};

export function makeArt(THREE, lite) {
  const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), V = new THREE.Vector3(), S = new THREE.Vector3(), COL = {};
  const rgb = c => COL[c] || (COL[c] = (k => { const l = k.r * .3 + k.g * .59 + k.b * .11; return [k.r, k.g, k.b].map(v => (l + (v - l) * .8) * .86) })(new THREE.Color(c)));
  const part = (geo, color, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s = 1) => { const g = geo.index ? geo.toNonIndexed() : geo; Q.setFromEuler(E.set(rx, ry, rz)); Array.isArray(s) ? S.set(...s) : S.setScalar(s); g.applyMatrix4(M4.compose(V.set(x, y, z), Q, S)); return { g, c: rgb(color) } };
  const box = (w, h, d, c, ...at) => part(new THREE.BoxGeometry(w, h, d), c, ...at);
  const cyl = (a, b, h, n, c, ...at) => part(new THREE.CylinderGeometry(a, b, h, n), c, ...at);
  const ball = (r, d, c, ...at) => part(new THREE.IcosahedronGeometry(r, d), c, ...at);
  // a box whose top is a different size: cabins, bonnets, roofs
  const wedge = (w, h, d, tw, td, c, x = 0, y = 0, z = 0, shift = 0, ry = 0) => { const g = new THREE.BoxGeometry(w, h, d), p = g.attributes.position; for (let i = 0; i < p.count; i++) if (p.getY(i) > 0) p.setXYZ(i, p.getX(i) * tw / w, p.getY(i), p.getZ(i) * td / d + shift); return part(g, c, x, y, z, 0, ry) };
  const roof = (w, h, d, c, y, z = 0) => wedge(w, h, d, .05, d, c, 0, y, z);
  // join parts into one shape with flat faces and a color for each part
  function join(parts) {
    let n = 0; for (const p of parts) n += p.g.attributes.position.count;
    const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Float32Array(n * 3); let o = 0;
    for (const p of parts) { const a = p.g.attributes.position.array;
      for (let i = 0; i < a.length; i += 9) {
        const ux = a[i + 3] - a[i], uy = a[i + 4] - a[i + 1], uz = a[i + 5] - a[i + 2], vx = a[i + 6] - a[i], vy = a[i + 7] - a[i + 1], vz = a[i + 8] - a[i + 2]; let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
        for (let k = 0; k < 9; k += 3) { const q = o + i + k; pos[q] = a[i + k]; pos[q + 1] = a[i + k + 1]; pos[q + 2] = a[i + k + 2]; nor[q] = nx; nor[q + 1] = ny; nor[q + 2] = nz; col[q] = p.c[0]; col[q + 1] = p.c[1]; col[q + 2] = p.c[2] }
      }
      o += a.length; p.g.dispose();
    }
    const g = new THREE.BufferGeometry(); for (const [k, a] of [['position', pos], ['normal', nor], ['color', col]]) g.setAttribute(k, new THREE.BufferAttribute(a, 3)); return g;
  }

  // ---------- paint: soft light on flat faces, like folded paper models ----------
  const matte = o => lite ? new THREE.MeshLambertMaterial({ vertexColors: true, ...o }) : new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .9, metalness: 0, ...o });
  const paint = o => lite ? matte(o) : new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .48, metalness: .12, ...o });

  // ---------- the jeep (front is -z) ----------
  const RED = '#c23a35', DRED = '#8e2320', NAVY = '#26344a', DARK = '#1d2233', STEEL = '#8fa3b8';
  function jeep(red = RED, dark = DRED) {
    const p = [
      box(1.66, .5, 3.86, red, 0, .02, 0), box(1.5, .2, 3.4, DARK, 0, -.3, 0),
      wedge(1.66, .26, 1.5, 1.5, 1.3, red, 0, .4, -1.15, .08), box(.72, .07, .8, dark, 0, .56, -1.05),
      wedge(1.62, .74, 2.3, 1.36, 1.84, red, 0, .64, .76, .02), box(1.3, .06, 1.8, '#d4615a', 0, 1.03, .78),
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
  function wheel() { const p = [cyl(.5, .5, .38, 16, '#22222e', 0, 0, 0, 0, 0, Math.PI / 2), cyl(.29, .29, .41, 9, '#b9c6d6', 0, 0, 0, 0, 0, Math.PI / 2), cyl(.1, .1, .44, 6, '#5b6880', 0, 0, 0, 0, 0, Math.PI / 2)]; for (let i = 0; i < 13; i++) { const a = i / 13 * Math.PI * 2; p.push(box(.42, .12, .13, '#14141c', 0, Math.cos(a) * .53, Math.sin(a) * .53, a)) } return p }

  // ---------- props ----------
  const leafy = (a, b, c) => [cyl(.2, .34, 2.4, 6, '#8a5a3a', 0, 1.1, 0), ball(1.5, 1, a, 0, 3.4, 0, 0, .4, 0, [1, .85, 1]), ball(1.05, 1, b, .95, 2.9, .3, 0, 1, 0), ball(1, 1, c, -.8, 2.8, -.5, 0, 2, 0), ball(.95, 1, b, -.1, 4.4, .1)];
  const pine = (a, b, snow) => [cyl(.18, .3, 1.6, 6, '#7a4d34', 0, .7, 0), cyl(0, 1.6, 2.2, 8, a, 0, 2.2, 0), cyl(0, 1.3, 2, 8, b, 0, 3.5, 0, 0, .4), cyl(0, .95, 1.8, 8, a, 0, 4.8, 0), ...(snow ? [cyl(0, .5, .95, 8, '#ffffff', 0, 5.28, 0), cyl(.72, 1.02, .3, 8, '#ffffff', 0, 3.2, 0, 0, .4)] : [])];
  const flowers = (a, b, c) => [a, b, c, a, b].flatMap((k, i) => { const x = Math.sin(i * 2.4) * .5, z = Math.cos(i * 2.4) * .5, h = .4 + i % 3 * .12; return [box(.05, h, .05, '#4fa343', x, h / 2, z), cyl(.16, .1, .12, 5, k, x, h + .03, z), cyl(.06, .06, .16, 5, '#ffe066', x, h + .05, z)] });
  const HOUSE = [['#fff1dc', '#e4574c'], ['#ffe08a', '#3f7fd0'], ['#cfeee4', '#e88a3a'], ['#f7c8c2', '#7b5bb5']];
  function house(i, snow) { const [w, r] = HOUSE[i], [hw, hd] = BOXES.house; return [box(hw * 2 + .2, 4, hd * 2 + .2, '#9b8f96', 0, -1.7, 0), box(hw * 2 - .3, 2.9, hd * 2 - .3, w, 0, 1.7, 0), wedge(hw * 2 + .9, 2.2, hd * 2 + 1, hw * 2 - .4, .1, r, 0, 4.2, 0), ...(snow ? [wedge(hw * 2 + .2, 1.3, hd * 1.2, hw * 2 - .4, .16, '#ffffff', 0, 4.75, 0)] : []),
    box(1.1, 2, .14, '#8a5535', -1.2, 1.3, hd - .1), box(.14, .14, .1, '#ffd23c', -.85, 1.3, hd), box(1.5, .3, .8, '#b8adb2', -1.2, .2, hd + .3), ...[[1.4, hd - .1, 0], [1.4, -hd + .1, 0], [-1.4, -hd + .1, 0]].flatMap(([x, z]) => [box(1.3, 1.2, .14, '#ffffff', x, 1.9, z), box(1.05, .95, .18, '#7fd3f7', x, 1.9, z), box(.08, 1, .2, '#ffffff', x, 1.9, z), box(1.3, .22, .4, '#d9804a', x, 1.2, z)]),
    ...[-1, 1].flatMap(s => [box(.14, 1.2, 1.3, '#ffffff', s * (hw - .1), 1.9, 0), box(.18, .95, 1.05, '#7fd3f7', s * (hw - .1), 1.9, 0)]), box(.7, 1.8, .7, '#a86a5a', 1.9, 5, -.8), box(.9, .2, .9, '#7d4a40', 1.9, 5.9, -.8)] }
  const RK = { meadow: '#a9a3b5', desert: '#d1845a', snow: '#9fb0c9', autumn: '#a3989a', tropic: '#9d9aa8' };
  function props(b) {
    const snow = b === 'snow', rk = RK[b], P = {
      pine: pine(...(snow ? ['#4d9c86', '#5bb096', 1] : ['#3f9e58', '#4fb566'])), oak: b === 'autumn' ? leafy('#f08a3c', '#f7a93f', '#e2603c') : leafy('#5cc04a', '#6fd257', '#4eb046'),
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
    delete P.house; for (let i = 0; i < 4; i++) P['house' + i] = house(i, snow); return P;
  }
  const sails = () => [0, 1, 2, 3].flatMap(i => { const a = i * Math.PI / 2, s = Math.sin(a), c = Math.cos(a); return [box(.16, 4.4, .12, '#8a5a3a', -s * 2.2, c * 2.2, 0, 0, 0, a), box(.95, 3.2, .06, '#ffffff', -s * 2.6 + c * .5, c * 2.6 + s * .5, 0, 0, 0, a)] });

  // ---------- the ground: one set of triangles for every 24 squares, so only what's in view is drawn ----------
  function* ground(M, scene, mat) {
    const L = LOOK[M.biome], c = h => rgb(h), PAL = { [GRASS]: L.g, [SAND]: M.biome === 'desert' ? ['#f2c67c', '#ecbd70', '#f7d08a'] : ['#fbe3a4', '#f6da96', '#ffeab4'], [ROAD]: M.biome === 'desert' ? ['#f2c67c', '#ecbd70', '#f7d08a'] : L.g, [ROCK]: { meadow: ['#b3adbd', '#a59fb0', '#c0bac9'], desert: ['#d98a5c', '#cb7b4f', '#e39a6c'], snow: ['#a9bad2', '#9aabc5', '#b8c8dd'], autumn: ['#b0a6a8', '#a1979a', '#beb4b5'], tropic: ['#aaa7b5', '#9c99a8', '#b8b5c2'] }[M.biome], [ICE]: ['#9fe2fb', '#8fd8f6', '#b4ebff'], [MUD]: ['#a2714a', '#956642', '#ae7c54'] }, hill = c(L.hill), CH = 24;
    const rgbs = {}; for (const k in PAL) rgbs[k] = PAL[k].map(c); const N3 = [0, 0, 0], at = k => [M.x0 + k % M.NX * STEP, M.H[k], M.z0 + (k / M.NX | 0) * STEP], rock = c({ meadow: '#8d8a88', desert: '#a96d49', snow: '#7f8b9a', autumn: '#85796f', tropic: '#807d7c' }[M.biome]);
    const shade = k => { const i = k % M.NX, j = k / M.NX | 0, dx = M.H[k - (i ? 1 : 0)] - M.H[k + (i < M.NX - 1 ? 1 : 0)], dz = M.H[k - (j ? M.NX : 0)] - M.H[k + (j < M.NZ - 1 ? M.NX : 0)], l = Math.hypot(dx, 2 * STEP, dz); N3[0] = dx / l; N3[1] = 2 * STEP / l; N3[2] = dz / l;
      const w = ((i * 73856093 ^ j * 19349663) >>> 0) % 1000 / 1000, s = M.SF[k], R = rgbs[s][w * 3 | 0], h = M.H[k], u = s === GRASS ? Math.min(.85, Math.max(0, (h - 8) / 45)) : 0, steep = Math.min(1, Math.max(0, (.86 - N3[1]) / .16)) * (s === ROCK ? .5 : .9), v = .93 + w * .12, wet = h < .7 && s === SAND ? .74 : 1;
      return [0, 1, 2].map(q => { let a = R[q] + (hill[q] - R[q]) * u; a += (rock[q] - a) * steep; return Math.min(255, a * v * wet * 255) }) };
    let pos, nor, col; const tri = (a, b, d) => { const P = [at(a), at(b), at(d)], ux = P[1][0] - P[0][0], uy = P[1][1] - P[0][1], uz = P[1][2] - P[0][2], vx = P[2][0] - P[0][0], vy = P[2][1] - P[0][1], vz = P[2][2] - P[0][2], nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, l = Math.hypot(nx, ny, nz);
      [a, b, d].forEach((k, t) => { const C = shade(k), x = nx / l * .4 + N3[0] * .6, y = ny / l * .4 + N3[1] * .6, z = nz / l * .4 + N3[2] * .6, q = Math.hypot(x, y, z); pos.push(...P[t]); nor.push(x / q * 127, y / q * 127, z / q * 127, 0); col.push(...C, 255) }) };
    for (let cz = 0; cz < M.NZ - 1; cz += CH) { for (let cx = 0; cx < M.NX - 1; cx += CH) {
      pos = []; nor = []; col = [];
      for (let j = cz; j < Math.min(M.NZ - 1, cz + CH); j++) for (let i = cx; i < Math.min(M.NX - 1, cx + CH); i++) {
        const k = j * M.NX + i, a = M.H[k], b = M.H[k + 1], d = M.H[k + M.NX], e = M.H[k + M.NX + 1]; if (Math.max(a, b, d, e) < -1.4) continue;
        tri(k, k + M.NX, k + 1); tri(k + 1, k + M.NX, k + M.NX + 1);
      }
      if (!pos.length) continue; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(nor), 4, true)); g.setAttribute('color', new THREE.BufferAttribute(new Uint8Array(col), 4, true));
      g.computeBoundingSphere(); const m = new THREE.Mesh(g, mat); m.receiveShadow = true; m.userData.land = true; scene.add(m);
    } yield }
    // the road: a smooth ribbon laid over the ground, with two lighter wheel tracks
    const rc = c(L.road), lt = rc.map(v => Math.min(1, v * 1.16)), dk = rc.map(v => v * .82), W = [-4.7, -4.2, -2.5, -1.2, 1.2, 2.5, 4.2, 4.7], C = [dk, rc, lt, rc, lt, rc, dk]; pos = []; col = [];
    const n = M.path.length, edge = i => { const p = M.path[Math.max(0, i - 2)], q = M.path[Math.min(n - 1, i + 2)], l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, nx = -(q[1] - p[1]) / l, nz = (q[0] - p[0]) / l; return W.map(w => { const x = M.path[i][0] + nx * w, z = M.path[i][1] + nz * w; return [x, height(M, x, z) + .13, z] }) };
    let last = null; for (let i = 0; i < n; i++) { const e = M.land[i] ? edge(i) : null; if (e && last) for (let k = 0; k < 7; k++) { const a = last[k], b = last[k + 1], d = e[k], f = e[k + 1]; if (Math.min(a[1], b[1], d[1], f[1]) < .4) continue; pos.push(...a, ...b, ...d, ...b, ...f, ...d); for (let t = 0; t < 6; t++) col.push(...C[k]) } last = e }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(col), 3)); g.computeVertexNormals(); const N = g.attributes.normal; for (let i = 0; i < N.count; i++) if (N.getY(i) < 0) N.setXYZ(i, -N.getX(i), -N.getY(i), -N.getZ(i));
    const road = new THREE.Mesh(g, matte({ side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 })); road.receiveShadow = true; scene.add(road); yield;
  }
  // ramps and bridges
  function decks(M) {
    const p = []; for (const d of M.decks) {
      const l = Math.hypot(d.hl * 2, d.y1 - d.y0), tilt = Math.atan2(d.y1 - d.y0, d.hl * 2), n = Math.max(4, Math.round(l / 1.1)), q = [], ramp = d.kind === 'ramp';
      for (let i = 0; i < n; i++) { const z = l / 2 - (i + .5) * l / n; q.push(box(d.hw * 2, .16, l / n * .92, ramp ? (i % 3 === 2 ? '#ffcf3f' : '#e8743c') : i % 2 ? '#c98f55' : '#b87f49', 0, -.08, z)) }
      if (ramp) { q.push(box(.24, .3, l, '#ffffff', -d.hw, 0, 0), box(.24, .3, l, '#ffffff', d.hw, 0, 0)); for (const x of [-d.hw + .3, d.hw - .3]) q.push(box(.3, 3, .3, '#9b6636', x, -1.6, -l / 2 + .5)) }
      else for (let i = 0; i <= n; i += 3) for (const x of [-d.hw, d.hw]) q.push(box(.2, 1.2, .2, '#8a5a3a', x, .4, l / 2 - i * l / n)), i + 3 <= n && q.push(box(.09, .09, 3 * l / n, '#f2d9a8', x, .85, l / 2 - (i + 1.5) * l / n)), i % 6 === 0 && q.push(box(.34, 9, .34, '#7a4d34', x * .9, -4.6, l / 2 - i * l / n));
      M4.compose(V.set(d.x, (d.y0 + d.y1) / 2, d.z), Q.setFromEuler(E.set(tilt, d.yaw, 0, 'YXZ')), S.setScalar(1)); E.order = 'XYZ'; const m = M4.clone(); for (const x of q) { x.g.applyMatrix4(m); p.push(x) }
    } return p.length ? join(p) : null;
  }
  const checks = (w, d, y = 0) => { const p = [], n = Math.round(w / .9); for (let i = 0; i < n; i++) for (let j = 0; j < d; j++) p.push(box(w / n, .1, .9, (i + j) % 2 ? '#ffffff' : '#241d33', (i + .5) * w / n - w / 2, y, (j - (d - 1) / 2) * .9)); return p };
  const gate = (c, w = 5.6) => [...[-w, w].flatMap(x => [cyl(.34, .4, 6.6, 8, c, x, 3, 0), cyl(.5, .5, .5, 8, '#ffffff', x, .4, 0), ball(.5, 1, '#ffd23c', x, 6.6, 0)]), ...(() => { const p = []; for (let i = 0; i < 14; i++) for (let j = 0; j < 2; j++) p.push(box(w * 2 / 14, .7, .3, (i + j) % 2 ? '#ffffff' : '#241d33', (i + .5) * w * 2 / 14 - w, 5.4 + j * .7, 0)); return p })()];

  // ---------- the sea: foam rings around every island ----------
  function sea(M, lite) {
    const t = new Uint8Array(M.NX * M.NZ); for (let i = 0; i < t.length; i++) t[i] = Math.max(0, Math.min(255, (M.IN[i] + 9) / 12 * 255));
    const tex = new THREE.DataTexture(t, M.NX, M.NZ, THREE.RedFormat); tex.minFilter = tex.magFilter = THREE.LinearFilter; tex.unpackAlignment = 1; tex.needsUpdate = true; const L = LOOK[M.biome], col = c => new THREE.Color(c);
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
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(4200, 4200).rotateX(-Math.PI / 2), m); mesh.frustumCulled = false; return mesh;
  }
  function sky(M) { const L = LOOK[M.biome]; const m = new THREE.Mesh(new THREE.SphereGeometry(1900, 24, 12), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: { a: { value: new THREE.Color(L.sky[0]) }, b: { value: new THREE.Color(L.fog) }, s: { value: new THREE.Vector3(-.5, .55, -.6).normalize() } }, vertexShader: 'varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying vec3 d; uniform vec3 a,b,s; void main(){ vec3 n = normalize(d); vec3 c = mix(b,a,pow(smoothstep(-.02,.75,n.y),.7)); float k = dot(n,s); c += vec3(1.,.86,.62)*(pow(max(k,0.),12.)*.16+pow(max(k,0.),900.)*1.4); gl_FragColor = vec4(c,1.);\n#include <colorspace_fragment>\n}' })); m.frustumCulled = false; m.renderOrder = -1; return m }
  const cloud = () => [ball(9, 1, '#ffffff', 0, 0, 0, 0, 0, 0, [1.3, .6, 1]), ball(7, 1, '#ffffff', 10, -1, 2, 0, 0, 0, [1.2, .55, 1]), ball(6.5, 1, '#ffffff', -10, -1, -1, 0, 0, 0, [1.2, .55, 1]), ball(5.5, 1, '#ffffff', 3, 3, -2)];
  return { join, matte, paint, jeep, lamps, wheel, props, sails, ground, decks, checks, gate, sea, sky, cloud, box, cyl };
}
