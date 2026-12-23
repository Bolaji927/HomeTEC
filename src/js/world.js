/* Unpacks the building that was modelled and lit in Blender (blender/6_export.py) and puts it on the stage. */
window.HT = window.HT || {};
// every file the page needs travels inside it as one block of text
HT.openFiles = async () => {
  const el = document.getElementById('hometec'), text = el.textContent.trim(); el.remove();
  const bytes = Uint8Array.fromBase64 ? Uint8Array.fromBase64(text) : new Uint8Array(await (await fetch('data:application/octet-stream;base64,' + text)).arrayBuffer());
  const n = new DataView(bytes.buffer, bytes.byteOffset).getUint32(0, true), index = JSON.parse(new TextDecoder().decode(bytes.subarray(4, 4 + n))), at = k => { const [o, l] = index[k]; return bytes.subarray(4 + n + o, 4 + n + o + l); };
  return { has: k => k in index, raw: at, unzip: async k => new Uint8Array(await new Response(new Blob([at(k)]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()),
    picture: (k, o = {}) => createImageBitmap(new Blob([at(k)], { type: at(k)[4] === 0x66 ? 'image/avif' : 'image/webp' }), { premultiplyAlpha: 'none', colorSpaceConversion: 'none', ...o }) };
};
HT.loadWorld = async ({ THREE, stage, files }) => {
  const { scene, aniso, touch } = stage, buf = await files.unzip('world'), hl = new DataView(buf.buffer).getUint32(0, true), W = JSON.parse(new TextDecoder().decode(buf.subarray(4, 4 + hl))), data = buf.subarray(4 + hl + (4 - hl % 4) % 4), A = W.app;

  // ---------- numbers: byte planes of differences back to plain values ----------
  const read = ([off, k, widths], n, Out, f) => { const out = new Out(n * k); let p = off; for (let c = 0; c < k; c++) { const w = widths[c], p1 = p + n, p2 = p1 + n, p3 = p2 + n; let v = 0; for (let i = 0; i < n; i++) { let z = data[p + i]; if (w > 1) z |= data[p1 + i] << 8; if (w > 2) z |= data[p2 + i] << 16; if (w > 3) z |= data[p3 + i] << 24; v += z & 1 ? -((z >>> 1) + 1) : z >>> 1; out[i * k + c] = v * f; } p += n * w; } return out; };
  const shape = q => { const n = q.nv, lm = q.l ? read(q.l, n, Uint16Array, 1) : null, r = read(q.r, n, Uint8Array, 1), rm = new Uint8Array(n * 4), a = q.a && read(q.a, n, Uint8Array, 1); for (let i = 0; i < n; i++) { rm[i * 4] = r[i * 2]; rm[i * 4 + 1] = r[i * 2 + 1]; rm[i * 4 + 2] = a ? a[i] : 255; }
    const nn = read(q.n, n, Int8Array, 1), n4 = new Int8Array(n * 4), c3 = read(q.c, n, Uint16Array, 1), c4 = new Uint16Array(n * 4); for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) { n4[i * 4 + k] = nn[i * 3 + k]; c4[i * 4 + k] = c3[i * 3 + k]; }
    return { n, p: read(q.p, n, Float32Array, 1 / q.ps), nor: n4, uv: read(q.u, n, Float32Array, 1 / q.us), tint: c4, rm, lm: lm || new Uint16Array(n * 2).fill(65535), i: read(q.i, q.ni, Uint32Array, 1) }; };
  const geometry = s => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(s.p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(s.nor, 4, true)); g.setAttribute('uv', new THREE.BufferAttribute(s.uv, 2)); g.setAttribute('tint', new THREE.BufferAttribute(s.tint, 4, true)); g.setAttribute('rm', new THREE.BufferAttribute(s.rm, 4, true)); g.setAttribute('lm', new THREE.BufferAttribute(s.lm, 2, true)); g.setIndex(new THREE.BufferAttribute(s.i, 1)); g.computeBoundingSphere(); g.computeBoundingBox(); return g; };

  // ---------- surfaces ----------
  const textures = new Map(), waiting = []; const tex = (name, srgb, wrap = true) => { const k = name + srgb + wrap; if (textures.has(k)) return textures.get(k); const t = new THREE.Texture(); t.flipY = false; t.wrapS = t.wrapT = wrap ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping; t.anisotropy = aniso; if (srgb) t.encoding = THREE.sRGBEncoding; textures.set(k, t);
    waiting.push(files.picture(name, { imageOrientation: 'flipY' }).then(async b => { if (touch && b.width > 512) b = await createImageBitmap(b, { resizeWidth: b.width >> 1, resizeHeight: b.height >> 1, premultiplyAlpha: 'none', colorSpaceConversion: 'none' }); t.image = b; t.generateMipmaps = true; t.needsUpdate = true; })); return t; };
  const lamps = [], skyViews = [], col = c => new THREE.Color(c[0], c[1], c[2]);
  const mats = W.mats.map((m, id) => { if (!m) return null; const side = m.two ? THREE.DoubleSide : THREE.FrontSide, Std = THREE.MeshStandardMaterial; let r;
    if (m.cls === 'surf') { r = new Std({ side, map: tex(`s/${m.surf}_a`, true), normalMap: tex(`s/${m.surf}_n`, false) }); r.normalScale.set(m.ns, m.ns); r.userData.pack = true; }
    else if (m.cls === 'atlas') { r = new Std({ side, map: tex('atlas_a', true, false), normalMap: tex('atlas_n', false, false) }); r.userData.pack = true; if (m.cut) { r.alphaTest = 0.5; r.userData.leaf = true; } }
    else if (m.cls === 'image') { r = new Std({ side, map: m.img != null ? tex('i/' + m.img, true, !!m.wrap) : null, normalMap: m.nimg != null ? tex('i/' + m.nimg, false, true) : null }); if (m.nimg != null) r.normalScale.set(m.ns, m.ns); if (m.emap) { r.emissiveMap = r.map; r.emissive.copy(col(m.em)); r.emissiveIntensity = m.ei; } }
    else if (m.cls === 'glow') { r = new Std({ side, color: col(m.color), emissive: col(m.em), emissiveIntensity: m.ei }); const k = { 2.6: 3, 1.5: 0.95, 0.65: 0.65, 1.7: 1.7, 0.45: 0.45 }[m.ei]; if (k) lamps.push([r, k]); }
    else if (m.cls === 'coat') r = new THREE.MeshPhysicalMaterial({ side, clearcoat: 0.8, clearcoatRoughness: 0.12 });
    else if (m.cls === 'flat') r = new Std({ side });
    else { const o = { side, color: col(m.color), transparent: m.tr, opacity: m.op, alphaTest: m.at, depthWrite: m.dw, map: m.img != null ? tex('i/' + m.img, true, !!m.rep && m.rep[0] > 1) : null }; if (m.cls === 'basic') { r = new THREE.MeshBasicMaterial(o); if (A.sky.includes(m.id)) skyViews.push(r); r.userData.c = r.color.clone(); } else { r = new Std({ ...o, normalMap: m.nimg != null ? tex('i/' + m.nimg, false, true) : null }); if (m.emap) { r.emissiveMap = r.map; r.emissive.copy(col(m.em)); r.emissiveIntensity = m.ei; } } }
    if (r.isMeshStandardMaterial) { r.roughness = 1; r.metalness = 1; } return r; });
  const leafDepth = new Map(), depthFor = m => { if (!leafDepth.has(m)) leafDepth.set(m, new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: m.map, alphaTest: 0.5, side: THREE.DoubleSide })); return leafDepth.get(m); };

  // ---------- groups that move or can be hidden ----------
  const root = new THREE.Group(), groups = { '': root }, group = name => { if (!groups[name]) { groups[name] = new THREE.Group(); root.add(groups[name]); } return groups[name]; }; scene.add(root);
  const ceilGroup = group('ceil'), street = group('street'), liftG = group('lift'), skirt = group('skirt'), gate = group('gate'), stats = { pieces: 0, triangles: 0 };
  const doors = kind => A[kind].map((d, i) => { const name = `${kind}:${i}`, pivot = group(name); new THREE.Matrix4().fromArray(d.pivot).decompose(pivot.position, pivot.quaternion, pivot.scale); pivot.rotation.setFromQuaternion(pivot.quaternion, 'YXZ'); const [a, b] = W.slab[name], s = [0, 1, 2].map(k => Math.max(0.05, b[k] - a[k])), slab = new THREE.Mesh(new THREE.BoxGeometry(...s)); slab.position.set((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2); slab.visible = false; pivot.add(slab); return { ...d, base: kind === 'swing' ? pivot.rotation.y - (d.hingeLeft ? -1 : 1) * d.ang : 0, pivot, slab, ...(d.dyn ? { strip: A.dyn[d.dyn[0]], leaf: A.dyn[d.dyn[1]] } : {}) }; });
  const genDoors = doors('gen'), restDoors = doors('rest'), swingDoors = doors('swing');
  const put = (g, parent, m, tags, cast, ro) => { const o = new THREE.Mesh(g, mats[m]); if (tags) o.userData.tags = tags.split('+'); o.castShadow = !!cast; o.receiveShadow = true; o.renderOrder = ro || 0; if (mats[m].userData.leaf) o.customDepthMaterial = depthFor(mats[m]); parent.add(o); stats.pieces++; stats.triangles += g.index.count / 3; return o; };
  // furniture that can be moved or hidden on its own is drawn together with everything else until someone touches it; then its triangles are lifted out
  const owned = new Map(), claim = (o, id, v0, nv, i0, ni) => { if (!owned.has(id)) owned.set(id, []); owned.get(id).push([o, v0, nv, i0, ni]); };
  let t = performance.now(); const breathe = async () => { if (performance.now() - t > 60) { await new Promise(r => setTimeout(r)); t = performance.now(); } };   // keeps the loading animation moving
  for (const b of W.batches) { const o = put(geometry(shape(b)), group(b.g), b.m, b.tags, b.cast, b.ro); o.userData.paged = !!b.l; if (b.own) b.own.forEach(q => claim(o, ...q)); if (b.mir) { o.matrixAutoUpdate = false; o.matrix.fromArray(b.mir); o.matrix.decompose(o.position, o.quaternion, o.scale); o.matrixAutoUpdate = true; stage.addMirror(o); } await breathe(); }
  skirt.position.set(...W.skirt);

  // ---------- detailed models: stored once, copied to every place they stand, then joined by material and area ----------
  // folding tables, nesting chairs and the teacher are not joined: units.js draws all the tables with one set of shapes, all the chairs with another
  const units = {}, unitParts = {}, loose = own => own && A.pieces[own] && A.pieces[own].kind;
  { const parts = W.models.map(l => l.map(q => ({ ...q, s: shape(q) }))), bins = new Map(); W.models.forEach((l, k) => { if (/^(fbase|ftop|fpanel|nchair|nseat|teacher)$/.test(W.names[k])) unitParts[W.names[k]] = parts[k].map(q => ({ geo: geometry(q.s), far: q.far ? geometry(shape(q.far)) : null, mat: mats[q.m], cast: !!q.cast, depth: mats[q.m].userData.leaf ? depthFor(mats[q.m]) : null })); });
    for (const [k, tags, M, own] of W.placed) if (loose(own) && !units[own]) units[own] = { kind: A.pieces[own].kind, name: A.pieces[own].name, tags: tags.split('+'), x: M[9], z: M[11], r: Math.atan2(-M[2], M[0]) };
    for (const [k, tags, M, own] of W.placed.filter(q => !loose(q[3])).sort((a, b) => a[3] < b[3] ? -1 : a[3] > b[3] ? 1 : 0)) for (const q of parts[k]) { const key = [tags, q.m, q.cast, Math.floor(M[9] / 40), Math.floor(M[11] / 40)].join('|'); let b = bins.get(key); if (!b) bins.set(key, b = { tags, m: q.m, cast: q.cast, nv: 0, ni: 0, list: [] }); b.nv += q.nv; b.ni += q.ni; b.list.push([q, M, own]); }
    for (const b of bins.values()) { const p = new Float32Array(b.nv * 3), nor = new Int8Array(b.nv * 4), uv = new Float32Array(b.nv * 2), tint = new Uint16Array(b.nv * 4), rm = new Uint8Array(b.nv * 4), ix = new Uint32Array(b.ni); let v = 0, e = 0; const mine = new Map();
      for (const [q, M, own] of b.list) { if (own) { const r = mine.get(own) || mine.set(own, [v, 0, e, 0]).get(own); r[1] += q.nv; r[3] += q.ni; } const s = q.s, det = M[0] * (M[4] * M[8] - M[5] * M[7]) - M[3] * (M[1] * M[8] - M[2] * M[7]) + M[6] * (M[1] * M[5] - M[2] * M[4]); uv.set(s.uv, v * 2); tint.set(s.tint, v * 4); rm.set(s.rm, v * 4);
        for (let i = 0; i < s.n; i++) { const x = s.p[i * 3], y = s.p[i * 3 + 1], z = s.p[i * 3 + 2], o = (v + i) * 3; p[o] = M[0] * x + M[3] * y + M[6] * z + M[9]; p[o + 1] = M[1] * x + M[4] * y + M[7] * z + M[10]; p[o + 2] = M[2] * x + M[5] * y + M[8] * z + M[11]; const a = s.nor[i * 4], c = s.nor[i * 4 + 1], d = s.nor[i * 4 + 2], X = M[0] * a + M[3] * c + M[6] * d, Y = M[1] * a + M[4] * c + M[7] * d, Z = M[2] * a + M[5] * c + M[8] * d, L = 127 / (Math.hypot(X, Y, Z) || 1); nor[(v + i) * 4] = X * L; nor[(v + i) * 4 + 1] = Y * L; nor[(v + i) * 4 + 2] = Z * L; }
        if (det < 0) for (let i = 0; i < s.i.length; i += 3) { ix[e + i] = s.i[i] + v; ix[e + i + 1] = s.i[i + 2] + v; ix[e + i + 2] = s.i[i + 1] + v; } else for (let i = 0; i < s.i.length; i++) ix[e + i] = s.i[i] + v; v += s.n; e += s.i.length; }
      const o = put(geometry({ p, nor, uv, tint, rm, lm: new Uint16Array(b.nv * 2).fill(65535), i: ix }), root, b.m, b.tags, b.cast, 0); mine.forEach((r, id) => claim(o, id, ...r)); await breathe(); } }

  const parts = (id, all) => [...owned].filter(([k]) => k === id || (all && k.startsWith(id + '/'))).flatMap(q => q[1]), pieces = {};
  for (const [id, info] of Object.entries(A.pieces || {})) { const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; parts(id, true).forEach(([o, v0, nv]) => { const p = o.geometry.attributes.position.array; for (let i = v0 * 3; i < (v0 + nv) * 3; i++) { const k = i % 3; if (p[i] < lo[k]) lo[k] = p[i]; if (p[i] > hi[k]) hi[k] = p[i]; } }); if (hi[0] > lo[0]) pieces[id] = { ...info, lo, hi, tags: parts(id)[0][0].userData.tags || [] }; }
  // -> the piece as meshes of its own, measured from (x, z). take: also removes it from where it stood
  const liftOut = (id, x, z, take) => parts(id, take).map(([o, v0, nv, i0, ni]) => { const g = o.geometry, n = new THREE.BufferGeometry(); for (const k of ['position', 'normal', 'uv', 'tint', 'rm', 'lm']) { const a = g.attributes[k]; n.setAttribute(k, new THREE.BufferAttribute(a.array.slice(v0 * a.itemSize, (v0 + nv) * a.itemSize), a.itemSize, a.normalized)); }
    const p = n.attributes.position.array; for (let i = 0; i < p.length; i += 3) { p[i] -= x; p[i + 2] -= z; } n.setIndex(new THREE.BufferAttribute(g.index.array.slice(i0, i0 + ni).map(v => v - v0), 1)); n.computeBoundingSphere(); n.computeBoundingBox(); if (take) { g.index.array.fill(0, i0, i0 + ni); g.index.needsUpdate = true; }
    const m = new THREE.Mesh(n, o.material); m.castShadow = o.castShadow; m.receiveShadow = true; m.renderOrder = o.renderOrder; if (o.customDepthMaterial) m.customDepthMaterial = o.customDepthMaterial; return m; });

  // an unseen roof above the ceilings stops the sun creeping in over the tops of the walls
  { const lid = new THREE.MeshBasicMaterial({ transparent: true, colorWrite: false, depthWrite: false, side: THREE.DoubleSide }); lid.shadowSide = THREE.DoubleSide; W.lid.forEach(q => { const o = new THREE.Mesh(geometry(shape(q)), lid); o.castShadow = true; ceilGroup.add(o); }); }
  await Promise.all(waiting); scene.updateMatrixWorld(true); stage.glow.push(...lamps);

  // ---------- where you can stand, and how high the floor is there ----------
  const { PIT, STR, LIFT, TREADS } = A, P = window.PLAN, lift = { y: -3, target: -3, dwell: 0, latch: false }, inLift = (x, z) => x >= LIFT.x0 && x <= LIFT.x1 && z >= LIFT.z0 && z <= LIFT.z1;
  const inPoly = (x, z, p) => { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) { const [xi, zi] = p[i], [xj, zj] = p[j]; if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) c = !c; } return c; };
  const heightAt = (x, z) => { if (x >= PIT.x0 && x <= PIT.x1 + 0.01 && z >= PIT.z0 && z <= PIT.z1) return inLift(x, z) ? lift.y : -3; if (x >= STR.x0 && x < PIT.x0 && z >= STR.z0 && z <= STR.z1) { for (const [a, b, h] of TREADS) if (x >= a && x < b) return h; return 0; } return inPoly(x, z, P.footprint) ? 0 : -3; };
  return { root, units, unitParts, ceilGroup, street, liftG, skirt, gate, genDoors, restDoors, swingDoors, lift, inLift, heightAt, PIT, STR, LIFT, D: A.D, I0: A.I0, I1: A.I1, skyViews, dyn: A.dyn, tagRects: A.tagRects, pieces, liftOut, coll: await files.unzip('coll'), stats, light: W.lm };
};
