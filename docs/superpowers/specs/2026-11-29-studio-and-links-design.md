# Studio from a page, Save as new page, and the link picker: design

Date: 2026-11-29. Status: draft for approval. Builds on `2026-11-29-layout-studio-design.md` (layout files, step 1
built on branch `layout-files`, and the Studio, step 2, designed there) and `2026-11-26-editor-design.md` (edit mode,
permissions, publish).

## Intent

Aaron wants to build a site of linked pages the easy way. For example: a front page with its own style, then a new
**Committee** page, then a front-page box that leads to the full committee page. Today that means typing paths
(`--- teaser` + `src: /committee` by hand, or the 🔗 button's "Link address" prompt), and there's no Studio yet.

So:

1. In edit mode, **Open in Studio** opens the current page in the Studio, where its layout and content can be
   changed.
2. In the Studio, **Save as new page** starts a new page from the current one.
3. A **link picker** replaces typed paths wherever a link is made. It lists every page and every story on each page.

## Goals

- Edit mode's toolbar has **Open in Studio** → `/studio.html?page=<site path>`.
- Studio **Save as new page**: a new page with the same `layout:` and `style:` and empty boxes. It can optionally
  put a teaser to the new page in the selected box (decided).
- One **link picker** used by Studio **+ Add → Teaser**, the story's **Continued on**, and the body editor's 🔗.
- Links can target a page or a single story on a page (`/committee#minutes`) (decided: both).
- A box linking to another page shows a **teaser** of it (decided). The teaser is pulled from the target and
  updates itself.

## Non-goals

- Links to other sites through the picker. The 🔗 button still accepts a typed web address.
- Copying a page's content into the new page (decided: empty boxes only).
- A file browser for includes. That stays as the layout spec says.
- Finding and fixing links that break when a page is moved or renamed.
- An `owner:` name on pages (decided: later).
- Reader preferences: tags with thresholds (`sports:1, shopping:3`) choosing what a reader sees, and per-reader
  layouts. This is a later project that needs reader accounts.

## Who edits what (unchanged, for reference)

The editor (`can-layout` on the front page) controls its layout. A box whose content a committee member manages is
an **include** of a file in a folder they can edit: `committee/index.md` with `can-edit: category:committee`, and the
front page has `--- include` with `src: /committee/news.md` in that box. Edit mode already checks rights per file, so
the committee member sees ✎ on that box only. The Studio's **+ Add → Include** makes such a box.

## Anti-goals

- A broken box shown to readers. A teaser whose target page is gone is **hidden for readers** and shows
  `Missing: <path>` in edit mode (decided), so owners see what to fix.
- A picker that misses pages. The new, not-yet-linked page is the one you most want to link to.

## Approaches

1. **New list endpoint `GET /api/pages` (chosen).** It finds every page, including unlinked ones. It costs a
   new server route and a `list()` method on each store.
2. **Crawl from the menu** (paper.md sections → teasers → continued). No server change, but it misses unlinked
   pages and costs a read per page.
3. **Recently seen pages + typed path.** Cheapest, but barely better than the prompt it replaces.

**Build order (my call, not objected to):**
- **Part A:** the endpoint, the picker, and the picker in today's inline editor (Continued on, 🔗), plus story-level
  teasers and publish carrying link targets. Useful before the Studio exists.
- **Part B:** the Studio (as in the layout spec), plus Open in Studio, Save as new page, and + Teaser with the
  picker.

Each part gets its own plan.

## Part A: listing pages and the picker

### `GET /api/pages`

- Needs sign-in like every API route.
- Returns `{ pages: string[] }`, the `.md` file paths on the default branch (`main`), sorted.
- Leaves out:
  - `layouts/…`
  - issue folders (`@…/`)
  - `paper.md`
  - files under a folder named `parts/` *(my call: those are include fragments, not pages)*
- Returns paths only, from **one** `list()` call (on GitHub: ref → commit → recursive tree, three subrequests). Titles and stories are read by the client (below), so the endpoint
  stays inside the Workers subrequest limit however many pages there are.
- `Store` gains `list(): Promise<string[]>` (every file path on the default branch):
  - GitHub store: a recursive tree read of the default branch head (its own calls; publish's tree read happens
    inside `commit` and isn't reused).
  - Local store: a recursive directory read.
- Client: `Api.pages(): Promise<string[]>`.
  - The playground's `memoryApi` answers it from its overlay files plus a build-time list of the sample content
    files. Vite can produce that list, for example `import.meta.glob` keys; the method is the builder's.

### The picker

```
┌ Link to… ────────────── [search    ] ┐
│ ▸ Front page            /            │
│ ▾ Committee             /committee   │
│     · whole page                     │
│     · Minutes           #minutes     │
│     · Members           #members     │
│ ▸ Carnival              /carnival    │
│ + New page…                          │
└──────────────────────────────────────┘
```

- A dialog in the edit-mode style: `el`/`dialog` helpers from `src/edit/pages.ts`.
- `pickLink(): Promise<string | null>` returns a site path, optionally with `#id`. Null means cancelled.
- **Listing:**
  - Each file path is turned into its site path (`committee.md` → `/committee`, `news/index.md` → `/news`).
  - Each page's title comes from its front matter, read through the edit session's source, so unsaved edits show.
  - Rows are sorted by site path. The paper's sections come first, in menu order *(my call)*.
  - Reading every page for its title is acceptable at this paper's size (tens of pages). The code gets a
    `ponytail:` comment saying so; the upgrade is titles in the endpoint's response.
- **Expanding a page** lists the page file's **own** stories, in file order. Stories that come from includes aren't
  listed *(my call)*.
- **Story ids: the picker writes them** *(my call, after the builder check)*. The reader's `storyId` numbers repeats
  (`x`, `x-2`) in render order, which on layout pages is box order and also counts included stories. So an id
  can't be predicted from the file alone. Instead:
  - Picking a story that has no `id:` writes one on it in the edit session (part of the same Save). The id is its
    headline slug, made unique within that file.
  - The link uses that id, and the reader's existing rule gives an explicit `id` first claim.
  - Without edit rights on that page, the picker uses the plain headline slug, and the fallback below covers a
    mismatch.
- **Search** filters by title, path and headline, as you type.
- **+ New page…** is the existing `newPage()` flow from `src/edit/panel.ts`, moved next to the picker: ask for a
  path, link to it if it exists, else create it if allowed.

### Where Part A uses it

- **Continued on**: today's `<select>` (menu sections + New page…) becomes a button showing the current target,
  plus a ✕ to clear it, that opens the picker.
- **🔗 in the body editor** opens the picker. It has an extra **Web address…** row that asks for a URL as today.
  With text selected, the link wraps it; with nothing selected, the target's title is inserted as the link text
  *(my call)*.

### Story-level teasers and links (`/page#id`)

- `--- teaser` with `src: /committee#minutes`: the loader (`linkTo` in `src/load.ts`) finds the story whose id is
  `minutes` (explicit `id:` first, else the headline slug), among the page file's own stories in file order, and uses
  its headline and summary. The link goes to `/committee#minutes`. The label is the same as for a whole-page
  teaser (today: "page N" for a menu section, else the page title).
- **No story with that id** (e.g. its headline changed, so its slug changed): the teaser falls back to the page's
  own teaser, linking to the page, and edit mode adds a note `Story not found: #minutes` *(my call: readers never
  see a broken box)*.
- **Target page gone** (deleted, moved): the loader's `Missing: <src>` placeholder for a teaser is marked so the
  renderer **leaves it out for readers** and shows it in edit mode only (decided). In a layout box this empties the
  box for readers. Other placeholders (includes, errors) are unchanged.
- `continued: /committee#minutes` and body links work the same way. They are plain hrefs, and the browser scrolls
  to the anchor.

### Publishing link targets

- Today, publishing a page carries `continued:` targets that aren't live yet, but **not** teaser targets. Publishing
  the front page with a teaser to a brand-new `/committee` would show "Missing" on the live site.
- Fix: publish's `walk` (in `server/api.ts`) treats a **teaser's `src`** like `continued`: it carries the target
  page when it isn't live yet, skips it with a reason when it's missing or there are no rights, and marks it when
  it's already live.
- The `#id` part is dropped before resolving the target.
- **The publish cap** (`MAX_PUBLISH_FILES` = 12, counted over `seen`) must not count already-live link targets, or
  a front page with a dozen teasers to live pages couldn't publish *(my call)*. Live `continued`/teaser targets are
  remembered as "already live" without counting toward the cap. Not-yet-live targets are carried and walked as today
  (their own teasers included), and they count.
- Internal links in body Markdown are **not** followed *(my call: a stray link shouldn't pull a draft page live;
  teaser and continued are deliberate)*.

## Part B: the Studio from a page

Everything in the layout spec's "Step 2: the Studio" stands. This adds the following.

### Open in Studio

- An edit-mode toolbar button **Studio**, shown when the current page is on `main` and you can edit it. It goes to
  `/studio.html?page=<site path>` in the same tab *(my call)*.
- The Studio's top bar has **Back to page**, to leave.
- Unsaved edit-mode changes: the edit session is already kept across page loads (the session overlay), so the
  Studio opens with them. If it isn't, the button asks to save first. The builder checks which is true.

### Save as new page

- A Studio top-bar action. It asks for:
  - **Path** (e.g. `/committee`), checked with `checkSitePath` and the `canCreate` rights check like + Page;
  - **Title**;
  - a tick box **"Put a teaser to it in box [name]"**, ticked by default and shown only when a box is selected.
- It creates the new page with `newPageText(title)`, plus `layout:` and `style:` copied from the current page, and
  no blocks. All the new page's boxes show "+ fill".
- When the tick box is on, it also appends a `--- teaser` with `src: <new path>` and `slot: <box>` to the current
  page.
- Both changes go into the edit session together (one Save).
- The Studio then switches to the new page.
- A page using a preset or the plain grid (no layout file) copies its `layout:` value just the same.

### The Studio's own page lists

The layout spec's Studio predates the list endpoint. With it:
- The page picker shown when the Studio opens without `?page=` is the link picker in page-only mode (no stories, no
  web address) *(my call)*.
- **Publish layout** stays as the layout spec has it.

### + Add → Teaser

- Opens the picker. The result becomes `--- teaser` + `src:` + `slot: <selected box>`, appended to the page.
- The box shows the teaser at once.

### Carried over from step 1 (decide in Part B's plan)

These items were left open when step 1 was built:

1. **Publish rights for `layouts/`.** Publishing anything under `layouts/` should need `can-layout`. Recommended:
   yes.
2. **Which block is "lead":** page order or tree order. Recommended: the first box in tree order, which matters
   once the Studio appends blocks.
3. **`columns:` in story bodies** is reset by a viewport `@media` rule. It needs a container query for narrow
   boxes in the resizable preview.
4. **The "Missing layout" notice** uses `span="6"`, which is cosmetic.

## Constraints

- Lit + TypeScript strict, Vite, Bun tests, no new runtime dependencies.
- Permissions are unchanged. The list endpoint needs only sign-in. Page text is public anyway, and drafts on `main`
  are readable by any signed-in editor through `/api/file` already.
- Paths are checked with the existing `checkPath`/`checkSitePath`/`normalizePath`. Ids match `[\w-]+` like
  `storyId`.

## Tests

- **Store `list`**: local store over a temp folder; GitHub store with a faked tree response.
- **`/api/pages`**: needs sign-in; filters `layouts/`, `@…/`, `paper.md` and `parts/`; sorted.
- **Picker id writing**: picking an id-less story adds a unique `id:`; one with an `id:` is left alone.
- **Loader**:
  - teaser to `/page#id` uses that story;
  - an unknown id falls back to the page teaser plus an edit-mode note;
  - a missing teaser target is hidden for readers and shown in edit mode.
- **Publish**:
  - a teaser target that isn't live is carried;
  - one that's live is marked;
  - a missing one is skipped;
  - `#id` is ignored when resolving;
  - 12 teasers to live pages still publish.
- **Picker model** (pure functions, no DOM): file path → site path, section ordering, search filter.
- **Save as new page** (model level): the new page's text has the layout and style; the teaser has the right `src`
  and `slot`.

## Left to the builder

- The picker's markup and styling; keyboard handling beyond Esc to cancel and Enter to pick.
- How the playground lists its sample files.
- Whether the picker caches page titles for the length of an edit session.
