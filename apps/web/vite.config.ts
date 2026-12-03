import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'node:path';
import fs from 'node:fs';
import zlib from 'node:zlib';

const root = path.dirname(new URL(import.meta.url).pathname);
const SERVER = process.env.SDEV_LIVE_SERVER ?? 'http://localhost:8787';

/**
 * Writes sw.js after the build with the list of files the projector laptop
 * needs offline (slides, fonts, media), and pre-compresses text assets so the
 * Node server can send .gz files directly.
 */
function offlineAndGzip(): Plugin {
  return {
    name: 'sdev-live-offline',
    apply: 'build',
    writeBundle(opts, bundle) {
      const out = opts.dir!;
      const files = new Set<string>(['/', '/present', '/control', '/index.html']);
      for (const f of Object.keys(bundle)) files.add('/' + f);
      const walk = (dir: string, prefix: string) => {
        for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
          if (e.isDirectory()) walk(path.join(dir, e.name), `${prefix}/${e.name}`);
          else if (!e.name.endsWith('.gz') && e.name !== 'sw.js') files.add(`${prefix}/${e.name}`);
        }
      };
      walk(path.join(root, 'public'), '');
      const version = Date.now().toString(36);
      const tpl = fs.readFileSync(path.join(root, 'src/sw-template.js'), 'utf8');
      fs.writeFileSync(path.join(out, 'sw.js'), tpl.replace('__VERSION__', version).replace('__FILES__', JSON.stringify([...files].sort())));
      const gzip = (dir: string) => {
        for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
          const p = path.join(dir, e.name);
          if (e.isDirectory()) gzip(p);
          else if (/\.(js|css|html|json|svg|vtt|txt)$/.test(e.name)) fs.writeFileSync(`${p}.gz`, zlib.gzipSync(fs.readFileSync(p), { level: 9 }));
        }
      };
      // Cloudflare (Pages or Workers Builds) compresses by itself; the .gz copies are for the Node server.
      if (!process.env.CF_PAGES && !process.env.WORKERS_CI) gzip(out);
    },
  };
}

export default defineConfig({
  root,
  publicDir: path.join(root, 'public'),
  plugins: [react(), offlineAndGzip()],
  resolve: {
    alias: [
      { find: '@content', replacement: path.resolve(root, '../../content') },
      // The vendored SDEV sources use the IDE's '@/…' paths. Online-only
      // modules map to local stubs so nothing leaves the phone.
      { find: '@/integrations/supabase/client', replacement: path.resolve(root, 'src/sdev/stubs/supabase.ts') },
      { find: '@/lib/utils', replacement: path.resolve(root, 'src/sdev/stubs/utils.ts') },
      { find: '@mlc-ai/web-llm', replacement: path.resolve(root, 'src/sdev/stubs/web-llm.ts') },
      { find: /^@\/(.*)$/, replacement: path.resolve(root, '../../vendor/sdev/src') + '/$1' },
    ],
  },
  worker: { format: 'es' },
  build: {
    // Repo-root dist/ — what static hosts such as Cloudflare Pages expect.
    outDir: path.resolve(root, '../../dist'),
    emptyOutDir: true,
    target: 'es2020',
    assetsInlineLimit: 0,
    chunkSizeWarningLimit: 1500,
  },
  server: {
    host: true,
    port: 5173,
    fs: { allow: [path.resolve(root, '../..')] },
    proxy: {
      '/api': SERVER,
      '/ws': { target: SERVER.replace(/^http/, 'ws'), ws: true },
    },
  },
});
