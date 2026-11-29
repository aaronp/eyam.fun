import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ApiError, createApi, type Api } from './api.ts';
import { EditSession, checkSitePath, insert, menuOf, move, newPageText, remove, reorderedNames, setDisplay, setMenu, setMenuEntry, setPageSetting, setPreset, type MenuEntry } from './model.ts';
import { parseFile } from '../parse.ts';
import { editBlock, readDoc, writeDoc } from '../doc.ts';
import { memorySource } from '../sources.ts';

const TEXT = '---\ntitle: T\n---\n\n--- story\nheadline: A\n---\nOne\n\n--- story\nheadline: B\ncolumns: 2\n---\nTwo\n\n--- story\nheadline: C\n---\nThree\n\n';

function fakeApi(files: Record<string, string>, opts: { saveFails?: number } = {}) {
  const calls = { file: [] as string[], save: [] as unknown[] };
  let n = 0;
  const api = {
    file: async (p: string) => {
      calls.file.push(p);
      if (!(p in files)) throw new ApiError(404, { error: 'not found' });
      return { text: files[p]!, sha: `sha-${p}-${n}` };
    },
    save: async (list: { path: string; text: string; baseSha: string | null }[]) => {
      calls.save.push(list);
      if (opts.saveFails) throw new ApiError(409, { error: 'changed since you opened it', path: list[0]!.path });
      n++;
      for (const f of list) files[f.path] = f.text;
      return { commit: 'c', files: list.map((f) => ({ path: f.path, sha: `sha-${f.path}-${n}` })) };
    },
  } as unknown as Api;
  return { api, calls };
}

test('source serves unsaved edits, else api.file; 404 is null; tags go to base', async () => {
  const { api, calls } = fakeApi({ 'a.md': TEXT });
  const s = new EditSession(api);
  const src = s.source(memorySource({ '@v1/a.md': 'tagged' }));
  assert.equal(await src.get('a.md'), TEXT);
  assert.equal(await src.get('nope.md'), null);
  assert.equal(await src.get('a.md', 'v1'), 'tagged');
  assert.equal(await s.source(memorySource({ 'games/x.json': '{}' })).get('games/x.json'), '{}'); // non-.md: base
  await src.get('a.md');
  assert.deepEqual(calls.file, ['a.md', 'nope.md']); // cached
  s.update('a.md', setPreset(await s.doc('a.md'), 'wide'));
  assert.match((await src.get('a.md'))!, /layout: wide/);
});

test('doc of a missing file throws; other errors propagate and are retried', async () => {
  const { api } = fakeApi({});
  await assert.rejects(new EditSession(api).doc('x.md'));
  let fail = true;
  const flaky = { file: async () => { if (fail) throw new ApiError(500, null); return { text: TEXT, sha: 's' }; } } as unknown as Api;
  const s = new EditSession(flaky);
  await assert.rejects(s.doc('a.md'), (e: ApiError) => e.status === 500);
  fail = false;
  assert.equal(writeDoc(await s.doc('a.md')), TEXT);
});

test('open and update with an unchanged doc is not dirty', async () => {
  const s = new EditSession(fakeApi({ 'a.md': TEXT }).api);
  s.update('a.md', await s.doc('a.md'));
  assert.deepEqual(s.dirty(), []);
});

test('layout helpers keep untouched raw', async () => {
  const d = readDoc(TEXT);
  const raws = d.blocks.map((b) => b.raw);
  const m = move(d, 0, 1);
  assert.deepEqual(m.blocks.map((b) => b.raw), [raws[1], raws[0], raws[2]]);
  assert.equal(move(d, 0, -1), d);
  const r = remove(d, 1);
  assert.deepEqual(r.blocks.map((b) => b.raw), [raws[0], raws[2]]);
  const i = insert(d, 1, { type: 'story', meta: { headline: 'N' }, body: 'x' });
  assert.deepEqual(i.blocks.map((b) => b.raw), [raws[0], null, raws[1], raws[2]]);
  const sd = setDisplay(d, 0, 'size', 'lead');
  assert.deepEqual(sd.blocks.map((b) => b.raw), [null, raws[1], raws[2]]);
  assert.equal(sd.blocks[0]!.block.meta.size, 'lead');
  assert.equal(setDisplay(sd, 0, 'size', null).blocks[0]!.block.meta.size, undefined);
  assert.equal(setDisplay(d, 1, 'columns', '2'), d); // same value: untouched
  assert.equal(setDisplay(d, 1, 'columns', '3').blocks[1]!.block.meta.columns, '3');
});

test('setPreset writes layout: in the head', () => {
  const d = setPreset(readDoc(TEXT), 'wide');
  assert.match(writeDoc(d), /^---\ntitle: T\nlayout: wide\n---\n/);
  assert.equal(writeDoc(setPreset(d, null)), TEXT);
});

test('failed save keeps edits', async () => {
  const s = new EditSession(fakeApi({ 'a.md': TEXT }, { saveFails: 1 }).api);
  const d = setPreset(await s.doc('a.md'), 'wide');
  s.update('a.md', d);
  await assert.rejects(s.save(), (e: ApiError) => e.status === 409);
  assert.deepEqual(s.dirty(), ['a.md']);
  assert.equal(await s.source(memorySource({})).get('a.md'), writeDoc(d));
});

test('successful save clears dirty and uses returned shas next time', async () => {
  const { api, calls } = fakeApi({ 'a.md': TEXT });
  const s = new EditSession(api);
  s.update('a.md', setPreset(await s.doc('a.md'), 'wide'));
  await s.save();
  assert.deepEqual(s.dirty(), []);
  assert.equal((calls.save[0] as { baseSha: string }[])[0]!.baseSha, 'sha-a.md-0');
  s.update('a.md', setPreset(await s.doc('a.md'), 'narrow'));
  await s.save();
  assert.equal((calls.save[1] as { baseSha: string }[])[0]!.baseSha, 'sha-a.md-1');
});

test('a New page stub linked by a teaser or body link saves', async () => {
  const { api } = fakeApi({ 'a.md': TEXT });
  const s = new EditSession(api);
  const d = await s.doc('a.md');
  s.create('new.md', newPageText('New'));
  s.update('a.md', insert(d, 0, { type: 'teaser', meta: { src: '/new#a' }, body: '' }));
  assert.deepEqual(s.dirty(), ['a.md', 'new.md']);
  s.update('a.md', d);
  assert.deepEqual(s.dirty(), []);
  s.update('a.md', editBlock(d, 0, { ...d.blocks[0]!.block, body: 'see [x](/new)' }));
  assert.deepEqual(s.dirty(), ['a.md', 'new.md']);
});

test('a folder-index stub is kept while another file links its site path', async () => {
  const { api } = fakeApi({ 'a.md': TEXT });
  const s = new EditSession(api);
  const d = await s.doc('a.md');
  s.create('x/index.md', newPageText('X'));
  s.update('a.md', setDisplay(d, 0, 'continued', '/x')); // newPage() returns sitePathOf('x/index.md')
  assert.deepEqual(s.dirty(), ['a.md', 'x/index.md']);
});

test('an untouched new page is saved only while a block continues on it', async () => {
  const { api } = fakeApi({ 'a.md': TEXT });
  const s = new EditSession(api);
  const d = await s.doc('a.md');
  s.create('news/x.md', newPageText('X'));
  assert.deepEqual(s.dirty(), []); // created, not linked yet (or abandoned)
  const link = (v: string) => setDisplay(d, 0, 'continued', v);
  s.update('a.md', link('/news/x'));
  assert.deepEqual(s.dirty(), ['a.md', 'news/x.md']);
  s.update('a.md', link('/news/y')); // switched away
  assert.deepEqual(s.dirty(), ['a.md']);
  s.update('news/x.md', readDoc(newPageText('X') + 'more\n')); // edited: kept
  assert.deepEqual(s.dirty(), ['a.md', 'news/x.md']);
});

test('create saves with baseSha null', async () => {
  const { api, calls } = fakeApi({ 'a.md': TEXT });
  const s = new EditSession(api);
  s.create('new.md', newPageText('Hi'));
  s.update('a.md', setDisplay(await s.doc('a.md'), 0, 'continued', '/new'));
  assert.deepEqual(s.dirty(), ['new.md', 'a.md']);
  assert.equal(await s.source(memorySource({})).get('new.md'), '---\ntitle: Hi\n---\n\n--- story\nheadline: Hi\n---\nWrite here.\n');
  await s.save();
  assert.equal((calls.save[0] as { baseSha: null }[])[0]!.baseSha, null);
});

test('createApi sends the token and maps errors', async () => {
  const seen: { url: string; init: RequestInit }[] = [];
  const f = (async (url: string, init: RequestInit) => {
    seen.push({ url, init });
    return url.includes('/file') ? Response.json({ error: 'not found' }, { status: 404 }) : Response.json({ path: 'images/x-1.png' });
  }) as unknown as typeof fetch;
  const api = createApi('tok', f);
  await assert.rejects(api.file('a.md'), (e: ApiError) => e.status === 404 && e.message === 'not found');
  assert.deepEqual(await api.upload('a.md', 'x', new Blob(['z'], { type: 'image/png' })), { path: 'images/x-1.png' });
  assert.equal(seen[1]!.url, '/api/upload?page=a.md&slug=x');
  assert.equal((seen[1]!.init.headers as Record<string, string>).authorization, 'Bearer tok');
});

const PAPER = '---\r\nname: X\r\nsources:\r\n  weather: local:/content/parts\r\n# keep me\r\nsections:\r\n  Front page: /\r\n  News: /news\r\nimprint: Y\r\n---\r\n';
test('menu helpers', () => {
  const e: MenuEntry[] = [['News', '/news'], ['Old news', '/news'], ['Sport', '/sport']];
  assert.deepEqual(setMenuEntry(e, '/news', null), [['Sport', '/sport']]);
  assert.deepEqual(setMenuEntry(e, '/news', 'Latest'), [['Latest', '/news'], ['Old news', '/news'], ['Sport', '/sport']]);
  assert.deepEqual(setMenuEntry(e, '/x', 'X').at(-1), ['X', '/x']);
  assert.deepEqual(reorderedNames([['2026', '/y'], ['A', '/a'], ['07', '/z']]), ['2026']);
  assert.equal(checkSitePath(' /a/b/ '), '/a/b');
  assert.equal(checkSitePath('//evil'), null);
  assert.equal(checkSitePath('/../x'), null);
  assert.equal(checkSitePath('news'), null);
});
test('round trip: parseFile sees the written sections', () => {
  const d = setMenu(readDoc(PAPER), [['A', '/a']]);
  assert.deepEqual(menuOf(d), [['A', '/a']]);
  assert.deepEqual(parseFile(writeDoc(d)).meta.sections, { A: '/a' });
  assert.deepEqual(parseFile(writeDoc(d)).meta.sources, { weather: 'local:/content/parts' });
});
test('setPageSetting', () => {
  const d = setPageSetting(readDoc('---\ntitle: T\n---\nx\n'), 'style', 'tabloid');
  assert.equal(writeDoc(d), '---\ntitle: T\nstyle: tabloid\n---\nx\n');
  assert.equal(writeDoc(setPageSetting(d, 'style', null)), '---\ntitle: T\n---\nx\n');
});

test('a page created on purpose (keep) is saved even when nothing links to it', async () => {
  const s = new EditSession(fakeApi({ 'index.md': TEXT }).api);
  s.create('bus-shelter.md', newPageText('Bus shelter'), { keep: true });
  assert.deepEqual(s.dirty(), ['bus-shelter.md']);
});
