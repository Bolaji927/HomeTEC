/* The folding tables, the nesting chairs and the teacher. There can be a hundred of them in view, so every kind is drawn as many copies of one set of shapes, with lighter shapes for those far away.
   What each piece is shaped like and how it folds lives here; props.js decides where they stand. Hinges and sizes match blender/folding.py. Feet, y up; +z of a table or a chair is the side people sit on. */
window.HT = window.HT || {};
HT.UNIT = {
  // name, footprint (half width, half depth), height, size in inches; dz: how far the middle of the footprint lies from the model's own origin
  table: [{ name: 'Table', many: 'Tables', size: [54, 27, 29.5], hw: 2.25, hd: 1.125, h: 2.46, dz: 0 }, { name: 'Folded table', many: 'Tables', size: [54, 20, 41], hw: 2.25, hd: 0.82, h: 3.4, dz: 0 }],
  chair: [{ name: 'Chair', many: 'Chairs', size: [22, 24, 37], hw: 0.92, hd: 1.0, h: 3.08, dz: 0.08 }],
  person: [{ name: 'Teacher', size: [19, 12, 68], hw: 0.8, hd: 0.5, h: 5.67, dz: 0 }],
};
HT.createUnits = ({ THREE, stage, parts, shade }) => {
  const HP = Math.PI / 2, FAR = 17, M = () => new THREE.Matrix4(), base = M(), t = M(), rx = M(), out = M(), zero = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), q = new THREE.Quaternion(), one = new THREE.Vector3(1, 1, 1), at = new THREE.Vector3();
  // every part of a piece: which model, and where it goes for a fold of 0 (open) to 1 (folded)
  const PARTS = {
    table: [['fbase', null], ['ftop', f => t.makeTranslation(0, 2.24, 0).multiply(rx.makeRotationX(-HP * f))], ['fpanel', f => t.makeTranslation(0, 0, -0.34 + 0.32 * f)]],
    chair: [['nchair', null], ['nseat', f => t.makeTranslation(0, 1.42, 0.2).multiply(rx.makeRotationX(1.7104 * f))]],
    person: [['teacher', null]],
  };
  const root = new THREE.Group(), copies = new Map(), look = m => { if (!copies.has(m)) copies.set(m, m.clone()); return copies.get(m); }; stage.scene.add(root);
  let items = [], pools = [], pads = [], dirty = true; const seen = new THREE.Vector3(1e9, 0, 0);
  const instanced = (geo, mat, attr, cast) => { const m = new THREE.InstancedMesh(geo, mat, 0); m.instanceMatrix = attr; m.frustumCulled = false; m.castShadow = cast; m.receiveShadow = true; root.add(m); return m; };
  const attrOf = n => { const a = new THREE.InstancedBufferAttribute(new Float32Array(n * 16), 16); a.setUsage(THREE.DynamicDrawUsage); return a; };
  const start = list => { items = list; for (const kind in PARTS) { const n = items.filter(c => c.kind === kind).length; if (!n) continue;
      for (const [name, place] of PARTS[kind]) { const P = parts[name] || [], near = attrOf(n), far = P.some(p => p.far) ? attrOf(n) : null; pools.push({ kind, place, near, far, nearM: P.map(p => { const m = instanced(p.geo, look(p.mat), near, p.cast); if (p.depth) m.customDepthMaterial = p.depth; return m; }), farM: far ? P.map(p => instanced(p.far || p.geo, look(p.mat), far, p.cast)) : [] }); } }
    const flat = new THREE.PlaneGeometry(1, 1); flat.rotateX(-HP); const faint = shade.clone(); faint.opacity = 0.62;
    pads = [[shade.clone(), c => c.kind !== 'chair'], [faint, c => c.kind === 'chair']].map(([mat, of]) => { const attr = attrOf(items.length), m = instanced(flat, mat, attr, false); m.receiveShadow = false; m.renderOrder = 1; return { of, attr, m }; }); };
  // moves hinges along and hands the positions to the graphics card; -> true while something is still folding
  const tick = (dt, eye) => { let moving = false; for (const c of items) { const to = c.f || c.up ? 1 : 0; if (c.fa !== to) { const s = dt * 2.6; c.fa = Math.abs(to - c.fa) <= s ? to : c.fa + Math.sign(to - c.fa) * s; dirty = moving = true; } }
    if (!dirty && Math.hypot(eye.x - seen.x, eye.y - seen.y, eye.z - seen.z) < 1.5) return false; seen.copy(eye); dirty = false;
    for (const p of pools) { let n = 0, m = 0; for (const c of items) { if (c.kind !== p.kind || !c.on) continue; const k = c.fa * c.fa * (3 - 2 * c.fa), u = HT.UNIT[c.kind][0], s = Math.sin(c.r), w = Math.cos(c.r);
        base.compose(at.set(c.x - u.dz * s, c.y, c.z - u.dz * w), q.setFromAxisAngle(up, c.r), one); if (p.place) base.multiply(p.place(k));
        if (p.far && Math.hypot(c.x - eye.x, c.y + 2 - eye.y, c.z - eye.z) > FAR) base.toArray(p.far.array, 16 * m++); else base.toArray(p.near.array, 16 * n++); }
      p.near.needsUpdate = true; if (p.far) p.far.needsUpdate = true; p.nearM.forEach(o => { o.count = n; o.visible = n > 0; }); p.farM.forEach(o => { o.count = m; o.visible = m > 0; }); }
    for (const p of pads) { let n = 0; for (const c of items) if (c.on && p.of(c) && (c.kind !== 'table' || c.away)) { out.compose(at.set(c.x, c.y + 0.012, c.z), q.setFromAxisAngle(up, c.r), one.set(c.hw * 2 + 0.7, 1, c.hd * 2 + 0.7)); one.set(1, 1, 1); out.toArray(p.attr.array, 16 * n++); } p.attr.needsUpdate = true; p.m.count = n; p.m.visible = n > 0; }
    return moving || 'once'; };
  return { root, start, tick, touch: () => { dirty = true; } };
};
