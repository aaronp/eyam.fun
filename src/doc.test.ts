import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { parseFile } from './parse.ts';
import { editBlock, readDoc, setHeadKey, writeDoc } from './doc.ts';

const ROOT = new URL('../public/content/', import.meta.url);
const files: Record<string, string> = {};
for (const f of readdirSync(ROOT, { recursive: true, encoding: 'utf8' })) {
  if (/\.md$/.test(f)) files[f] = readFileSync(new URL(f, ROOT), 'utf8');
}

test('round trip every sample file', () => { for (const [f, t] of Object.entries(files)) assert.equal(writeDoc(readDoc(t)), t, f); });
test('round trip odd files', () => {
  for (const t of ['﻿---\r\ntitle: X\r\n---\r\n--- story\r\nheadline: H\r\n---\r\nBody', 'no top block, no newline', '---\ntitle: T\n---\n# comment\n--- story\n---\nb\n', '', '---\n---\nx\n', '\n\n--- a\n---\nb'])
    assert.equal(writeDoc(readDoc(t)), t);
});
test('blocks align with parseFile', () => {
  for (const [f, t] of Object.entries(files)) assert.deepEqual(readDoc(t).blocks.map((d) => d.block), parseFile(t).blocks, f);
  for (const t of ['﻿lead\n--- a\n---\nb', '---\n---\nlead\n--- a\n---\nb\n', 'x\n---\n--- a\n---\nb']) assert.deepEqual(readDoc(t).blocks.map((d) => d.block), parseFile(t).blocks, t);
});
test('editing one block leaves others byte-identical', () => {
  const t = '---\ntitle: T\n---\n--- story\nheadline:  A \n---\nx\n\n--- story\nheadline: B\n---\ny\n';
  const d = readDoc(t);
  const out = writeDoc(editBlock(d, 1, { ...d.blocks[1]!.block, body: 'z' }));
  assert.ok(out.startsWith('---\ntitle: T\n---\n--- story\nheadline:  A \n---\nx\n\n'));
  assert.deepEqual(parseFile(out).blocks[1], { type: 'story', meta: { headline: 'B' }, body: 'z' });
  assert.equal(editBlock(d, 0, structuredClone(d.blocks[0]!.block)), d);
});
test('setHeadKey', () => {
  assert.equal(setHeadKey('---\ntitle: T\nlayout: a\n---\n', 'layout', 'b'), '---\ntitle: T\nlayout: b\n---\n');
  assert.equal(setHeadKey('---\ntitle: T\n---\n', 'layout', 'b'), '---\ntitle: T\nlayout: b\n---\n');
  assert.equal(setHeadKey('---\ntitle: T\nlayout: a\n---\n', 'layout', null), '---\ntitle: T\n---\n');
  assert.equal(setHeadKey('', 'layout', 'b'), '---\nlayout: b\n---\n\n');
});
