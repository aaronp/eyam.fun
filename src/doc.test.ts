import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { parseFile } from './parse.ts';
import { editBlock, getHeadMap, readDoc, serialiseBlock, setHeadKey, setHeadMap, writeDoc } from './doc.ts';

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
test('serialiseBlock re-parses as exactly one equal block', () => {
  for (const body of ['k: v\nmore', '', '---', 'a\n--- x\nb']) {
    const b = { type: 'story', meta: { headline: 'H\nfoo: bar', x: 'a\r\nb' }, body };
    const got = parseFile(serialiseBlock(b)).blocks;
    assert.equal(got.length, 1, body);
    assert.equal(got[0]!.type, 'story');
    assert.deepEqual(got[0]!.meta, { headline: 'H foo: bar', x: 'a b' });
    assert.equal(got[0]!.body, body.replace(/^--- x$/m, '\\--- x'));
  }
});
test('edited block with divider-like body leaves next block intact', () => {
  const d = readDoc('--- story\nheadline: A\n---\nx\n\n--- story\nheadline: B\n---\ny\n');
  const out = writeDoc(editBlock(d, 0, { ...d.blocks[0]!.block, body: 'a\n--- x\nb' }));
  const bl = parseFile(out).blocks;
  assert.equal(bl.length, 2);
  assert.deepEqual(bl[1], { type: 'story', meta: { headline: 'B' }, body: 'y' });
});
test('setHeadKey on unterminated top block without trailing newline', () => {
  assert.equal(setHeadKey('---\ntitle: T', 'layout', 'b'), '---\ntitle: T\nlayout: b\n');
});
test('move, insert and remove keep blocks apart on files without final newline or with a prose lead', () => {
  const N = { type: 'story', meta: { headline: 'N' }, body: 'n' };
  const shapes = [
    '--- story\nheadline: A\n---\na\n\n--- story\nheadline: B\n---\nb', // last block without final newline
    '---\ntitle: T\n---', // top block only, no newline
    'lead prose\n\n--- story\nheadline: A\n---\na\n', // prose lead
    '---\r\ntitle: T\r\n---\r\nlead\r\n--- story\r\nheadline: A\r\n---\r\na', // CRLF, prose lead, no final newline
  ];
  for (const t of shapes) {
    const d = readDoc(t);
    const blocks = d.blocks.map((b) => b.block);
    const check = (doc: typeof d, want: typeof blocks) => assert.deepEqual(parseFile(writeDoc(doc)).blocks, want, JSON.stringify(t));
    if (blocks.length > 1) {
      const m = { ...d, blocks: [...d.blocks].reverse() };
      check(m, [...blocks].reverse());
      check({ ...d, blocks: d.blocks.slice(1) }, blocks.slice(1));
      check({ ...d, blocks: d.blocks.slice(0, -1) }, blocks.slice(0, -1));
    }
    check({ ...d, blocks: [...d.blocks, { raw: null, block: N }] }, [...blocks, N]);
    check({ ...d, blocks: [{ raw: null, block: N }, ...d.blocks] }, [N, ...blocks]);
    if (blocks.length > 1) check({ ...d, blocks: [d.blocks[0]!, { raw: null, block: N }, ...d.blocks.slice(1)] }, [blocks[0]!, N, ...blocks.slice(1)]);
  }
  // CRLF file gets CRLF joins
  assert.match(writeDoc({ ...readDoc('---\r\ntitle: T\r\n---'), blocks: [{ raw: null, block: N }] }), /^---\r\ntitle: T\r\n---\r\n--- story/);
});

const PAPER = '---\r\nname: X\r\nsources:\r\n  weather: local:/content/parts\r\n# keep me\r\nsections:\r\n  Front page: /\r\n  News: /news\r\nimprint: Y\r\n---\r\n';
test('getHeadMap reads in file order', () => {
  assert.deepEqual(getHeadMap('---\nsections:\n  2026: /y\n  A: /a\n---\n', 'sections'), [['2026', '/y'], ['A', '/a']]);
  assert.deepEqual(getHeadMap(PAPER, 'sections'), [['Front page', '/'], ['News', '/news']]);
  assert.deepEqual(getHeadMap('---\ntitle: T\n---\n', 'sections'), []);
});
test('setHeadMap keeps other lines', () => {
  const out = setHeadMap(PAPER, 'sections', [['News', '/news'], ['Front page', '/']]);
  assert.equal(out, PAPER.replace('  Front page: /\r\n  News: /news\r\n', '  News: /news\r\n  Front page: /\r\n'));
});
test('setHeadMap insert, remove, create', () => {
  assert.equal(setHeadMap('---\ntitle: T\n---\n', 'sections', [['A', '/a']]), '---\ntitle: T\nsections:\n  A: /a\n---\n');
  assert.equal(setHeadMap('---\ntitle: T\nsections:\n  A: /a\n---\n', 'sections', null), '---\ntitle: T\n---\n');
  assert.equal(setHeadMap('---\ntitle: T\nsections:\n  A: /a\n---\n', 'sections', []), '---\ntitle: T\n---\n');
  assert.equal(setHeadMap('', 'sections', [['A', '/a']]), '---\nsections:\n  A: /a\n---\n\n');
});
