/* Classroom 105: boat-shaped walnut conference table, nine meeting chairs, 75 in. TV, and the open electrical practice wall. */
HT.models.push(C => {
  const { THREE, K, F, CEIL, markRect, tagBegin, tagEnd, piece } = C, { mat, M, R, at, stamp, print, extr, FF, HP } = K, PI = Math.PI;

  // ---------------------------------------------- conference table ----------------------------------------------
  tagBegin('free');
  piece('conference', { name: 'Conference table' }, () => { const A = at(40.5, 0, 56, 0), L = 5, H = 2.48, side = s => { const p = []; for (let i = 0; i <= 24; i++) { const u = -1 + i / 12; p.push([u * L, s * (2 - 0.26 * u * u)]); } return p; };
    const outline = k => side(-1).concat(side(1).reverse()).map(([x, y]) => [x * (1 - k / L), y * (1 - k / 2)]);
    const top = extr(outline(0), 0.09, { bevel: 0.016 }); top.rotateX(-HP); A.add(top, M.walnut, 0, H - 0.09, 0);
    const under = extr(outline(0.09), 0.055, { bevel: 0.02 }); under.rotateX(-HP); A.add(under, M.black, 0, H - 0.145, 0);   // shadow line under the top
    [-3.2, 3.2].forEach(x => { // fluted oak drum pedestals on steel plinths
      A.lathe(x, 0, 0, [[0, 0], [0.98, 0], [0.98, 0.05], [0.94, 0.075], [0, 0.075]], M.blackMetal, 48); A.cy(x, 0.075, 0, 0.7, H - 0.3, M.oakDk, 40, 0.7, 0.01); A.lathe(x, H - 0.24, 0, [[0, 0], [0.9, 0], [0.9, 0.095], [0, 0.095]], M.blackMetal, 40);
      for (let i = 0; i < 40; i++) { const a = i / 40 * 2 * PI; A.cy(x + Math.cos(a) * 0.7, 0.08, Math.sin(a) * 0.7, 0.05, H - 0.32, M.walnut, 8, 0.05, 0.004); } });
    A.b(-2.5, H - 0.42, -0.26, 2.5, H - 0.16, 0.26, M.blackMetal, 0.02);
    // flip-up power and HDMI hubs on the centre line
    [-2, 2].forEach(x => { const u = A.sub(x, H, 0); u.slab(0, -0.004, 0, 1.12, 0.018, 0.5, M.alu, 0.05, 0.006); u.slab(0, 0.013, 0.05, 1.0, 0.004, 0.32, M.black, 0.03, 0.001); [-0.32, -0.08].forEach(px => { u.b(px - 0.095, 0.015, -0.05, px + 0.095, 0.022, 0.15, M.graphite, 0.003); [-0.035, 0.035].forEach(o => u.b(px + o - 0.006, 0.022, 0.02, px + o + 0.006, 0.0235, 0.08, M.black, 0)); u.cy(px, 0.022, -0.012, 0.013, 0.0015, M.black, 10); });
      [0.12, 0.2].forEach(px => u.b(px - 0.012, 0.015, 0.0, px + 0.012, 0.02, 0.1, M.steel, 0.001)); u.b(0.29, 0.015, 0.0, 0.41, 0.021, 0.1, M.steelDk, 0.002); u.b(0.44, 0.016, 0.03, 0.455, 0.02, 0.045, M.ledB, 0); const lid = u.sub(0, 0.014, -0.14, 0, -1.9); lid.slab(0, 0, 0.17, 1.0, 0.016, 0.33, M.alu, 0.03, 0.005); });
    // what a meeting leaves behind: a drawing set, carafe and glasses
    F.paperStack(A, 1.0, H, 1.05, 0.15, 3); F.mug(A, 3.5, H, -1.0, M.navy, 0.4); F.mug(A, -0.7, H, 0.95, M.ceramic, 2);
    A.lathe(0, H, 0, [[0, 0.01], [0.17, 0.01], [0.2, 0.05], [0.19, 0.3], [0.1, 0.52], [0.095, 0.7], [0.12, 0.78]], mat(0xcfe3ea, { transparent: true, opacity: 0.32, roughness: 0.05, side: THREE.DoubleSide, depthWrite: false }), 28); A.slab(0, H, 0, 1.0, 0.02, 0.62, M.oakDk, 0.08, 0.006); [[-0.34, 0.12], [0.34, -0.1]].forEach(([x, z]) => A.lathe(x, H + 0.02, z, [[0, 0.01], [0.09, 0.01], [0.1, 0.03], [0.115, 0.32]], M.glass, 20));
    markRect(35.5, 54, 45.5, 58); });
  { let n = 0; const seat = (x, z, r) => piece(`meet${n++}`, { name: 'Chair' }, () => F.meetChair(x, z, r, true)); [36.75, 39.25, 41.75, 44.25].forEach(x => { seat(x, 52.95, PI); seat(x, 59.05, 0); }); seat(46.55, 56, HP); }
  tagEnd();
  { const A = at(31.0, 5.14, 56, HP); A.b(-1.2, -0.8, 0, 1.2, 0.8, 0.1, M.graphite, 0.02); F.tv(A.sub(0, 0, 0.1), 5.44, 3.07, F.slide); F.soundbar(A, 2.8, -1.78); markRect(31, 53.28, 31.35, 58.72); }

  // ---------------------------------------------- electrical parts, shared with the wall stations next door ----------------------------------------------
  const nmW = mat(0xece9df, { roughness: 0.5 }), nmY = mat(0xdcae12, { roughness: 0.48 }), wBlk = mat(0x1b1b1b, { roughness: 0.45 }), wWht = mat(0xf0efe9, { roughness: 0.45 }), pvcB = mat(0x2f62b8, { roughness: 0.42 }), dev = mat(0xf5f4ef, { roughness: 0.3 }), slot = mat(0x101113, { roughness: 0.8 });
  const E = C.E = { nmW, nmY, wBlk, wWht, pvcB, dev };
  // open-front device box, centred on x, y with its lip at z = f
  E.box = (A, x, y, f, m = pvcB, w = 0.25, h = 0.31, d = 0.23) => { const t = 0.012; A.b(x - w / 2, y - h / 2, f - d, x + w / 2, y + h / 2, f - d + t, m, 0.003); [-1, 1].forEach(s => { A.b(x + s * w / 2 - (s > 0 ? t : 0), y - h / 2, f - d, x + s * w / 2 + (s > 0 ? 0 : t), y + h / 2, f, m, 0.004); A.b(x - w / 2, y + s * h / 2 - (s > 0 ? t : 0), f - d, x + w / 2, y + s * h / 2 + (s > 0 ? 0 : t), f, m, 0.004); A.cz(x, y + s * (h / 2 - 0.024), f - 0.06, 0.016, 0.055, m, 10); });
    [-1, 1].forEach(s => { const n = A.sub(x - w / 2, y + s * 0.09, f - 0.1, 0, 0, 0); n.b(-0.02, -0.02, -0.03, 0.02, 0.02, 0.03, m, 0.004); }); };
  E.receptacle = (A, x, y, f) => { A.b(x - 0.075, y - 0.14, f - 0.13, x + 0.075, y + 0.14, f, dev, 0.01); A.b(x - 0.035, y - 0.205, f, x + 0.035, y + 0.205, f + 0.005, M.steel, 0.001); [-1, 1].forEach(s => { A.b(x + s * 0.08 - 0.006, y - 0.08, f - 0.09, x + s * 0.08 + 0.006, y + 0.08, f - 0.04, s < 0 ? M.brass : M.steel, 0.001); [-0.045, 0.045].forEach(o => A.cx(x + s * 0.09 - 0.01, y + o, f - 0.065, 0.017, 0.02, s < 0 ? M.brass : M.steel, 10)); });
    A.slab(x, 0, 0, 0.27, 0.022, 0.4, dev, 0.02, 0.008, [[0, 0.09, 0.128, 0.115, 0.05], [0, -0.09, 0.128, 0.115, 0.05]]).position.set(x, y, f + 0.004); const p = A.g.children[A.g.children.length - 1]; p.rotation.x = HP;
    [0.09, -0.09].forEach(o => { A.slab(0, 0, 0, 0.12, 0.024, 0.107, dev, 0.046, 0.003).position.set(x, y + o, f + 0.005); A.g.children[A.g.children.length - 1].rotation.x = HP; A.b(x - 0.034, y + o - 0.008, f + 0.0292, x - 0.026, y + o + 0.036, f + 0.0305, slot, 0); A.b(x + 0.026, y + o - 0.004, f + 0.0292, x + 0.034, y + o + 0.034, f + 0.0305, slot, 0); A.cz(x, y + o - 0.03, f + 0.0292, 0.012, 0.0013, slot, 12); }); A.cz(x, y, f + 0.024, 0.014, 0.006, M.steel, 12); };
  E.toggle = (A, x, y, f) => { A.b(x - 0.075, y - 0.14, f - 0.13, x + 0.075, y + 0.14, f, dev, 0.01); A.b(x - 0.035, y - 0.205, f, x + 0.035, y + 0.205, f + 0.005, M.steel, 0.001); [0.045, -0.045].forEach(o => A.cx(x + 0.07, y + o, f - 0.065, 0.017, 0.02, M.brass, 10)); A.slab(0, 0, 0, 0.27, 0.022, 0.4, dev, 0.02, 0.008, [[0, 0, 0.04, 0.09, 0.004]]).position.set(x, y, f + 0.004); A.g.children[A.g.children.length - 1].rotation.x = HP; A.b(x - 0.02, y - 0.045, f + 0.002, x + 0.02, y + 0.045, f + 0.018, slot, 0); const t = A.sub(x, y, f + 0.012, 0, -0.5); t.b(-0.015, -0.02, 0, 0.015, 0.02, 0.075, dev, 0.007); [0.12, -0.12].forEach(o => A.cz(x, y + o, f + 0.024, 0.014, 0.006, M.steel, 12)); };

  // ---------------------------------------------- east wall: five wiring stations fed from a breaker panel ----------------------------------------------
  // wall-local frame: x runs south from z = 45.25, z comes out of the wall into the room
  const W = at(51.0, 0, 45.25, -HP), T = 0.125, DP = 0.292, OC = 16 / 12, TOP = CEIL - 0.02, A0 = 0.05, A1 = 20.45, cm = DP / 2, f = DP;
  const blue = print(256, 512, (g, w, h) => { g.fillStyle = '#2a62ac'; g.fillRect(0, 0, w, h); for (let i = 0; i < 2600; i++) { g.fillStyle = `rgba(${i & 1 ? '255,255,255' : '8,26,64'},.05)`; g.fillRect((i * 97.3) % w, (i * 61.7) % h, 3, 1.5); } g.fillStyle = 'rgba(255,255,255,.26)'; for (let y = 8; y < h; y += 32) for (const x of [6, w / 3, w * 2 / 3]) g.fillRect(x, y, 5, 3); g.strokeStyle = 'rgba(8,26,64,.65)'; g.lineWidth = 4; g.strokeRect(0, 0, w, h); }, { glow: 0, still: true, rough: 0.8 });
  for (let x = A0, i = 0; x < A1; x += 4, i++) { const w = Math.min(4, A1 - x); W.plane(x + w / 2, 4, 0.006, w, 8, blue); W.plane(x + w / 2, 8.5, 0.006, w, 1, blue); }
  const studs = []; for (let a = A0; a <= A1 - T + 0.001; a += OC) studs.push(a); if (A1 - T - studs[studs.length - 1] > 0.01) studs.push(A1 - T);
  W.b(A0, 0, 0.01, A1, T, DP, M.pine2, 0.008); W.b(A0, TOP - 2 * T, 0.01, A1, TOP - T, DP, M.pine2, 0.008); W.b(A0, TOP - T, 0.01, A1, TOP, DP, M.pine, 0.008);
  studs.forEach((a, i) => W.b(a, T, 0.01, a + T, TOP - 2 * T, DP, i % 3 ? M.pine : M.pine2, 0.01));
  const bays = studs.slice(0, -1).map((a, i) => [a + T, studs[i + 1]]), mid = b => (b[0] + b[1]) / 2, st = [1, 4, 7, 10, 13].map(i => bays[i]), YO = 2.33, YS = 4.0, AT = 0.021, PF = f + AT, Y0 = TOP - 0.5;
  // clear sheets rather than drywall, so every cable stays in view
  const acr = mat(0xdff2fa, { transparent: true, opacity: 0.12, roughness: 0.03, depthWrite: false }), edge = mat(0x9fdcec, { roughness: 0.15, emissive: 0x2a6a7c, emissiveIntensity: 0.3 });
  // one continuous cable per circuit, threaded through bored studs and dropping into each station
  const cable = (pts, m) => W.tube(pts, 0.026, m, { bend: 0.16, seg: 10, squash: 0.62, n: 5 }), bore = (x0, x1, y) => studs.forEach(s => { if (s > x0 && s < x1) [s - 0.003, s + T - 0.002].forEach(e => W.cx(e, y, cm, 0.05, 0.005, slot, 16)); });
  const PC = mid(bays[0]), PY0 = 4.4, PY1 = 6.7;
  { const e = st[4][0]; cable([[PC, 4.6, cm], [PC, 2.0, cm], [e + 0.42, 2.0, cm]], nmY); bore(PC, e, 2.0); cable([[PC + 0.35, 5.0, cm], [e + 0.32, 5.0, cm]], nmW); bore(PC + 0.35, e, 5.0); }
  const pend = A => { // porcelain-white pendant with a clear globe bulb and glowing filament
    A.lathe(0, 0, 0, [[0, 0], [0.26, 0], [0.26, -0.02], [0.2, -0.06], [0.03, -0.075], [0, -0.075]].reverse(), dev, 32); A.cy(0, -0.9, 0, 0.013, 0.83, wBlk, 8); A.lathe(0, -1.2, 0, [[0, 0], [0.062, 0], [0.066, 0.05], [0.075, 0.07], [0.075, 0.22], [0.03, 0.31], [0, 0.31]], dev, 24); A.cy(0, -1.24, 0, 0.055, 0.05, M.brass, 18);
    A.lathe(0, -1.58, 0, [[0, 0], [0.07, 0.012], [0.13, 0.05], [0.16, 0.11], [0.162, 0.17], [0.13, 0.25], [0.075, 0.31], [0.055, 0.36]], mat(0xfff1cf, { transparent: true, opacity: 0.3, roughness: 0.04, depthWrite: false, emissive: 0xffc870, emissiveIntensity: 0.45 }), 28); A.tube([[-0.035, -1.24, 0], [-0.05, -1.42, 0], [0, -1.47, 0], [0.05, -1.42, 0], [0.035, -1.24, 0]], 0.0065, M.glow, { bend: 0.03, seg: 6 }); };
  st.forEach((b, k) => {
    const x0 = b[0] - T / 2 + 0.004, x1 = b[1] + T / 2 - 0.004, ac = b[0] + 0.125;
    W.b(x0, 1.8, f + 0.001, x1, 4.6, PF, acr, 0); [[x0, 1.8, x1, 1.812], [x0, 4.588, x1, 4.6], [x0, 1.8, x0 + 0.012, 4.6], [x1 - 0.012, 1.8, x1, 4.6]].forEach(q => W.b(q[0], q[1], f + 0.001, q[2], q[3], PF + 0.0006, edge, 0));
    [x0 + 0.06, x1 - 0.06].forEach(x => [1.9, 3.2, 4.5].forEach(y => W.lathe(x, y, PF, [[0, 0], [0.024, 0], [0.018, 0.009], [0, 0.012]], M.steel, 14).rotation.x = HP));
    E.box(W, ac, YO, PF); E.receptacle(W, ac, YO, PF); E.box(W, ac, YS, PF); E.toggle(W, ac, YS, PF);
    cable([[b[0] + 0.46, 2.0, cm], [b[0] + 0.3, 2.02, cm + 0.03], [ac, 2.1, f - 0.13], [ac, YO - 0.12, f - 0.14]], nmY);
    cable([[b[0] + 0.5, 5.0, cm], [b[0] + 0.3, 4.96, cm], [ac + 0.06, 4.6, f - 0.13], [ac + 0.06, YS + 0.12, f - 0.14]], nmW);
    const c = mid(b), dX = f + 0.75, la = b[0] + 0.05; cable([[ac - 0.05, YS + 0.12, f - 0.14], [la, 4.5, cm + 0.05], [la, Y0 + 0.2, cm + 0.05], [c, Y0 + 0.24, 0.7], [c, Y0 + 0.24, dX], [c, Y0 + 0.14, dX]], nmW); [5.4, 6.7, 8.0].forEach(y => W.b(b[0], y - 0.012, cm + 0.01, b[0] + 0.085, y + 0.012, cm + 0.09, M.steel, 0.003));
    // framed soffit with a clear underside, octagon box and pendant
    const hw = 1.4, ZD = f + 1.5; [c - hw, c + hw - T].forEach(a => W.b(a, Y0 + 0.04, f, a + T, TOP, ZD, M.pine, 0.01)); W.b(c - hw + T, Y0 + 0.04, ZD - T, c + hw - T, TOP, ZD, M.pine2, 0.01); W.b(c - hw, Y0 + 0.02, 0.02, c + hw, Y0 + 0.04, ZD, acr, 0); [[c - hw, ZD - 0.012, c + hw, ZD], [c - hw, f, c - hw + 0.012, ZD], [c + hw - 0.012, f, c + hw, ZD]].forEach(q => W.b(q[0], Y0 + 0.019, q[1], q[2], Y0 + 0.041, q[3], edge, 0));
    W.cy(c, Y0 + 0.04, dX, 0.17, 0.15, M.galv, 8); pend(W.sub(c, Y0 + 0.019, dX));
    W.b(c - 1.6, 0.65, f + 0.02, c + 1.6, 1.65, f + 0.055, M.black, 0.012); W.plane(c, 1.15, f + 0.0575, 3.16, 0.98, card(String(k + 1), 'Outlet · Switch · Light', ['Change each device: breaker off, test', 'dead, move wires one at a time.'], 640));
  });
  function card(n, title, note, cw) { return print(cw * 2, 400, (g, W_, H) => { g.scale(2, 2); g.fillStyle = '#fbfaf6'; g.fillRect(0, 0, cw, 200); g.fillStyle = '#b7600a'; g.fillRect(0, 0, cw, 42); g.fillStyle = '#fff'; g.textAlign = 'left'; g.textBaseline = 'middle'; g.font = `700 22px ${FF}`; g.fillText('ELECTRICAL PRACTICE', 18, 22); g.beginPath(); g.arc(44, 92, 25, 0, 7); g.fillStyle = '#1d2125'; g.fill(); g.fillStyle = '#fff'; g.textAlign = 'center'; g.font = `800 27px ${FF}`; g.fillText(n, 44, 94); g.textAlign = 'left'; g.fillStyle = '#1d2125'; g.font = `800 43px ${FF}`; g.fillText(title, 84, 94, cw - 100); g.fillStyle = '#3f464c'; g.font = `500 25px ${FF}`; note.forEach((l, i) => g.fillText(l, 20, 143 + i * 31, cw - 40)); }, { glow: 0.12 }); }

  // surface-mounted load centre, door open to the north so the breakers can be reached
  { const pm = mat(0xaeb4b9, { roughness: 0.42, metalness: 0.3, tex: 'plastic', n: 0.4 }), fr = mat(0xc9cdd0, { roughness: 0.45, metalness: 0.15 }), br = mat(0x1e2024, { roughness: 0.42 }), PW = 1.24, a0 = PC - PW / 2 + 0.03, a1 = PC + PW / 2 + 0.03, x = (a0 + a1) / 2, PD = 0.3;
    W.b(a0, PY0, f, a1, PY1, f + 0.02, pm, 0.004); [[a0, PY0, a0 + 0.02, PY1], [a1 - 0.02, PY0, a1, PY1], [a0, PY0, a1, PY0 + 0.02], [a0, PY1 - 0.02, a1, PY1]].forEach(q => W.b(q[0], q[1], f, q[2], q[3], f + PD, pm, 0.006)); W.b(a0 + 0.03, PY0 + 0.03, f + 0.2, a1 - 0.03, PY1 - 0.03, f + 0.22, fr, 0.005); [[0.09, 0.09], [-0.09, 0.09], [0.09, -0.09], [-0.09, -0.09]].forEach(([p, q]) => W.cz(p > 0 ? a0 + p : a1 + p, q > 0 ? PY0 + q : PY1 + q, f + 0.218, 0.022, 0.01, M.steelDk, 12));
    W.b(x - 0.25, PY1 - 0.41, f + 0.21, x + 0.25, PY1 - 0.07, f + 0.29, br, 0.012); W.b(x - 0.05, PY1 - 0.38, f + 0.285, x + 0.05, PY1 - 0.23, f + 0.345, mat(0xc0302a, { roughness: 0.4 }), 0.012); W.plane(x, PY1 - 0.14, f + 0.2915, 0.46, 0.09, print(320, 62, (g, w, h) => { g.fillStyle = '#c0302a'; g.fillRect(0, 0, w, h); g.fillStyle = '#fff'; g.font = `800 36px ${FF}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('MAIN 100 A', w / 2, h / 2 + 2); }));
    const rowY = i => PY1 - 0.52 - i * 0.19;
    for (let i = 0; i < 5; i++) [[-1, 'OUTLET', 20], [1, 'LIGHT', 15]].forEach(([s, nm, amp]) => { const c = x + s * 0.29, y = rowY(i); W.b(c - 0.255, y - 0.088, f + 0.21, c + 0.255, y + 0.088, f + 0.285, br, 0.01); W.b(c - s * 0.19 - 0.04, y - 0.035, f + 0.28, c - s * 0.19 + 0.04, y + 0.045, f + 0.335, dev, 0.012); W.plane(c + s * 0.05, y, f + 0.2865, 0.37, 0.15, print(222, 90, (g, w, h) => { g.fillStyle = '#1e2024'; g.fillRect(0, 0, w, h); g.textBaseline = 'middle'; g.textAlign = s < 0 ? 'left' : 'right'; const q = s < 0 ? 8 : w - 8; g.fillStyle = '#fff'; g.font = `800 34px ${FF}`; g.fillText(`${i + 1} ${nm}`, q, 28, w - 16); g.fillStyle = '#ffd37a'; g.font = `700 28px ${FF}`; g.fillText(`${amp} A`, q, 66); }, { glow: 0.12 })); });
    for (let i = 5; i < 8; i++) [-1, 1].forEach(s => { const c = x + s * 0.29, y = rowY(i); W.b(c - 0.25, y - 0.083, f + 0.216, c + 0.25, y + 0.083, f + 0.226, pm, 0.004); });
    { const d = W.sub(a0 + 0.012, 0, f + PD, 0.24); d.b(-0.03, PY0 + 0.01, 0, 0, PY1 - 0.01, 1.2, pm, 0.008); d.b(0, 5.35, 1.02, 0.03, 5.65, 1.12, M.black, 0.01); [4.75, 6.35].forEach(y => d.cy(-0.01, y - 0.09, 0, 0.022, 0.18, M.steelDk, 12)); }
    W.tube([[x, TOP, cm + 0.03], [x, PY1 + 0.25, cm + 0.03], [x, PY1 - 0.04, f + 0.1]], 0.065, mat(0x4d5154, { roughness: 0.6 }), { bend: 0.2, seg: 16 }); W.cy(x, PY1, f + 0.1, 0.085, 0.05, M.steel, 14); [[-0.3, nmY], [0.3, nmW]].forEach(([o, m]) => { W.cy(x + o, PY0 - 0.05, f + 0.14, 0.05, 0.055, M.steel, 12); W.tube([[x + o, PY0, f + 0.14], [x + o, PY0 - 0.22, f + 0.12], [x + o * 0.9, PY0 - 0.42, cm]], 0.025, m, { bend: 0.14, squash: 0.62 }); });
    W.plane(x + 0.24, 7.72, f + 0.06, 1.9, 0.79, card('P', 'Breaker panel', ['Turn off your station\'s breaker and', 'test the device dead before you work.'], 480)); W.b(x - 0.73, 7.31, f + 0.02, x + 1.21, 8.13, f + 0.056, M.black, 0.012); }
  markRect(50.55, 45.25, 51.0, 65.75);
});
