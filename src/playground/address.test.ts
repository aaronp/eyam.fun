import { test } from 'node:test';
import assert from 'node:assert/strict';
import { playgroundAddress, playgroundTarget } from './address.ts';

const BASE = 'http://localhost:5173/playground.html?page=/';
const t = (href: string, extra = {}) => playgroundTarget({ href, target: '', modified: false, ...extra }, BASE);

test('playgroundTarget: site links navigate, everything else is left alone', () => {
  assert.equal(t('http://localhost:5173/news?issue=X'), '/news?issue=X');
  assert.equal(t('http://localhost:5173/news#a'), '/news#a');
  for (const h of ['https://example.com/', 'http://other:5173/news', 'http://localhost:5173/api/me', 'mailto:a@b.c',
    'http://localhost:5173/playground.html?page=/#top', 'javascript:alert(1)'])
    assert.equal(t(h), null, h);
  assert.equal(t('http://localhost:5173/news', { target: '_blank' }), null);
  assert.equal(t('http://localhost:5173/news', { modified: true }), null);
});

test('playgroundAddress maps site URLs to ?page= and back', () => {
  const url = playgroundAddress.fromAddress({ href: 'http://x/playground.html?page=%2Fnews&style=tabloid' });
  assert.equal(url.pathname + url.search, '/news?style=tabloid');
  assert.equal(playgroundAddress.fromAddress({ href: 'http://x/playground.html' }).pathname, '/');
  assert.equal(playgroundAddress.toAddress(new URL('http://x/news?style=tabloid#a')), '/playground.html?page=%2Fnews&style=tabloid#a');
});
