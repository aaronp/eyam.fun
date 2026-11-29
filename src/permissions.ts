import { parseFile, type Meta } from './parse.ts';

export interface Rights { layout: boolean; edit: boolean }
export type ReadMeta = (path: string) => Promise<Meta | null>;
export const DISPLAY_KEYS: readonly string[] = ['size', 'span', 'rows', 'fit', 'image-pos', 'columns', 'slot'];

export function claimSet(claims: Record<string, unknown>): Set<string> {
  const out = new Set<string>();
  const add = (k: string, v: unknown) => {
    if (typeof v === 'string' || typeof v === 'number' || typeof v === 'boolean') out.add(`${k}:${v}`);
  };
  for (const [k, v] of Object.entries(claims)) {
    if (Array.isArray(v)) v.forEach((x) => add(k, x));
    else add(k, v);
  }
  return out;
}

/** Comma list, any match. Empty entries are ignored, so `,` or `` grants nothing. */
export function allows(list: string | undefined, claims: ReadonlySet<string>): boolean {
  if (typeof list !== 'string') return false;
  return list.split(',').map((s) => s.trim()).some((s) => s !== '' && claims.has(s));
}

/** Throws on anything unnormalised: leading '/', empty, '.', '..', backslash or control-char segments. */
function segments(path: string): string[] {
  const segs = path.split('/');
  if (segs.some((s) => s === '' || s === '.' || s === '..' || /[\\\x00-\x1f\x7f]/.test(s))) throw new Error(`bad path: ${JSON.stringify(path)}`);
  return segs;
}

export function chain(path: string): string[] {
  const segs = segments(path);
  if (segs.join('/') === 'paper.md') return ['index.md'];
  const out: string[] = [];
  const last = segs[segs.length - 1]!;
  if (last !== 'index.md' && last.endsWith('.md')) out.push(segs.join('/')); // only .md files carry meta
  for (let d = segs.length - 1; d >= 0; d--) out.push([...segs.slice(0, d), 'index.md'].join('/'));
  return out;
}

export async function rightsFor(path: string, claims: ReadonlySet<string>, readMeta: ReadMeta, admin?: string): Promise<Rights> {
  if (admin && claims.has(admin)) return { layout: true, edit: true };
  let layout: string | undefined;
  let edit: string | undefined;
  for (const p of chain(path)) {
    const m = await readMeta(p);
    if (!m) continue;
    // present but non-string (nested map) fails closed: stops inheritance, grants nothing
    if (layout === undefined && Object.hasOwn(m, 'can-layout')) layout = typeof m['can-layout'] === 'string' ? m['can-layout'] : '';
    if (edit === undefined && Object.hasOwn(m, 'can-edit')) edit = typeof m['can-edit'] === 'string' ? m['can-edit'] : '';
    if (layout !== undefined && edit !== undefined) break;
  }
  const l = allows(layout, claims);
  return { layout: l, edit: l || allows(edit, claims) };
}

export async function canCreate(path: string, claims: ReadonlySet<string>, readMeta: ReadMeta, admin?: string): Promise<boolean> {
  const dir = segments(path).slice(0, -1);
  return (await rightsFor([...dir, 'index.md'].join('/'), claims, readMeta, admin)).layout;
}

export function classify(oldText: string, newText: string, path?: string): { layout: boolean; content: boolean } {
  if (oldText === newText) return { layout: false, content: false };
  if (path?.startsWith('layouts/')) return { layout: true, content: false }; // a layout file's tree is its body
  const a = parseFile(oldText);
  const b = parseFile(newText);
  let layout = JSON.stringify(a.meta) !== JSON.stringify(b.meta) || a.blocks.length !== b.blocks.length;
  let content = false;
  if (!layout) {
    // swapping two same-type blocks with equal display keys is content by design (same as editing both in place)
    a.blocks.forEach((x, i) => {
      const y = b.blocks[i]!;
      if (x.type !== y.type) layout = true;
      if (x.body !== y.body) content = true;
      for (const k of new Set([...Object.keys(x.meta), ...Object.keys(y.meta)])) {
        if (x.meta[k] === y.meta[k]) continue;
        if (DISPLAY_KEYS.includes(k)) layout = true;
        else content = true;
      }
    });
    // a text change that parses identically (comments, whitespace) counts as content
    if (!layout && !content) content = true;
  }
  return { layout, content };
}
