// Dev-only store over a folder (node:fs). Never imported by the Pages Function.
import { mkdir, readdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join, relative, resolve as res, sep } from 'node:path';
import { blobSha, checkExpect, type Store } from './store.ts';

export function localStore(dir: string): Store {
  const resolve = (path: string) => {
    const root = res(dir);
    const full = res(root, path);
    if (!full.startsWith(root + sep)) throw new Error(`path outside store: ${path}`);
    return full;
  };
  const store: Store = {
    local: true,
    async read(path) {
      const full = resolve(path);
      try {
        const bytes = new Uint8Array(await readFile(full));
        return { bytes, sha: await blobSha(bytes) };
      } catch (e: any) {
        if (e?.code === 'ENOENT' || e?.code === 'EISDIR') return null;
        throw e;
      }
    },
    async hasBranch() { return true; },
    async list() {
      const ents = await readdir(res(dir), { recursive: true, withFileTypes: true });
      return ents.filter((e) => e.isFile()).map((e) => relative(res(dir), join(e.parentPath, e.name)).split(sep).join('/')).sort();
    },
    async commit(files, _message, _branch, expect = {}) {
      // ponytail: check-then-write is not atomic; fine for one dev process, a lock file if several ever write.
      await checkExpect(expect, (p) => store.read(p));
      const targets = files.map((f) => resolve(f.path)); // validate all before writing any
      for (const [i, f] of files.entries()) {
        await mkdir(dirname(targets[i]!), { recursive: true });
        await writeFile(targets[i]!, f.bytes);
      }
      return 'local';
    },
  };
  return store;
}
