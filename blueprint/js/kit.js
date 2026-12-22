/* Modelling kit: bevelled geometry with real-world UVs (feet), procedural PBR surfaces, and a colour-managed material library.
   Every model in the building is assembled from these primitives, so edges catch light and grain follows each board. */
window.HT = window.HT || {};
HT.createKit = ({ THREE, root, aniso, redrawSigns }) => {
  let s_ = 1234567; const rnd = () => (s_ = s_ * 16807 % 2147483647) / 2147483647; const seed = v => v === undefined ? s_ : (s_ = v);   // the building always comes out the same; a rebuilt room puts the counter back so the rooms after it do not change
  const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
  const lin = c => new THREE.Color(c).convertSRGBToLinear();   // hex values are sRGB; shading happens in linear light

  // ====================================================== geometry ======================================================
  const geom = (pos, nor, uv, idx) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(nor), 3));
    g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(uv), 2)); g.setIndex(idx); return g;
  };
  const FACES = [[0, 1, 2, 1], [0, 2, 1, -1], [1, 2, 0, 1], [1, 0, 2, -1], [2, 0, 1, 1], [2, 1, 0, -1]];   // normal axis, u axis, v axis, sign (u x v = sign * n)
  // box with softly rounded edges. Grain (U) runs along the longest side; every piece samples a different part of the texture
  const rbox = (w, h, d, r = 0.02, world = null) => {
    const D = [w, h, d], mn = Math.min(w, h, d); r = Math.min(r, mn * 0.3); const plain = r < 0.0025;
    const L = w >= h && w >= d ? 0 : h >= d ? 1 : 2, ou = world ? 0 : rnd() * 9, ov = world ? 0 : rnd() * 9;
    const pos = [], nor = [], uv = [], idx = [], N = plain ? 2 : 4;
    FACES.forEach(([n, u, v, s]) => {
      const o = pos.length / 3;
      for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
        const su = i < N / 2 ? -1 : 1, sv = j < N / 2 ? -1 : 1, p = [0, 0, 0], q = [0, 0, 0];
        if (plain) { p[u] = su * D[u] / 2; p[v] = sv * D[v] / 2; p[n] = s * D[n] / 2; q[n] = s; }
        else {
          const bu = i === 0 ? -1 : i === 3 ? 1 : 0, bv = j === 0 ? -1 : j === 3 ? 1 : 0, l = Math.hypot(bu, bv, 1);
          q[u] = bu / l; q[v] = bv / l; q[n] = s / l;
          p[u] = su * (D[u] / 2 - r) + r * q[u]; p[v] = sv * (D[v] / 2 - r) + r * q[v]; p[n] = s * (D[n] / 2 - r) + r * q[n];
        }
        pos.push(...p); nor.push(...q);
        if (world) { const P = [p[0] + world[0], p[1] + world[1], p[2] + world[2]]; if (n === 1) uv.push(P[0], P[2]); else uv.push(n === 0 ? P[2] : P[0], P[1]); }
        else if (v === L) uv.push(p[v] + ou, p[u] + ov); else uv.push(p[u] + ou, p[v] + ov);
      }
      for (let j = 0; j < N - 1; j++) for (let i = 0; i < N - 1; i++) { const a = o + j * N + i, b = a + 1, c = a + N, e = c + 1; s > 0 ? idx.push(a, b, e, a, e, c) : idx.push(a, b, e, a, e, c); }
    });
    return geom(pos, nor, uv, idx);
  };
  // surface of revolution from an [r, y] profile; joints flatter than the crease angle are shaded smooth
  const lathe = (pts, seg = 24, crease = 0.75) => {
    const P = pts.filter((p, i) => !i || Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]) > 1e-5), sn = [];
    for (let i = 0; i < P.length - 1; i++) { const dx = P[i + 1][0] - P[i][0], dy = P[i + 1][1] - P[i][1], l = Math.hypot(dx, dy); sn.push([dy / l, -dx / l]); }
    const mix = (a, b) => { const c = a[0] * b[0] + a[1] * b[1]; if (c < Math.cos(crease)) return null; const x = a[0] + b[0], y = a[1] + b[1], l = Math.hypot(x, y); return [x / l, y / l]; };
    const pos = [], nor = [], uv = [], idx = []; let v = 0;
    for (let i = 0; i < P.length - 1; i++) {
      const n0 = (i && mix(sn[i - 1], sn[i])) || sn[i], n1 = (i < sn.length - 1 && mix(sn[i], sn[i + 1])) || sn[i], l = Math.hypot(P[i + 1][0] - P[i][0], P[i + 1][1] - P[i][1]), o = pos.length / 3, R = Math.max(P[i][0], P[i + 1][0]);
      for (let k = 0; k <= seg; k++) { const a = k / seg * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
        [[P[i], n0, v], [P[i + 1], n1, v + l]].forEach(([p, n, vv]) => { pos.push(p[0] * c, p[1], -p[0] * s); nor.push(n[0] * c, n[1], -n[0] * s); uv.push(vv, a * R); }); }
      for (let k = 0; k < seg; k++) { const a = o + k * 2; if (P[i][0] > 1e-6) idx.push(a, a + 2, a + 1); if (P[i + 1][0] > 1e-6) idx.push(a + 2, a + 3, a + 1); }
      v += l;
    }
    return geom(pos, nor, uv, idx);
  };
  const cyl = (r0, r1, h, seg = 20, c = 0.012) => { c = Math.min(c, h * 0.3, Math.max(r0, r1) * 0.35); const a = Math.min(c, r0 * 0.5), b = Math.min(c, r1 * 0.5); return lathe([[0, 0], [r0 - a, 0], [r0, a], [r1, h - b], [r1 - b, h], [0, h]], seg, 0.9); };
  const ball = (r, seg = 16, sy = 1) => { const n = Math.max(6, seg >> 1), p = []; for (let i = 0; i <= n; i++) { const t = -Math.PI / 2 + i / n * Math.PI; p.push([Math.max(0, Math.cos(t) * r), Math.sin(t) * r * sy]); } p[0][0] = p[n][0] = 0; return lathe(p, seg, 2); };
  // swept round tube through [x, y, z] points with filleted bends and flat caps
  const fillet = (pts, R, n = 6) => {
    const P = pts.map(p => V3(...p)), out = [P[0]];
    for (let i = 1; i < P.length - 1; i++) { const a = P[i - 1].clone().sub(P[i]), b = P[i + 1].clone().sub(P[i]), la = a.length(), lb = b.length(), t = Math.min(R, la * 0.48, lb * 0.48); if (t < 1e-4) continue;
      const p0 = P[i].clone().addScaledVector(a, t / la), p1 = P[i].clone().addScaledVector(b, t / lb); if (Math.abs(a.dot(b) / la / lb + 1) < 1e-4) { out.push(P[i]); continue; }
      for (let k = 0; k <= n; k++) { const u = k / n; out.push(p0.clone().multiplyScalar((1 - u) * (1 - u)).addScaledVector(P[i], 2 * u * (1 - u)).addScaledVector(p1, u * u)); } }
    out.push(P[P.length - 1]); return out;
  };
  const tube = (pts, r, { bend = 0.12, seg = 10, r1 = r, squash = 1, n = 6, rf = null } = {}) => {
    const P = (pts[0].isVector3 ? pts : fillet(pts, bend, n)), pos = [], nor = [], uv = [], idx = [], T = P.map((p, i) => P[Math.min(i + 1, P.length - 1)].clone().sub(P[Math.max(i - 1, 0)]).normalize());
    let N = Math.abs(T[0].y) < 0.9 ? V3(0, 1, 0) : V3(1, 0, 0); N.addScaledVector(T[0], -N.dot(T[0])).normalize(); let len = 0;
    P.forEach((p, i) => { if (i) { N.addScaledVector(T[i], -N.dot(T[i])).normalize(); len += p.distanceTo(P[i - 1]); } const B = T[i].clone().cross(N), rr = rf ? rf(len) : r + (r1 - r) * i / (P.length - 1);
      for (let k = 0; k <= seg; k++) { const a = k / seg * Math.PI * 2, c = Math.cos(a), s = Math.sin(a); const nx = V3(0, 0, 0).addScaledVector(N, c).addScaledVector(B, s); pos.push(p.x + N.x * c * rr * squash + B.x * s * rr, p.y + N.y * c * rr * squash + B.y * s * rr, p.z + N.z * c * rr * squash + B.z * s * rr); nor.push(nx.x, nx.y, nx.z); uv.push(len, k / seg * 6.283 * r); } });
    for (let i = 0; i < P.length - 1; i++) for (let k = 0; k < seg; k++) { const a = i * (seg + 1) + k, b = a + 1, c = a + seg + 1, d = c + 1; idx.push(a, b, d, a, d, c); }
    [[0, -1], [P.length - 1, 1]].forEach(([i, sg]) => { const o = pos.length / 3; pos.push(P[i].x, P[i].y, P[i].z); nor.push(T[i].x * sg, T[i].y * sg, T[i].z * sg); uv.push(0, 0); for (let k = 0; k <= seg; k++) { const a = i * (seg + 1) + k; pos.push(pos[a * 3], pos[a * 3 + 1], pos[a * 3 + 2]); nor.push(T[i].x * sg, T[i].y * sg, T[i].z * sg); uv.push(Math.cos(k / seg * 6.283) * r, Math.sin(k / seg * 6.283) * r); }
      for (let k = 0; k < seg; k++) sg > 0 ? idx.push(o, o + 1 + k, o + 2 + k) : idx.push(o, o + 2 + k, o + 1 + k); });
    return geom(pos, nor, uv, idx);
  };
  // upholstered pillow form: rounded slab whose broad faces swell toward the middle
  const cushion = (w, h, d, { r = 0.12, puff = 0.05, n = 8, axis = 1, dish = 0 } = {}) => {
    const H = [w / 2, h / 2, d / 2]; r = Math.min(r, ...H.map(x => x * 0.98)); const pos = [], uv = [], idx = [];
    const ticks = e => { const a = []; [0, 0.18, 0.45, 0.8].forEach(t => a.push(-e + t * r * 1.05)); for (let i = 0; i <= n; i++) a.push((-e + r * 1.05) + (2 * e - 2.1 * r) * i / n); [0.8, 0.45, 0.18, 0].forEach(t => a.push(e - t * r * 1.05)); return a; };
    const TK = H.map(ticks), A = [0, 1, 2].filter(a => a !== axis);
    FACES.forEach(([fn, u, v, s]) => { const o = pos.length / 3, U = TK[u], VV = TK[v];
      VV.forEach(b => U.forEach(a => { const p = [0, 0, 0]; p[u] = a; p[v] = b; p[fn] = s * H[fn]; const q = p.map((x, i) => Math.max(-H[i] + r, Math.min(H[i] - r, x))), dd = p.map((x, i) => x - q[i]), l = Math.hypot(...dd) || 1; const P = q.map((x, i) => x + dd[i] / l * r);
        const k = (1 - Math.pow(Math.min(1, Math.abs(P[A[0]] / H[A[0]])), 2.2)) * (1 - Math.pow(Math.min(1, Math.abs(P[A[1]] / H[A[1]])), 2.2)); const sg = P[axis] / H[axis]; P[axis] += sg * puff * k - (sg > 0 ? dish * k : 0); pos.push(...P); uv.push(a, b); }));
      const nu = U.length; for (let j = 0; j < VV.length - 1; j++) for (let i = 0; i < nu - 1; i++) { const a = o + j * nu + i, b = a + 1, c = a + nu, e = c + 1; idx.push(a, b, e, a, e, c); } });
    return smooth(pos, uv, idx);
  };
  // shared-position normals so seams between patches stay invisible
  const smooth = (pos, uv, idx) => {
    const key = new Map(), id = []; for (let i = 0; i < pos.length / 3; i++) { const k = Math.round(pos[i * 3] * 4000) + ',' + Math.round(pos[i * 3 + 1] * 4000) + ',' + Math.round(pos[i * 3 + 2] * 4000); if (!key.has(k)) key.set(k, key.size); id.push(key.get(k)); }
    const acc = new Float32Array(key.size * 3), nor = [];
    for (let i = 0; i < idx.length; i += 3) { const [a, b, c] = [idx[i] * 3, idx[i + 1] * 3, idx[i + 2] * 3], ux = pos[b] - pos[a], uy = pos[b + 1] - pos[a + 1], uz = pos[b + 2] - pos[a + 2], vx = pos[c] - pos[a], vy = pos[c + 1] - pos[a + 1], vz = pos[c + 2] - pos[a + 2], nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
      for (let k = 0; k < 3; k++) { const o = id[idx[i + k]] * 3; acc[o] += nx; acc[o + 1] += ny; acc[o + 2] += nz; } }
    for (let i = 0; i < id.length; i++) { const o = id[i] * 3, l = Math.hypot(acc[o], acc[o + 1], acc[o + 2]) || 1; nor.push(acc[o] / l, acc[o + 1] / l, acc[o + 2] / l); }
    return geom(pos, nor, uv, idx);
  };
  // thick curved shell from f(u, v) -> [x, y, z] (u, v in 0..1): chair backs, seats, sinks, shades
  const shell = (f, nu, nv, t = 0.04) => {
    const pos = [], uv = [], idx = [], W = nu + 1, C = W * (nv + 1), P = [];
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) P.push(V3(...f(i / nu, j / nv)));
    const at = (i, j) => P[Math.max(0, Math.min(nv, j)) * W + Math.max(0, Math.min(nu, i))];
    [1, -1].forEach(s => { for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const n = at(i + 1, j).clone().sub(at(i - 1, j)).cross(at(i, j + 1).clone().sub(at(i, j - 1))).normalize(), p = at(i, j), e = (i === 0 || j === 0 || i === nu || j === nv) ? 0.45 : 1; pos.push(p.x + n.x * t / 2 * s * e, p.y + n.y * t / 2 * s * e, p.z + n.z * t / 2 * s * e); uv.push(i / nu * 1.6, j / nv * 1.6); } });
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * W + i, b = a + 1, c = a + W, d = c + 1; idx.push(a, b, d, a, d, c, a + C, d + C, b + C, a + C, c + C, d + C); }
    for (let i = 0; i < nu; i++) { const a = i, b = i + 1, c = nv * W + i, d = c + 1; idx.push(a, a + C, b + C, a, b + C, b, c, d + C, c + C, c, d, d + C); }
    for (let j = 0; j < nv; j++) { const a = j * W, b = a + W, c = a + nu, d = c + W; idx.push(a, b + C, a + C, a, b, b + C, c, c + C, d + C, c, d + C, d); }
    return smooth(pos, uv, idx);
  };
  // extrusion of an [x, y] outline along z, 0..depth, with an optional edge bevel
  const extr = (pts, depth, { bevel = 0, holes = [], curve = 8 } = {}) => {
    const sh = pts.isShape || pts instanceof THREE.Shape ? pts : new THREE.Shape(pts.map(p => new THREE.Vector2(p[0], p[1]))); holes.forEach(h => sh.holes.push(new THREE.Path(h.map(p => new THREE.Vector2(p[0], p[1])))));
    const g = new THREE.ExtrudeGeometry(sh, { depth: depth - 2 * bevel, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: 2, curveSegments: curve }); g.translate(0, 0, bevel); return g;
  };
  const rrShape = (w, h, r, x = -w / 2, y = -h / 2) => { const s = new THREE.Shape(); r = Math.min(r, w / 2, h / 2); s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.absarc(x + w - r, y + r, r, -Math.PI / 2, 0); s.lineTo(x + w, y + h - r); s.absarc(x + w - r, y + h - r, r, 0, Math.PI / 2); s.lineTo(x + r, y + h); s.absarc(x + r, y + h - r, r, Math.PI / 2, Math.PI); s.lineTo(x, y + r); s.absarc(x + r, y + r, r, Math.PI, Math.PI * 1.5); return s; };
  // rounded-corner slab lying flat (table tops, trays), top at y = h
  const slab = (w, d, h, cr = 0.1, bevel = 0.015, holes = []) => { const s = rrShape(w, d, cr); holes.forEach(([x, z, hw, hd, r]) => s.holes.push(new THREE.Path(rrShape(hw, hd, r, x - hw / 2, -z - hd / 2).getPoints(6)))); const g = extr(s, h, { bevel, curve: 5 }); g.rotateX(-Math.PI / 2); return g; };

  // ====================================================== surfaces ======================================================
  const HASH = new Float32Array(4096); for (let i = 0; i < 4096; i++) HASH[i] = rnd();
  const vn = (x, y, px, py, k = 0) => { const xi = Math.floor(x), yi = Math.floor(y); let fx = x - xi, fy = y - yi; fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy); const h = (a, b) => HASH[((((a % px) + px) % px) * 57 + (((b % py) + py) % py) * 131 + k * 733) & 4095]; const a = h(xi, yi), b = h(xi + 1, yi), c = h(xi, yi + 1), d = h(xi + 1, yi + 1); return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy; };
  const fbm = (u, v, fx, fy, oct, k = 0) => { let s = 0, a = 0.5, t = 0; for (let i = 0; i < oct; i++) { s += a * vn(u * fx, v * fy, fx, fy, k + i); t += a; a *= 0.5; fx *= 2; fy *= 2; } return s / t; };
  const wrapT = (cv, ft, srgb) => { const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1 / ft[0], 1 / ft[1]); t.anisotropy = aniso; if (srgb) t.encoding = THREE.sRGBEncoding; return t; };
  const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  const normalFrom = (hgt, W, H, k) => { const cv = canvas(W, H), g = cv.getContext('2d'), im = g.createImageData(W, H), d = im.data; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const dx = (hgt[y * W + (x + 1) % W] - hgt[y * W + (x + W - 1) % W]) * k, dy = (hgt[((y + 1) % H) * W + x] - hgt[((y + H - 1) % H) * W + x]) * k, l = 1 / Math.sqrt(dx * dx + dy * dy + 1), o = (y * W + x) * 4; d[o] = (-dx * l * 0.5 + 0.5) * 255; d[o + 1] = (dy * l * 0.5 + 0.5) * 255; d[o + 2] = (l * 0.5 + 0.5) * 255; d[o + 3] = 255; } g.putImageData(im, 0, 0); return cv; };
  // px(u, v) -> [tone 0..1+, height, roughness 0..1] or [[r, g, b], height, roughness]
  const pixels = (W, H, ft, nk, px, opt = {}) => () => {
    const cv = canvas(W, H), rc = canvas(W, H), g = cv.getContext('2d'), rg = rc.getContext('2d'), im = g.createImageData(W, H), ri = rg.createImageData(W, H), hg = new Float32Array(W * H);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = y * W + x, o = i * 4, r = px(x / W, y / H), c = r[0], q = typeof c === 'number' ? [c, c, c] : c; im.data[o] = q[0] * 255; im.data[o + 1] = q[1] * 255; im.data[o + 2] = q[2] * 255; im.data[o + 3] = 255; hg[i] = r[1]; ri.data[o] = ri.data[o + 1] = ri.data[o + 2] = (r[2] === undefined ? 1 : r[2]) * 255; ri.data[o + 3] = 255; }
    g.putImageData(im, 0, 0); rg.putImageData(ri, 0, 0);
    return { map: opt.noMap ? null : wrapT(cv, ft, true), normalMap: nk ? wrapT(normalFrom(hg, W, H, nk), ft) : null, roughnessMap: opt.rough ? wrapT(rc, ft) : null };
  };
  const painted = (W, H, ft, nk, draw) => () => { const cv = canvas(W, H), g = cv.getContext('2d'); draw(g, W, H); const d = g.getImageData(0, 0, W, H).data, hg = new Float32Array(W * H); for (let i = 0; i < W * H; i++) hg[i] = (d[i * 4] + d[i * 4 + 1] + d[i * 4 + 2]) / 765; return { map: wrapT(cv, ft, true), normalMap: nk ? wrapT(normalFrom(hg, W, H, nk), ft) : null }; };
  const grain = (u, v, knots) => { let w = (fbm(u, v, 2, 3, 3, 1) - 0.5) * 2.4, kn = 0; if (knots) for (const [ku, kv, kr] of knots) { let du = Math.abs(u - ku); du = Math.min(du, 1 - du) * 4; let dv = Math.abs(v - kv); dv = Math.min(dv, 1 - dv); const q = Math.sqrt(du * du * 0.35 + dv * dv) / kr; w += 1.9 * Math.exp(-q * q * 0.55); kn = Math.max(kn, Math.exp(-q * q * 9)); } const ring = Math.sin((v * 7 + w) * 6.283), fib = vn(u * 14, v * 150, 14, 150, 7), pore = vn(u * 40, v * 210, 40, 210, 9); return { ring, fib, pore, kn }; };
  const strands = (g, W, H) => { g.fillStyle = '#b88f58'; g.fillRect(0, 0, W, H); for (let i = 0; i < 5200; i++) { const x = rnd() * W, y = rnd() * H, w = 24 + rnd() * 74, h = 7 + rnd() * 17, a = rnd() * 3.14, t = rnd(); for (const [ox, oy] of [[0, 0], [x < 90 ? W : x > W - 90 ? -W : 0, 0], [0, y < 90 ? H : y > H - 90 ? -H : 0]]) { if ((ox || oy) === 0 && (ox !== 0 || oy !== 0)) continue; g.save(); g.translate(x + ox, y + oy); g.rotate(a); g.globalAlpha = 0.75; g.fillStyle = 'rgba(70,44,18,.55)'; g.fillRect(-w / 2 - 1, -h / 2 + 1, w + 2, h + 1); g.globalAlpha = 1; const gr = g.createLinearGradient(0, -h / 2, 0, h / 2); const b = [172 + t * 58, 132 + t * 52, 78 + t * 42]; gr.addColorStop(0, `rgb(${b.map(q => q + 10 | 0)})`); gr.addColorStop(1, `rgb(${b.map(q => q - 14 | 0)})`); g.fillStyle = gr; g.fillRect(-w / 2, -h / 2, w, h); g.globalAlpha = 0.22; g.strokeStyle = '#6b451c'; g.lineWidth = 0.8; for (let k = 0; k < 3; k++) { const yy = -h / 2 + rnd() * h; g.beginPath(); g.moveTo(-w / 2, yy); g.lineTo(w / 2, yy + rnd() * 2 - 1); g.stroke(); } g.restore(); if (!ox && !oy && x > 90 && x < W - 90 && y > 90 && y < H - 90) break; } } };
  const KN = [[0.18, 0.3, 0.05], [0.62, 0.72, 0.065], [0.86, 0.18, 0.04]];
  const TEX = {
    wood: pixels(1024, 256, [5, 1.1], 1.1, (u, v) => { const g = grain(u, v); return [Math.min(1, 0.86 + g.ring * 0.05 + (g.fib - 0.5) * 0.16 - (g.pore > 0.8 ? 0.1 : 0)), g.fib * 0.5 - (g.pore > 0.8 ? 0.5 : 0), 0.82 + g.fib * 0.18]; }, { rough: true }),
    pine: pixels(1024, 256, [5, 1.1], 0.9, (u, v) => { const g = grain(u, v, KN); const t = 0.9 + g.ring * 0.055 + (g.fib - 0.5) * 0.1; return [[t * (1 - g.kn * 0.5), t * (1 - g.kn * 0.66), t * (1 - g.kn * 0.76)], g.fib * 0.5, 1]; }),
    butcher: pixels(1024, 512, [6, 1.5], 0.9, (u, v) => { const st = Math.floor(v * 12), off = HASH[st * 37 & 4095], uu = u + off, seg = Math.floor(((uu % 1) + 1) % 1 * 3), t = HASH[(st * 97 + seg * 13) & 4095], g = grain((u + t) % 1, (v * 0.8 + t) % 1), fv = v * 12 - st, fu = (((uu % 1) + 1) % 1) * 3 - seg, j = fv < 0.035 || fu < 0.006 ? 0.72 : 1; return [[(0.80 + t * 0.2 + g.ring * 0.03 + (g.fib - 0.5) * 0.1) * j, (0.76 + t * 0.2 + g.ring * 0.03 + (g.fib - 0.5) * 0.1) * j, (0.70 + t * 0.2 + (g.fib - 0.5) * 0.1) * j].map(x => Math.min(1, x)), j < 1 ? 0 : 0.5 + g.fib * 0.2, 0.9]; }),
    ply: pixels(512, 512, [4, 4], 0.4, (u, v) => { const w = fbm(u, v, 2, 2, 4, 3) * 3, r = Math.sin((v * 5 + w * 1.6) * 6.283), f = vn(u * 16, v * 200, 16, 200, 5); return [0.86 + r * 0.045 + (f - 0.5) * 0.1, f * 0.4, 1]; }),
    osb: painted(1024, 1024, [4, 4], 1.6, strands),
    weave: pixels(256, 256, [0.55, 0.55], 2.2, (u, v) => { const n = 32, a = u * n, b = v * n, c = (Math.floor(a) + Math.floor(b)) & 1, fa = a % 1 - 0.5, fb = b % 1 - 0.5, h = c ? 1 - fa * fa * 3 : 1 - fb * fb * 3; return [0.72 + h * 0.2 + (vn(u * 32, v * 32, 32, 32, 2) - 0.5) * 0.18, h, 1]; }),
    mesh: pixels(128, 128, [0.16, 0.16], 2, (u, v) => { const n = 4, a = (u * n) % 1 - 0.5, b = (v * n) % 1 - 0.5, h = Math.hypot(a, b) < 0.27 ? 0 : 1; return [h ? 1 : 0.18, h, 1]; }),
    carpet: pixels(512, 512, [4, 4], 1.8, (u, v) => { const tx = Math.floor(u * 2), ty = Math.floor(v * 2), fu = (u * 2) % 1, fv = (v * 2) % 1, d = (tx + ty) & 1, a = d ? fu : fv, b = d ? fv : fu, st = Math.sin(a * 48 * 6.283) * 0.5 + 0.5, n = HASH[(Math.floor(u * 512) * 71 + Math.floor(v * 512) * 393) & 4095], bar = vn(a * 24, 0.5 + tx + ty * 2, 24, 8, 4), ed = Math.min(fu, fv, 1 - fu, 1 - fv) < 0.006 ? 0.7 : 1, t = (0.6 + st * 0.12 + n * 0.16 + (bar > 0.66 ? 0.16 : 0) + [0, 0.05, 0.03, -0.03][tx + ty * 2]) * ed; return [t, st * 0.6 + n * 0.7, 1]; }),
    terrazzo: () => { const W = 1024, cv = canvas(W, W), g = cv.getContext('2d'); g.fillStyle = '#d4cfc4'; g.fillRect(0, 0, W, W); const im = g.getImageData(0, 0, W, W); for (let i = 0; i < W * W; i++) { const n = (fbm((i % W) / W, Math.floor(i / W) / W, 5, 5, 3, 8) - 0.5) * 18 + (HASH[(i * 7) & 4095] - 0.5) * 7; im.data[i * 4] += n; im.data[i * 4 + 1] += n; im.data[i * 4 + 2] += n; } g.putImageData(im, 0, 0);
      const cols = ['#a9a294', '#efebe2', '#8b867b', '#c5b9a4', '#b8b2a6', '#e4dccd', '#6f7a83', '#b98a5e', '#5d7f98']; for (let i = 0; i < 7600; i++) { const x = rnd() * W, y = rnd() * W, r = 1 + Math.pow(rnd(), 3.2) * 9, n = 4 + (rnd() * 3 | 0), a0 = rnd() * 6; g.fillStyle = cols[Math.floor(Math.pow(rnd(), 1.35) * cols.length)]; g.globalAlpha = 0.75; for (const [ox, oy] of [[0, 0], [x < 12 ? W : x > W - 12 ? -W : 0, 0], [0, y < 12 ? W : y > W - 12 ? -W : 0]]) { g.beginPath(); for (let k = 0; k < n; k++) { const a = a0 + k / n * 6.283, q = r * (0.65 + HASH[(i * 5 + k) & 4095] * 0.5); g[k ? 'lineTo' : 'moveTo'](x + ox + Math.cos(a) * q, y + oy + Math.sin(a) * q); } g.fill(); } } g.globalAlpha = 1; return { map: wrapT(cv, [8, 8], true) }; },
    hex: pixels(512, 443, [1, 0.866], 2.5, (u, v) => { const n = 6, x = u * n, y = v * n * 0.866 / 0.866, r = Math.floor(y), best = [9, 9]; let id = 0; for (let j = r - 1; j <= r + 1; j++) { const o = (j & 1) ? 0.5 : 0; for (let i = Math.floor(x) - 1; i <= Math.floor(x) + 1; i++) { const dx = x - (i + 0.5 + o), dy = (y - (j + 0.5)) * 0.866, d = Math.hypot(dx, dy); if (d < best[0]) { best[1] = best[0]; best[0] = d; id = (((i % n) + n) % n) * 7 + (((j % n) + n) % n) * 31; } else if (d < best[1]) best[1] = d; } } const e = best[1] - best[0], gr = e < 0.07; return [gr ? 0.6 : 0.93 + HASH[id & 4095] * 0.07, gr ? 0 : Math.min(1, e * 6), gr ? 1 : 0.35]; }, { rough: true }),
    brushed: pixels(512, 256, [1.5, 0.75], 0.22, (u, v) => { const f = vn(u * 5, v * 256, 5, 256, 3) * 0.7 + vn(u * 24, v * 128, 24, 128, 6) * 0.3; return [0.93 + f * 0.07, f, 0.7 + f * 0.3]; }, { rough: true }),
    paint: pixels(256, 256, [1.6, 1.6], 0.55, (u, v) => { const h = fbm(u, v, 24, 24, 3, 2); return [1, h, 1]; }, { noMap: true }),
    plastic: pixels(128, 128, [0.35, 0.35], 0.5, (u, v) => [1, vn(u * 40, v * 40, 40, 40, 3), 1], { noMap: true }),
    concrete: pixels(512, 512, [10, 10], 0.9, (u, v) => { const a = fbm(u, v, 4, 4, 5, 2), p = vn(u * 120, v * 120, 120, 120, 5), j = Math.min(u * 2 % 1, v * 2 % 1) < 0.008 ? 0.72 : 1; return [(0.76 + (a - 0.5) * 0.34 + (p - 0.5) * 0.08) * j, a * 0.4 + p * 0.5 - (j < 1 ? 1 : 0), 1]; }),
    asphalt: pixels(512, 512, [6, 6], 1.6, (u, v) => { const n = HASH[(Math.floor(u * 512) * 53 + Math.floor(v * 512) * 397) & 4095], a = fbm(u, v, 3, 3, 4, 4); return [0.62 + n * 0.3 + (a - 0.5) * 0.25, n, 1]; }),
    grass: pixels(512, 512, [23, 23], 1.2, (u, v) => { const a = fbm(u, v, 3, 3, 5, 1) * 0.5 + 0.25, n = vn(u * 160, v * 70, 160, 70, 3), m = vn(u * 60, v * 170, 60, 170, 6), t = 0.5 + (a - 0.5) * 0.55 + (n + m - 1) * 0.34; return [[t * 0.95 + a * 0.12, t + 0.14, t * 0.6], n + m, 1]; }),
    brick: pixels(1024, 1024, [5.333, 5.333], 2.4, (u, v) => { const r = Math.floor(v * 24), x = u * 8 + (r & 1) * 0.5, c = Math.floor(x) % 8, fx = x % 1, fy = (v * 24) % 1, m = fx < 0.055 || fy < 0.17, id = HASH[(r * 41 + c * 173) & 4095], n = fbm(u, v, 40, 40, 3, 6), s = HASH[(Math.floor(u * 1024) * 53 + Math.floor(v * 1024) * 397) & 4095]; if (m) { const q = 0.68 + (n - 0.5) * 0.2 + s * 0.05; return [[q, q * 0.98, q * 0.94], 0, 1]; } const t = 0.7 + id * 0.34 + (n - 0.5) * 0.3 + s * 0.06; return [[0.56 * t, 0.37 * t + (id > 0.8 ? -0.04 : 0), 0.30 * t], 0.8 + n * 0.35, 1]; }),
    brickPaint: pixels(1024, 1024, [5.333, 5.333], 2.2, (u, v) => { const r = Math.floor(v * 24), x = u * 8 + (r & 1) * 0.5, c = Math.floor(x) % 8, fx = x % 1, fy = (v * 24) % 1, id = HASH[(r * 41 + c * 173) & 4095], n = fbm(u, v, 40, 40, 3, 6), w = fbm(u, v, 3, 4, 4, 11), e = Math.min(1, Math.min(fx * 8, (1 - fx) * 8 + 0.2, fy * 24 / 9 + 0.1, (1 - fy) * 24 / 9) * 1.6); return [(0.78 + id * 0.1 + (w - 0.5) * 0.24 + (n - 0.5) * 0.12) * (0.74 + 0.26 * Math.max(0, e)), Math.max(0, e) * 0.7 + n * 0.45 + id * 0.1, 1]; }),
    block: pixels(1024, 1024, [5.333, 5.333], 1.8, (u, v) => { const r = Math.floor(v * 8), x = u * 4 + (r & 1) * 0.5, c = Math.floor(x) % 4, fx = x % 1, fy = (v * 8) % 1, m = fx < 0.03 || fy < 0.06, id = HASH[(r * 41 + c * 173) & 4095], n = fbm(u, v, 50, 50, 3, 6), w = fbm(u, v, 3, 3, 4, 12), s = HASH[(Math.floor(u * 1024) * 53 + Math.floor(v * 1024) * 397) & 4095]; return [(m ? 0.62 : 0.76 + id * 0.14) + (w - 0.5) * 0.3 + (n - 0.5) * 0.22 + (s - 0.5) * 0.06, m ? 0.1 : 0.7 + n * 0.5, 1]; }),
    aggregate: pixels(1024, 1024, [9, 9], 1.5, (u, v) => { const p = vn(u * 150, v * 150, 150, 150, 3), q = vn(u * 260, v * 260, 260, 260, 5), w = fbm(u, v, 3, 3, 5, 9), id = HASH[(Math.floor(u * 150 + 0.5) * 71 + Math.floor(v * 150 + 0.5) * 393) & 4095], st = p > 0.5 ? 1 : 0, t = 0.5 + (w - 0.5) * 0.4 + (q - 0.5) * 0.16 + (st ? (id - 0.42) * 0.34 : -0.04); return [[t * 1.06, t * 0.95, t * 0.8], p * 0.9 + q * 0.4, 1]; }),
    slab: pixels(1024, 1024, [14, 14], 0.9, (u, v) => { const a = fbm(u, v, 3, 3, 6, 2), p = vn(u * 220, v * 220, 220, 220, 5), b = fbm(u, v, 7, 7, 4, 13), k = b > 0.62 ? (b - 0.62) * 1.1 : 0; return [0.74 + (a - 0.5) * 0.5 + (p - 0.5) * 0.1 - k, a * 0.3 + p * 0.5, 1]; }),
    acoustic: pixels(512, 512, [2, 2], 1.4, (u, v) => { const e = Math.min(u, v, 1 - u, 1 - v), n = vn(u * 110, v * 110, 110, 110, 4), f = fbm(u, v, 26, 26, 2, 7); if (e < 0.02) return [0.97, 1.6, 0.6]; if (e < 0.035) return [0.72, 0.2, 1]; const p = n > 0.86; return [p ? 0.86 : 0.94 + n * 0.03, p ? 0.1 : 0.9, 1]; }),
    subway: pixels(512, 512, [1, 1], 1.8, (u, v) => { const r = Math.floor(v * 4), x = u * 2 + (r & 1) * 0.5, fx = x % 1, fy = (v * 4) % 1, e = Math.min(fx * 2, (1 - fx) * 2, fy, 1 - fy), id = HASH[(r * 17 + (Math.floor(x) % 2) * 91) & 4095]; return [e < 0.035 ? 0.74 : 0.95 + id * 0.05, e < 0.035 ? 0 : Math.min(1, 0.4 + e * 6), e < 0.035 ? 1 : 0.35]; }, { rough: true }),
    peg: pixels(256, 256, [0.333, 0.333], 2, (u, v) => { const a = (u * 4) % 1 - 0.5, b = (v * 4) % 1 - 0.5, h = Math.hypot(a, b) < 0.13; return [h ? 0.12 : 0.94, h ? 0 : 1, 1]; }),
    cork: pixels(512, 512, [1.6, 1.6], 1.6, (u, v) => { const n = vn(u * 70, v * 70, 70, 70, 3), a = fbm(u, v, 20, 20, 3, 6); return [[0.66 + (n - 0.5) * 0.45 + a * 0.1, 0.46 + (n - 0.5) * 0.38 + a * 0.08, 0.28 + (n - 0.5) * 0.26 + a * 0.05], n, 1]; }),
    plank: pixels(1024, 512, [8, 3], 1.0, (u, v) => { const r = Math.floor(v * 6), uu = (u * 2 + HASH[(r * 53 + 5) & 4095]), c = Math.floor(uu), fu = uu - c, fv = v * 6 - r, t = HASH[(r * 97 + (c % 2) * 31) & 4095], g = grain((u + t) % 1, (v * 1.6 + t * 3) % 1), j = fv < 0.022 || fu < 0.0022 ? 0.5 : 1; return [Math.min(1, (0.72 + t * 0.2 + g.ring * 0.05 + (g.fib - 0.5) * 0.14)) * j, j < 1 ? 0 : 0.6 + g.fib * 0.25, 0.8 + g.fib * 0.2]; }, { rough: true }),
    quartz: pixels(512, 512, [3, 3], 0, (u, v) => { const a = fbm(u, v, 3, 3, 5, 2), n = HASH[(Math.floor(u * 256) * 71 + Math.floor(v * 256) * 393) & 4095], vein = Math.pow(1 - Math.min(1, Math.abs(fbm(u, v, 2, 3, 5, 9) - 0.5) * 16), 3); return [0.94 - (n > 0.93 ? 0.13 : 0) + (a - 0.5) * 0.06 - vein * 0.09, 0, 1]; }),
    marmo: pixels(512, 512, [4, 4], 0, (u, v) => { const n = HASH[(Math.floor(u * 512) * 71 + Math.floor(v * 512) * 393) & 4095], a = fbm(u, v, 6, 6, 4, 2); return [0.8 + (a - 0.5) * 0.4 + (n > 0.95 ? 0.3 : 0), 0, 1]; }),
    fur: pixels(256, 256, [1, 1], 2, (u, v) => { const n = vn(u * 60, v * 60, 60, 60, 3), m = vn(u * 120, v * 40, 120, 40, 5); return [0.7 + n * 0.2 + m * 0.1, n + m, 1]; }),
  };
  const texCache = {}, surf = n => texCache[n] || (texCache[n] = TEX[n]());

  // ====================================================== materials ======================================================
  const cache = new Map();
  // mat(hex, { tex: 'wood', n: normal strength, ...MeshStandardMaterial options }); identical requests share one instance so they batch together
  const mat = (c, o = {}) => {
    const key = c + '|' + Object.keys(o).sort().map(k => k + ':' + (o[k] && o[k].uuid || o[k])).join('|'); if (cache.has(key)) return cache.get(key);
    const { tex, n = 1, phys, ...r } = o, cfg = Object.assign({ color: lin(c), roughness: 0.7, metalness: 0 }, r); if (r.emissive !== undefined) cfg.emissive = lin(r.emissive);
    if (tex) { const t = surf(tex); if (t.map) cfg.map = t.map; if (t.normalMap) { cfg.normalMap = t.normalMap; cfg.normalScale = new THREE.Vector2(n, n); } if (t.roughnessMap) cfg.roughnessMap = t.roughnessMap; }
    const m = phys ? new THREE.MeshPhysicalMaterial(cfg) : new THREE.MeshStandardMaterial(cfg); cache.set(key, m); return m;
  };
  const M = {   // the building's palette: warm white, light oak, Habitat navy and green, safety orange
    oak: mat(0xc99f6b, { tex: 'wood', roughness: 0.55 }), oakDk: mat(0xa87b4b, { tex: 'wood', roughness: 0.55 }), walnut: mat(0x805637, { tex: 'wood', roughness: 0.45 }), pine: mat(0xe3c48f, { tex: 'pine', roughness: 0.82 }), pine2: mat(0xd6b47c, { tex: 'pine', roughness: 0.82 }), cedar: mat(0xb0764a, { tex: 'pine', roughness: 0.75 }),
    butcher: mat(0xe2b67f, { tex: 'butcher', roughness: 0.42 }), ply: mat(0xd9b581, { tex: 'ply', roughness: 0.7 }), osb: mat(0xffffff, { tex: 'osb', roughness: 0.88 }),
    white: mat(0xf3f1ec, { roughness: 0.45 }), whiteM: mat(0xefece5, { roughness: 0.75, tex: 'paint', n: 0.4 }), trim: mat(0xf2f0ea, { roughness: 0.38 }),
    black: mat(0x17191c, { roughness: 0.5 }), blackM: mat(0x1d2023, { roughness: 0.62, tex: 'plastic', n: 0.6 }), blackMetal: mat(0x1c1f23, { roughness: 0.42, metalness: 0.65 }), rubber: mat(0x141516, { roughness: 0.9 }), graphite: mat(0x3a3f45, { roughness: 0.45, metalness: 0.4 }), bronze: mat(0x2f2a26, { roughness: 0.38, metalness: 0.7 }),
    steel: mat(0xc3c7ca, { roughness: 0.36, metalness: 0.92, tex: 'brushed' }), steelDk: mat(0x858b90, { roughness: 0.4, metalness: 0.9, tex: 'brushed' }), chrome: mat(0xe4e7e9, { roughness: 0.1, metalness: 1 }), alu: mat(0xb9bdc1, { roughness: 0.38, metalness: 0.85 }), brass: mat(0xc9a04c, { roughness: 0.26, metalness: 0.95 }), copper: mat(0xc77b4a, { roughness: 0.28, metalness: 0.95 }), galv: mat(0xa9afb3, { roughness: 0.5, metalness: 0.75, tex: 'marmo' }), iron: mat(0x4a4e52, { roughness: 0.55, metalness: 0.8 }),
    porcelain: mat(0xf6f5f1, { roughness: 0.12, phys: true, clearcoat: 0.8, clearcoatRoughness: 0.05 }), quartz: mat(0xf0ede6, { tex: 'quartz', roughness: 0.24 }), soapstone: mat(0x3a3f44, { tex: 'marmo', roughness: 0.34 }), subway: mat(0xf4f2ec, { tex: 'subway', roughness: 0.5 }),
    navy: mat(0x1f3f63, { roughness: 0.5 }), navyDk: mat(0x182f4a, { roughness: 0.5 }), green: mat(0x4f8a3c, { roughness: 0.55 }), orange: mat(0xe0590c, { roughness: 0.42 }), sage: mat(0x7d9583, { roughness: 0.6 }),
    glass: mat(0xd5e8ea, { transparent: true, opacity: 0.16, roughness: 0.04, metalness: 0.1, depthWrite: false }), glassDk: mat(0x0b0d10, { roughness: 0.06, metalness: 0.2 }), frost: mat(0xe4eef0, { transparent: true, opacity: 0.55, roughness: 0.35, depthWrite: false }), mirror: mat(0xdfe6e8, { roughness: 0.03, metalness: 1 }),
    fabNavy: mat(0x2c4a68, { tex: 'weave', roughness: 0.95 }), fabSage: mat(0x7f9c88, { tex: 'weave', roughness: 0.95 }), fabSageDk: mat(0x647f6d, { tex: 'weave', roughness: 0.95 }), fabGrey: mat(0x8c949b, { tex: 'weave', roughness: 0.95 }), fabOchre: mat(0xd59a33, { tex: 'weave', roughness: 0.95 }), fabRust: mat(0xbb5a33, { tex: 'weave', roughness: 0.95 }), fabCream: mat(0xe3dac8, { tex: 'weave', roughness: 0.95 }), mesh: mat(0x32383f, { tex: 'mesh', roughness: 0.85 }),
    paper: mat(0xf7f5ee, { roughness: 0.92 }), card: mat(0xb8905f, { tex: 'paint', n: 0.4, roughness: 0.95 }), soil: mat(0x3b2b1f, { tex: 'fur', roughness: 1 }), leaf: mat(0x3f7a3d, { roughness: 0.6, side: THREE.DoubleSide }), leafDk: mat(0x2b5f35, { roughness: 0.55, side: THREE.DoubleSide }), leafLt: mat(0x6b9c4a, { roughness: 0.6, side: THREE.DoubleSide }), bark: mat(0x6b4f39, { tex: 'fur', roughness: 0.95 }), terracotta: mat(0xb9623f, { tex: 'concrete', n: 0.3, roughness: 0.85 }), ceramic: mat(0xe9e5da, { roughness: 0.35 }),
    glow: mat(0xffffff, { emissive: 0xfff3e0, emissiveIntensity: 2.6 }), glowSoft: mat(0xffffff, { emissive: 0xffe9c9, emissiveIntensity: 1.5 }), ledG: mat(0x0c1a10, { emissive: 0x3cf07a, emissiveIntensity: 2.2 }), ledB: mat(0x0c121a, { emissive: 0x4aa8ff, emissiveIntensity: 2.2 }), ledA: mat(0x1a120a, { emissive: 0xffa32e, emissiveIntensity: 2.2 }),
  };

  // ====================================================== builder ======================================================
  const HP = Math.PI / 2;
  const wrap = g => {
    const add = (geo, m, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); g.add(o); return o; };
    const A = { g, add,
      b: (x0, y0, z0, x1, y1, z1, m, r) => add(rbox(Math.abs(x1 - x0), Math.abs(y1 - y0), Math.abs(z1 - z0), r), m, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2),
      cy: (x, y0, z, r, h, m, seg, r1 = r, c) => add(cyl(r, r1, h, seg, c), m, x, y0, z),               // upright cylinder from y0
      cx: (x0, y, z, r, len, m, seg, c) => add(cyl(r, r, len, seg, c), m, x0, y, z, 0, 0, -HP),            // along +x from x0
      cz: (x, y, z0, r, len, m, seg, c) => add(cyl(r, r, len, seg, c), m, x, y, z0, HP, 0, 0),            // along +z from z0
      ball: (x, y, z, r, m, seg, sy) => add(ball(r, seg, sy), m, x, y, z), lathe: (x, y, z, p, m, seg, cr) => add(lathe(p, seg, cr), m, x, y, z),
      tube: (p, r, m, o) => add(tube(p, r, o), m), cush: (x, y, z, w, h, d, m, o = {}) => add(cushion(w, h, d, o), m, x, y, z, o.rx || 0, o.ry || 0, o.rz || 0),
      slab: (x, y0, z, w, h, d, m, cr, bv, holes) => add(slab(w, d, h, cr, bv, holes), m, x, y0, z),
      plane: (x, y, z, w, h, m, ry = 0, rx = 0) => { const o = add(new THREE.PlaneGeometry(w, h), m, x, y, z); o.rotation.order = 'YXZ'; o.rotation.set(rx, ry, 0); return o; },
      sub: (x = 0, y = 0, z = 0, ry = 0, rx = 0, rz = 0) => { const q = new THREE.Group(); q.rotation.order = 'YXZ'; q.position.set(x, y, z); q.rotation.set(rx, ry, rz); g.add(q); return wrap(q); } };
    return A;
  };
  const R = wrap(root), at = (x, y, z, ry) => R.sub(x, y, z, ry);
  // build a model once, then stamp copies that share its geometry
  const pf = {}; const stamp = (key, x, y, z, ry, build, parent = root) => { if (!pf[key]) { const q = new THREE.Group(); build(wrap(q)); pf[key] = q; } const c = pf[key].clone(true); c.position.set(x, y, z); c.rotation.y = ry; parent.add(c); return c; };
  // printed or lit graphic: w x h feet at ppf pixels per foot; redrawn when the webfont arrives
  const print = (W, H, draw, { glow = 0.1, rough = 0.7, alpha = false, still = false, ...o } = {}) => {
    const cv = canvas(W, H), g = cv.getContext('2d'), t = new THREE.CanvasTexture(cv); t.encoding = THREE.sRGBEncoding; t.anisotropy = aniso;
    const go = () => { g.save(); if (alpha) g.clearRect(0, 0, W, H); draw(g, W, H); g.restore(); t.needsUpdate = true; }; go(); if (!still) redrawSigns.push(go);
    const m = new THREE.MeshStandardMaterial(Object.assign({ color: lin(0xe2e2e2), map: t, roughness: rough, emissive: glow ? 0xffffff : 0, emissiveMap: glow ? t : null, emissiveIntensity: glow * 0.7 }, alpha ? { transparent: true, alphaTest: 0.3 } : {}, o)); m.userData.redraw = go; return m;
  };
  const FF = 'Archivo, Arial, sans-serif';
  return { THREE, rnd, seed, V3, lin, geom, rbox, lathe, cyl, ball, tube, cushion, shell, extr, slab, rrShape, fillet, smooth, canvas, wrapT, normalFrom, fbm, vn, surf, mat, M, wrap, R, at, stamp, print, FF, HP };
};

// Collapse a list of meshes into one mesh per material, baked into the space of `inv` (inverse world matrix of the destination)
HT.fuseMeshes = (THREE, list, inv, m) => {
  let nv = 0, ni = 0; list.forEach(o => { const g = o.geometry; nv += g.attributes.position.count; ni += g.index ? g.index.count : g.attributes.position.count; });
  const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), uv = new Float32Array(nv * 2), idx = new Uint32Array(ni), M = new THREE.Matrix4(), N = new THREE.Matrix3(); let vo = 0, io = 0;
  list.forEach(o => {
    const g = o.geometry, p = g.attributes.position, n = g.attributes.normal, u = g.attributes.uv; M.multiplyMatrices(inv, o.matrixWorld); N.getNormalMatrix(M); const e = M.elements, f = N.elements, pa = p.array, na = n.array, flip = M.determinant() < 0;
    for (let i = 0; i < p.count; i++) { const j = i * 3, k = (vo + i) * 3, x = pa[j], y = pa[j + 1], z = pa[j + 2], a = na[j], b = na[j + 1], c = na[j + 2]; pos[k] = e[0] * x + e[4] * y + e[8] * z + e[12]; pos[k + 1] = e[1] * x + e[5] * y + e[9] * z + e[13]; pos[k + 2] = e[2] * x + e[6] * y + e[10] * z + e[14]; const nx = f[0] * a + f[3] * b + f[6] * c, ny = f[1] * a + f[4] * b + f[7] * c, nz = f[2] * a + f[5] * b + f[8] * c, l = Math.hypot(nx, ny, nz) || 1; nor[k] = nx / l; nor[k + 1] = ny / l; nor[k + 2] = nz / l; }
    if (u) uv.set(u.array, vo * 2);
    const cnt = g.index ? g.index.count : p.count, ia = g.index && g.index.array; for (let i = 0; i < cnt; i += 3) { const a = ia ? ia[i] : i, b = ia ? ia[i + 1] : i + 1, c = ia ? ia[i + 2] : i + 2; idx[io++] = vo + a; idx[io++] = vo + (flip ? c : b); idx[io++] = vo + (flip ? b : c); }
    vo += p.count;
  });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(new THREE.BufferAttribute(idx, 1)); g.computeBoundingSphere(); g.computeBoundingBox();
  return new THREE.Mesh(g, m);
};
// Two surfaces in exactly the same plane flicker against each other. Find every pair of flat, same-facing, overlapping faces and slide the smaller
// part about a third of a millimetre along that axis. `world` meshes must have current matrices; `space` is the frame the planes are measured in
HT.separate = (THREE, list, space = null) => {
  const STEP = 0.0013, M = new THREE.Matrix4(), bins = new Map(), n = list.length, area = new Float32Array(n), lv = new Int8Array(n * 3), links = [new Map(), new Map(), new Map()], cache = new Map(), Q = 1 / 0.0008;
  list.forEach((o, i) => {
    space ? M.multiplyMatrices(space, o.matrixWorld) : M.copy(o.matrixWorld); const e = M.elements;
    // which local axis lands on each axis of the frame (parts turned by odd angles are skipped)
    const ax = [0, 1, 2].map(a => { for (let l = 0; l < 3; l++) { const v = e[l * 4 + a], L = Math.hypot(e[l * 4], e[l * 4 + 1], e[l * 4 + 2]); if (Math.abs(v) > 0.99995 * L) return [l, v]; } return null; }); if (!ax[0] && !ax[1] && !ax[2]) return;
    // flat faces of the part in its own frame: [axis, sign, position, u0, v0, u1, v1]
    let F = cache.get(o.geometry); if (!F) { const g = o.geometry, p = g.attributes.position.array, nn = g.attributes.normal.array, m = new Map(), c = p.length / 3; for (let k = 0; k < c; k++) { const j = k * 3; for (let a = 0; a < 3; a++) { const w = nn[j + a]; if (w < 0.9995 && w > -0.9995) continue; const key = a * 2 + (w > 0 ? 1 : 0) + ':' + Math.round(p[j + a] * 2000), u = p[j + (a + 1) % 3], v = p[j + (a + 2) % 3], f = m.get(key); if (!f) m.set(key, [a, w > 0 ? 1 : -1, p[j + a], u, v, u, v]); else { if (u < f[3]) f[3] = u; if (v < f[4]) f[4] = v; if (u > f[5]) f[5] = u; if (v > f[6]) f[6] = v; } break; } }
      F = [...m.values()].filter(f => f[5] - f[3] > 0.008 && f[6] - f[4] > 0.008); if (F.length > 60) F = []; cache.set(o.geometry, F); }
    F.forEach(([l, s, d, u0, v0, u1, v1]) => { const a = ax.findIndex(q => q && q[0] === l); if (a < 0) return; const pt = (u, v) => { const L = [0, 0, 0]; L[l] = d; L[(l + 1) % 3] = u; L[(l + 2) % 3] = v; return [0, 1, 2].map(r => e[r] * L[0] + e[4 + r] * L[1] + e[8 + r] * L[2] + e[12 + r]); }, A = pt(u0, v0), B = pt(u1, v1), b = (a + 1) % 3, c = (a + 2) % 3;
      const f = { i, a, s: s * Math.sign(ax[a][1]), d: A[a], b0: Math.min(A[b], B[b]), b1: Math.max(A[b], B[b]), c0: Math.min(A[c], B[c]), c1: Math.max(A[c], B[c]) }; f.ar = (f.b1 - f.b0) * (f.c1 - f.c0); area[i] = Math.max(area[i], f.ar); const k = a * 2 + (f.s > 0 ? 1 : 0) + ':' + Math.round(f.d * Q); if (!bins.has(k)) bins.set(k, []); bins.get(k).push(f); });
  });
  const link = (f, g) => { const m = links[f.a], w = Math.min(f.ar, g.ar) * f.s; [[f.i, g.i], [g.i, f.i]].forEach(([p, q]) => { if (!m.has(p)) m.set(p, { to: new Set(), w: 0 }); const r = m.get(p); r.to.add(q); r.w += w; }); };
  bins.forEach((l, k) => { const c = k.indexOf(':'), next = bins.get(k.slice(0, c + 1) + (+k.slice(c + 1) + 1)) || [], all = l.concat(next).sort((p, q) => p.b0 - q.b0);
    for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length && all[j].b0 < all[i].b1 - 0.004; j++) { const f = all[i], g = all[j]; if (f.i !== g.i && Math.min(f.c1, g.c1) - Math.max(f.c0, g.c0) > 0.004 && Math.min(f.b1, g.b1) - g.b0 > 0.004) link(f, g); } });
  let moved = 0; const P = new THREE.Matrix4(), v = new THREE.Vector3();
  links.forEach((m, a) => [...m.keys()].sort((p, q) => area[q] - area[p]).forEach(i => { const r = m.get(i), used = new Set(); r.to.forEach(j => { if (lv[j * 3 + a]) used.add(lv[j * 3 + a] > 0 ? lv[j * 3 + a] - 1 : 0); }); let k = 0; while (used.has(k)) k++; lv[i * 3 + a] = k + 1; if (!k) return;
    const o = list[i]; v.set(0, 0, 0).setComponent(a, (r.w >= 0 ? 1 : -1) * STEP * Math.min(k, 4)); P.copy(o.parent.matrixWorld); if (space) P.premultiply(space); const e = P.invert().elements; o.position.x += e[0] * v.x + e[4] * v.y + e[8] * v.z; o.position.y += e[1] * v.x + e[5] * v.y + e[9] * v.z; o.position.z += e[2] * v.x + e[6] * v.y + e[10] * v.z; o.updateMatrix(); o.updateMatrixWorld(true); moved++; }));
  return moved;
};
// Merge everything inside one moving group (a door leaf, the lift car) so it draws in a handful of calls
HT.fuseGroup = (THREE, group) => {
  group.updateMatrixWorld(true); const inv = group.matrixWorld.clone().invert(), by = new Map();
  { const l = []; group.traverse(o => { if (o.isMesh && o.visible && !o.material.transparent) l.push(o); }); HT.separate(THREE, l, inv); }
  group.traverse(o => { if (o.isMesh && o.visible) { if (!by.has(o.material)) by.set(o.material, []); by.get(o.material).push(o); } });
  const keep = group.children.filter(c => c.isMesh && !c.visible), out = []; by.forEach((l, m) => out.push(HT.fuseMeshes(THREE, l, inv, m)));
  group.children.slice().forEach(c => { if (!keep.includes(c)) group.remove(c); }); out.forEach(o => group.add(o)); return group;
};
