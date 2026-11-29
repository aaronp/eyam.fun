/** The wizard's Write: what it would create, replace and leave alone, then one save. */
import { ApiError, type Api, type SaveFile } from '../edit/api.ts';

/** `hides`: leftover `x.md` files that the reader would serve instead of a new `x/index.md`. */
export interface WritePlan { files: SaveFile[]; create: string[]; replace: string[]; leftover: string[]; hides: string[] }

/**
 * `edits` rebuild a file from the text read with its sha (null when it doesn't exist yet), so a file edited since
 * the Studio opened (paper.md, say) is changed, not reverted.
 */
export async function planWrite(
  files: Record<string, string>,
  api: Pick<Api, 'file' | 'pages'>,
  edits: Record<string, (base: string | null) => string> = {},
): Promise<WritePlan> {
  const [current, pages] = await Promise.all([
    Promise.all(Object.keys(files).map((path) => api.file(path).catch((e: unknown) => {
      if (e instanceof ApiError && e.status === 404) return null;
      throw e;
    }))),
    api.pages(),
  ]);
  const list = Object.entries(files).map(([path, text], i): SaveFile => {
    const cur = current[i]!;
    const edit = edits[path];
    return { path, text: edit ? edit(cur?.text ?? null) : text, baseSha: cur?.sha ?? null };
  });
  const leftover = pages.filter((p) => !Object.hasOwn(files, p));
  return {
    files: list,
    create: list.filter((f) => f.baseSha === null).map((f) => f.path),
    replace: list.filter((f) => f.baseSha !== null).map((f) => f.path),
    leftover,
    hides: leftover.filter((p) => Object.hasOwn(files, `${p.slice(0, -3)}/index.md`)),
  };
}

/** A shell line removing the leftover files from the local content folder; '' when there are none. */
export const gitRm = (leftover: readonly string[]): string =>
  leftover.length ? `git rm ${leftover.map((p) => `'public/content/${p.replaceAll("'", "'\\''")}'`).join(' ')}` : '';

/** One save with every file: the server checks them all before writing any. */
export async function doWrite(plan: WritePlan, api: Pick<Api, 'save'>): Promise<void> {
  await api.save(plan.files);
}

/** A Write or plan error as the Studio shows it: with the file and the right needed. */
export function writeError(e: unknown): string {
  if (!(e instanceof ApiError)) return e instanceof Error ? e.message : String(e);
  const b = (e.body ?? {}) as { path?: string; need?: string };
  if (e.status === 401) return 'Signed out: sign in again.';
  if (e.status === 409) return `${b.path ?? 'A file'} changed meanwhile. Write again to replace it.`;
  return `${e.message}${b.path ? `: ${b.path}` : ''}${b.need ? ` (needs ${b.need} rights)` : ''}`;
}
