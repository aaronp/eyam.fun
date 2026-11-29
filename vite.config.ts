import { readdirSync } from 'node:fs';
import { sep } from 'node:path';
import { defineConfig, type Plugin } from 'vite';
import { handle } from './server/api.ts';
import { localStore } from './server/local-store.ts';

// Dev only: serve /api from the same handlers as the Pages Function, over the local content folder.
function devApi(): Plugin {
  return {
    name: 'dev-api',
    configureServer(server) {
      const store = localStore(process.env.CONTENT_DIR ?? 'public/content');
      const env = { DEV_AUTH: '1', LOCAL: '1', ADMIN_CLAIM: 'role:admin' };
      server.middlewares.use('/api', async (req, res) => {
        try {
          const chunks: Buffer[] = [];
          for await (const c of req) chunks.push(c as Buffer);
          const headers = new Headers();
          for (const [k, v] of Object.entries(req.headers)) if (v !== undefined) headers.set(k, Array.isArray(v) ? v.join(', ') : v);
          const hasBody = req.method !== 'GET' && req.method !== 'HEAD';
          // connect strips the mount prefix from req.url; originalUrl keeps /api
          const url = `http://${req.headers.host ?? 'localhost'}${(req as { originalUrl?: string }).originalUrl ?? req.url}`;
          const r = await handle(new Request(url, { method: req.method, headers, body: hasBody ? Buffer.concat(chunks) : undefined }), env, store);
          res.statusCode = r.status;
          r.headers.forEach((v, k) => res.setHeader(k, v));
          res.end(Buffer.from(await r.arrayBuffer()));
        } catch (e) {
          console.error(e);
          if (!res.headersSent) res.statusCode = 500, res.setHeader('content-type', 'application/json');
          res.end(JSON.stringify({ error: 'server error' }));
        }
      });
    },
  };
}

// The playground's sample pages: every .md under public/content; the module is invalidated when one is added or removed.
function contentList(): Plugin {
  const id = 'virtual:content-list';
  return {
    name: 'content-list',
    configureServer(server) {
      const stale = (f: string) => {
        if (!f.endsWith('.md') || !f.includes(`${sep}public${sep}content${sep}`)) return;
        const m = server.moduleGraph.getModuleById(`\0${id}`);
        if (m) server.moduleGraph.invalidateModule(m);
      };
      server.watcher.on('add', stale).on('unlink', stale);
    },
    resolveId: (s) => (s === id ? `\0${id}` : undefined),
    load(s) {
      if (s !== `\0${id}`) return;
      const list = (readdirSync('public/content', { recursive: true }) as string[])
        .map((p) => p.split(sep).join('/'))
        .filter((p) => p.endsWith('.md'));
      return `export default ${JSON.stringify(list)}`;
    },
  };
}

// Root index.html is the one page; public/ (css/, content/) is copied into dist/ as-is.
export default defineConfig({ base: '/', build: { outDir: 'dist', emptyOutDir: true }, plugins: [devApi(), contentList()] });
