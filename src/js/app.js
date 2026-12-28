/* Home TEC walkthrough: plan data, collision, controls, HUD, minimap, guided tour and the frame loop.
   The building itself is modelled and lit in Blender (see blender/) and unpacked by world.js. */
{
const P = window.PLAN;
  const SF = {100:194,101:2560,102:332,103:491,104:415,105:415,106:132,107:935,108:169,109:52,110:52,111:44,112:44,113:211,114:166,115:97,116:97,117:97,118:97,119:97,120:97,121:427};
  P.rooms.forEach(r => r.sf = SF[r.no] || r.sf);
  P.rooms.find(r => r.no === '103').name = 'WORKSHOP'; P.rooms.find(r => r.no === '104').name = 'CLASSROOM';
  // Straightened, zero-overlap architectural walls (replaces 217 raster-traced fragments and slivers)
  P.walls = [
    // North exterior wall
    [0.0, 0.0, 115.375, 1.5],
    // East exterior wall (storefront windows 3.787..12.24 & 31.387..43.8, entry door 13.827..17.147)
    [113.625, 1.5, 115.375, 3.787],
    [113.625, 12.24, 115.375, 13.827],
    [113.625, 17.147, 115.375, 31.387],
    [113.625, 43.8, 115.375, 67.0],
    // South exterior wall (48 in. corridor 106 exit at 25.375..29.375)
    [-0.5, 65.75, 25.375, 67.0],
    [29.375, 65.75, 71.625, 67.0],
    [71.625, 65.125, 113.625, 67.0],
    // Warming kitchen 113 west & south exterior walls (NW corner chamfer built as a clean prism)
    [-11.516, 19.375, -9.5, 29.5],
    [-11.516, 29.5, -0.5, 31.0],
    // West exterior wall of offices & open office 121 (west exit door 48.44..51.44)
    [-0.5, 14.75, 0.125, 48.44],
    [-0.5, 51.44, 0.125, 65.75],
    // Restrooms 109-112 partitions & Storage 107 west wall
    [1.25, 1.5, 1.875, 9.84],
    [1.25, 12.827, 1.875, 14.25],
    [7.75, 1.5, 8.375, 9.375],
    [14.25, 1.5, 14.875, 9.375],
    [21.75, 1.5, 22.375, 9.375],
    [29.25, 1.5, 29.875, 20.625],
    // Restrooms south corridor wall (doors at 2.258..5.258, 10.844..13.844, 15.258..18.258, 25.844..28.844)
    [1.875, 8.875, 2.258, 9.375],
    [5.258, 8.875, 7.75, 9.375],
    [8.375, 8.875, 10.844, 9.375],
    [13.844, 8.875, 14.25, 9.375],
    [14.875, 8.875, 15.258, 9.375],
    [18.258, 8.875, 21.75, 9.375],
    [22.375, 8.875, 25.844, 9.375],
    [28.844, 8.875, 29.25, 9.375],
    // Office block north wall (corridor 114 door at 10.991..13.991)
    [-0.5, 14.25, 10.991, 14.75],
    [13.991, 14.25, 24.375, 14.75],
    // Office block east wall (door to corridor 106 at 48.44..51.427)
    [23.875, 14.75, 24.375, 48.44],
    [23.875, 51.427, 24.375, 65.75],
    // Corridor 114 west wall (doors at 21.906..24.893, 32.973..35.96, 44.04..47.027)
    [9.0, 14.75, 9.5, 21.906],
    [9.0, 24.893, 9.5, 32.973],
    [9.0, 35.96, 9.5, 44.04],
    [9.0, 47.027, 9.5, 48.0],
    // Corridor 114 east wall (doors at 21.893..24.893, 32.96..35.96, 44.027..47.027)
    [14.375, 14.75, 15.0, 21.893],
    [14.375, 24.893, 15.0, 32.96],
    [14.375, 35.96, 15.0, 44.027],
    [14.375, 47.027, 15.0, 48.0],
    // Office cross-partitions
    [0.125, 25.375, 9.0, 25.875],
    [15.0, 25.375, 23.875, 25.875],
    [0.125, 36.375, 9.0, 36.875],
    [15.0, 36.375, 23.875, 36.875],
    [0.125, 47.5, 9.0, 48.0],
    [15.0, 47.5, 23.875, 48.0],
    // Storage 107 south & east walls (south double door 30.418..36.271, east door 17.0..20.0)
    [29.875, 20.125, 30.418, 20.625],
    [36.271, 20.125, 82.375, 20.625],
    [82.375, 1.5, 82.875, 17.0],
    [82.375, 20.0, 82.875, 20.625],
    // IT / AV room 107A (door at 33.7..36.7)
    [29.875, 8.0, 33.7, 8.5],
    [36.7, 8.0, 37.5, 8.5],
    [37.0, 1.5, 37.5, 8.0],
    // Structural column in Collaborative Room 101 (single unified square column)
    [55.75, 29.75, 57.0, 31.0],
    // Classrooms 105-102 north wall (double doors 38.004..43.858, 58.604..64.444, 79.391..85.244, 100.378..106.38)
    [30.375, 44.75, 38.004, 45.25],
    [43.858, 44.75, 58.604, 45.25],
    [64.444, 44.75, 79.391, 45.25],
    [85.244, 44.75, 100.378, 45.25],
    [106.38, 44.75, 113.625, 45.25],
    // Classrooms vertical partitions (103/102 shifted 4 ft east to x = 96.625..97.125)
    [30.375, 45.25, 31.0, 65.75],
    [51.0, 45.25, 51.5, 65.75],
    [71.625, 45.25, 72.125, 65.125],
    [96.625, 45.25, 97.125, 65.125],
  ];
  P.rooms.push({ name: 'IT / AV ROOM', no: '107A', c: [33.5, 4.75], sf: 46, floor: 'sealed' });
  P.rooms.forEach(r => { if (r.no === '103') r.c = [r.c[0] + 2, r.c[1]]; if (r.no === '102') r.c = [r.c[0] + 2, r.c[1]]; });
const CEIL = 9, DECK = 12, DOOR_H = 7, EYE = 5.4, RAD = 0.9;
const $ = s => document.querySelector(s);
const loadImg = b64 => new Promise(r => { const i = new Image(); i.onload = () => r(i); i.src = 'data:image/png;base64,' + b64; });
const imgData = img => { const c = document.createElement('canvas'); c.width = img.width; c.height = img.height; const x = c.getContext('2d'); x.drawImage(img, 0, 0); return x.getImageData(0, 0, c.width, c.height); };


const fail = msg => { const l = $('#loading'); l.hidden = false; l.classList.add('fail'); l.textContent = msg; };
HT.onProgress = HT.boot.progress;   // before the first file is asked for
Promise.all([loadImg(P.floorPng), loadImg(P.collPng), loadImg(P.roomPng), HT.openFiles()]).then(async ([fImg, cImg, rImg, files]) => {
  const G = P.grid;
  const floorD = imgData(fImg), roomD = imgData(rImg);

  // ---------- stage and the building ----------
  const canvas = $('#scene'), stage = HT.createStage({ THREE, canvas, files }), { renderer, scene, camera } = stage, rad = stage.rad;
  if (!rad) return fail('This walkthrough needs a browser with WebGL 2. Please update your browser or graphics driver and try again.');
  let wake = () => {}; const C = await HT.loadWorld({ THREE, stage, files }), { PIT, STR, LIFT, liftG, skirt, gate, lift, inLift, heightAt, D, I0, I1, restDoors, genDoors, swingDoors, ceilGroup, root, dyn, coll } = C, tagRects = C.tagRects.filter(t => !C.pieces[t.piece] && !C.units[t.piece]);   // furniture that stays put; the rest is looked after by props.js
  for (const t of C.tagRects) if (C.pieces[t.piece]) (C.pieces[t.piece].rects = C.pieces[t.piece].rects || []).push(t.r);
  const updateShadows = () => { renderer.shadowMap.needsUpdate = true; wake(200); };

  // ---------- collision grid (4 cells per ft): walls and fixtures come with the building, movable furniture is marked separately ----------
  const CP = P.collPPF, CW = cImg.width, CH = cImg.height, coll2 = new Uint8Array(CW * CH);
  const markInto = (grid, x0, z0, x1, z1) => { for (let x = x0; x <= x1; x += 1 / CP) for (let z = z0; z <= z1; z += 1 / CP) { const cx = Math.floor((x - G.x0) * CP), cz = Math.floor((z - G.y0) * CP); if (cx >= 0 && cz >= 0 && cx < CW && cz < CH) grid[cz * CW + cx] = 1; } };
  tagRects.forEach(t => markInto(coll2, ...t.r));
  { // room map and minimap floor follow the walls that were moved: partition 102/103, storage door, IT room
    const paint = (no, x0, x1, z0, z1, f) => { const v = (P.rooms.findIndex(r => r.no === no) + 1) * 10; for (let px = Math.floor((x0 - G.x0) * G.ppf); px < Math.floor((x1 - G.x0) * G.ppf); px++) for (let pz = Math.ceil((z0 - G.y0) * G.ppf); pz < Math.floor((z1 - G.y0) * G.ppf); pz++) { roomD.data[(pz * rImg.width + px) * 4] = v; f && f(px, pz); } };
    paint('103', 92.55, 97.2, 45.3, 65.1, (px, pz) => { const fo = (pz * fImg.width + px) * 4, src = (pz * fImg.width + Math.floor((92.3 - G.x0) * G.ppf)) * 4; if (!floorD.data[fo]) for (let k = 0; k < 4; k++) floorD.data[fo + k] = floorD.data[src + k]; });
    paint('107', 82.3, 82.95, 17, 20); paint('107A', 29.9, 37, 1.5, 8.25); }
  let present = { on: false, live: false }, sponsors = { on: false }, props = null;   // presentation and sponsor signs; planning crates and movable furniture, see props.js
  const blocked = (x, z) => {
    for (let a = 0; a < 12; a++) {
      const px = x + Math.cos(a / 12 * 6.283) * RAD, pz = z + Math.sin(a / 12 * 6.283) * RAD;
      const cx = Math.floor((px - G.x0) * CP), cz = Math.floor((pz - G.y0) * CP);
      if (cx >= 0 && cz >= 0 && cx < CW && cz < CH && (coll[cz * CW + cx] || coll2[cz * CW + cx])) return true;
      if (props && props.blocks(px, pz)) return true;
      for (let k = 0; k < dyn.length; k++) { const r = dyn[k]; if (r.active && px >= r.x0 && px <= r.x1 && pz >= r.z0 && pz <= r.z1) return true; }
    }
    return false;
  };
  const roomAt = (x, z) => {
    const px = Math.floor((x - G.x0) * G.ppf), pz = Math.floor((z - G.y0) * G.ppf);
    if (px < 0 || pz < 0 || px >= rImg.width || pz >= rImg.height) return null;
    const v = Math.round(roomD.data[(pz * rImg.width + px) * 4] / 10);
    return v ? P.rooms[v - 1] : null;
  };

  // ---------- controls, starting menu, mobile landscape + touch UI, and game controller ----------
  const MENU_POSE = { x: 133.0, z: 20.8, yaw: Math.PI / 2, pitch: 0.04 };
  const ROAM_POSE = { x: 128.0, z: 15.5, yaw: Math.PI / 2, pitch: -0.02 };
  const player = { x: MENU_POSE.x, z: MENU_POSE.z, yaw: MENU_POSE.yaw, pitch: MENU_POSE.pitch };
  let camY = -3 + EYE;
  let mode = 'walk';
  let menuOpen = true, menuIdx = 0, menuTiltX = 0, menuTiltY = 0, roamGlide = null, hintTimer = null;
  const startMenuEl = $('#startMenu'), menuBtns = [$('#startTourBtn'), $('#startRoamBtn'), $('#startShowBtn'), $('#filmBtn')], pickMenu = i => { if (i === 3) HT.film.open(); else closeStartMenu(['tour', 'roam', 'present'][i]); };
  const setMenuIdx = (idx, focusBtn = false) => {
    const n = HT.film.gone ? 3 : 4; menuIdx = (idx + n) % n;
    menuBtns.forEach((b, i) => { b.classList.toggle('selected', i === menuIdx); b.setAttribute('aria-selected', i === menuIdx ? 'true' : 'false'); });
    if (focusBtn) menuBtns[menuIdx].focus({ preventScroll: true });
  };
  let idleUntil = performance.now() + 1500;
  wake = (ms = 700) => { idleUntil = Math.max(idleUntil, performance.now() + ms); };
  let nextTime = () => {}, flipLamps = () => {};
  let statusToast = '', statusToastUntil = 0;
  let muted = 0; const flashToast = (msg, ms = 2200) => { if (muted) return; statusToast = msg; statusToastUntil = performance.now() + ms; wake(ms + 150); };

  // pre-index interactive door slabs once for fast click & hover raycasting
  const doorBySlab = new Map();
  const allDoorSlabs = [];
  genDoors.forEach(d => { doorBySlab.set(d.slab, { kind: 'gen', d }); allDoorSlabs.push(d.slab); });
  restDoors.forEach(d => { doorBySlab.set(d.slab, { kind: 'rest', d }); allDoorSlabs.push(d.slab); });
  swingDoors.forEach(d => { doorBySlab.set(d.slab, { kind: 'swing', d }); allDoorSlabs.push(d.slab); });
  const doorRC = new THREE.Raycaster();
  const findDoorHit = (nx, ny, far = 8.5) => {
    doorRC.setFromCamera({ x: nx, y: ny }, camera);
    doorRC.far = far;
    const hit = doorRC.intersectObjects(allDoorSlabs, false)[0];
    return hit ? doorBySlab.get(hit.object) : null;
  };
  const toggleDoorEntry = entry => {
    if (!entry) return false;
    const { kind, d } = entry;
    d.open = !d.open;
    if (kind === 'gen' || kind === 'rest') { d.strip.active = !d.open; d.leaf.active = d.open; }
    wake(1300); if (props && props.any) props.check();
    return true;
  };
  const tryToggleCenterDoor = () => useAt(0, 0);

  // crates: a click carries one, a drag slides it, R or the wheel turns it
  const people = await HT.createPeople({ THREE, stage, wake: ms => wake(ms), shadows: updateShadows });
  props = HT.createProps({ THREE, stage, people, files, walls: P.walls, coll, CW, CH, CP, G, dyn, inLift, heightAt, canvas, player, wake: ms => wake(ms), toast: (m, ms) => flashToast(m, ms), shadows: updateShadows, pieces: C.pieces, units: C.units, unitParts: C.unitParts, liftOut: C.liftOut, vacate: rad.vacate, blocked,
    doors: [...genDoors.map(d => { const h = [d.pivot.position.x, d.pivot.position.z], along = Math.abs(d.cz - h[1]) > Math.abs(d.cx - h[0]) ? 1 : 0; return { hinge: h, along, span: 2 * ([d.cx, d.cz][along] - h[along]), isExit: d.isExit && (h[0] < 1 || h[0] > 113 || h[1] > 65), head: Math.round(d.slab.geometry.parameters.height) }; }), ...restDoors.map(d => ({ hinge: [d.pivot.position.x, 9.125], along: 0, span: 3 * d.ux, head: 7 }))],
    goTo: (x, z, lx, lz) => { if (tour.on) endTour(); const f = findFree(x, z); player.x = f[0]; player.z = f[1]; player.vx = player.vz = 0; camY = heightAt(f[0], f[1]) + EYE; player.yaw = Math.atan2(f[0] - lx, f[1] - lz); player.pitch = -0.12; if (mode !== 'walk') toggleMode(); wake(); } });
  props.setFurniture(tagRects.map(t => t.r)); window.__props = props;
  const crateAt = (nx, ny, wide) => { const c = props.pick(nx, ny, mode === 'walk', wide); if (!c || mode !== 'walk') return c && c.c; doorRC.setFromCamera({ x: nx, y: ny }, camera); doorRC.far = wide ? 45 : 8.5; const door = doorRC.intersectObjects(allDoorSlabs, false)[0]; return door && door.distance < c.d ? null : c.c; };   // whichever is nearer, the crate or a door in front of it
  // the one thing a click, a tap, E or the A button does: put down, pick up, or work a door
  const askAbout = (c, nx, ny) => { doorCue.hidden = true; return props.ask(c, (nx + 1) / 2 * innerWidth, (1 - ny) / 2 * innerHeight); };
  const useAt = (nx, ny) => { if (props.asked) return props.shut(); if (props.held) return props.drop(); const c = crateAt(nx, ny, props.adding); if (c && props.adding) return props.mark(c); if (c) { if (!props.isChosen(c)) props.clear(); props.grabs(c) ? props.lift(c) : askAbout(c, nx, ny); return true; } return toggleDoorEntry(findDoorHit(nx, ny, 8.5)); };

  // X: folds or opens the table in hand, in question or in front of the centre dot; people change their pose, an empty chair gets someone to sit in it
  const pointer = { x: 0, y: 0 }; addEventListener('mousemove', e => { pointer.x = (e.clientX / innerWidth) * 2 - 1; pointer.y = -(e.clientY / innerHeight) * 2 + 1; });
  const foldAt = pad => { if (props.held || props.sliding) return props.fold(props.held || props.sliding.c); if (props.asked) return props.fold(props.asked); if (props.chosen) return props.forAll('fold'); const free = pad || document.pointerLockElement === canvas || document.body.classList.contains('touch-ui'), c = crateAt(free ? 0 : pointer.x, free ? 0 : pointer.y); return !!c && props.fold(c); };
  const overFloor = () => { const d = camera.getWorldDirection(new THREE.Vector3()), t = d.y < -0.02 ? Math.min(-fly.y / d.y, 400) : 30; return [fly.x + d.x * t, fly.z + d.z * t]; };   // the spot on the floor in the middle of the view
  const undoLast = () => { props.shut(); const c = props.undo(); flashToast(c ? `${c.p.name} put back` : 'Nothing to undo', 1800); };

  const tools = HT.createBar({ canvas, wake: ms => wake(ms) });   // the toolbar
  const keys = {}; let ctrl = false;
  // Ctrl and a drag: a box on the screen, and everything in it is chosen
  let band = null; const bandEl = document.createElement('div'); bandEl.id = 'band'; bandEl.hidden = true; document.body.append(bandEl);
  const bandTo = (x, y) => { if (!band.big && Math.hypot(x - band.x, y - band.y) < 7) return; band.big = true; bandEl.hidden = false; Object.assign(bandEl.style, { left: Math.min(x, band.x) + 'px', top: Math.min(y, band.y) + 'px', width: Math.abs(x - band.x) + 'px', height: Math.abs(y - band.y) + 'px' }); };
  const bandEnd = (x, y) => { const b = band; band = null; bandEl.hidden = true; if (!b) return; const u = v => (v / innerWidth) * 2 - 1, w = v => 1 - (v / innerHeight) * 2; if (b.big) { const n = props.markBox(u(Math.min(x, b.x)), w(Math.max(y, b.y)), u(Math.max(x, b.x)), w(Math.min(y, b.y)), mode === 'walk'); if (!n && !props.chosen) flashToast('Nothing to select in that box', 1800); } else props.mark(crateAt(b.lock ? 0 : u(x), b.lock ? 0 : w(y), true)); };
  const joy = { id: null, dx: 0, dy: 0 }, lookT = { id: null, x: 0, y: 0, sx: 0, sy: 0, t0: 0 };
  let touchRun = false;
  const mJoy = $('#mJoy'), mKnob = $('#mKnob'), mDoorBtn = $('#mDoor'), mRunBtn = $('#mRun'), mLevelBtn = $('#mLevel'), mMapBtn = $('#mMapTgl'), doorCue = $('#doorCue'), crossEl = $('#cross');

  const byPad = on => { if (document.body.classList.contains('pad') !== on) document.body.classList.toggle('pad', on); };   // which buttons the hints name
  addEventListener('mousemove', () => byPad(false)); addEventListener('touchstart', () => byPad(false), { passive: true });
  addEventListener('keydown', e => {
    if (e.target.matches && e.target.matches('input:not([type=checkbox]),textarea')) return;   // typing a name or a code
    byPad(false);
    if (menuOpen) {
      const c = e.code || '', k = e.key || '';
      if (c === 'ArrowUp' || k === 'ArrowUp' || c === 'KeyW' || k === 'w' || k === 'W') { e.preventDefault(); setMenuIdx(menuIdx - 1, true); }
      else if (c === 'ArrowDown' || k === 'ArrowDown' || c === 'KeyS' || k === 's' || k === 'S' || c === 'Tab' || k === 'Tab') { e.preventDefault(); setMenuIdx(menuIdx + 1, true); }
      else if (c === 'Enter' || k === 'Enter' || c === 'Space' || k === ' ') { e.preventDefault(); pickMenu(menuIdx); }
      else if (c === 'Digit1' || k === '1') { e.preventDefault(); setMenuIdx(0); closeStartMenu('tour'); }
      else if (c === 'Digit2' || k === '2') { e.preventDefault(); setMenuIdx(1); closeStartMenu('roam'); }
      else if (c === 'Digit3' || k === '3') { e.preventDefault(); setMenuIdx(2); closeStartMenu('present'); }
      else if (c === 'Digit4' || k === '4') { e.preventDefault(); setMenuIdx(3); HT.film.open(); }
      return;
    }
    if (e.key === 'Control' || e.key === 'Meta') ctrl = true;
    if (e.ctrlKey && !e.metaKey && ['KeyS', 'KeyD', 'KeyA'].includes(e.code)) e.preventDefault();   // walking with Ctrl held must not open the browser's own windows
    if ((e.ctrlKey || e.metaKey) && e.code === 'KeyZ') { e.preventDefault(); if (!e.repeat && !tour.on) undoLast(); return; }
    if (e.metaKey && e.code !== 'KeyM') { for (const k in keys) keys[k] = false; return; }
    roamGlide = null;
    keys[e.code] = true; wake();
    $('#hint').classList.add('gone');
    if (tour.on && ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown'].includes(e.code)) endTour();
    if (mode === 'orbit') {   // overview flies: Space must not also press a button, and two quick taps on W go twice as fast
      if (e.code === 'Space') { if (e.target.closest && e.target.closest('button,select,input')) keys.Space = false; else e.preventDefault(); }
      if (e.code === 'KeyW' && !e.repeat) { const t = performance.now(); fly.fast = t - fly.tap < 320; fly.tap = t; }
    }
    if (e.code === 'KeyM') toggleMode();
    if (e.code === 'KeyT' && !e.repeat) nextTime();
    if (e.code === 'KeyL' && !e.repeat) flipLamps();
    if (e.code === 'KeyG' && !e.repeat && !e.ctrlKey && !e.metaKey) sponsors.toggle();
    if (e.code === 'KeyP' && !e.repeat && !e.ctrlKey && !e.metaKey) present.start();
    if (e.code === 'KeyR' && !tour.on && !e.ctrlKey && !e.metaKey) props.turn();
    if ((e.code === 'KeyX' || e.code === 'KeyF') && !e.repeat && !tour.on) foldAt();
    if (e.code === 'KeyH' && !e.repeat && !tour.on) props.asked ? props.answer('hide') : props.held ? props.held.p.furn && props.hide(props.held) : props.forAll('hide');
    if (e.code === 'KeyZ' && !e.repeat && !tour.on) undoLast();
    if (e.code === 'KeyN' && props.asked) props.answer('next');
    if (e.code === 'KeyB' && !e.repeat) tools.hide(!tools.tucked);
    if (e.code === 'KeyC' && !e.repeat && !tour.on && !e.ctrlKey) props.asked ? props.answer('move') : !props.held && props.forAll('move');
    if (e.code === 'Escape') props.shut() || props.clear();
    if (e.code === 'KeyE' && !e.repeat && mode === 'walk' && !tour.on) tryToggleCenterDoor();
  });
  addEventListener('beforeunload', e => { if (ctrl && props.chosen) { e.preventDefault(); e.returnValue = ''; } });   // Ctrl+W while choosing pieces closes the page: ask first
  addEventListener('keyup', e => { if (e.key === 'Control' || e.key === 'Meta') ctrl = false; keys[e.code] = false; wake(400); if (e.key === 'Meta' || e.key === 'OS') for (const k in keys) keys[k] = false; });   // macOS never sends keyup for keys released while Cmd is held
  const dropKeys = () => { ctrl = false; for (const k in keys) keys[k] = false; joy.id = null; joy.dx = joy.dy = 0; mKnob.style.transform = ''; wake(300); };   // a key released while the window or a menu had focus never reports keyup
  const aim = () => document.body.classList.toggle('aim', document.pointerLockElement === canvas || fly.pad);   // the overview shows the centre dot only while looking with the mouse held or a controller
  document.addEventListener('pointerlockchange', aim);
  addEventListener('blur', dropKeys); document.addEventListener('visibilitychange', dropKeys); document.addEventListener('pointerlockchange', dropKeys); addEventListener('contextmenu', dropKeys);
  $('#goto').addEventListener('focus', dropKeys); $('#goto').addEventListener('change', dropKeys);

  // the overview camera flies freely, through walls too: speed grows with height, so it crosses the building quickly from above and moves gently inside a room
  const fly = { x: 52, y: 68, z: 82, yaw: 0, pitch: -0.95, vx: 0, vy: 0, vz: 0, fast: false, tap: -1e4, to: null, seen: false, pad: false };
  const FLY_LOW = 1.2, flyScale = () => Math.min(90, 9 + Math.max(0, fly.y) * 0.42);
  const flyLook = (dx, dy) => { fly.to = null; fly.yaw -= dx * 0.0025; fly.pitch = Math.max(-1.55, Math.min(1.3, fly.pitch - dy * 0.0025)); };
  const flyHome = () => { const d = Math.min(260, 84 * Math.max(1, 1.6 / (innerWidth / innerHeight))); return { x: 52, y: Math.sin(0.95) * d, z: 33 + Math.cos(0.95) * d, yaw: 0, pitch: -0.95 }; };   // the whole building in frame
  const flyPush = (nx, ny, amt) => { fly.to = null; doorRC.setFromCamera({ x: nx, y: ny }, camera); const d = doorRC.ray.direction, k = amt * Math.max(5, Math.min(60, fly.y / Math.max(0.35, -d.y))) * 9; fly.vx += d.x * k; fly.vy += d.y * k; fly.vz += d.z * k; wake(); };   // a glide toward a point on the screen
  const flyPan = (dx, dy) => { fly.to = null; const k = Math.max(6, fly.y / Math.max(0.35, Math.sin(-fly.pitch))) * 0.0015, c = Math.cos(fly.yaw), n = Math.sin(fly.yaw); fly.x -= (dx * c + dy * n) * k; fly.z -= (dy * c - dx * n) * k; };
  let drag = null, downPt = null, downOnDoor = false;
  let tap = null; const settleTap = (x, y) => { const t = tap; tap = null; if (t && present.live && Math.hypot(x - t.x, y - t.y) < 8) present.next(); };   // during a presentation a click is Next and a drag looks around
  canvas.addEventListener('pointerdown', e => {
    if (present.live && !menuOpen) { tap = e.button ? null : { x: e.clientX, y: e.clientY }; return; }
    if (menuOpen || e.pointerType === 'touch') return;
    roamGlide = null;
    wake();
    downPt = { x: e.clientX, y: e.clientY };
    const locked = document.pointerLockElement === canvas;
    const nx = locked ? 0 : (e.clientX / innerWidth) * 2 - 1;
    const ny = locked ? 0 : -(e.clientY / innerHeight) * 2 + 1;
    if (e.button === 0 && !tour.on && !props.held && (e.ctrlKey || e.metaKey)) { band = { x: e.clientX, y: e.clientY, lock: locked }; doorCue.hidden = true; if (!locked && canvas.setPointerCapture) canvas.setPointerCapture(e.pointerId); $('#hint').classList.add('gone'); return; }
    if (e.button === 0 && !tour.on && (!locked || mode === 'orbit') && !props.held) { const c = crateAt(nx, ny); if (c && props.grabs(c)) { props.grab(c, nx, ny); fly.from = [fly.x, fly.y, fly.z, fly.yaw, fly.pitch]; if (!locked && canvas.setPointerCapture) canvas.setPointerCapture(e.pointerId); $('#hint').classList.add('gone'); return; } }
    downOnDoor = !tour.on && (!!props.held || !!crateAt(nx, ny) || (mode === 'walk' && !!findDoorHit(nx, ny, 8.5)));
    if ((mode === 'walk' || e.button === 0) && !tour.on && !downOnDoor && canvas.requestPointerLock && !locked) {
      try { const r = canvas.requestPointerLock(); if (r && r.catch) r.catch(() => {}); } catch (_) {}
    }
    drag = { x: e.clientX, y: e.clientY, pan: mode === 'orbit' && e.button === 2 }; $('#hint').classList.add('gone');
  });
  canvas.addEventListener('contextmenu', e => { if (mode === 'orbit' || e.ctrlKey) e.preventDefault(); });
  addEventListener('pointerup', () => drag = null);
  canvas.addEventListener('pointerup', e => {
    if (tap) return settleTap(e.clientX, e.clientY);
    if (menuOpen || e.pointerType === 'touch' || !downPt) return;
    const moved = Math.hypot(e.clientX - downPt.x, e.clientY - downPt.y);
    downPt = null; if (band) { bandEnd(e.clientX, e.clientY); return; }
    if (props.sliding) { const c = props.sliding.c; if (props.release()) return; props.hover = null; if (c.group && mode !== 'walk') return;
      if (mode === 'walk' && (!c.kind || props.isChosen(c))) { props.lift(c); if (canvas.requestPointerLock) try { const r = canvas.requestPointerLock(); if (r && r.catch) r.catch(() => {}); } catch (_) {} } else if (c.p.furn) { const l = document.pointerLockElement === canvas; askAbout(c, l ? 0 : (e.clientX / innerWidth) * 2 - 1, l ? 0 : -(e.clientY / innerHeight) * 2 + 1); } else flashToast(`${c.p.name}: drag to move it, R to turn it`, 2600);
      doorCue.hidden = true; return; }
    if (tour.on || moved > 6) return;
    if (mode !== 'walk') { const l = document.pointerLockElement === canvas, nx = l ? 0 : (e.clientX / innerWidth) * 2 - 1, ny = l ? 0 : -(e.clientY / innerHeight) * 2 + 1, c = e.button === 0 && crateAt(nx, ny); if (c && props.isChosen(c)) return; if (e.button === 0) props.clear(); if (c) askAbout(c, nx, ny); return; }
    const locked = document.pointerLockElement === canvas;
    const nx = locked ? 0 : (e.clientX / innerWidth) * 2 - 1;
    const ny = locked ? 0 : -(e.clientY / innerHeight) * 2 + 1;
    useAt(nx, ny);
  });
  canvas.addEventListener('pointercancel', () => { tap = null; props.release(); downPt = null; band = null; bandEl.hidden = true; });
  let lastHoverCheck = 0;
  addEventListener('mousemove', e => {
    if (menuOpen) {
      const nx = ((e.clientX / Math.max(1, innerWidth)) - 0.5) * 2;
      const ny = ((e.clientY / Math.max(1, innerHeight)) - 0.5) * 2;
      if (Math.abs(nx - menuTiltX) > 0.008 || Math.abs(ny - menuTiltY) > 0.008) {
        menuTiltX = nx; menuTiltY = ny; wake(420);
      }
      return;
    }
    if (tap && Math.hypot(e.clientX - tap.x, e.clientY - tap.y) > 8) { tap = null; present.roam(); drag = { x: e.clientX, y: e.clientY, pan: false }; return; }
    if (present.live) return;
    if (document.pointerLockElement === canvas) { (mode === 'walk' ? look : flyLook)(e.movementX, e.movementY); wake(); return; }
    if (band) { if (!band.lock) bandTo(e.clientX, e.clientY); return; }
    if (props.sliding) { if (props.sliding.moved || (downPt && Math.hypot(e.clientX - downPt.x, e.clientY - downPt.y) > 6)) { doorCue.hidden = true; props.slideTo((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1, mode === 'walk'); } return; }
    if (drag) {
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.x = e.clientX; drag.y = e.clientY;
      if (drag.pan) flyPan(dx, dy); else (mode === 'walk' ? look : flyLook)(-dx * 1.5, -dy * 1.5);
      wake(); return;
    }
    if (!tour.on && !document.body.classList.contains('touch-ui') && e.target === canvas) {
      const now = performance.now();
      if (now - lastHoverCheck > 70) {
        lastHoverCheck = now;
        const nx = (e.clientX / innerWidth) * 2 - 1, ny = -(e.clientY / innerHeight) * 2 + 1, many = e.ctrlKey || e.metaKey, c = props.held ? null : crateAt(nx, ny, many), hit = c || props.held || many || mode !== 'walk' ? null : findDoorHit(nx, ny, 8.5);
        props.hover = c; canvas.classList.toggle('door-hover', !!hit || !!c);
        doorCue.textContent = c ? many ? `Click to ${props.isChosen(c) ? 'take it out' : 'select it'}, drag to select many` : props.cue(c, mode) : hit ? (hit.d.open ? 'Click to close door' : 'Click to open door') : '';
        doorCue.hidden = !hit && !c;
      }
    } else if (canvas.classList.contains('door-hover')) {
      canvas.classList.remove('door-hover'); doorCue.hidden = true; props.hover = null;
    }
  });
  let lastTurn = 0;
  canvas.addEventListener('wheel', e => { if (menuOpen || !(props.held || props.sliding)) return; e.preventDefault(); e.stopImmediatePropagation(); if (Math.abs(e.deltaY) > 1 && performance.now() - lastTurn > 90) { lastTurn = performance.now(); props.turn(Math.sign(e.deltaY) * Math.PI / 12); } }, { passive: false });
  canvas.addEventListener('wheel', e => { if (!menuOpen && mode === 'orbit') { e.preventDefault(); const l = document.pointerLockElement === canvas; flyPush(l ? 0 : (e.clientX / innerWidth) * 2 - 1, l ? 0 : -(e.clientY / innerHeight) * 2 + 1, -Math.max(-240, Math.min(240, e.deltaY)) * 0.0012); } }, { passive: false });
  function look(dx, dy) { player.yaw -= dx * 0.0025; player.pitch = Math.max(-1.3, Math.min(1.3, player.pitch - dy * 0.0025)); }

  // ---------- mobile landscape enforcement + on-screen touch controls ----------
  let isTouch = matchMedia('(pointer: coarse)').matches || ('ontouchstart' in window && Math.min(screen.width, screen.height) <= 1024);
  const enableTouchUI = () => {
    if (!document.body.classList.contains('touch-ui')) {
      document.body.classList.add('touch-ui');
      $('#mapbox').classList.add('collapsed');
      mMapBtn.setAttribute('aria-pressed', 'false');
    }
  };
  if (isTouch) enableTouchUI();
  let rotDismissed = false;
  const rotOverlay = $('#rotateOverlay'), rotMsg = $('#rotateOverlay p');
  function updateOrientation() {
    const phoneLike = (isTouch || document.body.classList.contains('touch-ui')) && Math.min(innerWidth, innerHeight) < 760;
    const portrait = innerHeight > innerWidth;
    if (!portrait) rotDismissed = false;
    rotOverlay.classList.toggle('show', phoneLike && portrait && !rotDismissed);
  }
  $('#rotLock').addEventListener('click', async () => {
    try {
      if (document.documentElement.requestFullscreen && !document.fullscreenElement) await document.documentElement.requestFullscreen();
      if (screen.orientation && screen.orientation.lock) await screen.orientation.lock('landscape');
    } catch (_) {
      rotMsg.textContent = 'Turn your phone sideways to switch to landscape (or tap Continue in portrait below).';
    }
    updateOrientation(); wake();
  });
  $('#rotSkip').addEventListener('click', () => { rotDismissed = true; rotOverlay.classList.remove('show'); wake(); });
  addEventListener('orientationchange', () => setTimeout(() => { updateOrientation(); resize(); wake(); }, 120));
  if (screen.orientation && screen.orientation.addEventListener) screen.orientation.addEventListener('change', () => { updateOrientation(); resize(); wake(); });

  // virtual thumbstick (#mJoy)
  const setJoyFromClient = (cx, cy) => {
    const r = mJoy.getBoundingClientRect(), mx_ = r.left + r.width / 2, my_ = r.top + r.height / 2, maxR = r.width * 0.36;
    let dx = cx - mx_, dy = cy - my_; const l = Math.hypot(dx, dy);
    if (l > maxR) { dx *= maxR / l; dy *= maxR / l; }
    joy.dx = dx / maxR; joy.dy = dy / maxR;
    mKnob.style.transform = `translate(${dx.toFixed(1)}px,${dy.toFixed(1)}px)`;
    if (tour.on && l > 6) endTour();
    wake();
  };
  mJoy.addEventListener('touchstart', e => {
    if (menuOpen) return;
    roamGlide = null;
    isTouch = true; enableTouchUI(); $('#hint').classList.add('gone');
    if (joy.id === null && e.changedTouches.length) { const t = e.changedTouches[0]; joy.id = t.identifier; setJoyFromClient(t.clientX, t.clientY); }
    e.preventDefault();
  }, { passive: false });
  mJoy.addEventListener('touchmove', e => {
    for (const t of e.changedTouches) if (t.identifier === joy.id) setJoyFromClient(t.clientX, t.clientY);
    e.preventDefault();
  }, { passive: false });
  const endJoy = e => {
    for (const t of e.changedTouches) if (t.identifier === joy.id) { joy.id = null; joy.dx = joy.dy = 0; mKnob.style.transform = ''; wake(300); }
  };
  mJoy.addEventListener('touchend', endJoy); mJoy.addEventListener('touchcancel', endJoy);

  // canvas touch look + pinch zoom (overview) + tap-to-open-door
  let pinchDist = 0;
  canvas.addEventListener('touchstart', e => {
    if (menuOpen || present.live) return;
    roamGlide = null;
    isTouch = true; enableTouchUI(); updateOrientation(); $('#hint').classList.add('gone'); wake();
    if (mode === 'orbit' && e.targetTouches.length === 2) {
      pinchDist = Math.hypot(e.targetTouches[0].clientX - e.targetTouches[1].clientX, e.targetTouches[0].clientY - e.targetTouches[1].clientY);
      lookT.id = null; e.preventDefault(); return;
    }
    for (const t of e.changedTouches) {
      if (lookT.id === null && !tour.on && !props.held && !props.sliding) { const nx = (t.clientX / innerWidth) * 2 - 1, ny = -(t.clientY / innerHeight) * 2 + 1, c = crateAt(nx, ny); if (c && props.grabs(c) && (!props.adding || props.isChosen(c))) props.grab(c, nx, ny); }
      if (lookT.id === null) { lookT.id = t.identifier; lookT.x = lookT.sx = t.clientX; lookT.y = lookT.sy = t.clientY; lookT.t0 = performance.now(); }
    }
    e.preventDefault();
  }, { passive: false });
  canvas.addEventListener('touchmove', e => {
    if (menuOpen) return;
    if (mode === 'orbit' && e.targetTouches.length === 2) {
      const d = Math.hypot(e.targetTouches[0].clientX - e.targetTouches[1].clientX, e.targetTouches[0].clientY - e.targetTouches[1].clientY);
      if (pinchDist > 0) flyPush(((e.targetTouches[0].clientX + e.targetTouches[1].clientX) / innerWidth) - 1, 1 - (e.targetTouches[0].clientY + e.targetTouches[1].clientY) / innerHeight, (d / pinchDist - 1) * 0.9);
      pinchDist = d; wake(); e.preventDefault(); return;
    }
    for (const t of e.changedTouches) {
      if (t.identifier === lookT.id && props.sliding) { if (props.sliding.moved || Math.hypot(t.clientX - lookT.sx, t.clientY - lookT.sy) > 10) props.slideTo((t.clientX / innerWidth) * 2 - 1, -(t.clientY / innerHeight) * 2 + 1, mode === 'walk'); continue; }
      if (t.identifier === lookT.id) {
        const dx = t.clientX - lookT.x, dy = t.clientY - lookT.y; lookT.x = t.clientX; lookT.y = t.clientY;
        if (Math.hypot(t.clientX - lookT.sx, t.clientY - lookT.sy) > 8) $('#mLookHint').hidden = true;
        (mode === 'walk' ? look : flyLook)(-dx * 2.1, -dy * 2.1);
        wake();
      }
    }
    e.preventDefault();
  }, { passive: false });
  const endCanvasTouch = e => {
    if (menuOpen) return;
    if (e.targetTouches.length < 2) pinchDist = 0;
    for (const t of e.changedTouches) {
      if (t.identifier === lookT.id) {
        { const g = props.sliding && props.sliding.c; if (props.release()) { lookT.id = null; continue; } if (g && props.adding && performance.now() - lookT.t0 < 280) { props.mark(crateAt((t.clientX / innerWidth) * 2 - 1, -(t.clientY / innerHeight) * 2 + 1, true), false); lookT.id = null; continue; } }
        if (mode !== 'walk' && !tour.on && performance.now() - lookT.t0 < 280 && Math.hypot(t.clientX - lookT.sx, t.clientY - lookT.sy) < 10) { const nx = (t.clientX / innerWidth) * 2 - 1, ny = -(t.clientY / innerHeight) * 2 + 1, c = crateAt(nx, ny); if (c && props.adding) props.mark(c); else if (c && c.p.furn) askAbout(c, nx, ny); }
        if (mode === 'walk' && !tour.on && performance.now() - lookT.t0 < 280 && Math.hypot(t.clientX - lookT.sx, t.clientY - lookT.sy) < 10) {
          useAt((t.clientX / innerWidth) * 2 - 1, -(t.clientY / innerHeight) * 2 + 1);
        }
        lookT.id = null;
      }
    }
  };
  canvas.addEventListener('touchend', endCanvasTouch); canvas.addEventListener('touchcancel', endCanvasTouch);

  // on-screen mobile action buttons
  mDoorBtn.addEventListener('click', () => { if (!tryToggleCenterDoor()) flashToast('Face a door, a table or a crate', 1600); mDoorBtn.blur(); });
  mRunBtn.addEventListener('click', () => { touchRun = !touchRun; mRunBtn.setAttribute('aria-pressed', touchRun); mRunBtn.blur(); wake(); });
  [['#mUp', 'Space'], ['#mDown', 'ShiftLeft']].forEach(([id, k]) => { const b = $(id), off = () => { keys[k] = false; wake(300); }; b.addEventListener('touchstart', e => { e.preventDefault(); keys[k] = true; wake(); }, { passive: false }); b.addEventListener('mousedown', () => { keys[k] = true; wake(); }); ['touchend', 'touchcancel', 'mouseup', 'mouseleave'].forEach(t => b.addEventListener(t, off)); });   // held to rise or sink in the overview
  mLevelBtn.addEventListener('click', () => { player.pitch = 0; mLevelBtn.blur(); wake(300); });
  mMapBtn.addEventListener('click', () => {
    const mb = $('#mapbox'); const open = mb.classList.toggle('collapsed') === false;
    mMapBtn.setAttribute('aria-pressed', open); mMapBtn.blur();
    if (open) { drawBase(); mapKey = ''; drawMap(); }
    wake();
  });

  // ---------- game controller (Gamepad API) ----------
  let gpConnected = false, gpPollId = null, gpPrev = [], gpMenuAxis = 0, gpBarAxis = '';
  const gpDead = (v, d = 0.15) => Math.abs(v) < d ? 0 : Math.sign(v) * Math.pow((Math.abs(v) - d) / (1 - d), 1.35);
  const steamBtn = $('#steamBtn'), steamNote = $('#steamNote'), linked = 'Steam Controller connected: left stick walks, right stick or trackpad looks, A opens doors';
  const steam = HT.createSteam({ onInput: () => wake(400), onChange: on => { if (on) gpConnected = true; else gpConnected = !!activePad(); steamBtn.classList.toggle('on', on); steamBtn.querySelector('.st-label').textContent = on ? 'Steam Controller connected' : 'Connect Steam Controller'; if (on) steamNote.hidden = true; flashToast(on ? linked : 'Steam Controller disconnected', on ? 5000 : 2200); } });
  const activePad = () => steam.read();
  steamBtn.hidden = !steam.canConnect || document.body.classList.contains('touch-ui');
  steamBtn.addEventListener('click', async () => { steamBtn.blur(); if (steam.live) return; const r = await steam.connect(); if (r === 'ok') { steamNote.textContent = 'Linked. If nothing happens, press any button on the controller to wake it.'; steamNote.hidden = steam.live; return; }
    steamNote.textContent = r === 'busy' ? 'Another program is holding the controller. Close Steam and try again.' : r === 'cancelled' ? 'No controller was chosen. On Linux you can also hold its Menu button (≡) for one second, then press any button.' : 'This browser would not open the device list. On Linux, hold the controller\u2019s Menu button (≡) for one second, then press any button.'; steamNote.hidden = false; });
  const pollGamepadWake = () => {
    if (!window.__ready) return;
    const gp = navigator.getGamepads && [...navigator.getGamepads()].find(g => g && (g.axes.slice(0, 4).some(a => Math.abs(a) > 0.16) || g.buttons.some(b => b.pressed) || (steam.isSteam(g) && g.mapping !== 'standard' && (g.axes[6] || g.axes[7]))));
    if (gp) wake(400); if (performance.now() - last > 90) readGamepad(0);   // a browser that stops drawing a still picture must not miss a quick press
  };
  const padOn = () => { gpConnected = true; if (!gpPollId) gpPollId = setInterval(pollGamepadWake, 50); };
  addEventListener('gamepadconnected', e => { if (/motion sensors/i.test(e.gamepad.id)) return; padOn(); if (steam.isSteam(e.gamepad) && !steam.live) { steamBtn.hidden = false; steamBtn.classList.add('on'); steamBtn.querySelector('.st-label').textContent = 'Steam Controller connected'; steamNote.hidden = true; } flashToast(steam.isSteam(e.gamepad) ? linked : 'Game controller connected', 5000); wake(); });
  addEventListener('gamepaddisconnected', () => { if (!steam.live) { steamBtn.classList.remove('on'); steamBtn.querySelector('.st-label').textContent = 'Connect Steam Controller'; steamBtn.hidden = !steam.canConnect; } gpConnected = !!activePad(); if (!gpConnected && gpPollId) { clearInterval(gpPollId); gpPollId = null; } flashToast('Game controller disconnected'); });
  if (activePad()) padOn();

  function readGamepad(dt) {
    const out = { f: 0, s: 0, u: 0, run: false, active: false };
    if (!gpConnected) return out;
    const gp = activePad(); if (!gp) return out;
    const btn = i => !!(gp.buttons[i] && gp.buttons[i].pressed);
    const edge = i => btn(i) && !gpPrev[i];
    const lx = gpDead(gp.axes[0] || 0), ly = gpDead(gp.axes[1] || 0);
    const rx = gpDead(gp.axes[2] || 0), ry = gpDead(gp.axes[3] || 0);
    const df = (btn(12) ? 1 : 0) - (btn(13) ? 1 : 0), ds = (btn(15) ? 1 : 0) - (btn(14) ? 1 : 0);
    const pad = gp.pad || { x: 0, y: 0 }, grip = btn(18) || btn(19);   // L4 and R4 run; L5 is the presentation, R5 the sponsor signs
    if (menuOpen && HT.film.isOpen) {   // the film has the controller: A pauses it, B or Start closes it
      if (edge(0)) HT.film.toggle(); else if (edge(1) || edge(9)) HT.film.close(); if (edge(4)) HT.film.skip(-5); if (edge(5)) HT.film.skip(5);
      gpPrev = gp.buttons.map(b => !!(b && b.pressed)); return out;
    }
    if (menuOpen && HT.show.clear && [0, 1, 9, 12, 13].some(edge)) { HT.show.back(); gpPrev = gp.buttons.map(b => !!(b && b.pressed)); out.active = true; return out; }   // the menu comes back before it takes a button
    if (menuOpen) {
      const axisDir = ly < -0.45 ? -1 : ly > 0.45 ? 1 : 0;
      if (edge(12) || (axisDir === -1 && gpMenuAxis !== -1)) { setMenuIdx(menuIdx - 1); out.active = true; }
      else if (edge(13) || (axisDir === 1 && gpMenuAxis !== 1)) { setMenuIdx(menuIdx + 1); out.active = true; }
      gpMenuAxis = axisDir;
      if (edge(4)) HT.show.step(-1); if (edge(5)) HT.show.step(1);   // L1 and R1 leaf through the pictures
      if (edge(0) || edge(9)) { pickMenu(menuIdx); out.active = true; }
      gpPrev = gp.buttons.map(b => !!(b && b.pressed));
      return out;
    }
    if (gp.buttons.some(b => b && b.pressed) || lx || ly || rx || ry || pad.x || pad.y) byPad(true);
    if (edge(21)) { sponsors.toggle(); out.active = true; }
    if (edge(20)) { props.shut(); tools.leave(); !present.on ? present.start() : present.live ? present.roam() : present.resume(); gpPrev = gp.buttons.map(b => !!(b && b.pressed)); out.active = true; return out; }
    if (present.live) {   // A or R1 goes on, B or L1 goes back, Start ends it, a stick or the trackpad looks around
      if (edge(0) || edge(5) || edge(15) || edge(17)) present.next(); else if (edge(1) || edge(4) || edge(14)) present.back(); else if (edge(9)) present.end(); else if (edge(3)) nextTime(); else if (Math.max(Math.abs(lx), Math.abs(ly), Math.abs(rx), Math.abs(ry)) > 0.3) present.roam();
      gpPrev = gp.buttons.map(b => !!(b && b.pressed)); wake(400); return out;
    }
    if (tools.inside()) {   // the toolbar has the controller until B or Start
      const h = lx < -0.5 ? 'left' : lx > 0.5 ? 'right' : ly < -0.5 ? 'up' : ly > 0.5 ? 'down' : '', d = edge(14) ? 'left' : edge(15) ? 'right' : edge(12) ? 'up' : edge(13) ? 'down' : h && h !== gpBarAxis ? h : ''; gpBarAxis = h;
      if (d) tools.go(d); else if (edge(0)) tools.go('ok'); else if (edge(1)) tools.go('back'); else if (edge(9)) tools.leave();
      gpPrev = gp.buttons.map(b => !!(b && b.pressed)); out.active = true; wake(400); return out;
    }
    if (lx || ly || rx || ry || df || ds || pad.x || pad.y) { roamGlide = null; out.active = true; $('#hint').classList.add('gone'); }
    if (edge(9)) { props.shut(); tools.enter(); out.active = true; }
    if (edge(8)) { toggleMode(); out.active = true; }
    if (edge(3)) { out.active = true; if (props.asked) props.answer('hide'); else if (props.chosen && !props.held && !tour.on) props.forAll(mode === 'walk' ? 'move' : 'turn'); else if (!tour.on && !(props.held && !props.held.p.furn)) undoLast(); }   // the last piece of furniture hidden or moved
    if (edge(5)) { props.asked ? props.answer('more') : nextTime(); out.active = true; }
    if (edge(4) && props.asked) { props.answer('next'); out.active = true; }   // L1: someone else in the same place
    if (edge(11)) { flipLamps(); out.active = true; }
    if (edge(2) && !tour.on && (foldAt(true) || props.held)) out.active = true;   // X folds tables, seats people and changes their pose
    else if (edge(0) || edge(2) || edge(17)) {
      out.active = true;
      if (tour.on) tourNext();
      else if (props.asked) props.answer('move');
      else if (mode === 'walk') tryToggleCenterDoor();
      else { const c = crateAt(0, 0, props.adding); if (c && props.adding) props.mark(c); else if (c && c.p.furn) askAbout(c, 0, 0); }
    }
    if (edge(1)) {
      out.active = true;
      if (tour.on) toggleTourPause();
      else if (props.asked) props.shut();
      else if (props.held) props.turn();
      else if (props.clear()) ;
      else if (mode === 'walk') player.pitch = 0;
      else fly.pitch = 0;
    }
    if (mode === 'walk') {
      out.f = -ly + df; out.s = lx + ds;
      out.run = btn(4) || btn(6) || btn(7) || btn(10) || grip;
      if (tour.on && (Math.abs(out.f) > 0.2 || Math.abs(out.s) > 0.2)) endTour();
      if (!tour.on && (rx || ry)) { player.yaw -= rx * 2.2 * dt; player.pitch = Math.max(-1.3, Math.min(1.3, player.pitch - ry * 1.6 * dt)); }
      if (!tour.on && (pad.x || pad.y)) look(pad.x * 480, pad.y * 480);   // a swipe right across the trackpad turns a little under half way round
    } else {
      const v = i => gp.buttons[i] ? gp.buttons[i].value || (gp.buttons[i].pressed ? 1 : 0) : 0;
      out.f = -ly + df; out.s = lx + ds; out.u = v(7) - v(6); out.run = btn(4) || btn(10) || grip;
      if (rx || ry) flyLook(rx * 880 * dt, ry * 640 * dt); if (pad.x || pad.y) flyLook(pad.x * 480, pad.y * 480);
      if (out.u) out.active = true; if (out.active && !fly.pad) { fly.pad = true; aim(); }
    }
    gpPrev = gp.buttons.map(b => !!(b && b.pressed));
    if (out.active) wake(400);
    return out;
  }

  // ---------- HUD: minimap, rooms, mode ----------
  const mm = $('#map'), mx = mm.getContext('2d');
  const B = { x0: -13, z0: -1, x1: 125, z1: 68.5 };
  const mapBase = document.createElement('canvas');
  function drawBase() {
    const W = mm.clientWidth, H = mm.clientHeight;
    if (!W || !H) return;
    const dpr = Math.min(devicePixelRatio, 2);
    mm.width = mapBase.width = W * dpr; mm.height = mapBase.height = H * dpr;
    const s = Math.min(W / (B.x1 - B.x0), H / (B.z1 - B.z0)) * dpr; const ox = (W * dpr - (B.x1 - B.x0) * s) / 2, oz = (H * dpr - (B.z1 - B.z0) * s) / 2;
    mm._t = { s, ox, oz };
    const c = mapBase.getContext('2d'); c.clearRect(0, 0, mapBase.width, mapBase.height);
    const fcol = ['', '#dcd9d2', '#dcd9d2', '#dcd9d2', '#dcd9d2', '#dcd9d2'];
    const tx = x => ox + (x - B.x0) * s, tz = z => oz + (z - B.z0) * s;
    const step = 2; for (let y = 0; y < fImg.height; y += step) for (let x = 0; x < fImg.width; x += step) {
      const t = Math.round(floorD.data[(y * fImg.width + x) * 4] / 40); if (!t) continue;
      c.fillStyle = fcol[t]; c.fillRect(tx(x / G.ppf + G.x0), tz(y / G.ppf + G.y0), step / G.ppf * s + 0.6, step / G.ppf * s + 0.6);
    }
    c.fillStyle = '#a19c92'; c.fillRect(tx(PIT.x0), tz(PIT.z0), (PIT.x1 - PIT.x0) * s, (PIT.z1 - PIT.z0) * s); c.fillRect(tx(STR.x0), tz(STR.z0), (PIT.x0 - STR.x0) * s, (STR.z1 - STR.z0) * s);
    c.fillStyle = '#6f7a84'; c.fillRect(tx(LIFT.x0), tz(LIFT.z0), (LIFT.x1 - LIFT.x0) * s, (LIFT.z1 - LIFT.z0) * s);
    c.fillStyle = '#23272b';
    P.walls.forEach(([x0, z0, x1, z1]) => c.fillRect(tx(x0), tz(z0), Math.max(1, (x1 - x0) * s), Math.max(1, (z1 - z0) * s)));
    c.beginPath(); c.moveTo(tx(D.outer[0][0]), tz(D.outer[0][1])); c.lineTo(tx(D.outer[1][0]), tz(D.outer[1][1])); c.lineTo(tx(I1[0]), tz(I1[1])); c.lineTo(tx(I0[0]), tz(I0[1])); c.fill();
    c.strokeStyle = '#3d8fc4'; c.lineWidth = 2 * dpr; P.windows.forEach(w => { c.beginPath(); c.moveTo(tx((w.r[0] + w.r[2]) / 2), tz(w.r[1])); c.lineTo(tx((w.r[0] + w.r[2]) / 2), tz(w.r[3])); c.stroke(); });
    D.wins.forEach(w => { c.beginPath(); c.moveTo(tx(w[0][0]), tz(w[0][1])); c.lineTo(tx(w[1][0]), tz(w[1][1])); c.stroke(); });
  }
  let mapKey = '';
  function drawMap() {
    if (!mm._t || !mm.clientWidth) return;
    const who = mode === 'walk' ? player : fly, k_ = who.x.toFixed(2) + who.z.toFixed(2) + who.yaw.toFixed(2) + mm.width + mm.height + mode + props.version;
    if (k_ === mapKey) return; mapKey = k_;
    const { s, ox, oz } = mm._t; mx.clearRect(0, 0, mm.width, mm.height); mx.drawImage(mapBase, 0, 0); props.draw(mx, x => ox + (x - B.x0) * s, z => oz + (z - B.z0) * s, s);
    const dpr = Math.min(devicePixelRatio, 2), m_ = 6 * dpr, px = Math.max(m_, Math.min(mm.width - m_, ox + (who.x - B.x0) * s)), pz = Math.max(m_, Math.min(mm.height - m_, oz + (who.z - B.z0) * s));
    const fx_ = -Math.sin(who.yaw), fz_ = -Math.cos(who.yaw);
    mx.fillStyle = 'rgba(232,93,4,.22)'; mx.beginPath(); mx.moveTo(px, pz);
    const a = Math.atan2(fz_, fx_); mx.arc(px, pz, 26 * dpr, a - 0.6, a + 0.6); mx.fill();
    mx.fillStyle = '#e85d04'; mx.strokeStyle = '#fff'; mx.lineWidth = 2 * dpr; mx.beginPath(); mx.arc(px, pz, 5 * dpr, 0, 7); mx.fill(); mx.stroke();
  }
  mm.addEventListener('click', e => {
    if (!mm._t) return;
    const r = mm.getBoundingClientRect(), dpr = Math.min(devicePixelRatio, 2), { s, ox, oz } = mm._t;
    const x = ((e.clientX - r.left) * dpr - ox) / s + B.x0, z = ((e.clientY - r.top) * dpr - oz) / s + B.z0;
    if (roomAt(x, z) && !blocked(x, z)) {
      if (tour.on) endTour();
      player.x = x; player.z = z; player.vx = player.vz = 0; camY = heightAt(x, z) + EYE;
      if (mode !== 'walk') toggleMode();
      wake();
    }
  });
  // room list
  const sel = $('#goto');
  const views = [['East wall · insulation', 104.4, 55.4, -Math.PI / 2], ['South wall · wiring & plumbing', 103.6, 56.3, Math.PI], ['West wall · hidden in walls', 101.7, 55.7, Math.PI / 2]];
  sel.innerHTML = '<option value="">Go to a room…</option>' + P.rooms.map((r, i) => `<option value="${i}">${r.no} · ${title(r.name)}</option>`).join('') + '<optgroup label="102 · Inside the walls">' + views.map((v, i) => `<option value="v${i}">${v[0]}</option>`).join('') + '</optgroup>';
  function title(n) { return n.toLowerCase().replace(/(^|\s)\S/g, c => c.toUpperCase()).replace('Ada', 'ADA').replace('It / Av', 'IT / AV'); }
  const findFree = (x, z) => { for (let r = 0; r < 12; r += 0.5) for (let a = 0; a < 16; a++) { const px = x + Math.cos(a / 16 * 6.283) * r, pz = z + Math.sin(a / 16 * 6.283) * r; if (!blocked(px, pz) && roomAt(px, pz)) return [px, pz]; } return [x, z]; };
  const bestYaw = (x, z) => { let best = 0, bd = -1; for (let a = 0; a < 24; a++) { const yaw = a / 24 * 6.283, dx = -Math.sin(yaw), dz = -Math.cos(yaw); let d = 0; while (d < 60) { const cx = Math.floor((x + dx * d - G.x0) * CP), cz = Math.floor((z + dz * d - G.y0) * CP); if (cx < 0 || cz < 0 || cx >= CW || cz >= CH || coll[cz * CW + cx]) break; d += 0.25; } if (d > bd) { bd = d; best = yaw; } } return best; };
  const seeds = { '100': [105, 8], '101': [70, 43], '106': [26.3, 55] };
  sel.addEventListener('change', () => {
    if (sel.value === '') return;
    if (tour.on) endTour();
    if (sel.value[0] === 'v') { const v = views[+sel.value.slice(1)]; player.x = v[1]; player.z = v[2]; player.vx = player.vz = 0; camY = heightAt(v[1], v[2]) + EYE; player.yaw = v[3]; player.pitch = 0.02; if (mode !== 'walk') toggleMode(); sel.value = ''; sel.blur(); wake(); return; }
    const r = P.rooms[+sel.value]; const c = seeds[r.no] || r.c; const [x, z] = findFree(c[0], c[1]);
    player.x = x; player.z = z; player.vx = player.vz = 0; camY = heightAt(x, z) + EYE; player.yaw = bestYaw(x, z); player.pitch = -0.08; if (mode !== 'walk') toggleMode(); sel.value = ''; sel.blur(); wake();
  });
  { const m = tools.menu('mnuRooms', 'Rooms', { cls: 'bp-rooms' }), go = v => () => { sel.value = v; sel.dispatchEvent(new Event('change')); }; P.rooms.map((q, i) => [q, i]).sort((a, b) => parseInt(a[0].no) - parseInt(b[0].no)).forEach(([q, i]) => m.act('go' + q.no, `<b>${q.no}</b> ${title(q.name)}`, go(String(i)))); m.head('Classroom 102, inside the walls'); views.forEach((v, i) => m.act('goV' + i, v[0], go('v' + i))); }
  // overview labels
  const labels = $('#labels');
  labels.innerHTML = P.rooms.map(r => r.sf < 120 ? `<div class="lab sm" data-no="${r.no}" title="${title(r.name)}"><b>${r.no}</b></div>` : `<div class="lab" data-no="${r.no}"><b>${title(r.name)}</b><span>${r.no} · ${r.sf} sf</span></div>`).join('');
  const labEls = [...labels.children], labOrder = P.rooms.map((_, i) => i).sort((a, b) => P.rooms[b].sf - P.rooms[a].sf);
  // largest rooms first; a label that would cover another shrinks to its number, then steps aside, then waits for the next zoom
  function placeLabels() {
    const put = []; labEls.forEach(el => el.classList.remove('mini'));
    const full = labEls.map(el => { el.hidden = false; return [el.offsetWidth, el.offsetHeight]; });
    labOrder.forEach(i => {
      const el = labEls[i], r = P.rooms[i]; tmp.set(r.c[0], 1, r.c[1]).project(camera); if (tmp.z > 1) { el.hidden = true; return; }
      const x = (tmp.x + 1) / 2 * innerWidth, y = (1 - tmp.y) / 2 * innerHeight, free = (w, h, dx, dy) => !put.some(q => Math.abs(q[0] - x - dx) < (q[2] + w) / 2 + 2 && Math.abs(q[1] - y - dy) < (q[3] + h) / 2 + 2);
      let [w, h] = full[i], at = free(w, h, 0, 0) ? [0, 0] : null;
      if (!at) { w = 12 + r.no.length * 8; h = 20; el.classList.add('mini'); at = [[0, 0], [0, -14], [0, 14], [-18, 0], [18, 0]].find(o => free(w, h, o[0], o[1])); }
      if (!at) { el.hidden = true; return; } put.push([x + at[0], y + at[1], w, h]); el.style.transform = `translate(-50%,-50%) translate(${x + at[0]}px,${y + at[1]}px)`;
    });
  }
  const modeBtn = $('#mode');
  function toggleMode() {
    props.drop(); props.release(); props.hover = null; props.armed = null;
    if (mode === 'walk' && tour.on) endTour();
    mode = mode === 'walk' ? 'orbit' : 'walk';
    modeBtn.textContent = mode === 'walk' ? 'Overview' : 'Walk inside'; tools.shut();
    ceilGroup.visible = C.street.visible = mode === 'walk'; labels.hidden = mode === 'walk' || labelsOff;
    document.body.classList.toggle('orbiting', mode === 'orbit');
    modeBtn.blur(); fly.vx = fly.vy = fly.vz = 0; fly.fast = false; fly.to = null; player.vx = player.vz = 0;
    if (mode === 'orbit' && !fly.seen) { fly.seen = true; Object.assign(fly, flyHome()); flashToast(document.body.classList.contains('touch-ui') ? 'Fly with the left thumbstick, drag to look, hold Up or Down' : gpConnected ? 'Fly with the left stick, look with the right, triggers go up and down' : 'W A S D to fly, Space up, Shift down. Click to look, Esc to stop', 7000); }   // frame the whole building on first open
    if (mode === 'orbit' && document.pointerLockElement) document.exitPointerLock();
    canvas.classList.remove('door-hover'); doorCue.hidden = true;
    updateShadows();
  }
  modeBtn.addEventListener('click', toggleMode);
  // overview only: hide or show the room labels
  let labelsOff = false;
  const MV = tools.menu('mnuView', 'View');
  MV.act('tglWhole', 'See the whole building', () => { if (mode === 'walk') toggleMode(); fly.vx = fly.vy = fly.vz = 0; fly.to = { t: 0, a: { x: fly.x, y: fly.y, z: fly.z, yaw: wrapA(fly.yaw), pitch: fly.pitch }, b: flyHome() }; wake(); });
  { const b = MV.flip('tglLabels', 'Room names in overview', true, on => { labelsOff = !on; labels.hidden = mode === 'walk' || labelsOff; b.set(on); wake(); }); const m = MV.flip('tglMap', 'Floor plan', !document.body.classList.contains('touch-ui'), on => { document.body.classList.toggle('no-map', !on); $('#mapbox').classList.toggle('collapsed', !on); m.set(on); if (on) { drawBase(); mapKey = ''; drawMap(); } wake(); }); }

  // ---------- resize ----------
  function resize() { const w = innerWidth, h = innerHeight; stage.setSize(w, h); camera.aspect = w / h; camera.updateProjectionMatrix(); drawBase(); mapKey = ''; updateOrientation(); wake(); }
  addEventListener('resize', resize); resize();

  // ---------- time of day and lamps ----------
  const relight = async (o = {}) => { rad.set(o); let cv = null; const first = !window.__stats; await rad.apply((t, lamps) => { if (stage.post) stage.post.hold(); cv = ceilGroup.visible; ceilGroup.visible = true; stage.world(t, lamps); (C.skyViews || []).forEach(m => m.color.copy(m.userData.c).multiplyScalar(t.stars ? 0.012 : t.sun ? 0.62 : 1.15)); }).catch(e => { if (first) throw e; flashToast('That light did not load. Check the connection and try again', 3600); }); if (cv === null) return; ceilGroup.visible = cv; updateShadows(); wake(1600); };

  rad.init(C.light); rad.attach(scene); await relight(); window.__stats = { ...C.stats };

  // ---------- presentation toggles: empty room (nothing that is not fastened to a wall) and no centre tables ----------
  { const st = { free: false, tables: false, chairs: false, teacher: false }, tagged = [];   // true = taken away
    scene.traverse(o => { if (o.userData.tags && o.isMesh) tagged.push(o); });
    root.children.forEach(o => { if (o.userData.tags && !o.isMesh) tagged.push(o); });
    const off = tags => tags.includes('teacher') ? st.teacher : tags.some(t => st[t]);   // people can stand in an empty room too
    const apply = () => {
      tagged.forEach(o => { o.visible = !off(o.userData.tags); });
      const left = tagRects.filter(t => !off(t.tags)); coll2.fill(0); left.forEach(t => markInto(coll2, ...t.r)); props.setFurniture(left.map(t => t.r)); props.setOff(off); props.check();
      if (typeof player !== 'undefined' && blocked(player.x, player.z)) { const f = findFree(player.x, player.z); if (f) { player.x = f[0]; player.z = f[1]; } }
      bT.set(!st.tables && !st.free); bC.set(!st.chairs && !st.free); bP.set(!st.teacher); bF.set(st.free);
      updateShadows(); relight({ variant: st.free ? 2 : st.tables ? 1 : 0 });
    };
    const flip = k => on => { if (st.free && k !== 'teacher') { st.free = false; st.tables = st.chairs = true; } st[k] = !on; apply(); };
    const F = tools.menu('mnuFurniture', 'Furniture');
    F.head('Show'); const bT = F.flip('tglTables', 'Folding tables', true, flip('tables')), bC = F.flip('tglChairs', 'Chairs', true, flip('chairs')), bF = F.flip('tglFree', 'Empty rooms', false, on => { st.free = on; if (!on) st.tables = st.chairs = false; apply(); }); bF.title = 'Takes away everything that is not fastened to a wall';
    F.head('Move'); const bS = F.flip('tglSnap', 'Snapping', props.snap, on => { props.snap = on; bS.set(on); flashToast(on ? 'Tables link up and chairs nest when they are close' : 'Snapping is off', 2400); }); bS.title = 'Tables link edge to edge, folded tables and chairs nest';
    F.act('actFold', 'Fold all tables', () => { const n = props.foldAll(1); flashToast(n ? `${n} tables folded` : 'Every table is folded already', 2200); }); F.act('actOpen', 'Open all tables', () => { const n = props.foldAll(0); if (n) flashToast(`${n} tables opened`, 2200); });
    F.act('actUndo', 'Undo the last change', undoLast, 'Z').dataset.stay = 1; F.act('actHome', 'Put everything back', () => { props.restore(); flashToast('Every piece is back in its place', 2200); });
    F.note('Click a table or a chair to move, fold or hide it. Hold Ctrl and click, or drag a box, to select several and move them together.', 'mouse-only');
    // the people: a portrait for each, pressed while they are here
    const M = tools.menu('mnuPeople', 'People', { cls: 'bp-people', fill: () => faces() }), everyone = () => { if (st.teacher) { st.teacher = false; apply(); } }, bP = M.flip('tglTeacher', 'Show people', true, flip('teacher'));
    M.head('Click someone to bring them here'); const grid = document.createElement('div'); grid.className = 'pe-grid'; grid.innerHTML = props.folk.map(c => `<button type="button" data-id="${c.who.id}"><img alt="" src="${people.face(c.who.id)}" width="56" height="56"><span>${c.who.name.replace('Program Director', 'Director')}</span></button>`).join(''); M.panel.append(grid);
    const faces = () => grid.querySelectorAll('button').forEach((b, i) => { const on = props.folk[i].on; b.setAttribute('aria-pressed', on); b.title = `${props.folk[i].who.name}: ${on ? 'here, click to send away' : 'click to bring here'}`; }); grid.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; everyone(); props.bring(b.dataset.id); faces(); if (e.detail) b.blur(); });
    M.act('actClass', 'Seat a class in this room', () => { const r = mode === 'walk' ? roomAt(player.x, player.z) : fly.y < 13 ? roomAt(fly.x, fly.z) : roomAt(...overFloor()); if (!r) return flashToast('Go into a room with chairs first', 2400); everyone(); props.seatClass((x, z) => roomAt(x, z) === r); }); M.act('actAway', 'Everyone leaves', () => { flashToast(props.leaveAll() ? 'Everyone left' : 'Nobody is here', 1800); });
    M.note('Click a chair to seat someone in it. <b>X</b> changes the pose of the person in front of you.', 'mouse-only'); M.note('Tap a chair to seat someone in it. Tap a person to move them or change their pose.', 'touch-only');
    { const m = tools.menu('tglProps', 'Props', { btn: props.btn, panel: props.panel }); void m; props.done = () => tools.shut(); }
    const toggles = { get: k => st[k], set: (k, v) => { st[k] = v; }, apply }, L = tools.menu('mnuLayouts', 'Layouts', { cls: 'bp-layouts', fill: () => lay.draw() }); L.done = () => tools.shut();
    const lay = HT.createLayouts({ props, rooms: P.rooms, roomAt, title, toast: flashToast, menu: L, toggles, here: () => mode === 'walk' ? roomAt(player.x, player.z) : fly.y < 13 ? roomAt(fly.x, fly.z) : null }); window.__lay = lay;
    sponsors = HT.createSponsors({ THREE, stage, props, tools, wake: ms => wake(ms), shadows: updateShadows, toast: (m, ms) => flashToast(m, ms) }); window.__sponsors = sponsors;
    window.__tog = st; window.__applyTog = apply;
    // the presentation: planned steps with their own camera, see present.js
    { let top = false; const roofs = () => { ceilGroup.visible = C.street.visible = mode === 'walk' && !top; updateShadows(); };
      present = HT.createPresent({ stage, props, people, lay, sponsors, tools, wake: ms => wake(ms), top: v => { if (v !== top) { top = v; roofs(); } }, quiet: async f => { muted++; try { return await f(); } finally { muted--; } },
        plain: () => { st.free = st.tables = st.chairs = st.teacher = false; apply(); },
        toWalk: v => { if (tour.on) endTour(); if (document.pointerLockElement) document.exitPointerLock(); dropKeys(); roamGlide = null; canvas.classList.remove('door-hover'); doorCue.hidden = true; $('#hint').classList.add('gone'); statusToastUntil = 0; if (mode !== 'walk') toggleMode(); top = false; roofs(); labels.hidden = true; if (!v) return; const f = blocked(v[0], v[2]) ? findFree(v[0], v[2]) : [v[0], v[2]]; Object.assign(player, { x: f[0], z: f[1], yaw: v[3], pitch: v[4], vx: 0, vz: 0 }); camY = heightAt(...f) + EYE; },
        toFly: v => { top = false; fly.seen = true; if (mode === 'walk') toggleMode(); Object.assign(fly, { x: v[0], y: v[1], z: v[2], yaw: v[3], pitch: v[4], to: null, vx: 0, vy: 0, vz: 0 }); } }); window.__present = present; }
    { const N = { day: 'Day', golden: 'Golden hour', night: 'Night' }, K = Object.keys(N), G = tools.menu('mnuLight', 'Light', { cls: 'bp-light' }); G.head('Time of day'); const time = k => { relight({ time: k }); pT.set(k); }, pT = G.pick(Object.entries(N), 'day', time); pT.id = 'tglTime';
      const lamps = on => { relight({ lamps: on }); bL.set(on); }, bL = G.flip('tglLamps', 'Lights', true, lamps, 'L'); G.note('T changes the time of day.', 'mouse-only');
      nextTime = () => { const k = K[(K.indexOf(rad.time) + 1) % 3]; time(k); flashToast(N[k], 1600); }; flipLamps = () => { lamps(!rad.lamps); flashToast(rad.lamps ? 'Lights on' : 'Lights off', 1600); }; window.__light = { time, lamps, rad, relight }; }
    ['mnuRooms', 'mnuFurniture', 'mnuPeople', 'tglProps', 'mnuLayouts', 'mnuSponsors', 'mnuLight', 'mnuView'].forEach(id => tools.bar.insertBefore($('#' + id), tools.bar.querySelector('.bar-gap')));   // in the order people need them
  }

  // ---------- guided tour: zero-backtrack clockwise walkthrough with smooth easing and auto-opening doors ----------
  const H = Math.PI / 2, PI_ = Math.PI;
  const TOUR = [
    { p: [[112, 15.5]], yaw: H, title: 'Welcome to Home TEC', text: 'You are inside the front entrance. The lobby sits 3 ft above the sidewalk, so there are stairs ahead and a lift on the right.' },
    { p: [[109, 16.2], [102.5, 16.2], [100, 19], [106, 23.5]], title: 'Lobby', views: [
      { yaw: -H, pitch: 0.02, label: 'Upcoming classes', text: 'The board by the door lists the next eight classes, so visitors can see what is coming up and sign up.' },
      { yaw: -0.15, pitch: -0.32, label: 'Stairs and lift', text: 'The entry well drops 3 ft to the sidewalk. Two short stair flights and a lift make the lobby accessible.' } ] },
    { p: [[96, 27], [88, 31]], title: 'Collaborative Room 101', views: [
      { yaw: H, label: 'Main room', text: 'Thirty folding tables with two chairs each face the 100 in. TV on the far wall, with a 55 in. repeater TV mounted high on the center column so rear tables have a clear view.' },
      { yaw: 2.2, pitch: 0.03, label: '75 in. TV and classroom windows', text: 'A second TV hangs between classrooms 104 and 105, beside the two interior windows that look into 104.' },
      { yaw: -0.32, pitch: -0.05, label: 'Waiting area', text: 'Two four-top tables, a couch and the Community Announcements board, with the lift landing kept clear.' } ] },
    { p: [[90, 14]], title: 'Coffee bar', views: [
      { yaw: H, label: 'Mini kitchen', text: 'A coffee bar and mini kitchen on the outside of the storage room wall, next to the east storage door.' },
      { yaw: -2.79, pitch: 0.92, label: 'Original skylight', text: 'Looking up above the counter and lobby: keeping the building\u2019s original skylights brings generous natural daylight deep into the space.' } ] },
    { p: [[87, 18.5], [79.5, 18.5], [79.5, 16.0], [62, 11]], title: 'Storage 107', views: [
      { yaw: -H, pitch: -0.08, label: 'Janitorial station', text: 'A utility tub and floor mop sink by the door, a mop and broom rail, a mop bucket and a shelf of cleaning supplies.' },
      { yaw: 0, pitch: -0.05, label: 'Storage shelving', text: 'Black metal garage shelving runs along the south wall for materials and class supplies. The north wall is kept clear for the class props.' },
      { yaw: 1.75, pitch: 0.35, label: 'Open ceiling', text: 'There is no drop ceiling here: the room is open to the 12 ft deck, with the steel beams, ductwork and LED strip lights exposed. The IT room is walled off at the far end.' } ] },
    { p: [[50, 12.5], [35.2, 12.5], [35.2, 8.2], [34.2, 6.5]], title: 'IT / AV room 107A', views: [
      { yaw: 0.5, pitch: 0.02, label: 'One shared rack', text: 'Internet, Wi-Fi and the players that drive all three collaborative-room TVs share a single rack, fed by a cable tray overhead.' },
      { yaw: H, label: 'Demarc backboard', text: 'The internet provider comes in on a fire-rated plywood backboard, next to the dedicated 20 A circuits for the equipment.' },
      { yaw: -0.38, pitch: -0.16, label: 'Standing desk', text: 'A narrow standing desk with one screen and a mini PC for looking after the system, with a cushioned mat to stand on.' } ] },
    { p: [[35.2, 8.2], [35.2, 14.5], [33.3, 14.5], [33.3, 22.4], [26.8, 22.4], [26.8, 12.2], [17, 12.2]], yaw: 0.35, pitch: 0.05, title: 'Restrooms', text: 'Four single-user restrooms off the north corridor, two of them ADA accessible.' },
    { p: [[3.5, 11.4], [-2.5, 11.4], [-5, 22.5]], title: 'Warming Kitchen 113', views: [
      { yaw: PI_, pitch: -0.12, label: 'Range wall', text: 'A 30 in. gas range with an over-the-range microwave, between base and upper cabinets.' },
      { yaw: -H, label: 'Sink wall', text: 'A double sink and a dishwasher for cleanup after classes and events.' },
      { yaw: H, label: 'Fridge wall', text: 'A counter-depth refrigerator and extra base cabinets along the west wall.' } ] },
    { p: [[-2.5, 11.4], [12.5, 11.4], [12, 17], [12, 24.6]], title: 'Offices 115 and 116', views: [
      { yaw: 1.08, pitch: -0.05, label: 'Program Director', text: 'A walnut desk that faces the door, two chairs for visitors, the goals for 2027 and the golden shovel from the groundbreaking.' },
      { yaw: -1.08, pitch: -0.05, label: 'Operations Manager', text: 'A standing desk under the year planner, with keys, radios, supplies and the daily building checks close at hand.' } ] },
    { p: [[12, 28], [12, 35.7]], title: 'Offices 117 and 118', views: [
      { yaw: 1.08, pitch: -0.05, label: 'Senior Project Manager', text: 'A plan table over flat files, rolled drawings and the build schedule on the wall.' },
      { yaw: -1.08, pitch: -0.05, label: 'Project Manager', text: 'A round table for meeting homeowners, finish samples to touch and a sticky-note board of every open job.' } ] },
    { p: [[12, 39], [12, 46.7]], title: 'Offices 119 and 120', views: [
      { yaw: 1.08, pitch: -0.05, label: 'Project Manager', text: 'The field office: a tool wall and bench, work boots by the door and the punch list over the desk.' },
      { yaw: -1.08, pitch: -0.05, label: 'Intake and Admin Coordinator', text: 'Set up for visitors, with a welcome desk, sign-up forms, leaflets and the class list.' } ] },
    { p: [[12.2, 46], [12.2, 52.5]], title: 'Open Office 121', views: [
      { yaw: PI_, label: 'Volunteer desks', text: 'Two 8 x 8 ft cubicles for volunteers: one for calls and scheduling, one for packing class kits.' },
      { yaw: 0.72, label: 'Thank-you wall', text: 'Snapshots of the volunteers, next to the second exterior exit.' },
      { yaw: -0.72, pitch: -0.08, label: 'Volunteer cubbies', text: 'Cubbies for bags and hard hats, with safety vests ready to grab.' } ] },
    { p: [[18, 52], [21.8, 51.2], [23, 50.1], [27.4, 50], [27.4, 55]], yaw: PI_, title: 'Corridor 106 · exit', text: 'A 48 in. exit door with a panic bar. Lit exit signs throughout the building point to the nearest way out.' },
    { p: [[27.4, 42.6], [52, 42.6], [52, 34]], title: 'Presentation wall & 100 in. TV', views: [
      { yaw: H, label: '100 in. TV', text: 'The big 100 in. screen on the office wall is used for class presentations to the whole collaborative room.' },
      { yaw: 0, pitch: 0.08, label: 'Presentation wall', text: 'The long storage wall is clad in vinyl siding with a working gutter and downspouts. A strip of OSB shows where siding was left off at the gutter.' } ] },
    { p: [[52, 42.6], [42.4, 42.6], [42.4, 48.2], [43.2, 49.5]], title: 'Classroom 105 · electrical', views: [
      { yaw: -1.72, pitch: 0.02, label: 'East wall', text: 'Five practice stations on open studs behind clear acrylic: an outlet, a switch and a light fixture each, wired so you can see inside the boxes.' },
      { yaw: -1.22, pitch: 0.05, label: 'Breaker panel', text: 'Each station has its own labeled breaker. Students shut off their station before they start work.' },
      { yaw: 2.35, pitch: -0.1, label: 'Class table', text: 'Four of the folding tables pushed together into one 4 1/2 x 9 ft table, with a 75 in. TV on the west wall for the lesson part of the class.' } ] },
    { p: [[42.4, 48.2], [42.4, 42.6], [61.5, 42.6], [61.5, 48], [61.5, 55.5]], title: 'Classroom 104 · doors and windows', views: [
      { yaw: -H, label: 'East wall', text: 'Practice windows and doors with full trim. Click or tap the doors to swing them while you practice locks and hinges.' },
      { yaw: PI_, label: 'South wall', text: 'OSB sheets hang on a French cleat between the openings, so they can be lifted off to reach the framing.' },
      { yaw: H, label: 'West wall', text: 'Drywall sheets hang the same way on the west wall, for drywall practice around doors and windows.' },
      { yaw: 0, pitch: 0.05, label: 'North wall', text: 'Two residential double-hung windows look out into the collaborative room.' } ] },
    { p: [[61.5, 48], [61.5, 42.6], [82.3, 42.6], [82.3, 48], [84, 54]], title: 'Workshop 103', views: [
      { yaw: H, label: 'Miter saw station', text: 'The west bench holds the miter saw, with base and upper cabinets for tools.' },
      { yaw: PI_, pitch: -0.25, label: 'Centre benches', text: 'Two centre workbenches and a table saw. The wall units are rolling workbenches that pull out as extra counter space.' },
      { yaw: -H, label: 'East wall', text: 'More rolling benches and cabinets. The room was widened 4 ft to the east to make room for the tools.' } ] },
    { p: [[82.3, 48], [82.3, 42.6], [103.3, 42.6], [103.3, 48], [105, 55.5]], title: 'Classroom 102 · inside the walls', views: [
      { yaw: -H, label: 'East wall', text: 'Framing basics, then every common insulation type: fiberglass, mineral wool, denim, cellulose, spray foam and rigid foam.' },
      { yaw: PI_, label: 'South wall', text: 'What runs through a wall: electrical cable and conduit, PEX and copper water lines, drain and vent pipe, a washer box, HVAC and gas.' },
      { yaw: H, label: 'West wall', text: 'What you find behind old walls: knob-and-tube wiring, plaster and lath, cast iron pipe, leaks, rot, mold and pests. That is the end of the tour — keep exploring with WASD, touch controls, or a game controller.' } ] },
  ];
  const tour = { on: false, i: 0, k: 0, v: 0, phase: 'move', t: 0, paused: false, legDist: 0, legTotal: 1 };
  const viewsOf = s => s.views || [{ yaw: s.yaw, pitch: s.pitch, text: s.text }];
  const tc = document.createElement('div'); tc.id = 'tourCard'; tc.hidden = true;
  tc.innerHTML = '<div class="tc-top"><span id="tcStep"></span><button id="tcEnd" aria-label="End tour">End tour</button></div><h3 id="tcTitle"></h3><p id="tcText"></p><div class="tc-bar"><i id="tcProg"></i></div><div class="tc-btns"><button id="tcBack">◀ Back</button><button id="tcPause" aria-pressed="false">⏸ Pause</button><button id="tcNext">Next ▶</button></div>';
  document.body.appendChild(tc);
  const STOP_T = 8, VIEW_T = 5;
  const showStop = () => {
    const s = TOUR[tour.i], vs = viewsOf(s), v = vs[tour.v];
    $('#tcStep').textContent = `Stop ${tour.i + 1} of ${TOUR.length}` + (vs.length > 1 ? ` · view ${tour.v + 1} of ${vs.length}` : '');
    $('#tcTitle').textContent = s.title + (v.label ? ' · ' + v.label : '');
    $('#tcText').textContent = v.text;
    $('#tcNext').textContent = (tour.i === TOUR.length - 1 && tour.v === vs.length - 1 && tour.phase === 'stop') ? 'Finish ✓' : 'Next ▶';
    $('#tcBack').disabled = tour.i === 0 && tour.v === 0 && tour.phase === 'stop';
  };
  const legLength = (pts, sx, sz) => { let tot = 0, px = sx, pz = sz; pts.forEach(q => { tot += Math.hypot(q[0] - px, q[1] - pz); px = q[0]; pz = q[1]; }); return Math.max(0.1, tot); };
  const goStop = i => {
    tour.i = Math.max(0, Math.min(TOUR.length - 1, i)); tour.k = 0; tour.v = 0; tour.phase = 'move'; tour.t = 0;
    tour.legDist = 0; tour.legTotal = legLength(TOUR[tour.i].p, player.x, player.z);
    showStop(); wake();
  };
  const snapToStop = (i, vIdx = 0) => {
    tour.i = Math.max(0, Math.min(TOUR.length - 1, i));
    const s = TOUR[tour.i], vs = viewsOf(s), q = s.p[s.p.length - 1], v = vs[Math.max(0, Math.min(vs.length - 1, vIdx))];
    player.x = q[0]; player.z = q[1]; player.vx = player.vz = 0;
    camY = heightAt(q[0], q[1]) + EYE;
    player.yaw = v.yaw; player.pitch = v.pitch || 0;
    tour.k = s.p.length; tour.v = Math.max(0, Math.min(vs.length - 1, vIdx)); tour.phase = 'stop'; tour.t = 0;
    showStop(); wake();
  };
  const nextView = () => { const vs = viewsOf(TOUR[tour.i]); if (tour.v < vs.length - 1) { tour.v++; tour.t = 0; showStop(); wake(); return true; } return false; };
  const startTour = () => {
    props.drop();
    if (mode !== 'walk') toggleMode(); if (document.pointerLockElement) document.exitPointerLock(); dropKeys();
    tour.on = true; tour.paused = false; $('#tcPause').textContent = '⏸ Pause'; $('#tcPause').setAttribute('aria-pressed', 'false'); tc.hidden = false;
    document.body.classList.add('touring'); tourBtn.setAttribute('aria-pressed', 'true'); $('#hint').classList.add('gone');
    canvas.classList.remove('door-hover'); doorCue.hidden = true;
    snapToStop(0, 0);
  };
  const endTour = () => { tour.on = false; tc.hidden = true; document.body.classList.remove('touring'); tourBtn.setAttribute('aria-pressed', 'false'); wake(); };
  const toggleTourPause = () => { tour.paused = !tour.paused; $('#tcPause').textContent = tour.paused ? '▶ Resume' : '⏸ Pause'; $('#tcPause').setAttribute('aria-pressed', tour.paused ? 'true' : 'false'); wake(); };
  const tourNext = () => {
    if (tour.phase === 'move') { snapToStop(tour.i, 0); return; }
    if (nextView()) return;
    if (tour.i >= TOUR.length - 1) return endTour();
    goStop(tour.i + 1);
  };
  const tourBack = () => {
    if (tour.phase === 'move') { snapToStop(Math.max(0, tour.i - 1), viewsOf(TOUR[Math.max(0, tour.i - 1)]).length - 1); return; }
    if (tour.v > 0) { tour.v--; tour.t = 0; showStop(); wake(); return; }
    const pi = Math.max(0, tour.i - 1);
    snapToStop(pi, pi === tour.i ? 0 : viewsOf(TOUR[pi]).length - 1);
  };
  const tourBtn = document.createElement('button'); tourBtn.id = 'tglTour'; tourBtn.textContent = 'Guided tour'; tourBtn.setAttribute('aria-pressed', 'false'); tools.top(tourBtn, $('#mnuRooms'));
  const showBtn = document.createElement('button'); showBtn.id = 'btnPresent'; showBtn.textContent = 'Present'; showBtn.title = 'Classrooms and storage step by step, for a meeting (P)'; tools.top(showBtn, $('#mnuRooms')); showBtn.addEventListener('click', () => { showBtn.blur(); present.start(); });
  tourBtn.addEventListener('click', () => { tools.shut(); tour.on ? endTour() : startTour(); tourBtn.blur(); });
  const menuHudBtn = document.createElement('button'); menuHudBtn.id = 'btnMenu'; menuHudBtn.innerHTML = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 1.6 1.4 7.2h1.9v6.6h3.5V9.6h2.4v4.2h3.5V7.2h1.9z"/></svg>Start menu'; menuHudBtn.title = 'Back to the start menu and its pictures'; tools.top(menuHudBtn, tourBtn);
  $('#tcEnd').addEventListener('click', endTour);
  $('#tcNext').addEventListener('click', e => { e.currentTarget.blur(); tourNext(); });
  $('#tcBack').addEventListener('click', e => { e.currentTarget.blur(); tourBack(); });
  $('#tcPause').addEventListener('click', e => { toggleTourPause(); e.currentTarget.blur(); });

  let menuHideTimer = null, lastMenuPtrX = -1, lastMenuPtrY = -1;
  function closeStartMenu(action) {
    if (!menuOpen) return;
    menuOpen = false;
    startMenuEl.classList.add('leaving');
    startMenuEl.setAttribute('aria-hidden', 'true');
    if (menuHideTimer) clearTimeout(menuHideTimer);
    menuHideTimer = setTimeout(() => { if (!menuOpen) startMenuEl.hidden = true; menuHideTimer = null; }, 380);
    document.body.classList.remove('menu-open'); HT.show.back();
    dropKeys();
    drawBase(); mapKey = ''; drawMap();
    if (hintTimer) { clearTimeout(hintTimer); hintTimer = null; }
    if (action === 'tour') {
      roamGlide = null;
      startTour();
    } else if (action === 'present') { roamGlide = null; present.start();
    } else {
      roamGlide = { t: 0, dur: 0.72, sx: camera.position.x, sz: camera.position.z, syaw: camera.rotation.y, spitch: camera.rotation.x };
      player.x = roamGlide.sx; player.z = roamGlide.sz; player.yaw = roamGlide.syaw; player.pitch = roamGlide.spitch;
      player.vx = player.vz = 0;
      $('#hint').classList.remove('gone');
      hintTimer = setTimeout(() => { $('#hint').classList.add('gone'); hintTimer = null; }, 7500);
      wake(1600);
    }
  }
  function openStartMenu() {
    if (present.on) present.end();
    tools.leave();
    props.drop();
    if (tour.on) endTour();
    if (mode !== 'walk') toggleMode();
    if (document.pointerLockElement) document.exitPointerLock();
    dropKeys();
    roamGlide = null;
    if (hintTimer) { clearTimeout(hintTimer); hintTimer = null; }
    if (menuHideTimer) { clearTimeout(menuHideTimer); menuHideTimer = null; }
    player.x = MENU_POSE.x; player.z = MENU_POSE.z; player.yaw = MENU_POSE.yaw; player.pitch = MENU_POSE.pitch;
    player.vx = player.vz = 0; camY = -3 + EYE;
    menuTiltX = 0; menuTiltY = 0;
    menuOpen = true;
    setMenuIdx(0);
    startMenuEl.hidden = false;
    startMenuEl.removeAttribute('aria-hidden');
    document.body.classList.add('menu-open');
    requestAnimationFrame(() => startMenuEl.classList.remove('leaving'));
    wake(1200);
  }
  menuHudBtn.addEventListener('click', () => { menuHudBtn.blur(); openStartMenu(); });
  menuBtns.forEach((btn, i) => {
    btn.addEventListener('pointermove', e => {
      if (Math.abs(e.clientX - lastMenuPtrX) > 2 || Math.abs(e.clientY - lastMenuPtrY) > 2) {
        lastMenuPtrX = e.clientX; lastMenuPtrY = e.clientY;
        setMenuIdx(i);
      }
    });
    btn.addEventListener('focus', () => setMenuIdx(i));
    btn.addEventListener('click', () => { setMenuIdx(i); pickMenu(i); });
  });

  const wrapA = a => Math.atan2(Math.sin(a), Math.cos(a));
  const tourTick = dt => {
    const s = TOUR[tour.i];
    if (tour.phase === 'move') {
      if (tour.paused) return false;
      // auto-open any closed interior door on approach so the tour never clips through a door the user closed
      for (let i = 0; i < genDoors.length; i++) {
        const d = genDoors[i];
        if (!d.open && !d.isExit && Math.hypot(d.cx - player.x, d.cz - player.z) < 4.8) {
          d.open = true; d.strip.active = false; d.leaf.active = true; wake(1200);
        }
      }
      const q = s.p[tour.k], dx = q[0] - player.x, dz = q[1] - player.z, d = Math.hypot(dx, dz);
      // smooth acceleration out of a stop and deceleration arriving at the next stop
      const rem = Math.max(0, tour.legTotal - tour.legDist);
      const easeIn = Math.min(1, 0.35 + tour.legDist / 3.5);
      const easeOut = Math.min(1, 0.3 + rem / 4.2);
      const st = 7.2 * Math.min(easeIn, easeOut) * dt;
      if (d > 0.05) { const h = Math.atan2(-dx, -dz); player.yaw += wrapA(h - player.yaw) * Math.min(1, dt * 4.5); }
      player.pitch += (-0.04 - player.pitch) * Math.min(1, dt * 3);
      if (d <= st) {
        player.x = q[0]; player.z = q[1]; tour.legDist += d; tour.k++;
        if (tour.k >= s.p.length) { tour.phase = 'stop'; tour.t = 0; showStop(); }
      } else {
        player.x += dx / d * st; player.z += dz / d * st; tour.legDist += st;
      }
      $('#tcProg').style.width = '0%';
      return true;
    } else {
      const vs = viewsOf(s), v = vs[tour.v], T_ = vs.length > 1 ? VIEW_T : STOP_T;
      const dy = wrapA(v.yaw - player.yaw), dp = (v.pitch || 0) - player.pitch;
      const movingCam = Math.abs(dy) > 0.002 || Math.abs(dp) > 0.002;
      if (movingCam) { player.yaw += dy * Math.min(1, dt * 2.2); player.pitch += dp * Math.min(1, dt * 2.2); }
      if (!tour.paused) tour.t += dt;
      $('#tcProg').style.width = Math.min(100, tour.t / T_ * 100) + '%';
      if (!tour.paused && tour.t >= T_ && !nextView() && tour.i < TOUR.length - 1) goStop(tour.i + 1);
      return !tour.paused || movingCam;
    }
  };
  window.__tour = { TOUR, tour, startTour, endTour, goStop, snapToStop, blocked, coll, openStartMenu, closeStartMenu };

  // ---------- main render loop (idle-aware so stationary tabs use near-zero GPU) ----------
  let last = performance.now(), lastRoom = '', ema = 0.016, pr = Math.min(devicePixelRatio, 2), lastAdapt = 0, lastCueCheck = 0, renderedFrames = 0, curTiltX = 0, curTiltY = 0;
  const tmp = new THREE.Vector3();
  const nameRoom = (r, name) => { if (name !== lastRoom) { lastRoom = name; $('#room').textContent = name; $('#roomsf').textContent = r ? `${r.sf} sq ft` : ''; } };
  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(0.1, (now - last) / 1000); last = now;
    const gp = readGamepad(dt);
    let active = now < idleUntil || gp.active || (tour.on && !tour.paused) || !!roamGlide;

    if (menuOpen) {
      const dxT = menuTiltX - curTiltX, dyT = menuTiltY - curTiltY;
      if (Math.abs(dxT) > 0.001 || Math.abs(dyT) > 0.001) {
        curTiltX += dxT * Math.min(1, dt * 5.0);
        curTiltY += dyT * Math.min(1, dt * 5.0);
        active = true;
      } else { curTiltX = menuTiltX; curTiltY = menuTiltY; }
      camera.position.set(MENU_POSE.x, -3 + EYE, MENU_POSE.z);
      camera.rotation.order = 'YXZ';
      camera.rotation.set(MENU_POSE.pitch - curTiltY * 0.015, MENU_POSE.yaw - curTiltX * 0.022, 0);
    } else if (present.live) {
      if (present.frozen) return;   // the last picture stays while a room is set up, then fades into the new one
      if (present.frame(dt, camera)) active = true;
      if (props.any && props.tick(dt, true, false)) active = true;
      labels.hidden = !present.names; if (present.names && active) { camera.updateMatrixWorld(); placeLabels(); }
      const t = $('#toast'), m = now < statusToastUntil ? statusToast : ''; if (t.textContent !== m) { t.textContent = m; t.hidden = !m; }
    } else if (mode === 'walk') {
      if (roamGlide) {
        roamGlide.t = Math.min(roamGlide.dur, roamGlide.t + dt);
        const u = roamGlide.t / roamGlide.dur;
        const e = 1 - Math.pow(1 - u, 3);
        player.x = roamGlide.sx + (ROAM_POSE.x - roamGlide.sx) * e;
        player.z = roamGlide.sz + (ROAM_POSE.z - roamGlide.sz) * e;
        player.yaw = roamGlide.syaw + wrapA(ROAM_POSE.yaw - roamGlide.syaw) * e;
        player.pitch = roamGlide.spitch + (ROAM_POSE.pitch - roamGlide.spitch) * e;
        if (u >= 1) roamGlide = null;
        active = true;
      } else if (tour.on) {
        if (tourTick(dt)) active = true;
      } else {
        let f = gp.f, s = gp.s;
        if (keys.KeyW || keys.ArrowUp) f += 1; if (keys.KeyS || keys.ArrowDown) f -= 1;
        if (keys.KeyD) s += 1; if (keys.KeyA) s -= 1;
        if (keys.ArrowLeft) { player.yaw += 1.8 * dt; active = true; }
        if (keys.ArrowRight) { player.yaw -= 1.8 * dt; active = true; }
        f -= joy.dy; s += joy.dx;
        if (f || s) active = true;
        const fast = keys.ShiftLeft || keys.ShiftRight || touchRun || gp.run;
        const sp = (fast ? 12.65 : 6.9) * dt;
        const l = Math.hypot(f, s); if (l > 1) { f /= l; s /= l; }
        const sx = -Math.sin(player.yaw), sz = -Math.cos(player.yaw);
        // ease into and out of walking instead of starting and stopping dead
        const tx_ = (sx * f - sz * s) * sp / Math.max(dt, 1e-4), tz_ = (sz * f + sx * s) * sp / Math.max(dt, 1e-4), kE = Math.min(1, dt * ((f || s) ? 9 : 12));
        player.vx = (player.vx || 0) + (tx_ - (player.vx || 0)) * kE; player.vz = (player.vz || 0) + (tz_ - (player.vz || 0)) * kE;
        if (Math.abs(player.vx) < 0.01) player.vx = 0; if (Math.abs(player.vz) < 0.01) player.vz = 0;
        if (player.vx || player.vz) active = true;
        const vx = player.vx * dt, vz = player.vz * dt;
        const ok = (x, z) => !blocked(x, z) && Math.abs(heightAt(x, z) - heightAt(player.x, player.z)) <= 0.7 && x < 175 && x > -60 && z > -50 && z < 120;
        if (ok(player.x + vx, player.z)) player.x += vx; else player.vx = 0;
        if (ok(player.x, player.z + vz)) player.z += vz; else player.vz = 0;
      }
      // lift: stand on it for a moment to ride; walk up to it to call it
      const on = inLift(player.x, player.z), still = Math.abs(lift.y - lift.target) < 0.001;
      if (!on) lift.latch = false;
      if (on && still && !lift.latch) { lift.dwell += dt; active = true; if (lift.dwell > 1) { lift.target = lift.y < -1.5 ? 0 : -3; lift.dwell = 0; lift.latch = true; } } else lift.dwell = 0;
      const ph = heightAt(player.x, player.z);
      if (!on && still && Math.hypot(Math.max(LIFT.x0 - player.x, 0, player.x - LIFT.x1), Math.max(LIFT.z0 - player.z, 0, player.z - LIFT.z1)) < 2.2 && Math.abs(ph - lift.y) > 0.5) { lift.target = ph > -1.5 ? 0 : -3; active = true; }
      if (!still) { lift.y += Math.sign(lift.target - lift.y) * Math.min(Math.abs(lift.target - lift.y), 0.8 * dt); active = true; }
      if (props.any && props.tick(dt, true, !still)) active = true;
      liftG.position.y = lift.y; skirt.scale.y = Math.max(0.001, lift.y + 3); skirt.position.y = (lift.y - 3) / 2; gate.visible = lift.y < -0.05;
      const toast = $('#toast');
      const liftMsg = !still ? (lift.target > lift.y ? 'Lift going up to the lobby…' : 'Lift going down to the entrance…') : (on && !lift.latch ? 'Hold still to ride the lift' : '');
      const msg = liftMsg || (now < statusToastUntil ? statusToast : '');
      if (toast.textContent !== msg) { toast.textContent = msg; toast.hidden = !msg; }
      const targetCamY = heightAt(player.x, player.z) + EYE;
      if (Math.abs(targetCamY - camY) > 0.002) { camY += (targetCamY - camY) * Math.min(1, dt * 10); active = true; } else camY = targetCamY;
      camera.position.set(player.x, camY, player.z);
      camera.rotation.order = 'YXZ'; camera.rotation.set(player.pitch, player.yaw, 0);
      const r = roomAt(player.x, player.z); const below = heightAt(player.x, player.z) < -0.2; nameRoom(r, r ? `${title(r.name)} ${r.no}${below && r.no === '100' ? ' · entry' : ''}` : 'Outside at the entrance');
      // door proximity indicator for crosshair (pointer-lock) & mobile Door button
      if (!tour.on && (document.pointerLockElement === canvas || document.body.classList.contains('touch-ui')) && now - lastCueCheck > 90) {
        lastCueCheck = now;
        const crate = props.held ? null : crateAt(0, 0, ctrl || props.adding), hit = crate || props.held ? null : findDoorHit(0, 0, 8.5), lockd = document.pointerLockElement === canvas; if (lockd) props.hover = crate;
        crossEl.classList.toggle('door-near', !!hit || !!crate);
        mDoorBtn.classList.toggle('ready', !!hit || !!crate || !!props.held); { const t = props.held ? 'Put down' : crate ? props.adding ? 'Select' : (props.grabs(crate) ? 'Carry' : 'Options') : 'Door'; if (mDoorBtn.textContent !== t) mDoorBtn.textContent = t; }
        if (document.pointerLockElement === canvas) {
          doorCue.textContent = crate ? ctrl || props.adding ? `${crate.p.name}: ${document.body.classList.contains('pad') ? 'A' : 'click'} to ${props.isChosen(crate) ? 'take it out' : 'select it'}` : props.isChosen(crate) ? 'Click to carry all of them' : crate === props.desk ? `${crate.p.name}: ${document.body.classList.contains('pad') ? 'A' : 'click'} to seat her` : crate.kind === 'table' || crate.who || (crate.kind === 'chair' && !crate.nest) ? `${crate.p.name}: ${document.body.classList.contains('pad') ? 'A' : 'click'} for options, X to ${crate.who || crate.sitter ? 'change the pose' : crate.kind === 'chair' ? 'seat someone' : crate.f ? 'unfold' : 'fold'}` : `${crate.p.name}: ${document.body.classList.contains('pad') ? 'A' : 'click'} to ${props.grabs(crate) ? 'carry' : 'move or hide'}` : hit ? (hit.d.open ? 'Click or press E to close' : 'Click or press E to open') : '';
          doorCue.hidden = !hit && !crate;
        }
      }
    } else {
      { const t = $('#toast'), m = now < statusToastUntil ? statusToast : ''; if (t.textContent !== m) { t.textContent = m; t.hidden = !m; } }
      // free flight: forward is level whichever way you look, Space and Shift go straight up and down
      const on = (a, b) => (keys[a] ? 1 : 0) - (keys[b] ? 1 : 0), clampF = v => Math.max(-1, Math.min(1, v));
      if (keys.ArrowLeft || keys.ArrowRight) { fly.to = null; fly.yaw += on('ArrowLeft', 'ArrowRight') * 1.8 * dt; active = true; }
      let f = clampF(gp.f + on('KeyW', 'KeyS') + on('ArrowUp', 'ArrowDown') - joy.dy), s = clampF(gp.s + on('KeyD', 'KeyA') + joy.dx), u = clampF(gp.u + (keys.Space ? 1 : 0) - (keys.ShiftLeft || keys.ShiftRight ? 1 : 0));
      if (!keys.KeyW) fly.fast = false;
      const l = Math.hypot(f, s), sp = flyScale() * (fly.fast || touchRun || gp.run ? 2 : 1); if (l > 1) { f /= l; s /= l; }
      if (f || s || u) { active = true; fly.to = null; if (props.asked) props.shut(); }
      if (fly.to) { const q = fly.to; q.t = Math.min(1, q.t + dt / 1.1); const e = q.t * q.t * (3 - 2 * q.t); for (const k in q.b) fly[k] = q.a[k] + (q.b[k] - q.a[k]) * e; active = true; if (q.t >= 1) fly.to = null; }
      else {
        const c = Math.cos(fly.yaw), n = Math.sin(fly.yaw), kE = 1 - Math.exp(-dt * 9);
        fly.vx += ((c * s - n * f) * sp - fly.vx) * kE; fly.vz += ((-n * s - c * f) * sp - fly.vz) * kE; fly.vy += (u * sp * 0.75 - fly.vy) * kE;
        if (Math.hypot(fly.vx, fly.vy, fly.vz) < 0.03) fly.vx = fly.vy = fly.vz = 0; else active = true;
        fly.x = Math.max(-70, Math.min(185, fly.x + fly.vx * dt)); fly.z = Math.max(-80, Math.min(190, fly.z + fly.vz * dt)); fly.y = Math.max(FLY_LOW, Math.min(215, fly.y + fly.vy * dt));
      }
      camera.position.set(fly.x, fly.y, fly.z); camera.rotation.order = 'YXZ'; camera.rotation.set(fly.pitch, fly.yaw, 0);
      const locked = document.pointerLockElement === canvas;
      if (props.sliding && locked) {   // with the mouse held to look, a crate follows the centre dot while the button is down
        const a = fly.from; if (props.sliding.moved || Math.abs(fly.yaw - a[3]) + Math.abs(fly.pitch - a[4]) > 0.02 || Math.hypot(fly.x - a[0], fly.y - a[1], fly.z - a[2]) > 0.3) { camera.updateMatrixWorld(); if (active) props.slideTo(0, 0, false); } }
      else if (locked && now - lastCueCheck > 90) { lastCueCheck = now; const c = crateAt(0, 0, ctrl || props.adding); props.hover = c; crossEl.classList.toggle('door-near', !!c); doorCue.textContent = c ? props.cue(c, mode) : ''; doorCue.hidden = !c; }
      const r = fly.y < 13 ? roomAt(fly.x, fly.z) : null; nameRoom(r, r ? `${title(r.name)} ${r.no}` : 'Overview');
      labels.hidden = labelsOff || fly.y < 10;   // below the wall tops the labels would only float on the walls; the corner tag names the room
      if (active) {
        camera.updateMatrixWorld();
        placeLabels();
      }
    }

    // animate doors & keep rendering only while any door is still swinging
    restDoors.forEach(d => { const t = d.open ? 1.5 : 0; if (Math.abs(t - d.ang) > 0.002) { d.ang += (t - d.ang) * Math.min(1, dt * 6); d.pivot.rotation.y = d.ux * d.ang; active = true; } });
    genDoors.forEach(d => { const t = d.open ? 1 : 0; if (Math.abs(t - d.ang) > 0.002) { d.ang += (t - d.ang) * Math.min(1, dt * 6); d.pivot.rotation.y = d.thO * 0.985 * d.ang; active = true; } });
    swingDoors.forEach(d => { const t = d.open ? 1.5 : 0; if (Math.abs(t - d.ang) > 0.002) { d.ang += (t - d.ang) * Math.min(1, dt * 6); d.pivot.rotation.y = d.base + (d.hingeLeft ? -1 : 1) * d.ang; active = true; } });

    if (!menuOpen && props.frame(dt, camera.position)) active = true; sponsors.tick();
    stage.walking = mode === 'walk' && !present.over; if (stage.eye(dt, !stage.walking)) active = true;
    if ((!active || menuOpen) && renderedFrames > 2) return;   // the pictures cover the building while the menu is open
    renderedFrames++;
    // adaptive resolution: drop the render scale a notch if frames run slow, restore it when there is headroom
    { ema = ema * 0.92 + dt * 0.08; if (now - lastAdapt > 1500) { const full = Math.min(devicePixelRatio, 2);
        // on a slow computer the costliest effects go first: mirrored floors, then light shafts, then contact shading
        const drop = ema > 0.03 && pr <= 1 && (stage.rad && stage.floorView && !stage.touch ? () => { stage.floorView = false; } : stage.post && stage.rad && stage.post.shafts ? () => { stage.post.shafts = false; } : stage.post && stage.post.ao ? () => { stage.post.ao = false; } : null);
        if (drop) { drop(); ema = 0.016; lastAdapt = now; }
        else if (ema > 0.027 && pr > 1) { pr = Math.max(1, pr - 0.25); renderer.setPixelRatio(pr); stage.setSize(innerWidth, innerHeight); lastAdapt = now; }
        else if (ema < 0.015 && pr < full) { pr = Math.min(full, pr + 0.25); renderer.setPixelRatio(pr); stage.setSize(innerWidth, innerHeight); lastAdapt = now; } } }
    stage.render(); drawMap();
    if (window.__stats) { window.__stats.drawCalls = stage.post ? stage.post.calls : renderer.info.render.calls; window.__stats.triangles = stage.post ? stage.post.tris : renderer.info.render.triangles; }
  }
  requestAnimationFrame(frame);
  $('#loading').hidden = true; document.body.classList.remove('opening'); HT.show.start(); menuIdx = Math.max(0, menuBtns.findIndex(b => b.classList.contains('selected')));
  window.__ready = true;
  { const w = HT.boot.ready(); if (w && !HT.film.isOpen) closeStartMenu(w); }   // chosen while the building was still on its way
  // what the first look did without: full-size colours and relief, then the light that moving a table asks for
  (async () => { const l = [...C.late], go = async () => { for (let f; (f = l.shift());) { await f().catch(() => {}); wake(200); await new Promise(r => setTimeout(r, 30)); } }; await Promise.all([go(), go(), go()]); window.__full = true; await files.warm(['lm_20', 'lm_21', 'lm_22']); })();
  window.__p = player; window.__fly = fly; window.__stage = stage; window.__doors = genDoors; window.__allDoors = { gen: genDoors, rest: restDoors, swing: swingDoors };
}).catch(e => { console.error(e); fail('Something went wrong while opening the building. Please reload the page, or try a recent version of Chrome, Edge or Firefox.'); });
}