import { test } from 'node:test';
import assert from 'node:assert/strict';
import { placements } from './layout.ts';
import type { Block } from './parse.ts';

const words = (n: number) => Array(n).fill('w').join(' ');
const story = (n: number, meta: Record<string, string> = {}): Block => ({ type: 'story', meta, body: words(n) });
const five = [story(100), story(100), story(100), story(100), story(10)];

test('default rule, five stories, broadsheet', () => {
  const p = placements(five, 'broadsheet');
  assert.deepEqual(p.map((x) => x.size), ['lead', 'feature', 'feature', 'column', 'brief']);
  assert.deepEqual(p.map((x) => x.span), [4, 2, 2, 2, 2]);
  assert.deepEqual(p.map((x) => x.rows), [2, 1, 1, 1, 1]);
});

test('gazette lead is wider', () => {
  assert.equal(placements(five, 'gazette')[0]?.span, 6);
});

test('plain is one column', () => {
  assert.ok(placements(five, 'plain').every((x) => x.span === 1));
});

test('big-picture with two blocks', () => {
  assert.deepEqual(placements(five.slice(0, 2), 'broadsheet', 'big-picture'), [
    { size: 'lead', span: 6, rows: 1 },
    { size: 'feature', span: 2, rows: 1 },
  ]);
});

test('three-columns with five blocks', () => {
  const p = placements(five, 'broadsheet', 'three-columns');
  assert.deepEqual(p.map((x) => x.span), [2, 2, 2, 2, 2]);
  assert.deepEqual(p.slice(3).map((x) => x.size), ['column', 'brief']);
});

test('hints win and are clamped', () => {
  const p = placements([story(100, { size: 'brief', span: '12', rows: '2' }), story(100, { rows: '9' })], 'broadsheet');
  assert.deepEqual(p[0], { size: 'brief', span: 6, rows: 2 });
  assert.equal(p[1]?.rows, 1);
});
