// Re-bakes the building's lighting after the model changes. Needs Linux, g++ and Chromium; takes several minutes.
//   node tools/bake.mjs [samples]      (run node build.mjs first; run it again afterwards to put the new lighting into index.html)
// 1. opens index.html in a hidden browser and reads every triangle and surface colour, 2. path-traces them with bake.cpp,
// 3. packs the result into src/js/light.js. Steps can be picked with STEPS=export,trace,pack and the work folder with WORK=/some/dir.
import { spawn, spawnSync } from 'node:child_process'; import fs from 'node:fs'; import http from 'node:http'; import os from 'node:os'; import path from 'node:path';
const root = path.resolve(import.meta.dirname, '..'), work = process.env.WORK || fs.mkdtempSync(path.join(os.tmpdir(), 'hometec-bake-')), spp = process.argv[2] || '512', steps = (process.env.STEPS || 'export,trace,pack').split(',');
fs.mkdirSync(work, { recursive: true });
const sleep = ms => new Promise(r => setTimeout(r, ms));

const browser = async run => {
  const srv = http.createServer((q, r) => { const u = new URL(q.url, 'http://x'); if (q.method === 'POST') { const b = []; q.on('data', d => b.push(d)).on('end', () => { fs.writeFileSync(path.join(work, path.basename(u.pathname)), Buffer.concat(b)); r.end('ok'); }); return; }
    if (u.pathname === '/blank') { r.setHeader('content-type', 'text/html'); return r.end('<title>bake</title>'); } const f = u.pathname === '/' ? path.join(root, 'index.html') : path.join(work, path.basename(u.pathname)); if (!fs.existsSync(f)) { r.statusCode = 404; return r.end(); } r.setHeader('content-type', f.endsWith('.html') ? 'text/html' : 'application/octet-stream'); fs.createReadStream(f).pipe(r); }).listen(0, '127.0.0.1');
  await new Promise(r => srv.once('listening', r)); const base = `http://127.0.0.1:${srv.address().port}`, prof = fs.mkdtempSync(path.join(work, 'chr-')), port = 9400 + Math.floor(Math.random() * 400);
  const ch = spawn(process.env.CHROME || 'chromium', ['--headless=new', '--no-first-run', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader', ...(process.env.GPUARGS || '--use-angle=vulkan --enable-features=Vulkan --disable-vulkan-surface').split(' '), `--user-data-dir=${prof}`, `--remote-debugging-port=${port}`, 'about:blank'], { stdio: 'ignore' });
  let tabs = []; for (let i = 0; i < 60 && !tabs.length; i++) { await sleep(200); try { tabs = await (await fetch(`http://127.0.0.1:${port}/json`)).json(); } catch {} }
  const ws = new WebSocket(tabs.find(t => t.type === 'page').webSocketDebuggerUrl); await new Promise(r => { ws.onopen = r; }); let id = 0; const wait = new Map(); ws.onmessage = m => { const d = JSON.parse(m.data); wait.get(d.id)?.(d); wait.delete(d.id); };
  const send = (method, params = {}) => new Promise(r => { wait.set(++id, r); ws.send(JSON.stringify({ id, method, params })); });
  const ev = async e => { const r = await send('Runtime.evaluate', { expression: e, awaitPromise: true, returnByValue: true }); if (r.result?.exceptionDetails) throw new Error(r.result.exceptionDetails.exception?.description || 'page error'); return r.result?.result?.value; };
  try { await run({ send, ev, base }); } finally { ws.close(); ch.kill(); await sleep(300); fs.rmSync(prof, { recursive: true, force: true }); srv.close(); }
};

if (steps.includes('export')) await browser(async ({ send, ev, base }) => {
  await send('Page.navigate', { url: base + '/?plain=1' }); for (let i = 0; i < 600 && !await ev('window.__ready===true').catch(() => 0); i++) await sleep(100);
  console.log(await ev(`(${async () => {
    const T = THREE, scene = window.__stage.scene, mats = [], mi = new Map(), pos = [], idx = []; let tris = 0; const cv = document.createElement('canvas'); cv.width = cv.height = 16; const g = cv.getContext('2d', { willReadFrequently: true }), avg = new Map();
    const mean = t => { if (!t || !t.image) return [1, 1, 1]; const k = t.image; if (avg.has(k)) return avg.get(k); let r = [1, 1, 1]; try { g.clearRect(0, 0, 16, 16); g.drawImage(k, 0, 0, 16, 16); const d = g.getImageData(0, 0, 16, 16).data; r = [0, 0, 0]; let w = 0; for (let i = 0; i < 1024; i += 4) { const a = d[i + 3] / 255; w += a; for (let c = 0; c < 3; c++) r[c] += Math.pow(d[i + c] / 255, 2.2) * a; } r = r.map(x => w ? x / w : 1); } catch (_) {} avg.set(k, r); return r; };
    const add = (al, em) => { mats.push(...al, ...em); return mats.length / 6 - 1; };
    // colour of the light each part of the building gets: warm pendants in the public room, neutral panels in offices, crisp white in the shops
    const zone = (x, z) => z < 9.4 && x < 29.6 ? [1.4, 1.3, 1.18] : x < 24.2 ? [1, 0.93, 0.84] : z > 45 && x > 71.9 ? [1, 0.97, 0.94] : z > 45 ? [1, 0.93, 0.84] : z < 20.4 && x < 82.6 && x > 29.6 ? (x < 40.2 && z < 10.2 ? [5.4, 5.5, 5.6] : [3.3, 3.35, 3.4]) : [2.5, 2.16, 1.74], lampMat = new Map();
    scene.updateMatrixWorld(true); const list = []; scene.traverse(o => { if (!o.isMesh || !o.material || o.material.transparent || o.renderOrder > 0 || o.material.isShaderMaterial || o.material.isMeshBasicMaterial) return; for (let p = o; p; p = p.parent) if (!p.visible) return; list.push(o); });
    const v = new T.Vector3(), chunks = [], ids = []; for (const o of list) { const m = o.material, ge = o.geometry, p = ge.attributes.position, ix = ge.index, n = ix ? ix.count : p.count; const lamp = m.emissiveIntensity === 2.6, soft = m.emissiveIntensity === 1.5; let key = mi.get(m);
      if (key === undefined) { const c = mean(m.map), al = [m.color.r * c[0], m.color.g * c[1], m.color.b * c[2]].map(x => Math.min(0.86, x)), e = mean(m.emissiveMap), k = m.emissiveIntensity, em = m.emissive && !lamp ? [m.emissive.r * e[0] * k, m.emissive.g * e[1] * k, m.emissive.b * e[2] * k] : [0, 0, 0]; const sc = soft ? 3 : 1; key = add(al.map(x => x * (1 - 0.35 * m.metalness)), Math.max(...em) < 0.09 ? [0, 0, 0] : em.map(x => x * sc)); mi.set(m, key); }
      let tag = 0; for (let q = o; q; q = q.parent) { const t = q.userData.tags; if (t) tag = t.includes('tables') ? 2 : 1; }
      const f = new Float32Array(n * 3); for (let i = 0; i < n; i++) { v.fromBufferAttribute(p, ix ? ix.getX(i) : i).applyMatrix4(o.matrixWorld); f[i * 3] = v.x; f[i * 3 + 1] = v.y; f[i * 3 + 2] = v.z; } chunks.push(f);
      const q = new Int32Array(n / 3); for (let i = 0; i < q.length; i++) { let k = key; if (lamp) { const c = zone(f[i * 9], f[i * 9 + 2]), kk = c.join(); if (!lampMat.has(kk)) lampMat.set(kk, add([0.8, 0.8, 0.8], c.map(x => x * 15))); k = lampMat.get(kk); } q[i] = k | (m.side === T.DoubleSide ? 0x800000 : 0) | tag << 24; } ids.push(q); tris += n / 3; }
    const por = []; const y0 = 12.7; [[25.08, 11.97, 28.69, 19.63], [57.15, 11.98, 60.81, 19.67], [89.09, 12.11, 92.71, 19.76]].forEach(([a, b, c, d]) => por.push(a, y0, b, 0, 0, d - b, c - a, 0, 0));
    window.PLAN.windows.forEach(w => { const [, z0, , z1] = w.r; por.push(114.9, w.sill, z0, 0, w.head - w.sill, 0, 0, 0, z1 - z0); }); por.push(115.3, -2.9, 13.95, 0, 6.8, 0, 0, 0, 3.1);
    const S = window.__stage.suns, sun = S.flatMap(s => [...s.dir, ...s.gi]);
    const head = new Int32Array([mats.length / 6, tris, por.length / 9, 0]); const blob = new Blob([head, new Float32Array(sun), new Float32Array(mats), new Float32Array(por), ...chunks, ...ids]); await fetch('/scene.bin', { method: 'POST', body: blob }); return `exported ${tris} triangles, ${mats.length / 6} materials, ${por.length / 9} openings`;
  }})()`));
});

if (steps.includes('trace')) {
  const r = spawnSync('g++', ['-O3', '-march=native', '-ffast-math', '-std=c++20', '-pthread', path.join(root, 'tools/bake.cpp'), '-o', path.join(work, 'bake')], { stdio: 'inherit' }); if (r.status) process.exit(1);
  for (const v of (process.env.VARIANTS || '0,1,2').split(',')) if (spawnSync(path.join(work, 'bake'), [path.join(work, 'scene.bin'), work, v, spp], { stdio: 'inherit' }).status) process.exit(1);
}

if (steps.includes('pack')) await browser(async ({ send, ev, base }) => {
  await send('Page.navigate', { url: base + '/blank' }); await sleep(500);
  const out = await ev(`(${async () => {
    const L = 4, NX = 256, NY = 20, NZ = 136, FW = 1024, FH = 544, get = async n => { const r = await fetch('/' + n); return r.ok ? new Float32Array(await r.arrayBuffer()) : null; };
    const img = (w, h, px, q) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'), d = g.createImageData(w, h); for (let i = 0; i < w * h; i++) { const p = px(i % w, Math.floor(i / w)); for (let k = 0; k < 3; k++) d.data[i * 4 + k] = Math.max(0, Math.min(255, p[k] * 255 + 0.5)); d.data[i * 4 + 3] = 255; } g.putImageData(d, 0, 0); return c.toDataURL('image/webp', q).split(',')[1]; };
    const scale = arrs => { const s = []; for (const [d, off, st, vi] of arrs) for (let i = 0; i < d.length; i += st * 7) if (d[i + vi]) s.push(Math.max(d[i + off], d[i + off + 1], d[i + off + 2])); s.sort((a, b) => a - b); return (s[Math.floor(s.length * 0.9995)] || 1) * 1.05; };
    const V = [], F = []; for (let v = 0; v < 3; v++) { V.push(await get('vol' + v + '.f32') || V[0]); F.push(await get('floor' + v + '.f32') || F[0]); } const vs = L * 6 + 1, fs = L * 3 + 1;
    // spread good values into solid cells, so blending near a wall never reaches into darkness
    const grow = (d, st, dims, n) => { const vi = st - 1, ok = new Uint8Array(d.length / st); for (let i = 0; i < ok.length; i++) ok[i] = d[i * st + vi] ? 1 : 0; const [w, h, dp] = dims, nb = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]; for (let p = 0; p < n; p++) { const add = []; for (let z = 0; z < dp; z++) for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = (z * h + y) * w + x; if (ok[i]) continue; let c = 0; const s = new Float32Array(vi); for (const [a, b, e] of nb) { const X = x + a, Y = y + b, Z = z + e; if (X < 0 || Y < 0 || Z < 0 || X >= w || Y >= h || Z >= dp) continue; const j = (Z * h + Y) * w + X; if (!ok[j]) continue; c++; for (let k = 0; k < vi; k++) s[k] += d[j * st + k]; } if (c) add.push([i, s.map(q => q / c)]); } add.forEach(([i, s]) => { d.set(s, i * st); ok[i] = 1; }); } };
    const valid = V.map(d => { const c = document.createElement('canvas'); c.width = NX * 5; c.height = NZ * 4; const g = c.getContext('2d'), m = g.createImageData(c.width, c.height); for (let y = 0; y < NY; y++) for (let z = 0; z < NZ; z++) for (let x = 0; x < NX; x++) { const o = ((Math.floor(y / 5) * NZ + z) * c.width + (y % 5) * NX + x) * 4, k = d[((z * NY + y) * NX + x) * vs + vs - 1] ? 255 : 0; m.data[o] = m.data[o + 1] = m.data[o + 2] = k; m.data[o + 3] = 255; } g.putImageData(m, 0, 0); return c.toDataURL('image/png').split(',')[1]; });
    // above the hung ceilings there is no room to light, only daylight that must not bleed down the tops of the walls
    const keep = (x, z) => (x > 29.9 && x < 82.4 && z > 1.5 && z < 20.1) || [[25.08, 11.97, 28.69, 19.63], [89.09, 12.11, 92.71, 19.76]].some(r => x > r[0] && x < r[2] && z > r[1] && z < r[3]);
    [...new Set(V)].forEach(d => { for (let z = 0; z < NZ; z++) for (let x = 0; x < NX; x++) if (!keep(-12 + (x + 0.5) / 2, (z + 0.5) / 2)) for (let y = 16; y < NY; y++) d[((z * NY + y) * NX + x) * vs + vs - 1] = 0; });
    // light smoothing of what is left of the sampling noise on the floor: neighbours count only while they are about as bright, so contact shadows stay sharp
    const smooth = d => { const src = d.slice(); for (let y = 1; y < FH - 1; y++) for (let x = 1; x < FW - 1; x++) { const o = (y * FW + x) * fs; if (!src[o + fs - 1]) continue; for (let l = 0; l < L; l++) { const lu = o => src[o + l * 3] + src[o + l * 3 + 1] + src[o + l * 3 + 2], me = lu(o); let hi = 0, h2 = 0, w = 0; const s = [0, 0, 0], ns = []; for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { const q = ((y + b) * FW + x + a) * fs; if (!src[q + fs - 1]) continue; ns.push([q, lu(q)]); } ns.sort((a, b) => a[1] - b[1]); const mid = ns[ns.length >> 1][1], ref = Math.min(Math.max(me, mid * 0.75), mid * 1.35); for (const [q, v] of ns) { const e = (v - ref) / (0.12 * ref + 0.004), k = Math.exp(-e * e * 0.5) + 1e-6; w += k; for (let c = 0; c < 3; c++) s[c] += src[q + l * 3 + c] * k; } for (let c = 0; c < 3; c++) d[o + l * 3 + c] = s[c] / w; } } };
    [...new Set(F)].forEach(d => { smooth(d); smooth(d); });
    [...new Set(V)].forEach(d => grow(d, vs, [NX, NY, NZ], 4)); [...new Set(F)].forEach(d => grow(d, fs, [FW, FH, 1], 12));
    const res = { scaleV: [], scaleF: [], valid, vol: [], dir: [], floor: [] };
    for (let l = 0; l < L; l++) { res.scaleV.push(scale(V.map(d => [d, l * 6, vs, vs - 1]))); res.scaleF.push(scale(F.map(d => [d, l * 3, fs, fs - 1]))); }
    for (let v = 0; v < 3; v++) { const d = V[v], f = F[v], at = (x, y) => (((y % NZ) * NY + Math.floor(y / NZ) * 5 + Math.floor(x / NX)) * NX + x % NX) * vs; res.vol.push([]); res.dir.push([]); res.floor.push([]);
      for (let l = 0; l < L; l++) { const s = res.scaleV[l], t = res.scaleF[l]; res.vol[v].push(img(NX * 5, NZ * 4, (x, y) => { const o = at(x, y) + l * 6; return [0, 1, 2].map(k => Math.sqrt(Math.max(0, d[o + k]) / s)); }, 0.9)); res.dir[v].push(img(NX * 5, NZ * 4, (x, y) => { const o = at(x, y) + l * 6; return [3, 4, 5].map(k => d[o + k] * 0.5 + 0.5); }, 0.82)); res.floor[v].push(img(FW, FH, (x, y) => { const o = (y * FW + x) * fs + l * 3; return [0, 1, 2].map(k => Math.sqrt(Math.max(0, f[o + k]) / t)); }, 0.88)); } }
    return res;
  }})()`);
  fs.writeFileSync(path.join(root, 'src/js/light.js'), '/* Baked light, written by tools/bake.mjs. Do not edit by hand. */\nwindow.HT_LIGHT=' + JSON.stringify(out) + ';\n');
  const kb = a => a.map(v => v.map(s => Math.round(s.length / 1365)).join(' ')).join(' | '); console.log('light.js', Math.round(fs.statSync(path.join(root, 'src/js/light.js')).size / 1024), 'kB   volume', kb(out.vol), '  direction', kb(out.dir), '  floor', kb(out.floor), '\nbrightest', out.scaleV.map(x => x.toFixed(2)), out.scaleF.map(x => x.toFixed(2)));
});
