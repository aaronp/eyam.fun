# Content Reader Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the four hard-coded HTML editions with one browser app that reads a paper (`paper.md` + Markdown pages) from swappable content sources, at any issue tag, and renders it in any of five styles.

**Architecture:** Pure, tested modules do the work: parse text → resolve refs/versions → load (fetch through `ContentSource`, expand includes/teasers) → lay out → render to an HTML string. A thin entry (`src/app.ts`) runs this for `location` and hands the string to the existing `<newspaper-shell>`, which now frames one page with real links. Every URL is a full page load; no client router.

**Tech Stack:** Bun (tests: `node:test` + `node:assert/strict`, run by `bun test src/`), Vite 8, TypeScript strict, Lit 3, `marked` (only new dependency).

**Spec:** `docs/superpowers/specs/2026-11-26-content-and-layout-design.md`

## Global Constraints

- One new dependency: `marked`. No YAML library, no router, no sanitizer library.
- `ContentSource.get(path, tag?)`: `tag` undefined = source head; returns `null` on 404, throws on any other failure.
- Local versions: `live` or undefined → `<dir>/<path>`; tag `T` → `<dir>/@T/<path>`. GitHub: `https://raw.githubusercontent.com/<owner>/<repo>/<tag ?? 'HEAD'>/<subdir/><path>`.
- Main source from `import.meta.env.VITE_MAIN_SOURCE`, default `local:/content`.
- Version rule — main: ref `@tag` → page `issue:` → `?issue=` → `live`. Other sources: ref `@tag` → version recorded in `paper.md` `sources` (`spec@version`) → `live`, and if that 404s, head. `@latest` → head everywhere.
- Paths in content: relative to the file's folder; leading `/` = source root; same source and version as the containing file unless the ref names a source.
- Raw HTML in Markdown is escaped; every metadata value is escaped; link/image URLs other than `http:`, `https:`, `mailto:`, `/…`, `#…` or relative become `#`.
- Styles: `broadsheet | tabloid | gazette | digital | plain`. Order: `?style=` (if valid) → page `style:` → `paper.md` `style:` → `broadsheet`. Columns: gazette 8, plain 1, others 6.
- Comments in metadata are whole lines starting with `#`; no inline comments (sample content must not use them).
- Sample content lives in `public/content/` (served and copied as `/content/`; the spec's "repo `content/` folder").
- Vite `base: '/'`. Hosting assumes SPA fallback (Cloudflare Pages; GitHub Pages via a copied `404.html`).

## Review Focus

1. **Include loops** (`a.md` includes `b.md` includes `a.md`, or a file including itself): page still renders, the loop shows a placeholder. Test in Task 5.
2. **Hostile or careless content** (`<script>` in Markdown, `headline: <b>x`, `[x](javascript:alert(1))`): rendered as text / `#`. Tests in Task 7.
3. **A mistyped `?issue=`** (no `paper.md` at that tag): a clear "No issue T" page, not a blank screen or crash. Test in Task 5.
4. **Files saved with Windows line endings or trailing spaces** (`--- story  \r\n`): parse identically to clean files. Test in Task 1.
5. **Odd URL paths** (`/news/`, `/news//x`, `/../paper`, `%2e%2e`): trailing/double slashes normalised; any `.`/`..` segment → not found, never a fetch outside the source. Test in Task 3.

---

### Task 1: File parser

**Files:**
- Create: `src/parse.ts`, `src/parse.test.ts`

**Interfaces:**
- Produces:
  ```ts
  export type Meta = Record<string, string | Record<string, string>>;
  export interface Block { type: string; meta: Record<string, string>; body: string }
  export interface ParsedFile { meta: Meta; blocks: Block[] }
  export function parseFile(text: string): ParsedFile;
  ```

Format (spec §3, §5): optional top block (`---` first line … `---`) with `key: value` lines; a key with empty value followed by indented `key: value` lines is a one-level map. Then blocks: a line matching `/^---\s+(\S+)\s*$/` starts a block of that type; following `key: value` lines until a bare `---` are its meta; body runs to the next block line. Non-empty text before the first block line becomes a `story` with empty meta. A bare `---` inside a body is Markdown, not a delimiter. Split `key: value` at the first `": "` (values may contain colons). Body is trimmed.

- [ ] **Step 1: Write the failing tests** in `src/parse.test.ts`:
  - `top block with nested maps`: parsing the spec §3 sample (without the inline `#` comment) gives `meta.name === 'The Eyam Courier'`, `meta['ear-left'] === 'Weather: fair, 9°C'`, `meta.sections` deep-equals `{ 'Front page': '/', News: '/news', Sport: '/sport', Games: '/games' }`, `meta.routes` deep-equals `{ '/sport': 'sport:index.md' }`, `blocks` is `[]`.
  - `blocks with meta and body`: the spec §5 sample gives 4 blocks with types `['story','teaser','include','crossword']`; block 0 `meta.headline === 'Plague Sunday walk draws record crowd'`, `body === 'The annual commemoration began at…'`; block 2 `meta.src === 'sport:results.md@latest'`, `body === ''`.
  - `leading text is a story`: `'Hello **world**\n\n--- story\nheadline: B\n---\nx'` → blocks `[{type:'story',meta:{},body:'Hello **world**'},{type:'story',meta:{headline:'B'},body:'x'}]`.
  - `bare rule stays in body`: `'--- story\n---\na\n\n---\n\nb'` → one block, `body === 'a\n\n---\n\nb'`.
  - `comments are skipped`: a top-block line `# note` does not appear in `meta`.
  - `CRLF and trailing spaces` (Review Focus 4): the §5 sample with every `\n` replaced by `'  \r\n'` deep-equals the clean parse.
- [ ] **Step 2: Run** `bun test src/parse.test.ts` — expect FAIL (module not found).
- [ ] **Step 3: Implement `parseFile`** in `src/parse.ts`: normalise `\r\n`→`\n` and strip trailing whitespace per line first, then a single line-by-line pass.
- [ ] **Step 4: Run** `bun test src/parse.test.ts` — expect PASS.
- [ ] **Step 5: Commit** `git add src/parse.ts src/parse.test.ts && git commit -m "feat: parse paper and page files"`

### Task 2: References and versions

**Files:**
- Create: `src/refs.ts`, `src/refs.test.ts`

**Interfaces:**
- Produces:
  ```ts
  export interface Ref { source?: string; path: string; tag?: string }   // source undefined = not named in the ref
  export function parseRef(ref: string): Ref;
  export function resolvePath(fromFile: string, p: string): string;     // throws on escaping the root
  export interface PinContext { issue?: string; pagePin?: string; recorded: Readonly<Record<string, string | undefined>> }
  export function versionFor(source: string, tag: string | undefined, ctx: PinContext): string | undefined; // undefined = head
  ```

`parseRef`: source = text before the first `:` when it matches `/^[a-z][\w-]*$/`; tag = text after the last `@`. `resolvePath('news/index.md','images/a.jpg') === 'news/images/a.jpg'`; `'/images/a.jpg'` → `'images/a.jpg'`; `..` resolves within the root.

- [ ] **Step 1: Write failing tests**:
  - `parseRef`: `'news/a.md'` → `{path:'news/a.md'}`; `'sport:results.md@v12'` → `{source:'sport',path:'results.md',tag:'v12'}`; `'weather:today.md@latest'` → tag `'latest'`.
  - `resolvePath`: the three examples above; `resolvePath('news/x/a.md','../b.md') === 'news/b.md'`; `resolvePath('a.md','../b.md')` throws `/outside/`.
  - `versionFor` main: `('main','v1',{issue:'T',pagePin:'P',recorded:{}}) === 'v1'`; no tag → `'P'`; no pagePin → `'T'`; nothing → `'live'`; tag `'latest'` → `undefined`.
  - `versionFor` other: `('sport',undefined,{issue:'T',recorded:{sport:'abc'}}) === 'abc'` (issue tag ignored); unrecorded → `'live'`; `('sport','latest',…) === undefined`.
- [ ] **Step 2: Run** `bun test src/refs.test.ts` — expect FAIL.
- [ ] **Step 3: Implement** the four functions in `src/refs.ts`.
- [ ] **Step 4: Run** `bun test src/refs.test.ts` — expect PASS.
- [ ] **Step 5: Commit** `git commit -m "feat: content references and version pins"`

### Task 3: URL routes and sections (replaces `src/pages.ts`)

**Files:**
- Create: `src/routes.ts`, `src/routes.test.ts` (`src/pages.ts` stays until Task 9 removes the shell's use of it)

**Interfaces:**
- Produces:
  ```ts
  export interface Section { name: string; path: string }
  export function normalizePath(urlPath: string): string | null;                       // null = reject
  export function contentCandidates(path: string, routes: Readonly<Record<string, string>>): string[]; // refs, in try order
  export function sectionIndex(path: string, sections: readonly Section[]): number;    // -1 if none
  export function neighbours(sections: readonly Section[], i: number): { prev: number | null; next: number | null };
  export function withParams(href: string, search: URLSearchParams): string;
  ```

`sectionIndex`: longest section path that equals `path` or is a prefix followed by `/`; `/` matches only `/`. `withParams`: for hrefs starting with `/` (not `//`), carry `issue` and `style` from `search` unless the href sets them; other hrefs unchanged.

- [ ] **Step 1: Write failing tests**:
  - `normalizePath` (Review Focus 5): `'/news/'`→`'/news'`, `'/news//x'`→`'/news/x'`, `'/'`→`'/'`, `'/caf%C3%A9'`→`'/café'`, `'/../paper'`→`null`, `'/%2e%2e/paper'`→`null`, `'/a/./b'`→`null`.
  - `contentCandidates`: `('/',{})` → `['index.md']`; `('/news',{})` → `['news.md','news/index.md']`; `('/sport',{'/sport':'sport:index.md'})` → `['sport:index.md']`.
  - `sectionIndex` with sections `[/, /news, /sport, /games]`: `'/'`→0, `'/news/plague-walk'`→1, `'/newsletter'`→-1, `'/carnival'`→-1.
  - `neighbours`: `(4 sections, 0)` → `{prev:null,next:1}`; `(…,3)` → `{prev:2,next:null}`; `(…,-1)` → both null.
  - `withParams`: `('/news', new URLSearchParams('issue=T&style=plain&x=1'))` → `'/news?issue=T&style=plain'`; `('/news?style=tabloid', …)` → `'/news?style=tabloid&issue=T'`; `('https://x.org/a', …)` unchanged.
- [ ] **Step 2: Run** `bun test src/routes.test.ts` — expect FAIL.
- [ ] **Step 3: Implement** in `src/routes.ts`.
- [ ] **Step 4: Run** `bun test src/routes.test.ts` — expect PASS.
- [ ] **Step 5: Commit** `git commit -m "feat: URL paths, sections and link params"`

### Task 4: Content sources

**Files:**
- Create: `src/sources.ts`, `src/sources.test.ts`

**Interfaces:**
- Produces:
  ```ts
  export interface ContentSource { get(path: string, tag?: string): Promise<string | null>; url(path: string, tag?: string): string }
  export function localSource(dir: string): ContentSource;                 // dir like '/content'
  export function githubSource(owner: string, repo: string, subdir?: string): ContentSource;
  export function memorySource(files: Readonly<Record<string, string>>): ContentSource; // keys like local: 'a.md', '@T/a.md'
  export function parseSourceSpec(spec: string): { spec: string; recorded?: string };  // 'github:o/r@abc' → {spec:'github:o/r', recorded:'abc'}
  export function createSource(spec: string): ContentSource;               // 'local:<dir>' | 'github:<owner>/<repo>[/<subdir>]'; else throws
  ```

`localSource` and `githubSource` share one `fetchText(url)`: 200 → text, 404 → `null`, else throw `Error` naming the URL and status. `memorySource` follows local's tag layout (so tests mirror `public/content/`) and has `url()` returning `mem:/<key>`.

- [ ] **Step 1: Write failing tests** (stub `globalThis.fetch` per test, restore after):
  - `local urls`: `localSource('/content').url('news/a.md')` = `'/content/news/a.md'`; with `'live'` same; with `'T'` = `'/content/@T/news/a.md'`.
  - `github urls`: `githubSource('o','r','site').url('a.md','v1')` = `'https://raw.githubusercontent.com/o/r/v1/site/a.md'`; no tag → `…/o/r/HEAD/site/a.md`.
  - `404 is null, 500 throws`: stubbed fetch returning 404 → `get` resolves `null`; 500 → rejects `/500/`.
  - `memory`: `memorySource({'a.md':'x','@T/a.md':'y'})` → `get('a.md')`='x', `get('a.md','live')`='x', `get('a.md','T')`='y', `get('b.md')`=null.
  - `specs`: `parseSourceSpec('github:o/r@abc')` deep-equals `{spec:'github:o/r',recorded:'abc'}`; `createSource('ftp:x')` throws `/unknown source/`.
- [ ] **Step 2: Run** `bun test src/sources.test.ts` — expect FAIL.
- [ ] **Step 3: Implement** in `src/sources.ts`.
- [ ] **Step 4: Run** `bun test src/sources.test.ts` — expect PASS.
- [ ] **Step 5: Commit** `git commit -m "feat: local, GitHub and in-memory content sources"`

### Task 5: Page loader

**Files:**
- Create: `src/load.ts`, `src/load.test.ts`

**Interfaces:**
- Consumes: `parseFile`, `Block` (T1); `parseRef`, `resolvePath`, `versionFor` (T2); `normalizePath`, `contentCandidates`, `sectionIndex`, `Section` (T3); `ContentSource`, `parseSourceSpec` (T4).
- Produces:
  ```ts
  export type Style = 'broadsheet' | 'tabloid' | 'gazette' | 'digital' | 'plain';
  export const STYLES: readonly Style[];
  export interface FileRef { source: string; path: string; version?: string }
  export interface ResolvedBlock extends Block {
    file: FileRef;
    data?: string | null;                                       // text of meta.src for custom blocks
    link?: { headline: string; summary: string; href: string; label: string }; // teaser / continued target
  }
  export interface Paper { name: string; motto: string; date: string; volume: string; price: string;
    earLeft: string; earRight: string; imprint: string; style?: string; sections: Section[]; routes: Record<string, string> }
  export interface LoadedPage {
    status: 'ok' | 'not-found' | 'no-issue' | 'error'; message?: string;
    path: string; search: URLSearchParams; paper?: Paper; style: Style;
    title: string; layout?: string; renderer?: string; section: number;
    blocks: ResolvedBlock[]; asset: (file: FileRef, p: string) => string;   // URL for an image path inside a file
  }
  export function loadPage(url: URL, opts: { main: ContentSource; make: (spec: string) => ContentSource }): Promise<LoadedPage>;
  ```

Behaviour (spec §1–5):
1. `normalizePath(url.pathname)` null → `not-found`. `issue = search.get('issue') || undefined`.
2. `paper.md` from main at `versionFor('main', undefined, {issue, recorded:{}})`. `null` with `issue` → `no-issue`, `message: 'No issue ' + issue`; `null` without → `error`.
3. Sources: `main` + each `paper.sources` entry via `parseSourceSpec` → `opts.make(spec)`; `recorded[name] = recorded`.
4. One `read(source, path, version)` with a per-load `Map` cache keyed `source|path|version`. For a non-main source whose version came out `'live'` and returned `null`, retry at head.
5. Page: first non-null of `contentCandidates`; none → `not-found` (paper still set, so the shell can frame it). `pagePin = meta.issue`.
6. Blocks, recursively for `include` (depth limit 4, `visited` set of `source|path|version` — a repeat or depth overflow becomes `{type:'placeholder', meta:{message:'Include loop: <src>'}}`). Ref resolution inside a file: ref names a source → that source, path from root, `versionFor`; else the file's own source, `resolvePath(file.path, ref.path)`, the file's own version unless the ref has `@tag`. Missing/failed include → placeholder `'Missing: <src>'`.
7. `teaser` (`meta.src`) and story `meta.continued`: a site path, resolved as in step 5 at the page's main version. `link.headline/summary` from the target's first `story` block (`headline`, `summary`); `href` = the site path; `label` = `'page ' + (sectionIndex+1)` if ≥0, else target `meta.title`, else the path. Missing target → placeholder for teasers, plain story (no link) for continued.
8. Any other block with `meta.src` → `data` = fetched text (`null` if missing).
9. `style`: first valid of `search.get('style')`, page `meta.style`, `paper.style`, `'broadsheet'`. `title`: page `meta.title` ?? section name ?? `paper.name`.
10. `asset(file, p)` = `sources[file.source].url(resolvePath(file.path, p), file.version)`.
11. Paper/page fetch throwing → `error` with the error message; sub-fetch throwing → placeholder with the message.

- [ ] **Step 1: Write failing tests** using `memorySource` for `main` and a `make` that returns memory sources by spec:
  - `front page at live`: `/` loads `index.md`, `status 'ok'`, `title` from meta, `section 0`.
  - `issue reads tagged folder`: `?issue=T` reads `@T/paper.md` and `@T/index.md` (paper name differs).
  - `no issue` (Review Focus 3): `?issue=nope` → `status 'no-issue'`, `message 'No issue nope'`.
  - `routes and other sources`: paper `routes: /sport: sport:index.md`, `sources: sport: mem:sport@abc` → `/sport` reads sport `@abc/index.md` even with `?issue=T`.
  - `live fallback`: an unrecorded `weather` source (a hand-written `ContentSource` returning `null` for tag `'live'` and text for `undefined`) included on the page → the included text appears.
  - `include relative and pinned`: `news/index.md` includes `parts/a.md` → reads `news/parts/a.md` at the same version.
  - `include loop` (Review Focus 1): `a.md` includes `b.md` includes `a.md` → page loads; one block is a placeholder matching `/loop/`.
  - `teaser`: front page teaser `src: /news/plague-walk` → `link` deep-equals `{headline:'H', summary:'S', href:'/news/plague-walk', label:'page 2'}`.
  - `style order`: `?style=plain` wins; `?style=bogus` falls back to page `style: tabloid`.
  - `custom block data`: `--- crossword\nsrc: games/c.json\n---` → `data` is the JSON text.
- [ ] **Step 2: Run** `bun test src/load.test.ts` — expect FAIL.
- [ ] **Step 3: Implement `loadPage`** in `src/load.ts` per the behaviour list.
- [ ] **Step 4: Run** `bun test src/` — expect all PASS.
- [ ] **Step 5: Commit** `git commit -m "feat: load a page with issues, includes and teasers"`

### Task 6: Layout

**Files:**
- Create: `src/layout.ts`, `src/layout.test.ts`

**Interfaces:**
- Consumes: `Block` (T1), `Style` (T5).
- Produces:
  ```ts
  export type Size = 'lead' | 'feature' | 'column' | 'brief';
  export interface Placement { size: Size; span: number; rows: number }
  export const COLS: Readonly<Record<Style, number>>;                     // gazette 8, plain 1, others 6
  export const PRESETS: Readonly<Record<string, (cols: number) => Placement[]>>;
  export function placements(blocks: readonly Block[], style: Style, preset?: string): Placement[];
  ```

Default rule (c = cols): block 0 → `lead`, span `c-2`, rows 2; blocks 1–2 → `feature`, span 2; the rest → `column`, span 2, except a `story` with no `image` and under 60 body words → `brief`, span 2. Presets (block index → placement; beyond the list, the default rule for that index): `big-picture` = `[lead c×1, feature ⌊c/3⌋ ×3]`; `three-columns` = `[column ⌊c/3⌋ ×3]`; `lead-and-briefs` = `[lead (c-2)×3, brief 2 ×3]`. Unknown preset → default rule. Then block hints `size` (valid Size), `span` (integer), `rows` (integer 1–3) override. Every span is clamped to `1..c`, so `plain` gives span 1 throughout.

- [ ] **Step 1: Write failing tests**:
  - `default rule, five stories, broadsheet` → sizes `['lead','feature','feature','column','brief']` (block 4 has 10 words), spans `[4,2,2,2,2]`, rows `[2,1,1,1,1]`.
  - `gazette lead is wider`: first span 6.
  - `plain is one column`: every span 1.
  - `big-picture with two blocks` → `[{lead,6,1},{feature,2,1}]` (no holes, no extra entries).
  - `three-columns with five blocks` → spans `[2,2,2,2,2]`, sizes of blocks 3–4 from the default rule.
  - `hints win and are clamped`: block meta `{size:'brief', span:'12', rows:'2'}` → `{brief, 6, 2}`; `rows:'9'` ignored.
- [ ] **Step 2: Run** `bun test src/layout.test.ts` — expect FAIL.
- [ ] **Step 3: Implement** in `src/layout.ts`.
- [ ] **Step 4: Run** `bun test src/layout.test.ts` — expect PASS.
- [ ] **Step 5: Commit** `git commit -m "feat: content-driven layout with presets and hints"`

### Task 7: Markdown and renderers

**Files:**
- Create: `src/markdown.ts`, `src/render.ts`, `src/render.test.ts`
- Modify: `package.json` (`bun add marked`)

**Interfaces:**
- Consumes: `LoadedPage`, `ResolvedBlock` (T5); `placements`, `Placement` (T6); `withParams` (T3).
- Produces:
  ```ts
  // markdown.ts
  export function esc(s: string): string;
  export function safeUrl(u: string): string;                              // disallowed schemes → '#'
  export function renderMarkdown(md: string, image: (p: string) => string): string;
  // render.ts
  export interface RenderCtx { page: LoadedPage; placement: Placement; href: (path: string) => string }
  export type BlockRenderer = (b: ResolvedBlock, ctx: RenderCtx) => string;   // inner HTML of a <news-story>
  export const blockRenderers: Record<string, BlockRenderer>;                 // story, teaser, placeholder, crossword
  export const pageRenderers: Record<string, (page: LoadedPage) => string>;  // empty in v1; `renderer:` looks here
  export function renderPage(page: LoadedPage): string;                       // '<news-page name="…">…</news-page>'
  ```

`renderMarkdown`: a `new Marked()` instance whose `html` renderer returns `esc(text)` and whose `walkTokens` passes link hrefs through `safeUrl` and image hrefs through `image` (then `safeUrl`). `renderPage`: `status !== 'ok'` → one story with a heading (`Page not found`, `message`) and a link home; `renderer` in `pageRenderers` → that; unknown `renderer` → placeholder; else each block → `<news-story size span rows data-type>` around its renderer's output (unknown type → `placeholder` renderer with `Unknown block: <type>`). Story slots (match `public/css/*.css`): `<span slot="kicker">`, `<h2|h3 slot="headline">` (h2 for lead), `<p slot="deck">` from `summary`, `<span slot="byline">`, `<figure slot="media"><img src alt><figcaption>` from `image`/`alt`/`caption`, `<div slot="body">`. With `link` (continued): body = first paragraph only, then `<a class="continued" href>Continued on <label> →</a>`. Teaser: headline wrapped in a link, deck, `<a class="more">More on <label> →</a>`. Crossword: `data` JSON `{ "title": string, "grid": string[] }` (`#` = black) → `<table slot="widget" class="crossword">`; invalid JSON → placeholder. Placeholder: `<p slot="body" class="placeholder">`. Every href goes through `ctx.href` (= `withParams`).

- [ ] **Step 1: Write failing tests** in `src/render.test.ts` (build `LoadedPage` literals; `asset` returns `'/content/' + p`):
  - `story slots`: a lead story renders `slot="headline"` inside an `<h2`, `slot="deck">S<`, `<img src="/content/news/images/a.jpg"`.
  - `escapes` (Review Focus 2): headline `<b>x` → contains `&lt;b&gt;x`; body `<script>alert(1)</script>` → no `<script`; body `[x](javascript:alert(1))` → no `javascript:`.
  - `links keep params`: page search `issue=T` → teaser `href="/news/plague-walk?issue=T"`.
  - `continued`: two-paragraph story with `link.label 'page 4'` → only the first paragraph, `Continued on page 4 →`.
  - `crossword`: grid `['AB#','C#D']` → 6 `<td`, 2 with class `black`; `'{bad'` → `placeholder`.
  - `placements reach the markup`: first block has `size="lead" span="4" rows="2"`.
  - `not found`: `status 'not-found'` → contains `Page not found`.
- [ ] **Step 2: Run** `bun test src/render.test.ts` — expect FAIL.
- [ ] **Step 3:** `bun add marked`; implement `src/markdown.ts` and `src/render.ts`.
- [ ] **Step 4: Run** `bun test src/ && bun run typecheck` — expect PASS.
- [ ] **Step 5: Commit** `git commit -m "feat: render blocks and pages to HTML"`

### Task 8: Sample content

**Files:**
- Create: `public/content/paper.md`, `public/content/index.md`, `public/content/news/index.md`, `public/content/news/plague-walk.md`, `public/content/news/images/` (one small placeholder image, e.g. an SVG), `public/content/sport/index.md`, `public/content/notices/index.md`, `public/content/games/index.md`, `public/content/games/daily/crossword.json`, `public/content/carnival/index.md`, `public/content/parts/weather.md`, `public/content/@2026-04-02/paper.md`, `public/content/@2026-04-02/index.md`
- Create: `src/content.test.ts`

Lorem-ipsum / bracketed placeholder text taken from the four `public/*.html` sketches: broadsheet-style front page with a lead, teasers ("More on page 2") and briefs; a `layout: big-picture` page; the gazette's notices and price table as a Markdown table; the tabloid's back-page sport as briefs; `/carnival` as a custom page (`layout: three-columns`) with a story that has `continued:`; `parts/weather.md` included on the front page; the April issue with a different paper name and front page. `paper.md` uses `sources: weather: local:/content/parts` (standing in for a second source) and lists sections Front page, News, Sport, Notices, Games, Carnival.

- [ ] **Step 1: Write the failing test** `every section and issue loads cleanly` in `src/content.test.ts`: read `public/content/**` from disk into a `memorySource` (keys relative to `public/content`), `make` mapping `local:/content/parts` to the subset under `parts/`; for each section path in `paper.md`, plus `/` and `/news/plague-walk` with `?issue=2026-04-02` for `/`: `loadPage` → `status 'ok'` and no block of type `placeholder`; `renderPage` output contains no `placeholder`.
- [ ] **Step 2: Run** `bun test src/content.test.ts` — expect FAIL (no content).
- [ ] **Step 3: Write the content files.**
- [ ] **Step 4: Run** `bun test src/` — expect PASS.
- [ ] **Step 5: Commit** `git commit -m "content: sample paper with two issues"`

### Task 9: App entry, shell, styles, build

**Files:**
- Create: `index.html` (repo root), `src/app.ts`, `public/css/plain.css`
- Modify: `src/newspaper-shell.ts`, `vite.config.ts`, `public/css/base.css`, `public/css/{broadsheet,tabloid,gazette,digital}.css`, `.github/workflows/pages.yml`, `README.md`, `Makefile` (only if `make dev` breaks)
- Delete: `public/index.html`, `public/{broadsheet,tabloid,gazette,digital}.html`, `public/main.ts`, `src/pages.ts`, `src/pages.test.ts`

**Interfaces:**
- Consumes: `loadPage`, `LoadedPage`, `STYLES` (T5); `renderPage` (T7); `neighbours`, `withParams`, `Section` (T3); `createSource` (T4).
- Produces: `<newspaper-shell variant name date volume price>` with properties `sections: Section[]`, `current: number`, `search: string`; slots `motto`, `ear-left`, `ear-right`, `imprint` unchanged; default slot holds one `<news-page>`.

- [ ] **Step 1: Vite.** `vite.config.ts` becomes `defineConfig({ base: '/', build: { outDir: 'dist', emptyOutDir: true } })` (root = repo, `public/` copied verbatim, so `css/` and `content/` are served as-is). Root `index.html`: charset, viewport, `<link rel="stylesheet" href="/css/base.css">`, `<link id="style" rel="stylesheet">`, `<script type="module" src="/src/app.ts">`, empty `<newspaper-shell>`.
- [ ] **Step 2: Styles.** Move each edition's Google Fonts URL (from its old HTML `<link>`) to an `@import` at the top of its CSS. `base.css`: `news-page { grid-auto-flow: dense }`, styles for `.placeholder`, `.continued`, `.more`, `.crossword` (square cells, `.black` filled with `--ink`), `news-story img { width: 100%; height: auto }`. `plain.css`: `--cols: 1`, max-width ~40rem centred, system serif body, no rules or drop caps. Each CSS's `--cols` matches `COLS`.
- [ ] **Step 3: Shell.** In `src/newspaper-shell.ts`: add `'plain'` to `Variant`/`VARIANTS` with a minimal masthead (name + nav); remove hash routing, `pageEls`, `go`, the `pages.ts` import; nav renders `<a href=${withParams(path, search)} aria-current>` from `sections`; `.turn` uses `neighbours(sections, current)` with links; foot adds "Read as:" links for each style (`?style=x`, keeping `issue`). Change nav CSS selectors from `button` to `a` (`text-decoration: none`).
- [ ] **Step 4: App.** `src/app.ts`: `const page = await loadPage(new URL(location.href), { main: createSource(import.meta.env.VITE_MAIN_SOURCE ?? 'local:/content'), make: createSource })`; set `#style` href to `/css/<style>.css`, `document.title` to `title · paper.name`; set the shell's attributes/properties from `paper` (variant = style), fill the slot elements with `textContent` (never `innerHTML`), and set the default-slot content to `renderPage(page)`. No `paper` (no-issue/error) → shell with name `'Newspaper'` and the rendered message. Add `/// <reference types="vite/client" />` or an `env.d.ts` so `import.meta.env` typechecks, and add `index.html`'s script dir to `tsconfig` `include` only if needed.
- [ ] **Step 5: Delete** the old HTML pages, `public/main.ts`, `src/pages.ts`, `src/pages.test.ts`.
- [ ] **Step 6: Deploy fallback.** In `pages.yml` add `- run: cp dist/index.html dist/404.html` after the build. README: replace the editions/how-a-page-is-built sections with the content format (paper.md, blocks, refs, issues, styles, URLs), `VITE_MAIN_SOURCE`, and the Cloudflare note.
- [ ] **Step 7: Verify.** Run `bun test src/ && bun run typecheck && bun run build` — expect all pass and `dist/content/paper.md`, `dist/css/plain.css` exist. Then `make dev` and check in a browser: `/`, `/news/plague-walk`, `/carnival`, `/?issue=2026-04-02` (April paper name), `/?style=tabloid`, `/news?style=plain&issue=2026-04-02` then clicking a nav link keeps both params, `/nope` (not found in style), `/?issue=nope` (No issue nope), each of the five styles looks like a close approximation of its old sketch.
- [ ] **Step 8: Commit** `git commit -m "feat: render the paper from content in five styles"`
