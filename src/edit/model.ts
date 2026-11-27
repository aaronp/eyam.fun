import type { ContentSource } from '../sources.ts';
import { parseFile, type Block } from '../parse.ts';
import { editBlock, getHeadMap, readDoc, setHeadKey, setHeadMap, writeDoc, type Doc } from '../doc.ts';
import { normalizePath } from '../routes.ts';
import { ApiError, type Api } from './api.ts';

interface Entry { orig: string | null; sha: string | null; text: string; made?: string }

export const newPageText = (title: string): string =>
  `---\ntitle: ${title}\n---\n\n--- story\nheadline: ${title}\n---\nWrite here.\n`;

export class EditSession {
  private loads = new Map<string, Promise<Entry | null>>();
  private entries = new Map<string, Entry>();
  constructor(private api: Api) {}

  private load(path: string): Promise<Entry | null> {
    let p = this.loads.get(path);
    if (!p) {
      p = this.api.file(path).then(
        (f) => {
          const e = { orig: f.text, sha: f.sha, text: f.text };
          this.entries.set(path, e);
          return e;
        },
        (e) => {
          if (e instanceof ApiError && e.status === 404) return null; // absent: cached as null until create()
          this.loads.delete(path); // other errors: retry next time
          throw e;
        },
      );
      this.loads.set(path, p);
    }
    return p;
  }

  source(base: ContentSource): ContentSource {
    return {
      url: (path, tag) => base.url(path, tag),
      // only .md is editable (and /api/file serves only .md): data files like games/*.json read from base
      get: async (path, tag) => (tag === undefined && path.endsWith('.md') ? ((await this.load(path))?.text ?? null) : base.get(path, tag)),
    };
  }

  async doc(path: string): Promise<Doc> {
    const e = await this.load(path);
    if (!e) throw new Error(`no such file: ${path}`);
    return readDoc(e.text);
  }

  update(path: string, doc: Doc): void {
    const e = this.entries.get(path);
    if (!e) throw new Error(`not open: ${path}`);
    e.text = writeDoc(doc);
  }

  /** A new file. `keep` (+ Page) saves it as is; otherwise ("New page…") an untouched stub saves only while linked. */
  create(path: string, text: string, opts: { keep?: boolean } = {}): void {
    const e: Entry = { orig: null, sha: null, text, ...(opts.keep ? {} : { made: text }) };
    this.entries.set(path, e);
    this.loads.set(path, Promise.resolve(e));
  }

  /** Changed files. A page made by "New page…" and left untouched counts only while some block continues on it. */
  dirty(): string[] {
    const linked = (path: string) => {
      const site = `/${path.slice(0, -'.md'.length)}`;
      return [...this.entries.values()].some((e) => parseFile(e.text).blocks.some((b) => b.meta.continued === site));
    };
    return [...this.entries].filter(([p, e]) => e.text !== e.orig && !(e.text === e.made && !linked(p))).map(([p]) => p);
  }

  async save(): Promise<void> {
    const sent = this.dirty().map((path) => ({ path, text: this.entries.get(path)!.text, baseSha: this.entries.get(path)!.sha }));
    if (!sent.length) return;
    const res = await this.api.save(sent);
    for (const f of res.files) {
      const e = this.entries.get(f.path)!;
      e.sha = f.sha;
      e.orig = sent.find((s) => s.path === f.path)!.text; // edits made while saving stay dirty
    }
  }
}

export function move(doc: Doc, i: number, delta: number): Doc {
  const j = i + delta;
  if (j < 0 || j >= doc.blocks.length || !doc.blocks[i]) return doc;
  const blocks = [...doc.blocks];
  blocks.splice(j, 0, ...blocks.splice(i, 1));
  return { ...doc, blocks };
}

export const remove = (doc: Doc, i: number): Doc => ({ ...doc, blocks: doc.blocks.filter((_, k) => k !== i) });

export const insert = (doc: Doc, i: number, block: Block): Doc => {
  const blocks = [...doc.blocks];
  blocks.splice(i, 0, { raw: null, block });
  return { ...doc, blocks };
};

export function setDisplay(doc: Doc, i: number, key: string, value: string | null): Doc {
  const b = doc.blocks[i]!.block;
  const meta = { ...b.meta };
  if (value === null) delete meta[key];
  else meta[key] = value;
  return editBlock(doc, i, { ...b, meta });
}

export const setPreset = (doc: Doc, name: string | null): Doc => ({ ...doc, head: setHeadKey(doc.head, 'layout', name) });

// ---- menu (paper.md `sections:`) and page settings ----

export type MenuEntry = [name: string, path: string];

export const menuOf = (paper: Doc): MenuEntry[] => getHeadMap(paper.head, 'sections');

export const setMenu = (paper: Doc, entries: MenuEntry[]): Doc => ({ ...paper, head: setHeadMap(paper.head, 'sections', entries) });

/** null removes every entry for `path`; a name renames the first such entry, or appends one. */
export function setMenuEntry(entries: MenuEntry[], path: string, name: string | null): MenuEntry[] {
  if (name === null) return entries.filter(([, p]) => p !== path);
  const i = entries.findIndex(([, p]) => p === path);
  return i < 0 ? [...entries, [name, path]] : entries.map((e, k) => (k === i ? [name, path] : e));
}

/** Names the reader will move to the front (plain-object key order puts integer-like keys first). */
export const reorderedNames = (entries: MenuEntry[]): string[] =>
  entries.map(([n]) => n).filter((n) => /^(0|[1-9]\d*)$/.test(n));

export const setPageSetting = (doc: Doc, key: 'title' | 'style', value: string | null): Doc =>
  ({ ...doc, head: setHeadKey(doc.head, key, value) });

/** A typed site path, normalised, or null when it isn't a plain site path. */
export function checkSitePath(input: string): string | null {
  const t = input.trim();
  if (!t.startsWith('/') || t.startsWith('//')) return null;
  return normalizePath(t);
}
