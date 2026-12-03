import { build } from 'esbuild';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.dirname(fileURLToPath(import.meta.url));
const at = (...parts) => path.join(root, ...parts);

async function bundleScript(entry) {
  const result = await build({
    entryPoints: [entry],
    bundle: true,
    minify: true,
    format: 'iife',
    platform: 'browser',
    target: ['es2020'],
    write: false
  });
  return result.outputFiles[0].text;
}

async function inline(templatePath, replacements, outputPath) {
  let html = await readFile(templatePath, 'utf8');
  for (const [token, value] of Object.entries(replacements)) {
    html = html.replace(token, () => value);
  }
  await writeFile(outputPath, html);
  return html;
}

// 1) 三维版：自包含单文件
await mkdir(at('visual'), { recursive: true });
const visualJs = await bundleScript(at('src', 'app.js'));
await inline(at('src', 'template.html'), {
  '/* INLINE_STYLE */': await readFile(at('src', 'style.css'), 'utf8'),
  '/* INLINE_APP */': visualJs
}, at('visual', 'index.html'));

// 2) 长文版：自包含单文件
const articleJs = await bundleScript(at('src', 'article', 'app.js'));
const articleHtml = await inline(at('src', 'article', 'template.html'), {
  '/*INLINE_STYLE*/': await readFile(at('src', 'article', 'style.css'), 'utf8'),
  '<!--INLINE_CONTENT-->': await readFile(at('src', 'article', 'content.html'), 'utf8'),
  '/*INLINE_SCRIPT*/': articleJs
}, at('index.html'));

console.log(`Built article index.html (${(Buffer.byteLength(articleHtml) / 1024).toFixed(0)} KB)`);
console.log('Built visual/index.html');
