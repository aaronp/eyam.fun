import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fitSize, relativeTo } from './photo.ts';

test('fitSize scales the longer side to 1600 and never enlarges', () => {
  assert.deepEqual(fitSize(4000, 3000), { w: 1600, h: 1200 });
  assert.deepEqual(fitSize(1000, 3000), { w: 533, h: 1600 });
  assert.deepEqual(fitSize(800, 600), { w: 800, h: 600 });
});

test('relativeTo is relative to the page file folder', () => {
  assert.equal(relativeTo('news/index.md', 'news/images/a-1.jpg'), 'images/a-1.jpg');
  assert.equal(relativeTo('news/bus/index.md', 'news/bus/images/a-1.jpg'), 'images/a-1.jpg');
  assert.equal(relativeTo('index.md', 'images/a-1.jpg'), 'images/a-1.jpg');
});
