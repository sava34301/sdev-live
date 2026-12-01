#!/usr/bin/env node
// Bundles tests/*.test.ts with esbuild (so the vendored SDEV code's `?raw`
// imports work in Node) and runs them with node --test.
import * as esbuild from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { rawPlugin, sdevAliasPlugin } from './esbuild-raw.mjs';

const out = path.resolve('node_modules/.cache/sdev-live-tests');
fs.rmSync(out, { recursive: true, force: true });
const entries = fs.readdirSync('tests').filter((f) => f.endsWith('.test.ts')).map((f) => path.join('tests', f));
await esbuild.build({
  entryPoints: entries, bundle: true, platform: 'node', format: 'esm', outdir: out, outExtension: { '.js': '.mjs' },
  plugins: [sdevAliasPlugin(), rawPlugin], packages: 'external', logLevel: 'warning',
});
const files = fs.readdirSync(out).filter((f) => f.endsWith('.mjs')).map((f) => path.join(out, f));
const r = spawnSync(process.execPath, ['--test', ...files], { stdio: 'inherit' });
process.exit(r.status ?? 1);
