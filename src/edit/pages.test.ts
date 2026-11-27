import { test } from 'node:test';
import assert from 'node:assert/strict';
import { planNewPage } from './pages.ts';

const has = (...files: string[]) => async (f: string) => files.includes(f);

test('planNewPage: create, go, errors', async () => {
  assert.deepEqual(await planNewPage('/bus-shelter', has()), { kind: 'create', site: '/bus-shelter', file: 'bus-shelter.md' });
  assert.deepEqual(await planNewPage(' /news/ ', has('news.md')), { kind: 'go', site: '/news', file: 'news.md' });
  assert.deepEqual(await planNewPage('/news', has('news/index.md')), { kind: 'go', site: '/news', file: 'news/index.md' });
  assert.deepEqual(await planNewPage('/', has()), { kind: 'error', message: 'Pick a path other than the front page' });
  assert.deepEqual(await planNewPage('/../x', has()), { kind: 'error', message: 'Not a valid page path' });
  assert.deepEqual(await planNewPage('news', has()), { kind: 'error', message: 'Not a valid page path' });
  assert.deepEqual(await planNewPage('//evil', has()), { kind: 'error', message: 'Not a valid page path' });
});
