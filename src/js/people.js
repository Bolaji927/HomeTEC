/* The people: fifteen visitors, four teachers and the Program Director, made in Blender (blender/people.py) and packed by blender/people_pack.py. Each stands ready in a few poses;
   the one asked for is unpacked the first time it is needed. props.js decides who is where. Feet, y up; a figure looks towards -z, and one that sits shares its origin with the chair. */
window.HT = window.HT || {};
HT.POSES = [['stand', 'Standing'], ['stand_point', 'Pointing'], ['stand_table', 'Hands on the table'], ['sit', 'Sitting'], ['sit_point', 'Sitting, pointing'], ['sit_table', 'Sitting, hands on the table'], ['desk', 'At the desk']];
// the Program Director's own chair in office 115: where it stands (blueprint/js/offices.js), and who belongs in it
HT.DESK = { who: 'director', x: 2.8, z: 18.275, r: Math.PI, name: 'Program Director’s chair' };
HT.createPeople = async ({ THREE, stage, wake, shadows }) => {
  const files = await HT.openFiles('people'), list = JSON.parse(new TextDecoder().decode(files.raw('people'))), made = new Map(), PS = 2048, SHARP = 9, BLUR = 13;

  // ---------- numbers and shapes ----------
  const open = async id => { const b = await files.unzip('w/' + id), hl = new DataView(b.buffer).getUint32(0, true), h = JSON.parse(new TextDecoder().decode(b.subarray(4, 4 + hl))), data = b.subarray(4 + hl);
    const read = (name, n) => { const [off, k, w] = h.at[name], out = new Int32Array(n * k); let p = off; for (let c = 0; c < k; c++) { let v = 0; for (let i = 0; i < n; i++) { let z = data[p + i]; for (let b_ = 1; b_ < w[c]; b_++) z |= data[p + i + n * b_] << 8 * b_; v += z & 1 ? -((z >>> 1) + 1) : z >>> 1; out[i * k + c] = v; } p += n * w[c]; } return out; };
    return { h, read }; };
  const unit = (a, i) => { const l = Math.hypot(a[i], a[i + 1], a[i + 2]) || 1; a[i] /= l; a[i + 1] /= l; a[i + 2] /= l; };
  // the direction of the surface at every point, by area and across the seams of the picture (weld: points that share a place)
  const facing = (p, I, weld, m) => { const s = new Float64Array(m * 3); for (let i = 0; i < I.length; i += 3) { const a = I[i] * 3, b = I[i + 1] * 3, c = I[i + 2] * 3, x = p[b] - p[a], y = p[b + 1] - p[a + 1], z = p[b + 2] - p[a + 2], u = p[c] - p[a], v = p[c + 1] - p[a + 1], w = p[c + 2] - p[a + 2], n = [y * w - z * v, z * u - x * w, x * v - y * u]; for (const k of [a, b, c]) { const o = weld[k / 3] * 3; s[o] += n[0]; s[o + 1] += n[1]; s[o + 2] += n[2]; } } for (let i = 0; i < s.length; i += 3) unit(s, i); return s; };
  const shapes = async id => { const { h, read } = await open(id), n = h.n, I = new Uint16Array(read('i', h.t * 3)), B = read('p', n), base = new Float64Array(n * 3).map((_, i) => B[i] / PS), N0 = read('n', n), A0 = read('a', n), G = read('g', n), uv = new Float32Array(read('u', n)).map(v => v / 4096), part = read('l', n), first = new Int32Array(n).fill(-1), weld = new Int32Array(n), seen = new Map();
    for (let i = 0; i < n; i++) { const k = `${B[i * 3]},${B[i * 3 + 1]},${B[i * 3 + 2]}`; if (!seen.has(k)) seen.set(k, seen.size); weld[i] = seen.get(k); } for (let i = 0; i < I.length; i += 3) for (let k = 0; k < 3; k++) if (first[I[i + k]] < 0) first[I[i + k]] = I[i + (k + 1) % 3];
    const at = (a, w, i, x, y, z) => a[i] * x + a[i + 1] * y + a[i + 2] * z, side = (p, W, i, out) => { const o = weld[i] * 3, f = first[i] * 3, j = i * 3, x = p[f] - p[j], y = p[f + 1] - p[j + 1], z = p[f + 2] - p[j + 2], d = x * W[o] + y * W[o + 1] + z * W[o + 2]; out[0] = x - W[o] * d; out[1] = y - W[o + 1] * d; out[2] = z - W[o + 2] * d; unit(out, 0); out[3] = W[o + 1] * out[2] - W[o + 2] * out[1]; out[4] = W[o + 2] * out[0] - W[o] * out[2]; out[5] = W[o] * out[1] - W[o + 1] * out[0]; out[6] = W[o]; out[7] = W[o + 1]; out[8] = W[o + 2]; };
    // every direction of the standing figure as seen from its own surface, so that it can be carried over to another pose
    const W0 = facing(base, I, weld, seen.size), own = new Float32Array(n * 3), F = new Float64Array(9); for (let i = 0; i < n; i++) { side(base, W0, i, F); const x = N0[i * 3] / 127, y = N0[i * 3 + 1] / 127, z = N0[i * 3 + 2] / 127; for (let k = 0; k < 3; k++) own[i * 3 + k] = at(F, 0, k * 3, x, y, z); }
    const index = new THREE.BufferAttribute(I, 1), shared = { uv: new THREE.BufferAttribute(uv, 2), tint: new THREE.BufferAttribute(new Uint16Array(n * 4).fill(16384), 4, true), lm: new THREE.BufferAttribute(new Uint16Array(n * 2).fill(65535), 2, true) }, ready = {};
    const pose = name => { if (ready[name]) return ready[name]; const p = new Float32Array(n * 3), nor = new Int8Array(n * 4), rm = new Uint8Array(n * 4), stand = name === 'stand', da = stand ? null : read(name + ':a', n);
      for (let i = 0; i < n; i++) { rm[i * 4] = G[i] >> 1; rm[i * 4 + 2] = (A0[i] + (da ? da[i] : 0)) * 255 / 63; rm[i * 4 + 3] = 255; }
      if (stand) { p.set(base); for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) nor[i * 4 + k] = N0[i * 3 + k]; }
      else { const R = read(name + ':r', h.k), rest = read(name + ':p', n), fix = read(name + ':n', n), M = new Float64Array(h.k * 12), q = new Float64Array(n * 3);
        for (let j = 0; j < h.k; j++) { const o = j * 7, l = Math.hypot(R[o], R[o + 1], R[o + 2], R[o + 3]), a = R[o] / l, b = R[o + 1] / l, c = R[o + 2] / l, d = R[o + 3] / l; M.set([1 - 2 * (c * c + d * d), 2 * (b * c - a * d), 2 * (b * d + a * c), R[o + 4] / 1024, 2 * (b * c + a * d), 1 - 2 * (b * b + d * d), 2 * (c * d - a * b), R[o + 5] / 1024, 2 * (b * d - a * c), 2 * (c * d + a * b), 1 - 2 * (b * b + c * c), R[o + 6] / 1024], j * 12); }
        for (let i = 0; i < n; i++) { const o = part[i] * 12, j = i * 3; for (let k = 0; k < 3; k++) p[j + k] = q[j + k] = at(M, 0, o + k * 4, base[j], base[j + 1], base[j + 2]) + M[o + k * 4 + 3] + rest[j + k] / PS; }
        const W = facing(q, I, weld, seen.size), v = new Float64Array(3); for (let i = 0; i < n; i++) { side(q, W, i, F); const j = i * 3; for (let k = 0; k < 3; k++) v[k] = own[j] * F[k] + own[j + 1] * F[3 + k] + own[j + 2] * F[6 + k] + fix[j + k] / 31; unit(v, 0); for (let k = 0; k < 3; k++) nor[i * 4 + k] = v[k] * 127; } }
      const g = new THREE.BufferGeometry(); g.setIndex(index); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 4, true)); g.setAttribute('rm', new THREE.BufferAttribute(rm, 4, true)); for (const k in shared) g.setAttribute(k, shared[k]);
      g.addGroup(0, h.cut * 3, 0); g.addGroup(h.cut * 3, (h.soft - h.cut) * 3, 1); g.addGroup(h.soft * 3, (h.t - h.soft) * 3, 2); g.computeBoundingSphere(); g.computeBoundingBox(); return ready[name] = g; };
    return pose; };

  // ---------- one figure: solid parts, hair and glasses cut out by the picture, and brows, lashes and badges that lie on top ----------
  const small = { resizeWidth: 1024, resizeHeight: 1024, resizeQuality: 'high' }, look = (id, big) => files.picture(`w/${id}_a`, { imageOrientation: 'flipY', ...(big ? {} : small) });
  const figure = id => { if (made.has(id)) return made.get(id); const w = { id, big: false, mesh: null }; made.set(id, w);
    w.ready = (async () => { const [pose, a, b] = await Promise.all([shapes(id), look(id, false), files.picture(`w/${id}_n`, { imageOrientation: 'flipY' })]), tex = (img, srgb) => { const t = new THREE.Texture(img); t.flipY = false; t.anisotropy = stage.aniso; if (srgb) t.encoding = THREE.sRGBEncoding; t.needsUpdate = true; return t; }, map = tex(a, true), normalMap = tex(b), S = o => new THREE.MeshStandardMaterial({ map, roughness: 1, metalness: 1, side: THREE.DoubleSide, ...o });
      const mats = [S({ normalMap }), S({ alphaTest: 0.3, alphaToCoverage: true }), S({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })]; mats[0].normalScale.set(0.8, 0.8);
      const m = new THREE.Mesh(pose('stand'), mats); m.castShadow = m.receiveShadow = true; m.customDepthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map, alphaTest: 0.3, side: THREE.DoubleSide }); stage.rad.attach(m); Object.assign(w, { pose, map, mesh: m }); return w; })(); w.ready.catch(() => made.delete(id)); return w; };
  const warm = async ids => { for (const id of ids) await figure(id).ready.catch(() => {}); };   // fetched ahead, one after the other, before they are needed
  // puts the figure of a piece (props.js) in the pose it should have, or takes it out of sight; -> nothing to wait for
  const show = c => { const id = c.who.id; if (!c.on) { if (c.fig) c.fig.visible = false; return; } const pose = () => HT.POSES[c.f][0];
    if (c.fig) { const g = made.get(id).pose(pose()); c.fig.geometry = g; c.fig.visible = true; return; }
    if (c.wait) return; c.wait = true; figure(id).ready.then(w => { c.fig = w.mesh; c.fig.userData.crate = c; c.obj.add(c.fig); show(c); shadows(); wake(600); }).catch(e => { c.wait = false; console.error('person', id, e); }); };
  // up close a figure wears its full-size picture, further away a quarter of it
  const tick = (l, eye) => { if (stage.touch) return; for (const c of l) { if (!c.on || !c.fig) continue; const w = made.get(c.who.id), d = Math.hypot(c.x - eye.x, c.y + 4 - eye.y, c.z - eye.z), big = d < (w.big ? BLUR : SHARP); if (big === w.big || w.busy) continue; w.busy = true; look(w.id, big).then(b => { const old = w.map.image; w.map.image = b; w.map.needsUpdate = true; w.big = big; w.busy = false; if (old && old.close) setTimeout(() => old.close(), 1500); wake(200); }).catch(() => { w.busy = false; }); } };
  const faces = new Map(), face = id => { if (!faces.has(id)) faces.set(id, URL.createObjectURL(new Blob([files.raw(`w/${id}_f`)], { type: 'image/avif' }))); return faces.get(id); };
  return { list, show, tick, face, warm };
};
