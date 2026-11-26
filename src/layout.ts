import type { Block } from './parse.ts';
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
