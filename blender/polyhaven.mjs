// Downloads the free (CC0) materials and models the building uses from polyhaven.com into blender/cache.  node polyhaven.mjs   or, for others:  node polyhaven.mjs tex|model 1k id id…
import fs from 'node:fs'; import path from 'node:path';
if (process.argv.length < 3) {   // everything named in 2_textures.py and scans.py
  const { execFileSync } = await import('node:child_process'), rd = f => fs.readFileSync(path.join(import.meta.dirname, f), 'utf8'), uniq = a => [...new Set(a)], tex = uniq([...rd('2_textures.py').matchAll(/(?:scan|strips)\('\w+', '(\w+)'/g)].map(m => m[1])), mod = uniq([...rd('scans.py').matchAll(/'\w+': \('(\w+)'/g)].map(m => m[1]));
  for (const [k, l] of [['tex', tex], ['model', mod]]) execFileSync(process.execPath, [import.meta.filename, k, '1k', ...l], { stdio: 'inherit' }); process.exit(); }
const [kind, res, ...ids] = process.argv.slice(2), cache = path.join(process.env.CACHE || path.join(import.meta.dirname, 'cache'), kind); fs.mkdirSync(cache, { recursive: true });
const get = async (u, f) => { if (fs.existsSync(f)) return; fs.mkdirSync(path.dirname(f), { recursive: true }); const r = await fetch(u); if (!r.ok) throw new Error(r.status + ' ' + u); fs.writeFileSync(f, Buffer.from(await r.arrayBuffer())); };
const one = async id => { try { const j = await (await fetch('https://api.polyhaven.com/files/' + id)).json();
  if (kind === 'sky') await get(j.hdri[res].hdr.url, path.join(cache, id + '.hdr'));
  else if (kind === 'tex') { const pick = (...n) => n.map(k => j[k]?.[res]?.jpg).find(Boolean); for (const [n, f] of [['diff', pick('Diffuse', 'diff', 'Color')], ['nor', pick('nor_gl')], ['arm', pick('arm')], ['rough', pick('Rough', 'rough')]]) if (f && !(n === 'rough' && pick('arm'))) await get(f.url, path.join(cache, id, n + '.jpg')); }
  else { const b = j.blend[res].blend, d = path.join(cache, id); await get(b.url, path.join(d, id + '.blend')); for (const [k, v] of Object.entries(b.include || {})) await get(v.url, path.join(d, k)); } }
  catch (e) { console.log('FAILED', id, e.message); } };
const q = [...ids]; await Promise.all(Array.from({ length: 8 }, async () => { while (q.length) await one(q.shift()); }));
