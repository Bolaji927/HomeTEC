// Bundles src/ and the building packed by Blender.
//   node build.mjs        index.html: one file with everything in it, opens offline with a double-click
//   node build.mjs web    web/: the same page for a web server. The home screen shows at once, the building comes in packs, and what is not needed to open it follows later or when someone asks for it
// (blender/make.sh rebuilds the building itself)
import { readFileSync, writeFileSync, mkdirSync, rmSync, cpSync, existsSync } from 'node:fs'; import { createHash } from 'node:crypto'; import { brotliCompressSync, gunzipSync, gzipSync, constants as Z } from 'node:zlib';
const here = new URL('./', import.meta.url), src = new URL('./src/', here), page = 'DIY-Center-Walkthrough.html', read = f => readFileSync(new URL(f, src)), mb = n => (n / 1048576).toFixed(1) + ' MB';
const SCRIPT = /<script src="([^"]+)"><\/script>/g, code = f => read(f).toString().replace(/<\/script/gi, '<\\/script').trimEnd(), inline = (_, f) => `<script>/* ${f} */\n${code(f)}\n</script>`;
let html = read(page).toString().replace('data-from="../film/"', 'data-from="film/"');   // the film stays in its own folder beside the page
if (process.argv[2] !== 'web') {
  html = html.replace(SCRIPT, inline); if (/<script src=/.test(html)) throw new Error('a script was left out of the bundle');
  html = html.replace(/<img src="(data\/home\/[^"]+)"/g, (_, f) => `<img src="data:image/avif;base64,${read(f).toString('base64')}"`);   // home screen pictures
  for (const id of ['hometec', 'people']) html = html.replace(`id="${id}">DATA<`, () => `id="${id}">${read(`data/${id}.bin`).toString('base64')}<`);
  writeFileSync(new URL('./index.html', here), html); console.log(`index.html  ${mb(html.length)}`);
} else {
  const out = new URL('./web/', here); rmSync(out, { recursive: true, force: true }); mkdirSync(new URL('./f/', out), { recursive: true });
  const total = { open: 0, later: 0, asked: 0 }, br = (b, q) => brotliCompressSync(b, { params: { [Z.BROTLI_PARAM_QUALITY]: q, [Z.BROTLI_PARAM_LGWIN]: 24, [Z.BROTLI_PARAM_SIZE_HINT]: b.length } });
  // every file carries a print of its contents in its name, so browsers may keep it for good. squeeze: also stored packed, for the web server to send
  const put = (name, b, squeeze = 0) => { const [, stem, ext] = name.match(/^(.*)(\.\w+)$/), f = `f/${stem.replace(/\W+/g, '-')}.${createHash('sha256').update(b).digest('hex').slice(0, 10)}${ext}`, at = x => new URL('./' + f + x, out); writeFileSync(at(''), b); let sent = b.length; if (squeeze) { const p = br(b, squeeze); writeFileSync(at('.br'), p); writeFileSync(at('.gz'), gzipSync(b)); sent = p.length; } return { url: f, size: b.length, sent }; };
  const open = f => { const b = read(`data/${f}.bin`), n = b.readUInt32LE(0), ix = JSON.parse(b.subarray(4, 4 + n)); return { names: Object.keys(ix), get: k => b.subarray(4 + n + ix[k][0], 4 + n + ix[k][0] + ix[k][1]) }; };
  const pack = (name, box, names, as = '') => { const index = {}; let o = 0; for (const k of names) { const l = box.get(k).length; index[as + k] = [o, l]; o += l; } const p = put(name, Buffer.concat(names.map(box.get))); total.open += p.sent; return { ...p, index }; };
  const list = {};
  { // the building: shapes, colours at half size and daylight open it. The full colours, relief (the _n pictures) and what moving a table needs come next; evening sun and the emptied rooms only when asked for
    const box = open('hometec'), half = open('small'), light = k => /^(lm|vol|dir)_/.test(k), first = k => light(k) ? /^\w+_0([012]|_ok)$/.test(k) : k !== 'world' && !/^s\/.*_n$|^atlas_n$/.test(k) && !half.names.includes(k), rest = box.names.filter(k => k !== 'world' && !first(k)), later = [...rest.filter(k => !light(k)), 'lm_20', 'lm_21', 'lm_22'];
    const world = gunzipSync(box.get('world')), w = put('world.bin', world, 9), files = {}; total.open += w.sent; for (const k of rest) { const p = put(k + '.bin', box.get(k)); files[k] = p.url; total[later.includes(k) ? 'later' : 'asked'] += p.sent; }
    list.hometec = { packs: [{ ...w, index: { world: [0, world.length] } }, pack('building.bin', box, box.names.filter(first)), pack('small.bin', half, half.names, 'q/')], files, later, plain: ['world'] }; }
  { // the people: names and portraits first, each figure the first time it is seen
    const box = open('people'), first = k => k === 'people' || /_f$/.test(k), rest = box.names.filter(k => !first(k)), shape = rest.filter(k => /^w\/[^_]+$/.test(k)), files = {}; for (const k of rest) { const z = shape.includes(k), p = put(k + '.bin', z ? gunzipSync(box.get(k)) : box.get(k), z ? 9 : 0); files[k] = p.url; total.asked += p.sent; }
    list.people = { packs: [pack('people.bin', box, box.names.filter(first))], files, plain: shape }; }
  const early = ['js/show.js', 'js/film.js', 'js/boot.js'];   // these run the home screen; everything else waits in one file
  const js = []; html = html.replace(SCRIPT, (m, f) => early.includes(f) ? inline(m, f) : (js.push(f), '')); const app = put('app.js', Buffer.from(js.map(f => `/* ${f} */\n${read(f).toString().trimEnd()}\n`).join(';\n')), 11); total.open += app.sent;
  html = html.replace(/<img src="(data\/home\/[^"]+)"([^>]*)>/g, (_, f, a) => { const p = put(f.replace('data/home/', 'home-'), read(f)), now = / class="on"/.test(a) || /film/.test(f); if (now) total.open += p.sent; else total.asked += p.sent; return `<img src="${p.url}"${a}${now ? '' : ' loading="lazy"'}>`; });
  for (const id of ['hometec', 'people']) html = html.replace(`id="${id}">DATA<`, () => `id="${id}">${JSON.stringify(list[id])}<`);
  html = html.replace('</head>', () => [...list.hometec.packs, ...list.people.packs].map(p => `<link rel="preload" href="${p.url}" as="fetch" crossorigin>\n`).join('') + `<script defer src="${app.url}"></script>\n</head>`);
  writeFileSync(new URL('./index.html', out), html); writeFileSync(new URL('./index.html.br', out), br(Buffer.from(html), 11)); writeFileSync(new URL('./index.html.gz', out), gzipSync(html));
  if (existsSync(new URL('./film', here))) cpSync(new URL('./film', here), new URL('./film', out), { recursive: true });
  console.log(`web/  to open ${mb(total.open)}, soon after ${mb(total.later)}, only when asked for ${mb(total.asked)}`);
}
