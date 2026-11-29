import { boxesOf, parseLayout, PRESETS, type LayoutNode } from './layout.ts';
import { anchorOf } from './render.ts';
import { parseFile, type Block, type Meta } from './parse.ts';
import { parseRef, resolvePath, versionFor, type PinContext, type Ref } from './refs.ts';
import { contentCandidates, normalizePath, sectionIndex, type Section } from './routes.ts';
import { parseSourceSpec, type ContentSource } from './sources.ts';

export type Style = 'broadsheet' | 'tabloid' | 'gazette' | 'digital' | 'plain';
export const STYLES: readonly Style[] = ['broadsheet', 'tabloid', 'gazette', 'digital', 'plain'];

export interface FileRef { source: string; path: string; version?: string }
export interface ResolvedBlock extends Block {
  file: FileRef;
  /** Position in its own file's parsed blocks (for placeholders: the entry that failed). */
  index: number;
  /** include only: the included file's resolved blocks, and the file as served. */
  parts?: ResolvedBlock[];
  included?: FileRef;
  data?: string | null;
  /** A teaser whose target page is missing: hidden from readers, shown when editing. */
  quiet?: true;
  /** Edit-mode-only note shown above the panel. */
  note?: string;
  link?: { headline: string; summary: string; href: string; label: string };
}
export interface Paper {
  name: string; motto: string; date: string; volume: string; price: string;
  earLeft: string; earRight: string; imprint: string; style?: string; sections: Section[]; routes: Record<string, string>;
}
export interface LoadedPage {
  status: 'ok' | 'not-found' | 'no-issue' | 'error'; message?: string;
  path: string; search: URLSearchParams; paper?: Paper; style: Style;
  title: string; layout?: string; renderer?: string; section: number;
  tree?: LayoutNode; layoutMissing?: boolean; layoutSkipped?: number;
  file?: FileRef; blocks: ResolvedBlock[]; asset: (file: FileRef, p: string) => string;
}

const MAX_DEPTH = 4;
const str = (v: Meta[string] | undefined) => (typeof v === 'string' ? v : '');
const map = (v: Meta[string] | undefined) => (typeof v === 'object' ? v : {});
const isStyle = (s: string | null | undefined): s is Style => STYLES.includes(s as Style);
const keyOf = (f: FileRef) => `${f.source}|${f.path}|${f.version}`;
const messageOf = (e: unknown) => (e instanceof Error ? e.message : String(e));
const placeholder = (message: string, file: FileRef, index: number, slot?: string): ResolvedBlock => ({ type: 'placeholder', meta: slot ? { message, slot } : { message }, body: '', file, index });

export async function loadPage(
  url: URL,
  opts: { main: ContentSource; make: (spec: string) => ContentSource },
): Promise<LoadedPage> {
  const search = url.searchParams;
  const issue = search.get('issue') || undefined;
  const sources = new Map<string, ContentSource>([['main', opts.main]]);
  const recorded: Record<string, string> = {};
  const cache = new Map<string, Promise<string | null>>();
  const fromHead = new Set<string>();
  const path = normalizePath(url.pathname);
  const page: LoadedPage = {
    status: 'ok', path: path ?? url.pathname, search, style: 'broadsheet', title: '', section: -1, blocks: [],
    asset: (f, p) => {
      try {
        return sources.get(f.source)!.url(resolvePath(f.path, p), f.version);
      } catch {
        return '#';
      }
    },
  };
  if (path === null || path === '/layouts' || path.startsWith('/layouts/')) return { ...page, status: 'not-found' };

  const read = (f: FileRef): Promise<string | null> => {
    let text = cache.get(keyOf(f));
    if (!text) {
      const src = sources.get(f.source);
      text = !src
        ? Promise.reject(new Error(`Unknown source: ${f.source}`))
        : src.get(f.path, f.version).then(async (t) => {
            if (t !== null || f.source === 'main' || f.version !== 'live') return t;
            const head = await src.get(f.path);
            if (head !== null) fromHead.add(keyOf(f));
            return head;
          });
      cache.set(keyOf(f), text);
    }
    return text;
  };
  /** The file as actually served: head if the live read fell back. */
  const served = (f: FileRef): FileRef => (fromHead.has(keyOf(f)) ? { ...f, version: undefined } : f);

  let paperText: string | null;
  try {
    paperText = await read({ source: 'main', path: 'paper.md', version: versionFor('main', undefined, { issue, recorded }) });
  } catch (e) {
    return { ...page, status: 'error', message: messageOf(e) };
  }
  if (paperText === null) {
    return issue ? { ...page, status: 'no-issue', message: `No issue ${issue}` } : { ...page, status: 'error', message: 'Missing paper.md' };
  }

  const pm = parseFile(paperText).meta;
  for (const [name, raw] of Object.entries(map(pm.sources))) {
    if (name === 'main') continue;
    const spec = parseSourceSpec(raw);
    try {
      sources.set(name, opts.make(spec.spec));
    } catch (e) {
      sources.set(name, { get: () => Promise.reject(e), url: () => '#' });
    }
    if (spec.recorded) recorded[name] = spec.recorded;
  }
  const paper: Paper = {
    name: str(pm.name), motto: str(pm.motto), date: str(pm.date), volume: str(pm.volume), price: str(pm.price),
    earLeft: str(pm['ear-left']), earRight: str(pm['ear-right']), imprint: str(pm.imprint),
    style: str(pm.style) || undefined,
    // ponytail: integer-like section names sort first (plain-object key order from parseFile)
    // only site paths: section paths become hrefs, so `javascript:` or `//host` must never get through
    sections: Object.entries(map(pm.sections))
      .filter(([, p]) => p.startsWith('/') && !p.startsWith('//'))
      .flatMap(([name, p]) => { const n = normalizePath(p); return n === null ? [] : [{ name, path: n }]; }),
    routes: Object.fromEntries(Object.entries(map(pm.routes)).flatMap(([k, v]) => { const n = normalizePath(k); return n === null ? [] : [[n, v]]; })),
  };
  page.paper = paper;
  page.section = sectionIndex(path, paper.sections);

  /** Site path → first existing content file. */
  const findPage = async (site: string, pins: PinContext) => {
    const routed = Object.hasOwn(paper.routes, site);
    for (const c of contentCandidates(site, paper.routes)) {
      const r: Ref = routed ? parseRef(c) : { path: c };
      const source = r.source ?? 'main';
      const file: FileRef = { source, path: resolvePath('', r.path), version: versionFor(source, r.tag, pins) };
      const text = await read(file);
      if (text !== null) return { file: served(file), text };
    }
    return null;
  };

  let found: Awaited<ReturnType<typeof findPage>>;
  try {
    found = await findPage(path, { issue, recorded });
  } catch (e) {
    return { ...page, status: 'error', message: messageOf(e), title: paper.name };
  }
  if (!found) {
    return { ...page, status: 'not-found', title: paper.name, style: [search.get('style'), paper.style].find(isStyle) ?? 'broadsheet' };
  }

  let { meta, blocks } = parseFile(found.text);
  const pagePin = str(meta.issue) || undefined;
  // a main page's `issue:` pins the page itself: re-read once at the pin and use that copy
  const pinVersion = pagePin === 'latest' ? undefined : pagePin; // @latest = head
  if (pagePin && found.file.source === 'main' && pinVersion !== found.file.version) {
    const file = { ...found.file, version: pinVersion };
    let text: string | null;
    try {
      text = await read(file);
    } catch (e) {
      return { ...page, status: 'error', message: messageOf(e), title: paper.name };
    }
    if (text === null) return { ...page, status: 'not-found', title: paper.name, style: [search.get('style'), paper.style].find(isStyle) ?? 'broadsheet' };
    found = { file, text };
    ({ meta, blocks } = parseFile(text));
  }
  const pins: PinContext = { issue, pagePin, recorded };

  const refFile = (from: FileRef, ref: string): FileRef => {
    const r = parseRef(ref);
    if (r.source) return { source: r.source, path: resolvePath('', r.path), version: versionFor(r.source, r.tag, pins) };
    return { source: from.source, path: resolvePath(from.path, r.path), version: r.tag ? versionFor(from.source, r.tag, pins) : from.version };
  };

  const linkTo = async (full: string): Promise<{ link: NonNullable<ResolvedBlock['link']>; note?: string } | null> => {
    const [src = '', id = ''] = full.split('#', 2);
    const site = normalizePath(src.startsWith('/') ? src : `/${src}`);
    if (site === null) return null;
    const target = await findPage(site, pins);
    if (!target) return null;
    const t = parseFile(target.text);
    const stories = t.blocks.filter((b) => b.type === 'story');
    const hit = id ? stories.find((b) => anchorOf(b) === id) : undefined;
    const story = hit ?? stories[0];
    const i = sectionIndex(site, paper.sections);
    return {
      link: {
        headline: story?.meta.headline ?? '', summary: story?.meta.summary ?? '', href: hit ? `${site}#${id}` : site,
        label: i >= 0 ? `page ${i + 1}` : str(t.meta.title) || site,
      },
      note: id && !hit ? `Story not found: #${id}` : undefined,
    };
  };

  const expand = async (list: Block[], file: FileRef, depth: number, visited: ReadonlySet<string>): Promise<ResolvedBlock[]> => {
    const out: ResolvedBlock[] = [];
    for (const [i, b] of list.entries()) {
      const src = b.meta.src;
      try {
        if (src && /^https?:\/\//.test(src)) {
          out.push(placeholder(`Unsupported: ${src}`, file, i, b.meta.slot));
        } else if (b.type === 'include' && src) {
          const f = refFile(file, src);
          if (depth >= MAX_DEPTH || visited.has(keyOf(f))) {
            out.push(placeholder(`Include loop: ${src}`, file, i, b.meta.slot));
            continue;
          }
          const text = await read(f);
          if (text === null) out.push(placeholder(`Missing: ${src}`, file, i, b.meta.slot));
          else {
            const included = served(f);
            out.push({ ...b, file, index: i, included, parts: await expand(parseFile(text).blocks, included, depth + 1, new Set(visited).add(keyOf(f))) });
          }
        } else if (b.type === 'teaser' && src) {
          const r = await linkTo(src);
          out.push(r ? { ...b, file, index: i, link: r.link, ...(r.note && { note: r.note }) } : { ...placeholder(`Missing: ${src}`, file, i, b.meta.slot), quiet: true });
        } else if (b.type === 'story' && b.meta.continued) {
          const r = await linkTo(b.meta.continued);
          out.push(r ? { ...b, file, index: i, link: r.link } : { ...b, file, index: i });
        } else if (src) {
          out.push({ ...b, file, index: i, data: await read(refFile(file, src)) });
        } else {
          out.push({ ...b, file, index: i });
        }
      } catch (e) {
        out.push(placeholder(messageOf(e), file, i, b.meta.slot));
      }
    }
    return out;
  };

  const layout = str(meta.layout) || undefined;
  let layoutInfo: Pick<LoadedPage, 'tree' | 'layoutMissing' | 'layoutSkipped'> = {};
  if (layout && !Object.hasOwn(PRESETS, layout)) {
    layoutInfo = { layoutMissing: true };
    if (/^[a-z0-9-]+$/.test(layout)) {
      try {
        const text = await read({ source: 'main', path: `layouts/${layout}.md`, version: versionFor('main', undefined, pins) });
        const parsed = text === null ? null : parseLayout(text);
        if (parsed?.root && boxesOf(parsed.root).length) layoutInfo = { tree: parsed.root, layoutSkipped: parsed.skipped || undefined };
      } catch { /* unreadable layout file counts as missing */ }
    }
  }

  return {
    ...page,
    ...layoutInfo,
    style: [search.get('style'), str(meta.style), paper.style].find(isStyle) ?? 'broadsheet',
    title: str(meta.title) || paper.sections[page.section]?.name || paper.name,
    layout,
    renderer: str(meta.renderer) || undefined,
    file: found.file,
    blocks: await expand(blocks, found.file, 0, new Set([keyOf(found.file)])),
  };
}
