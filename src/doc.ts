import { parseFile, type Block } from './parse.ts';

export interface DocBlock { raw: string | null; block: Block }
export interface Doc { head: string; blocks: DocBlock[] }

const BLOCK = /^---\s+(\S+)\s*$/;
const bare = (l: string) => l.replace(/^﻿/, '').trimEnd();

export function readDoc(text: string): Doc {
  const lines = text.split(/(?<=\n)/);
  let i = 0;
  if (lines[0] !== undefined && bare(lines[0]) === '---') {
    for (i = 1; i < lines.length && bare(lines[i]!) !== '---'; i++);
    i = Math.min(i + 1, lines.length);
  }
  const chunks: string[][] = [[]];
  for (; i < lines.length; i++) {
    if (BLOCK.test(bare(lines[i]!))) chunks.push([]);
    chunks.at(-1)!.push(lines[i]!);
  }
  // chunks[0] is the lead: blank -> stays in head, prose -> block 0
  const lead = chunks.shift()!.join('');
  const hasLead = lead.trim() !== '';
  const head = text.slice(0, text.length - lead.length - chunks.reduce((n, c) => n + c.join('').length, 0)) + (hasLead ? '' : lead);
  if (hasLead) chunks.unshift(lead.split(/(?<=\n)/));
  const blocks = chunks.map((c, k): DocBlock => {
    const raw = c.join('');
    // a prose lead is parsed behind a newline so a bare `---` first line is not read as a top block
    const [block] = parseFile(hasLead && k === 0 ? '\n' + raw.replace(/^﻿/, '') : raw).blocks;
    return { raw, block: block! };
  });
  return { head, blocks };
}

// Untouched docs join verbatim. After a move/insert/remove: a piece without a final newline gets the file's
// line ending before the next piece, and a raw prose lead that is no longer first is serialised as a block.
export function writeDoc(d: Doc): string {
  const raws = d.blocks.map((b, k) => (b.raw !== null && (k === 0 || BLOCK.test(bare(b.raw.split('\n', 1)[0]!))) ? b.raw : null));
  const first = [d.head, ...raws].join('').split('\n', 1)[0]!;
  const eol = first.endsWith('\r') ? '\r\n' : '\n';
  const pieces = [d.head, ...raws.map((r, k) => r ?? serialiseBlock(d.blocks[k]!.block))];
  return pieces.map((p, k) => (p && k < pieces.length - 1 && !p.endsWith('\n') ? p + eol : p)).join('');
}

// A body line that looks like a block divider would split on re-parse: escape it (Markdown shows the literal dashes).
// Meta values are single-line: CR/LF become a space.
export const serialiseBlock = (b: Block): string =>
  `--- ${b.type}\n` +
  Object.entries(b.meta).map(([k, v]) => `${k}: ${v.replace(/[\r\n]+/g, ' ')}\n`).join('') +
  `---\n${b.body.split('\n').map((l) => (BLOCK.test(l.trimEnd()) ? `\\${l}` : l)).join('\n')}\n\n`;

export function setHeadKey(head: string, key: string, value: string | null): string {
  const lines = head.split(/(?<=\n)/);
  if (lines[0] === undefined || bare(lines[0]) !== '---') {
    return value === null ? head : `---\n${key}: ${value}\n---\n\n` + head;
  }
  let end = 1;
  while (end < lines.length && bare(lines[end]!) !== '---') end++;
  const at = lines.findIndex((l, k) => k > 0 && k < end && l.startsWith(`${key}:`));
  const eol = /\r\n$/.test(lines[0]) ? '\r\n' : '\n';
  const line = value === null ? [] : [`${key}: ${value}${eol}`];
  if (at >= 0) lines.splice(at, 1, ...line);
  else {
    if (end === lines.length && end > 0 && !lines[end - 1]!.endsWith('\n')) lines[end - 1] += eol;
    lines.splice(end, 0, ...line);
  }
  return lines.join('');
}

export function editBlock(doc: Doc, i: number, b: Block): Doc {
  if (JSON.stringify(doc.blocks[i]!.block) === JSON.stringify(b)) return doc;
  return { ...doc, blocks: doc.blocks.map((d, k) => (k === i ? { raw: null, block: b } : d)) };
}

/** The top block's line range: lines (split keeping endings) and the index of its closing `---`, or null if none. */
function headLines(head: string): { lines: string[]; end: number } | null {
  const lines = head.split(/(?<=\n)/);
  if (lines[0] === undefined || bare(lines[0]) !== '---') return null;
  let end = 1;
  while (end < lines.length && bare(lines[end]!) !== '---') end++;
  return { lines, end };
}

/** Where the one-level map under `key` sits: the `key:` line and how many indented lines follow it. */
function mapAt(lines: string[], end: number, key: string): { at: number; n: number } | null {
  const at = lines.findIndex((l, k) => k > 0 && k < end && bare(l) === `${key}:`);
  if (at < 0) return null;
  let n = 1;
  while (at + n < end && /^\s+\S/.test(lines[at + n]!)) n++;
  return { at, n };
}

/** The nested map under `key` in the top block, in file order (parseFile's object would move integer-like names first). */
export function getHeadMap(head: string, key: string): [string, string][] {
  const h = headLines(head);
  const m = h && mapAt(h.lines, h.end, key);
  if (!h || !m) return [];
  return h.lines.slice(m.at + 1, m.at + m.n).flatMap((l) => {
    const kv = /^\s+(.+?):(?: (.*))?$/.exec(bare(l));
    return kv ? [[kv[1]!, kv[2] ?? ''] as [string, string]] : [];
  });
}

/** Replaces (or inserts, or with null/[] removes) the nested map under `key`; every other line is kept as is. */
export function setHeadMap(head: string, key: string, entries: [string, string][] | null): string {
  const h = headLines(head);
  const none = !entries || entries.length === 0;
  if (!h) return none ? head : `---\n${key}:\n${entries.map(([k, v]) => `  ${k}: ${v}\n`).join('')}---\n\n` + head;
  const { lines, end } = h;
  const eol = /\r\n$/.test(lines[0]!) ? '\r\n' : '\n';
  const block = none ? [] : [`${key}:${eol}`, ...entries.map(([k, v]) => `  ${k}: ${v}${eol}`)];
  const m = mapAt(lines, end, key);
  if (m) lines.splice(m.at, m.n, ...block);
  else {
    if (end === lines.length && end > 0 && !lines[end - 1]!.endsWith('\n')) lines[end - 1] += eol;
    lines.splice(end, 0, ...block);
  }
  return lines.join('');
}
