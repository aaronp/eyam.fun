/** Pure helpers for <newspaper-shell> page navigation (tested in pages.test.ts). */

export interface PageInfo {
  /** Optional element id; "#<id>" links straight to the page. */ readonly id: string;
  /** Shown in the section navigation. */ readonly name: string;
  /** Reachable by link but left out of the navigation (e.g. an article page). */ readonly navHidden: boolean;
}

/**
 * Which page a location hash points at: "#page-N" (1-based) or "#<page id>". Anything else, including an
 * out-of-range number, shows the first page.
 */
export const pageFromHash = (hash: string, pages: readonly PageInfo[]): number => {
  if (pages.length === 0) throw new Error('<newspaper-shell> needs at least one <news-page>');
  const n = /^#page-(\d+)$/.exec(hash);
  if (n) {
    const i = Number(n[1]) - 1;
    return i >= 0 && i < pages.length ? i : 0;
  }
  const id = hash.replace(/^#/, '');
  const byId = id ? pages.findIndex((p) => p.id === id) : -1;
  return byId >= 0 ? byId : 0;
};

/** The hash that links to page i: its id when it has one, else "#page-N". */
export const hashFor = (pages: readonly PageInfo[], i: number): string => {
  const p = pages[i];
  if (!p) throw new Error(`bug: page ${i} out of range (${pages.length} pages)`);
  return p.id ? `#${p.id}` : `#page-${i + 1}`;
};

/** Indices of the pages listed in the section navigation. */
export const navPages = (pages: readonly PageInfo[]): readonly number[] =>
  pages.flatMap((p, i) => (p.navHidden ? [] : [i]));

/** Previous / next pages for the "continued" links, skipping nav-hidden pages. */
export const neighbours = (pages: readonly PageInfo[], i: number): { readonly prev: number | null; readonly next: number | null } => {
  const listed = navPages(pages);
  const at = listed.indexOf(i);
  if (at === -1) return { prev: null, next: null };
  return { prev: listed[at - 1] ?? null, next: listed[at + 1] ?? null };
};
