// Bundles src/ into the standalone index.html: every <script src="..."> is inlined, so the page opens offline with a double-click.
// Usage: node build.mjs
import { readFileSync, writeFileSync } from 'node:fs';
const src = new URL('./src/', import.meta.url), page = 'DIY-Center-Walkthrough.html';
const html = readFileSync(new URL(page, src), 'utf8').replace(/<script src="([^"]+)"><\/script>/g, (_, file) =>
  `<script>/* ${file} */\n${readFileSync(new URL(file, src), 'utf8').replace(/<\/script/gi, '<\\/script').trimEnd()}\n</script>`);
if (/<script src=/.test(html)) throw new Error('a script was left out of the bundle');
writeFileSync(new URL('./index.html', import.meta.url), html);
console.log(`index.html  ${(html.length / 1024).toFixed(0)} kB`);
