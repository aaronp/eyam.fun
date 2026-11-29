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
  assert.deepEqual(chain('news/images/x.jpg'), ['news/images/index.md', 'news/index.md', 'index.md']); // non-.md is not meta
  for (const bad of ['../a.md', 'a/../b/x.md', 'a//b.md', '/a.md', 'a/./b.md', 'a\\b.md', 'a/b\n.md', '']) assert.throws(() => chain(bad), /bad path/);
});
test('allows ignores empty entries', () => {
  const c = new Set(['a:b', 'role:']);
  assert.equal(allows(',', c), false);
  assert.equal(allows('', c), false);
  assert.equal(allows(' , a:b', c), true);
  assert.equal(allows(undefined, c), false);
});
test('non-string can-edit fails closed', async () => {
  const r: ReadMeta = async (p) => (p === 'a/x.md' ? { 'can-edit': { k: 'v' } } : p === 'index.md' ? { 'can-edit': 'role:z' } : null);
  assert.deepEqual(await rightsFor('a/x.md', new Set(['role:z']), r), { layout: false, edit: false });
});
test('rights reject unnormalised paths', async () => {
  await assert.rejects(rightsFor('a/../b/x.md', new Set(), read));
  await assert.rejects(canCreate('a/../x.md', new Set(), read));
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
test('classify more', () => {
  const t = '---\ntitle: T\n---\n--- story\nheadline: H\nsize: 2\n---\nb\n';
  assert.deepEqual(classify(t, t), { layout: false, content: false });
  assert.deepEqual(classify(t, t.replace('size: 2\n', '')), { layout: true, content: false });
  assert.deepEqual(classify(t, t.replace('--- story', '--- brief')), { layout: true, content: false });
  assert.deepEqual(classify(t, t.replace('size: 2\n', 'size: 2\nfit: clip\n').replace('b\n', 'c\n')), { layout: true, content: true });
  const two = '--- story\nsize: 1\n---\na\n--- story\nsize: 2\n---\nb\n';
  const swapped = '--- story\nsize: 2\n---\nb\n--- story\nsize: 1\n---\na\n';
  assert.equal(classify(two, swapped).layout, true);
  assert.equal(classify(t, t.replace('headline: H\nsize: 2', 'prose line\nsize: 2')).layout, true);
});

test('slot is a layout key; any change under layouts/ is layout', () => {
  assert.deepEqual(classify('--- story\nslot: a\n---\nx', '--- story\nslot: b\n---\nx'), { layout: true, content: false });
  assert.deepEqual(classify('page rows\n  a\n', 'page rows\n  b\n', 'layouts/front.md'), { layout: true, content: false });
  assert.deepEqual(classify('page rows\n  a\n', 'page rows\n  b\n', 'news/x.md'), { layout: false, content: true });
});
