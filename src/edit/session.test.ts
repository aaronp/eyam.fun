import { test } from 'node:test';
import assert from 'node:assert/strict';
import { signInHref, takeToken } from './session.ts';

const fakeStorage = (): Storage => {
  const m = new Map<string, string>();
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, v) } as Storage;
};

test('takeToken stores the token and strips it from the hash', () => {
  const st = fakeStorage();
  assert.deepEqual(takeToken('#token=abc&x=1', st), { token: 'abc', hash: '#x=1' });
  assert.equal(takeToken('', st).token, 'abc');
  assert.deepEqual(takeToken('#story', st), { token: 'abc', hash: '#story' });
});

test('takeToken with only a token leaves an empty hash; no token anywhere is null', () => {
  assert.deepEqual(takeToken('#token=t', fakeStorage()), { token: 't', hash: '' });
  assert.equal(takeToken('', fakeStorage()).token, null);
});

test('signInHref encodes the return path', () => {
  assert.match(signInHref('/a b?x=1'), /\?return=%2Fa%20b%3Fx%3D1$/);
});
