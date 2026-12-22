// Opens a page in a hidden browser that can read the project and write files back to the work folder.
import { spawn } from 'node:child_process'; import fs from 'node:fs'; import http from 'node:http'; import path from 'node:path';
export const root = path.resolve(import.meta.dirname, '..'), work = process.env.WORK || path.join(root, 'blender/work');
fs.mkdirSync(work, { recursive: true });
export const sleep = ms => new Promise(r => setTimeout(r, ms));
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.png': 'image/png', '.webp': 'image/webp' };
export const browser = async run => {
  const srv = http.createServer((q, r) => { const u = new URL(q.url, 'http://x'); if (q.method === 'POST') { const b = []; q.on('data', d => b.push(d)).on('end', () => { fs.writeFileSync(path.join(work, path.basename(u.pathname)), Buffer.concat(b)); r.end('ok'); }); return; }
    const f = u.pathname.startsWith('/work/') ? path.join(work, path.basename(u.pathname)) : path.join(root, path.normalize(u.pathname)); if (!f.startsWith(root) && !f.startsWith(work) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.statusCode = 404; return r.end(); } r.setHeader('content-type', TYPES[path.extname(f)] || 'application/octet-stream'); fs.createReadStream(f).pipe(r); }).listen(0, '127.0.0.1');
  await new Promise(r => srv.once('listening', r)); const base = `http://127.0.0.1:${srv.address().port}`, prof = fs.mkdtempSync(path.join(work, 'chr-')), port = 9400 + Math.floor(Math.random() * 400);
  const ch = spawn(process.env.CHROME || 'chromium', ['--headless=new', '--no-first-run', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader', ...(process.env.GPUARGS || '--use-angle=vulkan --enable-features=Vulkan --disable-vulkan-surface').split(' '), `--user-data-dir=${prof}`, `--remote-debugging-port=${port}`, 'about:blank'], { stdio: 'ignore' });
  let tabs = []; for (let i = 0; i < 60 && !tabs.length; i++) { await sleep(200); try { tabs = await (await fetch(`http://127.0.0.1:${port}/json`)).json(); } catch {} }
  const ws = new WebSocket(tabs.find(t => t.type === 'page').webSocketDebuggerUrl); await new Promise(r => { ws.onopen = r; }); let id = 0; const wait = new Map();
  ws.onmessage = m => { const d = JSON.parse(m.data); if (d.method === 'Runtime.exceptionThrown') console.log('page:', d.params.exceptionDetails.exception?.description); wait.get(d.id)?.(d); wait.delete(d.id); };
  const send = (method, params = {}) => new Promise(r => { wait.set(++id, r); ws.send(JSON.stringify({ id, method, params })); });
  const ev = async e => { const r = await send('Runtime.evaluate', { expression: e, awaitPromise: true, returnByValue: true }); if (r.result?.exceptionDetails) throw new Error(r.result.exceptionDetails.exception?.description || 'page error'); return r.result?.result?.value; };
  await send('Runtime.enable');
  try { await run({ send, ev, base }); } finally { ws.close(); ch.kill(); await sleep(300); fs.rmSync(prof, { recursive: true, force: true }); srv.close(); }
};
