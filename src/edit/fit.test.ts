import { test } from 'node:test';
import assert from 'node:assert/strict';
import { overflowLines } from './fit.ts';

test('overflowLines counts whole lines past the clip', () => {
  assert.equal(overflowLines(300, 200, 20), 5);
  assert.equal(overflowLines(200, 200, 20), 0);
  assert.equal(overflowLines(201, 200, 20), 1);
});
