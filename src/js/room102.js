/* Classroom 102: open 2x4 framing with thirty numbered "inside the walls" teaching stations, clockwise from the east wall. */
HT.models.push(C => {
  const { THREE, K: KIT, F, E, CEIL, DOOR_H, markRect } = C, { mat, M, R, at, print, extr, rnd, FF, HP, canvas, wrapT, normalFrom } = KIT, PI = Math.PI;
  const T = 0.125, D = 0.292, OSBT = 0.036, OC = 16 / 12, TOP = CEIL - 0.02, c0 = OSBT, c1 = OSBT + D, cm = (c0 + c1) / 2, CT = T, CB = TOP - 2 * T, TP = TOP, SD = OSBT + D, stud = M.pine, stud2 = M.pine2;
  const mid = b => (b[0] + b[1]) / 2, wid = b => b[1] - b[0], V = (...a) => new THREE.Vector3(...a);

  // ====================================================== wall-local modelling frame ======================================================
  // a = position along the wall in plan feet, d = depth from the outside face toward the room, y = height
  const kit = (axis, face, dir) => {
    const flip = (axis === 'x') !== (dir > 0), U = a => flip ? -a : a, ry = axis === 'x' ? (dir > 0 ? 0 : PI) : dir > 0 ? HP : -HP, A = axis === 'x' ? at(0, 0, face, ry) : at(face, 0, 0, ry);
    const flat = new Set(), pt = p => [U(p[0]), p[2], p[1]];
    const Kt = { flip, U, A, flat,
      B: (a0, a1, d0, d1, y0, y1, m, r = 0.007) => A.b(Math.min(U(a0), U(a1)), y0, Math.min(d0, d1), Math.max(U(a0), U(a1)), y1, Math.max(d0, d1), m, r),
      cyl: (p, q, r, m, seg = 16, r2 = r) => { const a = V(...pt(p)), v = V(...pt(q)).sub(a), len = v.length(); if (len < 1e-4) return; const o = A.add(KIT.cyl(r, r2, len, Math.max(seg, r > 0.05 ? 28 : 14), 0.006), m, a.x, a.y, a.z); o.quaternion.setFromUnitVectors(V(0, 1, 0), v.normalize()); return o; },
      sph: (p, r, m, s = 1, seg = 14) => { const o = A.ball(U(p[0]), p[2], p[1], r, m, seg); if (Array.isArray(s)) o.scale.set(s[0], s[1], s[2]); else o.scale.z = s; return o; },
      path: (pts, r, m, o = {}) => A.tube(pts.map(pt), r, m, Object.assign({ bend: Math.max(0.09, r * 2.4), seg: r > 0.05 ? 24 : r < 0.012 ? 7 : 12, n: 7, squash: sheath.has(m) ? 0.66 : 1 }, o)),
      // armoured or corrugated tubing: real ribs, swept along the run
      ribbed: (pts, r, m, pitch, amp) => { const P = KIT.fillet(pts.map(pt), 0.2, 10), out = [P[0]], step = pitch / 4; for (let i = 1; i < P.length; i++) { const l = P[i].distanceTo(P[i - 1]), n = Math.max(1, Math.round(l / step)); for (let k = 1; k <= n; k++) out.push(P[i - 1].clone().lerp(P[i], k / n)); } A.add(KIT.tube(out, r, { seg: 14, rf: l => r + amp * Math.cos(l / pitch * 2 * PI) }), m); },
      plane: (a0, a1, d, y0, y1, m) => A.plane((U(a0) + U(a1)) / 2, (y0 + y1) / 2, d, Math.abs(a1 - a0), y1 - y0, m),
      ext: (pts, holes, d0, d1, m) => A.add(extr(pts.map(([a, y]) => [U(a), y]), d1 - d0, { holes: (holes || []).map(h => h.map(([a, y]) => [U(a), y])) }), m, 0, 0, d0),
      // sculpted front surface: depth from f(x, y) in feet from the lower left corner
      relief: (a0, a1, y0, y1, step, f, m) => { const x0 = Math.min(U(a0), U(a1)), w = Math.abs(a1 - a0), h = y1 - y0, nu = Math.ceil(w / step), nv = Math.ceil(h / step), pos = [], uv = [], idx = []; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const x = w * i / nu, y = h * j / nv; pos.push(x0 + x, y0 + y, f(x, y, w, h)); uv.push(x, y); if (i < nu && j < nv) { const a = j * (nu + 1) + i, c = a + nu + 1; idx.push(a, a + 1, c + 1, a, c + 1, c); } } return A.add(KIT.smooth(pos, uv, idx), m); },
      // springy insulation batt with crushed edges
      batt: (a0, a1, d0, d1, y0, y1, m, puff = 0.012) => A.add(KIT.cushion(Math.abs(a1 - a0), y1 - y0, d1 - d0, { r: 0.07, puff, axis: 2, n: 9 }), m, (U(a0) + U(a1)) / 2, (y0 + y1) / 2, (d0 + d1) / 2) };
    return Kt;
  };
  // touching foam lobes: height 0..1 at x, y for a given lobe size
  const lobes = (w, h, cell) => { const nx = Math.ceil(w / cell) + 2, ny = Math.ceil(h / cell) + 2, P = Array.from({ length: nx * ny }, () => [rnd(), rnd(), 0.7 + rnd() * 0.45]); return (x, y) => { const gx = Math.floor(x / cell) + 1, gy = Math.floor(y / cell) + 1; let best = 0; for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const X = gx + i, Y = gy + j; if (X < 0 || Y < 0 || X >= nx || Y >= ny) continue; const p = P[Y * nx + X], dx = (X - 1 + p[0]) - x / cell, dy = (Y - 1 + p[1]) - y / cell, q = 1 - (dx * dx + dy * dy) / (p[2] * p[2]); if (q > 0) best = Math.max(best, Math.sqrt(q) * p[2]); } return best; }; };

  // ====================================================== surfaces ======================================================
  // painted texture covering ft = [width, height] feet, with relief taken from its own brightness
  const tm = (w, h, ft, draw, { nk = 1.4, ...o } = {}) => { const cv = canvas(w, h), g = cv.getContext('2d'); draw(g, w, h); let nm = null; if (nk) { const d = g.getImageData(0, 0, w, h).data, H = new Float32Array(w * h); for (let i = 0; i < w * h; i++) H[i] = (d[i * 4] + d[i * 4 + 1] + d[i * 4 + 2]) / 765; nm = wrapT(normalFrom(H, w, h, nk), ft); } return new THREE.MeshStandardMaterial(Object.assign({ map: wrapT(cv, ft, true), roughness: 0.95 }, nm ? { normalMap: nm } : {}, o)); };
  const soft = (g, w, h, n, a1, a2) => { for (let i = 0; i < n; i++) { const x = rnd() * w, y = rnd() * h, r = (0.08 + rnd() * 0.25) * w; const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, rnd() < 0.5 ? `rgba(0,0,0,${a1})` : `rgba(255,255,255,${a2})`); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(x - r, y - r, 2 * r, 2 * r); } };
  const fibers = (base, cols, n, len, horiz) => (g, w, h) => { g.fillStyle = base; g.fillRect(0, 0, w, h); soft(g, w, h, 50, 0.13, 0.12); g.lineCap = 'round';
    for (let i = 0; i < n; i++) { const x = rnd() * w, y = rnd() * h, a = horiz ? (rnd() - 0.5) * 0.6 : rnd() * 6.283, l = len * (0.4 + rnd()); g.strokeStyle = cols[i % cols.length]; g.globalAlpha = 0.25 + rnd() * 0.45; g.lineWidth = 0.8 + rnd(); g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + Math.cos(a + 0.9) * l * 0.6, y + Math.sin(a + 0.9) * l * 0.6, x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); } g.globalAlpha = 1; };
  const specks = (g, w, h, cols, n, s) => { for (let i = 0; i < n; i++) { g.fillStyle = cols[i % cols.length]; g.globalAlpha = 0.4 + rnd() * 0.6; g.save(); g.translate(rnd() * w, rnd() * h); g.rotate(rnd() * 3.14); g.fillRect(0, 0, 1 + rnd() * s, 1 + rnd() * s * 0.6); g.restore(); } g.globalAlpha = 1; };
  const vtext = (g, w, h, lines) => { g.save(); g.translate(w / 2, h / 2); g.rotate(-HP); g.textAlign = 'center'; g.textBaseline = 'middle'; lines.forEach(([t, f, c, dy]) => { g.font = f; g.fillStyle = c; g.fillText(t, 0, dy); }); g.restore(); };
  const Q = {
    pink: tm(512, 1024, [1.25, 2.5], fibers('#e58c9d', ['#f6c0c9', '#c96f82', '#fbd6dc', '#b45c70'], 9000, 26)), yellow: tm(512, 1024, [1.25, 2.5], fibers('#e3c564', ['#f4de97', '#c9a744', '#fdeeba', '#b08f34'], 9000, 26)),
    mw: tm(512, 1024, [1.25, 2.5], fibers('#9a8a62', ['#786941', '#b8a87c', '#5d5334', '#cbbd92'], 12000, 22, true), { nk: 2 }), denim: tm(512, 1024, [1.25, 2.5], (g, w, h) => { fibers('#54739f', ['#8aa5c9', '#365380', '#c3d1e4', '#28416a'], 11000, 22)(g, w, h); specks(g, w, h, ['#ffffff', '#e8e2d0'], 500, 4); }, { nk: 2 }),
    kraft: tm(512, 1024, [1.33, 2.66], (g, w, h) => { g.fillStyle = '#ad8a5f'; g.fillRect(0, 0, w, h); soft(g, w, h, 30, 0.06, 0.08); specks(g, w, h, ['rgba(90,60,25,.35)', 'rgba(235,205,155,.35)'], 7000, 8); vtext(g, w, h, [['R-13  KRAFT FACED', `800 60px ${FF}`, 'rgba(35,40,70,.85)', 0], ['FACING TOWARD HEATED SIDE', `600 32px ${FF}`, 'rgba(35,40,70,.75)', 58]]); }, { nk: 0.35, roughness: 0.75 }),
    cell: tm(512, 512, [1.2, 1.2], (g, w, h) => { g.fillStyle = '#85817a'; g.fillRect(0, 0, w, h); specks(g, w, h, ['#d2cfc8', '#56534d', '#b1aca3', '#998f7d', '#c2bba9', '#706c65'], 14000, 9); specks(g, w, h, ['#5b7fb5', '#b5555b', '#d9c25b'], 160, 5); }, { nk: 2.2 }),
    oc: tm(512, 512, [1, 1], (g, w, h) => { g.fillStyle = '#e9ddb8'; g.fillRect(0, 0, w, h); soft(g, w, h, 60, 0.05, 0.12); for (let i = 0; i < 4200; i++) { g.fillStyle = `rgba(140,118,76,${0.12 + rnd() * 0.3})`; g.beginPath(); g.arc(rnd() * w, rnd() * h, 0.6 + rnd() * 2.6, 0, 7); g.fill(); } }, { nk: 1.6 }), ocRaw: mat(0xe7dab3, { tex: 'plastic', n: 0.8, roughness: 0.9 }), cc: mat(0xd6b650, { tex: 'plastic', n: 0.6, roughness: 0.62 }),
    iso: tm(512, 1024, [1.19, 2.4], (g, w, h) => { g.fillStyle = '#c3c9ce'; g.fillRect(0, 0, w, h); for (let i = 0; i < 90; i++) { g.strokeStyle = `rgba(${i & 1 ? '255,255,255' : '120,130,138'},${0.12 + rnd() * 0.25})`; g.lineWidth = 1 + rnd() * 3; g.beginPath(); const x = rnd() * w; g.moveTo(x, 0); g.lineTo(x + (rnd() - 0.5) * 120, h); g.stroke(); } vtext(g, w, h, [['POLYISO  R-9', `800 70px ${FF}`, '#1f4f8f', 0], ['1.5 in. FOIL FACED', `700 36px ${FF}`, '#b3262b', 62]]); }, { nk: 0.5, metalness: 0.75, roughness: 0.32 }),
    xps: tm(256, 1024, [0.57, 2.4], (g, w, h) => { g.fillStyle = '#6a9fd0'; g.fillRect(0, 0, w, h); specks(g, w, h, ['rgba(255,255,255,.3)', 'rgba(30,70,120,.2)'], 3000, 3); vtext(g, w, h, [['XPS  R-7.5', `800 54px ${FF}`, '#16365e', 0]]); }, { nk: 0.4, roughness: 0.55 }),
    isoEdge: mat(0xe3d9a8, { tex: 'plastic', roughness: 0.8 }), xpsEdge: mat(0x6a9fd0, { roughness: 0.6 }),
    poly: mat(0xe8f1f5, { transparent: true, opacity: 0.3, roughness: 0.12, metalness: 0.1, depthWrite: false }), polyT: print(200, 900, (g, w, h) => { g.clearRect(0, 0, w, h); vtext(g, w, h, [['6 MIL POLY   ·   6 MIL POLY', `800 44px ${FF}`, '#4d6684', 0]]); }, { alpha: true, glow: 0 }),
    net: (() => { const cv = canvas(128, 128), g = cv.getContext('2d'); g.strokeStyle = '#fff'; g.lineWidth = 5; for (let i = 0; i <= 128; i += 32) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, 128); g.moveTo(0, i); g.lineTo(128, i); g.stroke(); } return new THREE.MeshStandardMaterial({ map: wrapT(cv, [0.3, 0.3], true), transparent: true, alphaTest: 0.25, roughness: 0.8, side: THREE.DoubleSide }); })(),
    bead: mat(0xe0bb4c, { tex: 'plastic', roughness: 0.75 }), staple: mat(0xb9bfc4, { metalness: 0.9, roughness: 0.3 }), steel: M.steel, galv: M.galv, dark: mat(0x1d1f22, { roughness: 0.7 }), copper: M.copper, brass: M.brass, chrome: M.chrome,
    blk: E.wBlk, blk2: mat(0x33363a, { roughness: 0.4 }), wht: E.wWht, grn: mat(0x2f8a3e, { roughness: 0.45 }), red: mat(0xc0302a, { roughness: 0.45 }), nmW: E.nmW, nmY: E.nmY, nmO: mat(0xd2581a, { roughness: 0.48 }), ser: mat(0x54585b, { roughness: 0.55 }), blueBox: E.pvcB, emt: mat(0xc2c7ca, { metalness: 0.9, roughness: 0.3 }), mc: mat(0xaab0b5, { metalness: 0.9, roughness: 0.32 }),
    cat6: mat(0x3a6fd1, { roughness: 0.45 }), coax: mat(0x1e1e1e, { roughness: 0.4 }), spk: mat(0xd9d3c3, { roughness: 0.45 }), tstat: mat(0xe0d29c, { roughness: 0.5 }), lv: mat(0xe57b23, { roughness: 0.42 }), pexR: mat(0xb01c1c, { roughness: 0.32 }), pexB: mat(0x2459b8, { roughness: 0.32 }), pvc: mat(0xf0f0ea, { roughness: 0.28 }), primer: mat(0x6f3a93, { roughness: 0.4 }), white: M.white, guard: mat(0xf5f5f5, { transparent: true, opacity: 0.4, roughness: 0.25, depthWrite: false }),
    duct: mat(0xb4babe, { tex: 'marmo', metalness: 0.8, roughness: 0.38 }), foil: mat(0xdfe2e4, { tex: 'brushed', metalness: 0.95, roughness: 0.22 }), csst: mat(0xe9bd1c, { roughness: 0.36 }), iron: mat(0x26282a, { tex: 'plastic', n: 1.4, metalness: 0.5, roughness: 0.55 }), yel: mat(0xf2c21b, { roughness: 0.4 }), caulk: mat(0xc4322b, { roughness: 0.65 }),
    porc: M.porcelain, cloth: mat(0x2b2620, { tex: 'weave', roughness: 0.95 }), loom: mat(0x5c4c38, { tex: 'weave', n: 1.5, roughness: 0.95 }), oldBox: mat(0x74777a, { tex: 'marmo', metalness: 0.7, roughness: 0.6 }), wood1x: mat(0xa27f52, { tex: 'pine', roughness: 0.85 }), lath: mat(0xa07a4e, { tex: 'pine', n: 1.5, roughness: 0.95 }), lath2: mat(0x8c683f, { tex: 'pine', n: 1.5, roughness: 0.95 }), key: mat(0xd2c9b6, { tex: 'concrete', roughness: 1 }), plasterBase: mat(0xcabfa6, { tex: 'concrete', roughness: 1 }), plaster: mat(0xece6d8, { tex: 'paint', n: 1.2, roughness: 0.85 }),
    galvP: mat(0x9a9fa2, { tex: 'marmo', metalness: 0.7, roughness: 0.55 }), rust: mat(0x8a4b22, { tex: 'concrete', n: 2, roughness: 0.95 }), castI: mat(0x393532, { tex: 'concrete', n: 1.6, roughness: 0.8, metalness: 0.3 }), lead: mat(0x7c8083, { roughness: 0.55, metalness: 0.6 }), water: mat(0xcfeaf6, { transparent: true, opacity: 0.6, roughness: 0.03, metalness: 0.1, depthWrite: false }), verd: mat(0x5e9e86, { tex: 'concrete', roughness: 0.85 }),
    rot: mat(0x43301f, { tex: 'fur', n: 2, roughness: 1 }), wetStud: mat(0x85673e, { tex: 'pine', roughness: 0.7 }), mold: mat(0x22261f, { roughness: 1 }), mud: mat(0x5a3f26, { tex: 'concrete', n: 3, roughness: 1 }), gallery: mat(0x4a331d, { roughness: 1 }), dropping: mat(0x2a221c, { roughness: 0.8 }), nest1: mat(0xc3b088, { tex: 'fur', n: 2, roughness: 1 }), nest2: mat(0xdccfa9, { tex: 'fur', n: 2, roughness: 1 }), nest3: mat(0xe296a3, { tex: 'fur', n: 2, roughness: 1 }),
    nutO: mat(0xe8742a, { roughness: 0.4 }), nutY: mat(0xf0c52a, { roughness: 0.4 }), tape: mat(0x151515, { roughness: 0.3 }), panel: mat(0xaeb4b9, { metalness: 0.3, roughness: 0.42 }), dead: mat(0xcdd0d3, { metalness: 0.15, roughness: 0.45 }), paper: M.paper, glassS: mat(0xcfe6ee, { transparent: true, opacity: 0.3, roughness: 0.05, depthWrite: false }), tagBack: mat(0x23282d, { roughness: 0.55 }) };
  const sheath = new Set([Q.nmW, Q.nmY, Q.nmO]);

  // ====================================================== framing ======================================================
  const osbStamp = print(420, 230, (g, w, h) => { g.clearRect(0, 0, w, h); g.strokeStyle = g.fillStyle = '#3a2c19'; g.lineWidth = 6; g.strokeRect(6, 6, w - 12, h - 12); g.textAlign = 'center'; g.font = `800 44px ${FF}`; g.fillText('RATED SHEATHING', w / 2, 66, w - 40); g.font = `800 62px ${FF}`; g.fillText('24/16  7/16', w / 2, 138); g.font = `600 32px ${FF}`; g.fillText('EXPOSURE 1', w / 2, 194); }, { alpha: true, glow: 0 });
  const studWall = (Kt, a0, a1, openings = [], rough = []) => {
    const P_ = (b0, b1, d0, d1, y0, y1, m, r = 0.01) => Kt.B(b0, b1, d0, d1, y0, y1, m, r), d0 = OSBT, d1 = OSBT + D;
    const cut = (x0, x1, y0, y1) => { let c = x0; openings.forEach(([o0, o1]) => { if (o1 < x0 || o0 > x1) return; if (y1 > DOOR_H + 0.95 && y0 < DOOR_H + 0.95) { if (o0 > c) P_(c, o0, 0, OSBT, y0, y1, M.osb, 0.004); P_(Math.max(o0, x0), Math.min(o1, x1), 0, OSBT, DOOR_H + 0.95, y1, M.osb, 0.004); } else if (y0 < DOOR_H && o0 > c) P_(c, o0, 0, OSBT, y0, y1, M.osb, 0.004); else if (y0 >= DOOR_H) P_(Math.max(c, x0), Math.min(o1, x1), 0, OSBT, y0, y1, M.osb, 0.004); c = Math.max(c, o1); }); if (c < x1) P_(c, x1, 0, OSBT, y0, y1, M.osb, 0.004); };
    for (let x = a0; x < a1 - 0.01; x += 4) { const e = Math.min(x + 4, a1); cut(x + 0.004, e - 0.004, 0, 7.996); cut(x + 0.004, e - 0.004, 8.004, CEIL); }
    let c = a0; openings.forEach(([o0, o1]) => { P_(c, o0 - 0.25, d0, d1, 0, T, stud2); c = o1 + 0.25; }); P_(c, a1, d0, d1, 0, T, stud2); P_(a0, a1, d0, d1, TOP - 2 * T, TOP - T, stud2); P_(a0, a1, d0, d1, TOP - T, TOP, stud);
    let k = 0; for (let x = a0; x <= a1 - T + 0.001; x += OC) { const xs = Math.min(x, a1 - T), m = k++ % 3 === 1 ? stud2 : stud; if (openings.some(([o0, o1]) => xs + T / 2 > o0 - 0.3 && xs + T / 2 < o1 + 0.3)) { P_(xs, xs + T, d0, d1, DOOR_H + 0.95, TOP - 2 * T, m); continue; }
      const ro = rough.find(([o0, o1]) => xs + T > o0 + 0.01 && xs < o1 - 0.01); if (ro) { P_(xs, xs + T, d0, d1, T, ro[2] - 2 * T, m); P_(xs, xs + T, d0, d1, ro[3] + 0.77, TOP - 2 * T, m); continue; } P_(xs, xs + T, d0, d1, T, TOP - 2 * T, m); }
    const nails = (a, ys) => ys.forEach(y => [-0.03, 0.03].forEach(o => Kt.cyl([a + o, d1 - 0.002, y], [a + o, d1 + 0.003, y], 0.012, Q.steel)));
    rough.forEach(([o0, o1, sill, head]) => { P_(o0 - T, o0, d0, d1, T, head, stud2); P_(o1, o1 + T, d0, d1, T, head, stud2); P_(o0 - T, o1 + T, d0, d0 + T, head, head + 0.77, stud2); P_(o0 - T, o1 + T, d0 + T, d1 - T, head, head + 0.77, M.ply); P_(o0 - T, o1 + T, d1 - T, d1, head, head + 0.77, stud2); P_(o0, o1, d0, d1, sill - 2 * T, sill - T, stud); P_(o0, o1, d0, d1, sill - T, sill, stud2); [o0 - T / 2, o1 + T / 2].forEach(a => nails(a, [head + 0.12, head + 0.38, head + 0.64])); });
    P_(a1 - T, a1, d0, d1, T, TOP - 2 * T, stud2);
    openings.forEach(([o0, o1]) => { P_(o0 - 2 * T, o0 - T, d0, d1, 0, TOP - 2 * T, stud); P_(o0 - T, o0, d0, d1, 0, DOOR_H, stud2); P_(o1, o1 + T, d0, d1, 0, DOOR_H, stud2); P_(o1 + T, o1 + 2 * T, d0, d1, 0, TOP - 2 * T, stud); P_(o0 - T, o1 + T, d0, d1, DOOR_H, DOOR_H + 0.8, stud2); P_(o0 - T, o1 + T, d0, d1, DOOR_H + 0.8, DOOR_H + 0.95, stud); });
  };
  const bays = (a0, a1) => { const xs = []; for (let x = a0; x <= a1 - T + 0.001; x += OC) xs.push(Math.min(x, a1 - T)); if (a1 - T - xs[xs.length - 1] > 0.01) xs.push(a1 - T); const out = []; for (let i = 0; i < xs.length - 1; i++) out.push([xs[i] + T, xs[i + 1]]); return out; };
  const Z0 = 45.25 + SD + 0.05, eB = bays(Z0, 65.125), wB = eB.slice().reverse(), sB = bays(97.125 + SD, 113.625 - SD).reverse(), RO = [[wB[5][0] + T, wB[3][1] - T, 3.0, 6.83]];
  const KE = kit('z', 113.625, -1), KS = kit('x', 65.125, -1), KW = kit('z', 97.125, 1), KN = kit('x', 45.25, 1);
  studWall(KN, 97.125, 113.625, [[100.38, 106.38]]); studWall(KW, Z0, 65.125, [], RO); studWall(KE, Z0, 65.125); studWall(KS, 97.125 + SD, 113.625 - SD);
  [[97.125, 100.13], [106.63, 113.625]].forEach(([a, b]) => markRect(a, 45.25, b, 45.65)); markRect(97.125, Z0, 97.525, 65.125); markRect(113.225, Z0, 113.625, 65.125); markRect(97.125 + SD, 64.725, 113.625 - SD, 65.125);
  [[KE, eB[2]], [KS, sB[13] || sB[sB.length - 1]]].forEach(([Kt, b]) => { if (b) Kt.plane(mid(b) - 0.36, mid(b) + 0.36, c0 + 0.003, 1.3, 1.7, osbStamp).renderOrder = 1; });
  // north wall: half-inch drywall hung in 4x8 sheets, taped and first-coat mudded, not yet sanded or primed
  { const a0 = 97.125, a1 = 113.625, len = a1 - a0, PX = 90, o0 = 100.38, o1 = 106.38, X = x => (x - a0) * PX, Y = y => (CEIL - y) * PX, mud = '#eceae2';
    const board = tm(Math.round(len * PX), CEIL * PX, [len, CEIL], (g, W, H) => { g.fillStyle = '#d3d2ca'; g.fillRect(0, 0, W, H); for (let i = 0; i < 12000; i++) { g.fillStyle = `rgba(${i & 1 ? '255,255,255' : '150,148,140'},.06)`; g.fillRect(rnd() * W, rnd() * H, 3, 2); }
      const band = (x, y, w, h) => { const v = h > w, n = Math.ceil((v ? h : w) / 26); for (let i = 0; i < n; i++) { const j = (rnd() - 0.5) * 0.12 * PX, q = v ? [x + j, y + h * i / n, w, h / n + 1] : [x + w * i / n, y + j, w / n + 1, h], gr = v ? g.createLinearGradient(q[0], 0, q[0] + w, 0) : g.createLinearGradient(0, q[1], 0, q[1] + h); gr.addColorStop(0, 'rgba(236,234,226,0)'); gr.addColorStop(0.18, mud); gr.addColorStop(0.82, mud); gr.addColorStop(1, 'rgba(236,234,226,0)'); g.fillStyle = gr; g.fillRect(...q); } g.strokeStyle = 'rgba(150,146,134,.16)'; g.lineWidth = 1.5; for (let i = 0; i < 40; i++) { g.beginPath(); const px = x + rnd() * w, py = y + rnd() * h; g.moveTo(px, py); v ? g.lineTo(px + (rnd() - 0.5) * 6, py + 60) : g.lineTo(px + 60, py + (rnd() - 0.5) * 6); g.stroke(); } };
      [4, 8].forEach(y => band(0, Y(y) - 0.4 * PX, W, 0.8 * PX)); [[0, 4, 0], [4, 8, 4], [8, CEIL, 0]].forEach(([y0, y1, off]) => { for (let x = a0 + 8 - off; x < a1; x += 8) band(X(x) - 0.45 * PX, Y(y1), 0.9 * PX, (y1 - y0) * PX); });
      for (let x = a0 + T / 2; x < a1; x += OC) for (let y = 0.5; y < CEIL; y++) { g.save(); g.translate(X(x) + (rnd() - 0.5) * 5, Y(y)); g.rotate(rnd()); g.fillStyle = mud; g.beginPath(); g.ellipse(0, 0, 0.11 * PX, 0.075 * PX, 0, 0, 7); g.fill(); g.restore(); } g.fillStyle = mud; g.fillRect(X(o0) - 0.3 * PX, Y(DOOR_H) - 0.3 * PX, (o1 - o0 + 0.6) * PX, 0.3 * PX); g.fillRect(X(o0) - 0.3 * PX, Y(DOOR_H), 0.3 * PX, DOOR_H * PX); g.fillRect(X(o1), Y(DOOR_H), 0.3 * PX, DOOR_H * PX); }, { nk: 1.1, roughness: 0.92 });
    [board.map, board.normalMap].forEach(t => t.offset.set(-a0 / len, 0));
    const sh = extr([[a0, 0.02], [o0, 0.02], [o0, DOOR_H], [o1, DOOR_H], [o1, 0.02], [a1, 0.02], [a1, CEIL], [a0, CEIL]], 0.042); KN.A.add(sh, board, 0, 0, c1); [[o0 - 0.012, o0 + 0.004, 0, DOOR_H], [o1 - 0.004, o1 + 0.012, 0, DOOR_H], [o0, o1, DOOR_H - 0.004, DOOR_H + 0.012]].forEach(([a, b, y0, y1]) => KN.B(a, b, OSBT, c1 + 0.042, y0, y1, M.whiteM, 0)); }

  // ====================================================== signs and labels ======================================================
  const stain = u => { const cv = canvas(256, 2048), g = cv.getContext('2d'), w = 128, h = 1024; g.scale(2, 2);
    const Y = ft => h - (ft - CT) / (CB - CT) * h, xd = u * w;
    for (let i = 0; i < 70; i++) { const x = rnd() * w, y = Y(0.15 + rnd() * 2.0), r = 12 + rnd() * 40; const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, 'rgba(92,62,30,.35)'); gr.addColorStop(1, 'rgba(92,62,30,0)'); g.fillStyle = gr; g.fillRect(x - r, y - r, 2 * r, 2 * r); }
    g.fillStyle = 'rgba(96,66,34,.22)'; g.beginPath(); g.moveTo(0, h); for (let x = 0; x <= w; x += 6) g.lineTo(x, Y(2.3 + Math.sin(x * 0.07) * 0.1 + rnd() * 0.05)); g.lineTo(w, h); g.fill();
    g.strokeStyle = 'rgba(80,52,24,.6)'; g.lineWidth = 3; g.beginPath(); for (let x = 0; x <= w; x += 6) { const y = Y(2.3 + Math.sin(x * 0.07) * 0.1 + rnd() * 0.05); x ? g.lineTo(x, y) : g.moveTo(x, y); } g.stroke();
    const gr = g.createLinearGradient(0, Y(5.95), 0, Y(2.2)); gr.addColorStop(0, 'rgba(95,64,32,.18)'); gr.addColorStop(1, 'rgba(95,64,32,.55)'); g.fillStyle = gr;
    g.beginPath(); g.moveTo(xd - 5, Y(5.95)); g.bezierCurveTo(xd - 10, Y(4.6), xd - 18, Y(3.3), xd - 26, Y(2.2)); g.lineTo(xd + 26, Y(2.2)); g.bezierCurveTo(xd + 16, Y(3.3), xd + 10, Y(4.6), xd + 5, Y(5.95)); g.fill();
    for (let i = 0; i < 520; i++) { const x = rnd() * w, y = Y(0.15 + Math.pow(rnd(), 1.6) * 2.7), r = 0.6 + rnd() * 1.8; g.fillStyle = rnd() < 0.7 ? 'rgba(28,30,24,.8)' : 'rgba(70,92,58,.65)'; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }
    const t = new THREE.CanvasTexture(cv); t.encoding = THREE.sRGBEncoding; return t; };
  const marker = (txt, w, h) => print(512, Math.round(512 * h / w), (g, W, H) => { g.clearRect(0, 0, W, H);
    const F = s => `700 ${s}px "Comic Sans MS", "Segoe Print", "Bradley Hand", "Marker Felt", Archivo, sans-serif`; let fs = Math.min(H * 0.45, 72); g.font = F(fs); while (g.measureText(txt).width > W * 0.86 && fs > 18) { fs -= 2; g.font = F(fs); }
    g.fillStyle = '#1b1b1b'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.save(); g.translate(W / 2, H / 2); g.rotate(-0.03); g.fillText(txt, 0, 0); g.restore();
  }, { alpha: true, glow: 0, still: true });
  const rr = (g, x, y, w, h, r) => { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); };
  const signMat = (cv, draw, alpha) => { const m = print(cv.width, cv.height, (g, w, h) => { draw(); g.drawImage(cv, 0, 0); }, { alpha, glow: 0.12, rough: 0.6 }); return m; };
  const CAT = { framing: ['FRAMING', '#3b4248'], insul: ['INSULATION', '#b4466c'], elec: ['ELECTRICAL', '#b7700a'], plumb: ['PLUMBING', '#1f5fa6'], hvac: ['HEATING & COOLING', '#0f7a74'], gas: ['GAS', '#8a7300'], build: ['BUILT INTO THE WALL', '#7a5230'], old: ['OLDER HOMES', '#6b5a48'], oldwarn: ['OLDER HOMES · CAUTION', '#b23a0e'], warn: ['WARNING SIGNS', '#c2410c'] };
  const PX = 300, SS = 1.5;   // drawn at 300 px per foot, supersampled
  // numbered placard above a station, sized to the bays it covers
  const tag = (K, a0, a1, n, cat, title, note) => {
    if (a1 - a0 > 3.6) { const c = (a0 + a1) / 2; a0 = c - 1.8; a1 = c + 1.8; }
    const cw = Math.round((a1 - a0) * PX), pad = 16, band = 40, badge = 46, lh = 36, nh = 29;
    const cv = document.createElement('canvas'), g = cv.getContext('2d');
    const fT = `800 33px ${FF}`, fN = `500 24px ${FF}`;
    const wrap = (txt, font, max) => { g.font = font; const out = []; let cur = ''; txt.split(' ').forEach(wd => { const t = cur ? cur + ' ' + wd : wd; if (cur && g.measureText(t).width > max) { out.push(cur); cur = wd; } else cur = t; }); if (cur) out.push(cur); return out; };
    const lay = () => { const tl = wrap(title, fT, cw - pad * 2 - badge - 12), nl = wrap(note, fN, cw - pad * 2); return { tl, nl, h: band + 14 + Math.max(badge, tl.length * lh) + 10 + nl.length * nh + pad }; };
    const ch = Math.round(lay().h * 1.1 + 8); cv.width = Math.round(cw * SS); cv.height = Math.round(ch * SS);
    const [cn, cc] = CAT[cat];
    const draw = () => { g.setTransform(SS, 0, 0, SS, 0, 0);
      const { tl, nl } = lay();
      g.fillStyle = '#fbfaf6'; g.fillRect(0, 0, cw, ch); g.fillStyle = cc; g.fillRect(0, 0, cw, band);
      g.fillStyle = '#fff'; g.font = `700 20px ${FF}`; g.textBaseline = 'middle'; g.textAlign = 'left'; g.fillText(cn, pad, band / 2 + 1);
      const by = band + 14; g.beginPath(); g.arc(pad + badge / 2, by + badge / 2, badge / 2, 0, 7); g.fillStyle = cat === 'warn' || cat === 'oldwarn' ? cc : '#1d2125'; g.fill();
      g.fillStyle = '#fff'; g.font = `800 24px ${FF}`; g.textAlign = 'center'; g.fillText(String(n), pad + badge / 2, by + badge / 2 + 1);
      g.textAlign = 'left'; g.textBaseline = 'top'; g.fillStyle = '#1d2125'; g.font = fT;
      const ty = by + Math.max(0, (badge - tl.length * lh) / 2) + 3; tl.forEach((l, i) => g.fillText(l, pad + badge + 12, ty + i * lh));
      g.font = fN; g.fillStyle = '#3f464c'; const ny = by + Math.max(badge, tl.length * lh) + 10; nl.forEach((l, i) => g.fillText(l, pad, ny + i * nh));
      g.strokeStyle = 'rgba(29,33,37,.25)'; g.lineWidth = 3; g.strokeRect(1.5, 1.5, cw - 3, ch - 3);
    };
    draw();
    const h = ch / PX, yt = 8.95, d = c1 + 0.085;
    K.plane(a0, a1, d, yt - h, yt, signMat(cv, draw));
    K.B(a0 - 0.02, a1 + 0.02, c1 + 0.05, d - 0.003, yt - h - 0.02, yt + 0.02, Q.tagBack, 0.01); [a0 + 0.06, a1 - 0.06].forEach(a => K.cyl([a, d - 0.004, yt - 0.055], [a, d + 0.008, yt - 0.055], 0.02, Q.steel));
  };
  const tagBay = (K, b, ...r) => tag(K, b[0] - T / 2 + 0.02, b[1] + T / 2 - 0.02, ...r);
  const tagBays = (K, bA, bB, ...r) => tag(K, Math.min(bA[0], bB[0]) - T / 2 + 0.02, Math.max(bA[1], bB[1]) + T / 2 - 0.02, ...r);
  // small dark label with an orange pointer: arrow 'a+'/'a-' points along the wall, 'U'/'D' up or down
  const callout = (K, a, y, text, arrow = '', d = c1 + 0.012) => {
    const fnt = `800 25px ${FF}`, mg = document.createElement('canvas').getContext('2d'); mg.font = fnt;
    const side = arrow === 'a+' || arrow === 'a-' ? (((arrow === 'a+') !== K.flip) ? 'R' : 'L') : arrow;
    const ah = 22, tw = Math.ceil(mg.measureText(text).width * 1.08) + 26, cw = tw + (side === 'L' || side === 'R' ? ah : 0), ch = 40 + (side === 'U' || side === 'D' ? ah - 4 : 0);
    const cv = document.createElement('canvas'); cv.width = Math.round(cw * SS); cv.height = Math.round(ch * SS); const g = cv.getContext('2d');
    const bx = side === 'L' ? ah : 0, by = side === 'U' ? ah - 4 : 0;
    const draw = () => { g.setTransform(SS, 0, 0, SS, 0, 0);
      g.clearRect(0, 0, cw, ch); g.fillStyle = '#1d2125'; rr(g, bx, by, tw, 40, 9); g.fill(); g.fillStyle = '#e85d04'; g.beginPath();
      if (side === 'R') { g.moveTo(cw, by + 20); g.lineTo(tw - 2, by + 5); g.lineTo(tw - 2, by + 35); }
      if (side === 'L') { g.moveTo(0, 20); g.lineTo(ah + 2, 5); g.lineTo(ah + 2, 35); }
      if (side === 'U') { g.moveTo(cw / 2, 0); g.lineTo(cw / 2 - 14, ah - 2); g.lineTo(cw / 2 + 14, ah - 2); }
      if (side === 'D') { g.moveTo(cw / 2, ch); g.lineTo(cw / 2 - 14, 38); g.lineTo(cw / 2 + 14, 38); }
      g.fill(); g.fillStyle = '#fff'; g.font = fnt; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, bx + tw / 2, by + 21);
    };
    draw();
    const w = cw / PX, h = ch / PX; K.plane(a - w / 2, a + w / 2, d, y - h / 2, y + h / 2, signMat(cv, draw, true));
  };
  const dimLine = (K, a0, a1, y, text, d = c1 + 0.012) => {
    const cw = Math.round(Math.abs(a1 - a0) * PX), ch = 84, cv = document.createElement('canvas'); cv.width = Math.round(cw * SS); cv.height = Math.round(ch * SS); const g = cv.getContext('2d');
    const draw = () => { g.setTransform(SS, 0, 0, SS, 0, 0);
      g.clearRect(0, 0, cw, ch); g.strokeStyle = g.fillStyle = '#e85d04'; g.lineWidth = 4; const ly = 64;
      g.beginPath(); g.moveTo(2, ly); g.lineTo(cw - 2, ly); g.stroke(); [2, cw - 2].forEach(x => { g.beginPath(); g.moveTo(x, ly - 16); g.lineTo(x, ly + 16); g.stroke(); });
      [[2, 1], [cw - 2, -1]].forEach(([x, s]) => { g.beginPath(); g.moveTo(x, ly); g.lineTo(x + 18 * s, ly - 8); g.lineTo(x + 18 * s, ly + 8); g.fill(); });
      g.font = `800 25px ${FF}`; const tw = g.measureText(text).width * 1.08 + 22; g.fillStyle = '#1d2125'; rr(g, (cw - tw) / 2, 4, tw, 40, 9); g.fill();
      g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, cw / 2, 25);
    };
    draw(); K.plane(a0, a1, d, y - ch / PX / 2, y + ch / PX / 2, signMat(cv, draw, true));
  };
  const sl = (K, a, off) => a + (K.flip ? off : -off);   // move off feet toward the viewer's left
  const staple = (K, a, d, y) => K.A.tube([[K.U(a) - 0.017, y, d - 0.004], [K.U(a) - 0.017, y, d + 0.006], [K.U(a) + 0.017, y, d + 0.006], [K.U(a) + 0.017, y, d - 0.004]], 0.0032, Q.staple, { bend: 0.004, seg: 5, n: 2 });
  const strap = (K, side, s, dC, y) => K.B(side, side + s * 0.066, dC - 0.036, dC + 0.036, y - 0.012, y + 0.012, Q.staple);   // cable staple on a stud side
  const box2 = (K, a0, a1, y0, y1, m, depth, f = c1 + 0.042) => E.box(K.A, (K.U(a0) + K.U(a1)) / 2, (y0 + y1) / 2, f, m, a1 - a0, y1 - y0, depth);
  const tails = (K, a, y, f = c1 + 0.044, green = false) => [[-0.03, Q.blk], [0, Q.wht], [0.03, green ? Q.grn : Q.copper]].forEach(([o, m], i) =>
    K.path([[a + o, f - 0.01, y + 0.02], [a + o * 1.4, f + 0.1, y + 0.03 - i * 0.01], [a + o * 2, f + 0.17, y - 0.04 - i * 0.03]], i === 2 && !green ? 0.006 : 0.011, m));
  const lvRing = (K, side, ac, yc) => {
    const m = Q.lv, d0 = c1, d1 = c1 + 0.042;
    K.B(ac - 0.13, ac + 0.13, d0, d1, yc + 0.13, yc + 0.18, m); K.B(ac - 0.13, ac + 0.13, d0, d1, yc - 0.18, yc - 0.13, m);
    K.B(ac - 0.13, ac - 0.075, d0, d1, yc - 0.13, yc + 0.13, m); K.B(ac + 0.075, ac + 0.13, d0, d1, yc - 0.13, yc + 0.13, m);
    const near = Math.abs(ac - 0.13 - side) < Math.abs(ac + 0.13 - side) ? ac - 0.13 : ac + 0.13;
    K.B(side, near, d0, d0 + 0.012, yc - 0.17, yc + 0.17, m);
  };

  // ===== EAST WALL: framing, then insulation =====
  {
    const K = KE, B = eB;
    // 1 · framing: the first five bays stay open
    tagBays(K, B[0], B[4], 1, 'framing', 'Wall framing', '2x4 studs stand 16 in. on center between a bottom plate and a doubled top plate. OSB sheathing braces the outside. These first five bays are left open so you can see the bones of the wall.');
    dimLine(K, B[1][0] - T / 2, B[2][0] - T / 2, 6.3, '16 in. on center');
    callout(K, mid(B[0]), 8.6, 'DOUBLE TOP PLATE', 'U');
    callout(K, mid(B[1]), 0.3, 'BOTTOM PLATE', 'D');
    callout(K, B[2][1] - 0.32, 4.6, 'STUD', 'a+');
    callout(K, mid(B[3]), 3.2, 'OSB SHEATHING', '', c0 + 0.006);
    // 2 · kraft-faced fiberglass (one batt with its facing cut back)
    [B[5], B[6]].forEach((b, i) => {
      K.batt(b[0], b[1], c0, c1 - 0.014, CT, CB, Q.pink);
      const top = i ? 5.2 : CB, e = i * 0.002;
      K.relief(b[0] - 0.06, b[1] + 0.06, CT, top, 0.06, (x, y, w) => { const k = Math.min(x, w - x), n = Math.sin(y * 9.4 + x * 2) * 0.004 + Math.sin(y * 23 + x * 11) * 0.002; return k < 0.075 ? c1 + 0.004 + e : c1 + 0.004 + e + 0.022 * Math.min(1, (k - 0.075) * 6) + n; }, Q.kraft); if (i) { const p = []; for (let k = 0; k <= 10; k++) p.push([K.U(b[0]) + (K.U(b[1]) - K.U(b[0])) * k / 10, top + Math.sin(k * 2.3) * 0.015, c1 + 0.03 + Math.sin(k * 1.7) * 0.012]); K.A.tube(p, 0.028, Q.kraft, { bend: 0.05, seg: 10 }); }
      for (let y = CT + 0.35; y < top; y += 0.67) { staple(K, b[0] - 0.03, c1 + 0.004 + e, y); staple(K, b[1] + 0.03, c1 + 0.004 + e, y); }
    });
    tagBays(K, B[5], B[6], 2, 'insul', 'Kraft-faced fiberglass, R-13', 'The paper facing slows moisture and has flanges that staple to the studs. Paper goes toward the heated side. One batt is cut back to show the glass fibers.');
    // 3 · unfaced fiberglass under a poly vapor retarder
    { const b = B[7];
      K.batt(b[0], b[1], c0, c1 - 0.014, CT, CB, Q.yellow);
      K.relief(b[0] - T / 2 + 0.004, b[1] + T / 2 - 0.004, CT, CB, 0.05, (x, y) => c1 + 0.007 + 0.005 * (1 + Math.sin(x * 17 + Math.sin(y * 2.1) * 3) * Math.sin(y * 3.1 + x * 6)), Q.poly); K.plane(mid(b) - 0.16, mid(b) + 0.16, c1 + 0.021, 3.4, 4.84, Q.polyT).renderOrder = 2;
      for (let y = CT + 0.5; y < CB; y += 1.0) { staple(K, b[0] - T / 2 + 0.03, c1 + 0.009, y); staple(K, b[1] + T / 2 - 0.03, c1 + 0.009, y); }
      tagBay(K, b, 3, 'insul', 'Unfaced batt + plastic', 'Plain batts friction-fit between studs. In very cold climates a 6-mil plastic vapor retarder covers them. Skip the plastic in mixed or humid climates.'); }
    // 4 · mineral wool, three batts
    { const b = B[8];
      [[CT, CT + 3.92], [CT + 3.935, CT + 7.855], [CT + 7.87, CB]].forEach(([y0, y1]) => K.batt(b[0], b[1], c0, c1 - 0.006, y0, y1, Q.mw, 0.004));
      tagBay(K, b, 4, 'insul', 'Mineral wool, R-15', 'Spun from rock. Denser than fiberglass, so more R-value fits in a 2x4 wall. Fire-resistant and quiet. Cut it with a bread knife.'); }
    // 5 · recycled denim
    { const b = B[9]; K.batt(b[0], b[1], c0, c1 - 0.012, CT, CB, Q.denim);
      tagBay(K, b, 5, 'insul', 'Cotton (recycled denim)', 'Old blue jeans treated with borate against fire, mold and bugs. About R-13 in a 2x4 wall. No itch, but harder to cut cleanly.'); }
    // 6 · dense-pack cellulose behind netting
    { const b = B[10]; const bulge = (x, y, w) => 0.035 * Math.sin(PI * x / w) * (0.8 + 0.2 * Math.sin(y * 10.5)); K.relief(b[0], b[1], CT, CB, 0.06, (x, y, w) => c1 - 0.006 + bulge(x, y, w), Q.cell); K.relief(b[0] - 0.05, b[1] + 0.05, CT, CB, 0.08, (x, y, w) => c1 + 0.004 + bulge(x, y, w), Q.net);
      for (let y = CT + 0.3; y < CB; y += 0.6) { staple(K, b[0] - 0.035, c1 + 0.005, y); staple(K, b[1] + 0.035, c1 + 0.005, y); }
      tagBay(K, b, 6, 'insul', 'Dense-pack cellulose', 'Shredded recycled paper blown in behind netting until it is packed firm. In older homes it is blown in through small holes drilled in the wall.'); }
    // 7 · open-cell spray foam, trimmed flush except at the top
    { const b = B[11]; K.B(b[0], b[1], c0, c1 - 0.003, CT, 6.6, Q.oc, 0.003); { const L = lobes(wid(b), CB - 6.5, 0.2); K.relief(b[0], b[1], 6.59, CB, 0.028, (x, y, w, h) => c1 - 0.06 + 0.11 * L(x, y) * Math.min(1, x * 9 + 0.35, (w - x) * 9 + 0.35, y * 8 + 0.3), Q.ocRaw); }
      tagBay(K, b, 7, 'insul', 'Open-cell spray foam', 'Sprays on and expands to fill every gap, then is trimmed flush. Soft and spongy, about R-3.7 per inch. The top is left untrimmed.'); }
    // 8 · closed-cell spray foam, about 2 in. thick
    { const b = B[12]; { const L = lobes(wid(b), CB - CT, 0.17); K.relief(b[0], b[1], CT, CB, 0.03, (x, y, w) => c0 + 0.085 + 0.075 * L(x, y) + 0.1 * Math.exp(-Math.min(x, w - x) * 16), Q.cc); }
      tagBay(K, b, 8, 'insul', 'Closed-cell spray foam', 'Hard, dense foam about 2 in. thick. Blocks air and moisture and stiffens the wall. Highest R-value per inch here, about R-6.5.'); }
    // 9 · rigid foam boards cut to fit
    { const bI = B[13], bX = B[14];
      K.B(bI[0] + 0.006, bI[1] - 0.006, c0, c0 + 0.123, CT, CB, Q.isoEdge, 0.004); K.relief(bI[0] + 0.008, bI[1] - 0.008, CT + 0.002, CB - 0.002, 0.6, () => c0 + 0.1255, Q.iso);
      K.B(bX[0] + 0.006, bX[1] - 0.006, c0, c0 + 0.123, CT, CB, Q.xpsEdge, 0.004); K.relief(bX[0] + 0.008, bX[1] - 0.008, CT + 0.002, CB - 0.002, 0.6, () => c0 + 0.1255, Q.xps);
      [bI, bX].forEach(b => {
        [b[0] + 0.02, b[1] - 0.02].forEach(a => K.cyl([a, c0 + 0.125, CT + 0.02], [a, c0 + 0.125, CB - 0.02], 0.02, Q.bead, 6));
        [CT + 0.02, CB - 0.02].forEach(y => K.cyl([b[0] + 0.02, c0 + 0.125, y], [b[1] - 0.02, c0 + 0.125, y], 0.02, Q.bead, 6));
      });
      tag(K, bI[0] - T / 2 + 0.02, bX[0] - 0.03, 9, 'insul', 'Rigid foam boards', 'Foil-faced polyiso (left) and XPS (right), cut to fit and sealed with canned foam. More often used as a continuous layer outside the studs.'); }
  }

  // ===== SOUTH WALL: wiring, then plumbing, heating and gas; the last three bays stay open =====
  {
    const K = KS, B = sB, [S1, S2, S3] = B;
    // 10 · NM cable
    const aO = S1[1] - 0.034;   // orange 10/2 passing straight through
    K.cyl([aO, c1 - 0.075, 0], [aO, c1 - 0.075, TP], 0.027, Q.nmO, 10);
    [1.6, 4.6, 7.6].forEach(y => strap(K, S1[1], -1, c1 - 0.075, y));
    const aY = S1[0] + 0.034;   // yellow 12/2 down, across through drilled studs, into a receptacle box
    K.path([[aY, cm, TP], [aY, cm, 2.2], [aY - 0.06, cm, 2.03], [S3[0] + 0.24, cm, 2.0], [S3[0] + 0.12, cm + 0.03, 1.82], [S3[0] + 0.083, 0.25, 1.47]], 0.027, Q.nmY);
    [8.5, 5.5, 3.0].forEach(y => strap(K, S1[0], 1, cm, y));
    [[S2[1], S1[0]], [S3[1], S2[0]]].forEach(([s0, s1]) => K.B(s0, s1, c1, c1 + 0.006, 1.875, 2.125, Q.steel));   // nail plates
    box2(K, S3[0], S3[0] + 0.167, 1.21, 1.46, Q.blueBox, 0.24); tails(K, S3[0] + 0.083, 1.335);
    const aW = S2[0] + 0.034;   // white 14/2 down to a switch box
    K.path([[aW, cm, TP], [aW, cm, 4.45], [S2[0] + 0.083, 0.25, 4.135]], 0.025, Q.nmW);
    [8.0, 6.0].forEach(y => strap(K, S2[0], 1, cm, y));
    box2(K, S2[0], S2[0] + 0.167, 3.875, 4.125, Q.blueBox, 0.24); tails(K, S2[0] + 0.083, 4.0);
    callout(K, S2[0] + 0.4, 2.45, 'NAIL PLATE', 'a-');
    tag(K, S3[0] - T / 2 + 0.02, S1[1] + 0.05, 10, 'elec', 'NM cable ("Romex")', 'The most common house wiring. Jacket color tells the size: white 14 ga (15 A), yellow 12 ga (20 A), orange 10 ga (30 A). Stapled within 12 in. of boxes; steel nail plates stop drywall screws.');
    // 11 · MC cable into a 4 in. square box with a mud ring
    { const b = B[3], aM = b[0] + 0.05, dM = cm - 0.02;
      K.B(b[0], b[0] + 0.333, c1 - 0.177, c1, 3.833, 4.167, Q.steel);
      K.B(b[0] + 0.02, b[0] + 0.313, c1, c1 + 0.008, 3.853, 4.147, Q.steel);
      K.B(b[0] + 0.083, b[0] + 0.25, c1 + 0.008, c1 + 0.042, 3.855, 4.145, Q.steel);
      K.B(b[0] + 0.1, b[0] + 0.233, c1 + 0.042, c1 + 0.044, 3.875, 4.125, Q.dark);
      K.ribbed([[aM, dM, TP], [aM, dM, 4.29]], 0.029, Q.mc, 0.04, 0.0035);
      K.cyl([aM, dM, 4.167], [aM, dM, 4.29], 0.042, Q.steel, 10); K.cyl([aM, dM, 4.29], [aM, dM, 4.31], 0.036, Q.red, 10);
      [5.5, 8.2].forEach(y => strap(K, b[0], 1, dM, y));
      tails(K, b[0] + 0.166, 4.0, c1 + 0.044, true);
      tagBay(K, b, 11, 'elec', 'Metal-clad (MC) cable', 'Wires inside flexible steel armor, for places where cable could get damaged. A fitting and red bushing at the box keep the cut armor off the wires.'); }
    // 12 · EMT conduit between two steel boxes
    { const b = B[4], aE = b[0] + 0.083, dE = 0.25;
      box2(K, b[0], b[0] + 0.167, 3.875, 4.125, Q.steel, 0.21); box2(K, b[0], b[0] + 0.167, 1.208, 1.458, Q.steel, 0.21);
      K.cyl([aE, dE, TP], [aE, dE, 4.125], 0.03, Q.emt, 12); K.cyl([aE, dE, 3.875], [aE, dE, 1.458], 0.03, Q.emt, 12);
      [[4.125, 4.23], [3.77, 3.875], [1.458, 1.56]].forEach(([y0, y1]) => K.cyl([aE, dE, y0], [aE, dE, y1], 0.04, Q.steel, 8));
      K.cyl([aE, dE, 6.9], [aE, dE, 7.05], 0.038, Q.steel, 10);
      [2.6, 6.0, 8.6].forEach(y => K.B(b[0], aE + 0.04, dE + 0.03, dE + 0.038, y - 0.04, y + 0.04, Q.steel));
      tails(K, aE, 4.0, c1 + 0.044, true); tails(K, aE, 1.333, c1 + 0.044, true);
      tagBay(K, b, 12, 'elec', 'EMT conduit', 'Thin steel tubing. Wires are pulled through after it is installed, so more can be added later. Common in garages, basements and shops.'); }
    // 13 · low-voltage cable to open rings
    { const b = B[5], ac = b[0] + 0.17;
      lvRing(K, b[0], ac, 1.333); lvRing(K, b[0], ac, 5.0);
      const end = (a, y) => [[a, c1 - 0.02, y + 0.07], [a, c1 + 0.12, y], [a + 0.01, c1 + 0.2, y - 0.1]];
      K.path([[b[1] - 0.04, cm - 0.04, TP], [b[1] - 0.04, cm - 0.04, 2.7], [ac + 0.25, cm - 0.02, 1.9], [ac + 0.03, cm, 1.5], ...end(ac + 0.03, 1.38)], 0.02, Q.cat6);
      K.path([[b[1] - 0.09, cm, TP], [b[1] - 0.09, cm, 2.65], [ac + 0.2, cm + 0.01, 1.85], [ac - 0.02, cm + 0.02, 1.5], ...end(ac - 0.02, 1.33)], 0.022, Q.coax);
      K.path([[b[1] - 0.14, cm + 0.04, TP], [b[1] - 0.14, cm + 0.04, 2.6], [ac + 0.15, cm + 0.04, 1.8], [ac - 0.05, cm + 0.04, 1.45], ...end(ac - 0.05, 1.28)], 0.016, Q.spk);
      K.path([[b[1] - 0.19, cm, TP], [b[1] - 0.19, cm, 5.75], [ac + 0.05, cm + 0.02, 5.25], ...end(ac, 5.02)], 0.016, Q.tstat);
      K.B(b[1] - 0.22, b[1] - 0.01, cm - 0.075, cm + 0.075, 7.0, 7.05, Q.blk);
      tagBay(K, b, 13, 'elec', 'Low-voltage cable', 'Network (blue), TV coax (black), speaker and thermostat wire. They use open rings instead of boxes. Keep them away from power cables, or cross at a right angle.'); }
    // 14 · PEX supply to sink stub-outs and angle stops
    { const b = B[6], c = mid(b);
      K.B(b[0], b[1], c0, c0 + 0.125, 1.42, 1.71, stud2);
      [[sl(K, c, 0.33), Q.pexR], [sl(K, c, -0.33), Q.pexB]].forEach(([a, m]) => {
        K.cyl([a, 0.215, 0], [a, 0.215, 1.5], 0.03, m, 12); K.cyl([a, 0.215, 1.43], [a, 0.215, 1.5], 0.037, Q.copper, 12);
        K.B(a - 0.045, a + 0.045, 0.161, 0.27, 1.5, 1.66, Q.brass); K.B(a - 0.09, a + 0.09, 0.161, 0.175, 1.52, 1.64, Q.brass);
        K.cyl([a, 0.27, 1.58], [a, c1 + 0.22, 1.58], 0.026, Q.copper, 12);
        K.cyl([a, c1 + 0.042, 1.58], [a, c1 + 0.056, 1.58], 0.075, Q.chrome, 20);
        K.cyl([a, c1 + 0.16, 1.58], [a, c1 + 0.26, 1.58], 0.04, Q.chrome, 14); K.cyl([a, c1 + 0.26, 1.58], [a, c1 + 0.285, 1.58], 0.014, Q.chrome, 8);
        K.B(a - 0.055, a + 0.055, c1 + 0.285, c1 + 0.31, 1.555, 1.605, Q.chrome);
        K.cyl([a, c1 + 0.21, 1.6], [a, c1 + 0.21, 1.78], 0.02, Q.chrome, 10); K.cyl([a, c1 + 0.21, 1.64], [a, c1 + 0.21, 1.69], 0.03, Q.chrome, 6);
      });
      tagBay(K, b, 14, 'plumb', 'PEX water lines', 'Flexible plastic tubing: red for hot, blue for cold. It comes up through the floor to stub-outs and shutoff valves for a sink. Blocking holds the fittings tight.'); }
    // 15 · copper supply to a shower valve, shower arm and tub spout
    { const b = B[7], c = mid(b), dP = 0.215, r = 0.026;
      [[3.72, 4.01], [6.42, 6.71], [2.86, 3.15]].forEach(([y0, y1]) => K.B(b[0], b[1], c0, c0 + 0.125, y0, y1, stud2));
      K.B(c - 0.1, c + 0.1, 0.165, 0.27, 3.72, 4.08, Q.brass);
      K.cyl([c, 0.27, 3.9], [c, c1 + 0.03, 3.9], 0.05, Q.brass, 16); K.cyl([c, c1 + 0.03, 3.9], [c, c1 + 0.13, 3.9], 0.02, Q.chrome, 10);
      K.B(c - 0.17, c + 0.17, c1 - 0.005, c1 + 0.06, 3.73, 4.07, Q.guard);
      [sl(K, c, 0.32), sl(K, c, -0.32)].forEach(a => { K.cyl([a, dP, 0], [a, dP, 3.9], r, Q.copper); K.sph([a, dP, 3.9], r + 0.006, Q.copper); K.cyl([a, dP, 3.9], [c + (a > c ? 0.1 : -0.1), dP, 3.9], r, Q.copper); });
      K.cyl([c, dP, 4.08], [c, dP, 6.56], r, Q.copper);
      K.B(c - 0.045, c + 0.045, 0.161, 0.27, 6.48, 6.64, Q.brass); K.B(c - 0.09, c + 0.09, 0.161, 0.175, 6.5, 6.62, Q.brass);
      K.cyl([c, 0.27, 6.56], [c, c1 + 0.2, 6.56], 0.028, Q.brass); K.cyl([c, c1 + 0.2, 6.56], [c, c1 + 0.25, 6.56], 0.036, Q.brass, 8);
      K.cyl([c, dP, 3.72], [c, dP, 3.0], r, Q.copper); K.sph([c, dP, 3.0], r + 0.006, Q.copper);
      K.cyl([c, dP, 3.0], [c, c1 + 0.25, 3.0], r, Q.copper); K.cyl([c, c1 + 0.25, 3.0], [c, c1 + 0.29, 3.0], 0.034, Q.copper, 10);
      tagBay(K, b, 15, 'plumb', 'Copper & shower valve', 'Copper lines feed a pressure-balancing valve. Blocking holds the valve, the shower arm (about 80 in. up) and the tub spout steady behind the tile.'); }
    // 16 · PVC drain with a vent above
    { const b = B[8], c = mid(b);
      K.cyl([c, cm, 0], [c, cm, 1.38], 0.099, Q.pvc, 20); K.cyl([c, cm, 1.36], [c, cm, 1.77], 0.118, Q.pvc, 20);
      K.cyl([c, cm, 1.555], [c, c1 + 0.04, 1.555], 0.104, Q.pvc, 20); K.cyl([c, c1 + 0.04, 1.555], [c, c1 + 0.3, 1.555], 0.079, Q.pvc, 18); K.cyl([c, c1 + 0.3, 1.555], [c, c1 + 0.37, 1.555], 0.092, Q.pvc, 18);
      K.cyl([c, cm, 1.77], [c, cm, 1.9], 0.099, Q.pvc, 20, 0.079); K.cyl([c, cm, 1.9], [c, cm, TP], 0.079, Q.pvc, 18); K.cyl([c, cm, 6.0], [c, cm, 6.22], 0.092, Q.pvc, 18);
      [[1.31, 1.36, 0.101], [1.77, 1.81, 0.1], [5.95, 6.0, 0.081], [6.22, 6.27, 0.081]].forEach(([y0, y1, r]) => K.cyl([c, cm, y0], [c, cm, y1], r, Q.primer, 20));
      K.cyl([c, c1 + 0.04, 1.555], [c, c1 + 0.085, 1.555], 0.081, Q.primer, 18);
      tagBay(K, b, 16, 'plumb', 'PVC drain & vent', 'Waste flows down the 2 in. drain. The pipe continues up as a vent to the roof so traps don\'t siphon dry. Purple primer shows joints were prepped before gluing.'); }
    // 17 · washing-machine outlet box, standpipe and P-trap
    { const b = B[9], c = mid(b), stack = sl(K, c, -0.43), ac = sl(K, c, 0.075), aw = 0.345, y0 = 3.3, y1 = 4.3, dB = 0.1, dF = c1 + 0.042;
      K.B(ac - aw, ac + aw, dB, dB + 0.015, y0, y1, Q.white);
      K.B(ac - aw, ac - aw + 0.015, dB, dF, y0, y1, Q.white); K.B(ac + aw - 0.015, ac + aw, dB, dF, y0, y1, Q.white);
      K.B(ac - aw, ac + aw, dB, dF, y1 - 0.015, y1, Q.white); K.B(ac - aw, ac + aw, dB, dF, y0, y0 + 0.02, Q.white);
      K.B(ac - aw - 0.04, ac + aw + 0.04, dF, dF + 0.012, y1, y1 + 0.04, Q.white); K.B(ac - aw - 0.04, ac + aw + 0.04, dF, dF + 0.012, y0 - 0.04, y0, Q.white);
      K.B(ac - aw - 0.04, ac - aw, dF, dF + 0.012, y0, y1, Q.white); K.B(ac + aw, ac + aw + 0.04, dF, dF + 0.012, y0, y1, Q.white);
      K.B(sl(K, ac, aw), sl(K, c, 0.6), 0.2, 0.215, y1 - 0.2, y1 - 0.04, Q.white);
      [[sl(K, ac, 0.17), Q.pexR], [sl(K, ac, -0.17), Q.pexB]].forEach(([a, m]) => {
        K.cyl([a, 0.2, TP], [a, 0.2, 4.14], 0.03, m, 12);
        K.cyl([a, 0.16, 4.1], [a, 0.31, 4.1], 0.042, Q.brass, 12); K.cyl([a, 0.28, 4.1], [a, 0.28, 3.93], 0.032, Q.brass, 12);
        K.B(a - 0.016, a + 0.016, 0.31, 0.34, 4.07, 4.26, m);
      });
      K.cyl([ac, 0.2, y0 + 0.02], [ac, 0.2, y0 + 0.026], 0.085, Q.dark, 18);
      K.cyl([ac, 0.2, y0 + 0.02], [ac, 0.2, 1.25], 0.099, Q.pvc, 18);
      K.path([[ac, 0.2, 1.25], [ac, 0.2, 1.0], [sl(K, ac, -0.1), 0.2, 0.86], [sl(K, ac, -0.2), 0.2, 1.0], [sl(K, ac, -0.2), 0.2, 1.17], [stack, 0.2, 1.17]], 0.099, Q.pvc);
      K.cyl([stack, 0.2, 0], [stack, 0.2, 1.02], 0.099, Q.pvc, 18); K.cyl([stack, 0.2, 1.02], [stack, 0.2, 1.32], 0.118, Q.pvc, 18);
      K.cyl([stack, 0.2, 1.32], [stack, 0.2, 1.42], 0.099, Q.pvc, 18, 0.079); K.cyl([stack, 0.2, 1.42], [stack, 0.2, TP], 0.079, Q.pvc, 16);
      [[0.97, 1.02, 0.101], [1.32, 1.36, 0.1]].forEach(([p, q, r]) => K.cyl([stack, 0.2, p], [stack, 0.2, q], r, Q.primer, 18));
      tagBay(K, b, 17, 'plumb', 'Washing machine box', 'A recessed box holds hot and cold valves and the 2 in. standpipe. The P-trap below holds water to block sewer gas, then drains into a vented stack.'); }
    // 18 · sheet-metal wall stack to a high register
    { const b = B[10], c = mid(b), hw = 0.417;
      K.B(c - hw, c + hw, c0 + 0.008, c0 + 0.279, 0, 6.75, Q.duct);
      K.B(c - hw, c + hw, c0 + 0.008, c1 + 0.042, 6.75, 7.35, Q.duct);
      K.B(c - hw - 0.008, c + hw + 0.008, c0 + 0.004, c0 + 0.283, 6.66, 6.8, Q.foil);
      { const fr = [[-0.5, 0.5, 6.66, 6.75], [-0.5, 0.5, 7.35, 7.44], [-0.5, -0.4, 6.75, 7.35], [0.4, 0.5, 6.75, 7.35]]; fr.forEach(([x0, x1, y0, y1]) => K.B(c + x0, c + x1, c1 + 0.042, c1 + 0.068, y0, y1, Q.white, 0.008)); K.B(c - 0.4, c + 0.4, c1 + 0.02, c1 + 0.03, 6.75, 7.35, Q.dark, 0); for (let i = 0; i < 9; i++) { const v = K.A.sub(K.U(c), 6.79 + i * 0.066, c1 + 0.05, 0, 0.7); v.b(-0.4, -0.004, -0.028, 0.4, 0.004, 0.028, Q.white, 0.002); } K.B(c + 0.43, c + 0.47, c1 + 0.068, c1 + 0.1, 7.0, 7.1, Q.white, 0.008); [-0.45, 0.45].forEach(o => K.cyl([c + o, c1 + 0.066, 6.7], [c + o, c1 + 0.074, 6.7], 0.016, Q.steel)); }
      tagBay(K, b, 18, 'hvac', 'Heating & cooling duct', 'A flat sheet-metal "wall stack" fits inside a 2x4 wall and carries air to a register. Joints are sealed with foil tape or mastic so air isn\'t lost.'); }
    // 19 · CSST gas line to a black-iron stub-out with a shutoff valve
    { const b = B[11], c = mid(b);
      K.ribbed([[c, 0.11, TP], [c, 0.11, 1.95], [c, 0.11, 1.6], [c, 0.175, 1.6]], 0.033, Q.csst, 0.036, 0.004);
      K.B(b[0], b[1], 0.15, 0.163, 1.48, 1.74, Q.galv);
      K.cyl([c, 0.163, 1.6], [c, 0.27, 1.6], 0.052, Q.brass, 6); K.cyl([c, 0.27, 1.6], [c, c1 + 0.17, 1.6], 0.035, Q.iron, 12);
      K.cyl([c, c1 + 0.17, 1.6], [c, c1 + 0.29, 1.6], 0.056, Q.brass, 6); K.cyl([c, c1 + 0.23, 1.6], [c, c1 + 0.23, 1.675], 0.014, Q.steel, 8);
      K.B(c - 0.016, c + 0.016, c1 + 0.14, c1 + 0.44, 1.675, 1.705, Q.yel);
      K.cyl([c, c1 + 0.29, 1.6], [c, c1 + 0.32, 1.6], 0.035, Q.iron, 12); K.cyl([c, c1 + 0.32, 1.6], [c, c1 + 0.38, 1.6], 0.047, Q.iron, 8);
      K.B(c - 0.17, c + 0.17, c1, c1 + 0.008, TOP - 2 * T, TOP, Q.steel);
      tagBay(K, b, 19, 'gas', 'Gas line (CSST)', 'Yellow flexible gas tubing runs to a fitting, then black-iron pipe, a shutoff valve and a cap. Steel plates protect it in the framing, and it must be bonded to ground.'); }
  }

  // ===== WEST WALL: other things you find inside walls =====
  {
    const K = KW, B = wB;
    // 20 · fire blocking with sealed penetrations
    { const b = B[1], aN = b[1] - 0.083, aP = b[0] + 0.3;
      K.B(b[0], b[1], c0, c1, 4.8, 4.925, stud2);
      box2(K, b[1] - 0.167, b[1], 1.21, 1.46, Q.blueBox, 0.24); tails(K, aN, 1.335);
      K.path([[aN, cm, TP], [aN, cm, 1.75], [aN, 0.25, 1.47]], 0.025, Q.nmW);
      K.cyl([aP, cm, 0], [aP, cm, TP], 0.036, Q.copper, 12);
      [[aN, 0.025], [aP, 0.036]].forEach(([a, r]) => [[CB - 0.04, CB], [4.925, 4.965], [4.76, 4.8]].forEach(([y0, y1]) => K.cyl([a, cm, y0], [a, cm, y1], r + 0.03, Q.caulk, 12)));
      tagBay(K, b, 20, 'build', 'Fire blocking', 'Solid wood across the bay stops fire from racing up the hollow wall. Every pipe and wire hole through blocking and plates is sealed with red fire caulk.'); }
    // 21 · backing for things that get screwed to the wall
    { const b = B[2];
      [[2.6, 3.37, 'GRAB BAR 33-36"'], [4.3, 4.9, 'TV MOUNT'], [6.75, 7.35, 'UPPER CABINETS']].forEach(([y0, y1, txt]) => { K.B(b[0], b[1], c1 - 0.125, c1, y0, y1, stud2, 0.012); K.plane(b[0], b[1], c1 + 0.002, y0, y1, marker(txt, wid(b), y1 - y0)).renderOrder = 1; [b[0] + 0.05, b[1] - 0.05].forEach(a => [y0 + 0.12, y1 - 0.12].forEach(y => K.cyl([a, c1 - 0.002, y], [a, c1 + 0.004, y], 0.016, Q.steel))); });
      tagBay(K, b, 21, 'build', 'Backing for mounting', 'Extra wood added before drywall so grab bars, TV mounts and cabinets screw into solid wood anywhere, not only at studs. Take photos before the drywall goes up.'); }
    // 22 · window rough opening (framed by studWall)
    { const [o0, o1, sill, head] = RO[0], oc = (o0 + o1) / 2;
      callout(K, oc, head + 0.385, 'HEADER');
      callout(K, oc, sill - T, 'ROUGH SILL');
      callout(K, oc, 1.45, 'CRIPPLE STUDS', '', c0 + 0.006);
      callout(K, oc, 5.1, 'ROUGH OPENING 43½ x 46 in.', '', c0 + 0.006);
      callout(K, o1 - 0.4, 4.0, 'JACK STUD', 'a+', c0 + 0.006);
      callout(K, B[2][0] + 0.42, 5.6, 'KING STUD', 'a-');
      tagBays(K, B[5], B[3], 22, 'framing', 'Window rough opening', 'A header carries the load over the opening. King studs run full height, jack studs hold up the header, and short cripple studs fill in above and below.'); }
    // 23 · recessed medicine cabinet framed with blocking
    { const b = B[6], W_ = Q.white, f = c1 + 0.042;
      K.B(b[0], b[1], c0, c1, 3.875, 4.0, stud2); K.B(b[0], b[1], c0, c1, 6.2, 6.325, stud2);
      K.B(b[0], b[1], c0 + 0.03, c0 + 0.045, 4.0, 6.2, W_);
      K.B(b[0], b[0] + 0.015, c0 + 0.03, f, 4.0, 6.2, W_); K.B(b[1] - 0.015, b[1], c0 + 0.03, f, 4.0, 6.2, W_);
      K.B(b[0], b[1], c0 + 0.03, f, 6.185, 6.2, W_); K.B(b[0], b[1], c0 + 0.03, f, 4.0, 4.015, W_);
      [4.72, 5.44].forEach(y => K.B(b[0] + 0.015, b[1] - 0.015, c0 + 0.05, f - 0.02, y, y + 0.014, Q.glassS));
      K.B(b[0] - 0.07, b[0], f, f + 0.018, 3.93, 6.27, W_); K.B(b[1], b[1] + 0.07, f, f + 0.018, 3.93, 6.27, W_);
      K.B(b[0], b[1], f, f + 0.018, 6.2, 6.27, W_); K.B(b[0], b[1], f, f + 0.018, 3.93, 4.0, W_);
      tagBay(K, b, 23, 'build', 'Recessed cabinet', 'Flat 2x4 blocking above and below boxes in a bay for a medicine cabinet. The same trick makes shower niches and in-wall shelves.'); }
    // 24 · recessed electrical subpanel
    { const b = B[7], c = mid(b), f = c1 + 0.042;
      K.B(b[0] + 0.004, b[1] - 0.004, c0 + 0.04, f, 3.9, 6.6, Q.panel);
      K.B(b[0] - 0.06, b[1] + 0.06, f, f + 0.012, 3.84, 6.66, Q.dead);
      for (let i = 0; i < 8; i++) [-1, 1].forEach(s => { const a = c + s * 0.15, y = 4.42 + i * 0.165;
        K.B(a - 0.12, a + 0.12, f + 0.012, f + 0.02, y, y + 0.15, Q.blk);
        K.B(a - 0.03 + s * 0.035, a + 0.03 + s * 0.035, f + 0.02, f + 0.05, y + 0.045, y + 0.105, Q.blk2); });
      K.B(c - 0.18, c + 0.18, f + 0.012, f + 0.024, 5.86, 6.32, Q.blk); K.B(c - 0.07, c + 0.07, f + 0.024, f + 0.06, 6.02, 6.16, Q.blk2);
      K.B(c - 0.24, c + 0.24, f + 0.012, f + 0.015, 3.95, 4.3, Q.paper);
      [Q.nmW, Q.nmY, Q.nmW, Q.nmO, Q.nmW].forEach((m, i) => { const a = b[0] + 0.2 + i * 0.2, d = 0.14 + (i % 2) * 0.09; K.cyl([a, d, 6.58], [a, d, TP], 0.027, m, 10); K.cyl([a, d, 6.58], [a, d, 6.66], 0.04, Q.steel, 8); });
      K.cyl([b[0] + 0.3, 0.18, 0], [b[0] + 0.3, 0.18, 3.92], 0.055, Q.ser, 14);
      tagBay(K, b, 24, 'elec', 'Recessed subpanel', 'A breaker panel sized to fit between studs, fed by a heavy cable from the main panel. Keep a space 30 in. wide and 36 in. deep clear in front.'); }
    // 25 · knob-and-tube wiring
    { const b = B[8], c = mid(b), dk = cm, s1 = sl(K, c, 0.2), s2 = sl(K, c, -0.12);
      [7.1, 7.55].forEach(y => {
        K.cyl([b[0] - T - 0.07, dk, y], [b[1] + T + 0.07, dk, y], 0.014, Q.cloth, 8);
        [[b[0] - T - 0.03, b[0] + 0.03], [b[1] - 0.03, b[1] + T + 0.03]].forEach(([p, q]) => K.cyl([p, dk, y], [q, dk, y], 0.034, Q.porc, 12));
      });
      K.cyl([s1 - 0.06, dk, 7.55], [s1 + 0.06, dk, 7.55], 0.03, Q.tape, 10); K.cyl([s2 - 0.06, dk, 7.1], [s2 + 0.06, dk, 7.1], 0.03, Q.tape, 10);
      K.B(b[0], b[1], c0, c0 + 0.06, 6.08, 6.32, Q.wood1x);
      [[s1, 7.55, 0.06], [s2, 7.1, 0.02]].forEach(([a, y, o]) => {
        K.path([[a, dk, y], [a, dk, 5.45], [c + o, dk, 5.05]], 0.014, Q.cloth);
        const ka = a + (a > c ? 0.055 : -0.055); K.cyl([ka, c0 + 0.06, 6.2], [ka, dk + 0.02, 6.2], 0.045, Q.porc, 14);
      });
      K.cyl([c + 0.04, dk, 5.1], [c + 0.04, 0.24, 4.6], 0.036, Q.loom, 10);
      K.B(c - 0.12, c + 0.2, c1 + 0.03 - 0.19, c1 + 0.03, 4.08, 4.58, Q.oldBox); K.B(c - 0.105, c + 0.185, c1 + 0.03, c1 + 0.032, 4.095, 4.565, Q.dark);
      tagBay(K, b, 25, 'oldwarn', 'Knob-and-tube wiring', 'Common before about 1950. No ground wire, brittle cloth insulation and taped splices. Never bury it in insulation. Have an electrician check it.'); }
    // 26 · plaster and lath with a broken-out patch
    { const b = B[9], c = mid(b), A0 = b[0] - T / 2 + 0.006, A1 = b[1] + T / 2 - 0.006, dl = c1 + 0.021;
      let k = 0; for (let y = 0.2; y < 6.4; y += 0.155, k++) K.B(A0, A1, c1, dl, y, y + 0.125, k % 3 ? Q.lath : Q.lath2);
      for (let y = 0.325; y < 4.75; y += 0.155) { let a = b[0] + 0.02; while (a < b[1] - 0.06) { const w = 0.07 + rnd() * 0.16; K.B(a, Math.min(a + w, b[1] - 0.02), c1 - 0.03 - rnd() * 0.02, c1 + 0.002, y - 0.012, y + 0.042, Q.key); a += w + 0.02 + rnd() * 0.08; } }
      const top = (yb, amp, n) => { const p = [[A0, 0.2], [A1, 0.2]]; for (let i = n; i >= 0; i--) p.push([A0 + (A1 - A0) * i / n, yb + (rnd() - 0.5) * amp]); return p; };
      const hn = Array.from({ length: 14 }, () => 1 + (rnd() - 0.5) * 0.4);
      const hole = s => hn.map((r, j) => { const t = -j / 14 * Math.PI * 2; return [c - 0.04 + Math.cos(t) * 0.3 * r * s, 2.85 + Math.sin(t) * 0.5 * r * s]; });
      K.ext(top(4.75, 0.2, 9), [hole(1)], dl, dl + 0.04, Q.plasterBase);
      K.ext(top(4.42, 0.14, 9), [hole(1.14)], dl + 0.04, dl + 0.052, Q.plaster);
      tagBay(K, b, 26, 'old', 'Plaster & lath', 'Before drywall, walls were thin wood strips under coats of plaster. Plaster squeezes through the gaps and hooks behind them as "keys." Test old paint for lead before sanding.'); }
    // 27 · galvanized supply pipe and cast-iron drain
    { const b = B[10], c = mid(b), aG = sl(K, c, 0.3), aC = sl(K, c, -0.2), dG = cm - 0.02;
      K.cyl([aG, dG, 0], [aG, dG, TP], 0.035, Q.galvP, 12);
      [3.0, 7.0].forEach(y => { K.cyl([aG, dG, y - 0.07], [aG, dG, y + 0.07], 0.048, Q.galvP, 12); [y - 0.1, y + 0.07].forEach(yy => K.cyl([aG, dG, yy], [aG, dG, yy + 0.03], 0.037, Q.rust, 12)); });
      K.cyl([aG, dG, 4.52], [aG, dG, 4.68], 0.05, Q.galvP, 12); K.cyl([aG, dG, 4.6], [aG, c1 + 0.12, 4.6], 0.035, Q.galvP, 12); K.cyl([aG, c1 + 0.12, 4.6], [aG, c1 + 0.17, 4.6], 0.047, Q.galvP, 8);
      for (let i = 0; i < 14; i++) K.sph([aG + (rnd() - 0.5) * 0.04, dG + 0.03, 0.3 + rnd() * 8.3], 0.012 + rnd() * 0.015, Q.rust, 0.6, 6);
      K.cyl([aC, cm, 0], [aC, cm, TP], 0.096, Q.castI, 18);
      [2.2, 6.0].forEach(y => { K.cyl([aC, cm, y], [aC, cm, y + 0.25], 0.135, Q.castI, 18); K.cyl([aC, cm, y + 0.25], [aC, cm, y + 0.28], 0.112, Q.lead, 18); });
      for (let i = 0; i < 10; i++) K.sph([aC + (rnd() - 0.5) * 0.1, cm + 0.09, 0.4 + rnd() * 8.5], 0.02 + rnd() * 0.025, Q.rust, 0.4, 6);
      tagBay(K, b, 27, 'old', 'Galvanized & cast iron', 'Pipes from before the 1970s. Galvanized steel water pipe rusts shut from the inside; cast-iron drains crack and rust through. Joints were sealed with lead.'); }
    // 28 · slow leak, rot and mold
    { const b = B[11], c = mid(b), aP = sl(K, c, 0.22), dP = cm;
      const u = (K.U(aP) - Math.min(K.U(b[0]), K.U(b[1]))) / wid(b);
      K.plane(b[0], b[1], c0 + 0.003, CT, CB, new THREE.MeshStandardMaterial({ map: stain(u), transparent: true, depthWrite: false, roughness: 1 })).renderOrder = 1;
      K.cyl([aP, dP, 0], [aP, dP, TP], 0.036, Q.copper, 12); K.cyl([aP, dP, 5.94], [aP, dP, 6.06], 0.045, Q.copper, 12); K.cyl([aP, dP, 5.975], [aP, dP, 6.005], 0.047, Q.verd, 12);
      [[5.9, 1.4], [5.62, 1.7], [4.3, 1.9], [2.4, 1.9]].forEach(([y, s]) => K.sph([aP + 0.01, dP + 0.035, y], 0.016, Q.water, [1, s, 1], 8));
      K.B(b[0] - 0.08, b[1] + 0.08, c0, c1 + 0.006, -0.002, T + 0.008, Q.rot);
      K.B(b[0], b[1], c0 + 0.01, c1 - 0.01, T + 0.009, T + 0.013, Q.water);
      for (let i = 0; i < 9; i++) { const a = b[0] + rnd() * wid(b), d = c1 + 0.02 + rnd() * 0.18; K.B(a, a + 0.03 + rnd() * 0.04, d, d + 0.03, 0, 0.015 + rnd() * 0.02, Q.rot); }
      [[b[0] - T, b[0]], [b[1], b[1] + T]].forEach(([s0, s1]) => { K.B(s0 - 0.003, s1 + 0.003, c0, c1 + 0.004, T, 2.2 + rnd() * 0.5, Q.wetStud); for (let i = 0; i < 24; i++) { const a = s0 + rnd() * (s1 - s0 - 0.012), y = T + 0.05 + Math.pow(rnd(), 1.5) * 1.8; K.B(a, a + 0.008 + rnd() * 0.01, c1 + 0.004, c1 + 0.007, y, y + 0.01, Q.mold); } });
      tagBay(K, b, 28, 'warn', 'Leak, rot & mold', 'A slow drip at a pipe joint can go unseen for years. It stains the sheathing, rots the bottom plate and grows mold. Clues: musty smell, stains, soft spots.'); }
    // 29 · termites and mice
    { const b = B[12], c = mid(b);
      const tube = (a, y1, d, amp) => { const pts = []; let x = a; for (let y = CT; y <= y1; y += 0.25) { pts.push([x, d, y]); x += (rnd() - 0.5) * amp; } K.path(pts, 0.03, Q.mud); };
      tube(sl(K, c, 0.3), 4.4, c0 + 0.02, 0.08); tube(sl(K, c, 0.08), 2.6, c0 + 0.02, 0.08); tube(b[1] - 0.026, 3.3, cm + 0.06, 0.005);
      for (let i = 0; i < 7; i++) { const a = b[0] - T + 0.012 + rnd() * (T - 0.03), y = 0.3 + rnd() * 1.4; K.B(a, a + 0.012, c1 - 0.001, c1 + 0.003, y, y + 0.5 + rnd() * 0.8, Q.gallery); }
      const nx = sl(K, c, -0.25);
      for (let i = 0; i < 34; i++) K.sph([nx + (rnd() - 0.5) * 0.5, c0 + 0.04 + rnd() * 0.22, CT + 0.03 + rnd() * 0.3], 0.04 + rnd() * 0.05, [Q.nest1, Q.nest2, Q.nest3][i % 3], [1.6, 0.6, 1], 6);
      for (let i = 0; i < 14; i++) K.sph([nx + (rnd() - 0.5) * 0.8, c0 + 0.05 + rnd() * 0.22, CT + 0.01], 0.012, Q.dropping, [2.2, 1, 1], 6);
      const aN = sl(K, c, 0.42);
      K.cyl([aN, cm, TP], [aN, cm, 3.26], 0.026, Q.nmW, 10); K.cyl([aN, cm, 3.0], [aN, cm, 0], 0.026, Q.nmW, 10);
      K.cyl([aN - 0.012, cm, 3.0], [aN - 0.012, cm, 3.07], 0.009, Q.blk, 6); K.cyl([aN - 0.012, cm, 3.07], [aN - 0.012, cm, 3.16], 0.006, Q.copper, 6); K.cyl([aN - 0.012, cm, 3.16], [aN - 0.012, cm, 3.26], 0.009, Q.blk, 6);
      K.cyl([aN + 0.012, cm, 3.0], [aN + 0.012, cm, 3.26], 0.009, Q.wht, 6); K.cyl([aN, cm + 0.013, 3.0], [aN, cm + 0.013, 3.26], 0.005, Q.copper, 6);
      for (let i = 0; i < 6; i++) { const y = (i % 2 ? 3.26 : 2.99) + (rnd() - 0.5) * 0.02, a = aN + (rnd() - 0.5) * 0.05; K.B(a, a + 0.012, cm - 0.02 + rnd() * 0.04, cm + 0.03, y, y + 0.02, Q.nmW); }
      tagBay(K, b, 29, 'warn', 'Termites & mice', 'Termites build mud tubes up from the soil and hollow out wood. Mice nest in insulation and chew wires, a real fire risk. Look for droppings and gnaw marks.'); }
    // 30 · buried splice with no junction box
    { const b = B[13], c = mid(b), Lo = o => sl(K, c, o), aA = Lo(0.13), aB = Lo(-0.13), d = cm;
      K.cyl([aA, d, TP], [aA, d, 4.78], 0.026, Q.nmW, 10); K.cyl([aB, d, 0], [aB, d, 4.22], 0.026, Q.nmW, 10);
      const w = 0.009;
      K.path([[aB, d, 4.22], [Lo(-0.03), d + 0.04, 4.42], [Lo(-0.03), d + 0.04, 4.5]], w, Q.blk);
      K.path([[aA, d, 4.78], [Lo(0.03), d + 0.05, 4.62], [Lo(0.0), d + 0.05, 4.4], [Lo(-0.025), d + 0.04, 4.5]], w, Q.blk);
      K.cyl([Lo(-0.03), d + 0.04, 4.42], [Lo(-0.03), d + 0.04, 4.54], 0.033, Q.tape, 10);
      K.cyl([Lo(-0.03), d + 0.04, 4.5], [Lo(-0.03), d + 0.04, 4.63], 0.032, Q.nutO, 10, 0.017);
      K.path([[aB, d, 4.22], [Lo(0.07), d + 0.02, 4.3], [Lo(0.07), d + 0.02, 4.36]], w, Q.wht);
      K.path([[aA, d, 4.78], [Lo(0.12), d + 0.02, 4.5], [Lo(0.1), d + 0.02, 4.28], [Lo(0.075), d + 0.02, 4.36]], w, Q.wht);
      K.cyl([Lo(0.07), d + 0.02, 4.36], [Lo(0.07), d + 0.02, 4.48], 0.03, Q.nutY, 10, 0.016);
      K.path([[aA, d - 0.01, 4.78], [Lo(0.0), d - 0.04, 4.55]], 0.006, Q.copper); K.path([[aB, d - 0.01, 4.22], [Lo(0.0), d - 0.04, 4.45]], 0.006, Q.copper);
      K.cyl([Lo(-0.012), d - 0.04, 4.44], [Lo(0.012), d - 0.04, 4.62], 0.006, Q.copper, 6); K.cyl([Lo(0.012), d - 0.04, 4.44], [Lo(-0.012), d - 0.04, 4.62], 0.006, Q.copper, 6);
      tagBay(K, b, 30, 'warn', 'Buried splice', 'Wires twisted and taped with no junction box. Every splice must be in a box with a cover you can reach. A hidden splice can loosen, overheat and start a fire.'); }
  }
});
