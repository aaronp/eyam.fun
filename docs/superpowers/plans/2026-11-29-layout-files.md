# Layout files (Studio step 1) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Pages can use a reusable layout file (`layout: front` → `layouts/front.md`, a tree of row/column groups and named boxes), with blocks placed into boxes by `slot:`, rendered in every style and width, permission-checked, and published.

**Architecture:** A small parser and slot-assignment functions in `src/layout.ts`; the loader reads the layout file at the page's version; the renderer emits nested `<news-group>`/`<news-box>` flex elements instead of the grid; base CSS does the sizing and narrow-width stacking with a container query. Server permissions and publish learn about `layouts/`. Edit mode hides grid-only controls on such pages.

**Tech Stack:** TypeScript (strict), Lit (unchanged here), Vite, `bun test` with `node:test` + `node:assert/strict`.

**Spec:** `docs/superpowers/specs/2026-11-29-layout-studio-design.md` (this plan covers "Step 1" plus the step-1 items in "Permissions for layout files", "Where layout files come from", "Publishing" and "The inline ✎ editor on layout-file pages"; the Studio and its "Open in Studio" link are a later plan).

## Global Constraints

- No new runtime dependencies. Native CSS (flexbox, container queries).
- Layout and box names: `[a-z0-9-]+`, unique within a file; always escaped on output.
- `layout:` naming a preset (`big-picture`, `three-columns`, `lead-and-briefs`) behaves exactly as today. Pages without a layout file render exactly as today.
- Content always wins: no box ever renders smaller than its content; nothing overlaps.
- Narrow stacking breakpoint: **620px** of `<news-page>`'s own width (container query, not `@media`).
- Layout files always come from the `main` source, read at `versionFor('main', undefined, pins)`.
- Broken things show a small placeholder rather than breaking the page.
- Commits end with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- Checks: `bun test src/ server/` and `bun run typecheck` pass after every task.

## Review Focus

1. `layout: ../paper` or `layout: Front Page` (not a valid name): never read outside `layouts/`; shows "Missing layout" and the grid. Test in Task 3.
2. More blocks than boxes, or a layout that is one box: everything lands somewhere, nothing dropped. Test in Task 2.
3. Reading a past issue (`?issue=T`): the page uses the layout as it was at T, not today's. Test in Task 3.
4. A `can-edit`-only editor changing a layout file's tree or a block's `slot:`: refused with `need: 'layout'`. Test in Task 5.
5. Publishing a page whose layout is already live: the live layout is not touched. Test in Task 6.

---

### Task 1: Parse layout files

**Files:**
- Modify: `src/layout.ts`
- Test: `src/layout.test.ts`

**Interfaces:**
- Produces:
  - `export type BoxSize = { kind: 'grow'; n: number } | { kind: 'fixed'; px: number } | { kind: 'fit' }`
  - `export interface LayoutNode { name: string; dir?: 'rows' | 'cols'; size: BoxSize; kids: LayoutNode[] }` (a node with `dir` is a group; without, a box; a box with a duplicate name gets `name: ''`)
  - `export interface ParsedLayout { root: LayoutNode | null; skipped: number }`
  - `export function parseLayout(fileText: string): ParsedLayout`

- [ ] **Step 1: Write the failing tests** in `src/layout.test.ts`:

```ts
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

test('parseLayout: a single box is a valid layout', () => {
  assert.deepEqual(parseLayout('page\n').root, { name: 'page', size: { kind: 'grow', n: 1 }, kids: [] });
});
```

- [ ] **Step 2: Run, expect FAIL** — `bun test src/layout.test.ts` → `parseLayout` is not exported.

- [ ] **Step 3: Implement `parseLayout`** in `src/layout.ts`. Body = `parseFile(fileText).blocks[0]?.body` when that block is the untyped lead (type `story`, empty meta), else `''`. Per line (skip blank and `#`-comment lines): indent must be an even number of spaces and at most one level deeper than the last *accepted* line; tokens `name [rows|cols] [grow [N] | fixed Npx | fit]`, `N` a positive integer, `Npx` a positive integer + `px`; name `/^[a-z0-9-]+$/`. Any failure → `skipped++` and every deeper line until the indent returns to ≤ the bad line's is also skipped (counted). First accepted line must have indent 0 and is the root; a second indent-0 line is skipped. Duplicate *box* names (nodes without `dir`) after the first → `name: ''`.

- [ ] **Step 4: Run, expect PASS** — `bun test src/layout.test.ts`.

- [ ] **Step 5: Commit** — `git add src/layout.ts src/layout.test.ts && git commit -m "feat(layout): parse layout files"`

### Task 2: Assign blocks to boxes

**Files:**
- Modify: `src/layout.ts`
- Test: `src/layout.test.ts`

**Interfaces:**
- Consumes: `LayoutNode`, `Placement`, `Block`.
- Produces:
  - `export function boxesOf(root: LayoutNode): LayoutNode[]` — boxes (nodes without `dir`) depth-first, in file order.
  - `export function assignSlots(boxes: readonly LayoutNode[], blocks: readonly Block[]): number[][]` — per box, the block indices it holds, in page order.
  - `export function treePlacements(blocks: readonly Block[]): Placement[]` — `size` from a valid `size:` meta, else `'lead'` for index 0, else `'column'`; `span: 1, rows: 1`.

- [ ] **Step 1: Write the failing tests:**

```ts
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
```

- [ ] **Step 2: Run, expect FAIL** — `bun test src/layout.test.ts`.
- [ ] **Step 3: Implement** `boxesOf`, `assignSlots`, `treePlacements` in `src/layout.ts`. A box with `name: ''` never matches a `slot:`.
- [ ] **Step 4: Run, expect PASS.**
- [ ] **Step 5: Commit** — `git commit -m "feat(layout): assign blocks to layout boxes"`

### Task 3: Load the layout file

**Files:**
- Modify: `src/load.ts` (the `LoadedPage` interface; `loadPage` start and return)
- Test: `src/load.test.ts`

**Interfaces:**
- Consumes: `parseLayout`, `PRESETS` from `src/layout.ts`; `versionFor` from `src/refs.ts`.
- Produces: `LoadedPage` gains `tree?: LayoutNode; layoutMissing?: boolean; layoutSkipped?: number`. `layout` keeps the raw `layout:` value.

- [ ] **Step 1: Write the failing tests** (add files to the `main` memory source in `src/load.test.ts`):

```ts
// fixture additions
'layouts/front.md': 'page rows\n  top\n  bottom\n',
'@T/layouts/front.md': 'page\n',
'uses.md': '---\nlayout: front\n---\nHi',
'@T/uses.md': '---\nlayout: front\n---\nHi',
'missing.md': '---\nlayout: nope\n---\nHi',
'evil.md': '---\nlayout: ../paper\n---\nHi',
'preset.md': '---\nlayout: big-picture\n---\nHi',
'bad-lines.md': '---\nlayout: badl\n---\nHi',
'layouts/badl.md': 'page rows\n  ok\n  Bad\n',
```

```ts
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

test('/layouts/… is not a reader page', async () => {
  assert.equal((await load('/layouts/front')).status, 'not-found');
});
```

(`load` = the file's existing helper that calls `loadPage(new URL('http://x' + path), …)`; use whatever name the file already has.)

- [ ] **Step 2: Run, expect FAIL** — `bun test src/load.test.ts`.
- [ ] **Step 3: Implement.** Right after `normalizePath`, `path === '/layouts' || path.startsWith('/layouts/')` → `not-found`. Before the final `return`: if `meta.layout` is a non-empty string and not an own key of `PRESETS`: if it matches `/^[a-z0-9-]+$/`, `read({ source: 'main', path: \`layouts/${name}.md\`, version: versionFor('main', undefined, pins) })`; text `null`, a read error, or `parseLayout(...).root === null` → `layoutMissing: true`; else `tree` and `layoutSkipped` (only when > 0). Invalid name → `layoutMissing: true` with no read.
- [ ] **Step 4: Run, expect PASS.**
- [ ] **Step 5: Commit** — `git commit -m "feat(load): read a page's layout file"`

### Task 4: Render the tree, and its CSS

**Files:**
- Modify: `src/render.ts` (`renderPage`), `src/edit/panel.ts:228`, `public/css/base.css`
- Test: `src/render.test.ts`

**Interfaces:**
- Consumes: `boxesOf`, `assignSlots`, `treePlacements`, `placements`, `LoadedPage.tree/layoutMissing/layoutSkipped`.
- Produces: `export function pagePlacements(page: LoadedPage): Placement[]` in `src/render.ts` (tree → `treePlacements(page.blocks)`, else `placements(page.blocks, page.style, page.layout)`). Markup: `<news-page name="…" layout="<name>">` containing `<news-group dir="rows|cols" style="flex: …">` and `<news-box name="…" style="flex: …"[ empty]>` with panels inside. Root has no `style`. Flex values: grow N → `N 1 0`, fixed → `0 0 Npx`, fit → `0 0 auto`.

- [ ] **Step 1: Write the failing tests** in `src/render.test.ts`:

```ts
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
});
```

- [ ] **Step 2: Run, expect FAIL** — `bun test src/render.test.ts`.
- [ ] **Step 3: Implement** in `renderPage`: when `page.tree`, render the tree with `renderPanel` for each assigned block (sharing one `used` set, panels in box order), using `pagePlacements(page)`. Missing: prepend `<news-story>` placeholder `Missing layout: <layout>` before the grid panels. Edit + `layoutSkipped`: prepend placeholder `Layout <layout>: N lines skipped`. Replace `placements(page.blocks, o.style, page.layout)[k]` in `src/edit/panel.ts:228` with `pagePlacements(page)[k]` (keep the `--cols` line).
- [ ] **Step 4: Add CSS** to `public/css/base.css` (after the grid rules), header comment updated to mention layout pages:
  - `news-page[layout] { display: flex; flex-direction: column; container-type: inline-size; }`
  - `news-group { display: flex; gap: var(--row-gap, 22px) var(--col-gap, 24px); min-width: 0; }` with `[dir='rows']` → `flex-direction: column`, `[dir='cols']` → `row`.
  - `news-box { display: flex; flex-direction: column; gap: var(--row-gap, 22px); min-width: 0; overflow-wrap: anywhere; }` (no `min-height` rule anywhere — content wins).
  - `@container (max-width: 620px) { news-group[dir='cols'] { flex-direction: column; } news-group, news-box { flex: 0 0 auto !important; } }`
  - In `public/css/plain.css`: the same two rules unconditionally (`news-page[layout] news-group[dir='cols']` stacks; items `flex: 0 0 auto !important`).
- [ ] **Step 5: Run** `bun test src/ && bun run typecheck` → PASS.
- [ ] **Step 6: Commit** — `git commit -m "feat(render): render layout trees with flex boxes"`

### Task 5: Permissions — `slot` and `layouts/`

**Files:**
- Modify: `src/permissions.ts` (`DISPLAY_KEYS`, `classify`), `server/api.ts:165`
- Test: `src/permissions.test.ts`, `server/api.test.ts`

**Interfaces:**
- Produces: `DISPLAY_KEYS` includes `'slot'`. `classify(oldText: string, newText: string, path?: string)` — when `path` starts with `layouts/` and the texts differ, returns `{ layout: true, content: false }`.

- [ ] **Step 1: Write the failing tests.** In `src/permissions.test.ts`:

```ts
test('slot is a layout key; any change under layouts/ is layout', () => {
  assert.deepEqual(classify('--- story\nslot: a\n---\nx', '--- story\nslot: b\n---\nx'), { layout: true, content: false });
  assert.deepEqual(classify('page rows\n  a\n', 'page rows\n  b\n', 'layouts/front.md'), { layout: true, content: false });
  assert.deepEqual(classify('page rows\n  a\n', 'page rows\n  b\n', 'news/x.md'), { layout: false, content: true });
});
```

In `server/api.test.ts` (after "content editor cannot escalate"):

```ts
test('can-edit only cannot change a layout file', async () => {
  const L = 'page rows\n  a\n';
  const m = memStore({ 'index.md': '---\ncan-layout: role:editor\ncan-edit: role:writer\n---\n', 'layouts/front.md': L });
  const r = await save(m.store, 'role:writer', [{ path: 'layouts/front.md', text: 'page rows\n  b\n', baseSha: await sha(L) }]);
  assert.equal(r.status, 403); assert.equal(r.body.need, 'layout');
  assert.equal((await save(m.store, 'editor', [{ path: 'layouts/front.md', text: 'page rows\n  b\n', baseSha: await sha(L) }])).status, 200);
});
```

- [ ] **Step 2: Run, expect FAIL** — `bun test src/permissions.test.ts server/api.test.ts`.
- [ ] **Step 3: Implement**; pass `f.path` as the third argument at `server/api.ts:165`.
- [ ] **Step 4: Run, expect PASS** (whole suite: `bun test src/ server/`).
- [ ] **Step 5: Commit** — `git commit -m "feat(permissions): slot and layout files need can-layout"`

### Task 6: Publish carries a not-yet-live layout

**Files:**
- Modify: `server/api.ts` (`walk` inside the publish route)
- Test: `server/api.test.ts`

**Interfaces:**
- Consumes: `PRESETS` from `src/layout.ts`; the route's existing `carry`, `skip`, `seen`, `editable`, `store.read(p, LIVE)`.

- [ ] **Step 1: Write the failing test:**

```ts
test('publish carries the page layout only when it is not live yet', async () => {
  const P = '---\nlayout: front\n---\n--- story\nheadline: H\n---\nb\n';
  const mk = (liveLayout: boolean) => memStore(
    { 'index.md': '---\ncan-layout: role:editor\n---\n', 'paper.md': '---\nname: P\n---\n', 'p.md': P, 'layouts/front.md': 'page\n' },
    liveLayout ? { 'layouts/front.md': 'old\n' } : {});
  const fresh = mk(false);
  assert.deepEqual((await publish(fresh.store, 'editor', 'p.md')).body.carried, ['p.md', 'layouts/front.md']);
  const live = mk(true);
  assert.deepEqual((await publish(live.store, 'editor', 'p.md')).body.carried, ['p.md']);
  assert.equal(new TextDecoder().decode(live.live!.get('layouts/front.md')), 'old\n');
  const preset = memStore({ 'index.md': '---\ncan-layout: role:editor\n---\n', 'p.md': '---\nlayout: big-picture\n---\nx\n' }, {});
  assert.deepEqual((await publish(preset.store, 'editor', 'p.md')).body.carried, ['p.md']);
});
```

- [ ] **Step 2: Run, expect FAIL** — `bun test server/api.test.ts`.
- [ ] **Step 3: Implement** in `walk`, once per file, from `parseFile(text(s)).meta.layout`: string, not an own key of `PRESETS`, matches `/^[a-z0-9-]+$/` → `p = layouts/<name>.md`; if `seen.has(p)` return; head missing → `skip(p, 'missing')`; no edit rights → `skip(p, 'no rights')`; live copy exists (and `!store.local`) → `mark(p)` only; else `carry(p, s)`. Invalid name → nothing.
- [ ] **Step 4: Run, expect PASS** (`bun test server/`).
- [ ] **Step 5: Commit** — `git commit -m "feat(publish): carry a page's layout when it isn't live yet"`

### Task 7: Edit mode on layout-file pages

**Files:**
- Modify: `src/edit/mode.ts` (`renderExtra`, `layoutControls`, `togglePop`, the `mine.forEach` call)
- Test: `src/edit/mode.test.ts`

**Interfaces:**
- Consumes: `LoadedPage.tree`, `DISPLAY_KEYS`.
- Produces: `export const displayKeysFor = (page: Pick<LoadedPage, 'tree'>): string[]` — `DISPLAY_KEYS` minus `slot` always, and minus `size`, `span`, `rows` when `page.tree`.

- [ ] **Step 1: Write the failing test:**

```ts
test('displayKeysFor', () => {
  assert.deepEqual(displayKeysFor({}), ['size', 'span', 'rows', 'fit', 'image-pos', 'columns']);
  assert.deepEqual(displayKeysFor({ tree: { name: 'p', size: { kind: 'fit' }, kids: [] } }), ['fit', 'image-pos', 'columns']);
});
```

- [ ] **Step 2: Run, expect FAIL** — `bun test src/edit/mode.test.ts`.
- [ ] **Step 3: Implement** `displayKeysFor`; `togglePop` iterates it instead of `DISPLAY_KEYS`. When `st.page.tree`: `renderExtra` omits the preset `<select>` (keeps + Story / + Include, which append blocks that then fill by rule 2), and `layoutControls` omits ↑/↓ (keeps ✕ and ⚙).
- [ ] **Step 4: Run, expect PASS**; `bun run typecheck`.
- [ ] **Step 5: Commit** — `git commit -m "feat(edit): layout-file pages hide grid-only controls"`

### Task 8: Sample layout and end-to-end check

**Files:**
- Create: `public/content/layouts/index.md`, `public/content/layouts/front.md`, `public/content/layout-demo.md`
- Modify: `README.md` (Content section: one short paragraph on `layouts/`, `layout: <name>`, `slot:`)

- [ ] **Step 1: Write the content.**
  - `layouts/index.md`: top block `title: Layouts`, `can-layout: role:editor`, `layouts:` map with `front: Front page`.
  - `layouts/front.md`: the spec's example tree (`page rows` / `masthead fixed 90px` / `hero grow 2` / `body cols grow 3` / `main grow 2` / `side rows` (`side-a`, `side-b fit`) / `rail fixed 200px`). Note: the reader's shell already draws the masthead, so here `masthead` holds a short notice story.
  - `layout-demo.md`: `layout: front`, blocks with `slot:` for `hero` (a story with `image: news/images/…` from an existing image and `image-pos: wrap-left`, three paragraphs), `main` (a story), `rail` (`include` of `/notices/index.md`), plus one block with no `slot:` (fills `masthead`).
- [ ] **Step 2: Verify in a browser** with `make dev` at `http://localhost:8000/layout-demo`:
  - boxes appear as designed; the hero text wraps its image; nothing overlaps;
  - narrowing the window below ~620px of page width stacks the columns in order;
  - `?style=plain` stacks at every width; `?style=tabloid` keeps the same boxes;
  - `/layouts/front` shows "Page not found";
  - in `/playground.html?page=/layout-demo`, edit mode shows no preset dropdown and no ↑/↓, and ⚙ has no size/span/rows;
  - `/` and `/news` look unchanged.
- [ ] **Step 3: Run** `bun test src/ server/ && bun run typecheck` → PASS.
- [ ] **Step 4: Commit** — `git commit -m "content: sample layout and demo page; docs: layout files"`
