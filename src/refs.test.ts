import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseRef, resolvePath, versionFor } from './refs.ts';

test('parseRef', () => {
  assert.deepEqual(parseRef('news/a.md'), { path: 'news/a.md' });
  assert.deepEqual(parseRef('sport:results.md@v12'), { source: 'sport', path: 'results.md', tag: 'v12' });
  assert.equal(parseRef('weather:today.md@latest').tag, 'latest');
  assert.deepEqual(parseRef('@T/a.md'), { path: '@T/a.md' });
});

test('resolvePath', () => {
  assert.equal(resolvePath('news/index.md', 'images/a.jpg'), 'news/images/a.jpg');
  assert.equal(resolvePath('news/index.md', '/images/a.jpg'), 'images/a.jpg');
  assert.equal(resolvePath('news/x/a.md', '../b.md'), 'news/b.md');
  assert.throws(() => resolvePath('a.md', '../b.md'), /outside/);
});

test('versionFor main', () => {
  const ctx = { issue: 'T', pagePin: 'P', recorded: {} };
  assert.equal(versionFor('main', 'v1', ctx), 'v1');
  assert.equal(versionFor('main', undefined, ctx), 'P');
  assert.equal(versionFor('main', undefined, { issue: 'T', recorded: {} }), 'T');
  assert.equal(versionFor('main', undefined, { recorded: {} }), 'live');
  assert.equal(versionFor('main', 'latest', ctx), undefined);
});

test('versionFor other', () => {
  assert.equal(versionFor('sport', undefined, { issue: 'T', recorded: { sport: 'abc' } }), 'abc');
  assert.equal(versionFor('sport', undefined, { issue: 'T', recorded: {} }), 'live');
  assert.equal(versionFor('sport', 'latest', { recorded: { sport: 'abc' } }), undefined);
});
