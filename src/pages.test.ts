import { test } from 'node:test';
import assert from 'node:assert/strict';
import { hashFor, navPages, neighbours, pageFromHash, type PageInfo } from './pages.ts';

const P = (id: string, name: string, navHidden = false): PageInfo => ({ id, name, navHidden });
const pages = [P('', 'Front'), P('world', 'World'), P('', 'Sport'), P('article', 'Article', true)];

test('hashes pick pages by number or id; anything else shows the first page', () => {
  assert.equal(pageFromHash('#page-3', pages), 2);
  assert.equal(pageFromHash('#world', pages), 1);
  assert.equal(pageFromHash('#article', pages), 3);
  assert.equal(pageFromHash('#page-9', pages), 0);
  assert.equal(pageFromHash('', pages), 0);
  assert.equal(pageFromHash('#nope', pages), 0);
  assert.throws(() => pageFromHash('', []), /at least one/);
});

test('links use ids when pages have them', () => {
  assert.equal(hashFor(pages, 0), '#page-1');
  assert.equal(hashFor(pages, 1), '#world');
  assert.throws(() => hashFor(pages, 7), /out of range/);
});

test('hidden pages stay out of the navigation and the continued links', () => {
  assert.deepEqual(navPages(pages), [0, 1, 2]);
  assert.deepEqual(neighbours(pages, 2), { prev: 1, next: null });
  assert.deepEqual(neighbours(pages, 0), { prev: null, next: 1 });
  assert.deepEqual(neighbours(pages, 3), { prev: null, next: null });
});
