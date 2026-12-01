// esbuild plugin: resolve Vite-style `?raw` imports as plain text (used by
// tests and tools that load the vendored SDEV code outside of Vite).
import path from 'node:path';
import fs from 'node:fs';
export const rawPlugin = {
  name: 'raw',
  setup(build) {
    build.onResolve({ filter: /\?raw$/ }, (args) => ({
      path: path.resolve(args.resolveDir, args.path.replace(/\?raw$/, '')),
      namespace: 'raw',
    }));
    build.onLoad({ filter: /.*/, namespace: 'raw' }, (args) => ({
      contents: fs.readFileSync(args.path, 'utf8'),
      loader: 'text',
    }));
  },
};

/** esbuild plugin: the same '@/…' and stub aliases as apps/web/vite.config.ts. */
export function sdevAliasPlugin(root = process.cwd()) {
  const stubs = {
    '@/integrations/supabase/client': 'apps/web/src/sdev/stubs/supabase.ts',
    '@/lib/utils': 'apps/web/src/sdev/stubs/utils.ts',
    '@mlc-ai/web-llm': 'apps/web/src/sdev/stubs/web-llm.ts',
  };
  return {
    name: 'sdev-alias',
    setup(build) {
      build.onResolve({ filter: /^(@\/|@mlc-ai\/web-llm$|@content\/)/ }, async (args) => {
        if (stubs[args.path]) return { path: path.resolve(root, stubs[args.path]) };
        const target = args.path.startsWith('@content/')
          ? path.resolve(root, 'content', args.path.slice(9))
          : path.resolve(root, 'vendor/sdev/src', args.path.slice(2));
        const r = await build.resolve('./' + path.basename(target), { resolveDir: path.dirname(target), kind: args.kind });
        return r.errors.length ? { path: target } : { path: r.path };
      });
    },
  };
}
