#!/usr/bin/env node
// Copies the sdev.codes typefaces (from @fontsource packages) into
// apps/web/public/fonts/site so phones and the projector need no Google Fonts
// and everything works offline. All families are under the SIL OFL 1.1.
import fs from 'node:fs';
import path from 'node:path';

const out = path.resolve('apps/web/public/fonts/site');
fs.mkdirSync(out, { recursive: true });
const files = [
  ['@fontsource-variable/bricolage-grotesque', 'bricolage-grotesque-latin-wght-normal.woff2'],
  ['@fontsource-variable/bricolage-grotesque', 'bricolage-grotesque-latin-ext-wght-normal.woff2'],
  ...[400, 500, 600, 700, 800].flatMap((w) => [
    ['@fontsource/geist', `geist-latin-${w}-normal.woff2`],
    ['@fontsource/geist', `geist-cyrillic-${w}-normal.woff2`],
  ]),
  ...[400, 500, 600].flatMap((w) => [
    ['@fontsource/geist-mono', `geist-mono-latin-${w}-normal.woff2`],
    ['@fontsource/geist-mono', `geist-mono-cyrillic-${w}-normal.woff2`],
  ]),
  ['@fontsource/instrument-serif', 'instrument-serif-latin-400-italic.woff2'],
  ['@fontsource/pt-serif', 'pt-serif-cyrillic-400-italic.woff2'],
];
for (const [pkg, file] of files) fs.copyFileSync(path.resolve('node_modules', pkg, 'files', file), path.join(out, file));
let lic = '';
for (const pkg of new Set(files.map((f) => f[0]))) {
  const l = path.resolve('node_modules', pkg, 'LICENSE');
  if (fs.existsSync(l)) lic += `==== ${pkg} ====\n${fs.readFileSync(l, 'utf8')}\n`;
}
fs.writeFileSync(path.join(out, 'LICENSES.txt'), lic);
console.log(`${files.length} font files → ${path.relative(process.cwd(), out)}`);
