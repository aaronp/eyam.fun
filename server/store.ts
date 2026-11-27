// Content stores behind one interface. githubStore uses web APIs only (Workers-safe);
// localStore imports node:fs lazily so the Workers bundle never pulls it in.

export interface Stored { bytes: Uint8Array; sha: string }
export interface Store {
  read(path: string, branch?: string): Promise<Stored | null>;
  commit(files: { path: string; bytes: Uint8Array }[], message: string, branch?: string): Promise<string>;
  hasBranch(branch: string): Promise<boolean>;
  local: boolean;
}
export class StoreConflict extends Error {}

export const text = (s: Stored): string => new TextDecoder().decode(s.bytes);

const hex = (b: ArrayBuffer) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('');

export async function blobSha(bytes: Uint8Array): Promise<string> {
  const head = new TextEncoder().encode(`blob ${bytes.length}\0`);
  const all = new Uint8Array(head.length + bytes.length);
  all.set(head);
  all.set(bytes, head.length);
  return hex(await crypto.subtle.digest('SHA-1', all));
}

function toB64(bytes: Uint8Array): string {
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
}
const fromB64 = (b64: string) => Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));

export function githubStore(o: { repo: string; token: string; branch?: string; fetch?: typeof fetch }): Store {
  const doFetch = o.fetch ?? fetch;
  const def = o.branch ?? 'main';
  const base = `https://api.github.com/repos/${o.repo}`;
  const call = (method: string, path: string, body?: unknown) =>
    doFetch(base + path, {
      method,
      headers: {
        Authorization: `Bearer ${o.token}`,
        'User-Agent': 'eyam-editor',
        Accept: 'application/vnd.github+json',
        ...(body ? { 'Content-Type': 'application/json' } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
    });
  const ok = async (r: Response, what: string) => {
    if (!r.ok) throw new Error(`GitHub ${what} failed: ${r.status}`);
    return (await r.json()) as any;
  };

  return {
    local: false,
    async read(path, branch = def) {
      const r = await call('GET', `/contents/${path.split('/').map(encodeURIComponent).join('/')}?ref=${encodeURIComponent(branch)}`);
      if (r.status === 404) return null;
      const j = await ok(r, 'read');
      return { bytes: fromB64(j.content), sha: j.sha };
    },
    async hasBranch(branch) {
      const r = await call('GET', `/git/ref/heads/${branch}`);
      if (r.status === 404) return false;
      await ok(r, 'ref');
      return true;
    },
    async commit(files, message, branch = def) {
      const head: string = (await ok(await call('GET', `/git/ref/heads/${branch}`), 'ref')).object.sha;
      const baseTree: string = (await ok(await call('GET', `/git/commits/${head}`), 'commit')).tree.sha;
      const tree = [];
      for (const f of files) {
        const { sha } = await ok(await call('POST', '/git/blobs', { content: toB64(f.bytes), encoding: 'base64' }), 'blob');
        tree.push({ path: f.path, mode: '100644', type: 'blob', sha });
      }
      const t = await ok(await call('POST', '/git/trees', { base_tree: baseTree, tree }), 'tree');
      const c = await ok(await call('POST', '/git/commits', { message, tree: t.sha, parents: [head] }), 'commit create');
      const r = await call('PATCH', `/git/refs/heads/${branch}`, { sha: c.sha, force: false });
      if (r.status === 422 || r.status === 409) throw new StoreConflict('branch moved during commit');
      await ok(r, 'ref update');
      return c.sha;
    },
  };
}

export function localStore(dir: string): Store {
  const resolve = async (path: string) => {
    const { resolve: res, sep } = await import('node:path');
    const root = res(dir);
    const full = res(root, path);
    if (!full.startsWith(root + sep)) throw new Error(`path outside store: ${path}`);
    return full;
  };
  return {
    local: true,
    async read(path) {
      const full = await resolve(path);
      const { readFile } = await import('node:fs/promises');
      try {
        const bytes = new Uint8Array(await readFile(full));
        return { bytes, sha: await blobSha(bytes) };
      } catch (e: any) {
        if (e?.code === 'ENOENT' || e?.code === 'EISDIR') return null;
        throw e;
      }
    },
    async hasBranch() { return true; },
    async commit(files) {
      const { mkdir, writeFile } = await import('node:fs/promises');
      const { dirname } = await import('node:path');
      const targets = await Promise.all(files.map((f) => resolve(f.path))); // validate all before writing any
      for (const [i, f] of files.entries()) {
        await mkdir(dirname(targets[i]!), { recursive: true });
        await writeFile(targets[i]!, f.bytes);
      }
      return 'local';
    },
  };
}
