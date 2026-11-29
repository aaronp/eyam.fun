import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { LoadedPage, ResolvedBlock } from './load.ts';
import { renderMarkdown, safeImageUrl, safeUrl, esc } from './markdown.ts';
import { renderPage, shellHtml, slug } from './render.ts';

const file = { source: 'main', path: 'news/index.md' };
const blk = (type: string, meta: Record<string, string>, body = '', extra: Partial<ResolvedBlock> = {}): ResolvedBlock => ({ type, meta, body, file, index: 0, ...extra });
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

test('entity-encoded schemes cannot reach href', () => {
  const md = ['[a](&#106;avascript:alert(1))', '[a](&#x6A;avascript:alert(1))', '[a](java&#115;cript:alert(1))', '[a](javascript&colon;alert(1))', '[a][r]\n\n[r]: &#106;avascript:alert(1)'];
  for (const m of md) {
    const h = renderMarkdown(m, (p) => p);
    for (const bad of ['href="&#106;', 'href="&#x6A;', 'java&#115;cript', 'javascript&colon;']) assert.ok(!h.includes(bad), `${m} -> ${h}`);
    for (const [, v] of h.matchAll(/href="([^"]*)"/g)) assert.ok(!/&(?!amp;)/.test(v!) && !/^javascript:/i.test(v!), `${m} -> ${h}`);
  }
});

test('unknown block, body image, alt quote, teaser label', () => {
  assert.ok(renderPage(page([blk('nope', {})])).includes('Unknown block: nope'));
  assert.ok(renderPage(page([blk('story', {}, '![x](news/images/b.jpg)')])).includes('src="/content/news/images/b.jpg"'));
  assert.ok(renderPage(page([blk('story', { image: 'a.jpg', alt: 'say "hi"' })])).includes('alt="say &quot;hi&quot;"'));
  const t = blk('teaser', {}, '', { link: { headline: 'W', summary: '', href: '/n', label: 'page 2' } });
  assert.ok(renderPage(page([t])).includes('More on page 2 →'));
});

test('no-issue back link drops issue but keeps style', () => {
  const h = renderPage(page([], { status: 'no-issue', search: new URLSearchParams('issue=nope&style=plain') }));
  assert.ok(h.includes('href="/?style=plain"') && !h.includes('issue'), h);
  assert.ok(renderPage(page([], { status: 'no-issue', search: new URLSearchParams('issue=nope') })).includes('href="/"'));
});

test('display keys become attributes', () => {
  const h = renderPage(page([blk('story', { headline: 'H', fit: 'clip', 'image-pos': 'wrap-left', columns: '2' }, 'x')]));
  assert.match(h, /<news-story [^>]*fit="clip"/);
  assert.match(h, /image-pos="wrap-left"/);
  assert.match(h, /columns="2"/);
});
test('invalid display values ignored', () => {
  const h = renderPage(page([blk('story', { headline: 'H', fit: 'x', 'image-pos': 'up', columns: '9' }, 'x')]));
  assert.ok(!/fit=|image-pos=|columns=/.test(h));
});
test('story ids: id, else headline slug, deduped', () => {
  const h = renderPage(page([blk('story', { headline: 'Plague Sunday walk!' }), blk('story', { headline: 'Plague Sunday walk!' }), blk('story', { id: 'mine', headline: 'X' })]));
  assert.ok(h.includes('id="plague-sunday-walk"') && h.includes('id="plague-sunday-walk-2"') && h.includes('id="mine"'));
  assert.equal(slug('Café — Ünïcode  x'), 'cafe-unicode-x');
});
test('clip panel actions: Open goes to continued page, else anchor', () => {
  const c = renderPage(page([blk('story', { headline: 'H', fit: 'clip' }, 'a', { link: { headline: '', summary: '', href: '/p4', label: 'page 4' } })]));
  assert.ok(c.includes('class="read-more"') && c.includes('class="open" href="/p4"'));
  const a = renderPage(page([blk('story', { headline: 'H', fit: 'clip' }, 'a')]));
  assert.ok(a.includes('class="open" href="/news#h"'));
  assert.ok(!renderPage(page([blk('story', { headline: 'H' }, 'a')])).includes('read-more'));
  assert.ok(a.includes('aria-expanded="false"') && /<\/div><div class="clip-actions">/.test(a));
});

test('include renders as one panel with stacked parts', () => {
  const inc = blk('include', { fit: 'clip', span: '3' }, '', { index: 0, included: { source: 'main', path: 'p.md' },
    parts: [blk('story', { headline: 'A' }, 'a', { index: 0 }), blk('story', { headline: 'B' }, 'b', { index: 1 })] });
  const h = renderPage(page([inc]), { edit: true });
  assert.equal(h.match(/<news-story /g)!.length, 1);
  assert.equal(h.match(/class="part"/g)!.length, 2);
  assert.ok(h.includes('data-file="main:p.md" data-block="1"'));
  assert.ok(!renderPage(page([inc])).includes('data-file'));
});

test('story ids stay unique across include parts', () => {
  const s = () => blk('story', { headline: 'Same' }, 'x');
  const h = renderPage(page([s(), blk('include', {}, '', { parts: [s()] })]));
  assert.ok(h.includes('id="same"') && h.includes('id="same-2"'));
});

test('DISPLAY_VALUES: every listed value renders as an attribute, others do not', async () => {
  const { DISPLAY_VALUES } = await import('./render.ts');
  assert.deepEqual(DISPLAY_VALUES.fit, ['grow', 'clip']);
  assert.ok(DISPLAY_VALUES['image-pos']!.includes('wrap-left') && DISPLAY_VALUES['image-pos']!.includes('full'));
  assert.deepEqual(DISPLAY_VALUES.columns, ['1', '2', '3']);
});

test('shellHtml (what show() renders) carries edit attributes only in edit mode', () => {
  const p = page([blk('story', { headline: 'H' }, 'a')]);
  assert.ok(shellHtml(p, { edit: true }).includes('data-file'));
  assert.ok(!shellHtml(p).includes('data-file'));
});

test('image sources may be raster data URLs; nothing else new gets through', () => {
  const png = 'data:image/png;base64,iVBORw0KGgo=';
  assert.equal(safeImageUrl(png), png);
  assert.equal(safeImageUrl('data:image/jpeg;base64,/9j/4AAQ'), 'data:image/jpeg;base64,/9j/4AAQ');
  for (const bad of ['data:image/svg+xml;base64,PHN2Zz4=', 'data:text/html;base64,PHNjcmlwdD4=', 'data:image/png,<x>', 'javascript:alert(1)'])
    assert.equal(safeImageUrl(bad), '#', bad);
  assert.equal(safeImageUrl('/content/a.jpg'), '/content/a.jpg');
  assert.equal(safeUrl(png), '#', 'links stay strict');
  const h = renderPage(page([blk('story', { headline: 'H', image: 'news/images/a.jpg' }, `![x](${png})`)], { asset: () => png }));
  assert.equal(h.match(/src="data:image\/png;base64,iVBORw0KGgo="/g)?.length, 2);
});

import { parseLayout } from './layout.ts';
const tree = parseLayout('page rows\n  top fixed 90px\n  body cols\n    main grow 2\n    rail fit\n').root!;

test('layout tree: structure, flex, slots, empty boxes', () => {
  const h = renderPage(page([blk('story', { headline: 'A', slot: 'rail' }), blk('story', { headline: 'B' })], { tree, layout: 'front' }));
  assert.ok(h.startsWith('<news-page name="News" layout="front"><news-group dir="rows">'));
  assert.ok(h.includes('<news-box name="top" style="flex: 0 0 90px">'));
  assert.ok(h.includes('<news-group dir="cols" style="flex: 1 1 0">'));
  assert.ok(h.includes('<news-box name="main" style="flex: 2 1 0" empty></news-box>'));
  assert.match(h, /<news-box name="rail" style="flex: 0 0 auto">.*A</);
  assert.match(h, /<news-box name="top"[^>]*>.*B</);
  assert.ok(!h.includes('span="2"'));
});

test('layout tree: missing layout falls back to the grid with a notice; skipped lines noted only in edit', () => {
  const h = renderPage(page([blk('story', { headline: 'A' })], { layout: 'nope', layoutMissing: true }));
  assert.ok(h.includes('Missing layout: nope') && h.includes('span="'));
  const p = page([blk('story', {})], { tree, layout: 'f', layoutSkipped: 2 });
  assert.ok(!renderPage(p).includes('skipped'));
  assert.ok(renderPage(p, { edit: true }).includes('Layout f: 2 lines skipped'));
  assert.ok(renderPage(page([blk('story', {})], { tree, layout: 'f', layoutSkipped: 1 }), { edit: true }).includes('Layout f: 1 line skipped'));
});

test('quiet placeholder hidden for readers', () => {
  const q = blk('placeholder', { message: 'Missing: x' }, '', { quiet: true });
  assert.ok(!renderPage(page([q])).includes('Missing: x'));
  assert.ok(renderPage(page([q]), { edit: true }).includes('Missing: x'));
  const tree2 = parseLayout('page rows\n  top\n').root!;
  assert.ok(!renderPage(page([q], { tree: tree2, layout: 'f' })).includes('<news-story'));
});

test('note shown in edit mode only', () => {
  const t = blk('teaser', {}, '', { note: 'Story not found: #z', link: { headline: 'W', summary: 's', href: '/a', label: 'A' } });
  assert.ok(!renderPage(page([t])).includes('Story not found'));
  assert.ok(renderPage(page([t]), { edit: true }).includes('Story not found: #z'));
});

test('storyId uses explicit id', () => {
  const h = renderPage(page([blk('story', { headline: 'X' }), blk('story', { headline: 'X' }), blk('story', { headline: 'Y', id: 'mine' })]));
  assert.ok(h.includes('id="x"') && h.includes('id="x-2"') && h.includes('id="mine"'));
});
