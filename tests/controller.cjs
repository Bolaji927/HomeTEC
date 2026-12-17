// Run with Node and Playwright. Only frame timing, gamepad input and GPU draws are mocked.
const { chromium } = require('playwright');
const fs = require('node:fs');
const path = require('node:path');

async function test() {
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH,
    args: ['--enable-unsafe-swiftshader'],
  });
  try {
    const page = await browser.newPage();
    const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
    await page.route('http://localhost/index.html', route => route.fulfill({
      contentType: 'text/html',
      body: html.replace('renderer.render(scene, camera); drawMap();', 'camera.updateMatrixWorld();'),
    }));
    await page.addInitScript(() => {
      const schedule = window.requestAnimationFrame.bind(window);
      window.requestAnimationFrame = fn => {
        if (fn.name === 'frame') window.advanceFrame = fn;
        else return schedule(fn);
      };
      window.pad = {
        index: 0, id: 'Xbox', mapping: 'standard', connected: true,
        axes: [0, 0, 0, 0],
        buttons: Array.from({length: 17}, () => ({pressed: false, value: 0})),
      };
      navigator.getGamepads = () => [pad];
    });
    await page.goto('http://localhost/index.html');
    await page.waitForFunction(() => window.__ready);
    await page.evaluate(() => {
      let now = performance.now();
      function step(n = 1) {
        while (n--) advanceFrame(now += 1000 / 60);
      }
      function tap(i) {
        pad.buttons[i].pressed = true;
        step();
        pad.buttons[i].pressed = false;
        step();
      }
      function check(ok, name) {
        if (!ok) throw Error(name + ' ' + JSON.stringify(__p));
      }
      step();
      tap(15);
      check(document.querySelector('#startRoamBtn.selected'), 'Select Free Roam');
      tap(0);
      step(50);
      check(!__tour.tour.on && !document.body.classList.contains('menu-open'), 'Start walking');
      function key(code, held) {
        window.dispatchEvent(new KeyboardEvent(held ? 'keydown' : 'keyup', {code}));
      }
      const start = {...__p};
      key('ArrowUp', true);
      key('ArrowLeft', true);
      step(15);
      check(__p.pitch > start.pitch && __p.yaw > start.yaw, 'Look up and left');
      key('ArrowUp', false);
      key('ArrowLeft', false);
      key('ArrowDown', true);
      key('ArrowRight', true);
      step(30);
      check(__p.pitch < start.pitch && __p.yaw < start.yaw, 'Look down and right');
      check(__p.x === start.x && __p.z === start.z, 'Looking does not walk');
      key('ArrowDown', false);
      key('ArrowRight', false);
      key('KeyW', true);
      key('ArrowUp', true);
      step(90);
      check(__p.x < start.x && __p.pitch === 1.3, 'Walk while looking up to limit');
      key('KeyW', false);
      key('ArrowUp', false);
      Object.assign(__p, start);
      const {x, yaw} = __p;
      pad.axes = [.08, .06, .07, .07];
      step(20);
      check(__p.x === x && __p.yaw === yaw, 'Dead zones');
      pad.axes = [0, -1, 0, 0];
      step(300);
      check(__p.x < 103, 'Walk through entrance and up stairs');
      pad.axes = [0, 0, .8, -.5];
      step(10);
      check(__p.yaw < yaw && __p.pitch > 0, 'Look right and up');
      pad.axes.fill(0);
      tap(1);
      check(__p.pitch === 0, 'Level view');
      tap(3);
      check(document.body.classList.contains('orbiting'), 'Overview');
      tap(3);
      for (const connected of [false, true]) {
        pad.connected = connected;
        step();
        check(document.body.classList.contains('pad-ready') === connected, 'Hot plug');
      }
      tap(2);
      check(document.body.classList.contains('menu-open'), 'Return home');
      tap(0);
      check(__tour.tour.on, 'Start tour');
      tap(1);
      check(__tour.tour.paused, 'Pause tour');
      __tour.snapToStop(4);
      __tour.goStop(5);
      const frozen = {...__p};
      step(10);
      check(__p.yaw === frozen.yaw && __p.x === frozen.x, 'Freeze camera during travel');
      tap(1);
      const previousYaw = __p.yaw;
      step();
      check(Math.abs(__p.yaw - previousYaw) <= 1.36/60 && __p.x !== frozen.x, 'Bound tour rotation');
      const picker = document.querySelector('#goto');
      picker.value = PLAN.rooms.findIndex(r => r.no === '101');
      picker.dispatchEvent(new Event('change'));
      step();
      check(__p.x === 84 && __p.z === 34, 'Room 101 viewpoint');
      check(__tour.blocked(30.9, 27), 'Chair collision');
      document.querySelector('#tglTables').click();
      step();
      check(!__tour.blocked(30.9, 27) && __tour.blocked(56, 30), 'Column remains after hiding furniture');
    });
    console.log('Keyboard, controller and Room 101 checks passed');
  } finally {
    await browser.close();
  }
}
test().catch(error => { console.error(error); process.exitCode = 1; });
