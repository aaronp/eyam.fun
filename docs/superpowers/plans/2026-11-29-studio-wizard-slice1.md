# Studio wizard, slice 1 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A dev-only `/studio.html` wizard (Paper → Layout → Pages → Write → Done) that drafts a new paper in the
browser and writes it through the real API as ordinary files whose tree matches the page tree.

**Architecture:** A pure `src/studio/draft.ts` turns the wizard's state into file texts (tested). `src/studio/write.ts`
plans and performs the write against an `Api` (tested with a fake). `src/studio/wizard.ts` + `src/studio.ts` +
`studio.html` are the UI, checked by hand.

**Tech Stack:** TypeScript strict, Vite, Bun tests (`node:test` + `node:assert/strict`), no new dependencies.

**Spec:** `docs/superpowers/specs/2026-11-29-studio-wizard-design.md` (slice 1 only).

## Global Constraints

- No new runtime dependencies. TypeScript strict; `bun run typecheck` and `bun test src/ server/` stay green.
- `studio.html` is dev-only, like `playground.html`: not a build input, never in `dist/`.
- Page and layout text is produced with the existing `serialiseBlock` / `writeDoc` (`src/doc.ts`), and `paper.md` /
  `layouts/index.md` are edited with `setHeadKey` / `setHeadMap`, never rebuilt, so their other keys stay.
- Slugs and box/layout names: `[a-z0-9-]+`. Reserved slugs: `layouts`, `parts`.
- At most 20 files per Write (`MAX_FILES` in `server/api.ts`); every generated file counts.
- Nothing is written before the user confirms on the Write step. The draft survives a failed Write.
- Files: front page `index.md`; a page with children `<path>/index.md`; a page without `<path>.md`.
- Menu (`sections:`): the front page (`<root title>: /`) then the top-level pages in tree order; nested pages not.

## Review Focus

1. Giving a leaf page a child (or removing its last child) changes its file between `x.md` and `x/index.md`; the
   generated file set and teaser `src` (site paths, not files) must follow. Test: `draftFiles` for both shapes.
2. Two top-level pages with the same title would write a duplicate `sections:` key. Expected: `problems()` reports it
   and Write is blocked. Test in Task 1.
3. A Write against a fresh clone replaces the sample's `index.md` and `paper.md` (sha read first) and lists the
   sample's other pages as leftovers; `paper.md`'s `sources:` / `imprint:` survive. Test in Tasks 1 and 2.
4. A stale draft in `sessionStorage` (old shape, junk) must not break the Studio: `readDraft` falls back to the
   empty draft. Test in Task 1.
5. "Same as parent" on a page whose ancestors are also "Same as parent" resolves to the nearest real choice; the root
   cannot be "Same as parent". Test in Task 1.

---

### Task 1: The draft model (`src/studio/draft.ts`)

**Files:**
- Create: `src/studio/draft.ts`
- Test: `src/studio/draft.test.ts`

**Interfaces:**
- Consumes: `serialiseBlock`, `writeDoc`, `setHeadKey`, `setHeadMap`, `getHeadMap` (`src/doc.ts`); `parseFile`
  (`src/parse.ts`); `PRESETS`, `parseLayout`, `boxesOf` (`src/layout.ts`); `STYLES`, `type Style` (`src/load.ts`);
  `type ContentSource`, `memorySource` (tests) (`src/sources.ts`).
- Produces:
  ```ts
  export type LayoutChoice = { kind: 'preset' | 'file' | 'blank'; name: string } | { kind: 'parent' };
  export interface DraftPage { slug: string; title: string; layout: LayoutChoice; kids: DraftPage[] } // root slug ''
  export interface Draft { paper: { name: string; motto: string; style: Style }; root: DraftPage }
  export interface Disk { paper: string | null; layoutsIndex: string | null; layouts: Record<string, { title: string; boxes: string[] }> }
  export interface FlatPage { site: string; file: string; title: string; layout: LayoutChoice; depth: number; node: DraftPage }
  export const MAX_WRITE_FILES = 20;
  export function emptyDraft(disk?: Disk): Draft;
  export function readDraft(json: string | null, disk?: Disk): Draft;
  export const titleFromSlug: (slug: string) => string;
  export function flatten(d: Draft): FlatPage[];          // tree order, root first; layout already resolved (never 'parent')
  export function problems(d: Draft, disk: Disk): string[]; // [] = writable
  export function draftFiles(d: Draft, disk: Disk): Record<string, string>; // path → text, sorted by path
  export async function loadDisk(src: ContentSource): Promise<Disk>;
  ```

- [ ] **Step 1: Write the failing tests** in `src/studio/draft.test.ts`. Build drafts by hand; assert on
  `parseFile(text)` (meta and blocks), not exact text, except where noted.

  ```ts
  const disk: Disk = { paper: '---\nname: Old\nsources:\n  weather: local:/content/parts\nimprint: Printed.\nsections:\n  Old: /old\n---\n',
    layoutsIndex: '---\ntitle: Layouts\ncan-layout: role:editor\nlayouts:\n  front: Front page\n---\n',
    layouts: { front: { title: 'Front page', boxes: ['masthead', 'hero', 'main', 'side-a', 'side-b', 'rail'] } } };
  const page = (slug: string, kids: DraftPage[] = [], layout: LayoutChoice = { kind: 'parent' }): DraftPage =>
    ({ slug, title: titleFromSlug(slug), layout, kids });
  const draft = (kids: DraftPage[], rootLayout: LayoutChoice = { kind: 'preset', name: 'big-picture' }): Draft =>
    ({ paper: { name: 'The Eyam Echo', motto: 'All the news', style: 'gazette' }, root: { slug: '', title: 'Front page', layout: rootLayout, kids } });
  ```
  - `file paths follow the tree`: `draft([page('news', [page('sport')]), page('committee')])` → keys of
    `draftFiles` are exactly `['committee.md', 'index.md', 'news/index.md', 'news/sport.md', 'paper.md']`;
    `flatten` sites are `['/', '/news', '/news/sport', '/committee']`.
  - `a leaf becomes a folder when it gets a child`: `draft([page('news')])` has `news.md`; with a child it has
    `news/index.md` and no `news.md`.
  - `paper.md is edited, not replaced`: `parseFile(files['paper.md']).meta` has `name: 'The Eyam Echo'`,
    `motto: 'All the news'`, `style: 'gazette'`, `imprint: 'Printed.'`, `sources: { weather: 'local:/content/parts' }`,
    and `getHeadMap(text, 'sections')` equals `[['Front page', '/'], ['News', '/news'], ['Committee', '/committee']]`
    (nested `/news/sport` absent). With `disk.paper === null` it still has name, motto, style and sections.
  - `same as parent resolves upward`: root `{kind:'file', name:'front'}`, `news` parent, `news/sport` parent →
    every page's `layout:` meta is `'front'`, and `flatten` layouts are `{kind:'file', name:'front'}`.
  - `blocks fill the layout's boxes`: root layout file `front` (6 boxes) with top-level `news`, `committee` →
    index.md blocks are `[story, teaser, teaser, story, story, story]`, their `meta.slot` are the six box names in
    order, teasers' `meta.src` are `'/news'`, `'/committee'`. Preset `three-columns` page → 3 stories, no `slot`.
    Preset `big-picture` → 4 blocks.
  - `more top-level pages than boxes`: preset `three-columns` root with 4 top-level pages → `[story, teaser, teaser]`.
  - `story lengths by position`: on a `big-picture` non-front page, block 0 body has 3 paragraphs (split on `\n\n`),
    blocks 1–2 have 1 paragraph, block 3's body is one sentence; every story has a non-empty `headline`.
  - `blank layout writes a file and registers it`: root `{kind:'blank', name:'my-front'}` →
    `files['layouts/my-front.md']` parses with `parseLayout` to boxes `['main']`; the page's one block has
    `slot: 'main'`; `getHeadMap(files['layouts/index.md'], 'layouts')` equals
    `[['front', 'Front page'], ['my-front', 'My Front']]` and the text still contains `can-layout: role:editor`.
    No blank anywhere → no `layouts/` keys in the result.
  - `problems`: `[]` for a valid draft. Each of these yields one non-empty problem string: a slug `'News'`; a slug
    `'layouts'`; two sibling slugs `'news'`; two top-level titles `'News'`; an empty title; root layout
    `{kind:'parent'}`; a blank name that is a preset (`'three-columns'`) or an existing layout (`'front'`);
    a preset name not in `PRESETS`; a file layout not in `disk.layouts`; 20 top-level pages (22 files with
    `index.md` and `paper.md` → over `MAX_WRITE_FILES`).
  - `readDraft`: `readDraft(null)`, `readDraft('junk')`, `readDraft('{"root":5}')` each deep-equal `emptyDraft()`;
    `readDraft(JSON.stringify(d))` deep-equals `d`.
  - `emptyDraft`: root slug `''`, title `'Front page'`, no kids; paper name/motto from `disk.paper` when given, else
    `'The [Town] Courier'` / `''`; style from `disk.paper`'s `style:` when it is one of `STYLES`, else `'broadsheet'`;
    root layout `{kind:'file', name:'front'}` when `disk.layouts.front` exists, else `{kind:'preset', name:'big-picture'}`.
  - `loadDisk`: over `memorySource({'paper.md': …, 'layouts/index.md': …, 'layouts/front.md': <the real
    public/content/layouts/front.md text>})` → `layouts.front.boxes` equals the six names above and title
    `'Front page'`; a source with nothing → `{ paper: null, layoutsIndex: null, layouts: {} }`; an index entry whose
    file is missing or has no boxes is left out.

- [ ] **Step 2: Run to verify they fail.** Run: `bun test src/studio/draft.test.ts`. Expected: FAIL (module not found).

- [ ] **Step 3: Implement `src/studio/draft.ts`.** Notes the tests don't pin:
  - Page text: head `---\ntitle: <title>\nlayout: <name>\n---\n\n`, then `serialiseBlock` per block (or `writeDoc`
    with `raw: null` blocks).
  - Story copy, bracketed like the sample's `public/content/index.md`: position 0 → kicker `[Section]`, headline
    `[Lead headline]`, summary `[A deck: one or two lines that expand on the headline.]`, byline `By [Reporter name]`,
    three lorem paragraphs; positions 1–2 → headline `[Feature headline]`, one paragraph; later → headline
    `[Brief headline]`, one sentence. The front page's lead is position 0; its leftover boxes after the teasers
    continue the position count.
  - A blank layout file: `---\ntitle: <titleFromSlug(name)>\n---\npage rows\n  main\n`. `layouts/index.md` base when
    `disk.layoutsIndex` is null: `---\ntitle: Layouts\n---\n`.
  - `paper.md` base when `disk.paper` is null: `---\n---\n` then `setHeadKey` for each key.
  - `titleFromSlug`: hyphens to spaces, each word capitalised (`my-front` → `My Front`).
  - `loadDisk` reads `paper.md` and `layouts/index.md`, then each `layouts:` entry's `layouts/<name>.md`
    (names matching `[a-z0-9-]+` only).

- [ ] **Step 4: Run to verify they pass.** Run: `bun test src/studio/draft.test.ts && bun run typecheck`. Expected: PASS, no type errors.

- [ ] **Step 5: Commit.** `git add src/studio/draft.ts src/studio/draft.test.ts && git commit -m "feat(studio): draft model, paper files from the wizard's state"`

---

### Task 2: Planning and doing the Write (`src/studio/write.ts`)

**Files:**
- Create: `src/studio/write.ts`
- Test: `src/studio/write.test.ts`

**Interfaces:**
- Consumes: `type Api`, `ApiError`, `type SaveFile` (`src/edit/api.ts`); `isPageFile` (`src/routes.ts`).
- Produces:
  ```ts
  export interface WritePlan { files: SaveFile[]; create: string[]; replace: string[]; leftover: string[] }
  export async function planWrite(files: Record<string, string>, api: Pick<Api, 'file' | 'pages'>): Promise<WritePlan>;
  export const gitRm: (leftover: readonly string[]) => string; // '' when none
  export async function doWrite(plan: WritePlan, api: Pick<Api, 'save'>): Promise<void>;
  ```

- [ ] **Step 1: Write the failing tests** with a fake api over a `Record<string, string>` of stored files (sha =
  `'sha:' + path`; `file` throws `new ApiError(404, …)` when missing; `pages` returns stored `.md` keys; `save`
  records its argument).
  - `planWrite splits create and replace`: stored `{'index.md', 'paper.md', 'news/index.md', 'sport/index.md',
    'layouts/front.md'}`, files `{'index.md', 'paper.md', 'committee.md'}` → `create` `['committee.md']`,
    `replace` `['index.md', 'paper.md']`, `files` carry `baseSha` `'sha:index.md'`, `'sha:paper.md'`, `null`.
  - `leftover is stored pages not written`: same → `leftover` `['news/index.md', 'sport/index.md']` (no
    `layouts/front.md`, no `paper.md`: only `isPageFile` paths, minus written ones).
  - `planWrite rethrows other errors`: `file` throwing `ApiError(500)` → `planWrite` rejects with it.
  - `gitRm`: `gitRm([])` is `''`; `gitRm(['news/index.md', 'a b.md'])` is
    `"git rm 'public/content/news/index.md' 'public/content/a b.md'"`.
  - `doWrite saves once with every file`: `save` called once with `plan.files`.
  - `doWrite passes a 409 through`: `save` throwing `ApiError(409, { error: 'changed since you opened it', path:
    'index.md' })` → `doWrite` rejects with that `ApiError` (the UI keeps the draft).

- [ ] **Step 2: Run to verify they fail.** Run: `bun test src/studio/write.test.ts`. Expected: FAIL (module not found).

- [ ] **Step 3: Implement `src/studio/write.ts`.** `planWrite` reads files in parallel; `gitRm` single-quotes each
  path (escape `'` as `'\''`).

- [ ] **Step 4: Run to verify they pass.** Run: `bun test src/studio/ && bun run typecheck`. Expected: PASS.

- [ ] **Step 5: Commit.** `git add src/studio/write.ts src/studio/write.test.ts && git commit -m "feat(studio): plan and run the wizard's write"`

---

### Task 3: The wizard UI (`studio.html`, `src/studio.ts`, `src/studio/wizard.ts`)

**Files:**
- Create: `studio.html`, `src/studio.ts`, `src/studio/wizard.ts`, `src/studio/studio.css`
- Modify: `start.html` (add a card), `README.md` (one paragraph under Playground)

**Interfaces:**
- Consumes: Task 1 and Task 2 exports; `createApi`, `ApiError` (`src/edit/api.ts`); `takeToken`, `signInHref`
  (`src/session.ts`); `createSource` (`src/sources.ts`); `el`, `errorMessage` (`src/edit/mode.ts`); `PRESETS`
  (`src/layout.ts`); `STYLES`.
- Produces: nothing other tasks use.

- [ ] **Step 1: `studio.html`** like `playground.html` (charset, viewport, title `Studio`, the dev-only comment,
  `<script type="module" src="/src/studio.ts">`, a `<main id="studio">`), no `<newspaper-shell>`.

- [ ] **Step 2: `src/studio.ts`:** `takeToken(location.hash, sessionStorage)` (strip the token from the address as
  `app.ts` does); `disk = await loadDisk(createSource('local:/content'))`; draft from
  `readDraft(sessionStorage.getItem('eyam-studio'), disk)`; render the wizard; save the draft to
  `sessionStorage['eyam-studio']` after every change.

- [ ] **Step 3: `src/studio/wizard.ts`**, laid out as the spec's sketch (steps on the left, the step on the right,
  Back / Next; clicking a step on the left goes to it). Re-render the right pane from the draft after each change
  (no framework; `el`).
  - **Paper:** name, motto inputs; style `<select>` of `STYLES`.
  - **Layout:** a gallery of cards: each `PRESETS` name, each `disk.layouts` entry (its title, its box names drawn as
    small boxes), and **Blank** (asks a name). Picking one sets `root.layout`.
  - **Pages:** the tree from `flatten`, indented by `depth`. Per row: title input, slug input (not on `/`), layout
    `<select>` (Same as parent, presets, `disk.layouts`, Blank…), ↑ ↓ among siblings, **+ child**, **Remove**
    (`confirm` when it has children). **+ Page** adds a top-level page with slug `page-N`. Shows the file name per
    row and the running count `N of 20 files` (`Object.keys(draftFiles(...)).length`). `problems()` listed in red.
  - **Write:** without a token: a **Sign in** link to `signInHref('/studio.html')`. With one: `planWrite` over
    `createApi(token)`, then three lists (Create, Replace, Left as they are + the `gitRm` line in a `<pre>` with a
    Copy button) and a **Write N files** button, disabled while `problems()` is non-empty (show them). On click:
    `doWrite`; on error show `errorMessage(e)` and the error body's `path` if any, stay on Write; on success go to Done.
  - **Done:** each `flatten` row with its file and an **Open** link (`target="_blank"`, href the site path), and
    **Start again** (`confirm`, then `sessionStorage.removeItem('eyam-studio')` and reload).

- [ ] **Step 4: `src/studio/studio.css`** imported from `src/studio.ts`: two-column grid, system-ui font, the gallery
  cards. Keep it short.

- [ ] **Step 5: `start.html` card** `<a href="/studio.html"><h2>Studio</h2><p>Bootstrap a new paper: layout, page
  tree, lorem, then write the files.</p><code>/studio.html</code></a>` as the first card; `README.md`: one paragraph
  after the `start.html` paragraph saying what `/studio.html` does, that Write needs sign-in and replaces the front
  page and other generated pages, edits `paper.md`, and that it is never built or deployed.

- [ ] **Step 6: Verify.** Run: `bun test src/ server/ && bun run typecheck && bun run build && ls dist`. Expected:
  all pass; `dist/` has no `studio.html`. Then by hand: `bun run dev`, open `/studio.html`, build `/`, `/news`,
  `/news/sport`, `/committee`; sign in (admin); Write; open `/` and check the teasers link to News and Committee and
  `/news/sport` renders. (Subagents can't run a browser: report this step as for the user.)

- [ ] **Step 7: Commit.** `git add studio.html src/studio.ts src/studio/wizard.ts src/studio/studio.css start.html README.md && git commit -m "feat(studio): bootstrap wizard at /studio.html"`
