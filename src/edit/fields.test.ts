import { test } from 'node:test';
import assert from 'node:assert/strict';
import { blockFromFields, continueOptions, pagePathToFile } from './fields.ts';

const old = { type: 'story', meta: { size: 'lead', headline: 'Old', kicker: 'K', fit: 'clip' }, body: 'Body.' };

test('blockFromFields: newlines become spaces, empty removes the key, order kept', () => {
  const b = blockFromFields(old, { kicker: '', headline: 'New\nline', byline: 'By me', summary: '  ' }, 'New body.');
  assert.deepEqual(b, { type: 'story', meta: { size: 'lead', headline: 'New line', fit: 'clip', byline: 'By me' }, body: 'New body.' });
  assert.deepEqual(old.meta, { size: 'lead', headline: 'Old', kicker: 'K', fit: 'clip' }); // not mutated
});

test('blockFromFields with the same values is equal to the old block', () => {
  assert.deepEqual(JSON.stringify(blockFromFields(old, { kicker: 'K', headline: 'Old', summary: '' }, 'Body.')), JSON.stringify(old));
});

test('pagePathToFile maps site paths to .md files', () => {
  assert.equal(pagePathToFile('/news/bus-shelter'), 'news/bus-shelter.md');
  assert.equal(pagePathToFile(' news/bus-shelter/ '), 'news/bus-shelter.md');
  assert.equal(pagePathToFile('/'), null);
  assert.equal(pagePathToFile(''), null);
  assert.equal(pagePathToFile('/a/../b'), null);
  assert.equal(pagePathToFile('/a%2fb'), null);
});

test('continueOptions: none, sections, current, no duplicates', () => {
  const s = [{ name: 'Front', path: '/' }, { name: 'News', path: '/news' }];
  assert.deepEqual(continueOptions(s, ''), ['', '/', '/news']);
  assert.deepEqual(continueOptions(s, '/news'), ['', '/', '/news']);
  assert.deepEqual(continueOptions(s, '/news/x'), ['', '/', '/news', '/news/x']);
});

test('blockFromFields keeps a present-but-empty key when the field is untouched', () => {
  const o = { type: 'story', meta: { headline: 'H', kicker: '' }, body: 'B' };
  assert.equal(JSON.stringify(blockFromFields(o, { kicker: '', headline: 'H' }, 'B')), JSON.stringify(o));
});
