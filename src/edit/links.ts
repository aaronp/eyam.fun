import { editBlock, readDoc, writeDoc } from '../doc.ts';
import { anchorOf, slug } from '../render.ts';
import { normalizePath, type Section } from '../routes.ts';

export interface PageRow { site: string; file: string; title: string }
export interface StoryRow { index: number; headline: string; anchor: string; hasId: boolean }

export const sitePathOf = (file: string): string => {
  const p = file.replace(/\.md$/, '').replace(/(^|\/)index$/, '');
  return p ? `/${p}` : '/';
};

/** One row per site path (`x.md` beats `x/index.md`); menu sections first, in menu order, then the rest by path. */
export function pageRows(files: string[], titles: Record<string, string>, sections: readonly Section[]): PageRow[] {
  const bySite = new Map<string, string>();
  for (const f of files) {
    const site = sitePathOf(f);
    const have = bySite.get(site);
    if (!have || (have.endsWith('/index.md') && !f.endsWith('/index.md') && f !== 'index.md')) bySite.set(site, f);
  }
  const row = ([site, file]: [string, string]): PageRow => ({ site, file, title: titles[file] || site });
  const first = sections.map((s) => s.path).filter((p, i, a) => bySite.has(p) && a.indexOf(p) === i);
  const rest = [...bySite.keys()].filter((s) => !first.includes(s)).sort();
  return [...first, ...rest].map((s) => row([s, bySite.get(s)!]));
}

export function filterRows(rows: PageRow[], q: string): PageRow[] {
  const n = q.trim().toLowerCase();
  return rows.filter((r) => r.title.toLowerCase().includes(n) || r.site.toLowerCase().includes(n));
}

export function storiesOf(text: string): StoryRow[] {
  return readDoc(text).blocks.flatMap(({ block: b }, index) =>
    b.type === 'story' ? [{ index, headline: b.meta.headline ?? '', anchor: anchorOf(b), hasId: /^[\w-]+$/.test(b.meta.id ?? '') }] : []);
}

/** Writes an explicit `id:` on the story, unique among the file's other anchors, so a link always finds it. */
export function withStoryId(text: string, index: number): { text: string; id: string } {
  const doc = readDoc(text);
  const b = doc.blocks[index]!.block;
  if (/^[\w-]+$/.test(b.meta.id ?? '')) return { text, id: b.meta.id! };
  const taken = new Set(storiesOf(text).filter((s) => s.index !== index).map((s) => s.anchor));
  const base = slug(b.meta.headline ?? '') || 'story';
  let id = base;
  for (let n = 2; taken.has(id); n++) id = `${base}-${n}`;
  return { text: writeDoc(editBlock(doc, index, { ...b, meta: { ...b.meta, id } })), id };
}

/** Site paths (no `#…`/`?…`) a file links to through `continued:`, teaser `src:` and `/…` Markdown links. */
export function linkTargets(text: string): string[] {
  const out = new Set<string>();
  const add = (url: string) => {
    if (url.startsWith('//') || /^[a-z][a-z0-9+.-]*:/i.test(url)) return;
    const site = normalizePath(url.split(/[#?]/, 1)[0]!.replace(/^(?!\/)/, '/'));
    if (site) out.add(site);
  };
  for (const { block: b } of readDoc(text).blocks) {
    if (b.meta.continued) add(b.meta.continued);
    if (b.type === 'teaser' && b.meta.src) add(b.meta.src);
    for (const m of b.body.matchAll(/\[[^\]]*\]\((\/[^)\s]*)/g)) add(m[1]!);
  }
  return [...out];
}
