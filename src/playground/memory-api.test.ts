import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ApiError } from '../edit/api.ts';
import { memorySource } from '../sources.ts';
import { memoryApi } from './memory-api.ts';

/** A Storage backed by a Map; setItem throws past `quota` characters in total. */
function fakeStorage(quota = Infinity): Storage {
  const m = new Map<string, string>();
  return {
    get length() { return m.size; },
    clear: () => m.clear(),
    key: (i) => [...m.keys()][i] ?? null,
    getItem: (k) => m.get(k) ?? null,
    removeItem: (k) => void m.delete(k),
    setItem: (k, v) => {
      const size = [...m].reduce((n, [kk, vv]) => n + (kk === k ? 0 : vv.length), 0) + v.length;
      if (size > quota) throw new DOMException('full', 'QuotaExceededError');
      m.set(k, v);
    },
  };
}
const SAMPLE: Record<string, string> = { 'index.md': '---\ntitle: T\n---\n', 'news/index.md': '---\ntitle: N\n---\n' };
const fakeFetch = (async (url: string) => {
  const p = String(url).replace(/^\/content\//, '');
  return Object.hasOwn(SAMPLE, p)
    ? new Response(SAMPLE[p], { headers: { 'content-type': 'text/markdown' } })
    : new Response('<!doctype html>', { status: 200, headers: { 'content-type': 'text/html' } });
}) as typeof fetch;
const make = (storage = fakeStorage()) => memoryApi({ storage, fetch: fakeFetch });
const status = async (p: Promise<unknown>) => { try { await p; return 0; } catch (e) { return e instanceof ApiError ? e.status : -1; } };

test('me: admin everywhere', async () => {
  const me = await make().api.me('x.md');
  assert.deepEqual(me.rights, { layout: true, edit: true });
  assert.equal(me.canCreate, true);
});

test('file falls back to the sample; missing is 404', async () => {
  const { api } = make();
  assert.equal((await api.file('index.md')).text, SAMPLE['index.md']);
  assert.equal(await status(api.file('nope.md')), 404);
});

test('save round trip, then 409 on stale or null baseSha', async () => {
  const { api } = make();
  const f = await api.file('index.md');
  const r = await api.save([{ path: 'index.md', text: 'new', baseSha: f.sha }]);
  const g = await api.file('index.md');
  assert.equal(g.text, 'new');
  assert.equal(r.files[0]!.sha, g.sha);
  assert.notEqual(g.sha, f.sha);
  await assert.rejects(api.save([{ path: 'index.md', text: 'x', baseSha: f.sha }]), (e: unknown) =>
    e instanceof ApiError && e.status === 409 && (e.body as { path: string }).path === 'index.md');
  assert.equal(await status(api.save([{ path: 'news/index.md', text: 'x', baseSha: null }])), 409);
  assert.equal(await status(api.save([{ path: 'brand-new.md', text: 'x', baseSha: null }])), 0);
});

test('quota failure is atomic', async () => {
  const storage = fakeStorage(200);
  const m = memoryApi({ storage, fetch: fakeFetch });
  await m.api.save([{ path: 'a.md', text: 'small', baseSha: null }]);
  const before = { overlay: JSON.stringify(m.overlay()), stored: storage.getItem('eyam-playground') };
  await assert.rejects(m.api.save([{ path: 'b.md', text: 'x'.repeat(500), baseSha: null }]), (e: unknown) =>
    e instanceof ApiError && e.status === 507 && e.message === 'playground storage full');
  assert.equal(JSON.stringify(m.overlay()), before.overlay);
  assert.equal(storage.getItem('eyam-playground'), before.stored);
});

test('persists across instances; reset clears', async () => {
  const storage = fakeStorage();
  await memoryApi({ storage, fetch: fakeFetch }).api.save([{ path: 'a.md', text: 'kept', baseSha: null }]);
  const m2 = memoryApi({ storage, fetch: fakeFetch });
  assert.equal((await m2.api.file('a.md')).text, 'kept');
  m2.reset();
  assert.equal(await status(m2.api.file('a.md')), 404);
  assert.equal(await status(memoryApi({ storage, fetch: fakeFetch }).api.file('a.md')), 404);
});

test('upload naming and source urls', async () => {
  const m = make();
  const jpg = new Blob([new Uint8Array([0xff, 0xd8, 0xff, 0])], { type: 'image/jpeg' });
  assert.deepEqual(await m.api.upload('news/index.md', 'ph', jpg), { path: 'news/images/ph-1.jpg' });
  assert.deepEqual(await m.api.upload('news/index.md', 'ph', jpg), { path: 'news/images/ph-2.jpg' });
  assert.deepEqual(await m.api.upload('index.md', 'ph', new Blob(['x'], { type: 'image/png' })), { path: 'images/ph-1.png' });
  const src = m.source(memorySource({}));
  assert.match(src.url('news/images/ph-1.jpg'), /^data:image\/jpeg;base64,/);
  assert.equal(src.url('news/images/other.jpg'), 'mem:/news/images/other.jpg');
});

test('publish is a dry run', async () => {
  assert.deepEqual(await make().api.publish('index.md'), { carried: ['index.md'], skipped: [], dryRun: true });
});

test('pages: samples plus overlay pages', async () => {
  const { api } = memoryApi({ storage: fakeStorage(), fetch: fakeFetch, samples: ['index.md', 'layouts/front.md'] });
  await api.save([{ path: 'committee.md', text: 'x', baseSha: null }]);
  assert.deepEqual(await api.pages(), ['committee.md', 'index.md']);
});
