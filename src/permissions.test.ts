import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parseFile } from './parse.ts';
import { allows, canCreate, chain, claimSet, classify, rightsFor, type ReadMeta } from './permissions.ts';

const files: Record<string, string> = {
  'index.md': '---\ncan-layout: role:editor\n---\n',
  'carnival/index.md': '---\ncan-edit: category:carnival, role:x\n---\n',
  'carnival/day.md': 'x',
};
const read: ReadMeta = async (p) => (Object.hasOwn(files, p) ? parseFile(files[p]!).meta : null);
test('claims', () => assert.deepEqual([...claimSet({ role: ['editor', 'x'], sub: 'u1', n: 2, o: {} })].sort(), ['n:2', 'role:editor', 'role:x', 'sub:u1']));
test('chain', () => {
  assert.deepEqual(chain('paper.md'), ['index.md']);
  assert.deepEqual(chain('news/x.md'), ['news/x.md', 'news/index.md', 'index.md']);
  assert.deepEqual(chain('news/index.md'), ['news/index.md', 'index.md']);
  assert.deepEqual(chain('../a//b/../x.md'), ['a/b/x.md', 'a/b/index.md', 'a/index.md', 'index.md']);
});
test('allows ignores empty entries', () => {
  const c = new Set(['a:b', 'role:']);
  assert.equal(allows(',', c), false);
  assert.equal(allows('', c), false);
  assert.equal(allows(' , a:b', c), true);
  assert.equal(allows(undefined, c), false);
});
test('non-string can-edit is absent', async () => {
  const r: ReadMeta = async (p) => (p === 'a/x.md' ? { 'can-edit': { k: 'v' } } : p === 'index.md' ? { 'can-edit': 'role:z' } : null);
  assert.deepEqual(await rightsFor('a/x.md', new Set(['role:z']), r), { layout: false, edit: true });
});
test('inheritance and implication', async () => {
  assert.deepEqual(await rightsFor('carnival/day.md', new Set(['category:carnival']), read), { layout: false, edit: true });
  assert.deepEqual(await rightsFor('carnival/day.md', new Set(['role:editor']), read), { layout: true, edit: true });
  assert.deepEqual(await rightsFor('paper.md', new Set(['category:carnival']), read), { layout: false, edit: false });
  assert.deepEqual(await rightsFor('x.md', new Set(['role:admin']), read, 'role:admin'), { layout: true, edit: true });
  assert.equal(await canCreate('carnival/new.md', new Set(['category:carnival']), read), false);
  assert.equal(await canCreate('carnival/new.md', new Set(['role:editor']), read), true);
});
test('classify', () => {
  const t = '---\ntitle: T\n---\n--- story\nheadline: H\n---\nb\n';
  assert.deepEqual(classify(t, t.replace('b\n', 'c\n')), { layout: false, content: true });
  assert.deepEqual(classify(t, t.replace('headline: H', 'headline: H\nfit: clip')), { layout: true, content: false });
  assert.deepEqual(classify(t, t.replace('title: T', 'title: T\ncan-edit: role:me')), { layout: true, content: false });
  assert.deepEqual(classify(t, t + '--- story\n---\nnew\n').layout, true);
  assert.deepEqual(classify(t, t.replace('---\nb', '---\n# note\nb')), { layout: false, content: true });
});
