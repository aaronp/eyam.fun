import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { blobSha, githubStore, StoreConflict, text } from './store.ts';
import { localStore } from './local-store.ts';

const enc = (s: string) => new TextEncoder().encode(s);
const b64 = (s: string) => btoa(s);

test('blobSha matches git', async () => {
  assert.equal(await blobSha(enc('hello\n')), 'ce013625030ba8dba906f756967f9e9ca394464a');
});

test('localStore reads, commits, nests, refuses escapes', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'store-'));
  try {
    const s = localStore(dir);
    assert.equal(await s.read('a.md'), null);
    assert.equal(await s.commit([{ path: 'x/y/a.md', bytes: enc('hi\n') }], 'm'), 'local');
    const got = await s.read('x/y/a.md');
    assert.equal(text(got!), 'hi\n');
    assert.equal(got!.sha, await blobSha(enc('hi\n')));
    assert.equal(await s.hasBranch('any'), true);
    await assert.rejects(s.commit([{ path: '../evil.md', bytes: enc('x') }], 'm'));
    await assert.rejects(s.read('../evil.md'));
    await assert.rejects(s.commit([{ path: 'x/y/a.md', bytes: enc('new') }], 'm', undefined, { 'x/y/a.md': 'stale' }), StoreConflict);
    await assert.rejects(s.commit([{ path: 'x/y/a.md', bytes: enc('new') }], 'm', undefined, { 'x/y/a.md': null }), StoreConflict);
    assert.equal(text((await s.read('x/y/a.md'))!), 'hi\n');
    await s.commit([{ path: 'x/y/a.md', bytes: enc('new') }, { path: 'b.md', bytes: enc('b') }], 'm', undefined, { 'x/y/a.md': got!.sha, 'b.md': null });
    assert.equal(text((await s.read('x/y/a.md'))!), 'new');
  } finally {
    await rm(dir, { recursive: true });
  }
});

function fake(handler: (method: string, url: string, body: any) => { status: number; json?: unknown }) {
  const calls: { method: string; url: string; body: any; headers: Headers }[] = [];
  const f = (async (url: string, init: RequestInit = {}) => {
    const body = init.body ? JSON.parse(init.body as string) : undefined;
    const method = init.method ?? 'GET';
    calls.push({ method, url, body, headers: new Headers(init.headers) });
    const r = handler(method, url, body);
    return new Response(r.json === undefined ? null : JSON.stringify(r.json), { status: r.status });
  }) as unknown as typeof fetch;
  return { f, calls };
}
const API = 'https://api.github.com/repos/o/r';

test('githubStore read', async () => {
  const { f, calls } = fake((_m, url) =>
    url.includes('x.md') ? { status: 200, json: { content: b64('hé') .replace(/(.{4})/g, '$1\n'), encoding: 'base64', sha: 'abc' } } : { status: 404 });
  const s = githubStore({ repo: 'o/r', token: 'T', fetch: f });
  const got = await s.read('news/x.md');
  assert.equal(got!.sha, 'abc');
  assert.equal(calls[0]!.url, `${API}/contents/news/x.md?ref=main`);
  assert.equal(calls[0]!.headers.get('authorization'), 'Bearer T');
  assert.equal(calls[0]!.headers.get('user-agent'), 'eyam-editor');
  assert.equal(await s.read('nope.md', 'b'), null);
  assert.equal(await s.hasBranch('b'), false);
});

test('githubStore read falls back to the blob API for files over 1 MB', async () => {
  const { f, calls } = fake((_m, url) =>
    url.includes('/contents/big.jpg') ? { status: 200, json: { content: '', encoding: 'none', size: 3, sha: 'BIG' } }
      : url.endsWith('/git/blobs/BIG') ? { status: 200, json: { content: 'AP8B\n', encoding: 'base64', sha: 'BIG' } }
      : url.includes('/contents/odd.md') ? { status: 200, json: { content: 'x', encoding: 'utf-16', sha: 'O' } }
      : { status: 404 });
  const s = githubStore({ repo: 'o/r', token: 'T', fetch: f });
  const got = await s.read('big.jpg', 'live');
  assert.deepEqual([...got!.bytes], [0, 255, 1]);
  assert.equal(got!.sha, 'BIG');
  assert.equal(calls[1]!.url, `${API}/git/blobs/BIG`);
  await assert.rejects(s.read('odd.md'), /encoding/);
});

function commitHandler(patch: number) {
  return (m: string, url: string) => {
    if (m === 'GET' && url.endsWith('/git/ref/heads/main')) return { status: 200, json: { object: { sha: 'H' } } };
    if (m === 'GET' && url.endsWith('/git/commits/H')) return { status: 200, json: { tree: { sha: 'T0' } } };
    if (url.endsWith('/git/blobs')) return { status: 201, json: { sha: 'B' } };
    if (url.endsWith('/git/trees')) return { status: 201, json: { sha: 'T1' } };
    if (url.endsWith('/git/commits')) return { status: 201, json: { sha: 'C' } };
    if (m === 'PATCH') return { status: patch, json: {} };
    return { status: 500 };
  };
}

test('githubStore commit sequence', async () => {
  const { f, calls } = fake(commitHandler(200));
  const s = githubStore({ repo: 'o/r', token: 'T', fetch: f });
  assert.equal(await s.commit([{ path: 'a.md', bytes: enc('hi') }, { path: 'b.png', bytes: new Uint8Array([0, 255]) }], 'msg'), 'C');
  assert.deepEqual(calls.map((c) => `${c.method} ${c.url.slice(API.length)}`), [
    'GET /git/ref/heads/main', 'GET /git/commits/H', 'POST /git/blobs', 'POST /git/blobs',
    'POST /git/trees', 'POST /git/commits', 'PATCH /git/refs/heads/main',
  ]);
  assert.deepEqual(calls[2]!.body, { content: b64('hi'), encoding: 'base64' });
  assert.equal(calls[3]!.body.content, 'AP8=');
  assert.equal(calls[4]!.body.base_tree, 'T0');
  assert.deepEqual(calls[4]!.body.tree[0], { path: 'a.md', mode: '100644', type: 'blob', sha: 'B' });
  assert.deepEqual(calls[5]!.body.parents, ['H']);
  assert.equal(calls[6]!.body.force, false);
  assert.equal(calls[6]!.body.sha, 'C');
  for (const c of calls) {
    assert.equal(c.headers.get('authorization'), 'Bearer T');
    assert.equal(c.headers.get('user-agent'), 'eyam-editor');
  }
});

test('githubStore commit conflict on 422', async () => {
  const { f } = fake(commitHandler(422));
  const s = githubStore({ repo: 'o/r', token: 'T', fetch: f });
  await assert.rejects(s.commit([{ path: 'a.md', bytes: enc('x') }], 'm'), StoreConflict);
});

test('githubStore commit checks expectations at the head commit from one tree read', async () => {
  const tree = (truncated: boolean) => (url: string) =>
    url.endsWith('/git/trees/T0?recursive=1') ? { status: 200, json: { truncated, tree: [{ path: 'a.md', type: 'blob', sha: 'S1' }, { path: 'd.md', type: 'tree', sha: 'X' }] } }
      : url.includes('/contents/a.md?ref=H') ? { status: 200, json: { content: b64('x'), encoding: 'base64', sha: 'S1' } }
      : url.includes('/contents/') ? { status: 404 } : null;
  const handler = (m: string, url: string) => tree(false)(url) ?? commitHandler(200)(m, url);
  const bad = fake(handler);
  const s = githubStore({ repo: 'o/r', token: 'T', fetch: bad.f });
  await assert.rejects(s.commit([{ path: 'a.md', bytes: enc('y') }], 'm', undefined, { 'a.md': 'S0' }), (e: any) => e instanceof StoreConflict && e.path === 'a.md');
  await assert.rejects(s.commit([{ path: 'a.md', bytes: enc('y') }], 'm', undefined, { 'a.md': null }), StoreConflict);
  await assert.rejects(s.commit([{ path: 'n.md', bytes: enc('y') }], 'm', undefined, { 'n.md': 'S0' }), StoreConflict);
  await assert.rejects(s.commit([{ path: 'd.md', bytes: enc('y') }], 'm', undefined, { 'd.md': 'X' }), StoreConflict); // a directory is not a file
  assert.ok(!bad.calls.some((c) => c.method !== 'GET'), 'nothing written');
  const good = fake(handler);
  const g = githubStore({ repo: 'o/r', token: 'T', fetch: good.f });
  assert.equal(await g.commit([{ path: 'a.md', bytes: enc('y') }], 'm', undefined, { 'a.md': 'S1', 'n.md': null, 'd.md': null }), 'C');
  assert.deepEqual(good.calls.slice(0, 3).map((c) => `${c.method} ${c.url.slice(API.length)}`), [
    'GET /git/ref/heads/main', 'GET /git/commits/H', 'GET /git/trees/T0?recursive=1',
  ]);
  assert.equal(good.calls.at(-1)!.body.force, false);
  // a truncated tree falls back to reading each expected file at the head
  const trunc = fake((m, url) => tree(true)(url) ?? commitHandler(200)(m, url));
  const t = githubStore({ repo: 'o/r', token: 'T', fetch: trunc.f });
  await assert.rejects(t.commit([{ path: 'a.md', bytes: enc('y') }], 'm', undefined, { 'a.md': 'S0' }), StoreConflict);
  assert.equal(await t.commit([{ path: 'a.md', bytes: enc('y') }], 'm', undefined, { 'a.md': 'S1', 'n.md': null }), 'C');
  assert.ok(trunc.calls.some((c) => c.url.endsWith('/contents/a.md?ref=H')));
});

test('githubStore list gives blob paths on the branch', async () => {
  const { f } = fake((_m, url) =>
    url === `${API}/git/ref/heads/main` ? { status: 200, json: { object: { sha: 'c1' } } }
      : url === `${API}/git/commits/c1` ? { status: 200, json: { tree: { sha: 't1' } } }
      : url === `${API}/git/trees/t1?recursive=1` ? { status: 200, json: { truncated: false, tree: [{ path: 'd/b.md', type: 'blob' }, { path: 'd', type: 'tree' }, { path: 'a.md', type: 'blob' }] } }
      : { status: 404 });
  assert.deepEqual(await githubStore({ repo: 'o/r', token: 'T', fetch: f }).list(), ['a.md', 'd/b.md']);
});

test('githubStore list refuses a truncated tree', async () => {
  const { f } = fake((_m, url) =>
    url.includes('/git/ref/') ? { status: 200, json: { object: { sha: 'c1' } } }
      : url.includes('/git/commits/') ? { status: 200, json: { tree: { sha: 't1' } } }
      : { status: 200, json: { truncated: true, tree: [] } });
  await assert.rejects(githubStore({ repo: 'o/r', token: 'T', fetch: f }).list(), /truncated/);
});

test('localStore list gives file paths', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'store-'));
  try {
    const s = localStore(dir);
    await s.commit([{ path: 'd/b.md', bytes: enc('b') }, { path: 'a.md', bytes: enc('a') }], 'm');
    assert.deepEqual(await s.list(), ['a.md', 'd/b.md']);
  } finally {
    await rm(dir, { recursive: true });
  }
});
