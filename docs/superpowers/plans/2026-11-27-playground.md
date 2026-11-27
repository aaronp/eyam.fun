# Editor Playground Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A dev-only `/playground.html` that runs the real editor on in-memory content (no sign-in, no files written), plus a Sections (menu) editor, Page settings and **+ Page** in the real editor.

**Architecture:** Pure helpers for the menu and page settings live in `src/doc.ts` / `src/edit/model.ts`. Edit mode gets one seam: `startEditMode` accepts `api`, `source` and an address mapping, and gains client-side `navigate()`. `show()` moves to `src/show.ts` so a second entry (`src/playground.ts`) can render pages. The playground supplies an in-memory `Api` (`src/playground/memory-api.ts`) persisted to `sessionStorage`.

**Tech Stack:** Bun (`bun test`, `node:test` + `node:assert/strict`), Vite 8, TypeScript strict, Lit 3 (existing shell). No new dependencies.

**Spec:** `docs/superpowers/specs/2026-11-27-playground-design.md` (builds on `2026-11-26-editor-design.md`).

## Global Constraints

- No new dependencies.
- Playground modules (`src/playground.ts`, `src/playground/*`) are never imported by `src/app.ts` or anything it imports; `playground.html` is not a build input, so `dist/` has no playground.
- The real editor's server permissions are unchanged; Sections and Page settings save through `/api/save` like any layout edit. Sections needs `layout` on `index.md` (paper.md counts as root layout); Page settings need `layout` on the page file.
- Content format unchanged; only existing keys are written: `sections:` (paper.md), `title:`, `style:` (page top block).
- Editing `sections:` keeps every other line of `paper.md` byte-for-byte, including other nested maps (`sources:`) and comments.
- Save works as on the site, in the playground too (no auto-save); unsaved edits get the leave-page warning.
- Playground storage: `sessionStorage` key `eyam-playground`; a save or upload that would exceed the quota fails as a whole with the message `playground storage full`, overlay unchanged. **Reset** clears the key and reloads.
- Only `.md` files in main content are editable in the playground (same as the real editor); data files and other sources read as usual.
- Integer-like section names (`/^(0|[1-9]\d*)$/`) get a warning, not a block.
- "Show in menu" off removes every `sections:` entry whose path equals the page's path.
- **+ Page** uses `pagePathToFile` (`/a/b` → `a/b.md`); if that file already exists, it navigates there without creating.
- Tests: `bun test src/ server/`; `bun run typecheck`; `bun run build`.

## Review Focus

1. `paper.md` with `sources:` before `sections:`, a comment inside the top block, and CRLF line endings → changing sections rewrites only the `sections:` lines. (Task 1 test `setHeadMap keeps other lines`.)
2. Playground save or upload past the storage quota → `ApiError` 507 `playground storage full`, the overlay and storage unchanged. (Task 4 test `quota failure is atomic`.)
3. Playground link clicks: external (`https://…`), protocol-relative (`//host`), `/api/…`, `mailto:`, `#anchor`, links with `target` or a modifier key → left alone; site links (`/news?issue=X`) → playground navigation. (Task 5 test `playgroundTarget`.)
4. **+ Page** on a path that already exists, on `/`, or on `../x` → navigate / refuse / refuse, nothing created. (Task 3 test `planNewPage`.)
5. A playground reload after Save restores the saved state; after Reset, the sample is back. (Task 5 manual check; Task 4 test `persists across instances`.)

---

### Task 1: Menu and page-setting helpers

**Files:**
- Modify: `src/doc.ts`, `src/edit/model.ts`
- Test: `src/doc.test.ts`, `src/edit/model.test.ts`

**Interfaces:**
- Produces in `src/doc.ts`:
  - `getHeadMap(head: string, key: string): [string, string][]` — the one-level nested map under `key` in the top block, in file order (not via `parseFile`, so integer-like names keep their place); `[]` when absent.
  - `setHeadMap(head: string, key: string, entries: [string, string][] | null): string` — replaces the `key:` line and its indented lines with `key:` + `  name: value` lines (two-space indent, the head's line ending); inserts before the closing `---` when absent; `null` or `[]` removes the key; creates a top block when there is none (like `setHeadKey`).
- Produces in `src/edit/model.ts`:
  - `type MenuEntry = [name: string, path: string]`
  - `menuOf(paper: Doc): MenuEntry[]` = `getHeadMap(paper.head, 'sections')`
  - `setMenu(paper: Doc, entries: MenuEntry[]): Doc`
  - `setMenuEntry(entries: MenuEntry[], path: string, name: string | null): MenuEntry[]` — `null` removes every entry with that path; a name replaces the first such entry's name, else appends.
  - `reorderedNames(entries: MenuEntry[]): string[]` — names matching `/^(0|[1-9]\d*)$/` (the reader will move them first).
  - `setPageSetting(doc: Doc, key: 'title' | 'style', value: string | null): Doc` (wraps `setHeadKey`).
  - `checkSitePath(input: string): string | null` — `normalizePath`, must start with `/`, not `//`.

- [ ] **Step 1: Write the failing tests**

```ts
const PAPER = '---\r\nname: X\r\nsources:\r\n  weather: local:/content/parts\r\n# keep me\r\nsections:\r\n  Front page: /\r\n  News: /news\r\nimprint: Y\r\n---\r\n';
test('getHeadMap reads in file order', () => assert.deepEqual(getHeadMap('---\nsections:\n  2026: /y\n  A: /a\n---\n', 'sections'), [['2026', '/y'], ['A', '/a']]));
test('setHeadMap keeps other lines', () => {
  const out = setHeadMap(PAPER, 'sections', [['News', '/news'], ['Front page', '/']]);
  assert.equal(out, PAPER.replace('  Front page: /\r\n  News: /news\r\n', '  News: /news\r\n  Front page: /\r\n'));
});
test('setHeadMap insert, remove, create', () => {
  assert.equal(setHeadMap('---\ntitle: T\n---\n', 'sections', [['A', '/a']]), '---\ntitle: T\nsections:\n  A: /a\n---\n');
  assert.equal(setHeadMap('---\ntitle: T\nsections:\n  A: /a\n---\n', 'sections', null), '---\ntitle: T\n---\n');
  assert.equal(setHeadMap('', 'sections', [['A', '/a']]), '---\nsections:\n  A: /a\n---\n\n');
});
test('menu helpers', () => {
  const e: MenuEntry[] = [['News', '/news'], ['Old news', '/news'], ['Sport', '/sport']];
  assert.deepEqual(setMenuEntry(e, '/news', null), [['Sport', '/sport']]);
  assert.deepEqual(setMenuEntry(e, '/news', 'Latest'), [['Latest', '/news'], ['Old news', '/news'], ['Sport', '/sport']]);
  assert.deepEqual(setMenuEntry(e, '/x', 'X').at(-1), ['X', '/x']);
  assert.deepEqual(reorderedNames([['2026', '/y'], ['A', '/a'], ['07', '/z']]), ['2026']);
  assert.equal(checkSitePath(' /a/b/ '), '/a/b');
  assert.equal(checkSitePath('//evil'), null);
  assert.equal(checkSitePath('/../x'), null);
});
test('round trip: parseFile sees the written sections', () => {
  const d = setMenu(readDoc(PAPER), [['A', '/a']]);
  assert.deepEqual(parseFile(writeDoc(d)).meta.sections, { A: '/a' });
  assert.deepEqual(parseFile(writeDoc(d)).meta.sources, { weather: 'local:/content/parts' });
});
```

(`checkSitePath('//evil')`: `normalizePath` collapses empty segments, so check the raw trimmed input for a leading `//` too.)
- [ ] **Step 2: Run** `bun test src/doc.test.ts src/edit/model.test.ts` — FAIL (not exported).
- [ ] **Step 3: Implement.** The nested map's extent is the `key:` line plus following lines that start with whitespace and are not blank or `---`; comments (`#` at column 0) end it.
- [ ] **Step 4: Run** `bun test src/ server/` — PASS.
- [ ] **Step 5: Commit** `feat(edit): menu and page-setting helpers`.

### Task 2: Seams — `show` module, edit-mode options, client navigation

**Files:**
- Create: `src/show.ts`
- Modify: `src/app.ts`, `src/edit/mode.ts`
- Test: `src/edit/mode.test.ts`

**Interfaces:**
- Consumes: today's `show` body in `src/app.ts`.
- Produces:
  - `src/show.ts`: `type Show = (page: LoadedPage, opts?: { edit?: boolean }) => void`; `makeShow(o: { shell: NewspaperShell; styleLink: HTMLLinkElement; search: () => string; signIn?: () => string | null }): Show` — today's behaviour; `search()` feeds the shell's menu links; `signIn()` returns the Sign in href or null for none. The Read-more delegated listener is attached once inside `makeShow`.
  - `src/edit/mode.ts`:
    - `interface Address { toAddress(site: URL): string; fromAddress(loc: Location): URL }`; `const siteAddress: Address` = identity (`toAddress` → `pathname + search + hash`; `fromAddress` → `new URL(loc.href)`).
    - `startEditMode(o: { token: string; show: Show; url: URL; api?: Api; source?: ContentSource; address?: Address; editing?: boolean; playground?: boolean })` — `api` defaults to `createApi(token)`, `source` to `createSource(VITE_MAIN_SOURCE ?? 'local:/content')` (used by `rerender`), `address` to `siteAddress`; `editing: true` starts with edit mode on; `playground: true` hides Sign out and Publish.
    - `navigate(sitePath: string): Promise<void>` — flushes the open panel, sets `st.url` to `sitePath` resolved against the current URL (keeping `issue`/`style` via `withParams`), `history.pushState(null, '', address.toAddress(url))`, `rerender()`. A `popstate` listener does the same from `address.fromAddress(location)` without pushing.
    - `bar(): HTMLElement` — the editor bar, so the playground can add buttons.
  - `src/app.ts`: uses `makeShow`; behaviour unchanged.

- [ ] **Step 1: Write the failing test** in `src/edit/mode.test.ts`: `siteAddress.toAddress(new URL('http://x/news?issue=T#a')) === '/news?issue=T#a'`.
- [ ] **Step 2: Run** — FAIL. **Step 3: Implement.** Move, don't rewrite, `show`. `rerender` uses `st.source` instead of building one.
- [ ] **Step 4: Run** `bun test src/ server/ && bun run typecheck && bun run build` — PASS; `grep -l "memory-api\|playground" dist/assets/*.js` finds nothing.
- [ ] **Step 5: Manual check** under `bun run dev`: reader and signed-in edit mode behave as before (sign in, ✎ Edit, edit a headline, Save, `git diff`, then `git checkout -- public/content`).
- [ ] **Step 6: Commit** `refactor: show module; edit mode accepts api, source and address; client navigation`.

### Task 3: Sections, Page settings and + Page (real editor)

**Files:**
- Create: `src/edit/pages.ts`
- Modify: `src/edit/mode.ts` (bar buttons), `src/edit/edit.css`
- Test: `src/edit/pages.test.ts`

**Interfaces:**
- Consumes: Task 1 helpers; Task 2 `navigate`, `bar`; `session()`, `api()`, `currentPage()`, `rerender()`, `beforeChange` flush, `el`, `errorMessage` from mode.ts; `pagePathToFile`, `newPageText`; `STYLES` from `src/load.ts`.
- Produces:
  - `planNewPage(input: string, exists: (file: string) => Promise<boolean>): Promise<{ kind: 'create' | 'go'; site: string; file: string } | { kind: 'error'; message: string }>` — `checkSitePath` + `pagePathToFile`; `/` → error `Pick a path other than the front page`; invalid → `Not a valid page path`; existing file → `go`.
  - Bar buttons (edit mode only): **Sections** (shown with `layout` on `index.md`), **Page** (with `layout` on the page file), **+ Page** (shown with `layout` on `index.md` or the page file; checks `canCreate` per path).
  - **Sections** dialog: rows of name input + path input + ↑ ↓ ✕, **+ Section**, warning line for `reorderedNames`, **Apply** → `setMenu` on `session().doc('paper.md')` → `rerender()`. Invalid paths (`checkSitePath` null) block Apply with a message naming the row.
  - **Page** dialog: Title input; Style select (`(paper default)` + `STYLES`); "Show in menu as [name]" checkbox + name (disabled with note `Needs front-page layout rights` without `layout` on `index.md`). **Apply** writes the page file (`setPageSetting`) and, if changed, paper.md (`setMenuEntry`), then `rerender()`.
  - **+ Page** dialog: path, title (defaults to the last path segment, capitalised), "Add to menu" checkbox → `planNewPage`; `create` → `session().create(file, newPageText(title))`, optional menu entry, `navigate(site)`; `go` → `navigate(site)`; `error` → message. Before `create`, `api().me(file).canCreate` must be true, else `You can't create pages there`.
- All dialogs are native `<dialog>` built with `el` / `textContent` only.

- [ ] **Step 1: Write the failing tests** for `planNewPage`:

```ts
const exists = async (f: string) => f === 'news.md';
assert.deepEqual(await planNewPage('/bus-shelter', exists), { kind: 'create', site: '/bus-shelter', file: 'bus-shelter.md' });
assert.deepEqual(await planNewPage('/news', exists), { kind: 'go', site: '/news', file: 'news.md' });
assert.deepEqual(await planNewPage('/', exists), { kind: 'error', message: 'Pick a path other than the front page' });
assert.deepEqual(await planNewPage('/../x', exists), { kind: 'error', message: 'Not a valid page path' });
```

(`exists` in the UI = `session().source(base).get(file)` non-null; note `news` lives at `news/index.md` in the sample, so the UI's `exists` checks both `pagePathToFile` and `<p>/index.md` and `go`es if either exists — add that case: `exists` true for `news/index.md` → `go`.)
- [ ] **Step 2: Run** — FAIL. **Step 3: Implement** `planNewPage` and the three dialogs.
- [ ] **Step 4: Run** `bun test src/ server/ && bun run typecheck && bun run build` — PASS.
- [ ] **Step 5: Manual check** under `bun run dev` as admin: rename "News" to "Latest" and move it last, Apply, Save → `git diff public/content/paper.md` shows only the `sections:` lines; set `/carnival`'s style to tabloid → it re-renders as tabloid; **+ Page** `/bus-shelter` with Add to menu → lands on the new page, Save writes `bus-shelter.md` and the menu entry. Then `git checkout -- public/content && git clean -fd public/content`. As `category:carnival` (with a temporary `can-edit` line): no Sections/Page/+ Page buttons.
- [ ] **Step 6: Commit** `feat(edit): sections menu, page settings and + Page`.

### Task 4: In-memory API

**Files:**
- Create: `src/playground/memory-api.ts`
- Test: `src/playground/memory-api.test.ts`

**Interfaces:**
- Consumes: `Api`, `ApiError`, `Published` (`src/edit/api.ts`), `ContentSource`.
- Produces:
  - `interface Overlay { files: Record<string, string>; images: Record<string, string> }` (images: path → data URL)
  - `memoryApi(o: { storage: Storage; fetch?: typeof fetch; key?: string }): { api: Api; source(base: ContentSource): ContentSource; overlay(): Overlay; reset(): void }`
    - `me` → `{ sub: 'playground', claims: ['role:admin'], rights: { layout: true, edit: true }, canCreate: true }`
    - `file(path)` → overlay text, else `fetch('/content/' + path)` (404 or `text/html` → `ApiError(404)`); `sha` = hex SHA-1 of the text (`crypto.subtle`).
    - `save(files)` → for each, current sha must equal `baseSha` (missing file ↔ `null`) else `ApiError(409, { error: 'changed since you opened it', path })`; then write all to a copy of the overlay, persist, and only then replace the in-memory overlay. Returns `{ commit: 'playground', files: [{ path, sha }] }`.
    - `upload(page, slug, blob)` → `<page folder>/images/<slug>-<n>.<jpg|png|webp>`, first free `n` from 1 across overlay images; stores a data URL; persists atomically like save.
    - `publish(path)` → `{ carried: [path], skipped: [], dryRun: true }`.
    - Quota failure (`setItem` throws) → `ApiError(507, { error: 'playground storage full' })`, overlay unchanged.
    - `source(base)` → `get` = `base.get`; `url(path, tag)` = overlay image data URL when present, else `base.url(path, tag)`.
    - `reset()` removes the storage key and empties the overlay.

- [ ] **Step 1: Write the failing tests** with a fake `Storage` (a `Map`, optional quota that throws past N bytes) and a fake `fetch` serving `{ 'index.md': '---\ntitle: T\n---\n' }`: `file` falls back to fetch; `save` round trip then `file` returns the new text and sha; stale `baseSha` → 409 with path; `baseSha: null` on an existing file → 409; `quota failure is atomic` (save past the quota → 507, `overlay()` and storage unchanged); `persists across instances` (a second `memoryApi` on the same storage sees the saved file); upload naming `images/ph-1.jpg` then `-2`; `source().url` returns the data URL for an uploaded image and `base.url` otherwise; `reset` clears.
- [ ] **Step 2: Run** `bun test src/playground/` — FAIL. **Step 3: Implement.** **Step 4: Run** `bun test src/ server/ && bun run typecheck` — PASS.
- [ ] **Step 5: Commit** `feat(playground): in-memory editor API`.

### Task 5: The playground page

**Files:**
- Create: `playground.html`, `src/playground.ts`
- Test: `src/playground/address.test.ts` (with `src/playground/address.ts`)

**Interfaces:**
- Consumes: `makeShow` (Task 2), `startEditMode` options + `navigate` + `bar` (Task 2), `memoryApi` (Task 4), `loadPage`, `createSource`.
- Produces in `src/playground/address.ts`:
  - `playgroundAddress: Address` — `toAddress(site)` → `/playground.html?page=<encoded pathname>` + the site URL's other params + hash; `fromAddress(loc)` → site URL from `?page=` (default `/`) plus the other params.
  - `playgroundTarget(a: { href: string; target: string; modified: boolean }, base: string): string | null` — the site path + search + hash to navigate to, or null to leave the click alone (external, `//`, `/api/`, non-http schemes, `#`-only, `target` set, modifier key).
- `playground.html`: same shell markup and stylesheet link as `index.html`, script `/src/playground.ts`, a visible "Playground — nothing here is saved to disk" note.
- `src/playground.ts`: builds the overlay API on `sessionStorage`; loads the page for `playgroundAddress.fromAddress(location)` with `main = mem.source(createSource('local:/content'))`; `makeShow` with `search` = site params without `page`, no Sign in; `startEditMode({ token: 'playground', show, url, api: mem.api, source: mem.source(createSource('local:/content')), address: playgroundAddress, editing: true, playground: true })`; adds **Reset** (confirm, `mem.reset()`, `location.reload()`) and **Show changes** (a `<dialog>` listing each overlay file path with its text in a `<pre>` via `textContent` and a Copy button using `navigator.clipboard.writeText`, plus image paths) to `bar()`; one delegated `click` listener on `document` using `e.composedPath()` to find the `<a>` (the shell's menu lives in shadow DOM), `playgroundTarget` to decide, then `navigate(...)`.

- [ ] **Step 1: Write the failing tests:**

```ts
const t = (href: string, extra = {}) => playgroundTarget({ href, target: '', modified: false, ...extra }, 'http://localhost:5173/playground.html?page=/');
assert.equal(t('http://localhost:5173/news?issue=X'), '/news?issue=X');
assert.equal(t('http://localhost:5173/news#a'), '/news#a');
for (const h of ['https://example.com/', 'http://localhost:5173/api/me', 'mailto:a@b.c', 'http://localhost:5173/playground.html?page=/#top'])
  assert.equal(t(h), null, h);
assert.equal(t('http://localhost:5173/news', { target: '_blank' }), null);
assert.equal(t('http://localhost:5173/news', { modified: true }), null);
const url = playgroundAddress.fromAddress({ href: 'http://x/playground.html?page=%2Fnews&style=tabloid' } as Location);
assert.equal(url.pathname + url.search, '/news?style=tabloid');
assert.equal(playgroundAddress.toAddress(new URL('http://x/news?style=tabloid#a')), '/playground.html?page=%2Fnews&style=tabloid#a');
```

(`playgroundTarget` receives the resolved `a.href`, so protocol-relative links arrive as a different origin and are rejected by the origin check.)
- [ ] **Step 2: Run** — FAIL. **Step 3: Implement.**
- [ ] **Step 4: Run** `bun test src/ server/ && bun run typecheck && bun run build`; confirm `ls dist` has no `playground.html` and `grep -rl "playground storage full" dist/` finds nothing.
- [ ] **Step 5: Manual check** under `bun run dev` at `/playground.html`: edit mode is on without signing in; menu links and teasers stay in the playground; edit a headline, Save, reload → kept; Show changes lists `index.md`; paste a photo → shows; Sections / Page / + Page work and navigate within the playground; Reset → sample back; `git status` shows no changes under `public/content`.
- [ ] **Step 6: Commit** `feat(playground): dev-only editor playground`; add a short "Playground" paragraph to README's Editing section (`bun run dev`, open `/playground.html`, Reset, Show changes, nothing written) in the same commit.
