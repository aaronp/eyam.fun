# Editor playground: design

Date: 2026-11-27. Status: draft for approval (builder check done). Builds on `2026-11-26-editor-design.md` (the in-page editor, built on
branch `content-reader`).

## Intent

A place for the editor/admin (Aaron) to **try designs out**: lay out pages, edit panels, create pages and pick styles,
with no sign-in, no server and no files written. It's a personal sketchpad, not a test harness or a staging site.

Two things found missing while scoping it are added to the **real** editor, so they work on the site and in the
playground alike:

1. **Sections and menu:** rename, reorder, add and remove the paper's sections (the masthead menu, `paper.md`'s
   `sections:`).
2. **Page settings:** a page's title, style/theme, and whether it appears in the menu; plus **+ Page** to create a page
   at a chosen path without going through "Continues on".

## Goals

- `/playground.html` under `bun run dev`: the sample paper, the real reader and the real editor, already signed in as
  admin, edit mode on.
- Everything you do (layout, panel edits, photos, new pages, sections, page settings) shows immediately and lives only
  in the browser tab. Moving between pages in the playground keeps it. **Reset** throws it all away.
- **Show changes:** a view listing the files you've changed, each with its text, so a design you like can be copied
  into real content by hand.
- The sections editor and page settings work on the real site too, through the normal save path and permissions.

## Non-goals

- Deploying the playground; it never goes into `dist/`.
- Saving playground work to disk or to GitHub, or importing it into the real content automatically.
- Multiple saved scenarios, fixtures or tests built on the playground.
- New layout or style features beyond the two above.

## Anti-goals

- A second, simplified editor that drifts from the real one. The playground runs the site's own editor code.
- Any way for the playground, or its in-memory API, to reach readers or production.

## Approaches considered

- **A. A playground page running the real editor on in-memory content (chosen).** One small seam: edit mode accepts
  its API object and content source instead of always building them.
- **B. A separate design bench with simplified screens.** Cleaner to tinker in, but drifts from the real editor, and
  anything liked there has to be rebuilt.
- **C. A `?sandbox` switch on the real site.** Same as A without a page, but the switch ships to readers and mixes test
  with real content. Ruled out.

## Design

### 1. The playground page

- `playground.html` at the repo root with entry `src/playground.ts`. Vite serves it in dev. The production build keeps
  only `index.html` as its input, so the playground is never built or deployed.
- The page path is a query parameter: `/playground.html?page=/news`. Clicks on internal links inside the playground are
  caught and turned into `?page=` navigation (pushState and re-render, no reload), so the masthead menu, teasers and
  "Continued on" links all work.
- The page renders with the same code as the site. `show()` moves out of `src/app.ts` into its own module, used by
  both entries.
- The page is loaded from a synthetic URL: the `page` path plus the playground's other query parameters (`issue`,
  `style`); the shell's menu links get the same parameters without `page`. `?style=` still overrides the page's style,
  as on the site. *(My call.)*
- **Save works as on the site** *(my call)*: edits show immediately, Save commits them to the overlay, and unsaved edits
  get the usual leave-page warning. No auto-save, so the playground stays the real editor.
- Edit mode starts already on. The bar gains **Reset** and **Show changes** in the playground only, and its Sign out
  and Publish are hidden there.

### 2. In-memory API (playground only)

- `src/playground/memory-api.ts` implements the editor's existing `Api` interface:
  - `me` → admin rights everywhere.
  - `file` reads the overlay first, else fetches `/content/<path>` (the sample, served by Vite, read-only). 404 → null.
  - `save` checks `baseSha` the same way the server does (409 on mismatch, so conflicts can be tried) and writes to the
    overlay.
  - `upload` keeps the image as a data URL in the overlay, under the same `<page folder>/images/<slug>-<n>.<ext>`
    naming as the server.
  - `publish` returns a dry run.
- Like the real editor, only `.md` files in the main content are editable. Data files (`games/*.json`) and other sources
  (`weather:`) are read as usual and are not overlaid.
- The overlay is kept in `sessionStorage`, so it survives in-playground navigation and a reload, and **Reset** clears
  it. *(My call: "Reset" is explicit, rather than losing work on an accidental reload.)* The ceiling is sessionStorage's
  ~5 MB, which a handful of photos will hit; past that, the save or upload fails as a whole with
  "playground storage full" in the bar's error line, and the overlay is left unchanged. Images are stored as base64
  (about 1.33× their size). **Reset** clears the overlay and reloads the page, which also drops the editor's caches.
- The content source used for rendering resolves asset URLs to the overlay's data URLs when present, else to
  `/content/...`.

### 3. Seam in edit mode

`startEditMode` gains optional `api` and `source` arguments, defaulting to today's behaviour: `api` replaces
`createApi(token)`, and `source` replaces the `createSource(VITE_MAIN_SOURCE)` base inside `rerender()` (the session's
unsaved edits still layer on top, as today). The playground passes a placeholder token. Nothing else in the editor
changes for the playground.

### 4. Sections and menu (real editor)

- Shown to whoever has `can-layout` on the root page (the admin today), because `paper.md` counts as root layout.
- Opened from the bar as **Sections**: a list of entries (name, path), each with rename, ↑ ↓, remove, and **+ Section**.
  The path must normalise and be a site path.
- Writes only `paper.md`'s `sections:` map, keeping every other line, including other nested maps such as `sources:`,
  byte-for-byte. This is a new `doc.ts`
  helper for a one-level nested map in the top block. Order is the order written.
- Known limit: `parseFile` reads the map into a plain object, which moves names that look like integers ("2026") to the
  front. The editor warns (does not block) when a name would be
  reordered.

### 5. Page settings and + Page (real editor)

- **Page** in the bar (with `can-layout` on the page) opens: title, style (none + the five styles), and "Show in menu
  as …". Title and style write the page's top block (`title:`, `style:`). "Show in menu" adds or removes the page in
  `sections:`, which needs root layout rights, so it is disabled with a note otherwise.
- "Show in menu" off removes every `sections:` entry whose path is this page's path.
- **+ Page** asks for a path (normalised, not `/`), maps it to a file with exactly the same rule as "New page…"
  (`pagePathToFile`), checks `canCreate`,
  creates it from the same stub, optionally adds it to the menu, and navigates to it.
- After a style change, the page re-renders in that style.

### 6. Show changes (playground only)

Lists the overlay's files with their full text, plus a copy button for each, and notes uploaded images by path.

## Constraints

- No new dependencies.
- The playground modules are only imported from `src/playground.ts`; `src/app.ts` never imports them.
- The real editor's server permissions are unchanged; sections and page settings go through `/api/save` like any other
  layout edit.
- Content format unchanged; only existing keys are written (`sections:`, `title:`, `style:`).

## Left to the builder

- How the Sections and Page dialogs look.
- How Show changes presents the text.
- How the playground catches link clicks (one delegated listener is enough).
