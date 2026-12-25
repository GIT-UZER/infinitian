// Snowdown: fluffy snow. Soft lumpy ground, pillows of powder, clouds of it off the skis, and deep tracks behind every skier.
import * as C from './snowdown-core.js?v=4';
import { noise } from './snowdown-world.js?v=4';

// ---------- the ground: lumps you see by their shading, and a glitter that comes and goes as you move ----------
export function snowMaterial(THREE, LITE, map) {
  const N = LITE ? 128 : 256, h = new Float32Array(N * N), lump = (x, y, n, s) => { const u = x / N * n, v = y / N * n, a = u / n, b = v / n, m = (p, q) => noise(p, q, s); return (m(u, v) * (1 - a) + m(u - n, v) * a) * (1 - b) + (m(u, v - n) * (1 - a) + m(u - n, v - n) * a) * b };   // the same on both edges, so it repeats without a seam
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) h[y * N + x] = lump(x, y, 3, 1) * 1.6 + lump(x, y, 7, 2) * .75 + lump(x, y, 15, 3) * .16;
  const px = new Uint8Array(N * N * 4), at = (x, y) => h[(y + N) % N * N + (x + N) % N], k = N / 256 * 11; for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const a = (at(x - 1, y) - at(x + 1, y)) * k, b = (at(x, y - 1) - at(x, y + 1)) * k, l = Math.hypot(a, b, 1); px.set([(a / l * .5 + .5) * 255, (b / l * .5 + .5) * 255, (1 / l * .5 + .5) * 255, 255], (y * N + x) * 4) }
  const t = new THREE.DataTexture(px, N, N); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = LITE ? 2 : 8; t.needsUpdate = true;
  return (deep, side) => { const m = new THREE.MeshLambertMaterial({ vertexColors: true, map, normalMap: t, normalScale: new THREE.Vector2(deep, deep), side: side ?? THREE.FrontSide }); if (!LITE) m.onBeforeCompile = s => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vSnow;').replace('#include <project_vertex>', '#include <project_vertex>\nvSnow = (modelMatrix * vec4(transformed, 1.)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vSnow;\nfloat sh(vec3 p){p=fract(p*.3183+vec3(.1,.17,.13));p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}').replace('#include <opaque_fragment>', `
      vec3 sv = normalize(vViewPosition); float rim = pow(1. - clamp(dot(normal, sv), 0., 1.), 3.); outgoingLight += diffuseColor.rgb * rim * .1;   // light caught in the fluff
      float far = length(vViewPosition); vec3 cell = floor(vSnow * 9.); float g = sh(cell); vec3 q = fract(vSnow * 9.) - .5; if (g > .975 && far < 34.) outgoingLight += vec3(.55) * smoothstep(.34, .05, length(q.xz)) * pow(.5 + .5 * sin(g * 900. + dot(cameraPosition, vec3(1.7, 1.1, 1.3))), 6.) * (1. - far / 34.);
      #include <opaque_fragment>`) }; return m };
}

// ---------- tracks: a trench with a floor below the fluff and walls of pushed-up snow. One for each skier ----------
const LANE = [[-1.35, -.06], [-1.02, .1], [-.78, .29], [-.6, .36], [-.47, .29], [-.41, .03], [-.16, .02], [-.08, .13], [.08, .13], [.16, .02], [.41, .03], [.47, .29], [.6, .36], [.78, .29], [1.02, .1], [1.35, -.06]], NP = LANE.length;
export function makeTracks(THREE, LITE, scene) {
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), hi = new THREE.Color(), lo = new THREE.Color(), frost = new THREE.Color('#9fdcff'), k = new THREE.Color();
  function trail(len) {
    const n = Math.max(24, Math.round(len / .5)), P = new Float32Array(n * NP * 6), N = new Float32Array(n * NP * 6), K = new Float32Array(n * NP * 6), I = [], g = new THREE.BufferGeometry(); for (let s = 0; s < n; s++) for (let i = 0; i < NP - 1; i++) { const a = s * NP * 2 + i, b = a + NP; I.push(a, a + 1, b, a + 1, b + 1, b) }
    for (const [name, a] of [['position', P], ['normal', N], ['color', K]]) { const t = new THREE.BufferAttribute(a, 3); t.setUsage(THREE.DynamicDrawUsage); g.setAttribute(name, t) } g.setIndex(I); const mesh = new THREE.Mesh(g, mat); mesh.frustumCulled = false; mesh.receiveShadow = mesh.castShadow = !LITE; scene.add(mesh); let at = 0, last = null, row = 0, drawn = 0;
    const R = NP * 3, make = (M, q, deep, icy) => {   // one slice across the way the skis went
      const v = Math.hypot(q.vx, q.vd), way = v > 1 ? Math.atan2(q.vx, q.vd) : q.a, co = Math.cos(way), si = Math.sin(way), wide = icy ? .62 + (q.skid || 0) * .5 : 1 + (q.skid || 0) * 1.1, p = new Float32Array(R), m = new Float32Array(R), c = new Float32Array(R), lean = q.st || 0; row++;
      for (let i = 0; i < NP; i++) { const [u0, h0] = LANE[i], wall = h0 > .14, rough = wall ? .72 + noise(row * .55, i * 1.7, 5) * .62 : 1, push = wall ? 1 + Math.sign(u0) * -lean * .55 : 1, u = u0 * wide * (Math.abs(u0) > .5 ? .94 + noise(row * .4, i, 9) * .14 : 1), x = q.x + u * co, d = q.d - u * si, y = C.height(M, x, d) + .035 + h0 * deep * rough * push; p.set([x, y, -d], i * 3); if (icy) k.copy(hi).lerp(frost, h0 > 0 && h0 < .05 ? .25 : .92); else k.copy(lo).lerp(hi, Math.min(1, .1 + Math.max(0, h0) * 2.7 + (Math.abs(u0) > .9 ? .8 : 0))); k.toArray(c, i * 3) }
      for (let i = 0; i < NP; i++) { const a = Math.max(0, i - 1) * 3, b = Math.min(NP - 1, i + 1) * 3, w = Math.max(.05, Math.hypot(p[b] - p[a], p[b + 2] - p[a + 2])), s = (p[b + 1] - p[a + 1]) / w, l = Math.hypot(s, 1); m.set([-s / l * co, 1 / l, -s / l * si], i * 3) } return { p, m, c } };
    const write = (s, a, b) => { const o = s * R * 2; P.set(a.p, o); P.set(b.p, o + R); N.set(a.m, o); N.set(b.m, o + R); K.set(a.c, o); K.set(b.c, o + R); for (const t of Object.values(g.attributes)) { t.addUpdateRange(o, R * 2); t.needsUpdate = true } };
    return { mesh, add(M, q) { if (q.air || q.down) { last = null; return } if (last && Math.hypot(q.x - last.x, q.d - last.d) > 6) last = null; const sf = C.surface(M, q.x, q.d), deep = sf === 'ice' ? .05 : sf === 'powder' ? 1.35 : 1; if (!last) { last = { x: q.x, d: q.d, r: make(M, q, deep * .25, sf === 'ice') }; return }
        const far = Math.hypot(q.x - last.x, q.d - last.d); if (far < .12) return; const r = make(M, q, deep, sf === 'ice'); write(at, last.r, r); if (far >= .5) { at = (at + 1) % n; last = { x: q.x, d: q.d, r } } },   // the newest slice grows with the skis until it is half a metre long
      break() { last = null }, clear() { P.fill(0); const t = g.attributes.position; t.clearUpdateRanges(); t.needsUpdate = true; last = null; at = 0 }, free() { scene.remove(mesh); g.dispose() } };
  }
  return { trail, look(L) { hi.set(L.snow); lo.set(L.snow).multiplyScalar(.42).lerp(new THREE.Color(L.sh), .4) } };
}

// ---------- powder in the air: soft round puffs that grow and fade ----------
export function makePuffs(THREE, LITE, scene, gl) {
  const n = LITE ? 150 : 620, P = new Float32Array(n * 3), K = new Float32Array(n * 4), Z = new Float32Array(n), g = new THREE.BufferGeometry(), A = Array.from({ length: n }, () => ({ l: 0 })), tint = new THREE.Color(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('col', new THREE.BufferAttribute(K, 4)); g.setAttribute('size', new THREE.BufferAttribute(Z, 1)); let at = 0, air = '#ffffff';
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { px: { value: 500 } }, vertexShader: 'attribute vec4 col;attribute float size;uniform float px;varying vec4 c;void main(){c=col;vec4 p=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*p;gl_PointSize=min(260.,size*px*projectionMatrix[1][1]/max(.5,-p.z));}', fragmentShader: 'varying vec4 c;void main(){vec2 q=gl_PointCoord*2.-1.;float r=dot(q,q);if(r>1.)discard;float s=1.-r;gl_FragColor=vec4(c.rgb*(.9+.12*(-q.y)*(1.-r)),c.a*smoothstep(0.,.75,s));\n#include <colorspace_fragment>\n}' }), pts = new THREE.Points(g, m); pts.frustumCulled = false; pts.renderOrder = 2; scene.add(pts);
  return { tint(L) { air = '#' + new THREE.Color(L.snow).lerp(new THREE.Color(L.low), .22).getHexString() }, puff(x, y, d, col, vx, vy, vd, l, s, gr = 9) { const soft = col === '#ffffff'; tint.set(soft ? air : col); Object.assign(A[at], { x, y, d, vx, vy, vd, l, t: l, s: s * (soft ? .27 : .26), g: soft ? gr * .55 : gr, soft, r: tint.r, gg: tint.g, b: tint.b }); at = (at + 1) % n },
    move(dt) { m.uniforms.px.value = gl.domElement.height * .5; for (let i = 0; i < n; i++) { const p = A[i]; if (p.l > 0) { p.l -= dt; p.vy -= p.g * dt; if (p.soft) { const f = Math.exp(-dt * 1.9); p.vx *= f; p.vy *= f; p.vd *= f } p.x += p.vx * dt; p.y += p.vy * dt; p.d += p.vd * dt } const on = p.l > 0, k = on ? p.l / p.t : 0; P[i * 3] = p.x || 0; P[i * 3 + 1] = on ? p.y : -9999; P[i * 3 + 2] = -(p.d || 0); Z[i] = on ? p.s * (p.soft ? 1 + (1 - k) * 1.9 : Math.min(1, k * 2)) : 0; K[i * 4] = p.r || 1; K[i * 4 + 1] = p.gg || 1; K[i * 4 + 2] = p.b || 1; K[i * 4 + 3] = p.soft ? Math.min(.4, k * .6) : Math.min(1, k * 3) } for (const a of Object.values(g.attributes)) a.needsUpdate = true } };
}

// ---------- pillows: rounded heaps along the edge of the piste, round the trees and on the rocks' lee side ----------
export function pillows(THREE, LITE, M, L, g, own) {
  const r = C.rng(M.seed + 'fluff'), geo = new THREE.LatheGeometry(Array.from({ length: LITE ? 4 : 10 }, (_, i, n = LITE ? 3 : 9) => new THREE.Vector2(Math.max(.001, 1 - i / n), (Math.cos(Math.PI * (1 - i / n)) + 1) / 2)), LITE ? 7 : 16), mat = new THREE.MeshLambertMaterial({ color: L.snow }), by = new Map(), m4 = new THREE.Matrix4(), q4 = new THREE.Quaternion(), e3 = new THREE.Euler(); own.push(geo, mat);
  const put = (x, d, w, h) => { if (M.zones.some(z => z.k === 'gap' && d > z.a - 3 && d < z.b + 3)) return; const k = Math.floor(d / 90); if (!by.has(k)) by.set(k, []); by.get(k).push([x, d, w, h, r() * 6]) };
  for (let d = -30; d < M.len + 110; d += LITE ? 3.6 : 1.15) for (const s of [-1, 1]) { const c = C.centre(M, d), w = C.half(M, d); put(c + s * (w + .9 + r() * .8), d, .8 + r() * .9, .2 + r() * .22); if (r() < .5) put(c + s * (w + 3 + r() * 19), d, 1 + r() * 2.2, .25 + r() * .5) }
  for (const o of M.things) if (o.k === 'tree') { if (!LITE || r() < .4) put(o.x, o.d, .9 + o.s * .45, .3 + r() * .22) }
  for (const l of by.values()) { const m = new THREE.InstancedMesh(geo, mat, l.length); own.push(m); l.forEach(([x, d, w, h, a], i) => { const t = .6, gx = Math.atan((C.height(M, x + t, d) - C.height(M, x - t, d)) / (2 * t)), gd = Math.atan((C.height(M, x, d + t) - C.height(M, x, d - t)) / (2 * t)); m.setMatrixAt(i, m4.compose(new THREE.Vector3(x, C.height(M, x, d) - .03, -d), q4.setFromEuler(e3.set(gd, 0, gx)), new THREE.Vector3(w * 1.5, h * 1.15, w * (1.2 + a * .12)))) }); m.receiveShadow = !LITE; m.computeBoundingSphere(); g.add(m) }
}

// ---------- the streaks a trick draws in the air: two ribbons that follow the ski tips round ----------
export function makeStreaks(THREE, LITE, scene) {
  const N = LITE ? 14 : 34, geo = new THREE.BufferGeometry(), pos = new Float32Array(N * 12), col = new Float32Array(N * 16), idx = [], a = new THREE.Vector3(), b = new THREE.Vector3(), tint = new THREE.Color(), rows = [];
  for (let s = 0; s < 2; s++) for (let i = 0; i < N - 1; i++) { const k = (s * N + i) * 2; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2) }
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.BufferAttribute(col, 4)); geo.setIndex(idx); const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false })); mesh.frustumCulled = false; mesh.visible = false; scene.add(mesh); let next = 0;
  return {
    clear() { rows.length = 0; mesh.visible = false },
    // g: the skier, on: how strong (0 when there is no trick), c: the colour, back: which way is behind
    move(g, on, c, back, dt) {
      next -= dt; for (const r of rows) r.age += dt; while (rows.length && rows[rows.length - 1].age > .6) rows.pop();
      if (on > 0) { const r = { age: 0, on, c: tint.set(c).toArray(), p: [] }; for (const h of [-1, 1]) { g.tip(h, a, b); a.sub(g.g.position); b.sub(g.g.position); r.p.push(a.x, a.y, a.z, b.x, b.y, b.z) } if (next <= 0 || !rows.length) { rows.unshift(r); next = LITE ? .03 : .014 } else rows[0] = r; if (rows.length > N) rows.pop() }
      mesh.visible = rows.length > 1; if (!mesh.visible) return; mesh.position.copy(g.g.position);
      for (let s = 0; s < 2; s++) for (let i = 0; i < N; i++) { const r = rows[Math.min(i, rows.length - 1)], k = (s * N + i) * 2, f = i < rows.length ? Math.max(0, 1 - r.age / .6) : 0, o = r.age * 2.4; for (let e = 0; e < 2; e++) { const q = s * 6 + e * 3, n = (k + e) * 3, m = (k + e) * 4; pos[n] = r.p[q] + back.x * o; pos[n + 1] = r.p[q + 1]; pos[n + 2] = r.p[q + 2] + back.z * o; col[m] = r.c[0]; col[m + 1] = r.c[1]; col[m + 2] = r.c[2]; col[m + 3] = (e ? .35 : 1) * r.on * f ** 1.4 } }
      geo.attributes.position.needsUpdate = geo.attributes.color.needsUpdate = true;
    } };
}
