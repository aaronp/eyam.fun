# Link picker and page list (Part A) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Links between pages and stories are made by picking from a list of every page (and each page's stories)
instead of typing paths. Teasers can target one story. A teaser whose page has gone is hidden from readers. Publishing
a page carries its teasers' not-yet-live target pages.

**Architecture:**
- Server: `Store` gains `list(branch?)`, and a new `GET /api/pages` route returns the page files on `main`.
- Client: a pure module `src/edit/links.ts` (file → site path, rows, search, story anchors) and a DOM dialog
  `src/edit/picker.ts`. The inline panel editor's "Continues on" and 🔗 use the dialog.
- Loader and renderer: `#id` teasers, and quiet missing-teaser placeholders.
- Publish: link targets are checked against branch file lists, so live targets cost no reads and don't count
  toward the cap.

**Tech Stack:** TypeScript (strict), Vite, `bun test` with `node:test` + `node:assert/strict`.

**Spec:** `docs/superpowers/specs/2026-11-29-studio-and-links-design.md`. This plan covers "Part A". Part B (Studio,
Open in Studio, Save as new page, + Teaser) is a later plan.

## Global Constraints

- No new runtime dependencies.
- `GET /api/pages` needs sign-in. It returns `{ pages: string[] }`: `.md` paths on the default branch, sorted, that
  pass `checkPath(p, 'md')`. It leaves out paths starting `layouts/`, any path with a segment starting `@`,
  `paper.md`, and any path with a `parts` segment.
- A story's anchor is its `id:` when it matches `/^[\w-]+$/`, else `slug(headline)`. The same rule is used by the
  reader (`storyId`), the loader and the picker.
- Teaser fallback: an unknown `#id` falls back to the page's own teaser plus the edit-mode note
  `Story not found: #<id>`. A missing target page gives the `Missing: <src>` placeholder, which is hidden for
  readers and shown in edit mode.
- Publish: `MAX_PUBLISH_FILES` stays 12. Already-live `continued`/teaser targets are neither read nor counted.
  Internal links in body Markdown are not followed.
- The picker writes `id:` on a picked id-less story only when the user has edit rights on that page.
- Commits end with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- Checks: `bun test src/ server/` and `bun run typecheck` pass after every task.

## Review Focus

1. **A "New page…" stub linked only by a teaser or a body link** (not by `continued:`) must still save.
   `EditSession.dirty()` today only counts `continued`. Test in Task 5.
2. **Both `x.md` and `x/index.md` exist**: the picker shows `/x` once, pointing at the file the reader would show
   (`x.md`, like `contentCandidates`). Test in Task 5.
3. **Picking an id-less story whose slug is already another story's `id:` in that file**: the written id is made
   unique (`minutes-2`). Test in Task 5.
4. **`src: committee#minutes`** (no leading slash) and `src: /committee#` (empty id) resolve like `/committee` and
   `/committee`. Test in Task 3.
5. **A missing-teaser placeholder in a layout box** leaves that box with no panel for readers, but is still shown
   (and the box still found) in edit mode. Test in Task 3.

---

### Task 1: `Store.list` and `GET /api/pages`

**Files:**
- Modify: `server/store.ts`, `server/local-store.ts`, `server/api.ts`, `src/routes.ts`
- Test: `server/api.test.ts`, `server/store.test.ts`, `src/routes.test.ts`

**Interfaces:**
- Produces: `Store.list(branch?: string): Promise<string[]>`, which returns every file path (blobs only) on
  `branch` (default: the store's default branch). Also produces the route `'GET /api/pages': pages`, and
  `isPageFile(path: string): boolean` in `src/routes.ts`, which is the Global Constraints filter, `checkPath` aside.
  The client uses it too.

- [ ] **Step 1: Write failing tests.**
  - In `server/api.test.ts`, give `memStore` a `list(branch)` returning the sorted keys of `on(branch)`, and add a
    test `'pages lists page files, signed in only'`:
    - `call(store, null, '/api/pages')` → status 401.
    - A store with `index.md`, `paper.md`, `committee.md`, `committee/index.md`, `layouts/front.md`,
      `@2026-04-02/index.md`, `parts/today.md`, `news/parts/x.md`, `news/images/a.jpg`, `.github/x.md` →
      `{ pages: ['committee.md', 'committee/index.md', 'index.md'] }` for `as: 'editor'`.
  - In `server/store.test.ts`:
    - a `githubStore` test with a fake `fetch` answering `GET …/git/ref/heads/main` →
      `{ object: { sha: 'c1' } }`, `GET …/git/commits/c1` → `{ tree: { sha: 't1' } }`, and
      `GET …/git/trees/t1?recursive=1` → `{ truncated: false, tree: [{ path: 'a.md', type: 'blob' },
      { path: 'd', type: 'tree' }, { path: 'd/b.md', type: 'blob' }] }`. `list()` should give `['a.md', 'd/b.md']`.
    - a `localStore` test over a temp folder with `a.md` and `d/b.md` → `['a.md', 'd/b.md']`.
- [ ] **Step 2:** Run `bun test server/`. Expected: the new tests fail.
- [ ] **Step 3: Implement.**
  - GitHub store: ref → commit → recursive tree, filtered to `type === 'blob'`, sorted. A truncated tree throws
    `Error('GitHub tree truncated')`. Reuse the calls `commit` already makes; extract a helper if it shortens both.
  - Local store: `readdir(root, { recursive: true, withFileTypes: true })`, files only, `/`-separated, sorted.
  - Route `pages`: `store.list()`, filtered by `checkPath(p, 'md') && isPageFile(p)`.
  - Add a `src/routes.test.ts` case for `isPageFile`.
- [ ] **Step 4:** Run `bun test server/ && bun run typecheck`. Expected: PASS.
- [ ] **Step 5:** Commit: `feat(api): list page files`.

### Task 2: Client `pages()` (real API and playground)

**Files:**
- Modify: `src/edit/api.ts`, `src/playground/memory-api.ts`, `src/playground.ts`, `vite.config.ts`,
  `src/vite-env.d.ts`
- Test: `src/playground/memory-api.test.ts`

**Interfaces:**
- Consumes: `GET /api/pages` (Task 1).
- Produces: `Api.pages(): Promise<string[]>`. `memoryApi(o)` accepts `samples?: readonly string[]`, the sample
  content's page files. Its `pages()` returns sorted unique `samples ∪ overlay .md files`, filtered by the same rule
  as the server (`isPageFile`, Task 1).

- [ ] **Step 1: Write a failing test** `'pages: samples plus overlay pages'`:
  - `memoryApi({ storage, fetch, samples: ['index.md', 'layouts/front.md'] })`;
  - after `save([{ path: 'committee.md', text: 'x', baseSha: null }])`, `pages()` →
    `['committee.md', 'index.md']`.
- [ ] **Step 2:** Run `bun test src/playground/`. Expected: FAIL.
- [ ] **Step 3: Implement.**
  - `createApi`: `pages: () => call<{ pages: string[] }>('/api/pages').then((r) => r.pages)`.
  - `vite.config.ts`: a plugin `content-list` that resolves the virtual module `virtual:content-list` to
    `export default <JSON of every .md path under public/content, relative, '/'-separated>`. Read it with
    `readdirSync(…, { recursive: true })` on each load.
  - Declare the module in `src/vite-env.d.ts`.
  - `playground.ts` passes it as `samples`.
- [ ] **Step 4:** Run `bun test src/ server/ && bun run typecheck`. Expected: PASS.
- [ ] **Step 5:** Commit: `feat(edit): pages() on the real and playground APIs`.

### Task 3: Story teasers and quiet missing teasers

**Files:**
- Modify: `src/render.ts`, `src/load.ts`
- Test: `src/load.test.ts`, `src/render.test.ts`

**Interfaces:**
- Produces:
  - `anchorOf(b: Block): string` in `src/render.ts`: the Global Constraints anchor rule, `''` for non-stories.
    `storyId` uses it as its base.
  - `ResolvedBlock.quiet?: true`, set on the `Missing: <src>` placeholder of a teaser only.
  - `ResolvedBlock.note?: string`: an edit-mode-only note shown above the panel.

- [ ] **Step 1: Write failing tests** in `src/load.test.ts`. The target is a page `committee.md` with stories
  `headline: Members` and `headline: Minutes of May` + `id: minutes`, plus a `summary`.
  - `'teaser to a story'`:
    - `src: /committee#minutes` → `link` `{ headline: 'Minutes of May', summary: <its summary>,
      href: '/committee#minutes', label: <same label as /committee> }`;
    - `src: /committee#members` (slug match) → the Members story.
  - `'teaser to an unknown story falls back to the page'`: `src: /committee#gone` → the page teaser
    (`href: '/committee'`) and `note: 'Story not found: #gone'`.
  - `'teaser src forms'`: `committee#minutes` behaves like `/committee#minutes`, and `/committee#` like `/committee`.
  - `'missing teaser is quiet'`: the existing missing-teaser case also has `quiet: true`. A missing **include**
    does not.
- [ ] **Step 2: Write failing tests** in `src/render.test.ts`:
  - `'quiet placeholder hidden for readers'`: `renderPage` without edit has no `placeholder` text for a quiet block.
    With `{ edit: true }` it shows `Missing: x`. In a tree page, the box holding only that block renders with no
    `<news-story>` for readers.
  - `'note shown in edit mode only'`: a teaser block with `note` renders the note text only with `{ edit: true }`.
  - `'storyId uses explicit id'`: unchanged ids for existing cases, plus `x`, `x-2` for two headlines `X`.
- [ ] **Step 3:** Run `bun test src/`. Expected: the new tests FAIL.
- [ ] **Step 4: Implement.**
  - `linkTo(src)` splits off `#…`. It finds the page as today, then, when the id is non-empty, the first of the
    target's top-level stories whose `anchorOf` equals it. Its return grows a `note` when the id isn't found.
  - `renderPanel` returns `''` for a `quiet` block unless `opts.edit`. It prepends `ph(note)` inside the panel when
    `opts.edit && b.note`.
- [ ] **Step 5:** Run `bun test src/ server/ && bun run typecheck`. Expected: PASS.
- [ ] **Step 6:** Commit: `feat(load): teasers to a story; missing teasers hidden for readers`.

### Task 4: Publish carries teaser targets

**Files:**
- Modify: `server/api.ts`
- Test: `server/api.test.ts`

**Interfaces:**
- Consumes: `Store.list(branch?)` (Task 1).

- [ ] **Step 1: Write failing tests:**
  - `'publish carries a new teaser target, not a live one'`: page `p.md` has teasers to `/new` (exists on main,
    not on live) and `/old` (on both). Expected:
    - carried `['p.md', 'new.md']`;
    - nothing read on live except via `list`: check `m.reads` has no `live:old.md`.
  - `'teaser target forms'`: `/new#x` carries `new.md`; a teaser to `/gone` is skipped with `missing`; a teaser to
    a locked page is skipped with `no rights`.
  - `'a dozen live link targets still publish'`: 12 teasers to live pages, plus the page, → 200, carried `['p.md']`.
  - The existing continued-page tests stay green. Update `memStore.list` usage if a test counts reads.
- [ ] **Step 2:** Run `bun test server/`. Expected: FAIL.
- [ ] **Step 3: Implement.** In `publish`:
  - Lazily (on the first link target) get `mainFiles = new Set(await store.list())` and
    `liveFiles = store.local ? new Set() : new Set(await store.list(LIVE))`.
  - One helper `linkTarget(ref)` serves both `continued` and teaser `src`:
    - strip `#…`, normalise, then take candidates as today;
    - the first candidate in `carried` or `mainFiles` is the target, else skip it with `missing`;
    - when it's in `liveFiles` (or `seen`), do nothing;
    - otherwise `follow(target)`.
  - A local store's dry run therefore carries every existing target, as today.
  - Update the subrequest comment above `MAX_PUBLISH_FILES`: +6 when the page has link targets.
- [ ] **Step 4:** Run `bun test server/ && bun run typecheck`. Expected: PASS.
- [ ] **Step 5:** Commit: `feat(publish): carry teaser targets that are not live yet`.

### Task 5: Link model (`src/edit/links.ts`) and linked stubs

**Files:**
- Create: `src/edit/links.ts`
- Modify: `src/edit/model.ts` (`dirty()`)
- Test: `src/edit/links.test.ts`, `src/edit/model.test.ts`

**Interfaces:**
- Consumes: `anchorOf` (Task 3), `Section` from `src/routes.ts`.
- Produces:
  - `sitePathOf(file: string): string`: `index.md` → `/`, `a/index.md` → `/a`, `a/b.md` → `/a/b`.
  - `interface PageRow { site: string; file: string; title: string }`.
  - `pageRows(files: string[], titles: Record<string, string>, sections: readonly Section[]): PageRow[]`:
    - one row per site path, preferring `x.md` over `x/index.md`;
    - title falls back to the site path;
    - section paths first in menu order, the rest sorted by site path.
  - `filterRows(rows: PageRow[], q: string): PageRow[]`: case-insensitive match on title or site.
  - `interface StoryRow { index: number; headline: string; anchor: string; hasId: boolean }`.
  - `storiesOf(text: string): StoryRow[]`: top-level `story` blocks in file order. `index` is the block index in
    `readDoc(text).blocks`.
  - `withStoryId(text: string, index: number): { text: string; id: string }`:
    - adds `id: <slug>` to that story, made unique against the file's other anchors (`-2`, `-3`…);
    - if it already has a valid `id`, returns the text unchanged with that id.
  - `linkTargets(text: string): string[]`: the site paths (no `#…`) a file links to through `continued:`, teaser
    `src:` and body Markdown links starting with `/`.

- [ ] **Step 1: Write failing tests** in `src/edit/links.test.ts`, one per function, including:
  - Review Focus 2: `['x.md', 'x/index.md']` → one row, `file: 'x.md'`.
  - Review Focus 3: two stories `headline: Minutes` and `id: minutes` → `withStoryId(text, 0).id === 'minutes-2'`.
  - `filterRows` on a headline-free row list.
  - `linkTargets` of a file with all three link kinds, and an external `https://` link ignored.
- [ ] **Step 2: Write a failing test** in `src/edit/model.test.ts`, `'a New page stub linked by a teaser or body
  link saves'`:
  - `s.create('new.md', newPageText('New'))`;
  - updating another open file with a teaser `src: /new#a` makes `dirty()` include `new.md`;
  - so does a body `[x](/new)`.
- [ ] **Step 3:** Run `bun test src/edit/`. Expected: FAIL.
- [ ] **Step 4: Implement** `links.ts`. In `dirty()`, `linked` uses `linkTargets(e.text).includes(site)`, and the
  site of `a/index.md` stubs comes from `sitePathOf`.
- [ ] **Step 5:** Run `bun test src/ server/ && bun run typecheck`. Expected: PASS.
- [ ] **Step 6:** Commit: `feat(edit): link model for the picker; linked stubs count all link kinds`.

### Task 6: The picker dialog, wired into the panel editor

**Files:**
- Create: `src/edit/picker.ts`
- Modify: `src/edit/panel.ts`, `src/edit/fields.ts` (drop `continueOptions` if now unused), `src/edit/edit.css`,
  `README.md`
- Test: none new. The dialog is DOM-only, its logic is in Task 5, and the browser check is below.

**Interfaces:**
- Consumes: `api().pages()` (Task 2), `links.ts` (Task 5), `session()`, `api().me(file)`, `el`, `errorMessage`,
  `currentPage` from `mode.ts`.
- Produces: `pickLink(o: { web?: boolean; stories?: boolean }): Promise<string | null>`, which returns a site path
  (optionally `#id`), a web address when `web`, or null when cancelled. Part B will call it with
  `{ stories: false }`.

- [ ] **Step 1: Implement `picker.ts`:**
  - A `<dialog class="ed-dialog ed-picker">` with a search `<input>` (autofocus), a list, and buttons Cancel and
    **+ New page…**, plus **Web address…** when `web`.
  - **Rows:** `pageRows(await api().pages(), titles, currentPage()?.paper?.sections ?? [])`.
    - Titles come from `parseFile(await session().source(contentSource()).get(file)).meta.title`, read in parallel.
    - Add a `// ponytail: one read per page for titles; add titles to /api/pages if the paper grows past ~100 pages`
      comment.
  - **Clicking a page row:**
    - with `stories`, it expands to "whole page" plus `storiesOf(text)`;
    - without `stories`, it picks the page.
  - **Picking a story:**
    - when `!hasId` and `(await api().me(file)).rights?.edit`, `session().update(file, readDoc(withStoryId(text,
      index).text))` (open it with `session().doc(file)` first);
    - the result is `${site}#${id}`.
  - **Keys:** Enter picks the first visible row; Esc cancels.
  - **+ New page…** is `newPage()`, moved here from `panel.ts` and exported for the panel's other uses, if any.
  - **Web address…** is `prompt('Link address')`.
- [ ] **Step 2: Wire it into `panel.ts`.**
  - **Continues on:** replace the `<select>` with a button showing the current target (or `(none)`) plus a ✕ clear
    button. The button opens `pickLink({})`. `current()` reads the chosen value instead of `cont.value`.
  - **🔗:** `pickLink({ web: true })`.
    - With a non-empty selection, `toggleLinkCommand` with the href.
    - With an empty selection, insert the target's title as linked text (Milkdown `insertText` then select it and
      toggle the link, or an `editorViewCtx` transaction; the builder chooses).
- [ ] **Step 3:** Add `.ed-picker` styles: list scrolls at `max-height: 60vh`, indented story rows.
- [ ] **Step 4:** Run `bun test src/ server/ && bun run typecheck`. Expected: PASS.
- [ ] **Step 5: Dev-server smoke check.** Run `make dev`, open `/playground.html`, ✎ a story.
  - "Continues on" → the picker lists the sample pages, with sections first.
  - Expanding Carnival lists its stories.
  - Picking one sets `/carnival#…`.
  - ✓ Done; the page shows "Continued on … →".
  - If no browser is available, report this step for the user instead.
- [ ] **Step 6:** In `README.md`, add a short paragraph after the layout-files one:
  - teasers can target `/page#story`;
  - the picker writes `id:`;
  - missing teasers are hidden for readers.
- [ ] **Step 7:** Commit: `feat(edit): link picker for Continues on and body links`.
