import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ApiError, type Api, type SaveFile } from '../edit/api.ts';
import { doWrite, gitRm, planWrite } from './write.ts';

function fakeApi(stored: string[], o: { fileError?: ApiError; saveError?: ApiError } = {}) {
  const saves: SaveFile[][] = [];
  const api: Pick<Api, 'file' | 'pages' | 'save'> = {
    file: async (path) => {
      if (o.fileError) throw o.fileError;
      if (!stored.includes(path)) throw new ApiError(404, { error: 'not found', path });
      return { text: `old ${path}`, sha: `sha:${path}` };
    },
    pages: async () => stored.filter((p) => p.endsWith('.md')).filter((p) => p !== 'paper.md' && !p.startsWith('layouts/')),
    save: async (files) => {
      saves.push(files);
      if (o.saveError) throw o.saveError;
      return { commit: 'c', files: files.map((f) => ({ path: f.path, sha: 'new' })) };
    },
  };
  return { api, saves };
}
const STORED = ['index.md', 'paper.md', 'news/index.md', 'sport/index.md', 'layouts/front.md'];
const FILES = { 'committee.md': 'c', 'index.md': 'i', 'paper.md': 'p' };

test('planWrite splits create and replace', async () => {
  const plan = await planWrite(FILES, fakeApi(STORED).api);
  assert.deepEqual(plan.create, ['committee.md']);
  assert.deepEqual(plan.replace, ['index.md', 'paper.md']);
  assert.deepEqual(plan.files, [
    { path: 'committee.md', text: 'c', baseSha: null },
    { path: 'index.md', text: 'i', baseSha: 'sha:index.md' },
    { path: 'paper.md', text: 'p', baseSha: 'sha:paper.md' },
  ]);
});

test('leftover is stored pages not written', async () => {
  assert.deepEqual((await planWrite(FILES, fakeApi(STORED).api)).leftover, ['news/index.md', 'sport/index.md']);
});

test('planWrite rethrows other errors', async () => {
  const err = new ApiError(500, { error: 'boom' });
  await assert.rejects(planWrite(FILES, fakeApi(STORED, { fileError: err }).api), (e) => e === err);
});

test('gitRm quotes each path under public/content', () => {
  assert.equal(gitRm([]), '');
  assert.equal(gitRm(['news/index.md', 'a b.md']), "git rm 'public/content/news/index.md' 'public/content/a b.md'");
  assert.equal(gitRm(["it's.md"]), "git rm 'public/content/it'\\''s.md'");
});

test('doWrite saves once with every file', async () => {
  const { api, saves } = fakeApi(STORED);
  const plan = await planWrite(FILES, api);
  await doWrite(plan, api);
  assert.deepEqual(saves, [plan.files]);
});

test('doWrite passes a 409 through', async () => {
  const err = new ApiError(409, { error: 'changed since you opened it', path: 'index.md' });
  const { api } = fakeApi(STORED, { saveError: err });
  await assert.rejects(doWrite(await planWrite(FILES, api), api), (e) => e === err);
});
