# Studio wizard: bootstrapping a paper — design

Date: 2026-11-29. Status: draft for approval. Builds on `2026-11-29-layout-studio-design.md` (step 2, the Studio) and
`2026-11-29-studio-and-links-design.md` (Part B). Neither Studio is built yet; this wizard is the Studio's first
screen, so it starts that work.

## Intent

Aaron wants to start a new paper from nothing, in one guided flow:

1. Open the Studio. Start from a **blank layout** or a **ready-made** one.
2. Build the **page tree**: the front page `/`, other pages, and nested pages, choosing each path (slug).
3. Fill the pages with **lorem ipsum**, and view the pages and layouts in the different styles.
4. **Write** it: a file tree that matches the page tree.
5. Put in real content page by page, with the existing **Edit** on each page.

The why: get the user experience of creating layout, style and content right, with an eye on how a real CMS with
layout and style management would work. So the wizard works like one: a **draft** (in memory) that you preview,
then **write** through the real API, with permissions checked. There is no existing content to import; content
types beyond Markdown stories (games, calendars, …) will be explored later, so the wizard must not assume every box
holds a story.

## Goals

- `/studio.html` (dev entry, like `/playground.html`), opening on the wizard.
- A draft paper held in the browser (survives a reload), from which the paper's files are generated.
- Writing the draft through the existing `Api.save`, which locally writes `public/content/` (decided: option a), and
  later works unchanged against the content repo.
- After writing, a view of the page tree with each page's file and a link to open it on the site, where Edit works.

## Non-goals

- Importing content. Real content goes in by Edit, typing over the placeholders.
- New block types (calendar etc.). The wizard offers the types the reader knows; new ones plug in later.
- The box-splitting layout designer (slice 3 below; designed in the layout-studio spec).
- Deleting files. There is no delete API; leftovers are listed (see Write).
- Building or deploying the Studio. Like the playground, `studio.html` is not a build input.

## Anti-goals

- Files only the Studio can read. Everything written is ordinary page, layout and `paper.md` text, the same as by hand.
- A second permissions path. Writing goes through `/api/save`; rights come from the stored files as today.
- Writing anything before the user confirms the Write step.

## Approaches

1. **New `/studio.html`, wizard first, draft in memory, Write through the real API (chosen).** CMS-like (draft,
   preview, commit), and it is the Studio already designed, so the layout designer joins the same page later.
   Cost: a new page and screens.
2. **"New paper…" dialog in edit mode.** Cheapest (reuses dialogs and + Page) but writes as it goes, has no draft,
   previews by navigating the live site, and crowds the editor bar.
3. **Inside the playground, with "Export to files".** Quick (draft and preview exist) but mixes a sandbox with the
   way papers get made.

Chosen by Aaron: 1, built in slices.

## Slices

1. **Slice 1:** `studio.html`, wizard steps Paper, Layout, Pages, Write, Done. Lorem fill is automatic.
2. **Slice 2:** Fill step (block type per box, lorem flavour) and the Preview (real reader in an iframe, style and
   width switches) on every step.
3. **Slice 3:** Blank opens the layout designer from the layout-studio spec (split boxes, sizes, names).

This spec details slice 1 and fixes the shape of 2 and 3; slices 2 and 3 get their own plans.

## The wizard (slice 1)

A left column of steps (Paper · Layout · Pages · Write), the current step on the right, Back / Next at the foot.
Steps can be revisited in any order before Write.

```
┌ Studio ──────────────────────────────────────────────────────────┐
│ 1 Paper     │ Pages                                              │
│ 2 Layout    │  /            Front page     [front ▾]             │
│ 3 Pages  ●  │  ├ /news      News           [three-columns ▾] [+] │
│ 4 Write     │  │ └ /news/sport  Sport      [same as parent ▾]    │
│             │  └ /committee Committee      [lead-and-briefs ▾]   │
│             │  [+ Page]                                          │
│             │                                     [Back] [Next]  │
└──────────────────────────────────────────────────────────────────┘
```

### Paper

Name, motto, default style (one of the five). Prefilled from the current `paper.md` when there is one.

### Layout (the front page's)

- **Blank:** a new layout file `layouts/<name>.md` with one box, `page rows` / `  main`. Name asked, `[a-z0-9-]`,
  not a preset name, and not an existing layout file (an entry in `layouts/index.md`, or `layouts/<name>.md`
  readable through the API). It is also added to `layouts/index.md`'s `layouts:` map (with `setHeadMap`), so it
  shows in the gallery next time *(my call)*. In slice 1 that is a one-box page; slice 3 lets you split it.
- A page refers to either kind the same way, `layout: <name>`: the loader treats a preset name as the preset and
  anything else as `layouts/<name>.md`.
- **Ready-made:** the presets (`big-picture`, `three-columns`, `lead-and-briefs`, written as `layout: <preset>`) and
  the layout files listed in `layouts/index.md` (today `front`). Each drawn as its empty boxes (the prototype's
  gallery look; simple CSS boxes are enough in slice 1).

### Pages

- The tree starts with `/` (Front page). **+ child** on any page, **+ Page** for a top-level page, rename (title),
  edit slug, move up/down among siblings, remove (with its children, after a confirm).
- A slug is one path segment, `[a-z0-9-]+`, unique among its siblings; the site path is the parent's path plus the
  slug. The title defaults from the slug (`committee` → `Committee`) *(my call)*.
- Each page has a layout: the same choices as the Layout step, plus **Same as parent** (the default for new pages)
  *(my call)*. Blank on a page creates its own one-box layout file.
- **Menu:** the front page and the top-level pages, in tree order, become `paper.md` `sections:`. Nested pages are
  not in the menu; they are reached by links and teasers *(my call: sections are a flat list today)*.

### Files: the page tree is the file tree

- A page with children is a folder: `/news` → `news/index.md`, `/news/sport` → `news/sport.md`.
- A page without children is a file: `/committee` → `committee.md`. The front page is `index.md`.
- In the draft, giving a leaf a child just changes its file name; nothing is on disk yet. The loader already reads
  `<path>.md` then `<path>/index.md`, so both forms are served. *(Why folders matter: a folder's `index.md` is where
  `can-edit` is inherited from, so a section that is a folder can be handed to a committee.)*

### Automatic lorem (slice 1)

Each page gets one block per box of its layout (a layout file: its boxes; a preset: its slot count; blank: 1), each
with `slot:` set for layout files:

- **Front page:** the first box is a lead story; the next boxes are teasers (`src: /<slug>`) to the top-level pages
  in menu order (the original goal: a front-page slot linking to the committee page); any boxes left over get
  stories, and top-level pages beyond the box count get no teaser.
- **Other pages:** stories. Text length by position: the first is long (3 paragraphs), the next two medium, the rest
  short (a brief) *(my call; slice 2 sizes by box instead)*.
- Text is bracketed placeholder copy in the style of today's sample (`[Lead headline…]`, lorem body), so it is
  obvious what to replace.

### Write

- Needs sign-in (the Studio offers Sign in via `signInHref('/studio.html')` and `takeToken`, as the site does). The
  draft is kept, so signing in loses nothing.
- Shows the plan before doing anything:
  - **Create:** files that don't exist yet.
  - **Replace:** files that exist (the sample's `index.md`, `paper.md`, …), read first for their `sha`.
  - **Left as they are:** existing page files not in the tree (from `Api.pages()`), with a copyable
    `git rm …` line to remove them by hand *(my call: no delete API; one is a later CMS feature)*.
- **Page files are replaced whole**, front page included: they are generated from the draft, and the sample's
  blocks are what the paper is replacing.
- `paper.md` is **edited, not replaced**: name, motto, style and sections are set with `setHeadKey` / `setHeadMap`,
  so its other keys (date, ears, imprint, sources) stay *(my call)*. `sections:` is replaced by the draft's menu,
  so the sample's pages drop out of the menu; they are still served by URL until removed (the "left as they are"
  list).
- **Rights:** no pre-check. The server checks every file and a 403 is shown with its path and the right needed.
  Local dev sign-in as admin has every right, so a fresh paper just works *(my call)*.
- One `Api.save` call with every file. The server checks every file's sha and rights before writing any, so an
  error (409 changed meanwhile, 403 no rights) writes nothing. The error is shown with its path, the draft is kept,
  and Write can be run again (it re-reads shas).
- `/api/save` takes at most 20 files (`MAX_FILES`). Every file counts: pages, new layout files, `layouts/index.md`
  and `paper.md`. The Pages step shows a running count ("14 of 20 files") and Write is refused above 20, saying so *(my call: a starting paper rarely needs more; batching would lose all-or-nothing)*.

### Done

The page tree again, each row showing its file (`news/index.md`) and **Open** (the site page in a new tab, where
Edit appears after sign-in). **Start again** clears the draft.

### Draft storage

- The wizard's state (paper fields, the page tree with layouts) is one JSON value in `sessionStorage`
  (`eyam-studio`), so a reload keeps it. Files are generated from it by a pure function, never stored.
- On first open with no draft, the Pages step starts with just `/` *(my call: not prefilled from the existing site;
  this is for a fresh paper)*.

## Slice 2 (shape only)

- **Fill step** after Pages: per page, per box, a block type from the types the reader knows (story, teaser, include,
  crossword, empty). Teasers pick a target with the existing picker over the draft's pages. Each type supplies its
  own lorem sample, so new types (calendar) add one sample each.
- A lorem **flavour**: Latin, or plain-English newspaper filler *(my call: two is enough to compare)*.
- **Preview** pane on every step: the real reader in an `<iframe>` over a `memorySource` of the generated files,
  with the five styles and Phone / Tablet / Desktop widths (iframe because the reader uses viewport `@media`).

## Slice 3 (shape only)

Blank, or **Edit layout** on any layout-file choice, opens the layout designer from the layout-studio spec; its
result is written to `layouts/<name>.md` by Write like any other file.

## Constraints

- Lit + TypeScript strict, Vite, Bun tests (`node:test`), no new runtime dependencies.
- `studio.html` is dev-only like `playground.html` and `start.html`: not a build input, never in `dist/`. Add it as
  a card on `start.html`.
- Generated text goes through the existing `writeDoc` / `serialiseBlock` / `setHeadKey` / `setHeadMap`, and paths
  through `pagePathToFile` / `checkSitePath` rules, so output matches what the editor writes.
- Box and layout names `[a-z0-9-]`, escaped on output (as the layout spec).

## Tests

- The pure draft module, with Bun tests: state → files (paths for leaves, parents and `/`; `layout:` and `slot:`
  values; front-page teasers; the `sections:` and `layouts:` edits keeping other `paper.md` keys), slug checks,
  and the file count.
- The Write plan (create / replace / left as they are) against a fake `Api`, including a 409 leaving the draft intact.
- The UI is checked by hand in the browser, like the playground.

## Left to the builder

- Module split (a pure `draft` module generating files from state, tested; the UI separate is the expected shape).
- Element and class names; reuse of `el` / `dialog` from `src/edit/` where it fits.
- How the slice-1 gallery draws a layout's boxes.
