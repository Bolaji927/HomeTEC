/* Renderer, daylight rig, sky, captured interior reflections, and the post chain (ambient occlusion, bloom, filmic grade). */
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
  const sky = new THREE.Mesh(new THREE.SphereGeometry(900, 48, 24), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { sun: { value: new THREE.Vector3(0.2, 0.86, 0.3).normalize() } },
    vertexShader: 'varying vec3 d; void main(){ d = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `varying vec3 d; uniform vec3 sun; float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); } float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), f.x), f.y); } float fb(vec2 p){ float s = 0.0, a = 0.5; for (int i = 0; i < 5; i++){ s += a*n(p); p = p*2.03 + 17.0; a *= 0.5; } return s; }
      void main(){ vec3 v = normalize(d); float e = max(v.y, 0.0); vec3 c = mix(vec3(0.60, 0.74, 0.86), vec3(0.10, 0.27, 0.58), pow(e, 0.55)); if (v.y > 0.01){ vec2 p = v.xz / (v.y + 0.16) * 1.5; float k = smoothstep(0.50, 0.78, fb(p + 3.1)); float lit = 0.80 + 0.32 * fb(p * 1.7 + 9.0); c = mix(c, vec3(1.02, 1.01, 0.99) * lit, k * smoothstep(0.01, 0.2, v.y) * 0.92); } c += vec3(1.0, 0.9, 0.7) * pow(max(dot(v, sun), 0.0), 420.0) * 3.0; c = mix(c, vec3(0.55, 0.68, 0.80), smoothstep(0.02, -0.02, v.y)); gl_FragColor = vec4(c, 1.0);
#include <tonemapping_fragment>

#include <encodings_fragment>
}` }));
  sky.position.set(50, -3, 30); sky.renderOrder = -10; scene.add(sky);

  // studio-style environment for outdoor surfaces, replaced indoors by a capture of the building itself
  const pm = new THREE.PMREMGenerator(renderer);
  { const e = document.createElement('canvas'); e.width = 256; e.height = 128; const g = e.getContext('2d'), gr = g.createLinearGradient(0, 0, 0, 128); [[0, '#6d9fcf'], [0.38, '#cfe0ee'], [0.5, '#f1ece0'], [0.54, '#a49c8d'], [1, '#6e675b']].forEach(([t, c]) => gr.addColorStop(t, c)); g.fillStyle = gr; g.fillRect(0, 0, 256, 128); const t = new THREE.CanvasTexture(e); t.mapping = THREE.EquirectangularReflectionMapping; t.encoding = THREE.sRGBEncoding; scene.environment = pm.fromEquirectangular(t).texture; t.dispose(); }
  const outdoorEnv = scene.environment;
  const captureInterior = (x, y, z) => { const rt = new THREE.WebGLCubeRenderTarget(256, { type: THREE.HalfFloatType, format: THREE.RGBAFormat, generateMipmaps: false }), cc = new THREE.CubeCamera(0.3, 400, rt), tm = renderer.toneMapping; renderer.toneMapping = THREE.NoToneMapping; cc.position.set(x, y, z); scene.add(cc); cc.update(renderer, scene); scene.remove(cc); scene.environment = pm.fromCubemap(rt.texture).texture; rt.dispose(); renderer.toneMapping = tm; };

  // daylight: warm late-morning sun through the storefront and the three A130 skylights, cool sky bounce, warm interior fill
  scene.add(new THREE.HemisphereLight(lin(0xf2f6ff), lin(0xb9a486), 0.42));
  const sun = new THREE.DirectionalLight(lin(0xffe9cb), 2.5); sun.position.set(82, 142, 76); sun.target.position.set(55, 0, 33); sun.castShadow = true;
  sun.shadow.mapSize.set(touch ? 2048 : 4096, touch ? 2048 : 4096); Object.assign(sun.shadow.camera, { left: -92, right: 84, top: 56, bottom: -56, near: 40, far: 260 }); sun.shadow.bias = -0.0003; sun.shadow.normalBias = 0.05; scene.add(sun, sun.target);
  const fill = new THREE.DirectionalLight(lin(0xcfe2ff), 0.22); fill.position.set(-60, 55, -55); scene.add(fill);
  [[26.88, 8.6, 15.8, 0xeaf4ff, 0.7, 26], [58.98, 10.6, 13, 0xeaf4ff, 0.8, 34], [90.9, 8.4, 15.9, 0xeaf4ff, 0.75, 30], [42, 7.9, 33, 0xffeed6, 0.62, 40], [72, 7.9, 33, 0xffeed6, 0.62, 40], [103, 8, 26, 0xffeed6, 0.5, 34], [48, 8, 55, 0xfff1dd, 0.62, 34], [88, 8, 55, 0xfff1dd, 0.66, 38], [12, 8, 36, 0xfff1dd, 0.62, 38], [-4, 8, 21, 0xffeed6, 0.55, 26]]
    .forEach(([x, y, z, c, i, d]) => { const p = new THREE.PointLight(lin(c), i, d, 1.5); p.position.set(x, y, z); scene.add(p); });

  // ---------- post ----------
  const wantPost = gl2 && !touch && !/[?&]post=0/.test(location.search); let post = null;
  if (wantPost) {
    const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)), qs = new THREE.Scene(), qc = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); quad.frustumCulled = false; qs.add(quad);
    const VS = 'varying vec2 v; void main(){ v = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
    // samplers default to lowp, which some OpenGL drivers really run at 16 bits: depth read that way turns into diagonal bands on every wall
    const sm = (fs, u) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: 'precision highp sampler2D;\nvarying vec2 v;\n' + fs, uniforms: u, depthTest: false, depthWrite: false, toneMapped: false });
    const opt = t => ({ type: t, format: THREE.RGBAFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false, stencilBuffer: false });
    const main = new THREE.WebGLMultisampleRenderTarget(4, 4, { type: THREE.HalfFloatType, format: THREE.RGBAFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, stencilBuffer: false }); main.samples = 4; main.depthTexture = new THREE.DepthTexture(4, 4, THREE.UnsignedIntType);
    const aoA = new THREE.WebGLRenderTarget(4, 4, opt(THREE.UnsignedByteType)), aoB = aoA.clone(), bl = [0, 1, 2].map(() => [new THREE.WebGLRenderTarget(4, 4, opt(THREE.HalfFloatType)), new THREE.WebGLRenderTarget(4, 4, opt(THREE.HalfFloatType))]);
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
    const pre = sm('uniform sampler2D tC; void main(){ vec3 c = min(texture2D(tC, v).rgb, vec3(6.0)); float l = max(c.r, max(c.g, c.b)); gl_FragColor = vec4(c * smoothstep(1.0, 2.2, l), 1.0); }', { tC: { value: null } });
    const gs = sm('uniform sampler2D tC; uniform vec2 dir; void main(){ vec3 s = texture2D(tC, v).rgb * 0.227; s += (texture2D(tC, v + dir * 1.385).rgb + texture2D(tC, v - dir * 1.385).rgb) * 0.316; s += (texture2D(tC, v + dir * 3.231).rgb + texture2D(tC, v - dir * 3.231).rgb) * 0.0703; gl_FragColor = vec4(s, 1.0); }', { tC: { value: null }, dir: { value: new THREE.Vector2() } });
    const fin = sm(`uniform sampler2D tC, tA, b0, b1, b2; uniform float ex, aoK;
      vec3 rrt(vec3 v){ vec3 a = v * (v + 0.0245786) - 0.000090537, b = v * (0.983729 * v + 0.4329510) + 0.238081; return a / b; }
      vec3 aces(vec3 c){ const mat3 I = mat3(vec3(0.59719, 0.07600, 0.02840), vec3(0.35458, 0.90834, 0.13383), vec3(0.04823, 0.01566, 0.83777)), O = mat3(vec3(1.60475, -0.10208, -0.00327), vec3(-0.53108, 1.10813, -0.07276), vec3(-0.07367, -0.00605, 1.07602)); return clamp(O * rrt(I * c), 0.0, 1.0); }
      void main(){ vec3 c = texture2D(tC, v).rgb; float a = mix(1.0, texture2D(tA, v).x, aoK); float l = max(c.r, max(c.g, c.b)); a = mix(a, 1.0, smoothstep(0.9, 1.8, l)); c *= mix(vec3(a), vec3(1.0), (1.0 - a) * vec3(0.16, 0.10, 0.06)); c += (texture2D(b0, v).rgb * 0.10 + texture2D(b1, v).rgb * 0.08 + texture2D(b2, v).rgb * 0.07);
        c = aces(c * ex / 0.6); vec2 q = v - 0.5; c *= 1.0 - dot(q, q) * 0.22; c = mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c)); float g = dot(c, vec3(0.3, 0.59, 0.11)); c = mix(vec3(g), c, 1.08);
        c += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) / 255.0; gl_FragColor = vec4(c, 1.0); }`, { tC: { value: main.texture }, tA: { value: aoA.texture }, b0: { value: bl[0][0].texture }, b1: { value: bl[1][0].texture }, b2: { value: bl[2][0].texture }, ex: { value: 1 }, aoK: { value: 1 } });
    const pass = (m, t) => { quad.material = m; renderer.setRenderTarget(t); renderer.render(qs, qc); };
    post = { ao: true,
      size: (w, h) => { main.setSize(w, h); const w2 = w >> 1, h2 = h >> 1; aoA.setSize(w2, h2); aoB.setSize(w2, h2); bl.forEach((p, i) => p.forEach(t => t.setSize(Math.max(2, w >> (i + 2)), Math.max(2, h >> (i + 2))))); post.w = w; post.h = h; },
      render: () => {
        const tm = renderer.toneMapping, info = renderer.info; renderer.toneMapping = THREE.NoToneMapping; renderer.setRenderTarget(main); renderer.render(scene, camera); post.calls = info.render.calls; post.tris = info.render.triangles;
        const sh = renderer.shadowMap.enabled; if (post.ao) { px.value.set(2 / post.w, 2 / post.h); const t = Math.tan(camera.fov * Math.PI / 360); proj.value.set(t * camera.aspect, t); pass(ao, aoA); blur.uniforms.tA.value = aoA.texture; blur.uniforms.dir.value.set(2 / post.w, 0); pass(blur, aoB); blur.uniforms.tA.value = aoB.texture; blur.uniforms.dir.value.set(0, 2 / post.h); pass(blur, aoA); }
        fin.uniforms.aoK.value = post.ao ? 1 : 0; pre.uniforms.tC.value = main.texture; pass(pre, bl[0][0]);
        bl.forEach((p, i) => { const W = post.w >> (i + 2), H = post.h >> (i + 2); gs.uniforms.tC.value = i ? bl[i - 1][0].texture : p[0].texture; if (i) { gs.uniforms.dir.value.set(1.4 / W, 0); } else gs.uniforms.dir.value.set(1.4 / W, 0); pass(gs, p[1]); gs.uniforms.tC.value = p[1].texture; gs.uniforms.dir.value.set(0, 1.4 / H); pass(gs, p[0]); });
        fin.uniforms.ex.value = renderer.toneMappingExposure; pass(fin, null); renderer.toneMapping = tm; } };
  }
  // ---------- working mirrors: the scene is drawn a second time from behind the glass, only for the nearest mirror in view ----------
  const mirrors = []; let mirRT = null; const mc = new THREE.PerspectiveCamera(), V = () => new THREE.Vector3(), mN = V(), mP = V(), mT = V(), mU = V(), pl = new THREE.Plane(), q4 = new THREE.Vector4(), c4 = new THREE.Vector4(), fr = new THREE.Frustum(), pv = new THREE.Matrix4(), ball = new THREE.Sphere();
  const addMirror = mesh => { mesh.userData.plain = mesh.material; mirrors.push(mesh); return mesh; };
  const mirrorMat = new THREE.ShaderMaterial({ uniforms: { t: { value: null }, M: { value: new THREE.Matrix4() } }, vertexShader: 'uniform mat4 M; varying vec4 p; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); p = M * w; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: 'uniform highp sampler2D t; varying vec4 p; void main(){ gl_FragColor = vec4(texture2DProj(t, p).rgb * vec3(0.93, 0.95, 0.945), 1.0);\n#include <tonemapping_fragment>\n#include <encodings_fragment>\n}' });
  const drawMirror = () => { if (!mirrors.length || !gl2) return; camera.updateMatrixWorld(); fr.setFromProjectionMatrix(pv.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)); const eye = camera.position; let best = null, bd = 16;
    mirrors.forEach(m => { m.material = m.userData.plain; mP.setFromMatrixPosition(m.matrixWorld); const d = mP.distanceTo(eye); if (d >= bd) return; mN.set(0, 0, 1).transformDirection(m.matrixWorld); if (mT.subVectors(eye, mP).dot(mN) < 0.05) return; ball.set(mP, 1.5); if (!fr.intersectsSphere(ball)) return; bd = d; best = m; });
    if (!best) return; if (!mirRT) { mirRT = new THREE.WebGLRenderTarget(1024, 1024, { type: THREE.HalfFloatType, format: THREE.RGBAFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }); mirrorMat.uniforms.t.value = mirRT.texture; }
    mP.setFromMatrixPosition(best.matrixWorld); mN.set(0, 0, 1).transformDirection(best.matrixWorld); const flip = v => v.addScaledVector(mN, -2 * v.dot(mN));
    mc.position.copy(flip(mT.subVectors(eye, mP))).add(mP); const f = flip(V().set(0, 0, -1).transformDirection(camera.matrixWorld)); mc.up.copy(flip(mU.set(0, 1, 0).transformDirection(camera.matrixWorld))); mc.lookAt(f.add(mc.position)); mc.updateMatrixWorld(); mc.matrixWorldInverse.copy(mc.matrixWorld).invert(); mc.near = camera.near; mc.far = camera.far; mc.projectionMatrix.copy(camera.projectionMatrix);
    mirrorMat.uniforms.M.value.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(mc.projectionMatrix).multiply(mc.matrixWorldInverse);
    // clip everything behind the glass by bending the near plane onto it
    pl.setFromNormalAndCoplanarPoint(mN, mP).applyMatrix4(mc.matrixWorldInverse); c4.set(pl.normal.x, pl.normal.y, pl.normal.z, pl.constant - 0.01); const e = mc.projectionMatrix.elements; q4.set((Math.sign(c4.x) + e[8]) / e[0], (Math.sign(c4.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14]); c4.multiplyScalar(2 / c4.dot(q4)); e[2] = c4.x; e[6] = c4.y; e[10] = c4.z + 1; e[14] = c4.w; mc.projectionMatrixInverse.copy(mc.projectionMatrix).invert();
    best.visible = false; const tm = renderer.toneMapping; renderer.toneMapping = THREE.NoToneMapping; renderer.setRenderTarget(mirRT); renderer.render(scene, mc); renderer.setRenderTarget(null); renderer.toneMapping = tm; best.visible = true; best.material = mirrorMat; };
  const setSize = (w, h) => { renderer.setSize(w, h, false); if (post) { const pr = renderer.getPixelRatio(); post.size(Math.floor(w * pr), Math.floor(h * pr)); } };
  const render = () => { drawMirror(); post ? post.render() : renderer.render(scene, camera); };
  return { renderer, scene, camera, sun, aniso, outdoorEnv, captureInterior, addMirror, setSize, render, post, touch, lin };
};
