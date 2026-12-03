import { build } from 'esbuild';
import { readFile, writeFile } from 'node:fs/promises';

const result = await build({
  entryPoints: ['src/app.js'],
  bundle: true,
  minify: true,
  format: 'iife',
  platform: 'browser',
  target: ['es2020'],
  legalComments: 'inline',
  write: false
});
const [template, css] = await Promise.all([
  readFile('src/template.html', 'utf8'),
  readFile('src/style.css', 'utf8')
]);
const js = result.outputFiles[0].text;
const html = template
  .replace('/* INLINE_STYLE */', () => css)
  .replace('/* INLINE_APP */', () => js);
await writeFile('index.html', html);
console.log(`Built self-contained index.html (${(Buffer.byteLength(html) / 1024).toFixed(0)} KB)`);
