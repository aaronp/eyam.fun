import type { LoadedPage, ResolvedBlock } from './load.ts';
import { assignSlots, boxesOf, placements, treePlacements, type LayoutNode, type Placement } from './layout.ts';
import { esc, renderMarkdown, safeImageUrl, safeUrl } from './markdown.ts';
import type { Block } from './parse.ts';
import { withParams } from './routes.ts';

export interface RenderCtx { page: LoadedPage; placement: Placement; href: (path: string) => string; id?: string }
export type BlockRenderer = (b: ResolvedBlock, ctx: RenderCtx) => string;

const ph = (text: string) => `<p slot="body" class="placeholder">${esc(text)}</p>`;
const local = (p: string) => p.startsWith('/') || !/^[a-z][a-z0-9+.-]*:/i.test(p);
const url = (u: string) => esc(safeUrl(u));

export const slug = (s: string) =>
  s.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');

/** Allowed values of the attribute-style display keys; the editor's selects use the same table. */
export const DISPLAY_VALUES: Readonly<Record<string, readonly string[]>> = {
  fit: ['grow', 'clip'],
  'image-pos': ['top', 'left', 'right', 'wrap-left', 'wrap-right', 'full'],
  columns: ['1', '2', '3'],
};
const DISPLAY = Object.entries(DISPLAY_VALUES);
const displayAttrs = (meta: Record<string, string>) =>
  DISPLAY.map(([k, ok]) => (ok.includes(meta[k] ?? '') ? ` ${k}="${meta[k]}"` : '')).join('');

function story(b: ResolvedBlock, ctx: RenderCtx): string {
  const { kicker, headline, summary, byline, image, alt, caption } = b.meta;
  const h = ctx.placement.size === 'lead' ? 'h2' : 'h3';
  const src = image && safeImageUrl(local(image) ? ctx.page.asset(b.file, image) : image);
  const md = b.link ? (b.body.trim().split(/\n\s*\n/)[0] ?? '') : b.body;
  const html = renderMarkdown(md, (p) => ctx.page.asset(b.file, p), ctx.href);
  return [
    kicker && `<span slot="kicker">${esc(kicker)}</span>`,
    headline && `<${h} slot="headline">${esc(headline)}</${h}>`,
    summary && `<p slot="deck">${esc(summary)}</p>`,
    byline && `<span slot="byline">${esc(byline)}</span>`,
    src && `<figure slot="media"><img src="${esc(src)}" alt="${esc(alt ?? '')}">${caption ? `<figcaption>${esc(caption)}</figcaption>` : ''}</figure>`,
    `<div slot="body">${html}${b.link ? `<a class="continued" href="${url(ctx.href(b.link.href))}">Continued on ${esc(b.link.label)} →</a>` : ''}</div>`,
    b.meta.fit === 'clip' && clipActions(b, ctx),
  ].filter(Boolean).join('');
}

function clipActions(b: ResolvedBlock, ctx: RenderCtx): string {
  const open = b.link ? ctx.href(b.link.href) : ctx.href(ctx.page.path + (ctx.id ? '#' + ctx.id : ''));
  return `<div class="clip-actions"><button type="button" class="read-more" aria-expanded="false">Read more ⤢</button><a class="open" href="${url(open)}">Open ↗</a></div>`;
}

function teaser(b: ResolvedBlock, ctx: RenderCtx): string {
  const l = b.link;
  if (!l) return ph('Teaser without a link');
  const href = url(ctx.href(l.href));
  return `<h3 slot="headline"><a href="${href}">${esc(l.headline)}</a></h3>`
    + (l.summary ? `<p slot="deck">${esc(l.summary)}</p>` : '')
    + `<a class="more" href="${href}">More on ${esc(l.label)} →</a>`;
}

function crossword(b: ResolvedBlock): string {
  try {
    const d = JSON.parse(b.data ?? '') as { title?: unknown; grid?: unknown };
    if (typeof d.title !== 'string' || !Array.isArray(d.grid) || !d.grid.every((r) => typeof r === 'string')) throw new Error('shape');
    const rows = (d.grid as string[]).map((r) =>
      `<tr>${[...r].map((c) => (c === '#' ? '<td class="black"></td>' : `<td>${esc(c)}</td>`)).join('')}</tr>`).join('');
    return `<table slot="widget" class="crossword"><caption>${esc(d.title)}</caption>${rows}</table>`;
  } catch {
    return ph('Crossword unavailable');
  }
}

export const blockRenderers: Record<string, BlockRenderer> = {
  story,
  teaser,
  placeholder: (b) => ph(b.meta.message ?? 'Placeholder'),
  crossword,
};
export const pageRenderers: Record<string, (page: LoadedPage) => string> = {};

export function renderPage(page: LoadedPage, opts: { edit?: boolean } = {}): string {
  const wrap = (inner: string) => `<news-page name="${esc(page.title)}"><news-story>${inner}</news-story></news-page>`;
  if (page.status !== 'ok') {
    const head = page.status === 'not-found' ? 'Page not found' : page.status === 'no-issue' ? 'Issue not found' : 'Something went wrong';
    return wrap(`<h2 slot="headline">${esc(head)}</h2>${page.message ? ph(page.message) : ''}<a href="${url(withParams('/', page.status === 'no-issue' ? new URLSearchParams([...page.search].filter(([k]) => k !== 'issue')) : page.search))}">Back to the front page</a>`);
  }
  if (page.renderer) {
    const r = Object.hasOwn(pageRenderers, page.renderer) ? pageRenderers[page.renderer] : undefined;
    return r ? r(page) : wrap(ph(`Unknown renderer: ${page.renderer}`));
  }
  const ps = pagePlacements(page);
  const used = new Set<string>();
  const panel = (i: number) => renderPanel(page.blocks[i]!, ps[i]!, page, opts, used);
  const notice = (t: string) => `<news-story size="column" span="6" rows="1" data-type="placeholder">${ph(t)}</news-story>`;
  const { tree } = page;
  if (!tree) {
    const note = page.layoutMissing ? notice(`Missing layout: ${page.layout ?? ''}`) : '';
    return `<news-page name="${esc(page.title)}">${note}${page.blocks.map((_, i) => panel(i)).join('')}</news-page>`;
  }
  const slots = assignSlots(boxesOf(tree), page.blocks);
  let k = 0;
  const flex = (n: LayoutNode) => n.size.kind === 'grow' ? `${n.size.n} 1 0` : n.size.kind === 'fixed' ? `0 0 ${n.size.px}px` : '0 0 auto';
  const node = (n: LayoutNode, root: boolean): string => {
    const style = root ? '' : ` style="flex: ${flex(n)}"`;
    if (n.dir) return `<news-group dir="${n.dir}"${style}>${n.kids.map((c) => node(c, false)).join('')}</news-group>`;
    const ids = slots[k++]!;
    return `<news-box name="${esc(n.name)}"${style}${ids.length ? '' : ' empty'}>${ids.map(panel).join('')}</news-box>`;
  };
  const note = opts.edit && page.layoutSkipped ? notice(`Layout ${page.layout ?? ''}: ${page.layoutSkipped} ${page.layoutSkipped === 1 ? 'line' : 'lines'} skipped`) : '';
  return `<news-page name="${esc(page.title)}" layout="${esc(page.layout ?? '')}">${note}${node(tree, true)}</news-page>`;
}

/** Per-block placements: tree pages use the tree's, others the preset/style grid. */
export function pagePlacements(page: LoadedPage): Placement[] {
  return page.tree ? treePlacements(page.blocks) : placements(page.blocks, page.style, page.layout);
}

const edAttrs = (f: { source: string; path: string }, index: number) => ` data-file="${esc(`${f.source}:${f.path}`)}" data-block="${index}"`;

/** A story's anchor id: explicit `id` or the headline slug, made unique across the page via `used`. */
export const anchorOf = (b: Block): string =>
  b.type !== 'story' ? '' : /^[\w-]+$/.test(b.meta.id ?? '') ? b.meta.id! : slug(b.meta.headline ?? '');

function storyId(b: ResolvedBlock, used: Set<string>): string {
  const base = anchorOf(b);
  if (!base) return '';
  let id = base;
  for (let n = 2; id && used.has(id); n++) id = `${base}-${n}`;
  used.add(id);
  return id;
}

/** Inner HTML of one block; an include stacks its parts (recursively) as `.part`s. */
function renderInner(b: ResolvedBlock, placement: Placement, page: LoadedPage, href: (p: string) => string, used: Set<string>, edit: boolean, id: string): string {
  if (b.type === 'include' && b.parts) {
    const from = b.included ?? b.file;
    return b.parts.map((part) => {
      const pid = storyId(part, used);
      return `<div class="part"${pid ? ` id="${esc(pid)}"` : ''}${edit ? edAttrs(from, part.index) : ''}>${renderInner(part, placement, page, href, used, edit, pid)}</div>`;
    }).join('');
  }
  const r = Object.hasOwn(blockRenderers, b.type) ? blockRenderers[b.type]! : undefined;
  return r ? r(b, { page, placement, href, id }) : ph(`Unknown block: ${b.type}`);
}

export function renderPanel(b: ResolvedBlock, placement: Placement, page: LoadedPage, opts: { edit?: boolean } = {}, used: Set<string> = new Set()): string {
  const href = (p: string) => withParams(p, page.search);
  const edit = !!opts.edit;
  if (b.quiet && !edit) return '';
  const id = storyId(b, used);
  const isInclude = b.type === 'include' && !!b.parts;
  let inner = (edit && b.note ? ph(b.note) : '') + renderInner(b, placement, page, href, used, edit, id);
  if (isInclude && b.meta.fit === 'clip') inner += clipActions(b, { page, placement, href });
  return `<news-story${id ? ` id="${esc(id)}"` : ''}${b.type === 'story' || isInclude ? displayAttrs(b.meta) : ''} size="${placement.size}" span="${placement.span}" rows="${placement.rows}" data-type="${esc(b.type)}"${edit ? edAttrs(b.file, b.index) : ''}>${inner}</news-story>`;
}

/** The HTML app.ts's show() puts in the shell; its `opts` pass-through is what makes edit mode's panels editable. */
export const shellHtml = (page: LoadedPage, opts: { edit?: boolean } = {}): string => renderPage(page, { edit: !!opts.edit });
