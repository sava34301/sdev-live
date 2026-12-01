#!/usr/bin/env node
// Copies the parts of the SDEV language implementation that SDEV Live runs in
// the browser (lexer, parser, bytecode compiler, interpreter, keyword
// translator) from a checkout of https://github.com/sdev-org/sdev into
// vendor/sdev, keeping the original folder layout so relative imports
// (including `?raw` imports of pure-SDEV stdlib files) keep working.
//
//   node scripts/sync-sdev.mjs ../sdev
import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';

const root = path.resolve(process.argv[2] ?? '../sdev');
if (!fs.existsSync(path.join(root, 'src/lang/core/lexer.ts'))) {
  console.error(`Not an SDEV checkout: ${root}`);
  process.exit(1);
}
const entries = [
  'src/lang/core/lexer.ts',
  'src/lang/core/parser.ts',
  'src/lang/runtime/compiler.ts',
  'src/lang/runtime/bytecode.ts',
  'src/lang/runtime/interpreter.ts',
  'src/lang/tools/translator.ts',
  'src/lang/tools/translator-v2.ts',
  // Same engine as the sdev.codes home page playground (src/components/home/engine.ts):
  'src/lang/stdlib/graphics.ts',
  'src/lang/stdlib/web.ts',
  'src/lang/agent/index.ts',
  'src/lang/hardware/strip.ts',
  'src/lang/hardware/transpile.ts',
  'src/lang/hardware/board-db.ts',
  'src/lang/hardware/simulator.ts',
  'src/lang/runtime/executor.ts',
  'src/lang/runtime/bytecode.ts',
];
// Imports that only the IDE's online features use (cloud AI brain, accounts,
// shared libraries). SDEV Live maps them to local stubs (apps/web/src/sdev/stubs)
// in vite.config.ts, so nothing leaves the phone.
const STUBBED = ['@/integrations/supabase/client', '@/lib/utils', '@mlc-ai/web-llm'];
// Extra files loaded at run time, not through imports.
const ASSETS = [['bin/sdev-seed.wasm', 'apps/web/public/wasm/sdev-seed.wasm']];
const out = path.resolve('vendor/sdev');
const seen = new Set();

function resolve(from, spec) {
  const clean = spec.replace(/\?raw$/, '');
  if (STUBBED.includes(clean) || clean.startsWith('node:')) return null;
  if (!clean.startsWith('.') && !clean.startsWith('@/')) return null;
  const base = clean.startsWith('@/') ? path.join(root, 'src', clean.slice(2)) : path.resolve(path.dirname(from), clean);
  for (const c of [base, `${base}.ts`, `${base}.mjs`, `${base}/index.ts`]) {
    if (fs.existsSync(c) && fs.statSync(c).isFile()) return c;
  }
  throw new Error(`Cannot resolve ${spec} from ${from}`);
}
function walk(file) {
  if (seen.has(file)) return;
  seen.add(file);
  if (!/\.(ts|mjs)$/.test(file)) return;
  const src = fs.readFileSync(file, 'utf8');
  const re = /(?:import|export)\s+(?:type\s+)?[^'"]*?from\s*['"]([^'"]+)['"]|import\(\s*(?:\/\*[^*]*\*\/\s*)?['"]([^'"]+)['"]\s*\)|import\s+['"]([^'"]+)['"]|new URL\(\s*['"](\.[^'"]+)['"]\s*,\s*import\.meta\.url/g;
  for (const m of src.matchAll(re)) {
    const r = resolve(file, m[1] ?? m[2] ?? m[3] ?? m[4]);
    if (r) walk(r);
  }
}
for (const e of entries) walk(path.join(root, e));

fs.rmSync(out, { recursive: true, force: true });
for (const f of seen) {
  const rel = path.relative(root, f);
  fs.mkdirSync(path.join(out, path.dirname(rel)), { recursive: true });
  fs.copyFileSync(f, path.join(out, rel));
}
for (const [from, to] of ASSETS) {
  fs.mkdirSync(path.dirname(path.resolve(to)), { recursive: true });
  fs.copyFileSync(path.join(root, from), path.resolve(to));
}
let commit = 'unknown';
try { commit = execSync('git rev-parse HEAD', { cwd: root }).toString().trim(); } catch { /* not a git checkout */ }
let version = 'unknown';
try { version = JSON.parse(fs.readFileSync(path.join(root, 'release.json'), 'utf8')).version; } catch { /* none */ }
fs.writeFileSync(path.join(out, 'SOURCE.json'), JSON.stringify({
  repository: 'https://github.com/sdev-org/sdev', commit, version, files: [...seen].map(f => path.relative(root, f)).sort(),
}, null, 2) + '\n');
console.log(`Copied ${seen.size} files from sdev ${version} (${commit.slice(0, 7)}) into vendor/sdev`);
