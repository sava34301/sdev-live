#!/usr/bin/env node
// Imports the deck exported from Claude Slides (one self-contained HTML file)
// into the app, so /present looks exactly like the original:
//   - every <section class="deck-slide"> → apps/web/src/slides/deck.json
//     (inner HTML, title, speaker notes, background colour)
//   - embedded @font-face data → apps/web/public/fonts/*.woff2 + fonts.css
//   - embedded screenshots → apps/web/public/media/*.png
//
//   node scripts/extract-slides.mjs path/to/deck.html
import fs from 'node:fs';
import path from 'node:path';

const src = process.argv[2];
if (!src) { console.error('usage: extract-slides.mjs <deck.html>'); process.exit(1); }
const html = fs.readFileSync(src, 'utf8');
const web = path.resolve('apps/web');
const ids = ['cover', 'problem', 'idea', 'pillars', 'editions', 'numbers', 'code', 'ide', 'dialects',
  'architecture', 'compiler', 'hardware', 'challenges', 'results', 'thanks'];
const imageNames = ['ide', 'dialect-studio', 'docs-reader'];

const decode = (s) => s.replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');

// Fonts
fs.mkdirSync(path.join(web, 'public/fonts'), { recursive: true });
let fontCss = '/* Extracted from the Claude Slides export. Inter Tight and JetBrains Mono are under the SIL OFL 1.1. */\n';
let fi = 0;
for (const m of html.matchAll(/@font-face\s*\{([^}]*)\}/g)) {
  const body = m[1];
  const fam = /font-family:\s*'([^']+)'/.exec(body)?.[1];
  const data = /url\("data:font\/woff2;base64,([^"]+)"\)/.exec(body)?.[1];
  if (!fam || !data) continue;
  const range = /unicode-range:\s*([^;]+);/.exec(body)?.[1] ?? '';
  const subset = range.includes('U+0400') ? 'cyrillic' : 'latin';
  const file = `${fam.toLowerCase().replace(/\s+/g, '-')}-${subset}.woff2`;
  fs.writeFileSync(path.join(web, 'public/fonts', file), Buffer.from(data, 'base64'));
  const weight = /font-weight:\s*([^;]+);/.exec(body)?.[1] ?? '400';
  fontCss += `@font-face {\n  font-family: '${fam}';\n  font-style: normal;\n  font-weight: ${weight};\n  font-display: swap;\n  src: url('/fonts/${file}') format('woff2');\n  unicode-range: ${range};\n}\n`;
  fi++;
}
fs.mkdirSync(path.join(web, 'src/styles'), { recursive: true });
fs.writeFileSync(path.join(web, 'src/styles/fonts.css'), fontCss);

// Motion metadata (backgrounds per slide)
const motion = JSON.parse(/<script type="application\/json" id="deck-motion">([\s\S]*?)<\/script>/.exec(html)[1]);

// Slides
fs.mkdirSync(path.join(web, 'public/media'), { recursive: true });
let img = 0;
const sections = [...html.matchAll(/<section class="deck-slide"([^>]*)>([\s\S]*?)<\/section>/g)];
const slides = sections.map((m, i) => {
  const attrs = m[1];
  const title = decode(/data-label="([^"]*)"/.exec(attrs)?.[1] ?? '');
  const notes = decode(/data-speaker-notes="([^"]*)"/.exec(attrs)?.[1] ?? '');
  // Unwrap the export's scaling wrappers: keep the 1920×1080 slide element.
  let inner = m[2];
  const fit = /<div class="deck-fit"[^>]*>\s*<div class="deck-scaler"[^>]*>([\s\S]*)<\/div>\s*<\/div>\s*$/.exec(inner);
  if (fit) inner = fit[1];
  inner = inner.replace(/src="data:image\/png;base64,([^"]+)"/g, (_, b64) => {
    const name = `${imageNames[img] ?? `image-${img}`}.png`;
    img++;
    fs.writeFileSync(path.join(web, 'public/media', name), Buffer.from(b64, 'base64'));
    return `src="/media/${name}"`;
  });
  return { id: ids[i] ?? `slide-${i + 1}`, index: i, title, notes, bg: motion.slides[i]?.bg ?? '#fafaf7', html: inner.trim() };
});
fs.mkdirSync(path.join(web, 'src/slides'), { recursive: true });
fs.writeFileSync(path.join(web, 'src/slides/deck.json'), JSON.stringify(slides, null, 1) + '\n');
console.log(`${slides.length} slides, ${fi} fonts, ${img} images`);
