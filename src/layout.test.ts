import { test } from 'node:test';
import assert from 'node:assert/strict';
import { placements, parseLayout, boxesOf, assignSlots, treePlacements } from './layout.ts';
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

const at3 = (b: Block) => placements([story(100), story(100), story(100), b], 'broadsheet')[3]?.size;

test('brief rule at index 3', () => {
  assert.equal(at3(story(59)), 'brief');
  assert.equal(at3(story(60)), 'column');
  assert.equal(at3(story(10, { image: 'a.jpg' })), 'column');
  assert.equal(at3({ type: 'crossword', meta: {}, body: words(10) }), 'column');
  assert.equal(placements([story(100), story(10)], 'broadsheet')[1]?.size, 'feature');
});

test('lead-and-briefs exact entries', () => {
  assert.deepEqual(placements(five, 'broadsheet', 'lead-and-briefs'), [
    { size: 'lead', span: 4, rows: 3 },
    { size: 'brief', span: 2, rows: 3 },
    { size: 'brief', span: 2, rows: 3 },
    { size: 'brief', span: 2, rows: 3 },
    { size: 'brief', span: 2, rows: 1 },
  ]);
});

test('unknown and inherited preset names use the default rule', () => {
  const d = placements(five, 'broadsheet');
  assert.deepEqual(placements(five, 'broadsheet', 'nope'), d);
  assert.deepEqual(placements(five, 'broadsheet', 'constructor'), d);
});

const FRONT = `---\ntitle: Front page\n---\npage rows\n  masthead fixed 90px\n  hero grow 2\n  body cols grow 3\n    main grow 2\n    side rows\n      side-a\n      side-b fit\n    rail fixed 200px\n`;

test('parseLayout: full tree with sizes and defaults', () => {
  const { root, skipped } = parseLayout(FRONT);
  assert.equal(skipped, 0);
  assert.equal(root?.dir, 'rows');
  assert.deepEqual(root?.kids.map((k) => [k.name, k.dir, k.size]), [
    ['masthead', undefined, { kind: 'fixed', px: 90 }],
    ['hero', undefined, { kind: 'grow', n: 2 }],
    ['body', 'cols', { kind: 'grow', n: 3 }],
  ]);
  const side = root!.kids[2]!.kids[1]!;
  assert.deepEqual(side.size, { kind: 'grow', n: 1 });
  assert.deepEqual(side.kids.map((k) => [k.name, k.size]), [['side-a', { kind: 'grow', n: 1 }], ['side-b', { kind: 'fit' }]]);
});

test('parseLayout: bad lines are skipped and counted, with their subtree', () => {
  const t = `page rows\n  ok\n  Bad Name\n    child\n  a fixed 10\n  b grow 0\n   odd-indent\n  # comment\n\n  c\n`;
  const { root, skipped } = parseLayout(t);
  assert.deepEqual(root?.kids.map((k) => k.name), ['ok', 'c']);
  assert.equal(skipped, 5); // Bad Name, child, `fixed 10` (no px), `grow 0`, odd-indent
});

test('parseLayout: duplicate box names keep the first', () => {
  const { root } = parseLayout('page rows\n  a\n  a\n');
  assert.deepEqual(root?.kids.map((k) => k.name), ['a', '']);
});

test('parseLayout: no valid root', () => {
  assert.equal(parseLayout('---\ntitle: x\n---\n').root, null);
  assert.equal(parseLayout('  indented first\n').root, null);
});

test('parseLayout: lines under a box are skipped with their subtree', () => {
  const { root, skipped } = parseLayout('page rows\n  a\n    under-box\n      deeper\n  b\n');
  assert.deepEqual(root?.kids.map((k) => k.name), ['a', 'b']);
  assert.equal(root!.kids[0]!.kids.length, 0);
  assert.equal(skipped, 2);
});

test('parseLayout: a single box is a valid layout', () => {
  assert.deepEqual(parseLayout('page\n').root, { name: 'page', size: { kind: 'grow', n: 1 }, kids: [] });
});

const s = (slot?: string): Block => ({ type: 'story', meta: slot ? { slot } : {}, body: 'x' });
const boxes = boxesOf(parseLayout('page rows\n  a\n  g cols\n    b\n    c\n').root!);

test('boxesOf: depth-first order', () => assert.deepEqual(boxes.map((b) => b.name), ['a', 'b', 'c']));

test('assignSlots: rules 1-4', () => {
  // block1 → c (rule 1); block0 → a, block2 → b (rule 2); block3 unknown slot, no empty box left → last box c (rule 3)
  assert.deepEqual(assignSlots(boxes, [s(), s('c'), s(), s('nope')]), [[0], [2], [1, 3]]);
  // several named into one box stack in page order (rule 4)
  assert.deepEqual(assignSlots(boxes, [s('b'), s('b')]), [[], [0, 1], []]);
  // a box filled by rule 2 is not reused while another box is empty
  assert.deepEqual(assignSlots(boxes, [s(), s(), s(), s()]), [[0], [1], [2, 3]]);
});

test('assignSlots: one-box layout takes everything; unnamed duplicate box receives rule-2 blocks', () => {
  assert.deepEqual(assignSlots(boxesOf(parseLayout('page\n').root!), [s('x'), s()]), [[0, 1]]);
  const dup = boxesOf(parseLayout('page rows\n  a\n  a\n').root!);
  assert.deepEqual(assignSlots(dup, [s('a'), s()]), [[0], [1]]);
});

test('treePlacements', () => {
  assert.deepEqual(treePlacements([s(), { ...s(), meta: { size: 'brief' } }, s()]).map((p) => p.size), ['lead', 'brief', 'column']);
  assert.ok(treePlacements([s(), s()]).every((p) => p.span === 1 && p.rows === 1));
});
