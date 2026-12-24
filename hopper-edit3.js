// The 3D view of Island Hopper's map editor: the real map, drawn with the game's own shapes. hopper-edit.js holds the design and the rules; this file
// draws it, moves the camera and says what is under the mouse. Everything here is in the design's own coordinates. It only draws when something changes.
import * as C from './hopper-core.js?v=12';
import { LOOK } from './hopper-art.js?v=12';
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), SMALL = new Set(['grass', 'flowers', 'lavender', 'mushroom', 'pebbles', 'bones', 'stump', 'leaves', 'fern', 'shell', 'reeds', 'bush', 'shard']), MOVES = 40, HILL = [.35, 1, 1.9, 2.8], CELL = 20;

export function makeView(THREE, art, canvas, lite, ed) {
  const gl = new THREE.WebGLRenderer({ canvas, antialias: !lite, powerPreference: 'high-performance' }), cam = new THREE.PerspectiveCamera(50, 1, 1, 5000), scene = new THREE.Scene(), ray = new THREE.Raycaster(), UP = new THREE.Vector3(0, 1, 0);
  const m4 = new THREE.Matrix4(), q4 = new THREE.Quaternion(), v3 = new THREE.Vector3(), s3 = new THREE.Vector3(), eul = new THREE.Euler(), tint = new THREE.Color();
  gl.toneMapping = THREE.ACESFilmicToneMapping; gl.toneMappingExposure = 1.12; if (!lite) { gl.shadowMap.enabled = true; gl.shadowMap.type = THREE.PCFSoftShadowMap; gl.shadowMap.autoUpdate = false }
  const hemi = new THREE.HemisphereLight('#cfe2f5', '#88aa66', 1.4), sun = new THREE.DirectionalLight('#fff', 3.2); scene.add(hemi, sun, sun.target); if (!lite) { sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -.0012; sun.shadow.normalBias = .3 }

  // ---------- islands you drag move at once, by shifting the finished land in the graphics card, until the new map is ready ----------
  // every bit of land belongs to the island it is nearest to. mvC: where each island was and its size; mvD: [moved x, z, grown, taller]. The first mvK have changed
  const U = { mvN: { value: 0 }, mvK: { value: 0 }, mvC: { value: Array.from({ length: MOVES }, () => new THREE.Vector3()) }, mvD: { value: Array.from({ length: MOVES }, () => new THREE.Vector4()) } };
  const bend = mat => { if (mat.userData.bend) return mat; mat.userData.bend = true; mat.onBeforeCompile = s => { Object.assign(s.uniforms, U); s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nuniform int mvN; uniform vec3 mvC[${MOVES}]; uniform vec4 mvD[${MOVES}];`).replace('#include <project_vertex>', `
    vec4 wp = vec4(transformed, 1.);
    #ifdef USE_INSTANCING
      wp = instanceMatrix * wp; vec3 foot = (modelMatrix * vec4(instanceMatrix[3].xyz, 1.)).xyz;
    #endif
    wp = modelMatrix * wp;
    #ifndef USE_INSTANCING
      vec3 foot = wp.xyz;
    #endif
    if (mvN > 0) { int own = 0; float best = 1e9; for (int i = 0; i < ${MOVES}; i++) { if (i >= mvN) break; float l = distance(foot.xz, mvC[i].xy) - mvC[i].z; if (l < best) { best = l; own = i; } }
      vec4 mv = mvD[own]; wp.xz += (foot.xz - mvC[own].xy) * (mv.z - 1.) + mv.xy; wp.y += mv.w < 0. ? -500. : max(0., foot.y - 1.5) * (mv.w - 1.); }
    vec4 mvPosition = viewMatrix * wp; gl_Position = projectionMatrix * mvPosition;`) }; return mat };
  const matte = bend(art.matte()), plain = art.matte(), red = new THREE.MeshLambertMaterial({ color: '#ff3b20', transparent: true, opacity: .75 }), faint = art.matte({ transparent: true, opacity: .55, depthWrite: false });
  const sea0 = new THREE.Mesh(new THREE.PlaneGeometry(9000, 9000).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial()), things = new THREE.Group(), quick = new THREE.Group(); scene.add(sea0, things, quick);

  // ---------- shapes, each made once ----------
  const geos = new Map(), kinds = {}, shape = (look, k) => { const id = look + '|' + k; let g = geos.get(id); if (!g) { const p = (kinds[look] ||= art.props(look))[k]; if (!p) return null; const parts = [...p]; if (k === 'mill') for (const s of art.sails()) { s.g.translate(0, 7.4, 2.2); parts.push(s) } geos.set(id, g = art.join(parts)) } return g };
  const jeep = (() => { const p = [...art.jeep()]; for (const [x, z] of [[-1.02, -1.42], [1.02, -1.42], [-1.02, 1.42], [1.02, 1.42]]) for (const w of art.wheel()) { w.g.translate(x, -.67, z); p.push(w) } return art.join(p) })();

  // ---------- the finished map ----------
  let S = null, items = [], fresh = [], smallAt = [1e9, 1e9, 0];
  function* make(M, P, T, d) {
    const g = new THREE.Group(), L = LOOK[P.biome], themes = M.themes || [P.biome], by = {}, small = [], cast = !lite; g.position.set(P.ox, 0, P.oz); yield* art.ground(M, g, matte, T); for (const o of g.children) bend(o.material);
    // the things you placed are drawn on their own, so they can be picked up; the rest is one shape drawn many times
    const seat = new Map(), own = new Set(); d.t.forEach((t, n) => { const id = t.join('|'), a = M.put[n]; if (t[0] === 'ramp') { const e = M.decks.find(e => e.kind === 'ramp' && !own.has(e) && Math.abs(e.x + P.ox - t[1]) < .01 && Math.abs(e.z + P.oz - t[2]) < .01); if (e) { own.add(e); seat.set(id, { x: t[1], z: t[2], deck: e }) } return }
      const p = a && M.props.find(p => p.k === t[0] && !own.has(p) && p.x === a[0] && p.z === a[1]); if (p) { own.add(p); seat.set(id, { x: p.x + P.ox, z: p.z + P.oz, y: p.y, s: p.s, v: p.v }) } }); yield;
    for (const o of M.props) if (!own.has(o)) (by[(o.k === 'house' ? 'house' + (o.v * 4 | 0) : o.k) + '|' + (o.b || 0)] ||= []).push(o);
    for (const id in by) { const [k, b] = id.split('|'), geo = shape(themes[b], k), list = by[id], n = list.length, sm = SMALL.has(k), mat = new Float32Array(n * 16), col = new Float32Array(n * 3); if (!geo) continue; yield;
      for (let i = 0; i < n; i++) { const o = list[i], l = .9 + o.v * .16; m4.compose(v3.set(o.x, o.y - (sm ? .03 : .1), o.z), o.tilt ? q4.setFromEuler(eul.set(o.tilt, o.yaw, 0, 'YXZ')) : q4.setFromAxisAngle(UP, o.yaw), s3.setScalar(o.s)).toArray(mat, i * 16); col[i * 3] = col[i * 3 + 1] = l; col[i * 3 + 2] = l * .98; if (i % 200 === 199) yield }
      const im = new THREE.InstancedMesh(geo, matte, n); im.instanceMatrix.array.set(mat); im.instanceColor = new THREE.InstancedBufferAttribute(col, 3); im.frustumCulled = false; im.castShadow = cast && !sm; im.receiveShadow = cast; if (sm) { im.visible = false; small.push({ im, mat, n }) } g.add(im) }
    const add = (geo, x = 0, y = 0, z = 0, a = 0) => { const o = new THREE.Mesh(geo, matte); o.castShadow = o.receiveShadow = cast; o.position.set(x, y, z); o.rotation.y = a; g.add(o); return o }, dg = art.decks({ decks: M.decks.filter(e => !own.has(e)) }); if (dg) add(dg).userData.deck = true; yield;
    const [ga, gb] = M.gates || [{ w: 6.1 }, { w: 5.6 }], sx = -Math.sin(P.yaw), sz = -Math.cos(P.yaw); add(art.join([...art.checks(9.4, 2, .16), ...(M.gates ? art.gate('#f2efe6', ga.w) : [])]), sx * 3.4, C.height(M, sx * 3.4, sz * 3.4) + .02, sz * 3.4, P.yaw); add(jeep, 0, C.height(M, 0, 0) + 1.17, 0, P.yaw).userData.keep = true;
    add(art.join([...art.gate('#ff6a4a', gb.w), ...art.checks(11, 5, .16)]), M.goal.x, M.goal.y + .05, M.goal.z, P.isl[P.main - 1].a); const hot = M.themes && art.pools(M); if (hot) g.add(hot); yield;
    // the same sea as in the game, but clear all the way out, because you look at it from far above
    const sea = art.sea(M, lite), sky = art.sky(M), u = sea.material.uniforms; sea.material.fragmentShader = sea.material.fragmentShader.replace('smoothstep(250.,1500.,far)', 'smoothstep(1500.,4000.,far)'); Object.assign(u, U); let f = sea.material.fragmentShader;
    for (const [was, now] of [['vec3(1.,.93,.8)*pow(', 'vec3(.2,.19,.16)*pow('], ['uniform float t;', `uniform float t; uniform int mvK; uniform vec3 mvC[${MOVES}]; uniform vec4 mvD[${MOVES}];`],
      // the foam goes along with an island you move
      [', d = e*12.-9.,', `; for (int i = 0; i < ${MOVES}; i++) { if (i >= mvK) break; if (distance(w.xz, mvC[i].xy) < mvC[i].z + 14.) e = 0.; } for (int i = 0; i < ${MOVES}; i++) { if (i >= mvK) break; vec2 q = (w.xz - mvC[i].xy - mvD[i].xy) / mvD[i].z; if (mvD[i].w >= 0. && length(q) < mvC[i].z + 12.) e = max(e, texture2D(map, (q + mvC[i].xy - o.xy)/o.zw + .5/vec2(${M.NX}.,${M.NZ}.)).r); } float d = e*12.-9.,`]]) f = f.replace(was, now); sea.material.fragmentShader = f;
    u.o.value.x += P.ox; u.o.value.y += P.oz; sky.scale.setScalar(2);
    return { g, M, ox: P.ox, oz: P.oz, L, sea, sky, seat, small, i: d.i.map(p => [...p]) };
  }
  function swap(s) { if (S) { scene.remove(S.g, S.sea, S.sky); for (const o of [S.sea, S.sky, ...S.g.children]) { if (o.isInstancedMesh) o.dispose(); else if (!o.userData.keep) o.geometry.dispose(); if (o.material !== matte) { o.material.uniforms?.map?.value?.dispose(); o.material.dispose() } } }
    S = s; scene.add(s.g, s.sea, s.sky); hemi.groundColor.set(s.L.g[0]); sun.color.set(s.L.sun); smallAt[0] = 1e9; dirty = true }
  // the first drawing of a new kind of shape is slow, so the card gets it ready off to one side
  const ready = async s => { if (gl.compileAsync) { s.g.add(s.sea, s.sky); await Promise.race([gl.compileAsync(s.g, cam, scene).catch(() => {}), new Promise(r => setTimeout(r, 3000))]); s.g.remove(s.sea, s.sky) } };

  // ---------- how the design differs from the map on screen: moved, resized, gone or new islands ----------
  function compare(d) {
    items = []; fresh = []; if (!S) fresh = d.i.map((p, n) => [p, n]); else {
      const eq = (a, b) => a.every((v, q) => v === b[q]), old = S.i.filter(a => !d.i.some(b => eq(a, b))), now = d.i.filter(p => !S.i.some(b => eq(p, b))), pair = (a, p) => items.push({ x: a[0], z: a[1], R: a[2], dx: p[0] - a[0], dz: p[1] - a[1], s: p[2] / a[2], h: HILL[p[3]] / HILL[a[3]] });
      if (old.length === now.length) old.forEach((a, k) => pair(a, now[k])); else { for (const p of now) { let b = -1, l = 70; old.forEach((a, k) => { const q = Math.hypot(a[0] - p[0], a[1] - p[1]); if (q < l) { l = q; b = k } }); if (b < 0) fresh.push([p, 0]); else pair(old.splice(b, 1)[0], p) } for (const a of old) items.push({ x: a[0], z: a[1], R: a[2], dx: 0, dz: 0, s: 1, h: -1 }) }
      U.mvK.value = items.length; if (items.length) for (const a of S.i) if (!items.some(t => t.x === a[0] && t.z === a[1])) pair(a, a) }
    const n = U.mvN.value = items.length; for (let i = 0; i < n; i++) { const t = items[i]; U.mvC.value[i].set(t.x, t.z, t.R); U.mvD.value[i].set(t.dx, t.dz, t.s, t.h) } if (S) for (const o of S.g.children) if (o.userData.land) o.frustumCulled = !n; else if (o.userData.deck) o.visible = !n;
    // a new island is a plain hill until the real one is ready
    while (quick.children.length > fresh.length) { const o = quick.children.pop(); o.geometry.dispose(); o.parent = null } const L = LOOK[d.b];
    fresh.forEach(([p], k) => { let o = quick.children[k]; const id = p.join() + d.b; if (!o) quick.add(o = new THREE.Mesh(new THREE.BufferGeometry(), plain)); if (o.userData.id !== id) { o.userData.id = id; o.geometry.dispose(); const N = 9, pts = []; for (let q = 0; q <= N; q++) { const f = q / N; pts.push(new THREE.Vector2(Math.max(.01, (1 - f) * (p[2] + 3)), q ? dome(p, (1 - f) * (p[2] + 3)) : -3)) } const g = new THREE.LatheGeometry(pts, 28), a = g.attributes.position, c = new Float32Array(a.count * 3); for (let i = 0; i < a.count; i++) tint.set(a.getY(i) < 1.6 ? L.sand[0] : L.g[0]).toArray(c, i * 3); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); o.geometry = g; o.castShadow = o.receiveShadow = !lite } o.position.set(p[0], 0, p[1]) });
  }
  const dome = (p, l) => { const f = clamp(1 - l / (p[2] + 3), 0, 1); return Math.min(1, f * 9) * 2.4 + p[3] * 5 * f * f * (3 - 2 * f) };
  function ground(x, z) {
    for (const [p] of fresh) { const l = Math.hypot(x - p[0], z - p[1]); if (l < p[2] + 3) return dome(p, l) } if (!S) return -3;
    if (!items.length) return C.height(S.M, x - S.ox, z - S.oz); let b = null, l = 1e9; for (const t of items) if (t.h >= 0) { const q = (Math.hypot(x - t.x - t.dx, z - t.z - t.dz) / t.s - t.R); if (q < l) { l = q; b = t } } if (!b) return -3;
    const y = C.height(S.M, b.x + (x - b.x - b.dx) / b.s - S.ox, b.z + (z - b.z - b.dz) / b.s - S.oz); return y > 1.5 ? 1.5 + (y - 1.5) * b.h : y;
  }

  // ---------- the things you placed ----------
  const nameOf = (k, v) => k === 'house' ? 'house' + (v * 4 | 0) : k, seatOf = t => S?.seat.get(t.join('|'));
  function rampAt(x, z, a) { const dx = -Math.sin(a), dz = -Math.cos(a), y0 = Math.max(...[-3.6, 0, 3.6].map(q => ground(x - dx * 5.5 - dz * q, z - dz * 5.5 + dx * q))) - .05; return { kind: 'ramp', hw: 3.6, hl: 5.5, y0, y1: Math.max(y0 + 1.2, ground(x + dx * 5.5, z + dz * 5.5)) + 1.7 } }
  function dress(o, t, look, bad) {
    const [k, x, z, a] = t, s = seatOf(t), X = s ? s.x : x, Z = s ? s.z : z; let y = 0;
    if (k === 'ramp') { const e = s ? s.deck : rampAt(x, z, a), id = `ramp ${e.y0.toFixed(2)} ${e.y1.toFixed(2)}`; y = 0; if (o.userData.id !== id) { if (o.userData.own) o.geometry.dispose(); o.geometry = art.decks({ decks: [{ ...e, x: 0, z: 0, yaw: 0 }] }); o.userData.id = id; o.userData.own = true } }
    else { const id = look + k + (s ? s.v * 4 | 0 : 0); if (o.userData.id !== id) { if (o.userData.own) o.geometry.dispose(); o.geometry = shape(look, nameOf(k, s ? s.v : 0)); o.userData.id = id; o.userData.own = false } y = (s ? s.y : ground(x, z)) - .1 }
    o.position.set(X, y, Z); o.rotation.y = a; o.scale.setScalar(s?.s || 1); o.material = bad ? red : o === ghost ? faint : plain; o.castShadow = o.receiveShadow = !lite && !bad && o !== ghost;
  }
  function sync(d, refused) { while (things.children.length > d.t.length) { const o = things.children.pop(); if (o.userData.own) o.geometry.dispose(); o.parent = null } d.t.forEach((t, n) => { let o = things.children[n]; if (!o) things.add(o = new THREE.Mesh(new THREE.BufferGeometry(), plain)); dress(o, t, d.b, refused.has(n)) }) }
  const ghost = new THREE.Mesh(new THREE.BufferGeometry(), faint); ghost.visible = false; scene.add(ghost);

  // ---------- the camera: it looks at a spot and turns around it ----------
  const eye = { x: 0, z: 0, y: 0, l: 300, a: .5, p: .8 }; let W = 1, H = 1, dirty = true, shade = [1e9, 1e9, 0], glide = null;
  function aim() { eye.p = clamp(eye.p, .12, 1.55); eye.l = clamp(eye.l, 14, 2400); eye.x = clamp(eye.x, -2100, 2100); eye.z = clamp(eye.z, -2100, 2100); const c = Math.cos(eye.p) * eye.l, x = eye.x + Math.sin(eye.a) * c, z = eye.z + Math.cos(eye.a) * c; cam.position.set(x, Math.max(eye.y + Math.sin(eye.p) * eye.l, ground(x, z) + 3, 3), z); cam.lookAt(eye.x, eye.y, eye.z); cam.near = clamp(eye.l / 60, .5, 12); cam.far = 8000; cam.updateProjectionMatrix(); cam.updateMatrixWorld() }
  const beam = (X, Y) => { ray.setFromCamera({ x: X / W * 2 - 1, y: 1 - Y / H * 2 }, cam); return ray.ray };
  // where the mouse points on a level plane, or on the land and sea
  const flat = (X, Y, y = 0) => { const { origin: o, direction: r } = beam(X, Y), t = r.y < -.02 ? (y - o.y) / r.y : 1e9; return t > 0 && t < eye.l * 6 + 600 ? [o.x + r.x * t, o.z + r.z * t] : null };
  function land(X, Y) { const { origin: o, direction: r } = beam(X, Y); let t = 0, was = 0; for (let n = 0; n < 900 && t < 7000; n++) { const x = o.x + r.x * t, y = o.y + r.y * t, z = o.z + r.z * t, g = ground(x, z), top = Math.max(0, g); if (y <= top) { let a = was, b = t; for (let q = 0; q < 9; q++) { const m = (a + b) / 2; o.y + r.y * m <= Math.max(0, ground(o.x + r.x * m, o.z + r.z * m)) ? b = m : a = m } const px = o.x + r.x * b, pz = o.z + r.z * b; return { x: px, z: pz, y: Math.max(0, ground(px, pz)), t: b } } if (r.y >= 0 && y > 90) return null; was = t; t += clamp((y - top) * .45, .8, y > 90 ? 60 : 9) } return null }
  function thing(X, Y) { beam(X, Y); const l = ray.intersectObjects(things.children, false)[0], g = l && land(X, Y); return l && (!g || l.distance < g.t + 2) ? things.children.indexOf(l.object) : -1 }
  const spot = (x, y, z) => { v3.set(x, y, z).project(cam); return [(v3.x + 1) / 2 * W, (1 - v3.y) / 2 * H, v3.z < 1] };
  function size(w, h) { if (w === W && h === H) return; W = w; H = h; gl.setPixelRatio(Math.min(devicePixelRatio || 1, lite ? 1 : 2)); gl.setSize(w, h, false); cam.aspect = w / h }

  function render(d, refused, w, h, moving) {
    size(w, h); compare(d); sync(d, refused); aim(); const L = S?.L || LOOK[d.b]; scene.background = tint.clone().set(L.fog); sea0.visible = !S; sea0.material.color.set(L.sea[0]);
    if (S) { S.sky.position.copy(cam.position); S.sea.material.uniforms.eye.value.copy(cam.position); S.sea.position.set(eye.x, 0, eye.z);
      // grass and flowers only close by: from high up nobody can see them
      const on = eye.l < 260 ? 1 : 0; if (on !== smallAt[2] || on && Math.hypot(eye.x - smallAt[0], eye.z - smallAt[1]) > 25) { smallAt = [eye.x, eye.z, on]; const R = lite ? 90 : 170; for (const s of S.small) { let n = 0; if (on) for (let i = 0; i < s.n; i++) { const x = s.mat[i * 16 + 12] + S.ox - eye.x, z = s.mat[i * 16 + 14] + S.oz - eye.z; if (x * x + z * z < R * R) { s.im.instanceMatrix.array.set(s.mat.subarray(i * 16, i * 16 + 16), n * 16); n++ } } s.im.count = n; s.im.visible = n > 0; s.im.instanceMatrix.needsUpdate = true } } }
    if (!lite) { const r = clamp(eye.l * .75, 45, 300), off = Math.hypot(eye.x - shade[0], eye.z - shade[1]) > r * .22 || Math.abs(r / shade[2] - 1) > .2; sun.shadow.intensity = items.length ? 0 : 1; if (off || dirty || moving) { shade = [eye.x, eye.z, r]; sun.target.position.set(eye.x, 0, eye.z); sun.position.set(eye.x - .5 * 400, .8 * 400, eye.z - .42 * 400); sun.target.updateMatrixWorld(); Object.assign(sun.shadow.camera, { left: -r * 1.4, right: r * 1.4, top: r * 1.4, bottom: -r * 1.4, near: 1, far: 1000 }); sun.shadow.camera.updateProjectionMatrix(); gl.shadowMap.needsUpdate = true; dirty = false } }
    else { sun.target.position.set(eye.x, 0, eye.z); sun.position.set(eye.x - 200, 320, eye.z - 168) }
    gl.render(scene, cam);
  }
  // glide to a place, so you never lose track of where you are
  function fly(to, ms = 260) { const from = { ...eye }, t0 = performance.now(), me = glide = {}; let da = (to.a ?? eye.a) - eye.a; da = Math.atan2(Math.sin(da), Math.cos(da)); if (matchMedia('(prefers-reduced-motion:reduce)').matches) ms = 1; const f = () => { if (glide !== me) return; const k = clamp((performance.now() - t0) / ms, 0, 1), e = k * k * (3 - 2 * k); for (const q of ['x', 'y', 'z', 'l', 'p']) if (to[q] !== undefined) eye[q] = from[q] + (to[q] - from[q]) * e; eye.a = from.a + da * e; ed.draw(); if (k < 1) requestAnimationFrame(f); else glide = null }; f() }
  return { make, swap, ready, render, ground, flat, land, thing, spot, eye, fly, seatOf, ghost, stop: () => { glide = null }, touch: () => { dirty = true },
    preview(t, look) { ghost.visible = !!t; if (t) dress(ghost, t, look, false) }, get has() { return !!S }, get info() { return gl.info.render } };
}
