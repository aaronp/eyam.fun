import { parseFile, type Block } from './parse.ts';
import type { Style } from './load.ts';

export type Size = 'lead' | 'feature' | 'column' | 'brief';
export interface Placement { size: Size; span: number; rows: number }

export const COLS: Readonly<Record<Style, number>> = { gazette: 8, plain: 1, broadsheet: 6, tabloid: 6, digital: 6 };

const SIZES: readonly string[] = ['lead', 'feature', 'column', 'brief'];
const p = (size: Size, span: number, rows: number): Placement => ({ size, span, rows });

export const PRESETS: Readonly<Record<string, (cols: number) => Placement[]>> = {
  'big-picture': (c) => [p('lead', c, 1), ...Array(3).fill(p('feature', Math.floor(c / 3), 1))],
  'three-columns': (c) => Array(3).fill(p('column', Math.floor(c / 3), 1)),
  'lead-and-briefs': (c) => [p('lead', c - 2, 3), ...Array(3).fill(p('brief', 2, 3))],
};

const words = (s: string) => s.split(/\s+/).filter(Boolean).length;

function byDefault(b: Block, i: number, c: number): Placement {
  if (i === 0) return p('lead', c - 2, 2);
  if (i < 3) return p('feature', 2, 1);
  return p(b.type === 'story' && !b.meta.image && words(b.body) < 60 ? 'brief' : 'column', 2, 1);
}

export function placements(blocks: readonly Block[], style: Style, preset?: string): Placement[] {
  const c = COLS[style];
  const fixed = (preset && Object.hasOwn(PRESETS, preset) && PRESETS[preset]?.(c)) || [];
  return blocks.map((b, i) => {
    const out = { ...(fixed[i] ?? byDefault(b, i, c)) };
    const { size, span, rows } = b.meta;
    if (size && SIZES.includes(size)) out.size = size as Size;
    if (span && /^-?\d+$/.test(span)) out.span = Number(span);
    if (rows && /^[1-3]$/.test(rows)) out.rows = Number(rows);
    out.span = Math.min(c, Math.max(1, out.span));
    return out;
  });
}

export type BoxSize = { kind: 'grow'; n: number } | { kind: 'fixed'; px: number } | { kind: 'fit' };
export interface LayoutNode { name: string; dir?: 'rows' | 'cols'; size: BoxSize; kids: LayoutNode[] }
export interface ParsedLayout { root: LayoutNode | null; skipped: number }

const posInt = (s: string) => (/^[1-9]\d*$/.test(s) ? Number(s) : 0);

// `name [rows|cols] [grow [N] | fixed Npx | fit]`; null when invalid.
function parseLine(text: string): LayoutNode | null {
  const t = text.split(/\s+/);
  const name = t.shift()!;
  if (!/^[a-z0-9-]+$/.test(name)) return null;
  const node: LayoutNode = { name, size: { kind: 'grow', n: 1 }, kids: [] };
  if (t[0] === 'rows' || t[0] === 'cols') node.dir = t.shift() as 'rows' | 'cols';
  const [kind, arg = '', extra] = t;
  if (kind === undefined) return node;
  if (extra !== undefined) return null;
  const n = posInt(arg.replace(/px$/, ''));
  if (kind === 'fit' && !arg) node.size = { kind: 'fit' };
  else if (kind === 'grow' && !arg) node.size = { kind: 'grow', n: 1 };
  else if (kind === 'grow' && n && !arg.endsWith('px')) node.size = { kind: 'grow', n };
  else if (kind === 'fixed' && n && arg.endsWith('px')) node.size = { kind: 'fixed', px: n };
  else return null;
  return node;
}

export function parseLayout(fileText: string): ParsedLayout {
  const lead = parseFile(fileText).blocks[0];
  const body = lead && lead.type === 'story' && Object.keys(lead.meta).length === 0 ? lead.body : '';
  const stack: LayoutNode[] = [];
  const boxes = new Set<string>();
  let root: LayoutNode | null = null;
  let skipped = 0;
  let badIndent = -1; // inside a skipped subtree while indent > badIndent
  for (const line of body.split('\n')) {
    const text = line.trim();
    if (!text || text.startsWith('#')) continue;
    const indent = line.length - line.trimStart().length;
    if (indent <= badIndent) badIndent = -1;
    const ok: boolean = badIndent < 0 && indent % 2 === 0 && indent / 2 <= stack.length && (indent > 0 ? !!stack[indent / 2 - 1]?.dir : !root);
    const node: LayoutNode | null = ok ? parseLine(text) : null;
    if (!node) {
      if (badIndent < 0) badIndent = indent;
      skipped++;
      continue;
    }
    if (!node.dir) {
      if (boxes.has(node.name)) node.name = '';
      else boxes.add(node.name);
    }
    const depth = indent / 2;
    stack.length = depth;
    if (depth) stack[depth - 1]!.kids.push(node);
    else root = node;
    stack.push(node);
  }
  return { root, skipped };
}
