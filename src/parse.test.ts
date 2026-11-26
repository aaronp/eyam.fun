import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseFile } from './parse.ts';

const paper = `---
name: The Eyam Courier
motto: Est. 2026
date: Thursday, 26 November 2026
volume: Vol. I · No. 1
price: Free
style: broadsheet
# note
sources:
  sport: github:eyam-fc/results@a1b2c3d
  weather: local:content/weather
ear-left: Weather: fair, 9°C
ear-right: All the news that fits
imprint: Published by [Publisher], Eyam. Printed on recycled paper.
sections:
  Front page: /
  News: /news
  Sport: /sport
  Games: /games
routes:
  /sport: sport:index.md
---
`;

const page = `---
title: News
---

--- story
headline: Plague Sunday walk draws record crowd
kicker: Village life
summary: Over 400 followed the route from the church to Mompesson's Well
byline: By J. Smith
image: images/walk.jpg
---
The annual commemoration began at…

--- teaser
src: news/plague-walk
---

--- include
src: sport:results.md@latest
---

--- crossword
src: games/daily/crossword.json
---
`;

test('top block with nested maps', () => {
  const { meta, blocks } = parseFile(paper);
  assert.equal(meta.name, 'The Eyam Courier');
  assert.equal(meta['ear-left'], 'Weather: fair, 9°C');
  assert.deepEqual(meta.sections, { 'Front page': '/', News: '/news', Sport: '/sport', Games: '/games' });
  assert.deepEqual(meta.routes, { '/sport': 'sport:index.md' });
  assert.deepEqual(blocks, []);
});

test('blocks with meta and body', () => {
  const { blocks } = parseFile(page);
  assert.deepEqual(blocks.map((b) => b.type), ['story', 'teaser', 'include', 'crossword']);
  assert.equal(blocks[0]!.meta.headline, 'Plague Sunday walk draws record crowd');
  assert.equal(blocks[0]!.body, 'The annual commemoration began at…');
  assert.equal(blocks[2]!.meta.src, 'sport:results.md@latest');
  assert.equal(blocks[2]!.body, '');
});

test('leading text is a story', () => {
  assert.deepEqual(parseFile('Hello **world**\n\n--- story\nheadline: B\n---\nx').blocks, [
    { type: 'story', meta: {}, body: 'Hello **world**' },
    { type: 'story', meta: { headline: 'B' }, body: 'x' },
  ]);
});

test('bare rule stays in body', () => {
  const { blocks } = parseFile('--- story\n---\na\n\n---\n\nb');
  assert.equal(blocks.length, 1);
  assert.equal(blocks[0]!.body, 'a\n\n---\n\nb');
});

test('comments are skipped', () => {
  assert.deepEqual(parseFile('---\n# note\na: b\n---\n').meta, { a: 'b' });
});

test('a non key-value line ends meta and starts the body', () => {
  assert.deepEqual(parseFile('--- story\nJust text\nmore').blocks, [
    { type: 'story', meta: {}, body: 'Just text\nmore' },
  ]);
});

test('CRLF and trailing spaces', () => {
  assert.deepEqual(parseFile(page.replaceAll('\n', '  \r\n')), parseFile(page));
});

test('kv lines before a prose line are body, not meta', () => {
  assert.deepEqual(parseFile('--- story\nheadline: x\nJust text\n---\nbody').blocks, [
    { type: 'story', meta: {}, body: 'headline: x\nJust text\n---\nbody' },
  ]);
});

test('block meta skips blank lines and comments', () => {
  assert.deepEqual(parseFile('--- story\n# note\n\nheadline: x\n---\nbody').blocks, [
    { type: 'story', meta: { headline: 'x' }, body: 'body' },
  ]);
});

test('prototype keys are ignored', () => {
  const { meta, blocks } = parseFile('---\n__proto__:\n  x: y\nconstructor:\n  a: b\n---\n--- story\n__proto__: z\n---\n');
  assert.equal(({} as Record<string, unknown>).x, undefined);
  assert.deepEqual(meta, {});
  assert.deepEqual(blocks[0]!.meta, {});
});

test('leading BOM is ignored', () => {
  assert.equal(parseFile('\uFEFF---\nname: X\n---\n').meta.name, 'X');
});
