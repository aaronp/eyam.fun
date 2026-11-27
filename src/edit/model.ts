import type { ContentSource } from '../sources.ts';
import type { Block } from '../parse.ts';
import { editBlock, readDoc, setHeadKey, writeDoc, type Doc } from '../doc.ts';
import { ApiError, type Api } from './api.ts';

interface Entry { orig: string | null; sha: string | null; text: string }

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
      get: async (path, tag) => (tag === undefined ? ((await this.load(path))?.text ?? null) : base.get(path, tag)),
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

  create(path: string, text: string): void {
    const e = { orig: null, sha: null, text };
    this.entries.set(path, e);
    this.loads.set(path, Promise.resolve(e));
  }

  dirty(): string[] {
    return [...this.entries].filter(([, e]) => e.text !== e.orig).map(([p]) => p);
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
  const meta = Object.fromEntries(Object.entries(b.meta).filter(([k]) => k !== key || value !== null).map(([k, v]) => [k, k === key ? value! : v]));
  if (value !== null && !(key in b.meta)) meta[key] = value;
  return editBlock(doc, i, { ...b, meta });
}

export const setPreset = (doc: Doc, name: string | null): Doc => ({ ...doc, head: setHeadKey(doc.head, 'layout', name) });
