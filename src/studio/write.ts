/** The wizard's Write: what it would create, replace and leave alone, then one save. */
import { ApiError, type Api, type SaveFile } from '../edit/api.ts';

export interface WritePlan { files: SaveFile[]; create: string[]; replace: string[]; leftover: string[] }

export async function planWrite(files: Record<string, string>, api: Pick<Api, 'file' | 'pages'>): Promise<WritePlan> {
  const [shas, pages] = await Promise.all([
    Promise.all(Object.keys(files).map((path) => api.file(path).then((r) => r.sha, (e: unknown) => {
      if (e instanceof ApiError && e.status === 404) return null;
      throw e;
    }))),
    api.pages(),
  ]);
  const list = Object.entries(files).map(([path, text], i): SaveFile => ({ path, text, baseSha: shas[i]! }));
  return {
    files: list,
    create: list.filter((f) => f.baseSha === null).map((f) => f.path),
    replace: list.filter((f) => f.baseSha !== null).map((f) => f.path),
    leftover: pages.filter((p) => !Object.hasOwn(files, p)),
  };
}

/** A shell line removing the leftover files from the local content folder; '' when there are none. */
export const gitRm = (leftover: readonly string[]): string =>
  leftover.length ? `git rm ${leftover.map((p) => `'public/content/${p.replaceAll("'", "'\\''")}'`).join(' ')}` : '';

/** One save with every file: the server checks them all before writing any. */
export async function doWrite(plan: WritePlan, api: Pick<Api, 'save'>): Promise<void> {
  await api.save(plan.files);
}
