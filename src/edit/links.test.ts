import { test } from 'node:test';
import assert from 'node:assert/strict';
import { filterRows, linkTargets, pageRows, sitePathOf, storiesOf, withStoryId } from './links.ts';

test('sitePathOf', () => {
  assert.equal(sitePathOf('index.md'), '/');
  assert.equal(sitePathOf('a/index.md'), '/a');
  assert.equal(sitePathOf('a/b.md'), '/a/b');
});

test('pageRows prefers x.md, falls back to the site path, orders sections first', () => {
  const rows = pageRows(['z.md', 'x.md', 'x/index.md', 'index.md', 'b.md'], { 'x.md': 'Ex' }, [{ name: 'Bee', path: '/b' }, { name: 'Home', path: '/' }]);
  assert.deepEqual(rows.map((r) => r.site), ['/b', '/', '/x', '/z']);
  assert.deepEqual(rows[2], { site: '/x', file: 'x.md', title: 'Ex' });
  assert.equal(rows[3]!.title, '/z');
  assert.deepEqual(pageRows(['x.md', 'x/index.md'], {}, []).map((r) => r.file), ['x.md']);
  assert.deepEqual(pageRows(['x/index.md', 'x.md'], {}, []).map((r) => r.file), ['x.md']);
});

test('filterRows matches title or site, case-insensitively', () => {
  const rows = [{ site: '/news', file: 'news.md', title: 'Village News' }, { site: '/about', file: 'about.md', title: '/about' }];
  assert.deepEqual(filterRows(rows, 'VILLAGE').map((r) => r.site), ['/news']);
  assert.deepEqual(filterRows(rows, 'abo').map((r) => r.site), ['/about']);
  assert.equal(filterRows(rows, '').length, 2);
});

const TEXT = '---\ntitle: T\n---\n\n--- story\nheadline: Minutes\n---\nA\n\n--- teaser\nsrc: /x\n---\n\n--- story\nheadline: Minutes\nid: minutes\n---\nB\n';

test('storiesOf lists top-level stories by block index', () => {
  assert.deepEqual(storiesOf(TEXT), [
    { index: 0, headline: 'Minutes', anchor: 'minutes', hasId: false },
    { index: 2, headline: 'Minutes', anchor: 'minutes', hasId: true },
  ]);
});

test('withStoryId picks a unique id, and keeps an existing one', () => {
  const r = withStoryId(TEXT, 0);
  assert.equal(r.id, 'minutes-2');
  assert.equal(storiesOf(r.text)[0]!.anchor, 'minutes-2');
  assert.deepEqual(withStoryId(TEXT, 2), { text: TEXT, id: 'minutes' });
});

test('linkTargets: continued, teaser src and body links; externals ignored', () => {
  const t = '--- story\nheadline: A\ncontinued: /a#s\n---\nSee [b](/b/c#x), [c](/c?q=1), [e](https://e.com/z), [p](//cdn/x).\n\n--- teaser\nsrc: d#k\n---\n';
  assert.deepEqual(linkTargets(t).sort(), ['/a', '/b/c', '/c', '/d']);
});
