/** The Studio wizard's draft paper, and the files it becomes. Pure, apart from loadDisk. */
import { getHeadMap, serialiseBlock, setHeadKey, setHeadMap } from '../doc.ts';
import { boxesOf, parseLayout, PRESETS } from '../layout.ts';
import { STYLES, type Style } from '../load.ts';
import { parseFile, type Block } from '../parse.ts';
import type { ContentSource } from '../sources.ts';

export type LayoutChoice = { kind: 'preset' | 'file' | 'blank'; name: string } | { kind: 'parent' };
export interface DraftPage { slug: string; title: string; layout: LayoutChoice; kids: DraftPage[] }
export interface Draft { paper: { name: string; motto: string; style: Style }; root: DraftPage }
export interface Disk { paper: string | null; layoutsIndex: string | null; layouts: Record<string, { title: string; boxes: string[] }> }
export interface FlatPage { site: string; file: string; title: string; layout: Exclude<LayoutChoice, { kind: 'parent' }>; depth: number; node: DraftPage }

/** `/api/save` takes at most this many files (MAX_FILES in server/api.ts). */
export const MAX_WRITE_FILES = 20;
const NAME = /^[a-z0-9-]+$/;
const RESERVED = new Set(['layouts', 'parts']);

export const titleFromSlug = (slug: string): string =>
  slug.split('-').filter(Boolean).map((w) => w[0]!.toUpperCase() + w.slice(1)).join(' ');

const str = (v: unknown) => (typeof v === 'string' ? v : '');

export function emptyDraft(disk?: Disk): Draft {
  const meta = disk?.paper ? parseFile(disk.paper).meta : {};
  const style = str(meta.style);
  return {
    paper: { name: str(meta.name) || 'The [Town] Courier', motto: str(meta.motto), style: STYLES.includes(style as Style) ? (style as Style) : 'broadsheet' },
    root: { slug: '', title: 'Front page', layout: disk?.layouts.front ? { kind: 'file', name: 'front' } : { kind: 'preset', name: 'big-picture' }, kids: [] },
  };
}

const isChoice = (v: unknown): v is LayoutChoice => {
  const c = v as { kind?: unknown; name?: unknown } | null;
  return !!c && (c.kind === 'parent' || (['preset', 'file', 'blank'].includes(c.kind as string) && typeof c.name === 'string'));
};
const isPage = (v: unknown): v is DraftPage => {
  const p = v as Partial<DraftPage> | null;
  return !!p && typeof p.slug === 'string' && typeof p.title === 'string' && isChoice(p.layout) && Array.isArray(p.kids) && p.kids.every(isPage);
};

/** The saved draft, or the empty one when it is missing or not a draft. */
export function readDraft(json: string | null, disk?: Disk): Draft {
  try {
    const d = JSON.parse(json ?? 'null') as Partial<Draft> | null;
    const p = d?.paper;
    if (d && p && typeof p.name === 'string' && typeof p.motto === 'string' && STYLES.includes(p.style) && isPage(d.root)) return d as Draft;
  } catch { /* fall through */ }
  return emptyDraft(disk);
}

/** Every page in tree order, root first, with its site path, file and resolved layout. */
export function flatten(d: Draft): FlatPage[] {
  const out: FlatPage[] = [];
  const walk = (node: DraftPage, parent: string, inherited: FlatPage['layout'], depth: number) => {
    const site = depth === 0 ? '/' : `${parent === '/' ? '' : parent}/${node.slug}`;
    const file = depth === 0 ? 'index.md' : node.kids.length ? `${site.slice(1)}/index.md` : `${site.slice(1)}.md`;
    const layout = node.layout.kind === 'parent' ? inherited : node.layout;
    out.push({ site, file, title: node.title, layout, depth, node });
    for (const k of node.kids) walk(k, site, layout, depth + 1);
  };
  // the root can't inherit; problems() reports it, and its pages fall back to the default preset
  walk(d.root, '', { kind: 'preset', name: 'big-picture' }, 0);
  return out;
}

const LONG = [
  'Lorem ipsum dolor sit amet, consectetur adipiscing elit, sed do eiusmod tempor incididunt ut labore et dolore magna aliqua. Ut enim ad minim veniam, quis nostrud exercitation ullamco laboris nisi ut aliquip ex ea commodo consequat.',
  'Duis aute irure dolor in reprehenderit in voluptate velit esse cillum dolore eu fugiat nulla pariatur. Excepteur sint occaecat cupidatat non proident, sunt in culpa qui officia deserunt mollit anim id est laborum.',
  'Sed ut perspiciatis unde omnis iste natus error sit voluptatem accusantium doloremque laudantium, totam rem aperiam, eaque ipsa quae ab illo inventore veritatis et quasi architecto beatae vitae dicta sunt explicabo.',
];
const SHORT = 'Lorem ipsum dolor sit amet, consectetur adipiscing elit.';

function story(pos: number): Block {
  if (pos === 0) {
    return { type: 'story', meta: { kicker: '[Section]', headline: '[Lead headline]', summary: '[A deck: one or two lines that expand on the headline.]', byline: 'By [Reporter name]' }, body: LONG.join('\n\n') };
  }
  return pos < 3
    ? { type: 'story', meta: { headline: '[Feature headline]' }, body: LONG[0]! }
    : { type: 'story', meta: { headline: '[Brief headline]' }, body: SHORT };
}

/** The boxes a layout has: their names (for `slot:`), or nulls for a preset's unnamed slots. */
function slotsOf(l: FlatPage['layout'], disk: Disk): (string | null)[] {
  if (l.kind === 'blank') return ['main'];
  if (l.kind === 'file') return disk.layouts[l.name]?.boxes ?? ['main'];
  return Array<null>((PRESETS[l.name] ?? PRESETS['big-picture']!)(6).length).fill(null);
}

function pageText(p: FlatPage, d: Draft, disk: Disk): string {
  const teasers = p.depth === 0 ? flatten(d).filter((x) => x.depth === 1).map((x) => x.site) : [];
  let pos = 0;
  const blocks = slotsOf(p.layout, disk).map((slot, i) => {
    const b: Block = i > 0 && teasers.length ? { type: 'teaser', meta: { src: teasers.shift()! }, body: '' } : story(pos++);
    return slot ? { ...b, meta: { ...b.meta, slot } } : b;
  });
  return `---\ntitle: ${p.title}\nlayout: ${p.layout.name}\n---\n\n` + blocks.map(serialiseBlock).join('');
}

const blanksOf = (pages: FlatPage[]) => [...new Set(pages.filter((p) => p.layout.kind === 'blank').map((p) => p.layout.name))];

/**
 * The files the draft edits rather than generates: each rebuilt from a given current text (null = none yet), so
 * Write can apply them to the very text it read the sha of.
 */
export function draftEdits(d: Draft): Record<string, (base: string | null) => string> {
  const pages = flatten(d);
  const edits: Record<string, (base: string | null) => string> = {
    'paper.md': (base) => {
      let paper = base ?? '---\n---\n';
      for (const [k, v] of [['name', d.paper.name], ['motto', d.paper.motto], ['style', d.paper.style]] as const) paper = setHeadKey(paper, k, v);
      return setHeadMap(paper, 'sections', pages.filter((p) => p.depth < 2).map((p) => [p.title, p.site]));
    },
  };
  const blanks = blanksOf(pages);
  if (blanks.length) {
    edits['layouts/index.md'] = (base) => {
      const b = base ?? '---\ntitle: Layouts\n---\n';
      const entries = getHeadMap(b, 'layouts');
      for (const n of blanks) if (!entries.some(([k]) => k === n)) entries.push([n, titleFromSlug(n)]);
      return setHeadMap(b, 'layouts', entries);
    };
  }
  return edits;
}

/** Every file the draft writes, path → text, sorted by path. */
export function draftFiles(d: Draft, disk: Disk): Record<string, string> {
  const pages = flatten(d);
  const files: Record<string, string> = {};
  for (const p of pages) files[p.file] = pageText(p, d, disk);
  for (const n of blanksOf(pages)) files[`layouts/${n}.md`] = `---\ntitle: ${titleFromSlug(n)}\n---\npage rows\n  main\n`;
  const edits = draftEdits(d);
  files['paper.md'] = edits['paper.md']!(disk.paper);
  if (edits['layouts/index.md']) files['layouts/index.md'] = edits['layouts/index.md'](disk.layoutsIndex);
  return Object.fromEntries(Object.entries(files).sort(([a], [b]) => (a < b ? -1 : 1)));
}

/** What stops a Write; [] when the draft can be written. */
export function problems(d: Draft, disk: Disk): string[] {
  const out: string[] = [];
  if (d.root.layout.kind === 'parent') out.push('The front page needs its own layout');
  const walk = (node: DraftPage, path: string) => {
    const seen = new Set<string>();
    for (const k of node.kids) {
      const at = `${path}/${k.slug}`;
      if (!NAME.test(k.slug)) out.push(`${at}: a path may use only a–z, 0–9 and -`);
      else if (RESERVED.has(k.slug)) out.push(`${at}: "${k.slug}" is reserved`);
      else if (seen.has(k.slug)) out.push(`${at}: two pages have this path`);
      seen.add(k.slug);
      walk(k, at);
    }
  };
  walk(d.root, '');
  const pages = flatten(d);
  for (const p of pages) if (!p.title.trim() || /[:\r\n]/.test(p.title)) out.push(`${p.site}: needs a title (no colons)`);
  const menu = pages.filter((p) => p.depth < 2).map((p) => p.title.trim());
  for (const t of new Set(menu.filter((t, i) => t && menu.indexOf(t) !== i))) out.push(`Two menu pages are called "${t}"`);
  const choices = [d.root, ...pages.slice(1).map((p) => p.node)].map((n) => n.layout);
  const named = new Set<string>();
  for (const c of choices) {
    if (c.kind === 'parent' || named.has(`${c.kind}:${c.name}`)) continue;
    named.add(`${c.kind}:${c.name}`);
    if (c.kind === 'preset' && !Object.hasOwn(PRESETS, c.name)) out.push(`Unknown layout "${c.name}"`);
    if (c.kind === 'file' && !disk.layouts[c.name]) out.push(`Layout file "${c.name}" not found`);
    if (c.kind === 'blank' && (!NAME.test(c.name) || Object.hasOwn(PRESETS, c.name) || disk.layouts[c.name]))
      out.push(`New layout "${c.name}": pick a new name of a–z, 0–9 and -`);
  }
  const n = Object.keys(draftFiles(d, disk)).length;
  if (n > MAX_WRITE_FILES) out.push(`${n} files: Write takes at most ${MAX_WRITE_FILES}`);
  return out;
}

/** The current paper.md, layouts/index.md and the box names of each layout file it lists. */
export async function loadDisk(src: ContentSource): Promise<Disk> {
  const [paper, layoutsIndex] = await Promise.all([src.get('paper.md'), src.get('layouts/index.md')]);
  const layouts: Disk['layouts'] = {};
  const names = layoutsIndex ? getHeadMap(layoutsIndex, 'layouts').filter(([n]) => NAME.test(n)) : [];
  await Promise.all(names.map(async ([n, title]) => {
    const text = await src.get(`layouts/${n}.md`).catch(() => null);
    const root = text ? parseLayout(text).root : null;
    if (root) layouts[n] = { title: str(parseFile(text!).meta.title) || title, boxes: boxesOf(root).map((b) => b.name) };
  }));
  return { paper, layoutsIndex, layouts: Object.fromEntries(names.filter(([n]) => layouts[n]).map(([n]) => [n, layouts[n]!])) };
}

/** After a Write: blank layouts now exist as files, so the draft refers to them as such and the disk knows them. */
export function settleBlanks(d: Draft, disk: Disk): { draft: Draft; disk: Disk } {
  const layouts = { ...disk.layouts };
  const walk = (n: DraftPage): DraftPage => {
    const l = n.layout;
    if (l.kind === 'blank') layouts[l.name] = { title: titleFromSlug(l.name), boxes: ['main'] };
    return { ...n, layout: l.kind === 'blank' ? { kind: 'file', name: l.name } : l, kids: n.kids.map(walk) };
  };
  return { draft: { ...d, root: walk(d.root) }, disk: { ...disk, layouts } };
}
