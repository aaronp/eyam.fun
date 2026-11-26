# Content sources, issues and layout: design

Date: 2026-11-26. Status: approved 2026-11-26.

## Intent

Turn the newspaper starter (four hard-coded HTML editions on `<newspaper-shell>`) into a real local
paper whose content lives outside the code. Content is plain text that reads correctly on its own;
**content, layout and style are separate**, so the same issue can be read as a broadsheet, a tabloid, a
distraction-free page, or a custom design. Every page, issue and style is addressable by URL so people
can link and share. Past issues stay readable exactly as published ("go back in time").

Authors will not touch GitHub: a separate editor tool (later, maybe in this repo) writes the files.
This project only **reads**.

## Goals

- A tiny read-only content API with swappable implementations (local folder now, GitHub next, others later),
  and the ability to mix several sources in one paper.
- Issues = tags. `?issue=<tag>` shows the whole paper as of that tag; a section or single block can pin its own version.
- A plain-text page format (Markdown + labelled blocks) that covers ~90% of pages.
- Custom blocks and custom pages with their own renderer and data (e.g. a crossword from `games/daily/crossword.json`).
- Layout derived from content order plus optional hints, never fixed slot templates.
- Styles chosen by the editor (default) and switchable by the reader (`?style=`).
- Content-driven URLs: sound path conventions, with explicit overrides.
- Fast experimenting: local lorem-ipsum content, live reload, play with styles and "more on page 4" teasers.

## Non-goals (for now)

- The in-place editor (edit toggle, panel editing, photo paste, layout picker, creating continuation pages):
  the next project. This one only makes sure the data model and rendering support it (presets, `continued:`,
  render-from-text).
- Writing, the publish job, tagging, auth, the editor itself (the publish job's contract is described in §1).
- Server rendering, SEO and link-preview tags (a later Cloudflare Worker can reuse the renderers).
- An archive page that lists every issue (needs tag listing; add when wanted, e.g. a hand-kept list in `paper.md`).
- A playable crossword. v1 proves the custom-renderer path with a static grid.
- Search, comments, subscriptions.

## Anti-goals (failure even if it "works")

- Content that only makes sense once rendered (authors must be able to read the raw file top to bottom).
- Layouts that break or leave holes when this week has a different number of stories.
- Anything that requires authors to understand git, tags or JSON.
- Old issues changing because a shared source moved on (unless that block asked for `@latest`).

## Approaches considered

- **A. Render in the browser (chosen).** One app shell reads the URL, fetches through the content API, renders.
  Fastest to iterate, `?issue=` needs no rebuild, custom renderers drop in. Cost: crawlers and link previews see
  an empty shell. Mitigation later: a Cloudflare Worker reusing the same renderers.
- **B. Static build per tag.** Good SEO, no runtime fetches; but every publish rebuilds, `?issue=` becomes
  redirects, and interactive blocks still need browser code (two render paths). Slowest to experiment with.
- **C. Cloudflare Worker renders per request.** Dynamic and SEO-friendly, but server infrastructure before the
  design has settled.

Picked A, with renderers kept as functions of (content, context) so C can be added later without rewriting them.

## Design

### 1. Content API

```ts
interface ContentSource {
  /** File text at a version; null if it does not exist. tag undefined = latest. */
  get(path: string, tag?: string): Promise<string | null>;
  /** Absolute URL for a file (images and other assets referenced from content). */
  url(path: string, tag?: string): string;
}
```

Implementations:

- `local:<dir>`: a same-origin folder fetched over HTTP. The repo's `content/` folder is served at `/content/`
  in dev and copied into `dist/content/` by the build, so it also works deployed. Latest = `<dir>/<path>`;
  tag `T` = `<dir>/@T/<path>`, so time travel can be tried with plain folders.
- `github:<owner>/<repo>[/<subdir>]`: `https://raw.githubusercontent.com/<owner>/<repo>/<ref>/<subdir>/<path>`
  (`<ref>` = tag, commit, or `HEAD` for `@latest`). Moving tags like `live` are cached by GitHub for a few minutes.
  Public repos only in v1. No GitHub API calls (rate limits), so **no folder listing anywhere in the design**.

**Which source is `main`** comes from one build-time setting, `VITE_MAIN_SOURCE` (default `local:/content`;
production sets e.g. `github:<owner>/eyam-content`). *(Builder's call, recorded.)*

**Versions: `live`, `latest`, issues.** A *publish* job (part of the editor work, not this project) puts content
live at a snapshot: it tags the repos it controls with the issue tag, moves a `live` tag to it, and records in
`paper.md` the exact version of every other source at that moment. The reader never reads a branch head by default:

- no `?issue=` → the **`live`** tag (the published paper; drafts on the default branch never show);
- `?issue=T` → tag `T`;
- `@latest` on a reference → the source's head, for things that should always be current (weather, live scores).

For `local:` sources, `live` is the plain folder and tag `T` is the `@T` folder.

`get` returns null on 404 and throws on other failures (network, 5xx), so "missing" and "broken" look different.

### 2. Content references

A reference is `[source:]path[@tag]`, e.g. `news/plague-walk.md`, `sport:results.md`, `sport:results.md@v12`,
`weather:today.md@latest`. No source = `main`.

**Which version is fetched (nearest pin wins):**

- `main`: `@tag` on the reference → `issue:` in the page's top block → `?issue=` → `live`.
- other sources: `@tag` on the reference → the version recorded for that source in `paper.md` (which was itself read
  at the issue) → `live` if the source has one, else head. Other people's repos never need our issue tags, and a
  past issue shows them exactly as they were when it was published.

### 3. The paper file

`paper.md` at the root of the `main` source, read at the requested issue (so name, sections and styles
travel with the issue). Same format as every other file:

```markdown
---
name: The Eyam Courier
motto: Est. 2026
date: Thursday, 26 November 2026
volume: Vol. I · No. 1
price: Free
style: broadsheet
sources:
  sport: github:eyam-fc/results@a1b2c3d   # version recorded by the publish job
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
```

`sources` adds to the built-in `main`. `sections` is the navigation, in order; a section's position is its
page number ("Page 4"). `routes` are explicit overrides (the `content-url` idea).

The top-block parser must handle the one level of nesting shown here (`sources`, `sections`, `routes`); a full
YAML library is not needed.

### 4. URLs

```
/                                        front page, latest, paper's default style
/news/plague-walk                        a page
/news/plague-walk?issue=2026-11-26       as published in that issue
/news?issue=2026-04-02&style=plain       past section, distraction-free
```

Path → content: `routes` entry if present, else `<path>.md`, else `<path>/index.md` (`/` → `index.md`).
Not found → a "page not found" page in the current style. Internal links keep `issue` and `style` query
params so a reader stays in the issue and style they're in.

Hosting: Cloudflare Pages, which serves `index.html` for unknown paths when there is no `404.html`.
Vite `base` must change from `./` to `/` so assets load from nested paths.

### 5. Page format

A page is a top block (optional) followed by blocks. A block starts with a line `--- <type>`, then
`key: value` lines, then `---`, then Markdown body until the next block. Text before the first block line
(after the top block) is a single `story`.

```markdown
---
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
```

Built-in block types:

| type | what it does |
| --- | --- |
| `story` | kicker, headline, summary (deck), byline, image, Markdown body |
| `teaser` | reads the first story of `src` and shows its headline + summary + "More on page N" link (N from `sections`, else the page title) |
| `story` with `continued:` | `continued: /carnival/parade` shows the story's summary/opening in this panel and a "Continued on page N →" link to the full page (N as for teasers) |
| `include` | inlines the blocks of another file (any source); a missing include shows a small visible placeholder, never breaks the page |
| anything else | looked up in the renderer registry (below); unknown type → visible placeholder |

Paths inside content resolve like ordinary Markdown links: relative to the **file's own folder**, or to the
**source root** when they start with `/`, always in the file's own source and version (`image: images/walk.jpg` in
`news/index.md` → `news/images/walk.jpg`). *(My call: it is what Markdown previews and editors already assume.)*

`teaser` `src` is a **site URL path** (what a reader would link to), resolved through `routes` and the
`.md` / `index.md` rules; the teaser links to that article. Its "page N" is the section whose path is the longest
prefix of it. `include` and custom blocks take **content references** (§2). *(My call.)*

Raw HTML inside Markdown is **escaped**: sources may belong to other people (the sports club), so content
can't inject script. Custom renderers are the way to get rich markup.

### 6. Renderers

A registry `type → renderer`. A renderer gets the parsed block and a context (resolved version, source
access, current style, link helper) and returns what the shell places in a story slot. Built-ins: `story`,
`teaser`, `include`; v1 custom example: `crossword` (fetch JSON, draw a static grid).

**Render from text, not from fetches.** Parsing and rendering take file text; fetching is a separate step. A
future editor overlays unsaved edits (an in-memory source consulted before the real one) and previews them through
the same renderers.

Custom pages such as `/carnival` need nothing special: a `sections` (or `routes`) entry plus `carnival/index.md`
with its own `layout:` and blocks.

A whole page can use a custom renderer with `renderer: <name>` in its top block, bypassing the block layout.

### 7. Layout

Layout is a pure function `(blocks, style) → placements` (`size`, `span`, `rows`, the attributes
`<news-story>` already uses). Default rule: **order is importance**: first story is the lead, the next two
are features, the rest are columns; very short stories become briefs. The exact thresholds and the
column count per style are set per style (six for most, eight for gazette). Hints in a block (`size:`,
`span:`, `rows:`) override the rule. Narrow-screen fallback stays as today (CSS).

**Layout presets.** A page's top block may name a preset, `layout: big-picture` / `three-columns` / …, the
"popular layouts" a future editor picks from. A preset is data: a list of placements for the first N blocks
(e.g. big-picture = block 1 full width with image, rows 2; blocks 2–4 span 2). Blocks beyond N, and pages with
fewer blocks than N, fall back to the default rule, so a preset never leaves holes. Block hints still win.
v1 ships a handful (at least `big-picture`, `three-columns`, `lead-and-briefs`); the set is the builder's call.

### 8. Styles

A style = masthead variant + stylesheet: `broadsheet`, `tabloid`, `gazette`, `digital` (as today) plus a new
`plain` (distraction-free: single column, no masthead chrome, readable type). Order: `?style=` → page top block →
`paper.md` → `broadsheet`. A style switcher on the page sets `?style=`.

### 9. Changes to `<newspaper-shell>`

Today it holds every page in the DOM and switches by hash. It becomes the frame for **one** page: masthead
from `paper.md`, navigation as real links built from `sections` (current one marked), prev/next from
`sections`, the page's blocks as `<news-story>` children. Hash routing goes away. The existing pure helpers in
`src/pages.ts` adapt to sections instead of DOM pages.

### 10. Sample content

A `content/` folder with lorem-ipsum `paper.md`, a front page with teasers, a few section pages, an
included file standing in for a second source, a crossword JSON, and at least one `@<tag>` folder with a
different front page and paper name, so issues, pins, teasers and styles can all be tried locally.

## Constraints

- Keep the stack: Bun, Vite, TypeScript strict, Lit. One new dependency: `marked` for Markdown.
- Static hosting only (Cloudflare Pages). No server code in v1.
- Content is fetched by the reader's browser; GitHub sources must be public.
- Tests: `bun test` covering the pure parts: top-block and block parsing, path → content resolution,
  reference and pin resolution, layout rules.

## Left to the builder

- Module layout under `src/`, renderer context details, how the shell receives blocks.
- Exact layout thresholds per style; the look of `plain`, placeholders and the not-found page.
- Caching of fetched files within a page view (no duplicate fetches of the same ref).
- The four existing `public/*.html` sketches: convert their placeholder text into `content/` and delete the HTML
  once each style is a **close approximation** rendered from content. Ears and imprint are `paper.md` fields (above);
  the gazette's notices/almanac/price tables and the tabloid's back-page sport become ordinary Markdown (tables,
  briefs), not custom renderers. Git history keeps the originals. *(My call.)*
- Updating README and the GitHub Pages workflow (Cloudflare setup itself is done by the owner).
