// Hopper's Plan Run: fly a drone over the map and it leaves a red line on the ground. The line is there on your next drives, to follow.
// It's only paint: the car never feels it, so every time on a board is still fair. Lines are kept on this device, one for each map.
const GAP = 1.6, MAX = 5000, WIDE = .55, LIFT = .14, KEPT = 20, RED = '#ff1a2e';

export function makePlan({ THREE, art, solid, keep, C, $, get, put, beep, toast, enc, dec, changed }) {
  let M = null, key = '', P = [], bin = null, pen = true, joined = false, there = false, dirty = false, held = false, owed = 0, waitUp = false, long = 0;
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), UP = new THREE.Vector3(0, 1, 0);

  // ---------- the line: a flat ribbon, two corners for every point ----------
  const pos = new Float32Array(MAX * 6), idx = new Uint16Array(MAX * 6), geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setIndex(new THREE.BufferAttribute(idx, 1)); geo.setDrawRange(0, 0);
  const line = keep(new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: RED, side: THREE.DoubleSide, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6 }))); line.frustumCulled = false; line.visible = false;
  // p: { x, y, z, w: over the sea, b: a new piece begins here }
  const tied = i => i > 0 && i < P.length && !P[i].b;   // joined to the one before it
  function lay(from = 0) {
    let a = 0, c = -1;   // the stretch of sea this point is in
    for (let i = from; i < P.length; i++) {
      const p = P[i], q = tied(i) ? P[i - 1] : p, n = tied(i + 1) ? P[i + 1] : p; let dx = n.x - q.x, dz = n.z - q.z, y = p.y; const l = Math.hypot(dx, dz) || 1; dx *= WIDE / l; dz *= WIDE / l;
      // over the sea it's a jump, so it arcs from one shore to the other
      if (p.w) { if (i > c) { a = i; while (tied(a) && P[a - 1].w) a--; c = i; while (tied(c + 1) && P[c + 1].w) c++ } const A = tied(a) ? P[a - 1] : null, B = tied(c + 1) ? P[c + 1] : null, k = (i - a + 1) / (c - a + 2); y = A && B ? A.y + (B.y - A.y) * k + Math.min(6, (c - a + 2) * GAP * .16) * 4 * k * (1 - k) : (A || B || { y: 1 }).y }
      for (const s of [0, 1]) { const x = p.x + (s ? dz : -dz), z = p.z + (s ? -dx : dx); let h = y; if (!p.w) { const g = C.groundAt(M, x, y + .9, z).y; if (Math.abs(g - y) < 1) h = g } pos.set([x, h + LIFT, z], i * 6 + s * 3) }
      const v = i * 2; idx.set(tied(i) && !(p.w && i % 3 === 2) ? [v - 2, v - 1, v, v, v - 1, v + 1] : [0, 0, 0, 0, 0, 0], i * 6);   // dashes over the sea
    }
    geo.setDrawRange(0, P.length * 6); geo.attributes.position.needsUpdate = geo.index.needsUpdate = true;
  }
  const relay = () => { let j = P.length - 1; while (tied(j) && P[j].w) j--; lay(Math.max(0, j - 1)) };
  const measure = () => { long = 0; for (let i = 1; i < P.length; i++) if (tied(i)) long += Math.hypot(P[i].x - P[i - 1].x, P[i].z - P[i - 1].z) };
  function add(x, z, b) {
    if (P.length >= MAX) { setPen(false); toast('The line is as long as it can be'); return false }
    const y = C.groundAt(M, x, at.y, z).y, l = P.at(-1); if (!b && l) long += Math.hypot(x - l.x, z - l.z); P.push({ x, y: Math.max(y, 0), z, w: y < .3, b: b || !P.length }); dirty = true; if (P.length > 6) bin = null; return true;   // a cleared line can come back until a new one is under way
  }

  // ---------- kept on this device ----------
  function save() {
    if (!dirty || !key) return; dirty = false; const n = []; for (let i = 0; i < P.length; i++) { const p = P[i]; if (p.b && !tied(i + 1)) continue; n.push(Math.round(p.x * 16), Math.round(p.y * 32) * 4 + (p.w ? 1 : 0) + (p.b ? 2 : 0), Math.round(p.z * 16)) }
    const rest = get('hop-plans', []).filter(o => o.k !== key); put('hop-plans', n.length ? [{ k: key, l: enc(n) }, ...rest].slice(0, KEPT) : rest);
  }
  function load(m, k) {
    save(); M = m; key = k; P = []; bin = null; dirty = false; pen = true; joined = false;
    try { const o = get('hop-plans', []).find(o => o.k === k), a = o ? dec(o.l) : []; for (let i = 0; i + 2 < a.length && P.length < MAX; i += 3) P.push({ x: a[i] / 16, y: (a[i + 1] >> 2) / 32, z: a[i + 2] / 16, w: !!(a[i + 1] & 1), b: !!(a[i + 1] & 2) || !P.length }) } catch { P = [] }
    lay(); measure();
  }

  // ---------- the drone ----------
  const drone = new THREE.Group(), shell = new THREE.Group(), DARK = '#2b2f3a', at = new THREE.Vector3(), eye = new THREE.Vector3(), aim = new THREE.Vector3(); drone.visible = false; drone.add(shell);
  { const arms = [[-1, -1], [1, -1], [-1, 1], [1, 1]], hull = new THREE.Mesh(art.join([art.box(.9, .34, 1.3, '#f4f1ea'), art.box(.62, .14, .8, '#e9492f', 0, .22, .05), art.box(.36, .26, .26, DARK, 0, -.16, -.62), ...arms.flatMap(([x, z]) => [art.box(1.15, .1, .14, DARK, x * .72, .05, z * .62, 0, x * z * .5, 0), art.cyl(.1, .13, .3, 8, DARK, x * 1.2, .14, z * .9)]), ...[-1, 1].flatMap(x => [art.box(.07, .3, .07, DARK, x * .42, -.3, 0), art.box(.07, .06, 1.1, DARK, x * .42, -.45, 0)])]), solid); hull.castShadow = true; shell.add(hull);
    const blade = new THREE.BoxGeometry(1.3, .03, .11), bm = new THREE.MeshBasicMaterial({ color: DARK }), disc = new THREE.CircleGeometry(.68, 20).rotateX(-Math.PI / 2), dm = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: .28, depthWrite: false, side: THREE.DoubleSide }); for (const [x, z] of arms) { const r = new THREE.Group(); r.position.set(x * 1.2, .31, z * .9); r.add(new THREE.Mesh(blade, bm), new THREE.Mesh(disc, dm)); r.userData.rotor = x * z; shell.add(r) } }
  const rotors = shell.children.filter(o => o.userData.rotor);
  // a thin beam down to the spot that is being marked, and a ring around it
  const glowM = new THREE.MeshBasicMaterial({ color: RED, transparent: true, opacity: .5, depthWrite: false, toneMapped: false, side: THREE.DoubleSide }), ray = new THREE.Mesh(new THREE.CylinderGeometry(.05, .09, 1, 8, 1, true).translate(0, .5, 0), glowM), ring = new THREE.Mesh(new THREE.RingGeometry(1, 1.35, 32).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: RED, toneMapped: false, depthTest: false, transparent: true })); ring.renderOrder = 5; const spot = new THREE.Group(); spot.add(ray, ring); spot.visible = false; keep(drone); keep(spot);
  let yaw = 0, turn = 0, vx = 0, vz = 0, high = 14, spin = 0, snap = true;

  function setPen(on) { pen = on; if (on) { const l = P.at(-1); joined = !!l && Math.hypot(l.x - at.x, l.z - at.z) < 8 } else save(); sign() }
  const sign = () => { const b = $('hplpen'); b.setAttribute('aria-pressed', pen); b.lastChild.textContent = pen ? 'Marking' : 'Paused'; ring.material.color.set(pen ? RED : '#ffffff'); glowM.color.set(pen ? RED : '#ffffff') };
  let was = ''; const count = () => { const t = Math.round(long) + ' m', no = !P.length && !bin; if (t !== was) $('hpllen').textContent = was = t; $('hplundo').disabled = no; $('hplclear').disabled = !P.length };
  function enter() {
    const s = M.start, l = P.at(-1), open = l && Math.hypot(l.x - M.goal.x, l.z - M.goal.z) > 30; vx = vz = turn = 0; snap = true; held = false; owed = 0; waitUp = false; there = false;
    // carry on where the line stops; when it already gets to the goal, start over the start and don't mark
    if (open) { at.set(l.x, l.y + high, l.z); yaw = heading() ?? s.yaw } else { at.set(s.x, s.y + high, s.z); yaw = s.yaw }
    drone.visible = spot.visible = true; setPen(!l || !!open); count();
  }
  const leave = () => { drone.visible = spot.visible = false; for (let i = P.length - 1; i >= 0 && P[i].b; i--) P.pop(); save(); lay(); measure(); changed() };
  const heading = () => { const n = P.length, a = P[Math.max(0, n - 4)], b = P[n - 1]; return n > 1 && tied(n - 1) && Math.hypot(b.x - a.x, b.z - a.z) > .5 ? Math.atan2(a.x - b.x, a.z - b.z) : null };
  function back(dt) {   // hold undo and the drone flies back along the line, rolling it up
    if (bin) { P = bin; bin = null; dirty = true; lay(); measure(); setPen(false); waitUp = true; owed = 0; toast('Your line is back'); return } if (!P.length) return;
    let left = Math.max(42, Math.hypot(P.at(-1).x - at.x, P.at(-1).z - at.z) * 5) * dt; vx = vz = 0; const n = P.length;
    while (P.length && left > 0) { const l = P.at(-1), d = Math.hypot(l.x - at.x, l.z - at.z); if (d > left) { at.x += (l.x - at.x) / d * left; at.z += (l.z - at.z) / d * left; break } left -= d; at.x = l.x; at.z = l.z; if (P.length === 1) { P.pop(); break } P.pop() }
    if (P.length !== n) { dirty = true; relay(); measure(); if (!pen) { pen = true; sign() } joined = !!P.length } const h = heading(); if (h !== null) { let d = h - yaw; d -= Math.round(d / 6.28318) * 6.28318; yaw += d * Math.min(1, dt * 6) }
  }
  // want: go -1..1, turn -1 (left)..1, rise -1..1, fast, undo
  function step(dt, want) {
    const undo = want.undo || held || owed > 0; owed -= dt; if (!undo) waitUp = false;   // a quick tap still takes back a bit, however slow the computer is
    turn += (-want.turn * 1.9 - turn) * Math.min(1, dt * 7); const v = want.go * (want.fast ? 62 : 34) * (want.go < 0 ? .6 : 1), k = Math.min(1, dt * 3.5); high = clamp(high + want.rise * 26 * dt, 5, 70);
    if (undo) { if (!waitUp) back(dt) } else {
      yaw += turn * dt; vx += (-Math.sin(yaw) * v - vx) * k; vz += (-Math.cos(yaw) * v - vz) * k; at.x += vx * dt; at.z += vz * dt;
      at.x = clamp(at.x, M.x0 - 60, M.x0 + M.NX * C.STEP + 60); at.z = clamp(at.z, M.z0 - 60, M.z0 + M.NZ * C.STEP + 60);
      if (pen) { let l = P.at(-1); if (!joined || !l) { joined = add(at.x, at.z, true); l = P.at(-1); relay() } let d = Math.hypot(at.x - l.x, at.z - l.z); if (d >= GAP) { while (d >= GAP && pen) { const f = GAP / d; if (!add(l.x + (at.x - l.x) * f, l.z + (at.z - l.z) * f, false)) break; l = P.at(-1); d = Math.hypot(at.x - l.x, at.z - l.z) } relay() } }
      const far = Math.hypot(at.x - M.goal.x, at.z - M.goal.z); if (far > 20) there = false; else if (far < C.GOAL_R && pen && !there && long > 30) { there = true; setPen(false); toast('Your line gets to the goal!', 2200);[523, 659, 784].forEach((f, i) => beep(f, f, .16, 'square', .1, i * .09)) }
    }
    const under = C.groundAt(M, at.x, at.y, at.z).y, gy = Math.max(under, 0), ahead = Math.max(gy, C.groundAt(M, at.x + vx * .35, at.y, at.z + vz * .35).y); at.y += (ahead + high - at.y) * (snap ? 1 : Math.min(1, dt * 4)); if (at.y < gy + 2.5) at.y = gy + 2.5;
    drone.position.copy(at); drone.rotation.y = yaw; const f = -(vx * Math.sin(yaw) + vz * Math.cos(yaw)); shell.rotation.set(clamp(-f * .009, -.45, .45), 0, clamp(turn * .16, -.3, .3)); spin += dt * 34; for (const r of rotors) r.rotation.y = spin * r.userData.rotor;
    spot.position.set(at.x, gy + .2, at.z); ray.scale.y = Math.max(.1, at.y - gy - .7); count();
  }
  function camera(cam, dt) {
    const tall = cam.aspect < .8, k = snap ? 1 : 1 - Math.exp(-dt * 7), sx = Math.sin(yaw), sz = Math.cos(yaw), b = 13 + high * .8, gy = spot.position.y; aim.set(at.x + sx * b, at.y + 3 + high * .25, at.z + sz * b); aim.y = Math.max(aim.y, C.height(M, aim.x, aim.z) + 2); if (snap) eye.copy(aim); else eye.lerp(aim, k);
    cam.position.copy(eye); cam.up.copy(UP); const f = $('game').classList.contains('tap') ? 13 : 3; cam.lookAt(at.x - sx * f, gy + (at.y - gy) * .1, at.z - sz * f); const fov = tall ? 74 : 60; if (cam.fov !== fov) { cam.fov = fov } cam.updateProjectionMatrix(); snap = false; return at;
  }
  // the line on a map picture
  function draw(g, to, S, w) { if (P.length < 2) return; g.save(); g.lineJoin = g.lineCap = 'round'; g.beginPath(); P.forEach((p, i) => { const [x, y] = to(p.x, p.z); tied(i) ? g.lineTo(x * S, y * S) : g.moveTo(x * S, y * S) }); g.strokeStyle = '#fff'; g.lineWidth = w * 1.8; g.stroke(); g.strokeStyle = RED; g.lineWidth = w; g.stroke(); g.restore() }

  // ---------- the buttons ----------
  const focus = () => $('game').focus({ preventScroll: true }), undo = $('hplundo'), tap = () => { owed = .26 };
  $('hplpen').onclick = () => { setPen(!pen); focus() };
  $('hplclear').onclick = () => { if (!P.length) return; bin = P; P = []; dirty = true; joined = false; lay(); measure(); toast('Cleared. Undo brings it back', 2200); focus() };
  undo.addEventListener('pointerdown', e => { if (undo.disabled) return; try { undo.setPointerCapture(e.pointerId) } catch {} held = true; tap() }); for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) undo.addEventListener(n, () => { held = false });
  undo.onclick = e => { if (!e.detail) tap(); focus() }; addEventListener('blur', () => { held = false }); addEventListener('pagehide', save);
  return { line, drone, spot, at, load, enter, leave, step, camera, draw, pen: () => setPen(!pen), rise: d => { high = clamp(high + d, 5, 70) }, get has() { return P.length > 1 }, get points() { return P }, get yaw() { return yaw } };
}
