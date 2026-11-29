import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadPage } from './load.ts';
import { memorySource, type ContentSource } from './sources.ts';

const PAPER = `---
name: Live Courier
style: gazette
sources:
  sport: mem:sport@abc
  weather: mem:weather
sections:
  Front page: /
  News: /news
  Sport: /sport
routes:
  /sport: sport:index.md
---
`;

const main = memorySource({
  'paper.md': PAPER,
  'index.md': '---\ntitle: Front\n---\n--- teaser\nsrc: /news/plague-walk\n---\n',
  '@T/paper.md': PAPER.replace('Live Courier', 'Old Courier'),
  '@T/index.md': '---\ntitle: Old front\n---\nOld news',
  'news/plague-walk.md': '--- story\nheadline: H\nsummary: S\n---\nBody',
  'news/index.md': '---\ntitle: News\n---\n--- include\nsrc: parts/a.md\n---\n',
  'news/parts/a.md': 'Part A live',
  '@T/news/index.md': '--- include\nsrc: parts/a.md\n---\n',
  '@T/news/parts/a.md': 'Part A at T',
  'pin/index.md': '---\ntitle: Pin live\nissue: X\n---\n--- include\nsrc: parts/a.md\n---\n',
  'pin/parts/a.md': 'Pin part live',
  '@X/pin/index.md': '---\ntitle: Pin at X\nissue: Y\n---\n--- include\nsrc: parts/a.md\n---\n',
  '@X/pin/parts/a.md': 'Pin part at X',
  'gone.md': '---\nissue: X\n---\nHi',
  'a.md': '--- include\nsrc: b.md\n---\n',
  'b.md': '--- include\nsrc: a.md\n---\n',
  'styled.md': '---\nstyle: tabloid\n---\nHi',
  'weather.md': '--- include\nsrc: weather:today.md\n---\n',
  'games.md': '--- crossword\nsrc: games/c.json\n---\n',
  'games/c.json': '{"size":5}',
  'layouts/front.md': 'page rows\n  top\n  bottom\n',
  '@T/layouts/front.md': 'page\n',
  'uses.md': '---\nlayout: front\n---\nHi',
  '@T/uses.md': '---\nlayout: front\n---\nHi',
  'missing.md': '---\nlayout: nope\n---\nHi',
  'evil.md': '---\nlayout: ../paper\n---\nHi',
  'preset.md': '---\nlayout: big-picture\n---\nHi',
  'bad-lines.md': '---\nlayout: badl\n---\nHi',
  'nobox.md': '---\nlayout: nobox\n---\nHi',
  'layouts/nobox.md': 'page rows\n  g cols\n',
  'slotfail.md': '---\nlayout: front\n---\n--- include\nslot: bottom\nsrc: nope.md\n---\n',
  'layouts/badl.md': 'page rows\n  ok\n  Bad\n',
});

const weatherCalls: string[] = [];
const weatherHead: Record<string, string> = { 'today.md': '--- include\nsrc: parts/b.md\n---\n', 'parts/b.md': 'Sunny' };
const weather: ContentSource = {
  get: async (p, tag) => {
    weatherCalls.push(`${p}@${tag}`);
    return tag === undefined && Object.hasOwn(weatherHead, p) ? weatherHead[p]! : null;
  },
  url: (p, tag) => `w:/${tag ?? 'HEAD'}/${p}`,
};
const sources: Record<string, ContentSource> = {
  'mem:sport': memorySource({ '@abc/index.md': '---\ntitle: Sport at abc\n---\n' }),
  'mem:weather': weather,
};
const opts = { main, make: (spec: string) => sources[spec]! };
const load = (u: string) => loadPage(new URL(u, 'https://x.test'), opts);

test('front page at live', async () => {
  const p = await load('/');
  assert.equal(p.status, 'ok');
  assert.equal(p.title, 'Front');
  assert.equal(p.section, 0);
  assert.equal(p.paper?.name, 'Live Courier');
  assert.deepEqual(p.paper?.sections.map((s) => s.name), ['Front page', 'News', 'Sport']);
});

test('issue reads tagged folder', async () => {
  const p = await load('/?issue=T');
  assert.equal(p.paper?.name, 'Old Courier');
  assert.equal(p.title, 'Old front');
  assert.equal(p.blocks[0]?.body, 'Old news');
  assert.deepEqual(p.blocks[0]?.file, { source: 'main', path: 'index.md', version: 'T' });
});

test('no issue', async () => {
  const p = await load('/?issue=nope');
  assert.equal(p.status, 'no-issue');
  assert.equal(p.message, 'No issue nope');
});

test('blank issue is live', async () => {
  assert.equal((await load('/?issue=')).paper?.name, 'Live Courier');
});

test('routes and other sources', async () => {
  const p = await load('/sport?issue=T');
  assert.equal(p.status, 'ok');
  assert.equal(p.title, 'Sport at abc');
  assert.equal(p.section, 2);
});

test('live fallback', async () => {
  weatherCalls.length = 0;
  const p = await load('/weather');
  const part = p.blocks[0]!.parts![0]!.parts![0]!;
  assert.equal(part.body, 'Sunny');
  assert.deepEqual(part.file, { source: 'weather', path: 'parts/b.md', version: undefined });
  assert.equal(p.asset(part.file, 'img.png'), 'w:/HEAD/parts/img.png');
  assert.deepEqual(weatherCalls, ['today.md@live', 'today.md@undefined', 'parts/b.md@undefined']);
});

test('include relative and pinned', async () => {
  const a = (await load('/news')).blocks[0]!;
  assert.equal(a.type, 'include');
  assert.equal(a.parts![0]!.body, 'Part A live');
  assert.equal(a.included!.path, 'news/parts/a.md');
  assert.equal((await load('/news?issue=T')).blocks[0]!.parts![0]!.body, 'Part A at T');
});

test('page issue pin re-reads the page at the pin', async () => {
  const p = await load('/pin');
  assert.equal(p.title, 'Pin at X');
  assert.equal(p.blocks[0]!.parts![0]!.body, 'Pin part at X');
  assert.deepEqual(p.blocks[0]!.parts![0]!.file, { source: 'main', path: 'pin/parts/a.md', version: 'X' });
  assert.equal((await load('/gone')).status, 'not-found');
});

test('paper cannot replace main', async () => {
  const m = memorySource({ 'paper.md': '---\nsources:\n  main: mem:sport\n---\n', 'index.md': '---\ntitle: Mine\n---\n' });
  assert.equal((await loadPage(new URL('https://x.test/'), { ...opts, main: m })).title, 'Mine');
});

test('include loop', async () => {
  const p = await load('/a');
  assert.equal(p.status, 'ok');
  assert.equal(p.blocks.length, 1);
  const loop = p.blocks[0]!.parts![0]!;
  assert.equal(loop.type, 'placeholder');
  assert.match(loop.meta.message!, /loop/);
});

test('teaser', async () => {
  const p = await load('/');
  assert.deepEqual(p.blocks[0]?.link, { headline: 'H', summary: 'S', href: '/news/plague-walk', label: 'page 2' });
});

const teaserTo = async (src: string) => (await loadPage(new URL('https://x.test/'), { ...opts, main: memorySource({ 'paper.md': PAPER, 'index.md': `--- teaser\nsrc: ${src}\n---\n`, 'committee.md': committee_text }) })).blocks[0]!;
const committee_text = '--- story\nheadline: Members\nsummary: Who\n---\nB\n--- story\nheadline: Minutes of May\nid: minutes\nsummary: What was said\n---\nB\n';

test('teaser to a story', async () => {
  const b = await teaserTo('/committee#minutes');
  assert.deepEqual(b.link, { headline: 'Minutes of May', summary: 'What was said', href: '/committee#minutes', label: '/committee' });
  assert.equal((await teaserTo('/committee#members')).link?.headline, 'Members');
});

test('teaser to an unknown story falls back to the page', async () => {
  const b = await teaserTo('/committee#gone');
  assert.equal(b.link?.href, '/committee');
  assert.equal(b.note, 'Story not found: #gone');
});

test('teaser src forms', async () => {
  assert.equal((await teaserTo('committee#minutes')).link?.href, '/committee#minutes');
  assert.deepEqual((await teaserTo('/committee#')).link, (await teaserTo('/committee')).link);
});

test('missing teaser and page', async () => {
  const m = memorySource({ 'paper.md': PAPER, 'index.md': '--- teaser\nsrc: nowhere\n---\n' });
  const p = await loadPage(new URL('https://x.test/'), { ...opts, main: m });
  assert.equal(p.blocks[0]?.type, 'placeholder');
  assert.equal(p.blocks[0]?.meta.message, 'Missing: nowhere');
  assert.equal(p.blocks[0]?.quiet, true);
  const inc = await loadPage(new URL('https://x.test/'), { ...opts, main: memorySource({ 'paper.md': PAPER, 'index.md': '--- include\nsrc: nowhere.md\n---\n' }) });
  assert.equal(inc.blocks[0]?.quiet, undefined);
  const nf = await load('/nope');
  assert.equal(nf.status, 'not-found');
  assert.equal(nf.paper?.name, 'Live Courier');
});

test('style order', async () => {
  assert.equal((await load('/styled?style=plain')).style, 'plain');
  assert.equal((await load('/styled?style=bogus')).style, 'tabloid');
  assert.equal((await load('/')).style, 'gazette');
});

test('custom block data', async () => {
  const p = await load('/games');
  assert.equal(p.blocks[0]?.type, 'crossword');
  assert.equal(p.blocks[0]?.data, '{"size":5}');
  assert.equal(p.asset(p.blocks[0]!.file, 'img/a.png'), 'mem:/img/a.png');
});

test('paper fetch throwing is an error', async () => {
  const bad: ContentSource = { get: async () => { throw new Error('boom'); }, url: () => '' };
  const p = await loadPage(new URL('https://x.test/'), { ...opts, main: bad });
  assert.equal(p.status, 'error');
  assert.equal(p.message, 'boom');
});

test('sections keep only site paths', async () => {
  const paper = '---\nname: P\nsections:\n  Home: javascript:alert(1)\n  Evil: //evil.com\n  News: /news\n---\n';
  const p = await loadPage(new URL('https://x.test/'), { main: memorySource({ 'paper.md': paper, 'index.md': 'Hi' }), make: opts.make });
  assert.deepEqual(p.paper?.sections, [{ name: 'News', path: '/news' }]);
});

test('unresolvable asset path becomes #', async () => {
  const m = memorySource({ 'paper.md': '---\nname: P\n---\n', 'index.md': '--- story\nheadline: H\nimage: ../../x.png\n---\nBody ![a](../../x.png)' });
  const p = await loadPage(new URL('https://x.test/'), { main: m, make: opts.make });
  assert.equal(p.status, 'ok');
  assert.equal(p.asset(p.blocks[0]!.file, '../../x.png'), '#');
});

test('page issue: latest reads head, not @latest', async () => {
  const gets: string[] = [];
  const base = memorySource({ 'paper.md': '---\nname: P\n---\n', 'page.md': '---\nissue: latest\ntitle: Pinned\n---\nHi', 'x.md': '--- include\nsrc: a.md\n---\n' });
  const m: ContentSource = { get: async (p, t) => { gets.push(`${p}@${t}`); return base.get(p, t); }, url: base.url };
  const p = await loadPage(new URL('https://x.test/page'), { main: m, make: opts.make });
  assert.equal(p.status, 'ok');
  assert.ok(!gets.some((g) => g.includes('@latest')), gets.join());
  assert.ok(gets.includes('page.md@undefined'), gets.join());
});

test('section and route paths are normalised', async () => {
  const paper = '---\nname: P\nsections:\n  News: /news/\n  Evil: /\\evil.com\nroutes:\n  /sport/: sport.md\n---\n';
  const p = await loadPage(new URL('https://x.test/'), { main: memorySource({ 'paper.md': paper, 'index.md': 'Hi' }), make: opts.make });
  assert.deepEqual(p.paper?.sections, [{ name: 'News', path: '/news' }]);
  assert.deepEqual(Object.keys(p.paper!.routes), ['/sport']);
});

test('page file and block indexes', async () => {
  const p = await load('/news');
  assert.deepEqual(p.file, { source: 'main', path: 'news/index.md', version: 'live' });
  assert.equal(p.blocks[0]!.index, 0);
  assert.equal(p.blocks[0]!.parts![0]!.index, 0);
});

test('layout file: loaded, at the issue version, presets untouched', async () => {
  const p = await load('/uses');
  assert.deepEqual(p.tree?.kids.map((k) => k.name), ['top', 'bottom']);
  assert.equal((await load('/uses?issue=T')).tree?.kids.length, 0); // the @T copy is a single box
  const pre = await load('/preset');
  assert.equal(pre.tree, undefined); assert.equal(pre.layoutMissing, undefined); assert.equal(pre.layout, 'big-picture');
});

test('layout file: missing, invalid name, skipped lines', async () => {
  for (const path of ['/missing', '/evil']) {
    const p = await load(path);
    assert.equal(p.tree, undefined); assert.equal(p.layoutMissing, true); assert.equal(p.status, 'ok');
  }
  assert.equal((await load('/bad-lines')).layoutSkipped, 1);
});

test('layout file: no boxes counts as missing', async () => {
  const p = await load('/nobox');
  assert.equal(p.layoutMissing, true); assert.equal(p.tree, undefined);
});

test('a placeholder keeps its block slot', async () => {
  const p = await load('/slotfail');
  assert.equal(p.blocks[0]!.type, 'placeholder'); assert.equal(p.blocks[0]!.meta.slot, 'bottom');
});

test('/layouts/… is not a reader page', async () => {
  assert.equal((await load('/layouts/front')).status, 'not-found');
});
