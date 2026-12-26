// Bundles src/ and the building packed by Blender into the standalone index.html, so the page opens offline with a double-click.
// Usage: node build.mjs      (blender/make.sh rebuilds the building itself)
import { readFileSync, writeFileSync } from 'node:fs';
const src = new URL('./src/', import.meta.url), page = 'DIY-Center-Walkthrough.html', data = f => readFileSync(new URL(f, src)).toString('base64');
let html = readFileSync(new URL(page, src), 'utf8').replace(/<script src="([^"]+)"><\/script>/g, (_, file) =>
  `<script>/* ${file} */\n${readFileSync(new URL(file, src), 'utf8').replace(/<\/script/gi, '<\\/script').trimEnd()}\n</script>`);
if (/<script src=/.test(html)) throw new Error('a script was left out of the bundle');
html = html.replace(/<img src="(data\/home\/[^"]+)"/g, (_, f) => `<img src="data:image/avif;base64,${readFileSync(new URL(f, src)).toString('base64')}"`);   // home screen pictures
html = html.replace('data-from="../film/"', 'data-from="film/"');   // the film stays in its own folder beside index.html
for (const id of ['hometec', 'people']) html = html.replace(`id="${id}">DATA<`, () => `id="${id}">${data(`data/${id}.bin`)}<`);
writeFileSync(new URL('./index.html', import.meta.url), html);
console.log(`index.html  ${(html.length / 1048576).toFixed(1)} MB`);
