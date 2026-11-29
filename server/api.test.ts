import { test } from 'node:test';
import assert from 'node:assert/strict';
import { checkPath, handle } from './api.ts';
import { devRoutes, signDev, type Env } from './auth.ts';
import { blobSha, StoreConflict, type Store } from './store.ts';

const env: Env = { DEV_AUTH: '1', ADMIN_CLAIM: 'role:admin' };
const enc = (s: string) => new TextEncoder().encode(s);
const DAY = '---\ntitle: Day\n---\n--- story\nheadline: H\n---\nbody\n';

function memStore(init: Record<string, string> = {}, liveInit?: Record<string, string | Uint8Array>) {
  const reads: string[] = [];
  const files = new Map<string, Uint8Array>(Object.entries(init).map(([k, v]) => [k, enc(v)]));
  // undefined = no live branch; reads/commits on 'live' use this map, everything else the default branch
  const live = liveInit && new Map<string, Uint8Array>(Object.entries(liveInit).map(([k, v]) => [k, typeof v === 'string' ? enc(v) : v]));
  const on = (branch?: string) => {
    if (branch !== 'live') return files;
    if (!live) throw new Error('no live branch');
    return live;
  };
  const commits: { files: { path: string; bytes: Uint8Array }[]; message: string; branch?: string }[] = [];
  let fail: Error | undefined;
  let before: (() => void) | undefined; // runs inside commit, before expectations: simulates a concurrent write
  const store: Store = {
    local: false,
    async read(p, branch) {
      reads.push(branch === 'live' ? `live:${p}` : p);
      const b = on(branch).get(p);
      return b ? { bytes: b, sha: await blobSha(b) } : null;
    },
    async commit(fs, message, branch, expect = {}) {
      if (fail) throw fail;
      before?.();
      const m = on(branch);
      for (const [p, s] of Object.entries(expect))
        if ((m.has(p) ? await blobSha(m.get(p)!) : null) !== s) throw new StoreConflict('changed', p);
      commits.push({ files: fs, message, branch });
      for (const f of fs) m.set(f.path, f.bytes);
      return `c${commits.length}`;
    },
    async hasBranch(b) { return b !== 'live' || !!live; },
    async list(branch) { return [...on(branch).keys()].sort(); },
  };
  return { store, files, live, commits, reads, failWith: (e: Error) => (fail = e), beforeCommit: (f: () => void) => (before = f) };
}
const fixture = () => memStore({
  'index.md': '---\ncan-layout: role:editor\n---\n',
  'carnival/index.md': '---\ncan-edit: category:carnival, role:x\n---\n',
  'carnival/day.md': DAY,
});

const mint = async (as: string) =>
  (await devRoutes(new Request(`http://x/api/dev-login?as=${as}&return=/`), env))!.headers.get('location')!.split('#token=')[1]!;
const call = async (store: Store, as: string | null, path: string, init: RequestInit = {}) => {
  const headers = new Headers(init.headers);
  if (as) headers.set('authorization', `Bearer ${await mint(as)}`);
  const res = await handle(new Request(`http://x${path}`, { ...init, headers }), env, store);
  return { status: res.status, body: await res.json() as any };
};
const save = (store: Store, as: string, files: unknown) =>
  call(store, as, '/api/save', { method: 'POST', body: JSON.stringify({ files }) });
const sha = (s: string) => blobSha(enc(s));

test('401 without token, 404 unknown, dev routes 404 without DEV_AUTH', async () => {
  const { store } = fixture();
  assert.equal((await call(store, null, '/api/me')).status, 401);
  assert.equal((await call(store, null, '/api/save', { method: 'POST', body: '{}' })).status, 401);
  assert.equal((await call(store, 'admin', '/api/nope')).status, 404);
  for (const p of ['/api/dev-login?as=admin&return=/', '/api/dev-jwks'])
    assert.equal((await handle(new Request(`http://x${p}`), {}, store)).status, 404);
  assert.equal((await call(store, 'admin', '/api/save')).status, 404); // wrong method
});

test('me rights for admin and for category:carnival', async () => {
  const { store } = fixture();
  const a = await call(store, 'admin', '/api/me?path=carnival/day.md');
  assert.equal(a.body.sub, 'dev-admin');
  assert.ok(a.body.claims.includes('role:admin'));
  assert.deepEqual(a.body.rights, { layout: true, edit: true });
  assert.equal(a.body.canCreate, true);
  const c = await call(store, 'category:carnival', '/api/me?path=carnival/day.md');
  assert.deepEqual(c.body.rights, { layout: false, edit: true });
  assert.equal(c.body.canCreate, false);
  const bare = await call(store, 'category:carnival', '/api/me');
  assert.equal(bare.status, 200);
  assert.equal(bare.body.rights, undefined);
});

test('file returns text and sha, 404 when missing', async () => {
  const { store } = fixture();
  const r = await call(store, 'editor', '/api/file?path=carnival/day.md');
  assert.deepEqual(r.body, { text: DAY, sha: await sha(DAY) });
  assert.equal((await call(store, 'editor', '/api/file?path=carnival/none.md')).status, 404);
});

test('save happy path commits once with both files and returns new shas', async () => {
  const m = fixture();
  const day2 = DAY.replace('body', 'new body');
  const idx2 = '---\ncan-layout: role:editor\ntitle: Home\n---\n';
  const r = await save(m.store, 'editor', [
    { path: 'carnival/day.md', text: day2, baseSha: await sha(DAY) },
    { path: '/index.md', text: idx2, baseSha: await sha('---\ncan-layout: role:editor\n---\n') },
  ]);
  assert.equal(r.status, 200, JSON.stringify(r.body));
  assert.equal(m.commits.length, 1);
  assert.deepEqual(m.commits[0]!.files.map((f) => f.path), ['carnival/day.md', 'index.md']);
  assert.equal(m.commits[0]!.message, 'Edit carnival/day.md, index.md (dev-editor)');
  assert.deepEqual(r.body, { commit: 'c1', files: [{ path: 'carnival/day.md', sha: await sha(day2) }, { path: 'index.md', sha: await sha(idx2) }] });
});

test('save 409 on stale baseSha', async () => {
  const m = fixture();
  const r = await save(m.store, 'admin', [{ path: 'carnival/day.md', text: 'x', baseSha: await sha('old') }]);
  assert.equal(r.status, 409);
  assert.deepEqual(r.body, { error: 'changed since you opened it', path: 'carnival/day.md' });
  assert.equal(m.commits.length, 0);
  const n = await save(m.store, 'admin', [{ path: 'carnival/day.md', text: 'x', baseSha: null }]);
  assert.equal(n.status, 409);
  assert.equal(m.commits.length, 0);
});

test('creating a new file needs canCreate', async () => {
  const m = fixture();
  const f = [{ path: 'carnival/new.md', text: '---\ntitle: N\n---\n', baseSha: null }];
  const c = await save(m.store, 'category:carnival', f);
  assert.equal(c.status, 403);
  assert.equal(c.body.need, 'layout');
  assert.equal((await save(m.store, 'editor', f)).status, 200);
  assert.equal(m.commits.length, 1);
});

test('content editor cannot escalate', async () => {
  const m = fixture();
  const base = await sha(DAY);
  for (const text of [DAY.replace('headline: H', 'headline: H\nfit: clip'), DAY.replace('title: Day', 'title: Day\ncan-layout: category:carnival')]) {
    const r = await save(m.store, 'category:carnival', [{ path: 'carnival/day.md', text, baseSha: base }]);
    assert.equal(r.status, 403);
    assert.equal(r.body.need, 'layout');
  }
  assert.equal(m.commits.length, 0);
  const ok = await save(m.store, 'category:carnival', [{ path: 'carnival/day.md', text: DAY.replace('body', 'b2'), baseSha: base }]);
  assert.equal(ok.status, 200);
  const no = await save(m.store, 'editor', [{ path: 'carnival/day.md', text: 'y', baseSha: base }]);
  assert.equal(no.status, 409); // base moved after the save above
});

test('can-edit only cannot change a layout file', async () => {
  const L = 'page rows\n  a\n';
  const m = memStore({ 'index.md': '---\ncan-layout: role:editor\ncan-edit: category:writer\n---\n', 'layouts/front.md': L });
  const r = await save(m.store, 'category:writer', [{ path: 'layouts/front.md', text: 'page rows\n  b\n', baseSha: await sha(L) }]);
  assert.equal(r.status, 403); assert.equal(r.body.need, 'layout');
  assert.equal((await save(m.store, 'editor', [{ path: 'layouts/front.md', text: 'page rows\n  b\n', baseSha: await sha(L) }])).status, 200);
});

test('no rights at all → 403 need edit', async () => {
  const m = memStore({ 'a.md': DAY });
  const r = await save(m.store, 'category:carnival', [{ path: 'a.md', text: DAY.replace('body', 'x'), baseSha: await sha(DAY) }]);
  assert.equal(r.status, 403);
  assert.equal(r.body.need, 'edit');
});

test('rejects bad paths', async () => {
  const m = fixture();
  for (const p of ['../x.md', '%2e%2e/x.md', 'a\\b.md', 'x.txt', 'a/.md', '', 'a/\x7f.md']) {
    const r = await save(m.store, 'admin', [{ path: p, text: 'x', baseSha: null }]);
    assert.equal(r.status, 400, p);
    assert.equal((await call(m.store, 'admin', `/api/file?path=${encodeURIComponent(p)}`)).status, 400, p);
  }
  assert.equal(m.commits.length, 0);
  assert.equal(checkPath('/abs.md', 'md'), 'abs.md');
  assert.equal(checkPath('images/../../x.png', 'image'), null);
  assert.equal(checkPath('a/images/x-1.png', 'image'), 'a/images/x-1.png');
  assert.equal(checkPath('a/x.png', 'image'), null);
  assert.equal(checkPath('x.md', 'image'), null);
  assert.equal((await save(m.store, 'admin', [{ path: '/abs.md', text: 'x', baseSha: null }])).status, 200);
});

test('save body shape and size limits', async () => {
  const m = fixture();
  const one = { path: 'z.md', text: 'x', baseSha: null };
  for (const files of [[], 'x', null, [{ ...one, text: 1 }], [{ ...one, baseSha: 2 }], [{ path: 'z.md', text: 'x' }], [one, { ...one, path: '/z.md' }], Array(21).fill(one)])
    assert.equal((await save(m.store, 'admin', files)).status, 400, JSON.stringify(files).slice(0, 80));
  assert.equal((await save(m.store, 'admin', [{ ...one, text: 'x'.repeat(256 * 1024 + 1) }])).status, 400);
  assert.equal((await call(m.store, 'admin', '/api/save', { method: 'POST', body: 'not json' })).status, 400);
  assert.equal((await call(m.store, 'admin', '/api/save', { method: 'POST', body: 'x'.repeat(11 * 1024 * 1024) })).status, 413);
  assert.equal(m.commits.length, 0);
});

test('StoreConflict from commit → 409', async () => {
  const m = fixture();
  m.failWith(new StoreConflict('moved'));
  const r = await save(m.store, 'admin', [{ path: 'carnival/day.md', text: 'x', baseSha: await sha(DAY) }]);
  assert.deepEqual(r.body, { error: 'changed since you opened it', path: 'carnival/day.md' }); // PATCH-time: first path
  m.failWith(new Error('boom'));
  const err = console.error;
  console.error = () => {};
  try { assert.equal((await save(m.store, 'admin', [{ path: 'carnival/day.md', text: 'x', baseSha: await sha(DAY) }])).status, 500); } finally { console.error = err; }
});

const MAGIC: Record<string, number[]> = {
  'image/jpeg': [0xff, 0xd8, 0xff, 1], 'image/png': [0x89, 0x50, 0x4e, 0x47, 1],
  'image/webp': [...enc('RIFF'), 0, 0, 0, 0, ...enc('WEBP')],
};
const upload = (store: Store, as: string, q: string, type = 'image/jpeg', body: BodyInit = new Uint8Array(MAGIC[type] ?? [1, 2, 3])) =>
  call(store, as, `/api/upload?${q}`, { method: 'POST', headers: { 'content-type': type }, body });

test('upload naming skips existing -1', async () => {
  const m = fixture();
  m.files.set('carnival/images/parade-1.jpg', new Uint8Array([9]));
  const r = await upload(m.store, 'category:carnival', 'page=carnival/day.md&slug=parade');
  assert.equal(r.status, 200, JSON.stringify(r.body));
  assert.deepEqual(r.body, { path: 'carnival/images/parade-2.jpg' });
  assert.deepEqual([...m.commits[0]!.files[0]!.bytes], MAGIC['image/jpeg']);
  assert.equal(m.commits[0]!.message, 'Upload carnival/images/parade-2.jpg (dev-category:carnival)');
  const root = await upload(m.store, 'admin', 'page=index.md&slug=x', 'image/png');
  assert.deepEqual(root.body, { path: 'images/x-1.png' });
  assert.deepEqual((await upload(m.store, 'admin', 'page=index.md&slug=w', 'image/webp')).body, { path: 'images/w-1.webp' });
});

test('upload without can-edit → 403; bad input → 400/413/415', async () => {
  const m = fixture();
  const r = await upload(m.store, 'category:carnival', 'page=index.md&slug=x');
  assert.equal(r.status, 403);
  assert.equal(r.body.need, 'edit');
  assert.equal((await upload(m.store, 'admin', 'page=index.md&slug=x', 'image/gif')).status, 415);
  assert.equal((await upload(m.store, 'admin', 'page=index.md&slug=Bad_Slug')).status, 400);
  assert.equal((await upload(m.store, 'admin', 'page=../index.md&slug=x')).status, 400);
  assert.equal((await upload(m.store, 'admin', 'page=index.md&slug=x', 'image/jpeg', new Uint8Array(2 * 1024 * 1024 + 1))).status, 413);
  assert.equal((await upload(m.store, 'admin', 'page=index.md&slug=x', 'image/jpeg', new Uint8Array(0))).status, 400);
  assert.equal((await upload(m.store, 'admin', 'page=index.md&slug=x', 'image/png', new Uint8Array(MAGIC['image/jpeg']!))).status, 415);
  assert.equal((await upload(m.store, 'admin', 'page=index.md&slug=x', 'image/webp', enc('RIFF0000WEBX'))).status, 415);
  for (let n = 1; n <= 50; n++) m.files.set(`images/full-${n}.jpg`, new Uint8Array([1]));
  assert.equal((await upload(m.store, 'admin', 'page=index.md&slug=full')).status, 409);
  assert.equal(m.commits.length, 0);
});

test('file changed between read and commit → 409, nothing committed', async () => {
  const m = fixture();
  m.beforeCommit(() => m.files.set('carnival/day.md', enc('someone else')));
  const r = await save(m.store, 'admin', [{ path: 'carnival/day.md', text: 'mine', baseSha: await sha(DAY) }]);
  assert.deepEqual(r.body, { error: 'changed since you opened it', path: 'carnival/day.md' });
  assert.equal(m.commits.length, 0);
  assert.equal(new TextDecoder().decode(m.files.get('carnival/day.md')), 'someone else');
});

test('upload lost name race retries with next n, gives up after 3', async () => {
  const m = fixture();
  let k = 0;
  m.beforeCommit(() => { if (k++ === 0) m.files.set('images/x-1.jpg', new Uint8Array([7])); });
  const r = await upload(m.store, 'admin', 'page=index.md&slug=x');
  assert.deepEqual(r.body, { path: 'images/x-2.jpg' });
  assert.equal(m.commits.length, 1);
  assert.deepEqual([...m.files.get('images/x-1.jpg')!], [7]);
  m.beforeCommit(() => m.files.set(`images/y-${++k}.jpg`, new Uint8Array([7])));
  k = 0;
  assert.equal((await upload(m.store, 'admin', 'page=index.md&slug=y')).status, 409);
  assert.equal(m.commits.length, 1);
});

test('permission metadata is read once per request', async () => {
  const m = fixture();
  const files = await Promise.all(['a', 'b', 'c'].map(async (n) => {
    m.files.set(`carnival/${n}.md`, enc(DAY));
    return { path: `carnival/${n}.md`, text: DAY.replace('body', 'x'), baseSha: await sha(DAY) };
  }));
  assert.equal((await save(m.store, 'category:carnival', files)).status, 200);
  assert.equal(m.reads.filter((p) => p === 'carnival/index.md').length, 1);
  assert.equal(m.reads.filter((p) => p === 'index.md').length, 1);
  assert.equal(m.reads.filter((p) => p === 'carnival/a.md').length, 1); // the baseSha check and its meta share one read
});

test('newlines in sub are stripped from commit messages', async () => {
  const m = fixture();
  const tok = await signDev({ role: 'admin' }, 'evil\r\nSigned-off-by: x', 'eyam-fun', '1h');
  const res = await handle(new Request('http://x/api/save', { method: 'POST', headers: { authorization: `Bearer ${tok}` },
    body: JSON.stringify({ files: [{ path: 'n.md', text: 'x', baseSha: null }] }) }), env, m.store);
  assert.equal(res.status, 200);
  assert.equal(m.commits[0]!.message, 'Edit n.md (evil Signed-off-by: x)');
});

const PAGE = `---
title: Day
---
--- story
headline: H
image: images/a.jpg
continued: /carnival/more
---
![b](images/b.png) ![w](https://x.example/y.jpg) ![g](images/gone.jpg)
--- include
src: box.md
---
--- include
src: /locked/box.md
---
--- include
src: weather:today.md
---
--- include
src: https://x.example/a.md
---
--- include
src: box.md@T
---
--- story
headline: Old
image: ../../x.jpg
continued: carnival/old
---
old
`;
const img = (n: number) => new Uint8Array([0xff, 0xd8, 0xff, n]);
const pubFixture = (liveInit: Record<string, string | Uint8Array> | null = { 'carnival/day.md': DAY, 'carnival/old/index.md': 'old' }) => {
  const m = memStore({
    'index.md': '---\ncan-layout: role:editor\n---\n',
    'paper.md': '---\nname: P\n---\n',
    'carnival/index.md': '---\ncan-edit: category:carnival\n---\n',
    'carnival/day.md': PAGE,
    'carnival/box.md': '--- include\nsrc: day.md\n---\n--- story\nimage: images/a.jpg\n---\nbox\n',
    'carnival/more.md': '--- story\nheadline: More\nimage: images/m.jpg\n---\nm\n',
    'carnival/old/index.md': 'old',
    'locked/index.md': '---\ncan-edit: role:other\n---\n',
    'locked/box.md': 'locked',
  }, liveInit ?? undefined);
  for (const [i, n] of ['a.jpg', 'b.png', 'm.jpg'].entries()) m.files.set(`carnival/images/${n}`, img(i));
  return m;
};
const publish = (store: Store, as: string, path: string) =>
  call(store, as, '/api/publish', { method: 'POST', body: JSON.stringify({ path }) });
const CARRIED = ['carnival/day.md', 'carnival/images/a.jpg', 'carnival/images/b.png', 'carnival/more.md', 'carnival/images/m.jpg', 'carnival/box.md'];
const SKIPPED = [
  { path: 'carnival/images/gone.jpg', reason: 'missing' },
  { path: 'locked/box.md', reason: 'no rights' },
  { path: 'carnival/box.md@T', reason: 'pinned' },
  { path: '../../x.jpg', reason: 'bad path' },
];

test('publish carries the page, its images, editable includes and new continued pages in one live commit', async () => {
  const m = pubFixture();
  const r = await publish(m.store, 'category:carnival', 'carnival/day.md');
  assert.equal(r.status, 200);
  assert.deepEqual(r.body, { commit: 'c1', carried: CARRIED, skipped: SKIPPED });
  assert.equal(m.commits.length, 1);
  const c = m.commits[0]!;
  assert.equal(c.branch, 'live');
  assert.equal(c.message, 'Publish carnival/day.md (dev-category:carnival)');
  assert.deepEqual(c.files.map((f) => f.path), CARRIED);
  for (const f of c.files) assert.deepEqual([...f.bytes], [...m.files.get(f.path)!]);
  assert.equal(new TextDecoder().decode(m.live!.get('carnival/old/index.md')), 'old');
});

test('publish of the root page also carries paper.md', async () => {
  const m = pubFixture();
  m.files.set('index.md', enc('---\ncan-layout: role:editor\n---\n![p](images/p.webp)\n'));
  m.files.set('images/p.webp', img(9));
  const r = await publish(m.store, 'editor', '/index.md');
  assert.deepEqual(r.body, { commit: 'c1', carried: ['index.md', 'images/p.webp', 'paper.md'], skipped: [] });
  assert.deepEqual(m.commits[0]!.files.map((f) => f.path), ['index.md', 'images/p.webp', 'paper.md']);
});

test('publish on a local store is a dry run', async () => {
  const m = pubFixture();
  const local: Store = { ...m.store, local: true, commit: () => assert.fail('no commit in dry run') };
  const r = await publish(local, 'category:carnival', 'carnival/day.md');
  assert.equal(r.status, 200);
  // local has no separate live branch: continued pages that exist are all listed
  assert.deepEqual(r.body, { carried: [...CARRIED, 'carnival/old/index.md'], skipped: SKIPPED, dryRun: true });
});

test('publish refusals: no live, no rights, missing page, bad path, live changed', async () => {
  const none = pubFixture(null);
  assert.deepEqual(await publish(none.store, 'admin', 'carnival/day.md'), { status: 409, body: { error: 'no live branch' } });
  const m = pubFixture();
  const no = await publish(m.store, 'category:other', 'carnival/day.md');
  assert.equal(no.status, 403);
  assert.equal(no.body.need, 'edit');
  assert.equal((await publish(m.store, 'admin', 'carnival/nope.md')).status, 404);
  assert.equal((await publish(m.store, 'admin', '../x.md')).status, 400);
  assert.equal((await call(m.store, 'admin', '/api/publish', { method: 'POST', body: 'nope' })).status, 400);
  m.beforeCommit(() => m.live!.set('carnival/box.md', enc('someone else')));
  const r = await publish(m.store, 'admin', 'carnival/day.md');
  assert.deepEqual(r, { status: 409, body: { error: 'changed since you opened it', path: 'carnival/box.md' } });
  assert.equal(m.commits.length, 0);
});

test('publish carries svg images, rights-checks images, tries <p>/index.md after a skipped <p>.md', async () => {
  const m = memStore({
    'index.md': '---\ncan-layout: role:editor\n---\n',
    'news/index.md': '---\ncan-edit: category:news\n---\n',
    'news/plague-walk.md': '--- story\nimage: images/walk.svg\n---\n![l](/locked/images/l.jpg)\n--- include\nsrc: more2.md\n---\n--- story\ncontinued: /news/more2\n---\nx\n',
    'news/images/walk.svg': '<svg/>',
    'news/more2/index.md': 'more',
    'locked/index.md': '---\ncan-edit: role:other\n---\n',
    'locked/images/l.jpg': 'l',
  }, {});
  const r = await publish(m.store, 'category:news', 'news/plague-walk.md');
  assert.deepEqual(r.body, {
    commit: 'c1',
    carried: ['news/plague-walk.md', 'news/images/walk.svg', 'news/more2/index.md'],
    skipped: [{ path: 'locked/images/l.jpg', reason: 'no rights' }, { path: 'news/more2.md', reason: 'missing' }],
  });
  // upload still refuses svg
  assert.equal(checkPath('news/images/walk.svg', 'image'), null);
});

test('publish refuses past MAX_PUBLISH_FILES referenced files, before any commit', async () => {
  const names = Array.from({ length: 12 }, (_, i) => `images/p${i}.png`);
  const m = memStore({ 'index.md': '---\ncan-layout: role:editor\n---\n', 'big.md': names.map((n) => `![x](${n})`).join('\n') }, {});
  for (const n of names) m.files.set(n, img(1));
  assert.deepEqual(await publish(m.store, 'admin', 'big.md'), { status: 413, body: { error: 'too many files to publish' } });
  assert.equal(m.commits.length, 0);
  m.files.set('big.md', enc(names.slice(1).map((n) => `![x](${n})`).join('\n')));
  assert.equal((await publish(m.store, 'admin', 'big.md')).body.carried.length, 12);
});

test('publish carries the page layout only when it is not live yet', async () => {
  const P = '---\nlayout: front\n---\n--- story\nheadline: H\n---\nb\n';
  const mk = (liveLayout: boolean) => memStore(
    { 'index.md': '---\ncan-layout: role:editor\n---\n', 'paper.md': '---\nname: P\n---\n', 'p.md': P, 'layouts/front.md': 'page\n' },
    liveLayout ? { 'layouts/front.md': 'old\n' } : {});
  const fresh = mk(false);
  assert.deepEqual((await publish(fresh.store, 'editor', 'p.md')).body.carried, ['p.md', 'layouts/front.md']);
  const live = mk(true);
  assert.deepEqual((await publish(live.store, 'editor', 'p.md')).body.carried, ['p.md']);
  assert.equal(new TextDecoder().decode(live.live!.get('layouts/front.md')), 'old\n');
  const preset = memStore({ 'index.md': '---\ncan-layout: role:editor\n---\n', 'p.md': '---\nlayout: big-picture\n---\nx\n' }, {});
  assert.deepEqual((await publish(preset.store, 'editor', 'p.md')).body.carried, ['p.md']);
});

test('pages lists page files, signed in only', async () => {
  const m = memStore(Object.fromEntries(['index.md', 'paper.md', 'committee.md', 'committee/index.md', 'layouts/front.md', '@2026-04-02/index.md',
    'parts/today.md', 'news/parts/x.md', 'news/images/a.jpg', '.github/x.md'].map((p) => [p, 'x'])));
  assert.equal((await call(m.store, null, '/api/pages')).status, 401);
  assert.deepEqual((await call(m.store, 'editor', '/api/pages')).body, { pages: ['committee.md', 'committee/index.md', 'index.md'] });
});

const TEASERS = (...srcs: string[]) => srcs.map((s) => `--- teaser\nsrc: ${s}\n---\n`).join('');
const teaserStore = (page: string, extra: Record<string, string> = {}, live: Record<string, string> = {}) =>
  memStore({ 'index.md': '---\ncan-layout: role:editor\n---\n', 'p.md': page, ...extra }, live);

test('publish carries a new teaser target, not a live one', async () => {
  const m = teaserStore(TEASERS('/new', '/old'), { 'new.md': 'n', 'old.md': 'o' }, { 'old.md': 'o' });
  const r = await publish(m.store, 'editor', 'p.md');
  assert.deepEqual(r.body.carried, ['p.md', 'new.md']);
  assert.ok(!m.reads.includes('live:old.md'));
});

test('teaser target forms', async () => {
  const m = memStore({
    'index.md': '---\ncan-layout: role:editor\n---\n', 'carnival/index.md': '---\ncan-edit: category:carnival\n---\n',
    'carnival/p.md': TEASERS('/carnival/new#x', '/carnival/gone', '/locked/a'),
    'carnival/new.md': 'n', 'locked/index.md': '---\ncan-edit: role:other\n---\n', 'locked/a.md': 'l' }, {});
  const r = await publish(m.store, 'category:carnival', 'carnival/p.md');
  assert.deepEqual(r.body.carried, ['carnival/p.md', 'carnival/new.md']);
  assert.deepEqual(r.body.skipped, [{ path: 'carnival/gone.md', reason: 'missing' }, { path: 'locked/a.md', reason: 'no rights' }]);
});

test('a dozen live link targets still publish', async () => {
  const ns = Array.from({ length: 12 }, (_, i) => `t${i}.md`);
  const files = Object.fromEntries(ns.map((n) => [n, 'x']));
  const m = teaserStore(TEASERS(...ns.map((n) => `/${n.slice(0, -3)}`)), files, files);
  const r = await publish(m.store, 'editor', 'p.md');
  assert.equal(r.status, 200);
  assert.deepEqual(r.body.carried, ['p.md']);
});

const MINUTES = '--- story\nheadline: Meeting minutes\n---\nb\n';
const MINUTES_ID = '--- story\nheadline: Meeting minutes\nid: minutes\n---\nb\n';

test('an anchored link to a live page carries it when live lacks the anchor', async () => {
  const m = teaserStore(TEASERS('/committee#minutes'), { 'committee.md': MINUTES_ID }, { 'committee.md': MINUTES });
  assert.deepEqual((await publish(m.store, 'editor', 'p.md')).body.carried, ['p.md', 'committee.md']);
});

test('an anchored link to a live page that has the anchor carries nothing', async () => {
  const m = teaserStore(TEASERS('/committee#minutes'), { 'committee.md': MINUTES_ID }, { 'committee.md': MINUTES_ID });
  assert.deepEqual((await publish(m.store, 'editor', 'p.md')).body.carried, ['p.md']);
});

test('a link without an anchor does not read the live copy', async () => {
  const m = teaserStore(TEASERS('/committee'), { 'committee.md': 'x' }, { 'committee.md': 'x' });
  assert.deepEqual((await publish(m.store, 'editor', 'p.md')).body.carried, ['p.md']);
  assert.ok(!m.reads.includes('live:committee.md'));
});
