import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { LoadedPage, ResolvedBlock } from './load.ts';
import { renderMarkdown, safeUrl, esc } from './markdown.ts';
import { renderPage } from './render.ts';

const file = { source: 'main', path: 'news/index.md' };
const blk = (type: string, meta: Record<string, string>, body = '', extra: Partial<ResolvedBlock> = {}): ResolvedBlock => ({ type, meta, body, file, ...extra });
const page = (blocks: ResolvedBlock[], o: Partial<LoadedPage> = {}): LoadedPage => ({
  status: 'ok', path: '/news', search: new URLSearchParams(), style: 'broadsheet', title: 'News', section: 0,
  blocks, asset: (_f, p) => '/content/' + p, ...o,
});

test('story slots', () => {
  const h = renderPage(page([blk('story', { headline: 'H', summary: 'S', image: 'news/images/a.jpg', alt: 'A' }, 'text')]));
  assert.match(h, /<h2 slot="headline"/);
  assert.ok(h.includes('slot="deck">S<'));
  assert.ok(h.includes('<img src="/content/news/images/a.jpg"'));
});

test('escapes', () => {
  const h = renderPage(page([blk('story', { headline: '<b>x' }, '<script>alert(1)</script>\n\n[x](javascript:alert(1))')]));
  assert.ok(h.includes('&lt;b&gt;x'));
  assert.ok(!h.includes('<script'));
  assert.ok(!h.includes('javascript:'));
  assert.equal(safeUrl(' JaVaScRiPt:x'), '#');
  assert.equal(safeUrl('\t/news/x'), '/news/x');
  assert.equal(esc(`&<>"'`), '&amp;&lt;&gt;&quot;&#39;');
});

test('links keep params', () => {
  const t = blk('teaser', {}, '', { link: { headline: 'W', summary: 's', href: '/news/plague-walk', label: 'News' } });
  assert.ok(renderPage(page([t], { search: new URLSearchParams('issue=T') })).includes('href="/news/plague-walk?issue=T"'));
  assert.ok(renderMarkdown('[a](/n/x)', (p) => p, (h) => h + '?z=1').includes('href="/n/x?z=1"'));
  assert.equal(renderPage(page([blk('teaser', {})])).includes('placeholder'), true);
});

test('continued', () => {
  const h = renderPage(page([blk('story', {}, 'First para.\n\nSecond para.', { link: { headline: '', summary: '', href: '/p4', label: 'page 4' } })]));
  assert.ok(h.includes('First para.') && !h.includes('Second para.'));
  assert.ok(h.includes('Continued on page 4 →'));
});

test('crossword', () => {
  const h = renderPage(page([blk('crossword', {}, '', { data: JSON.stringify({ title: 'T', grid: ['AB#', 'C#D'] }) })]));
  assert.equal(h.match(/<td/g)?.length, 6);
  assert.equal(h.match(/class="black"/g)?.length, 2);
  assert.ok(renderPage(page([blk('crossword', {}, '', { data: '{bad' })])).includes('placeholder'));
});

test('placements reach the markup', () => {
  assert.ok(renderPage(page([blk('story', { headline: 'H' })])).includes('size="lead" span="4" rows="2"'));
});

test('not found', () => {
  const h = renderPage(page([], { status: 'not-found', search: new URLSearchParams('issue=T') }));
  assert.ok(h.includes('Page not found') && h.includes('href="/?issue=T"'));
});
