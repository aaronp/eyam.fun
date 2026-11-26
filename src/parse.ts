export type Meta = Record<string, string | Record<string, string>>;
export interface Block { type: string; meta: Record<string, string>; body: string }
export interface ParsedFile { meta: Meta; blocks: Block[] }

const BLOCK = /^---\s+(\S+)\s*$/;
const KV = /^([\w-]+):(?: (.*))?$/;
const BAD = new Set(['__proto__', 'constructor', 'prototype']);
const NESTED = /^\s+(.+?):(?: (.*))?$/;

export function parseFile(text: string): ParsedFile {
  const lines = text.replace(/^\uFEFF/, '').split('\n').map((l) => l.trimEnd());
  const meta: Meta = {};
  const blocks: Block[] = [];
  let i = 0;

  if (lines[0] === '---') {
    let key = '';
    for (i = 1; i < lines.length && lines[i] !== '---'; i++) {
      const l = lines[i]!;
      if (!l || l.startsWith('#')) continue;
      const n = /^\s/.test(l) ? NESTED.exec(l) : null;
      const kv = n ? null : KV.exec(l);
      if (n && key && !BAD.has(n[1]!)) {
        if (typeof meta[key] === 'string') meta[key] = {};
        (meta[key] as Record<string, string>)[n[1]!] = n[2] ?? '';
      } else if (kv) {
        key = BAD.has(kv[1]!) ? '' : kv[1]!;
        if (key) meta[key] = kv[2] ?? '';
      }
    }
    i++;
  }

  const lead: string[] = [];
  while (i < lines.length && !BLOCK.test(lines[i]!)) lead.push(lines[i++]!);
  if (lead.join('\n').trim()) blocks.push({ type: 'story', meta: {}, body: lead.join('\n').trim() });

  while (i < lines.length) {
    const type = BLOCK.exec(lines[i++]!)![1]!;
    let m: Record<string, string> = {};
    let kv: RegExpExecArray | null;
    const start = i;
    while (i < lines.length && lines[i] !== '---') {
      const l = lines[i]!;
      if (!l || l.startsWith('#')) { i++; continue; }
      if (!(kv = KV.exec(l))) { m = {}; i = start; break; } // prose line: no meta, it starts the body
      if (!BAD.has(kv[1]!)) m[kv[1]!] = kv[2] ?? '';
      i++;
    }
    if (lines[i] === '---') i++;
    const body: string[] = [];
    while (i < lines.length && !BLOCK.test(lines[i]!)) body.push(lines[i++]!);
    blocks.push({ type, meta: m, body: body.join('\n').trim() });
  }
  return { meta, blocks };
}
