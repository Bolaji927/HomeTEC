/* Hands the finished blueprint to Blender: every part with its place, surface and signs, and a marker for each piece of furniture that Blender swaps for a detailed model.
   Only used by blender/1_export.mjs (address ends in ?export). */
if (/[?&]export/.test(location.search)) window.HT_EXPORT = (() => {
  const SURF = ['wood', 'pine', 'butcher', 'ply', 'osb', 'weave', 'mesh', 'carpet', 'terrazzo', 'hex', 'brushed', 'paint', 'plastic', 'concrete', 'asphalt', 'grass', 'brick', 'brickPaint', 'block', 'aggregate', 'slab', 'acoustic', 'subway', 'peg', 'cork', 'plank', 'quartz', 'marmo', 'fur'];
  const plain = a => a.map(v => v && v.isMaterial ? { mat: v.uuid } : v && typeof v === 'object' && !Array.isArray(v) ? null : v === undefined ? null : v);
  const hook = C => { const K = C.K, stamp = K.stamp;
    K.stamp = (key, ...r) => { const g = stamp(key, ...r); g.userData.asset = { key }; return g; };
    // wrap the shared furniture functions: whatever they add goes into a marked group
    const wrapF = F => { for (const k of Object.keys(F)) { const f = F[k]; if (typeof f !== 'function' || ['rr', 'plant', 'taskChair', 'meetChair', 'guestChair', 'cafeChair', 'nestChair'].includes(k)) continue;
      F[k] = (A, ...a) => { if (!A || !A.g) { const n = K.R.g.children.length, r = f(A, ...a); for (const c of K.R.g.children.slice(n)) c.userData.asset = { key: k, args: plain([A, ...a]) }; return r; } const g = new C.THREE.Group(); g.userData.asset = { key: k, args: plain(a) }; A.g.add(g); return f(K.wrap(g), ...a); }; } };
    const m0 = HT.models[0]; HT.models[0] = c => { m0(c); wrapF(c.F); };
    C.asset = (key, A, x, y, z, ry, build, args) => { const q = A.sub(x, y, z, ry); q.g.userData.asset = { key, args }; build(q); return q; }; };
  const run = async ({ C, K, root, coll, tagRects, dyn }) => {
    const { THREE } = C, bin = []; let off = 0; const put = a => { const o = off; bin.push(a); off += a.byteLength; return o; };
    const surf = new Map(); SURF.forEach(n => { const t = K.surf(n); [t.map, t.normalMap, t.roughnessMap].forEach(x => x && surf.set(x, n)); });
    const names = new Map(Object.entries(K.M).map(([k, m]) => [m, k])), imgs = [], imgOf = new Map(), blobs = [];
    const image = async t => { if (!t || !t.image) return null; const c = t.image; if (imgOf.has(c)) return imgOf.get(c); let cv = c; if (!c.toBlob) { cv = document.createElement('canvas'); cv.width = c.width; cv.height = c.height; cv.getContext('2d').drawImage(c, 0, 0); } const b = await new Promise(r => cv.toBlob(r, 'image/png')); const i = imgs.length; imgs.push([cv.width, cv.height]); imgOf.set(c, i); blobs.push(b); return i; };
    const mats = [], mi = new Map(), geos = [], gi = new Map(), nodes = [], ni = new Map();
    const matId = async m => { if (mi.has(m)) return mi.get(m); const i = mats.length; mi.set(m, i); const r = { id: i, uuid: m.uuid, name: names.get(m) || null, type: m.type, color: m.color ? m.color.toArray() : [1, 1, 1], rough: m.roughness ?? 1, metal: m.metalness ?? 0, em: m.emissive ? m.emissive.toArray() : [0, 0, 0], ei: m.emissiveIntensity ?? 0, emap: !!m.emissiveMap, tr: m.transparent, op: m.opacity, dw: m.depthWrite, at: m.alphaTest, side: m.side, cc: m.clearcoat || 0 }; mats.push(r);
      const s = surf.get(m.map) || surf.get(m.normalMap); if (s) { r.surf = s; r.ns = m.normalScale ? m.normalScale.x : 1; r.hasMap = !!m.map; } else { r.map = await image(m.map); r.nmap = await image(m.normalMap); if (m.map) { r.rep = m.map.repeat.toArray(); r.off = m.map.offset.toArray(); r.wrap = m.map.wrapS === THREE.RepeatWrapping; } else if (m.normalMap) { r.rep = m.normalMap.repeat.toArray(); r.wrap = true; } r.ns = m.normalScale ? m.normalScale.x : 1; } return i; };
    const geoId = g => { if (gi.has(g)) return gi.get(g); const p = g.attributes.position, n = g.attributes.normal, u = g.attributes.uv, i = geos.length; gi.set(g, i); if (!n) g.computeVertexNormals(); const f = a => new Float32Array(a.array.buffer.slice(a.array.byteOffset, a.array.byteOffset + a.count * a.itemSize * 4)); geos.push({ nv: p.count, p: put(f(p)), n: put(f(g.attributes.normal)), u: u ? put(f(u)) : -1, ni: g.index ? g.index.count : p.count, i: put(g.index ? new Uint32Array(g.index.array) : Uint32Array.from({ length: p.count }, (_, k) => k)) }); return i; };
    root.updateMatrixWorld(true);
    const special = new Map(); const mark = (o, k) => { if (o) special.set(o, k); };
    [['gen', C.genDoors], ['rest', C.restDoors], ['swing', C.swingDoors]].forEach(([k, l]) => l.forEach((d, i) => { mark(d.pivot, `${k}:${i}`); mark(d.slab, `slab:${k}:${i}`); }));
    mark(C.liftG, 'lift'); mark(C.skirt, 'skirt'); mark(C.gate, 'gate'); mark(C.ceilGroup, 'ceil'); mark(C.street, 'street'); mark(C.ground, 'ground'); mark(C.contact, 'contact'); C.floors.forEach((f, i) => mark(f, 'floor:' + i));
    const list = []; const walk = (o, ctx) => { const c = { ...ctx }; if (o.userData.tags) { c.tags = o.userData.tags; c.piece = o.userData.piece; } if (o.userData.asset) { const id = nodes.length; nodes.push({ id, key: o.userData.asset.key, args: o.userData.asset.args || null, m: o.matrixWorld.toArray(), up: c.asset, tags: c.tags, piece: c.piece, grp: c.grp }); c.asset = id; }
      const s = special.get(o); if (s) { if (/^(gen|rest|swing|lift|skirt|gate|ceil|street)/.test(s) && !/^slab/.test(s)) c.grp = s; else c.sp = s; }
      if (o.isMesh) list.push([o, c]); o.children.forEach(k => walk(k, c)); };
    root.children.forEach(o => walk(o, { tags: null, asset: -1, grp: null, sp: null }));
    const meshes = []; for (const [o, c] of list) { const m = Array.isArray(o.material) ? o.material[0] : o.material; meshes.push({ g: geoId(o.geometry), mat: await matId(m), m: o.matrixWorld.toArray(), a: c.asset, tags: c.tags, piece: c.piece, grp: c.grp, sp: c.sp, vis: o.visible, ro: o.renderOrder, cast: o.castShadow, mir: !!o.userData.plain || undefined }); }
    const roofs = C.roofs.map(g => geoId(g)), P4 = o => o.matrixWorld.toArray(), D = (l, f) => l.map(d => ({ pivot: P4(d.pivot), dyn: d.strip ? [dyn.indexOf(d.strip), dyn.indexOf(d.leaf)] : null, open: d.open, ang: d.ang, ...f(d) }));
    const app = { PIT: C.PIT, STR: C.STR, LIFT: C.LIFT, TREADS: C.TREADS, D: C.D, I0: C.I0, I1: C.I1, IWIN: C.IWIN, SKY: C.SKYLIGHTS, ST: C.ST, dyn, tagRects, pieces: C.pieces, sky: (C.skyViews || []).map(m => mi.get(m)), out: C.out, foliage: C.foliage && C.foliage.isMaterial ? 1 : 0,
      gen: D(C.genDoors, d => ({ thO: d.thO, cx: d.cx, cz: d.cz, isExit: !!d.isExit })), rest: D(C.restDoors, d => ({ ux: d.ux })), swing: D(C.swingDoors, d => ({ hingeLeft: !!d.hingeLeft })) };
    await fetch('/coll.bin', { method: 'POST', body: coll }); await fetch('/blueprint.bin', { method: 'POST', body: new Blob(bin) }); for (let i = 0; i < blobs.length; i++) await fetch(`/img${i}.png`, { method: 'POST', body: blobs[i] });
    await fetch('/blueprint.json', { method: 'POST', body: JSON.stringify({ mats, geos, nodes, meshes, roofs, imgs, app }) });
    return `${meshes.length} parts, ${geos.length} shapes, ${mats.length} surfaces, ${imgs.length} pictures, ${nodes.length} furniture markers, ${(off / 1e6).toFixed(1)} MB`; };
  return { hook, run };
})();
