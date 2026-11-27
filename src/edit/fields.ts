import type { Block } from '../parse.ts';
import { normalizePath, type Section } from '../routes.ts';

/** The panel editor's fields applied to a block: newlines -> spaces, blank -> key removed; other keys and order kept. */
export function blockFromFields(old: Block, fields: Record<string, string>, body: string): Block {
  const meta = { ...old.meta };
  for (const [k, v] of Object.entries(fields)) {
    if (v === (old.meta[k] ?? '')) continue; // untouched (even a present-but-empty key)
    const one = v.replace(/[\r\n]+/g, ' ');
    if (one.trim()) meta[k] = one;
    else delete meta[k];
  }
  return { ...old, meta, body };
}

/** A typed site path -> its new page file (`/a/b` -> `a/b.md`), or null if invalid or the front page. */
export function pagePathToFile(input: string): string | null {
  const p = normalizePath(input.trim());
  return p && p !== '/' ? `${p.slice(1)}.md` : null;
}

/** "Continues on" choices: none, the paper's sections, and the current value. */
export const continueOptions = (sections: readonly Section[], current: string): string[] =>
  [...new Set(['', ...sections.map((s) => s.path), current])];
