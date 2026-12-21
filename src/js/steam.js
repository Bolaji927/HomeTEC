/* Steam Controller support. Every controller is handed to the app as one "standard gamepad" shape: axes [lx, ly, rx, ry], buttons 0-16,
   17 = right trackpad click, 18-21 = grips (L4, R4, L5, R5), plus `pad`, the finger movement on the right trackpad since the last read.
   Two routes, whichever the browser offers:
   - Gamepad API. Newer Chromium maps the controller itself; where it does not, the raw Linux hid-steam order is remapped here.
     The Linux driver keeps the 2026 controller in mouse-and-keyboard mode until its Menu button is held for half a second.
   - WebHID (Chrome, Edge): a direct link chosen once from the browser's own device list. No Steam and no driver needed. */
window.HT = window.HT || {};
HT.createSteam = ({ onChange, onInput }) => {
  const VALVE = 0x28de, DIRECT = [0x1302, 0x1303, 0x1304, 0x1305];
  const B = v => ({ pressed: v > 0.5, touched: v > 0, value: v }), clamp = v => Math.max(-1, Math.min(1, v));
  const isSteam = gp => /28de|steam ?(controller|deck)/i.test(gp.id);

  // finger movement on a trackpad; it reads 0,0 whenever the finger is up
  const swipe = () => { let px = 0, py = 0, down = false; return (x, y, touch) => { const o = touch && down ? { x: x - px, y: y - py } : { x: 0, y: 0 }; px = x; py = y; down = touch; return o; }; };

  // ---------- raw Linux layout: buttons in evdev code order. The 2015 controller has no quick-access button, so everything after index 1 sits one lower ----------
  const padMove = swipe(), rested = {};
  const remap = gp => {
    if (gp.mapping === 'standard' || !isSteam(gp) || gp.buttons.length < 20) return gp;
    const o = gp.buttons.length >= 24 ? 1 : 0, a = gp.axes, b = i => gp.buttons[i] || B(0), n = a.length;
    // triggers rest at -1, but read 0 until first touched
    const trig = (ax, dig) => { const v = a[ax]; if (v < -0.9) rested[ax] = true; return B(Math.max(b(dig).pressed ? 1 : 0, rested[ax] ? (v + 1) / 2 : 0)); };
    const S = 2 + o, touch = o ? !!(a[6] || a[7]) : !!(a[2] || a[3]);
    return { id: gp.id, connected: true, mapping: 'standard', timestamp: gp.timestamp, axes: [a[0], a[1], a[2], a[3]], pad: o ? padMove(a[6], -a[7], touch) : null,
      buttons: [b(S), b(S + 1), b(S + 2), b(S + 3), b(S + 4), b(S + 5), trig(n - 1, S + 6), trig(n - 2, S + 7), b(S + 8), b(S + 9), b(S + 11), b(S + 12), b(S + 13), b(S + 14), b(S + 15), b(S + 16), b(S + 10), b(1), b(S + 17), b(S + 18), o ? b(S + 19) : B(0), o ? b(S + 20) : B(0)] };
  };

  // ---------- direct link over WebHID ----------
  const hid = navigator.hid && isSecureContext ? navigator.hid : null;
  const links = new Map(); let state = null, pad = { x: 0, y: 0 }, lastSeen = 0, live = false, beat = null; const hidMove = swipe();
  const setLive = v => { if (v !== live) { live = v; if (!v) state = null; onChange(v); } };
  const feature = (d, bytes) => { let len = 63; for (const c of d.collections) for (const r of c.featureReports || []) if (r.reportId === 1) len = r.items.reduce((s, i) => s + i.reportSize * i.reportCount, 0) >> 3; const buf = new Uint8Array(Math.max(len, bytes.length)); buf.set(bytes); return d.sendFeatureReport(1, buf).catch(() => {}); };
  // off: stop acting as mouse and keyboard. The controller goes back on its own when these messages stop, so a crashed tab never strands it
  const quiet = d => feature(d, [0x81]).then(() => feature(d, [0x87, 3, 9, 0, 0])), restore = d => feature(d, [0x85]).then(() => feature(d, [0x8e]));
  const report = e => {
    if ((e.reportId !== 0x42 && e.reportId !== 0x45) || e.data.byteLength < 27) return;
    const v = e.data, s16 = i => v.getInt16(i, true), ax = i => clamp(s16(i) / 32767), b = (byte, bit) => B(v.getUint8(byte) >> bit & 1), tr = i => Math.max(0, clamp(s16(i) / 32767));   // offsets are the driver's minus the report id
    const m = hidMove(ax(23), -ax(25), !!(v.getUint8(3) >> 5 & 1)); pad.x += m.x; pad.y += m.y;
    const was = state;
    state = { id: 'Steam Controller (direct)', connected: true, mapping: 'standard', timestamp: e.timeStamp, axes: [ax(9), -ax(11), ax(13), -ax(15)],
      buttons: [b(1, 0), b(1, 1), b(1, 2), b(1, 3), b(3, 3), b(2, 1), B(Math.max(tr(5), b(4, 3).value)), B(Math.max(tr(7), b(3, 7).value)), b(2, 6), b(1, 6), b(2, 7), b(1, 5), b(2, 5), b(2, 2), b(2, 4), b(2, 3), b(3, 0), b(3, 6), b(3, 1), b(1, 7), b(3, 2), b(2, 0)] };
    lastSeen = performance.now(); links.set(e.device, true); if (!live) { quiet(e.device); setLive(true); }
    if (m.x || m.y || state.axes.some(a => Math.abs(a) > 0.16) || state.buttons.some((q, i) => q.pressed || (was && was.buttons[i].pressed))) onInput();
  };
  const tick = () => { if (live && performance.now() - lastSeen > 3000) setLive(false); if (!document.hidden) links.forEach((on, d) => { if (on && d.opened) quiet(d); }); };
  const open = async d => {
    if (links.has(d) || d.vendorId !== VALVE || !DIRECT.includes(d.productId) || !d.collections.some(c => (c.inputReports || []).some(r => r.reportId === 0x42 || r.reportId === 0x45))) return false;
    try { if (!d.opened) await d.open(); } catch (_) { return false; }
    links.set(d, false); d.addEventListener('inputreport', report);   // the puck has several slots; only the one that reports is in use
    if (!beat) beat = setInterval(tick, 800); return true;
  };
  const openAll = async list => { let n = 0; for (const d of list) if (await open(d)) n++; return n; };
  if (hid) {
    hid.getDevices().then(openAll).catch(() => {});   // already allowed on an earlier visit
    hid.addEventListener('connect', e => open(e.device)); hid.addEventListener('disconnect', e => { if (links.delete(e.device) && !links.size) setLive(false); });
    document.addEventListener('visibilitychange', () => links.forEach((on, d) => { if (on && d.opened) (document.hidden ? restore : quiet)(d); }));
    addEventListener('pagehide', () => links.forEach((on, d) => { if (on && d.opened) restore(d); }));
  }

  let lastPad = -1;
  return {
    canConnect: !!hid, isSteam, get live() { return live; },
    // must be called from a click: the browser shows its own device list. Resolves to 'ok', 'cancelled', 'busy' or 'blocked'
    connect: async () => { let list; try { list = await hid.requestDevice({ filters: DIRECT.map(productId => ({ vendorId: VALVE, productId })) }); } catch (_) { return 'blocked'; } if (!list.length) return 'cancelled'; return await openAll(list) || links.size ? 'ok' : 'busy'; },
    // the controller to use this frame: the direct link first, otherwise whichever gamepad moved last
    read: () => {
      if (live && state) { const o = { ...state, pad }; pad = { x: 0, y: 0 }; return o; }
      const all = navigator.getGamepads ? [...navigator.getGamepads()].filter(g => g && g.connected && g.buttons.length >= 8 && !/motion sensors/i.test(g.id)) : [];
      if (!all.length) return null;
      const busy = all.filter(g => g.buttons.some(b => b.pressed) || g.axes.slice(0, 4).some(a => Math.abs(a) > 0.3)).sort((a, b) => b.timestamp - a.timestamp)[0];
      if (busy) lastPad = busy.index; return remap(all.find(g => g.index === lastPad) || all[0]);
    } };
};
