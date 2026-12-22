/* Renderer, sun and sky for each time of day, mirrored floor reflections, and the post chain (ambient occlusion, light shafts, bloom, filmic grade). */
window.HT = window.HT || {};
HT.createStage = ({ THREE, canvas }) => {
  const lin = c => new THREE.Color(c).convertSRGBToLinear();
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.outputEncoding = THREE.sRGBEncoding; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 0.92;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.shadowMap.autoUpdate = false;
  const gl2 = renderer.capabilities.isWebGL2, touch = matchMedia('(pointer: coarse)').matches;
  const aniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const scene = new THREE.Scene(); scene.fog = new THREE.Fog(lin(0xc3d6e4), 190, 620);
  const camera = new THREE.PerspectiveCamera(70, 1, 0.18, 1100);

  // sky dome: gradient, sun haze and soft procedural clouds
  const v3 = (a, b, c) => ({ value: new THREE.Vector3(a, b, c) });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(900, 48, 24), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { sun: { value: new THREE.Vector3(0.2, 0.86, 0.3).normalize() }, lo: v3(0.60, 0.74, 0.86), hi: v3(0.10, 0.27, 0.58), cl: v3(1.02, 1.01, 0.99), glow: v3(1.0, 0.9, 0.7), k: v3(1, 0, 0) },
    vertexShader: 'varying vec3 d; void main(){ d = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `varying vec3 d; uniform vec3 sun, lo, hi, cl, glow, k; float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); } float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), f.x), f.y); } float fb(vec2 p){ float s = 0.0, a = 0.5; for (int i = 0; i < 5; i++){ s += a*n(p); p = p*2.03 + 17.0; a *= 0.5; } return s; }
      void main(){ vec3 v = normalize(d); float e = max(v.y, 0.0), a = max(dot(v, sun), 0.0); vec3 c = mix(lo, hi, pow(e, 0.55)); if (k.y > 0.5) { vec3 p = v * 95.0, q = floor(p); float r = h(q.xy + q.z * 17.31); if (r > 0.985) c += vec3(0.5, 0.6, 0.8) * (r - 0.985) * 24.0 * smoothstep(0.24, 0.04, length(fract(p) - 0.5)) * smoothstep(0.05, 0.4, v.y); c += vec3(1.0, 1.02, 1.05) * smoothstep(0.99955, 0.99965, a) * 1.6; }
        if (v.y > 0.01){ vec2 p = v.xz / (v.y + 0.16) * 1.5; float q = smoothstep(0.50, 0.78, fb(p + 3.1)); float lit = 0.80 + 0.32 * fb(p * 1.7 + 9.0); c = mix(c, cl * lit * (1.0 + glow * pow(a, 5.0) * k.z), q * smoothstep(0.01, 0.2, v.y) * 0.92); } c += glow * (pow(a, 420.0) * 3.0 + pow(a, 9.0) * 0.45 * k.z); c = mix(c, lo * 0.92, smoothstep(0.02, -0.02, v.y)); gl_FragColor = vec4(c * k.x, 1.0);
#include <tonemapping_fragment>

#include <encodings_fragment>
}` }));
  sky.position.set(50, -3, 30); sky.renderOrder = -10; scene.add(sky);

  // studio-style environment for outdoor surfaces, replaced indoors by a capture of the building itself
  const pm = new THREE.PMREMGenerator(renderer);
  { const e = document.createElement('canvas'); e.width = 256; e.height = 128; const g = e.getContext('2d'), gr = g.createLinearGradient(0, 0, 0, 128); [[0, '#6d9fcf'], [0.38, '#cfe0ee'], [0.5, '#f1ece0'], [0.54, '#a49c8d'], [1, '#6e675b']].forEach(([t, c]) => gr.addColorStop(t, c)); g.fillStyle = gr; g.fillRect(0, 0, 256, 128); const t = new THREE.CanvasTexture(e); t.mapping = THREE.EquirectangularReflectionMapping; t.encoding = THREE.sRGBEncoding; scene.environment = pm.fromEquirectangular(t).texture; t.dispose(); }
  const outdoorEnv = scene.environment;
  const captureInterior = (x, y, z) => { const rt = new THREE.WebGLCubeRenderTarget(256, { type: THREE.HalfFloatType, format: THREE.RGBAFormat, generateMipmaps: false }), cc = new THREE.CubeCamera(0.3, 400, rt), tm = renderer.toneMapping; renderer.toneMapping = THREE.NoToneMapping; cc.position.set(x, y, z); scene.add(cc); cc.update(renderer, scene); scene.remove(cc); scene.environment = pm.fromCubemap(rt.texture).texture; rt.dispose(); renderer.toneMapping = tm; };

  // the two sun positions the lighting is baked for: direction to the sun, colour of the direct light, and the same light as the baker needs it (x pi)
  const suns = [{ dir: [27, 142, 43], color: [1, 0.86, 0.68], power: 4.6 }, { dir: [100, 34, 30], color: [1, 0.56, 0.25], power: 4.4 }].map(s => { const l = Math.hypot(...s.dir); return { ...s, dir: s.dir.map(v => v / l), gi: s.color.map(c => c * s.power * Math.PI) }; });

  // daylight: warm late-morning sun through the storefront and the three A130 skylights, cool sky bounce, warm interior fill
  const hemi = new THREE.HemisphereLight(lin(0xf2f6ff), lin(0xb9a486), 0.42); scene.add(hemi);
  const sun = new THREE.DirectionalLight(lin(0xffe9cb), 2.5); sun.position.set(82, 142, 76); sun.target.position.set(55, 0, 33); sun.castShadow = true;
  sun.shadow.mapSize.set(touch ? 2048 : 4096, touch ? 2048 : 4096); Object.assign(sun.shadow.camera, { left: -92, right: 84, top: 56, bottom: -56, near: 40, far: 260 }); sun.shadow.bias = -0.0003; sun.shadow.normalBias = 0.05; scene.add(sun, sun.target);
  const rad = gl2 && HT.createRadiance ? HT.createRadiance({ THREE, renderer, scene, sun, suns, touch }) : null;   // baked light; without it the simpler lamps below are used
  if (!rad) { const fill = new THREE.DirectionalLight(lin(0xcfe2ff), 0.22); fill.position.set(-60, 55, -55); scene.add(fill);
  [[26.88, 8.6, 15.8, 0xeaf4ff, 0.7, 26], [58.98, 10.6, 13, 0xeaf4ff, 0.8, 34], [90.9, 8.4, 15.9, 0xeaf4ff, 0.75, 30], [42, 7.9, 33, 0xffeed6, 0.62, 40], [72, 7.9, 33, 0xffeed6, 0.62, 40], [103, 8, 26, 0xffeed6, 0.5, 34], [48, 8, 55, 0xfff1dd, 0.62, 34], [88, 8, 55, 0xfff1dd, 0.66, 38], [12, 8, 36, 0xfff1dd, 0.62, 38], [-4, 8, 21, 0xffeed6, 0.55, 26]]
    .forEach(([x, y, z, c, i, d]) => { const p = new THREE.PointLight(lin(c), i, d, 1.5); p.position.set(x, y, z); scene.add(p); }); }
  // two lamps that only matter after dark: over the sign and over the front door
  const porch = rad ? [[119.5, 7.6, 23.6, 0xffd9a8, 16], [118.6, 5.9, 15.5, 0xffe2bd, 13]].map(([x, y, z, c, d]) => { const p = new THREE.PointLight(lin(c), 0, d, 1.6); p.position.set(x, y, z); scene.add(p); return p; }) : [];

  // ---------- post ----------
  const wantPost = gl2 && !touch && !/[?&]post=0/.test(location.search); let post = null;
  if (wantPost) {
    const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)), qs = new THREE.Scene(), qc = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); quad.frustumCulled = false; qs.add(quad);
    const VS = 'varying vec2 v; void main(){ v = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
    // samplers default to lowp, which some OpenGL drivers really run at 16 bits: depth read that way turns into diagonal bands on every wall
    const sm = (fs, u) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: 'precision highp sampler2D;\nvarying vec2 v;\n' + fs, uniforms: u, depthTest: false, depthWrite: false, toneMapped: false });
    const opt = t => ({ type: t, format: THREE.RGBAFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false, stencilBuffer: false });
    const main = new THREE.WebGLMultisampleRenderTarget(4, 4, { type: THREE.HalfFloatType, format: THREE.RGBAFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, stencilBuffer: false }); main.samples = 4; main.depthTexture = new THREE.DepthTexture(4, 4, THREE.UnsignedIntType);
    const aoA = new THREE.WebGLRenderTarget(4, 4, opt(THREE.UnsignedByteType)), aoB = aoA.clone(), ltA = new THREE.WebGLRenderTarget(4, 4, opt(THREE.HalfFloatType)), ltB = ltA.clone(), old = new THREE.WebGLRenderTarget(4, 4, opt(THREE.UnsignedByteType)), ldr = old.clone(), bl = [0, 1, 2, 3, 4].map(() => [new THREE.WebGLRenderTarget(4, 4, opt(THREE.HalfFloatType)), new THREE.WebGLRenderTarget(4, 4, opt(THREE.HalfFloatType))]);
    const Z = 'uniform sampler2D tD; uniform vec2 nf; float lz(vec2 p){ float d = texture2D(tD, p).x; return nf.x * nf.y / (nf.y - d * (nf.y - nf.x)); }\n';
    const nf = { value: new THREE.Vector2(camera.near, camera.far) }, tD = { value: main.depthTexture }, px = { value: new THREE.Vector2() }, proj = { value: new THREE.Vector2() };
    const ao = sm(Z + `uniform vec2 px, proj; vec3 P(vec2 p){ p = (floor(p / (px * 0.5) + 0.01) + 0.5) * px * 0.5; float z = lz(p);   // read depth at exact texel centres, or grazing walls band
        return vec3((p * 2.0 - 1.0) * proj * z, -z); }
      void main(){ vec3 c = P(v); if (-c.z > 160.0) { gl_FragColor = vec4(1.0); return; }
        vec3 r = P(v + vec2(px.x, 0)), l = P(v - vec2(px.x, 0)), u = P(v + vec2(0, px.y)), d = P(v - vec2(0, px.y));
        vec3 dx = abs(r.z - c.z) < abs(l.z - c.z) ? r - c : c - l, dy = abs(u.z - c.z) < abs(d.z - c.z) ? u - c : c - d; vec3 n = normalize(cross(dx, dy));
        float a0 = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) * 6.2831, s = 0.0, s2 = 0.0;
        for (int i = 0; i < 14; i++) { float f = (float(i) + 0.5) / 14.0, a = a0 + float(i) * 2.39996; float R = 1.5 * f; vec2 o = vec2(cos(a), sin(a)) * R / (proj * 2.0 * -c.z); vec3 q = P(v + o) - c; float dd = dot(q, q), h = dot(q, n) / sqrt(dd + 1e-5); s += max(0.0, h - 0.07) * smoothstep(3.4, 0.2, dd); }
        gl_FragColor = vec4(clamp(1.0 - s / 14.0 * 2.1, 0.0, 1.0), 0.0, 0.0, 1.0); }`, { tD, nf, px, proj });
    const blur = sm(Z + 'uniform sampler2D tA; uniform vec2 dir; void main(){ float z = lz(v), s = 0.0, w = 0.0; for (int i = -3; i <= 3; i++){ vec2 p = v + dir * float(i); float k = exp(-abs(lz(p) - z) * 6.0 / (0.3 + z * 0.06)); s += texture2D(tA, p).x * k; w += k; } gl_FragColor = vec4(s / w, 0.0, 0.0, 1.0); }', { tD, nf, tA: { value: null }, dir: { value: new THREE.Vector2() } });
    // light shafts: walk each view ray through the room and add up the sun (and a little lamp glow) caught by dust in the air
    const shafts = rad && sm(Z + `uniform sampler2D tS; uniform highp sampler3D gVol; uniform mat4 iv, sm_; uniform vec3 eye, sunC, sunD; uniform vec2 proj; uniform float haze;
      #include <packing>
      void main(){ float z = min(lz(v), 95.0); vec3 vd = vec3((v * 2.0 - 1.0) * proj, -1.0); vec3 w = (iv * vec4(vd, 0.0)).xyz; float len = length(w) * z; vec3 rd = normalize(w), lo = vec3(-12.0, -3.0, 0.4), hi = vec3(114.6, 12.6, 66.0); vec3 t0 = (lo - eye) / (rd + 1e-6), t1 = (hi - eye) / (rd + 1e-6), a = min(t0, t1), b = max(t0, t1); float s0 = max(max(a.x, max(a.y, a.z)), 0.0), s1 = min(min(b.x, min(b.y, b.z)), len); if (s1 <= s0) { gl_FragColor = vec4(0.0); return; }
        float j = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))), st = (s1 - s0) / 28.0, sun = 0.0; vec3 amb = vec3(0.0); for (int i = 0; i < 28; i++) { vec3 p = eye + rd * (s0 + (float(i) + j) * st); vec4 q = sm_ * vec4(p, 1.0); vec2 h = abs(q.xy - 0.5); if (max(h.x, h.y) < 0.5) sun += step(q.z - 0.0006, unpackRGBAToDepth(texture2D(tS, q.xy))); if ((i & 3) == 0) { vec4 c = texture(gVol, (p - vec3(-12.0, -2.7, 0.0)) / vec3(128.0, 15.0, 68.0)); amb += min(c.rgb / c.a, vec3(4.0)) * step(0.5, c.a) * 4.0; } }
        float m = dot(rd, sunD), g = 0.62, ph = (1.0 - g * g) / pow(1.0 + g * g - 2.0 * g * m, 1.5) * 0.7 + 0.45; gl_FragColor = vec4((sunC * sun * ph + amb * 0.55) * st * haze, 1.0); }`, { tD, nf, proj, tS: { value: null }, gVol: rad.U.gVol, iv: { value: new THREE.Matrix4() }, sm_: { value: sun.shadow.matrix }, eye: { value: new THREE.Vector3() }, sunC: { value: new THREE.Vector3() }, sunD: { value: new THREE.Vector3() }, haze: { value: 0 } });
    const ltBlur = rad && sm(Z + 'uniform sampler2D tA; uniform vec2 dir; void main(){ float z = lz(v), w = 0.0; vec3 s = vec3(0.0); for (int i = -4; i <= 4; i++){ vec2 p = v + dir * float(i); float k = exp(-abs(lz(p) - z) * 3.0 / (0.6 + z * 0.12)) * exp(-float(i * i) * 0.07); s += texture2D(tA, p).rgb * k; w += k; } gl_FragColor = vec4(s / w, 1.0); }', { tD, nf, tA: { value: null }, dir: { value: new THREE.Vector2() } });
    // bloom: a real lens spreads a little of everything, so there is no hard threshold, only a cap on the very brightest points
    const pre = sm('uniform sampler2D tC, tL; uniform vec2 px; uniform float ex, lk; vec3 g(vec2 o){ vec3 c = max(texture2D(tC, v + o * px).rgb, 0.0); return c / (1.0 + max(c.r, max(c.g, c.b)) * ex * 0.12); } void main(){ vec3 c = (g(vec2(-1, -1)) + g(vec2(1, -1)) + g(vec2(-1, 1)) + g(vec2(1, 1))) * 0.25; float l = max(c.r, max(c.g, c.b)) * ex; gl_FragColor = vec4(c * mix(0.06, 1.0, smoothstep(0.8, 2.6, l)), 1.0); }', { tC: { value: null }, tL: { value: null }, px, ex: { value: 1 }, lk: { value: 0 } });
    const gs = sm('uniform sampler2D tC; uniform vec2 dir; void main(){ vec3 s = texture2D(tC, v).rgb * 0.227; s += (texture2D(tC, v + dir * 1.385).rgb + texture2D(tC, v - dir * 1.385).rgb) * 0.316; s += (texture2D(tC, v + dir * 3.231).rgb + texture2D(tC, v - dir * 3.231).rgb) * 0.0703; gl_FragColor = vec4(s, 1.0); }', { tC: { value: null }, dir: { value: new THREE.Vector2() } });
    const fin = sm(`uniform sampler2D tC, tA, tL, b0, b1, b2, b3, b4; uniform float ex, aoK, lk, asp;
      vec3 rrt(vec3 v){ vec3 a = v * (v + 0.0245786) - 0.000090537, b = v * (0.983729 * v + 0.4329510) + 0.238081; return a / b; }
      vec3 aces(vec3 c){ const mat3 I = mat3(vec3(0.59719, 0.07600, 0.02840), vec3(0.35458, 0.90834, 0.13383), vec3(0.04823, 0.01566, 0.83777)), O = mat3(vec3(1.60475, -0.10208, -0.00327), vec3(-0.53108, 1.10813, -0.07276), vec3(-0.07367, -0.00605, 1.07602)); return clamp(O * rrt(I * c), 0.0, 1.0); }
      void main(){ vec2 q = v - 0.5; float r2 = dot(q * vec2(asp, 1.0), q * vec2(asp, 1.0)); vec3 c = texture2D(tC, v).rgb;
        float a = mix(1.0, texture2D(tA, v).x, aoK); float l = max(c.r, max(c.g, c.b)) * ex; a = mix(a, 1.0, smoothstep(1.2, 3.0, l)); c *= mix(vec3(a), vec3(1.0), (1.0 - a) * vec3(0.16, 0.10, 0.06)); if (lk > 0.5) c += texture2D(tL, v).rgb;
        c += texture2D(b0, v).rgb * 0.050 + texture2D(b1, v).rgb * 0.045 + texture2D(b2, v).rgb * 0.042 + texture2D(b3, v).rgb * 0.040 + texture2D(b4, v).rgb * 0.036;
        c *= 1.0 - smoothstep(0.1, 1.3, r2) * 0.42; c = aces(c * ex / 0.6); c = mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c)); float g = dot(c, vec3(0.3, 0.59, 0.11)); c = mix(vec3(g), c, 1.06); gl_FragColor = vec4(c, g); }`, { tC: { value: main.texture }, tA: { value: aoA.texture }, tL: { value: ltA.texture }, b0: { value: bl[0][0].texture }, b1: { value: bl[1][0].texture }, b2: { value: bl[2][0].texture }, b3: { value: bl[3][0].texture }, b4: { value: bl[4][0].texture }, ex: { value: 1 }, aoK: { value: 1 }, lk: { value: 0 }, asp: { value: 1 } });
    // smooth the stair-steps multisampling leaves on very bright edges, then add fine grain and any fade between lighting states
    const aa = sm(`uniform sampler2D tC, tO; uniform vec2 px; uniform float fade, seed; float hs(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233)) + seed) * 43758.5453); }
      void main(){ vec4 m = texture2D(tC, v); float nw = texture2D(tC, v + vec2(-1, -1) * px).a, ne = texture2D(tC, v + vec2(1, -1) * px).a, sw = texture2D(tC, v + vec2(-1, 1) * px).a, se = texture2D(tC, v + vec2(1, 1) * px).a, lo = min(m.a, min(min(nw, ne), min(sw, se))), hi = max(m.a, max(max(nw, ne), max(sw, se))); vec3 c = m.rgb;
        if (hi - lo > max(0.05, hi * 0.12)) { vec2 d = vec2(-((nw + ne) - (sw + se)), (nw + sw) - (ne + se)); float r = max((nw + ne + sw + se) * 0.03, 0.0078), k = 1.0 / (min(abs(d.x), abs(d.y)) + r); d = clamp(d * k, -8.0, 8.0) * px; vec4 A = 0.5 * (texture2D(tC, v + d * (1.0 / 3.0 - 0.5)) + texture2D(tC, v + d * (2.0 / 3.0 - 0.5))), B = A * 0.5 + 0.25 * (texture2D(tC, v - d * 0.5) + texture2D(tC, v + d * 0.5)); c = B.a < lo || B.a > hi ? A.rgb : B.rgb; }
        c += (hs(gl_FragCoord.xy) + hs(gl_FragCoord.yx + 7.0) - 1.0) * mix(0.014, 0.005, m.a); if (fade > 0.001) c = mix(c, texture2D(tO, v).rgb, fade); gl_FragColor = vec4(c, 1.0); }`, { tC: { value: null }, tO: { value: old.texture }, px: { value: new THREE.Vector2() }, fade: { value: 0 }, seed: { value: 0 } });
    const pass = (m, t) => { quad.material = m; renderer.setRenderTarget(t); renderer.render(qs, qc); };
    post = { ao: true, floor: true, shafts: true, fade: 0,
      size: (w, h) => { main.setSize(w, h); const w2 = w >> 1, h2 = h >> 1; aoA.setSize(w2, h2); aoB.setSize(w2, h2); ltA.setSize(w2, h2); ltB.setSize(w2, h2); old.setSize(w, h); ldr.setSize(w, h); aa.uniforms.px.value.set(1 / w, 1 / h); aa.uniforms.tC.value = ldr.texture; bl.forEach((p, i) => p.forEach(t => t.setSize(Math.max(2, w >> (i + 2)), Math.max(2, h >> (i + 2))))); post.w = w; post.h = h; },
      // keep the finished picture so the next lighting state can fade in over it
      hold: () => { if (post.w) { aa.uniforms.fade.value = 0; pass(aa, old); renderer.setRenderTarget(null); post.fade = 1; } },
      render: () => {
        const tm = renderer.toneMapping, info = renderer.info; renderer.toneMapping = THREE.NoToneMapping; renderer.setRenderTarget(main); renderer.render(scene, camera); post.calls = info.render.calls; post.tris = info.render.triangles;
        const sh = renderer.shadowMap.enabled; if (post.ao) { px.value.set(2 / post.w, 2 / post.h); const t = Math.tan(camera.fov * Math.PI / 360); proj.value.set(t * camera.aspect, t); pass(ao, aoA); blur.uniforms.tA.value = aoA.texture; blur.uniforms.dir.value.set(2 / post.w, 0); pass(blur, aoB); blur.uniforms.tA.value = aoB.texture; blur.uniforms.dir.value.set(0, 2 / post.h); pass(blur, aoA); }
        const lt = rad && post.shafts && post.inside && sun.shadow.map; if (lt) { const u = shafts.uniforms, t = Math.tan(camera.fov * Math.PI / 360); proj.value.set(t * camera.aspect, t); u.tS.value = sun.shadow.map.texture; u.iv.value.copy(camera.matrixWorld); u.eye.value.copy(camera.position); u.sunC.value.set(sun.color.r, sun.color.g, sun.color.b).multiplyScalar(sun.intensity); u.sunD.value.subVectors(sun.position, sun.target.position).normalize(); u.haze.value = rad.TIMES[rad.time].haze; pass(shafts, ltA); ltBlur.uniforms.tA.value = ltA.texture; ltBlur.uniforms.dir.value.set(2 / post.w, 0); pass(ltBlur, ltB); ltBlur.uniforms.tA.value = ltB.texture; ltBlur.uniforms.dir.value.set(0, 2 / post.h); pass(ltBlur, ltA); }
        const F = fin.uniforms; F.lk.value = lt ? 1 : 0; aa.uniforms.fade.value = post.fade * post.fade * (3 - 2 * post.fade); F.asp.value = post.w / post.h; aa.uniforms.seed.value = (aa.uniforms.seed.value + 0.37) % 6; pre.uniforms.ex.value = renderer.toneMappingExposure; px.value.set(2 / post.w, 2 / post.h);
        fin.uniforms.aoK.value = post.ao ? (rad ? 0.8 : 1) : 0; pre.uniforms.tC.value = main.texture; pass(pre, bl[0][0]);
        bl.forEach((p, i) => { const W = post.w >> (i + 2), H = post.h >> (i + 2); gs.uniforms.tC.value = i ? bl[i - 1][0].texture : p[0].texture; if (i) { gs.uniforms.dir.value.set(1.4 / W, 0); } else gs.uniforms.dir.value.set(1.4 / W, 0); pass(gs, p[1]); gs.uniforms.tC.value = p[1].texture; gs.uniforms.dir.value.set(0, 1.4 / H); pass(gs, p[0]); });
        fin.uniforms.ex.value = renderer.toneMappingExposure; pass(fin, ldr); pass(aa, null); renderer.toneMapping = tm; } };
  }
  // ---------- working mirrors: the scene is drawn a second time from behind the glass, only for the nearest mirror in view ----------
  const mirrors = []; let mirRT = null; const mc = new THREE.PerspectiveCamera(), V = () => new THREE.Vector3(), mN = V(), mP = V(), mT = V(), mU = V(), pl = new THREE.Plane(), q4 = new THREE.Vector4(), c4 = new THREE.Vector4(), fr = new THREE.Frustum(), pv = new THREE.Matrix4(), ball = new THREE.Sphere();
  const addMirror = mesh => { mesh.userData.plain = mesh.material; mirrors.push(mesh); return mesh; };
  const mirrorMat = new THREE.ShaderMaterial({ uniforms: { t: { value: null }, M: { value: new THREE.Matrix4() } }, vertexShader: 'uniform mat4 M; varying vec4 p; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); p = M * w; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: 'uniform highp sampler2D t; varying vec4 p; void main(){ gl_FragColor = vec4(texture2DProj(t, p).rgb * vec3(0.93, 0.95, 0.945), 1.0);\n#include <tonemapping_fragment>\n#include <encodings_fragment>\n}' });
  // puts the camera mc where the eye would be behind a mirror at point mP facing mN; M takes a world position to the mirrored picture
  const behind = (mP, mN, M) => { const eye = camera.position;
    const flip = v => v.addScaledVector(mN, -2 * v.dot(mN));
    mc.position.copy(flip(mT.subVectors(eye, mP))).add(mP); const f = flip(V().set(0, 0, -1).transformDirection(camera.matrixWorld)); mc.up.copy(flip(mU.set(0, 1, 0).transformDirection(camera.matrixWorld))); mc.lookAt(f.add(mc.position)); mc.updateMatrixWorld(); mc.matrixWorldInverse.copy(mc.matrixWorld).invert(); mc.near = camera.near; mc.far = camera.far; mc.projectionMatrix.copy(camera.projectionMatrix);
    M.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(mc.projectionMatrix).multiply(mc.matrixWorldInverse);
    // clip everything behind the glass by bending the near plane onto it
    pl.setFromNormalAndCoplanarPoint(mN, mP).applyMatrix4(mc.matrixWorldInverse); c4.set(pl.normal.x, pl.normal.y, pl.normal.z, pl.constant - 0.01); const e = mc.projectionMatrix.elements; q4.set((Math.sign(c4.x) + e[8]) / e[0], (Math.sign(c4.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14]); c4.multiplyScalar(2 / c4.dot(q4)); e[2] = c4.x; e[6] = c4.y; e[10] = c4.z + 1; e[14] = c4.w; mc.projectionMatrixInverse.copy(mc.projectionMatrix).invert(); };
  const drawMirror = () => { if (!mirrors.length || !gl2) return; camera.updateMatrixWorld(); fr.setFromProjectionMatrix(pv.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)); const eye = camera.position; let best = null, bd = 16;
    mirrors.forEach(m => { m.material = m.userData.plain; mP.setFromMatrixPosition(m.matrixWorld); const d = mP.distanceTo(eye); if (d >= bd) return; mN.set(0, 0, 1).transformDirection(m.matrixWorld); if (mT.subVectors(eye, mP).dot(mN) < 0.05) return; ball.set(mP, 1.5); if (!fr.intersectsSphere(ball)) return; bd = d; best = m; });
    if (!best) return; if (!mirRT) { mirRT = new THREE.WebGLRenderTarget(1024, 1024, { type: THREE.HalfFloatType, format: THREE.RGBAFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }); mirrorMat.uniforms.t.value = mirRT.texture; }
    mP.setFromMatrixPosition(best.matrixWorld); mN.set(0, 0, 1).transformDirection(best.matrixWorld); behind(mP, mN, mirrorMat.uniforms.M.value);
    best.visible = false; const tm = renderer.toneMapping; renderer.toneMapping = THREE.NoToneMapping; renderer.setRenderTarget(mirRT); renderer.render(scene, mc); renderer.setRenderTarget(null); renderer.toneMapping = tm; best.visible = true; best.material = mirrorMat; };
  // polished floors: the room drawn once more from below the floor line at half size; mip levels give the blur, alpha carries the height of what is reflected
  let flRT = null, flMat = new THREE.Matrix4(); const up3 = new THREE.Vector3(0, 1, 0), zero = new THREE.Vector3(0, 0, 0);
  const drawFloor = on => { const U = rad.U; U.gPlaneS.value.w = 0; if (!on || touch || !stage.floorView) return; camera.updateMatrixWorld(); const pr = renderer.getPixelRatio(), W = Math.max(2, Math.round(renderer.domElement.width / 2)), H = Math.max(2, Math.round(renderer.domElement.height / 2));
    if (!flRT) flRT = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, format: THREE.RGBAFormat, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: true }); else if (flRT.width !== W || flRT.height !== H) flRT.setSize(W, H);
    behind(zero, up3, flMat); U.gPlaneM.value.copy(flMat); U.gPlane.value = null; U.gMode.value.y = 1; const tm = renderer.toneMapping; renderer.toneMapping = THREE.NoToneMapping; renderer.setRenderTarget(flRT); renderer.render(scene, mc); renderer.setRenderTarget(null); renderer.toneMapping = tm; U.gMode.value.y = 0; U.gPlane.value = flRT.texture; U.gPlaneS.value.set(W, H, H / (2 * Math.tan(camera.fov * Math.PI / 360)), 1); };
  // what a time of day does to everything that is not baked: sky, haze, outdoor light and the lamps you can see
  const world = (t, lamps) => { const u = sky.material.uniforms, s = suns[t.sun]; u.sun.value.set(...s.dir); u.lo.value.set(...t.sky[0]); u.hi.value.set(...t.sky[1]); u.cl.value.set(...t.sky[2]); u.glow.value.set(...(t.sun ? [1.5, 0.62, 0.22] : t.stars ? [0.05, 0.06, 0.09] : [1, 0.9, 0.7])); u.k.value.set(1, t.stars, t.sun); scene.fog.color.copy(lin(t.fog)); hemi.color.copy(lin(t.hemi[0])); hemi.groundColor.copy(lin(t.hemi[1])); hemi.intensity = t.hemi[2]; stage.glow.forEach(([m, k]) => { m.emissiveIntensity = lamps ? k : 0; }); porch.forEach(p => { p.intensity = !lamps ? 0 : t.stars ? 0.5 : t.sun ? 0.16 : 0; }); };
  // the eye: brightness settles on the room you are in instead of being fixed for the whole building
  const fwd = new THREE.Vector3(); let seen = 0; const eye = (dt, overview) => { if (!rad) return false; const t = rad.TIMES[rad.time]; camera.getWorldDirection(fwd); const l = overview ? -1 : rad.around(camera.position, fwd), dark = rad.time === 'night' && !rad.lamps; if (post) post.inside = l >= 0; const to = overview ? t.out * (t.stars ? 0.3 : 0.92) : l < 0 ? t.out : Math.min(dark ? 17 : 5.5, 0.80 / Math.pow(l + 0.004, 0.78)); seen = seen ? seen * Math.exp(Math.log(to / seen) * Math.min(1, dt * 2.6)) : to; renderer.toneMappingExposure = seen; rad.U.gLit.value = Math.min(1, Math.pow(2.6 / seen, 0.85)); let busy = Math.abs(to / seen - 1) > 0.01; if (post && post.fade > 0) { post.fade = Math.max(0, post.fade - dt / 0.9); busy = true; } return busy; };
  const setSize = (w, h) => { renderer.setSize(w, h, false); if (post) { const pr = renderer.getPixelRatio(); post.size(Math.floor(w * pr), Math.floor(h * pr)); } };
  const render = () => { const inside = rad && stage.walking && camera.position.y > 0.3 && camera.position.x > -13 && camera.position.x < 126; if (rad) drawFloor(false); drawMirror(); if (rad) drawFloor(inside && (!post || post.floor)); post ? post.render() : renderer.render(scene, camera); };
  const stage = { renderer, scene, camera, sun, suns, aniso, outdoorEnv, captureInterior, addMirror, setSize, render, post, touch, lin, rad, world, eye, glow: [], walking: true, floorView: true, settle: () => { seen = 0; } };
  return stage;
};
