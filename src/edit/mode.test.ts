import { test } from 'node:test';
import assert from 'node:assert/strict';
import { displayKeysFor, errorMessage, includeSrc, isEditable, isTopLevel, moveDelta, panelRights, publishable, publishLines, saveLabel, siteAddress, pageChanged } from './mode.ts';
import { ApiError } from './api.ts';

const rights = new Map([['index.md', { layout: true, edit: true }], ['x.md', { layout: false, edit: false }]]);

test('only main: files with edit are editable', () => {
  assert.equal(isEditable('main:index.md', rights), true);
  assert.equal(isEditable('main:x.md', rights), false);
  assert.equal(isEditable('main:unknown.md', rights), false);
  assert.equal(isEditable('other:index.md', rights), false);
  assert.equal(panelRights('other:index.md', rights), null);
});

test('layout ops only on the page file with layout right', () => {
  const r = { layout: true, edit: true };
  assert.equal(isTopLevel('main:index.md', 'index.md', r), true);
  assert.equal(isTopLevel('main:a.md', 'index.md', r), false);
  assert.equal(isTopLevel('main:index.md', 'index.md', { layout: false, edit: true }), false);
  assert.equal(isTopLevel('main:index.md', undefined, r), false);
});

test('move buttons disabled at the ends', () => {
  assert.deepEqual(moveDelta(0, 3), { up: false, down: true });
  assert.deepEqual(moveDelta(2, 3), { up: true, down: false });
  assert.deepEqual(moveDelta(0, 1), { up: false, down: false });
});

test('409 message names the path; other errors pass through', () => {
  assert.equal(errorMessage(new ApiError(409, { error: 'conflict', path: 'index.md' })),
    'Changed since you opened it: index.md. Reload to see the new version; your edits are kept until you leave the page.');
  assert.equal(errorMessage(new ApiError(500, { error: 'boom' })), 'boom');
  assert.equal(errorMessage('x'), 'x');
});

test('include path validation and save label', () => {
  assert.equal(includeSrc(' /carnival/index.md '), '/carnival/index.md');
  assert.equal(includeSrc('a/../b'), null);
  assert.equal(includeSrc(''), null);
  assert.equal(saveLabel(2), 'Save (2)');
});

test('publishLines', () => {
  const skipped = [{ path: 'a.md', reason: 'no rights' }];
  assert.deepEqual(publishLines({ carried: ['x.md', 'y.md'], skipped }), ['Published: x.md, y.md', 'Not yet live: a.md (no rights)']);
  assert.deepEqual(publishLines({ carried: ['x.md'], skipped: [], dryRun: true }), ['Local mode: would publish x.md']);
});

test('publish only for main-source pages', () => {
  assert.equal(publishable({ file: { source: 'main', path: 'index.md' } as never }), true);
  assert.equal(publishable({ file: { source: 'v1', path: 'index.md' } as never }), false);
  assert.equal(publishable({}), false);
  assert.equal(publishable(null), false);
});

test('siteAddress is the identity mapping', () => {
  assert.equal(siteAddress.toAddress(new URL('http://x/news?issue=T#a')), '/news?issue=T#a');
  assert.equal(siteAddress.fromAddress({ href: 'http://x/news?style=plain' } as Location).pathname, '/news');
});

test('pageChanged: history entries that differ only by hash are not a new page', () => {
  const u = (s: string) => new URL(s, 'http://x');
  assert.equal(pageChanged(u('/news?issue=T'), u('/news?issue=T#story')), false);
  assert.equal(pageChanged(u('/news#a'), u('/news#b')), false);
  assert.equal(pageChanged(u('/news'), u('/sport')), true);
  assert.equal(pageChanged(u('/news?issue=T'), u('/news')), true);
});

test('displayKeysFor', () => {
  assert.deepEqual(displayKeysFor({}), ['size', 'span', 'rows', 'fit', 'image-pos', 'columns']);
  assert.deepEqual(displayKeysFor({ tree: { name: 'p', size: { kind: 'fit' }, kids: [] } }), ['fit', 'image-pos', 'columns']);
});
