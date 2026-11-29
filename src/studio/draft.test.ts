import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { getHeadMap } from '../doc.ts';
import { boxesOf, parseLayout } from '../layout.ts';
import { parseFile } from '../parse.ts';
import { memorySource } from '../sources.ts';
import {
  draftEdits, draftFiles, emptyDraft, settleBlanks, flatten, loadDisk, problems, readDraft, titleFromSlug,
  type Disk, type Draft, type DraftPage, type LayoutChoice,
} from './draft.ts';

const FRONT_BOXES = ['masthead', 'hero', 'main', 'side-a', 'side-b', 'rail'];
const disk: Disk = {
  paper: '---\nname: Old\nsources:\n  weather: local:/content/parts\nimprint: Printed.\nsections:\n  Old: /old\n---\n',
  layoutsIndex: '---\ntitle: Layouts\ncan-layout: role:editor\nlayouts:\n  front: Front page\n---\n',
  layouts: { front: { title: 'Front page', boxes: FRONT_BOXES } },
};
const page = (slug: string, kids: DraftPage[] = [], layout: LayoutChoice = { kind: 'parent' }): DraftPage =>
  ({ slug, title: titleFromSlug(slug), layout, kids });
const draft = (kids: DraftPage[], rootLayout: LayoutChoice = { kind: 'preset', name: 'big-picture' }): Draft =>
  ({ paper: { name: 'The Eyam Echo', motto: 'All the news', style: 'gazette' }, root: { slug: '', title: 'Front page', layout: rootLayout, kids } });
const blocksOf = (text: string | undefined) => parseFile(text ?? '').blocks;

test('file paths follow the tree', () => {
  const d = draft([page('news', [page('sport')]), page('committee')]);
  assert.deepEqual(Object.keys(draftFiles(d, disk)), ['committee.md', 'index.md', 'news/index.md', 'news/sport.md', 'paper.md']);
  assert.deepEqual(flatten(d).map((p) => p.site), ['/', '/news', '/news/sport', '/committee']);
  assert.deepEqual(flatten(d).map((p) => p.depth), [0, 1, 2, 1]);
});

test('a leaf becomes a folder when it gets a child', () => {
  assert.ok('news.md' in draftFiles(draft([page('news')]), disk));
  const files = draftFiles(draft([page('news', [page('sport')])]), disk);
  assert.ok('news/index.md' in files);
  assert.ok(!('news.md' in files));
});

test('paper.md is edited, not replaced', () => {
  const text = draftFiles(draft([page('news', [page('sport')]), page('committee')]), disk)['paper.md']!;
  const meta = parseFile(text).meta;
  assert.equal(meta.name, 'The Eyam Echo');
  assert.equal(meta.motto, 'All the news');
  assert.equal(meta.style, 'gazette');
  assert.equal(meta.imprint, 'Printed.');
  assert.deepEqual(meta.sources, { weather: 'local:/content/parts' });
  assert.deepEqual(getHeadMap(text, 'sections'), [['Front page', '/'], ['News', '/news'], ['Committee', '/committee']]);

  const fresh = draftFiles(draft([page('news')]), { ...disk, paper: null })['paper.md']!;
  const m = parseFile(fresh).meta;
  assert.equal(m.name, 'The Eyam Echo');
  assert.equal(m.motto, 'All the news');
  assert.equal(m.style, 'gazette');
  assert.deepEqual(getHeadMap(fresh, 'sections'), [['Front page', '/'], ['News', '/news']]);
});

test('same as parent resolves upward', () => {
  const d = draft([page('news', [page('sport')])], { kind: 'file', name: 'front' });
  const files = draftFiles(d, disk);
  for (const f of ['index.md', 'news/index.md', 'news/sport.md']) assert.equal(parseFile(files[f]!).meta.layout, 'front', f);
  for (const p of flatten(d)) assert.deepEqual(p.layout, { kind: 'file', name: 'front' });
});

test('blocks fill the layout boxes', () => {
  const files = draftFiles(draft([page('news', [], { kind: 'preset', name: 'three-columns' }), page('committee')], { kind: 'file', name: 'front' }), disk);
  const front = blocksOf(files['index.md']);
  assert.deepEqual(front.map((b) => b.type), ['story', 'teaser', 'teaser', 'story', 'story', 'story']);
  assert.deepEqual(front.map((b) => b.meta.slot), FRONT_BOXES);
  assert.deepEqual(front.filter((b) => b.type === 'teaser').map((b) => b.meta.src), ['/news', '/committee']);
  const news = blocksOf(files['news.md']);
  assert.deepEqual(news.map((b) => b.type), ['story', 'story', 'story']);
  assert.ok(news.every((b) => !('slot' in b.meta)));
  assert.equal(blocksOf(files['committee.md']).length, 6); // same as parent: front
  assert.equal(blocksOf(draftFiles(draft([]), disk)['index.md']).length, 4); // big-picture
});

test('teasers point at site paths, so a page that became a folder still links', () => {
  const files = draftFiles(draft([page('news', [page('sport')])], { kind: 'preset', name: 'big-picture' }), disk);
  assert.equal(blocksOf(files['index.md'])[1]!.meta.src, '/news');
});

test('more top-level pages than boxes', () => {
  const d = draft([page('a'), page('b'), page('c'), page('d')], { kind: 'preset', name: 'three-columns' });
  assert.deepEqual(blocksOf(draftFiles(d, disk)['index.md']).map((b) => b.type), ['story', 'teaser', 'teaser']);
});

test('story lengths by position', () => {
  const blocks = blocksOf(draftFiles(draft([page('news', [], { kind: 'preset', name: 'big-picture' })]), disk)['news.md']);
  const paras = blocks.map((b) => b.body.trim().split(/\n\n+/).length);
  assert.deepEqual(paras, [3, 1, 1, 1]);
  assert.equal(blocks[3]!.body.trim().split(/(?<=[.!?])\s+/).length, 1);
  assert.ok(blocks.every((b) => b.type === 'story' && b.meta.headline));
});

test('blank layout writes a file and registers it', () => {
  const files = draftFiles(draft([], { kind: 'blank', name: 'my-front' }), disk);
  const parsed = parseLayout(files['layouts/my-front.md']!);
  assert.deepEqual(boxesOf(parsed.root!).map((b) => b.name), ['main']);
  const blocks = blocksOf(files['index.md']);
  assert.equal(blocks.length, 1);
  assert.equal(blocks[0]!.meta.slot, 'main');
  assert.equal(parseFile(files['index.md']!).meta.layout, 'my-front');
  assert.deepEqual(getHeadMap(files['layouts/index.md']!, 'layouts'), [['front', 'Front page'], ['my-front', 'My Front']]);
  assert.match(files['layouts/index.md']!, /can-layout: role:editor/);
  assert.ok(!Object.keys(draftFiles(draft([page('news')]), disk)).some((k) => k.startsWith('layouts/')));
});

test('problems: a valid draft has none', () => {
  assert.deepEqual(problems(draft([page('news', [page('sport')]), page('committee')], { kind: 'file', name: 'front' }), disk), []);
});

test('problems: each bad input is reported', () => {
  const bad: [string, Draft][] = [
    ['uppercase slug', draft([page('News')])],
    ['reserved slug', draft([page('layouts')])],
    ['sibling slugs', draft([page('news'), { ...page('news'), title: 'Other' }])],
    ['top-level titles', draft([page('news'), { ...page('other'), title: 'News' }])],
    ['empty title', draft([{ ...page('news'), title: ' ' }])],
    ['root parent', draft([], { kind: 'parent' })],
    ['blank named as preset', draft([], { kind: 'blank', name: 'three-columns' })],
    ['blank named as layout', draft([], { kind: 'blank', name: 'front' })],
    ['unknown preset', draft([], { kind: 'preset', name: 'nope' })],
    ['unknown layout file', draft([], { kind: 'file', name: 'nope' })],
    ['too many files', draft(Array.from({ length: 20 }, (_, i) => page(`p${i}`)))],
  ];
  for (const [what, d] of bad) {
    const ps = problems(d, disk);
    assert.equal(ps.length, 1, `${what}: ${JSON.stringify(ps)}`);
    assert.ok(ps[0]!.trim(), what);
  }
});

test('readDraft falls back to the empty draft', () => {
  for (const j of [null, 'junk', '{"root":5}']) assert.deepEqual(readDraft(j), emptyDraft(), String(j));
  const d = draft([page('news', [page('sport')])], { kind: 'file', name: 'front' });
  assert.deepEqual(readDraft(JSON.stringify(d)), d);
});

test('emptyDraft', () => {
  const e = emptyDraft();
  assert.equal(e.root.slug, '');
  assert.equal(e.root.title, 'Front page');
  assert.deepEqual(e.root.kids, []);
  assert.deepEqual(e.paper, { name: 'The [Town] Courier', motto: '', style: 'broadsheet' });
  assert.deepEqual(e.root.layout, { kind: 'preset', name: 'big-picture' });
  const fromDisk = emptyDraft({ ...disk, paper: '---\nname: Old\nmotto: M\nstyle: tabloid\n---\n' });
  assert.deepEqual(fromDisk.paper, { name: 'Old', motto: 'M', style: 'tabloid' });
  assert.deepEqual(fromDisk.root.layout, { kind: 'file', name: 'front' });
  assert.equal(emptyDraft({ ...disk, paper: '---\nstyle: fancy\n---\n' }).paper.style, 'broadsheet');
});

test('loadDisk reads the paper and the listed layouts', async () => {
  const frontText = readFileSync(new URL('../../public/content/layouts/front.md', import.meta.url), 'utf8');
  const d = await loadDisk(memorySource({
    'paper.md': '---\nname: X\n---\n',
    'layouts/index.md': '---\nlayouts:\n  front: Front page\n  gone: Gone\n  empty: Empty\n---\n',
    'layouts/front.md': frontText,
    'layouts/empty.md': '---\ntitle: Empty\n---\n',
  }));
  assert.equal(d.paper, '---\nname: X\n---\n');
  assert.deepEqual(Object.keys(d.layouts), ['front']);
  assert.deepEqual(d.layouts.front, { title: 'Front page', boxes: FRONT_BOXES });
  assert.deepEqual(await loadDisk(memorySource({})), { paper: null, layoutsIndex: null, layouts: {} });
});

test('draftEdits rebuild paper.md and layouts/index.md from a given base', () => {
  const d = draft([page('news')], { kind: 'blank', name: 'my-front' });
  const edits = draftEdits(d);
  const files = draftFiles(d, disk);
  assert.deepEqual(Object.keys(edits).sort(), ['layouts/index.md', 'paper.md']);
  assert.equal(edits['paper.md']!(disk.paper), files['paper.md']);
  assert.equal(edits['layouts/index.md']!(disk.layoutsIndex), files['layouts/index.md']);
  const newer = edits['paper.md']!('---\nname: Old\near-left: Sunny\n---\n');
  assert.match(newer, /ear-left: Sunny/);
  assert.match(newer, /name: The Eyam Echo/);
  assert.deepEqual(Object.keys(draftEdits(draft([page("news")]))), ['paper.md']);
});

test('settleBlanks turns written blank layouts into layout files', () => {
  const d = draft([page('news', [], { kind: 'blank', name: 'news-grid' })], { kind: 'blank', name: 'my-front' });
  const s = settleBlanks(d, disk);
  assert.deepEqual(s.draft.root.layout, { kind: 'file', name: 'my-front' });
  assert.deepEqual(s.draft.root.kids[0]!.layout, { kind: 'file', name: 'news-grid' });
  assert.deepEqual(s.disk.layouts['my-front'], { title: 'My Front', boxes: ['main'] });
  assert.deepEqual(s.disk.layouts.front, disk.layouts.front);
  assert.deepEqual(problems(s.draft, s.disk), []);
  assert.deepEqual(d.root.layout, { kind: 'blank', name: 'my-front' }); // input untouched
});
