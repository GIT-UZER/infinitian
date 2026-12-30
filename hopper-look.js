// Hopper's light and surfaces: grain, bumps, shine, soft shadows, glow through leaves, mist, and the sea with its reflections.
// Nothing is downloaded: one small picture of noise, made here once, drives all of it. The shapes and colours come from hopper-art.js.
// fx says how much this computer can take: 2 everything, 1 no mirror image in the water, 0 no drifting mist or water light either.
const N = 256;
// noise that repeats without a seam: r is height, g and b how steep it is each way, a another slower noise
function grain(THREE) {
  const layer = (cells, seed) => { const v = new Float32Array(cells * cells); let s = seed; for (let i = 0; i < v.length; i++) { s = s * 1664525 + 1013904223 >>> 0; v[i] = s / 4294967296 } const f = t => t * t * t * (t * (t * 6 - 15) + 10); return (x, y) => { const X = x / N * cells, Y = y / N * cells, i = Math.floor(X), j = Math.floor(Y), u = f(X - i), w = f(Y - j), g = (a, b) => v[(b % cells) * cells + a % cells]; return (g(i, j) * (1 - u) + g(i + 1, j) * u) * (1 - w) + (g(i, j + 1) * (1 - u) + g(i + 1, j + 1) * u) * w } };
  const A = [[8, .5], [16, .27], [32, .14], [64, .07], [128, .035]].map(([c, a], i) => [layer(c, 11 + i * 97), a]), B = [[4, .6], [9, .4]].map(([c, a], i) => [layer(c, 501 + i * 31), a]), H = new Float32Array(N * N), D = new Uint8Array(N * N * 4), sum = (l, x, y) => l.reduce((t, [f, a]) => t + f(x, y) * a, 0); let lo = 9, hi = -9;
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const h = H[y * N + x] = sum(A, x, y); if (h < lo) lo = h; if (h > hi) hi = h } for (let i = 0; i < H.length; i++) H[i] = (H[i] - lo) / (hi - lo);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const i = y * N + x, dx = H[y * N + (x + 1) % N] - H[y * N + (x + N - 1) % N], dy = H[(y + 1) % N * N + x] - H[(y + N - 1) % N * N + x], c = v => Math.max(0, Math.min(255, 127.5 + v * 127.5 * 5)); D.set([H[i] * 255, c(dx), c(dy), Math.max(0, Math.min(255, (sum(B, x, y) - .15) * 364))], i * 4) }
  const t = new THREE.DataTexture(D, N, N); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
}
// a net of bright lines around rounded cells, which also repeats. Two of them sliding over each other look like sunlight under water
function web(THREE) {
  const n = 128, cells = 7, D = new Uint8Array(n * n * 4), px = []; let s = 77; const r = () => (s = s * 1664525 + 1013904223 >>> 0) / 4294967296; for (let i = 0; i < cells * cells; i++) px.push([r(), r()]);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const X = x / n * cells, Y = y / n * cells, i = Math.floor(X), j = Math.floor(Y); let a = 9, b = 9; for (let v = -1; v < 2; v++) for (let u = -1; u < 2; u++) { const q = px[((j + v + cells) % cells) * cells + (i + u + cells) % cells], d = Math.hypot(i + u + q[0] - X, j + v + q[1] - Y); if (d < a) { b = a; a = d } else if (d < b) b = d } const k = Math.pow(Math.max(0, 1 - (b - a) * 1.25), 2.6) * 255; D.set([k, k, k, 255], (y * n + x) * 4) }
  const t = new THREE.DataTexture(D, n, n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
}
const HEAD = 'uniform sampler2D gr, wb; uniform float gt, fx; uniform vec3 sunDir, skyTop, skyLow, under, lampP, lampD; uniform float level, dim, lampK;\n';
// mist that lies low over the water and drifts. It's thicker down low, clumpy, and it glows toward the sun. Close to you there is none, so the road is always clear
const MIST = `vec4 mist(vec3 w, vec3 fogC){ vec3 d = w - cameraPosition; float L = length(d), far = max(0., L - 26.), H = 13., y0 = max(0., cameraPosition.y - level), y1 = max(0., w.y - level), dy = (y1 - y0)/H;
    float col = exp(-min(y0, y1)/H) * (abs(dy) < .01 ? 1. : (1. - exp(-abs(dy)))/abs(dy)), k = 1.;
    if (fx > .5) { k = 0.; float R = min(L, 240.); for (int i = 0; i < 4; i++) { vec3 p = cameraPosition + d/L * R * (float(i) + .6)*.25; k += texture2D(gr, p.xz*.0052 + vec2(gt*.006, gt*.0035) + p.y*.011).r; } k = .25 + 1.6*smoothstep(.25,.75,k*.25); }
    float a = (1. - exp(-far*col*k*.0085))*.8, s = pow(max(dot(d/L, sunDir), 0.), 7.); return vec4(fogC + vec3(.2,.13,.05)*s*dim, a); }\n`;
// light bent by the waves, drawn as thin bright lines that wander
const CAUSTIC = 'float caustic(vec2 p){ vec2 j = (texture2D(gr, p*.03 + gt*.004).gb - .5)*.12; float a = texture2D(wb, p*.062 + j + vec2(gt*.016, gt*.011)).r, b = texture2D(wb, p.yx*.079 - j - vec2(gt*.013, -gt*.018)).r; return min(a, b)*2.6; }\n';

export function makeLook(THREE, gl, lite) {
  const V = (x, y, z) => new THREE.Vector3(x, y, z), U = { gr: { value: grain(THREE) }, wb: { value: web(THREE) }, gt: { value: 0 }, fx: { value: lite ? 0 : 2 }, sunDir: { value: V(-.5, .8, -.42).normalize() }, skyTop: { value: new THREE.Color() }, skyLow: { value: new THREE.Color() }, under: { value: new THREE.Color() }, level: { value: 0 }, dim: { value: 1 }, lampK: { value: 0 }, lampP: { value: V(0, 0, 0) }, lampD: { value: V(0, 0, -1) } }, DAY = U.sunDir.value.clone(); let worn = null;
  // soft shadows: sharp where something touches the ground, softer the further away it is
  const chunk = THREE.ShaderChunk.shadowmap_pars_fragment.replace(/(#elif defined\( SHADOWMAP_TYPE_PCF_SOFT \))[\s\S]*?(#elif defined\( SHADOWMAP_TYPE_VSM \))/, `$1
    vec2 tx = 1./shadowMapSize; float an = 6.28318*fract(52.9829189*fract(dot(gl_FragCoord.xy, vec2(.06711056,.00583715)))), bl = 0., nb = 0.;
    for (int i = 0; i < 9; i++) { float r = sqrt((float(i)+.5)/9.)*8.5, q = float(i)*2.39996 + an, z = unpackRGBAToDepth(texture2D(shadowMap, shadowCoord.xy + vec2(cos(q), sin(q))*r*tx)); if (z < shadowCoord.z) { bl += z; nb += 1.; } }
    if (nb > .5) { float wide = clamp((shadowCoord.z - bl/nb)*240., 1.2, 5.5); shadow = 0.; for (int i = 0; i < 18; i++) { float r = sqrt((float(i)+.5)/18.)*wide, q = float(i)*2.39996 + an; shadow += texture2DCompare(shadowMap, shadowCoord.xy + vec2(cos(q), sin(q))*r*tx, shadowCoord.z); } shadow = mix(1., shadow/18., smoothstep(0., .4, nb/9.)); }
    $2`);
  // kinds: land (the ground and the road), prop, leaf (trees and plants, which light shines through) and car
  function wrap(mat, kind) {
    if (kind === 'car') mat.shadowSide = THREE.FrontSide;   // low cars would lose their shadow otherwise
    const land = kind === 'land', car = kind === 'car', leaf = kind === 'leaf';
    mat.customProgramCacheKey = () => 'hop-' + kind + lite; mat.onBeforeCompile = s => {
      Object.assign(s.uniforms, U);
      s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nvarying vec3 gP, gN, gW;${car ? ' attribute vec2 fin; varying vec2 gF;' : ''}`).replace('#include <begin_vertex>', `#include <begin_vertex>\ngP = position; gN = normal;${car ? ' gF = fin;' : ''}`)
        .replace('#include <fog_vertex>', '#include <fog_vertex>\nvec4 gw = vec4(transformed, 1.);\n#ifdef USE_INSTANCING\ngw = instanceMatrix * gw;\n#endif\ngW = (modelMatrix * gw).xyz;');
      const F = s.fragmentShader, put = (a, b) => { s.fragmentShader = s.fragmentShader.replace(a, b) };
      put('#include <common>', `#include <common>\nvarying vec3 gP, gN, gW;${car ? ' varying vec2 gF;' : ''}\n${HEAD}${MIST}${CAUSTIC}
        // noise on a surface facing any way: how high it is, and which way it slopes
        float rough3(vec3 p, vec3 w, float s, out vec3 g){ vec4 a = texture2D(gr, p.zy*s), b = texture2D(gr, p.xz*s), c = texture2D(gr, p.xy*s); vec2 x = a.gb-.5, y = b.gb-.5, z = c.gb-.5; g = vec3(0., x.y, x.x)*w.x + vec3(y.x, 0., y.y)*w.y + vec3(z.x, z.y, 0.)*w.z; return a.r*w.x + b.r*w.y + c.r*w.z; }
        vec3 tilt(vec3 pos, vec3 n, vec3 G, float f){ vec3 vx = dFdx(pos), vy = dFdy(pos), a = cross(vy, n), b = cross(n, vx); float det = dot(vx, a)*f; vec2 h = vec2(dot(G, dFdx(gP)), dot(G, dFdy(gP))); vec3 r = abs(det)*n - sign(det)*(h.x*a + h.y*b); return dot(r, r) > 0. ? normalize(r) : n; }`);
      put('#include <shadowmap_pars_fragment>', lite ? '#include <shadowmap_pars_fragment>' : chunk);
      put('#include <color_fragment>', '#include <color_fragment>\nfloat wet = 0., gh = .5, ao = 1.; vec3 gG = vec3(0.);' + (car ? '' : `
        { vec3 w = pow(abs(normalize(gN)), vec3(4.)); w /= w.x + w.y + w.z; vec3 g1; float a = rough3(gP, w, ${land ? '.085' : '.31'}, g1); gh = a; gG = g1*${land ? '.62' : '.34'};
          ${land && !lite ? 'vec3 g2; float b = rough3(gP, w, .46, g2); gG += g2*.3; gh = mix(a, b, .45);' : ''}
          float near = 1. - smoothstep(60., 260., length(vViewPosition)), slow = texture2D(gr, gP.xz*.009 + gP.y*.004).a - .5;
          diffuseColor.rgb *= 1. + (gh - .5)*${land ? '.62' : '.4'}*(.45 + .55*near); ${land ? 'diffuseColor.rgb *= vec3(1. + slow*.12, 1. + slow*.03, 1. - slow*.14);' : ''}
          ${land ? `float steep = 1. - smoothstep(.55, .82, abs(normalize(gN).y)), band = texture2D(gr, vec2((gP.x+gP.z)*.008, gP.y*.085)).r; diffuseColor.rgb *= 1. + steep*(band - .5)*.75;
          wet = (1. - smoothstep(.25, 1.25, gW.y - level))*(1. - steep); diffuseColor.rgb *= 1. - wet*.34;` : ''} gG *= near; }`));
      if (!lite) put('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\n${car ? 'roughnessFactor = gF.x;' : `roughnessFactor = clamp(1.12 - gh*.5, .55, 1.) - wet*.5;`}`), car && put('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor = gF.y;');
      if (!car) put('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal = tilt(-vViewPosition, normal, gG, faceDirection);');
      put('#include <aomap_fragment>', `
        { vec3 eyeV = normalize(vViewPosition), nW = inverseTransformDirection(normal, viewMatrix); float nv = saturate(dot(normal, eyeV)), away = length(vViewPosition);
          // corners, hollows and undersides get less of the sky's light
          #ifdef USE_COLOR_ALPHA
            // a part that shines after dark carries how brightly in the same number, from 2 up
            ao = vColor.a > 1.5 ? 1. : vColor.a; if (vColor.a > 2.01) totalEmissiveRadiance += vColor.rgb*(vColor.a - 2.);
          #endif
          #ifdef USE_INSTANCING
            ao *= mix(.5, 1., smoothstep(-.2, 1.5, gP.y));
          #endif
          ao *= (.66 + .34*(nW.y*.5 + .5))${car ? '' : '*mix(.8, 1.08, gh)'}; reflectedLight.indirectDiffuse *= ao; reflectedLight.directDiffuse *= mix(1., ao, .3);
          #if NUM_DIR_LIGHTS > 0
            vec3 sunV = directionalLights[0].direction, sunC = directionalLights[0].color;
            ${leaf ? 'float thru = pow(saturate(dot(eyeV, -normalize(sunV + normal*.4))), 2.5), wrap = saturate((dot(normal, sunV) + .55)/1.55) - saturate(dot(normal, sunV)); reflectedLight.directDiffuse += diffuseColor.rgb*vec3(1.05, 1.1, .7)*sunC*RECIPROCAL_PI*(thru*.95 + wrap*.42)*ao;' : land ? 'float thru = pow(saturate(dot(eyeV, -normalize(sunV + normal*.6))), 3.); reflectedLight.directDiffuse += diffuseColor.rgb*sunC*RECIPROCAL_PI*thru*.3*ao;' : ''}
            ${car ? '' : 'if (fx > .5) { float low = gW.y - level; if (low < 2.8) reflectedLight.directDiffuse += diffuseColor.rgb*sunC*RECIPROCAL_PI*caustic(gW.xz + gW.y*.7)*(1. - smoothstep(.2, 2.8, low))*(1. - saturate(nW.y)*' + (land ? '.75' : '.6') + ')*.55; }'}
          #endif
          ${car ? `// the sky, the horizon and the ground, mirrored in the paint
          vec3 rf = inverseTransformDirection(reflect(-eyeV, normal), viewMatrix); vec3 env = mix(under*.24, mix(skyLow, skyTop, smoothstep(.02, .75, rf.y)), smoothstep(-.12, .1, rf.y)); env *= .8 + .45*texture2D(gr, rf.xz*.16/(abs(rf.y) + .35)).a;
          vec3 f0 = mix(vec3(.05), diffuseColor.rgb, gF.y), fr = f0 + (1. - f0)*pow(1. - nv, 5.)*(1. - gF.x*.6); float gl = 1. - smoothstep(.35, .9, gF.x); vec3 sh = env*fr*(gl*.95 + .08)*ao; ${lite ? 'reflectedLight.directDiffuse += sh*.8;' : 'reflectedLight.indirectSpecular += sh;'}` : ''}
          ${car ? '' : `// the car's headlights, after dark
          if (lampK > 0.) { vec3 q = gW - lampP; float l = length(q), c = dot(q/l, lampD); reflectedLight.directDiffuse += diffuseColor.rgb*vec3(1.,.86,.62)*lampK*(smoothstep(.72, .97, c)*.85 + smoothstep(.3, .8, c)*.15)*(.3 + .7*saturate(dot(nW, -q/l)*2.5))/(1. + l*l*.0016)*smoothstep(75., 20., l)*smoothstep(.2, 2.5, l); }`}
          // a rim of skylight along the edges
          float rim = pow(1. - nv, 3.2)*(.3 + .7*saturate(nW.y*.6 + .5))*(1. - smoothstep(30., 120., away)); reflectedLight.indirectDiffuse += mix(skyLow, skyTop, .35)*rim*${car ? '.13' : land ? '0.' : '.26'}*ao; }`);
      put('#include <fog_fragment>', '#include <fog_fragment>\n#ifdef USE_FOG\n{ vec4 m = mist(gW, fogColor); gl_FragColor.rgb = mix(gl_FragColor.rgb, m.rgb, m.a); }\n#endif');
    }; return mat;
  }

  // ---------- the sea ----------
  // M: the map; L: its colours. The shore comes from how far inside an island each spot is
  function sea(M, L, STEP) {
    const t = new Uint8Array(M.NX * M.NZ); for (let i = 0; i < t.length; i++) t[i] = Math.max(0, Math.min(255, (M.IN[i] + 9) / 12 * 255));
    const tex = new THREE.DataTexture(t, M.NX, M.NZ, THREE.RedFormat); tex.minFilter = tex.magFilter = THREE.LinearFilter; tex.unpackAlignment = 1; tex.needsUpdate = true; const col = c => new THREE.Color(c);
    const m = new THREE.ShaderMaterial({ uniforms: { ...U, map: { value: tex }, o: { value: new THREE.Vector4(M.x0, M.z0, M.NX * STEP, M.NZ * STEP) }, t: { value: 0 }, eye: { value: V(0, 0, 0) }, deep: { value: col(L.sea[0]) }, shal: { value: col(L.sea[1]) }, sand: { value: col(L.sand[0]) }, fog: { value: col(L.fog) }, mir: { value: null }, mirM: { value: new THREE.Matrix4() }, mirK: { value: 0 } },
      vertexShader: 'varying vec3 w; uniform mat4 mirM; varying vec4 mq; void main(){ vec4 p = modelMatrix*vec4(position,1.); w = p.xyz; mq = mirM*p; gl_Position = projectionMatrix*viewMatrix*p; }',
      fragmentShader: `varying vec3 w; varying vec4 mq; uniform sampler2D map, mir; uniform vec4 o; uniform float t, mirK; uniform vec3 deep, shal, sand, fog;\n${HEAD}${MIST}${CAUSTIC}
        vec3 enc(vec3 c){ return mix(pow(max(c, vec3(0.)), vec3(.41666))*1.055 - .055, c*12.92, vec3(lessThanEqual(c, vec3(.0031308)))); }
        void main(){ vec2 p = w.xz, u = (p-o.xy)/o.zw + .5/vec2(${M.NX}.,${M.NZ}.); float e = (u.x<0.||u.y<0.||u.x>1.||u.y>1.) ? 0. : texture2D(map,u).r, d = e*12.-9., far = length(w - cameraPosition);
          // three sets of waves that cross each other. Far away they flatten, so the sea doesn't flicker
          vec4 a = texture2D(gr, p*.0065 + vec2(t*.0035, t*.0022)), b = texture2D(gr, p*.021 - vec2(t*.008, -t*.006)), c3 = texture2D(gr, p*.067 + vec2(-t*.017, t*.021)); float calm = 1./(1. + far*.006);
          vec2 s = ((a.gb-.5)*.5 + (b.gb-.5)*.55 + (c3.gb-.5)*.4*calm)*calm*(1. - smoothstep(-3., 1.5, d)*.5); vec3 k = normalize(vec3(-s.x, .62, -s.y)), v = normalize(cameraPosition - w); float crest = b.r*.6 + a.r*.4;
          vec3 c = mix(deep, shal, smoothstep(0.,.8,e)*.9);
          // the sandy bottom shows through where it's shallow, with the light dancing on it
          float clear = smoothstep(.12, .78, e); vec2 q = p + s*3.; c = mix(c, sand*dim*mix(shal, vec3(1.), .35), clear*clear*.5); if (fx > .5) c += (sand*.6 + .25)*dim*caustic(q)*clear*.5/(1. + far*.012); c *= .86 + .3*crest;
          // sunlight coming through the tops of the waves
          c += shal*pow(max(dot(v, -sunDir*vec3(1.,-.15,1.)), 0.), 3.)*smoothstep(.5,.9,crest)*.4;
          float foam = smoothstep(-1.7,.1, d + (c3.r-.5)*3.2 + sin(t*.8 + a.a*9.)*.5)*(.12 + .88*smoothstep(.34,.72,texture2D(gr, p*.13 + t*.012).r));
          float nv = max(dot(v, k), 0.), f = (.03 + .97*pow(1. - nv, 5.))*(1. - foam*.8); vec3 rf = reflect(-v, k), sk = mix(fog*.95, skyTop, smoothstep(.0,.65,abs(rf.y))*.85);
          c = enc(c); vec3 r = enc(sk); if (mirK > 0.) { vec2 m = mq.xy/mq.w + s*vec2(.42,.6)*(.35 + 8./(far + 14.))*.5; vec3 im = texture2D(mir, clamp(m, .002, .998)).rgb; r = mix(r, im, mirK); } c = mix(c, r, clamp(f*1.15, 0., .92));
          c += vec3(1.,.93,.8)*(.15 + .85*dim)*pow(max(dot(rf, sunDir),0.), 190.)*.75*(1. - foam); c = mix(c, vec3(.95,.985,.985)*(.25 + .75*dim), foam*.74);
          vec3 fg = enc(fog); c = mix(c, fg, smoothstep(250.,1500.,far)); vec4 mi = mist(w, fg); c = mix(c, mi.rgb, mi.a); gl_FragColor = vec4(c, 1.); }` });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(6000, 6000).rotateX(-Math.PI / 2), m); mesh.frustumCulled = false; return mesh;
  }
  // the picture in the water: the same view from under it, drawn small. The flag makes three use the shaders it already has
  let rt = null; const mc = new THREE.PerspectiveCamera(), pl = new THREE.Plane(), cp = new THREE.Vector4(), qv = new THREE.Vector4(), dir = V(0, 0, 0), up = V(0, 1, 0), bias = new THREE.Matrix4().set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1);
  function mirror(scene, cam, water, hide = []) {
    const u = water.material.uniforms, y0 = water.position.y; U.level.value = y0; if (U.fx.value < 2 || cam.position.y < y0 + .2) { u.mirK.value = 0; return }
    const w = Math.max(64, Math.round(gl.domElement.width * .42)), h = Math.max(64, Math.round(gl.domElement.height * .42)); if (!rt) { rt = new THREE.WebGLRenderTarget(w, h); rt.isXRRenderTarget = true; rt.texture.colorSpace = THREE.SRGBColorSpace } else if (rt.width !== w || rt.height !== h) rt.setSize(w, h);
    cam.updateMatrixWorld(); cam.getWorldDirection(dir); mc.position.set(cam.position.x, 2 * y0 - cam.position.y, cam.position.z); up.set(0, 1, 0).applyQuaternion(cam.quaternion); mc.up.set(-up.x, up.y, -up.z); mc.lookAt(mc.position.x + dir.x, mc.position.y - dir.y, mc.position.z + dir.z); mc.updateMatrixWorld(); mc.projectionMatrix.copy(cam.projectionMatrix); mc.projectionMatrix.elements[9] *= -1;
    u.mirM.value.copy(bias).multiply(mc.projectionMatrix).multiply(mc.matrixWorldInverse);
    // nothing under the water may show: the near edge of the view is laid along the surface
    pl.setFromNormalAndCoplanarPoint(V(0, 1, 0), V(0, y0 + .03, 0)).applyMatrix4(mc.matrixWorldInverse); cp.set(pl.normal.x, pl.normal.y, pl.normal.z, pl.constant); const P = mc.projectionMatrix.elements; qv.set((Math.sign(cp.x) + P[8]) / P[0], (Math.sign(cp.y) + P[9]) / P[5], -1, (1 + P[10]) / P[14]); cp.multiplyScalar(2 / cp.dot(qv)); P[2] = cp.x; P[6] = cp.y; P[10] = cp.z + 1; P[14] = cp.w;
    const off = [water, ...hide].filter(o => o.visible), auto = gl.shadowMap.autoUpdate; for (const o of off) o.visible = false; gl.shadowMap.autoUpdate = false; gl.setRenderTarget(rt); gl.clear(); gl.render(scene, mc); gl.setRenderTarget(null); gl.shadowMap.autoUpdate = auto; for (const o of off) o.visible = true; u.mir.value = rt.texture; u.mirK.value = 1;
  }
  const color = c => new THREE.Color(c);
  return { wrap, sea, mirror, U, get fx() { return U.fx.value }, set fx(v) { U.fx.value = lite ? 0 : v }, dress(L) { if (worn === L) return; worn = L; U.dim.value = L.dim ?? 1; U.lampK.value = L.lamp || 0; U.sunDir.value.copy(L.sunAt ? V(...L.sunAt).normalize() : DAY); U.skyTop.value.copy(color(L.sky[0])); U.skyLow.value.copy(color(L.fog)); U.under.value.copy(color(L.g[0])) }, time(t) { U.gt.value = t }, lamp(car) { if (!U.lampK.value) return; const d = U.lampD.value.set(0, -.06, -1).normalize().applyQuaternion(car.quaternion); U.lampP.value.set(0, .35, -1.7).applyQuaternion(car.quaternion).add(car.position); return d } };
}
