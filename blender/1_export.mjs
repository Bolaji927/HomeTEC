// Step 1: opens the blueprint (blueprint/index.html) in a hidden browser and writes every part of the building to blender/work for Blender to read.
import { browser, sleep } from './browser.mjs';
await browser(async ({ send, ev, base }) => { await send('Page.navigate', { url: base + '/blueprint/index.html?plain=1&export' }); for (let i = 0; i < 900 && !await ev('!!window.__export').catch(() => 0); i++) await sleep(100); console.log(await ev('window.__export || "export did not finish"')); });
