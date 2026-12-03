#!/usr/bin/env node
// Type-checks the web app and the server. Errors inside vendor/ (the SDEV
// sources, which upstream compiles with looser settings) are reported but do
// not fail the check — we never edit vendored files.
import { spawnSync } from 'node:child_process';

let failed = false;
for (const project of ['apps/web/tsconfig.json', 'server/tsconfig.json', 'worker/tsconfig.json']) {
  const r = spawnSync('npx', ['tsc', '-p', project, '--noEmit', '--pretty', 'false'], { encoding: 'utf8' });
  const lines = (r.stdout + r.stderr).split('\n').filter(Boolean);
  const own = lines.filter((l) => /^[^\s]/.test(l) && !l.startsWith('vendor/'));
  const vendor = lines.filter((l) => l.startsWith('vendor/'));
  if (vendor.length) console.log(`${project}: ${vendor.length} upstream diagnostics in vendor/ (ignored)`);
  if (own.length) { failed = true; console.log(lines.filter((l) => !l.startsWith('vendor/')).join('\n')); }
  else console.log(`${project}: ok`);
}
process.exit(failed ? 1 : 0);
