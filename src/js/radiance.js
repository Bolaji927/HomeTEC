/* Baked light and reflections. Blender's Cycles worked out the light on every wall, floor, ceiling and cabinet (the light page), and a 3D grid holds the light in
   the air for everything that can move. This file mixes the layers for the chosen time of day and feeds them, with one reflection probe per room, into every surface. */
window.HT = window.HT || {};
HT.createRadiance = ({ THREE, renderer, scene, sun, suns, touch, files }) => {
  let DATA = null;
  const NX = 256, NY = 20, NZ = 136, N = NX * NY * NZ, ORG = new THREE.Vector3(-12, -2.7, 0), SIZE = new THREE.Vector3(128, 15, 68), L = 4;
  const lum = (r, g, b) => r * 0.2126 + g * 0.7152 + b * 0.0722;

  // ---------- times of day: how strongly each baked layer counts (lamps, sky, midday sun, evening sun) and what the world outside looks like ----------
  const TIMES = {
    day: { sun: 0, power: 1, layers: [[0.2, 0.2, 0.2], [1.9, 1.9, 1.9], [1, 1, 1], [0, 0, 0]], hemi: [0xe6f0ff, 0xb3a68c, 0.55], env: 1.05, out: 0.56, haze: 0.0008, sky: [[0.56, 0.72, 0.88], [0.09, 0.25, 0.58], [1.02, 1.01, 0.99]], fog: 0xc3d6e4, stars: 0 },
    golden: { sun: 1, power: 1, layers: [[0.2, 0.2, 0.2], [1.15, 0.86, 0.78], [0, 0, 0], [1.15, 1.15, 1.15]], hemi: [0xffd9c0, 0x8f7a68, 0.36], env: 0.55, out: 0.5, haze: 0.0024, sky: [[1.10, 0.56, 0.27], [0.16, 0.24, 0.48], [1.25, 0.66, 0.42]], fog: 0xe0a985, stars: 0 },
    night: { sun: 0, power: 0.012, tint: [0.55, 0.72, 1.25], layers: [[0.2, 0.2, 0.2], [0.010, 0.014, 0.027], [0.006, 0.009, 0.018], [0, 0, 0]], hemi: [0x5d7399, 0x1c2027, 0.055], env: 0.035, out: 3.2, haze: 0.0009, sky: [[0.020, 0.028, 0.050], [0.004, 0.007, 0.018], [0.030, 0.036, 0.055]], fog: 0x1b2433, stars: 1 } };

  // ---------- unpacking ----------
  const bytes = async name => { const b = await files.picture(name), c = document.createElement('canvas'); c.width = b.width; c.height = b.height; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(b, 0, 0); b.close(); return g.getImageData(0, 0, c.width, c.height).data; };
  const four = [0, 1, 2, 3], loaded = {}, part = k => loaded[k] || (loaded[k] = bytes(k).catch(e => { delete loaded[k]; throw e; })), load = async (v, w = layersFor()) => { const a = await Promise.all([part(`vol_${v}_ok`), ...['vol', 'dir'].flatMap(k => four.map(l => w[l][0] ? part(`${k}_${v}${l}`) : null))]); return { valid: a[0], vol: a.slice(1, 5), dir: a.slice(5, 9) }; };   // only the layers this time of day uses
  const f32 = new Float32Array(1), u32 = new Uint32Array(f32.buffer), half = x => { if (!(x > 6.2e-5)) return 0; f32[0] = x; return ((u32[0] >> 13) - 0x1c000) & 0x7fff; };
  const at = new Uint32Array(N); { let i = 0; for (let z = 0; z < NZ; z++) for (let y = 0; y < NY; y++) for (let x = 0; x < NX; x++, i++) at[i] = ((Math.floor(y / 5) * NZ + z) * NX * 5 + (y % 5) * NX + x) * 4; }
  const sq = new Float32Array(256).map((_, i) => (i / 255) ** 2);
  const t3 = (data, type) => { const t = new THREE.DataTexture3D(data, NX, NY, NZ); t.format = THREE.RGBAFormat; t.type = type; t.minFilter = t.magFilter = THREE.LinearFilter; t.unpackAlignment = 1; t.needsUpdate = true; return t; };
  // one mixed set of textures for a time of day, lamp setting and furniture setting
  const mix = (src, w) => { const c = new Float32Array(N * 7), ok = src.valid;   // rgb, direction x brightness, valid
    for (let i = 0; i < N; i++) { const a = at[i], o = i * 7; let r = 0, g = 0, b = 0, dx = 0, dy = 0, dz = 0; for (let l = 0; l < L; l++) { const k = w[l], s = DATA.vol[l]; if (!k[0]) continue; const v = src.vol[l], d = src.dir[l], R = sq[v[a]] * s * k[0], G = sq[v[a + 1]] * s * k[1], B = sq[v[a + 2]] * s * k[2], y = lum(R, G, B) / 127.5; r += R; g += G; b += B; dx += (d[a] - 127.5) * y; dy += (d[a + 1] - 127.5) * y; dz += (d[a + 2] - 127.5) * y; } c[o] = r; c[o + 1] = g; c[o + 2] = b; c[o + 3] = dx; c[o + 4] = dy; c[o + 5] = dz; c[o + 6] = ok[a] > 127 ? 1 : 0; }
    // even out storage steps between neighbouring cells of the same room
    const V = new Uint16Array(N * 4), D = new Uint8Array(N * 4), P = new Float32Array(N * 3), st = [7, -7, NX * 7, -NX * 7, NX * NY * 7, -NX * NY * 7], s = new Float32Array(6);
    for (let i = 0; i < N; i++) { const o = i * 7, v = c[o + 6]; let n = 2; for (let k = 0; k < 6; k++) s[k] = c[o + k] * 2; if (v) for (let q = 0; q < 6; q++) { const p = o + st[q]; if (p >= 0 && p < c.length && c[p + 6]) { n++; for (let k = 0; k < 6; k++) s[k] += c[p + k]; } }
      const W = v ? 1 : 0.004, r = s[0] / n, g = s[1] / n, b = s[2] / n, y = Math.max(1e-6, lum(r, g, b)) * n, j = i * 4; P[i * 3] = r; P[i * 3 + 1] = g; P[i * 3 + 2] = b; V[j] = half(r * W); V[j + 1] = half(g * W); V[j + 2] = half(b * W); V[j + 3] = half(W); for (let k = 0; k < 3; k++) D[j + k] = Math.max(0, Math.min(255, s[3 + k] / y * W * 127.5 + 128)); D[j + 3] = 255; }
    return { vol: t3(V, THREE.HalfFloatType), dir: t3(D, THREE.UnsignedByteType), cpu: P, valid: c }; };

  // ---------- the light page: four pictures added up on the graphics card into one ----------
  let page = null, pageKey = ''; const pageMat = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, toneMapped: false, uniforms: { t0: { value: null }, t1: { value: null }, t2: { value: null }, t3: { value: null }, k: { value: four.map(() => new THREE.Vector3()) } }, vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: 'varying vec2 v; uniform sampler2D t0, t1, t2, t3; uniform vec3 k[4]; vec3 s(vec4 c){ return c.rgb * c.rgb; } void main(){ gl_FragColor = vec4(s(texture2D(t0, v)) * k[0] + s(texture2D(t1, v)) * k[1] + s(texture2D(t2, v)) * k[2] + s(texture2D(t3, v)) * k[3], 1.0); }' });
  const black = new THREE.DataTexture(new Uint8Array(4), 1, 1, THREE.RGBAFormat); black.needsUpdate = true;
  const target = q => new THREE.WebGLRenderTarget(DATA.w / q, DATA.h / q, { type: THREE.HalfFloatType, format: THREE.RGBAFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false, stencilBuffer: false, generateMipmaps: false });
  const into = (rt, sc, cam) => { const tm = renderer.toneMapping, ac = renderer.autoClear; renderer.toneMapping = THREE.NoToneMapping; renderer.autoClear = false; renderer.setRenderTarget(rt); renderer.render(sc, cam); renderer.setRenderTarget(null); renderer.toneMapping = tm; renderer.autoClear = ac; };
  const addUp = async (v, w, live, rt) => { const pics = await Promise.all(four.map(l => w[l][0] ? files.picture(`lm_${v}${l}`) : null)); if (!live()) { pics.forEach(b => b && b.close()); return false; }
    const ts = pics.map((b, l) => { pageMat.uniforms.k.value[l].fromArray(w[l]).multiplyScalar(DATA.scale[l]); if (!b) return pageMat.uniforms['t' + l].value = black; const t = new THREE.Texture(b); t.flipY = false; t.generateMipmaps = false; t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return pageMat.uniforms['t' + l].value = t; });
    quad.material = pageMat; into(rt(), qs, qc); ts.forEach((t, l) => { if (t !== black) t.dispose(); if (pics[l]) pics[l].close(); }); return true; };
  const drawPage = async (v, w, key, live) => { if (key === pageKey) return; if (await addUp(v, w, live, () => { if (!page) { page = target(touch ? 2 : 1); U.gPage.value = page.texture; } return page; })) { pageKey = key; done.clear(); } };

  // ---------- where a piece of furniture was hidden or moved away, the floor takes its light from the empty room, so no shadow stays behind ----------
  const MAXB = 64, away = new Map(), here = new Map(), done = new Set(); let clean = null, cleanKey = '', vac = Promise.resolve();   // boxes: id -> [x0, z0, x1, z1, height]
  const patchMat = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, toneMapped: false, transparent: true, side: THREE.DoubleSide, uniforms: { tC: { value: null }, size: { value: new THREE.Vector2(1, 1) }, a: { value: Array.from({ length: MAXB }, () => new THREE.Vector4()) }, ah: { value: new Float32Array(MAXB) }, h: { value: Array.from({ length: MAXB }, () => new THREE.Vector4()) }, na: { value: 0 }, nh: { value: 0 } },
    vertexShader: 'attribute vec2 lm; uniform vec2 size; varying vec3 p; varying vec2 v; void main(){ p = (modelMatrix * vec4(position, 1.0)).xyz; v = lm * 8191.875 / size; gl_Position = lm.x > 0.999 ? vec4(9.0, 9.0, 0.0, 1.0) : vec4(v * 2.0 - 1.0, 0.0, 1.0); }',
    fragmentShader: `uniform sampler2D tC; uniform vec4 a[${MAXB}], h[${MAXB}]; uniform float ah[${MAXB}]; uniform int na, nh; varying vec3 p; varying vec2 v; float far(vec4 b){ vec2 d = max(max(b.xy - p.xz, p.xz - b.zw), 0.0); return length(d); }
      void main(){ float w = 0.0; for (int i = 0; i < ${MAXB}; i++) { if (i >= na) break; w = max(w, (1.0 - smoothstep(0.3, 2.4, far(a[i]))) * (1.0 - smoothstep(ah[i], ah[i] + 1.5, p.y))); } for (int i = 0; i < ${MAXB}; i++) { if (i >= nh) break; w *= smoothstep(0.0, 1.1, far(h[i])); } if (w < 0.002) discard; gl_FragColor = vec4(texture2D(tC, v).rgb, w); }` });
  const patchPage = async () => { const key = pageKey, ids = [...away.keys()].filter(k => !done.has(k)); if (!page || !ids.length || variant === 2) return; const ck = [time, lamps].join();
    if (cleanKey !== ck) { if (!await addUp(2, layersFor(), () => key === pageKey, () => clean || (clean = target(touch ? 4 : 2)))) return; cleanKey = ck; } if (key !== pageKey) return;
    const list = ids.filter(k => away.has(k)).slice(0, MAXB).map(k => (done.add(k), away.get(k))), stay = [...here.values()].filter(b => list.some(q => b[0] < q[2] + 3 && b[2] > q[0] - 3 && b[1] < q[3] + 3 && b[3] > q[1] - 3)).slice(0, MAXB), u = patchMat.uniforms; u.tC.value = clean.texture; u.size.value.set(DATA.w, DATA.h); u.na.value = list.length; u.nh.value = stay.length; list.forEach((b, i) => { u.a.value[i].set(b[0], b[1], b[2], b[3]); u.ah.value[i] = b[4]; }); stay.forEach((b, i) => u.h.value[i].set(b[0], b[1], b[2], b[3]));
    const ps = new THREE.Scene(), bx = new THREE.Box3(); scene.traverse(o => { if (!o.isMesh || !o.userData.paged) return; bx.copy(o.geometry.boundingBox).applyMatrix4(o.matrixWorld); if (!list.some(b => bx.min.x < b[2] + 2.5 && bx.max.x > b[0] - 2.5 && bx.min.z < b[3] + 2.5 && bx.max.z > b[1] - 2.5 && bx.min.y < b[4] + 1.5)) return; const m = new THREE.Mesh(o.geometry, patchMat); m.frustumCulled = false; m.matrixAutoUpdate = false; m.matrix.copy(o.matrixWorld); ps.add(m); });
    into(page, ps, qc); };
  // away and here: lists of [id, x0, z0, x1, z1, height] for the pieces that left their place and those still standing where they were
  const vacate = (gone, stay) => { const back = [...away.keys()].some(k => !gone.some(g => g[0] === k)); away.clear(); here.clear(); gone.forEach(([k, ...b]) => away.set(k, b)); stay.forEach(([k, ...b]) => here.set(k, b));
    return vac = vac.then(async () => { if (back && [...done].some(k => !away.has(k))) { const key = pageKey; pageKey = ''; await drawPage(variant, layersFor(), key, () => pageKey === ''); } await patchPage(); }); };

  // ---------- rooms: a box for each, so reflections line up with the real walls ----------
  const R = (g, x0, z0, x1, z1, y1 = 9, y0 = 0, p) => ({ g, box: [x0, y0, z0, x1, y1, z1], sub: [x0, z0, x1, z1], p: p || [(x0 + x1) / 2, 5.2, (z0 + z1) / 2] });
  const big = [24.375, 20.6, 113.6, 44.75], ZONES = [
    R(1, 1.875, 1.5, 7.75, 8.875), R(2, 8.375, 1.5, 14.25, 8.875), R(3, 14.875, 1.5, 21.75, 8.875), R(4, 22.375, 1.5, 29.25, 8.875), R(5, 1.9, 9.4, 24.4, 14.25), R(6, -9.5, 1.5, 1.25, 29.5, 9, 0, [-4.6, 5.2, 21]),
    R(7, 0.125, 14.75, 9, 25.375), R(8, 0.125, 25.875, 9, 36.375), R(9, 0.125, 36.875, 9, 47.5), R(10, 15, 14.75, 23.875, 25.375), R(11, 15, 25.875, 23.875, 36.375), R(12, 15, 36.875, 23.875, 47.5), R(13, 9.5, 14.75, 14.375, 48), R(14, 0.125, 48, 23.875, 65.75),
    R(15, 29.875, 1.5, 37, 8), ...[[29.875, 56.3, 46], [56.3, 82.375, 69]].map(([a, b, x]) => ({ ...R(16, 29.875, 1.5, 82.375, 20.125, 12), sub: [a, 1.5, b, 20.125], p: [x, 6, 11.5] })),
    ...[[24.4, 44, 33.5], [44, 62, 52.5], [62, 80, 71], [80, 98, 89], [98, 113.6, 105]].map(([a, b, x]) => ({ ...R(0, ...big), sub: [a, 20.6, b, 44.75], p: [x, 5.2, 33] })), { ...R(0, 82.875, 1.5, 113.6, 44.75, 9, -3, [96, 5.2, 11]), sub: [82.875, 1.5, 113.6, 20.6] }, { ...R(0, 24.375, 9.4, 29.25, 65.75), sub: [24.4, 9.4, 29.25, 20.6], p: [26.8, 5.2, 15] },
    R(17, 24.375, 45.25, 30.375, 65.75), R(18, 31, 45.25, 51, 65.75), R(19, 51.5, 45.25, 71.625, 65.75), R(20, 72.125, 45.25, 96.625, 65.125), R(21, 97.125, 45.25, 113.625, 65.125)];
  const NP = ZONES.length, MW = 512, MH = 272, map = new Uint8Array(MW * MH * 4);
  { const set = new Uint8Array(MW * MH), sd = (s, x, z) => { const dx = Math.max(s[0] - x, x - s[2]), dz = Math.max(s[1] - z, z - s[3]); return Math.max(dx, dz) <= 0 ? Math.max(dx, dz) : Math.hypot(Math.max(dx, 0), Math.max(dz, 0)); };
    for (let j = 0; j < MH; j++) for (let i = 0; i < MW; i++) { const x = -12 + (i + 0.5) / 4, z = (j + 0.5) / 4; let home = null, bd = 0.6; ZONES.forEach(r => { const d = sd([r.box[0], r.box[2], r.box[3], r.box[5]], x, z); if (d < bd) { bd = d; home = r.g; } }); if (home === null) continue;
        const c = ZONES.map((r, k) => { if (r.g !== home) return [k, 0]; const t = Math.max(0, Math.min(1, 0.5 - sd(r.sub, x, z) / 7)); return [k, t * t * (3 - 2 * t) + 1e-4]; }).sort((a, b) => b[1] - a[1]), o = (j * MW + i) * 4; map[o] = c[0][0]; map[o + 1] = c[1][0]; map[o + 2] = Math.round(255 * (c[1][1] > 2e-4 ? c[1][1] / (c[0][1] + c[1][1]) : 0)); map[o + 3] = 255; set[j * MW + i] = 1; } }
  const mapT = new THREE.DataTexture(map, MW, MH, THREE.RGBAFormat); mapT.minFilter = mapT.magFilter = THREE.NearestFilter; mapT.needsUpdate = true;

  // tileable noise for smudges and slight unevenness that no real surface is without
  const noise = (() => { const S = 256, d = new Uint8Array(S * S * 4); let q = 77; const rnd = () => (q = q * 16807 % 2147483647) / 2147483647; for (let ch = 0; ch < 4; ch++) { const f = new Float32Array(S * S); let amp = 1; for (let o = 4 + ch * 2; o <= 128; o *= 2) { const g = new Float32Array(o * o).map(rnd); for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const u = x / S * o, v = y / S * o, i = Math.floor(u), j = Math.floor(v), s = t => t * t * (3 - 2 * t), a = s(u - i), b = s(v - j), G = (p, r) => g[(r % o) * o + p % o]; f[y * S + x] += amp * ((G(i, j) * (1 - a) + G(i + 1, j) * a) * (1 - b) + (G(i, j + 1) * (1 - a) + G(i + 1, j + 1) * a) * b); } amp *= 0.55; } let lo = 1e9, hi = -1e9; f.forEach(v => { lo = Math.min(lo, v); hi = Math.max(hi, v); }); for (let i = 0; i < f.length; i++) d[i * 4 + ch] = 255 * (f[i] - lo) / (hi - lo); }
    const t = new THREE.DataTexture(d, S, S, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t; })();

  // ---------- shared shader inputs ----------
  const CW = 256, CH_ = 640, COLS = 8, ROWS = Math.ceil(NP / COLS), AW = CW * COLS, AH = CH_ * ROWS, v4 = a => new THREE.Vector4(...a);
  const U = { gVol: { value: null }, gDir: { value: null }, gPage: { value: null }, gPageS: { value: new THREE.Vector2(1, 1) }, gMap: { value: mapT }, gNoise: { value: noise }, gProbe: { value: null }, gPlane: { value: null }, gPlaneM: { value: new THREE.Matrix4() }, gPlaneS: { value: new THREE.Vector4(1, 1, 1, 0) },
    gPos: { value: ZONES.map(r => v4([...r.p, 0])) }, gMin: { value: ZONES.map(r => v4([r.box[0], r.box[1], r.box[2], 0])) }, gMax: { value: ZONES.map(r => v4([r.box[3], r.box[4], r.box[5], 0])) }, gMode: { value: new THREE.Vector4(0, 0, 1, 1) }, gSunSoft: { value: new THREE.Vector4(1, 1, 1, 0) }, gLit: { value: 1 }, gFill: { value: 0 } };   // gMode: probes on, planar pass, outdoor reflections, small self-lit prints
  const GLSL = `
    uniform highp sampler3D gVol, gDir; uniform highp sampler2D gPage, gMap, gNoise, gProbe, gPlane; uniform mat4 gPlaneM; uniform float gLit, gFill; uniform vec4 gPlaneS, gMode, gPos[${NP}], gMin[${NP}], gMax[${NP}]; uniform vec2 gPageS; varying highp vec3 vWP; varying vec3 vTint, vRM; varying highp vec2 vPage;
    vec4 gZone(vec3 p){ if (p.y > 12.75 || p.x < -12.0 || p.z < 0.0 || p.x > 115.6 || p.z > 68.0) return vec4(0.0); return texture2D(gMap, (p.xz - vec2(-12.0, 0.0)) / vec2(128.0, 68.0)); }
    void gFetch(vec3 p, out vec3 c, out vec3 d){ vec3 u = (p - vec3(-12.0, -2.7, 0.0)) / vec3(128.0, 15.0, 68.0); vec4 a = texture(gVol, u); c = a.rgb / a.a; d = (texture(gDir, u).xyz - 0.50196) * 2.0 / a.a; float l = length(d); if (l > 0.97) d *= 0.97 / l; }
    float gShape(vec3 d, vec3 n){ float r = length(d); if (r < 0.01) return 1.0; float q = 0.5 + 0.5 * dot(d, n) / r, p = 1.0 + 2.0 * r, a = (1.0 - r) / (1.0 + r); return a + (1.0 - a) * (p + 1.0) * pow(q, p); }
    vec2 gOct(vec3 d){ d /= abs(d.x) + abs(d.y) + abs(d.z); vec2 o = d.xz; if (d.y < 0.0) o = (1.0 - abs(d.zx)) * vec2(d.x < 0.0 ? -1.0 : 1.0, d.z < 0.0 ? -1.0 : 1.0); return o * 0.5 + 0.5; }
    vec4 gTile(float id, float l, vec2 o){ vec3 t = l < 0.5 ? vec3(0, 0, 256) : l < 1.5 ? vec3(0, 256, 256) : l < 2.5 ? vec3(0, 512, 128) : l < 3.5 ? vec3(128, 512, 64) : l < 4.5 ? vec3(192, 512, 32) : vec3(224, 512, 32); vec2 b = vec2(mod(id, ${COLS}.0), floor(id / ${COLS}.0)) * vec2(${CW}.0, ${CH_}.0); return textureLod(gProbe, (b + t.xy + 2.0 + o * (t.z - 4.0)) / vec2(${AW}.0, ${AH}.0), 0.0); }
    vec4 gRoom(int i, vec3 p, vec3 r, float rough){ vec3 t = (mix(gMin[i].xyz, gMax[i].xyz, step(0.0, r)) - p) / (r + vec3(1e-5)); float k = max(min(t.x, min(t.y, t.z)), 0.0); vec3 q = normalize(mix(p + r * k - gPos[i].xyz, r, rough * rough * 0.7)); float l = 5.0 * pow(rough, 0.6667), l0 = min(floor(l), 4.0); vec2 o = gOct(q); return mix(gTile(float(i), l0, o), gTile(float(i), l0 + 1.0, o), l - l0); }
    vec3 gReflect(vec4 z, vec3 p, vec3 r, float rough, vec3 c, vec3 d){ vec3 flat_ = c * gShape(d * 0.9, r); if (gMode.x < 0.5) return flat_; int a = int(z.r * 255.0 + 0.5), b = int(z.g * 255.0 + 0.5); vec4 s = gRoom(a, p, r, rough); if (z.b > 0.004) s = mix(s, gRoom(b, p, r, rough), z.b); float k = clamp(dot(c, vec3(0.2126, 0.7152, 0.0722)) / max(s.a, 1e-4), 0.0, 1.6); return s.rgb * mix(1.0, k, mix(0.3, 0.85, smoothstep(0.02, 0.5, rough))); }
    // polished floors: the mirrored view of the room, blurrier the rougher the floor and the further away the reflected thing is
    vec3 gFloorView(vec3 p, vec3 n, float rough, out float ok){ vec4 q = gPlaneM * vec4(p, 1.0); vec2 u = q.xy / q.w; float dist = max(q.w, 0.3); u += n.xz * vec2(0.055, 0.0) ; float h = textureLod(gPlane, u, 3.0).a; float ry = max(abs(p.y - cameraPosition.y) / dist, 0.05), t = h / ry, a = rough * rough; float wide = a * 1.15 * t / (dist + t) * gPlaneS.z; float lod = clamp(log2(max(wide * 0.8, 1.0)), 0.0, 6.0); vec3 s = vec3(0.0); float w = 0.0; float j = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) - 0.5; for (int i = -3; i <= 3; i++) { float f = (float(i) + j * 0.7) / 3.0, k = exp(-f * f * 1.8); vec2 v = u + vec2((fract(float(i) * 0.618) - 0.5) * 0.5 * wide / gPlaneS.x, f * wide * 1.35 / gPlaneS.y); s += min(textureLod(gPlane, clamp(v, 0.002, 0.998), lod).rgb, vec3(14.0)) * k; w += k; } ok = gPlaneS.w * (1.0 - smoothstep(0.5, 0.66, rough)); return s / w; }
`;
  // softer sun shadows: the further the blocker, the wider the blur
  const SHADOW = `uniform vec4 gSunSoft; float gIgn(){ return fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))); }
  float getShadow( sampler2D shadowMap, vec2 shadowMapSize, float shadowBias, float shadowRadius, vec4 shadowCoord ) { vec3 c = shadowCoord.xyz / shadowCoord.w; c.z += shadowBias; if (c.x < 0.0 || c.x > 1.0 || c.y < 0.0 || c.y > 1.0 || c.z > 1.0) return 1.0;
    float a0 = gIgn() * 6.2831853, nb = 0.0, zb = 0.0; vec2 R = gSunSoft.xy * gSunSoft.z * 16.0; for (int i = 0; i < 10; i++) { float r = sqrt((float(i) + 0.5) / 10.0), a = a0 + float(i) * 2.3999632; float z = unpackRGBAToDepth(texture2D(shadowMap, c.xy + vec2(cos(a), sin(a)) * r * R)); if (z < c.z) { nb += 1.0; zb += z; } } if (nb < 0.5) return 1.0;
    vec2 pen = max(gSunSoft.xy * gSunSoft.z * (c.z - zb / nb) * gSunSoft.w, 1.1 / shadowMapSize); float s = 0.0; for (int i = 0; i < 24; i++) { float r = sqrt((float(i) + 0.5) / 24.0), a = a0 + float(i) * 2.3999632; s += step(c.z, unpackRGBAToDepth(texture2D(shadowMap, c.xy + vec2(cos(a), sin(a)) * r * pen))); } return s / 24.0; }`;
  const fixShadow = src => { const i = src.indexOf('float getShadow('), j = src.indexOf('vec2 cubeToUV('); return src.slice(0, i) + SHADOW + '\n' + src.slice(j); };
  const patch = shader => { Object.assign(shader.uniforms, U);
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 tint, rm; attribute vec2 lm; varying highp vec3 vWP; varying vec3 vTint, vRM; varying highp vec2 vPage;').replace('#include <project_vertex>', '#include <project_vertex>\nvec4 gWP = vec4(transformed, 1.0);\n#ifdef USE_INSTANCING\ngWP = instanceMatrix * gWP;\n#endif\nvWP = (modelMatrix * gWP).xyz; vTint = tint.rgb * 4.0; vRM = vec3(rm.r * 2.0, rm.g, rm.b); vPage = lm.x > 0.999 ? vec2(-1.0) : lm * 8191.875;');
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>' + GLSL).replace('#include <shadowmap_pars_fragment>', '#ifdef USE_SHADOWMAP\n' + fixShadow(THREE.ShaderChunk.shadowmap_pars_fragment).replace(/^#ifdef USE_SHADOWMAP/, '') + '\n')
      // colour, roughness and metalness travel with the shape, so hundreds of parts can share one surface; scanned surfaces keep roughness in the blue of their relief picture
      .replace('#include <color_fragment>', 'diffuseColor.rgb *= vTint;')
      .replace('#include <roughnessmap_fragment>', `float roughnessFactor = vRM.x;
        #ifdef PACKED
          vec3 gRel = texture2D(normalMap, vUv).xyz; roughnessFactor *= gRel.z;
        #endif
        roughnessFactor = clamp(roughnessFactor, 0.03, 1.0);`).replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vRM.y;')
      .replace('#include <normal_fragment_maps>', `#ifdef PACKED
          vec3 mapN = vec3(gRel.xy * 2.0 - 1.0, 0.0); mapN.z = sqrt(max(1.0 - dot(mapN.xy, mapN.xy), 0.05)); mapN.xy *= normalScale; normal = perturbNormal2Arb(-vViewPosition, normal, mapN, faceDirection);
        #else
          #include <normal_fragment_maps>
        #endif`)
      .replace('#include <lights_physical_fragment>', `vec3 gN = inverseTransformDirection(normal, viewMatrix), gG = inverseTransformDirection(geometryNormal, viewMatrix); vec4 gz = gZone(vWP + gG * 0.35); bool gIn = gz.a > 0.5;
        if (gIn) { vec2 q = abs(gG.y) > 0.6 ? vWP.xz : abs(gG.x) > 0.6 ? vWP.zy : vWP.xy; vec4 s = texture2D(gNoise, q * 0.043), t = texture2D(gNoise, q * 0.31 + 0.37); float k = smoothstep(0.03, 0.2, roughnessFactor) * (gG.y < -0.7 ? 0.25 : 1.0); roughnessFactor *= 1.0 + k * ((s.r - 0.5) * 0.35 + (t.g - 0.5) * 0.3); diffuseColor.rgb *= 1.0 + ((s.b - 0.5) * 0.03 + (t.a - 0.5) * 0.02) * k; }
        #include <lights_physical_fragment>`)
      .replace('#include <lights_fragment_maps>', `
        #ifdef SELF_LIT
          totalEmissiveRadiance *= gLit;
        #endif
        vec3 gC, gD; vec3 gView = inverseTransformDirection(geometry.viewDir, viewMatrix);
        if (gIn) { gFetch(vWP + gG * mix(0.46, 0.32, abs(gG.y)), gC, gD); vec3 e; bool up = gG.y > 0.95 && vWP.y > -0.05 && vWP.y < 0.1; float gOc = vRM.z;
          if (vPage.x >= 0.0) e = texture2D(gPage, vPage / gPageS).rgb * clamp(gShape(gD, gN) / gShape(gD, gG), 0.6, 1.5); else e = gC * gShape(gD, gN) * gOc;
          e += gFill * gOc * vec3(0.92, 0.97, 1.0);   // the roof is off: some of the sky reaches the walls the sun does not
          irradiance = vec3(0.0); iblIrradiance = e * PI; vec3 r = reflect(-gView, gN); r = normalize(mix(r, gN, pow2(material.specularRoughness) * 0.6)); radiance = gReflect(gz, vWP, r, material.specularRoughness, gC, gD) * mix(gOc, 1.0, 0.35);
          if (up && gMode.x > 0.5) { float ok; vec3 m = gFloorView(vWP, gN, material.specularRoughness, ok); radiance = mix(radiance, m, ok); }
          #ifdef CLEARCOAT
            clearcoatRadiance = gReflect(gz, vWP, reflect(-gView, gG), material.clearcoatRoughness, gC, gD);
          #endif
          #ifdef SELF_LIT_PRINT
            totalEmissiveRadiance *= clamp(dot(e, vec3(0.2126, 0.7152, 0.0722)) * 1.6, 0.0, 2.0);
          #endif
        } else {
          #include <lights_fragment_maps>
          iblIrradiance *= gMode.z; radiance *= gMode.z;
          #ifdef CLEARCOAT
            clearcoatRadiance *= gMode.z;
          #endif
          #ifdef SELF_LIT_PRINT
            totalEmissiveRadiance *= gMode.w;
          #endif
        }`)
      .replace('#include <tonemapping_fragment>', 'gl_FragColor.rgb = clamp(gl_FragColor.rgb, 0.0, 60.0);   // a sun glint on polished steel can overflow the picture format\n#include <tonemapping_fragment>').replace('#include <premultiplied_alpha_fragment>', 'if (gMode.y > 0.5 && diffuseColor.a > 0.99) gl_FragColor.a = max(vWP.y, 0.0);\n#include <premultiplied_alpha_fragment>'); };
  const attach = root => { const seen = new Set(); root.traverse(o => (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => { if (!m || seen.has(m) || !m.isMeshStandardMaterial) return; seen.add(m); if (m.emissiveMap && m.emissiveIntensity < 0.25) m.defines.SELF_LIT_PRINT = ''; else if (m.emissive.r + m.emissive.g + m.emissive.b > 0) m.defines.SELF_LIT = ''; if (m.userData.pack) m.defines.PACKED = ''; m.onBeforeCompile = patch; m.needsUpdate = true; })); return seen; };

  // ---------- reflection probes: each room photographed once per lighting state, stored at six levels of blur ----------
  const cubeS = touch ? 128 : 256; let cube = null, cam6 = null; const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)), qs = new THREE.Scene(), qc = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); quad.frustumCulled = false; qs.add(quad);
  const LV = [[0, 0, 256, 0], [0, 256, 256, 0.0894], [0, 512, 128, 0.253], [128, 512, 64, 0.4648], [192, 512, 32, 0.7155], [224, 512, 32, 1]];
  const filt = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, toneMapped: false, uniforms: { tC: { value: null }, tile: { value: new THREE.Vector4() }, k: { value: new THREE.Vector3() } }, vertexShader: 'void main(){ gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: `uniform highp samplerCube tC; uniform vec4 tile; uniform vec3 k; vec3 dec(vec2 o){ if (o.x < 0.0) o = vec2(-o.x, 1.0 - o.y); if (o.x > 1.0) o = vec2(2.0 - o.x, 1.0 - o.y); if (o.y < 0.0) o = vec2(1.0 - o.x, -o.y); if (o.y > 1.0) o = vec2(1.0 - o.x, 2.0 - o.y); o = o * 2.0 - 1.0; vec3 d = vec3(o.x, 1.0 - abs(o.x) - abs(o.y), o.y); if (d.y < 0.0) d.xz = (1.0 - abs(d.zx)) * vec2(d.x < 0.0 ? -1.0 : 1.0, d.z < 0.0 ? -1.0 : 1.0); return normalize(d); }
      void main(){ vec3 n = dec((gl_FragCoord.xy - tile.xy - 2.0) / (tile.z - 4.0)); if (k.x < 0.01) { gl_FragColor = vec4(min(textureLod(tC, n, 0.0).rgb, vec3(40.0)), k.y); return; }
        vec3 t = normalize(abs(n.y) < 0.9 ? cross(n, vec3(0, 1, 0)) : cross(n, vec3(1, 0, 0))), b = cross(n, t), s = vec3(0.0); float w = 0.0, a = k.x * k.x, a2 = a * a; const int M = 64;
        for (int i = 0; i < M; i++) { float u = (float(i) + 0.5) / float(M), f = float(i) * 2.3999632, c = sqrt((1.0 - u) / (1.0 + (a2 - 1.0) * u)), q = sqrt(1.0 - c * c); vec3 h = t * (cos(f) * q) + b * (sin(f) * q) + n * c, l = reflect(-n, h); float nl = dot(n, l); if (nl <= 0.0) continue; float e = c * c * (a2 - 1.0) + 1.0, D = a2 / (3.14159 * e * e), lod = max(0.5 * log2(6.0 * k.z * k.z / (float(M) * D * 0.25 * 12.566)) + 1.0, 0.0); vec3 v = min(textureLod(tC, l, lod).rgb, vec3(24.0)); s += v * nl; w += nl; } gl_FragColor = vec4(s / w, k.y); }` });
  const atlas = () => { const rt = new THREE.WebGLRenderTarget(AW, AH, { type: THREE.HalfFloatType, format: THREE.RGBAFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false, stencilBuffer: false, generateMipmaps: false }); return rt; };
  const local = (S, x, y, z) => { const i = Math.floor((x + 12) * 2), j = Math.floor((y + 2.7) / 0.75), k = Math.floor(z * 2); if (i < 0 || j < 0 || k < 0 || i >= NX || j >= NY || k >= NZ) return -1; const n = (k * NY + j) * NX + i; return S.valid[n * 7 + 6] ? lum(S.cpu[n * 3], S.cpu[n * 3 + 1], S.cpu[n * 3 + 2]) : -1; };
  const shoot = S => { if (!cube) { cube = new THREE.WebGLCubeRenderTarget(cubeS, { type: THREE.HalfFloatType, format: THREE.RGBAFormat, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter }); cam6 = new THREE.CubeCamera(0.25, 600, cube); scene.add(cam6); }
    S.atlas = S.atlas || atlas(); const tm = renderer.toneMapping, ac = renderer.autoClear; renderer.toneMapping = THREE.NoToneMapping; U.gMode.value.x = 0; U.gMode.value.y = 0; quad.material = filt; filt.uniforms.tC.value = cube.texture;
    ZONES.forEach((r, i) => { cam6.position.set(...r.p); renderer.autoClear = true; cam6.update(renderer, scene); renderer.autoClear = false; const bx = (i % COLS) * CW, by = Math.floor(i / COLS) * CH_, y = Math.max(1e-4, local(S, ...r.p)); LV.forEach(([x, y0, s, rough]) => { S.atlas.viewport.set(bx + x, by + y0, s, s); S.atlas.scissor.set(bx + x, by + y0, s, s); S.atlas.scissorTest = true; filt.uniforms.tile.value.set(bx + x, by + y0, s, 0); filt.uniforms.k.value.set(rough, y, cubeS); renderer.setRenderTarget(S.atlas); renderer.render(qs, qc); }); });
    renderer.setRenderTarget(null); renderer.autoClear = ac; renderer.toneMapping = tm; U.gMode.value.x = 1; };

  // ---------- state ----------
  const cache = new Map(); let cur = null, time = 'day', lamps = true, variant = 0;
  const fitSun = () => { const t = TIMES[time], s = suns[t.sun], c = sun.shadow.camera, d = new THREE.Vector3(...s.dir), tg = new THREE.Vector3(56, 2, 33); sun.target.position.copy(tg); sun.position.copy(tg).addScaledVector(d, 170); sun.target.updateMatrixWorld(); sun.updateMatrixWorld(); const m = new THREE.Matrix4().lookAt(sun.position, tg, new THREE.Vector3(0, 1, 0)); m.setPosition(sun.position); m.invert(); let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; const v = new THREE.Vector3();
    for (let i = 0; i < 8; i++) { v.set(i & 1 ? 146 : -14, i & 2 ? 15 : -3.1, i & 4 ? 72 : -3).applyMatrix4(m); x0 = Math.min(x0, v.x); x1 = Math.max(x1, v.x); y0 = Math.min(y0, v.y); y1 = Math.max(y1, v.y); } Object.assign(c, { left: x0, right: x1, bottom: y0, top: y1, near: 20, far: 300 }); c.updateProjectionMatrix(); sun.shadow.bias = -0.00022; sun.shadow.normalBias = 0.04; const k = t.tint || [1, 1, 1]; sun.color.setRGB(s.color[0] * k[0], s.color[1] * k[1], s.color[2] * k[2]); sun.intensity = s.power * t.power; U.gSunSoft.value.set(1 / (x1 - x0), 1 / (y1 - y0), 0.03, 280); renderer.shadowMap.needsUpdate = true; };
  // mixes the light (if this combination has not been used yet), then makes it current. `world` lets the stage recolour sky, lamps and fog before the probes are taken
  const layersFor = () => { const w = TIMES[time].layers.map(k => k.slice()); if (!lamps) { w[0] = [0.010, 0.010, 0.011]; if (time === 'night') w[1] = w[1].map(k => k * 2.6); } return w; };
  let job = 0; const apply = async world => { const me = ++job, key = [time, lamps, variant].join(), src = await load(variant); if (me !== job) return; let S = cache.get(key), fresh = !S; if (fresh) { S = mix(src, layersFor()); cache.set(key, S); }
    await drawPage(variant, layersFor(), key, () => me === job); if (me !== job) return; await patchPage(); if (me !== job) return;
    cur = S; U.gVol.value = S.vol; U.gDir.value = S.dir; U.gMode.value.z = TIMES[time].env; U.gMode.value.w = time === 'night' ? 0.12 : 1; fitSun(); world && world(TIMES[time], lamps); if (fresh) shoot(S); U.gProbe.value = S.atlas.texture;
    if (cache.size > 4) { const k = cache.keys().next().value, o = cache.get(k); if (o !== S) { [o.vol, o.dir, o.atlas].forEach(t => t.dispose()); cache.delete(k); } } };
  // how bright it is around a point, for the eye to adjust to; below zero when outside the building
  const f = new THREE.Vector3(), around = (p, dir) => { if (!cur) return -1; let s = 0, n = 0; [[0, 2], [5, 1.4], [11, 1], [18, 0.6]].forEach(([d, w]) => { f.copy(dir).multiplyScalar(d).add(p); f.y = Math.max(1, Math.min(8, f.y)); const v = local(cur, f.x, f.y, f.z); if (v >= 0 && f.x < 113.5) { s += Math.log(v + 1e-4) * w; n += w; } else if (!d) { s = -1; n = -1; } }); return n > 0 ? Math.exp(s / n) : -1; };
  return { U, TIMES, load, init: d => { DATA = d; U.gPageS.value.set(d.w, d.h); }, attach, apply, vacate, around, ZONES, get time() { return time; }, get lamps() { return lamps; }, set: o => { if (o.time) time = o.time; if (o.lamps !== undefined) lamps = o.lamps; if (o.variant !== undefined) variant = o.variant; }, reshoot: () => cur && shoot(cur) };
};
