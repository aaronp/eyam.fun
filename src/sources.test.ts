import { test } from 'node:test';
import assert from 'node:assert/strict';
import { localSource, githubSource, memorySource, parseSourceSpec, createSource } from './sources.ts';

function stub(status: number, body = '', headers?: HeadersInit) {
  const orig = globalThis.fetch;
  globalThis.fetch = (async () => new Response(body, { status, headers })) as typeof fetch;
  return () => { globalThis.fetch = orig; };
}

test('local urls', () => {
  const s = localSource('/content');
  assert.equal(s.url('news/a.md'), '/content/news/a.md');
  assert.equal(s.url('news/a.md', 'live'), '/content/news/a.md');
  assert.equal(s.url('news/a.md', 'T'), '/content/@T/news/a.md');
  assert.equal(s.url('a b/é.md'), '/content/a%20b/%C3%A9.md');
});

test('github urls', () => {
  assert.equal(githubSource('o', 'r', 'site').url('a.md', 'v1'), 'https://raw.githubusercontent.com/o/r/v1/site/a.md');
  assert.equal(githubSource('o', 'r', 'site').url('a.md'), 'https://raw.githubusercontent.com/o/r/HEAD/site/a.md');
  assert.equal(githubSource('o', 'r').url('a.md'), 'https://raw.githubusercontent.com/o/r/HEAD/a.md');
});

test('404 is null, 500 throws', async () => {
  let restore = stub(404);
  try { assert.equal(await localSource('/c').get('a.md'), null); } finally { restore(); }
  restore = stub(500);
  try { await assert.rejects(localSource('/c').get('a.md'), /500/); } finally { restore(); }
  restore = stub(200, '<html>', { 'content-type': 'text/html' });
  try { assert.equal(await localSource('/c').get('a.md'), null); } finally { restore(); }
  restore = stub(200, 'hi');
  try { assert.equal(await githubSource('o', 'r').get('a.md'), 'hi'); } finally { restore(); }
});

test('memory', async () => {
  const m = memorySource({ 'a.md': 'x', '@T/a.md': 'y' });
  assert.equal(await m.get('a.md'), 'x');
  assert.equal(await m.get('a.md', 'live'), 'x');
  assert.equal(await m.get('a.md', 'T'), 'y');
  assert.equal(await m.get('b.md'), null);
  assert.equal(await m.get('constructor'), null);
  assert.equal(m.url('a.md', 'T'), 'mem:/@T/a.md');
});

test('specs', () => {
  assert.deepEqual(parseSourceSpec('github:o/r@abc'), { spec: 'github:o/r', recorded: 'abc' });
  assert.deepEqual(parseSourceSpec('local:/content/parts'), { spec: 'local:/content/parts' });
  assert.deepEqual(parseSourceSpec('github:o/r/a@b/c'), { spec: 'github:o/r/a@b/c' });
  assert.throws(() => createSource('ftp:x'), /unknown source/);
  assert.equal(createSource('local:/content/parts').url('a.md'), '/content/parts/a.md');
  assert.equal(createSource('github:o/r/sub/dir').url('a.md'), 'https://raw.githubusercontent.com/o/r/HEAD/sub/dir/a.md');
  assert.throws(() => createSource('github:o'), /github/);
});
