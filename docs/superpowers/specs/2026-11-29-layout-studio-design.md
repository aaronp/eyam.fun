# Layout files and the Layout Studio: design

Date: 2026-11-29. Status: draft for approval (builder check done). Builds on `2026-11-26-content-and-layout-design.md` (the reader),
`2026-11-26-editor-design.md` (edit mode, permissions) and `2026-11-27-playground-design.md` (in-memory playground).
Throwaway prototype the design was worked out in: `.superpowers/brainstorm/32261-1795947206/content/prototype-v5.html`
(not product code; open it in a browser to see the intended feel).

## Intent

Today a page's look comes from a flat 6-column grid: blocks fill it in order, shaped by three presets
(`big-picture`, `three-columns`, `lead-and-briefs`) and per-block `size`/`span`/`rows`. That can't express a big
masthead, a hero, a body with a fixed-width rail, and so on.

Aaron (editor/admin), and later other users, want to **design layouts freely**: start from a blank page, split it
into rows or columns, give each part a sizing rule (grow by a share, fixed, fit its content), split any part again
the other way, and name the boxes. A layout is **reusable**, and **independent of content and of style**: the same
layout is filled by many pages and read in any style.

Then, in a **Studio**, see the layout (as wireframe, with the selected box's content, or with everything), resize
the preview to phone/tablet/desktop width, fill and edit each box's content below it, and preview the result in a
chosen style.

## Goals

- **Layout files**: `layouts/<name>.md` holds one layout tree. A page uses it with `layout: <name>`.
- **Slots**: a block goes into a box with `slot: <box name>`; blocks without one fill the remaining boxes in order.
- The reader renders layout trees in every style, on every screen width, with nothing overlapping.
- **Studio** (`/studio.html`): design layouts, fill and edit a page's boxes, preview in a style, at any width; save
  through the existing API and permissions, or run on in-memory content like the playground.

## Non-goals (for now)

- Text wrapping *across* separate boxes (a hero cutting into neighbouring boxes). Browsers can't do it natively;
  ruled out in favour of wrapping inside the hero's own box (decided, option A).
- Curved/cut-out wrap shapes (`shape-outside`). The existing `image-pos: wrap-left|wrap-right` (rectangular) is the
  hero wrap for now. A later `image-shape:` key can add circles. *(My call.)*
- Per-breakpoint layouts (a different tree for phones). Phones get the automatic stacking rule below.
- Replacing the inline ✎ editor. Quick fixes stay inline; designing happens in the Studio.
- Removing the presets or the grid. Pages without a layout file render exactly as today.

## Anti-goals

- Content that overlaps or gets cut off because a box's size rule says so. **Content always wins**: a size rule is
  a preference, and a box never shrinks below its content (the prototype's first versions overlapped; this is the fix).
- A layout that's unreadable on a phone.
- Layout files that only the Studio can write. They stay short, readable text you can edit by hand.

## Approaches

1. **Studio as a separate page beside the site (chosen).** New `/studio.html` hosting the Build/Preview screen,
   using the real reader for its preview and the existing Milkdown editor, saving through the existing API. The
   reader only learns layout files and `slot:`. Trade-off: two places to edit (inline ✎ and the Studio).
2. **Inside in-page edit mode.** One place to edit, but `mode.ts`/`panel.ts` are already busy, and the live page
   *is* the window, so phone/tablet widths would need an iframe anyway.
3. **Reader support only, layouts written by hand.** Cheapest, proves the format, but isn't the tool wanted. It
   became step 1 of approach 1.

**Chosen: 1, in two steps.** Step 1 = layout files, rendering, `slot:` (with tests), usable by hand. Step 2 = the
Studio on top. Each step is useful on its own.

## Step 1: layout files in the reader

### The file

`layouts/<name>.md` in the `main` source. A normal top block (title, optional notes), then the tree as indented
lines, two spaces per level:

```
---
title: Front page
---
page rows
  masthead fixed 90px
  hero grow 2
  body cols grow 3
    main grow 2
    side rows
      side-a
      side-b fit
    rail fixed 200px
```

- Each line: `name [rows|cols] [grow N | fixed Npx | fit]`.
  - `rows` / `cols` make it a **group**: `rows` stacks its children, `cols` puts them side by side. A line without
    one is a **box** (a slot content goes into).
  - Size, relative to the parent group's direction: `grow N` (a share of the spare space, default `grow 1`),
    `fixed Npx` (that width in a `cols` group, that height in a `rows` group), `fit` (as big as its content).
  - The first line is the root; its size is ignored. Its name is conventionally `page`.
- Names: `[a-z0-9-]+`, unique within the file. Group names are labels only; box names are the slot names.
- Malformed lines are skipped and reported (see "Errors"); a file with no valid root is "missing".
- *(My call)* The tree lives in the body rather than the top block because `parseFile`'s top block only nests one
  level. It's parsed by a small new function in `src/layout.ts`, with unit tests.

**The index of layouts**: `layouts/index.md`'s top block lists them, for the Studio's gallery (there is no "list
files" API), and holds the folder's permissions:

```
---
title: Layouts
can-layout: role:editor
layouts:
  front: Front page
  section: Section page
---
```

*(My call.)* Only the Studio reads `layouts:`; the reader ignores it.

### A page using it

```
---
title: Front page
layout: front
style: broadsheet
---
--- story
slot: hero
image-pos: wrap-left
...
```

- `layout:` already exists. If its value is a preset name (`big-picture`, `three-columns`, `lead-and-briefs`), it
  means the preset, exactly as today. Otherwise it names `layouts/<value>.md`. *(My call: presets keep working, no
  migration.)*
- The layout file is read at the same version as the page's other `main` files (same `issue`/pin rules as
  everything else), so a past issue keeps the layout it was published with.

### Assigning blocks to boxes

In page order:

1. A block with `slot: <name>` that matches a box goes into that box.
2. Each remaining block (no `slot:`, or a `slot:` naming no box) goes into the first box, in tree order
   (depth-first, top to bottom, left to right), that has **no block assigned by rule 1 or 2 yet**.
3. If no empty boxes remain, it goes into the **last** box in tree order.
4. Several blocks in one box stack top to bottom in page order.

Empty boxes render nothing for readers (they take no space if `fit`, or their share of spare space if `grow`/`fixed`;
see Rendering). *(My call; "order is importance" from today's rule carries over.)*

`slot` joins `DISPLAY_KEYS` in `src/permissions.ts`: moving a block between boxes is a layout change and needs
`can-layout`, like `size`/`span` today.

### Permissions for layout files

`classify()` counts a body change as *content*, and the tree lives in the body. So, *(my call)*: **any change to a
file under `layouts/` is a layout change** (needs `can-layout`), decided by path in `classify`'s callers (server
`save` and the editor's own check). Creating a layout file already needs `can-layout` on `layouts/index.md`.
Tests: an editor with only `can-edit` can't change a layout's tree.

### Where layout files come from

Always the `main` source, whatever source the page itself came from *(my call)*. `/layouts/…` is not a reader page:
the router treats paths under `/layouts/` as not found *(my call)*.

### Publishing (decided)

- **A layout goes live on its own**: the Studio's **Publish layout** action publishes `layouts/<name>.md` (and
  `layouts/index.md` if changed). It warns first: "This changes every page that uses this layout", listing the pages
  the Studio knows use it (pages it has opened this session; there is no list API).
- **Publishing a page carries its layout only if the layout isn't live yet**, the same rule as `continued` pages
  today (`publish` in `server/api.ts`). So a page's first publish never shows readers "Missing layout", and
  publishing a page never silently changes an already-live layout.
- Step 1 includes the page-publish carry rule, so hand-written layouts work in production.

### The inline ✎ editor on layout-file pages

*(My call)*, so a quick inline fix can't break a designed page. On a page whose `layout:` names a layout file:

- content editing (the panel editor) works as today;
- the preset dropdown, `size`/`span`/`rows` controls and up/down moves are hidden;
- the toolbar gets **Open in Studio** (`/studio.html?page=<path>`);
- the panel editor re-renders a panel with its layout-box `Placement` (as in Rendering), not the grid's.

Pages without a layout file keep the full toolbar.

### Rendering

`renderPage` (in `src/render.ts`), when the page has a layout file, emits the tree as nested light-DOM elements inside
`<news-page>` instead of the grid:

```html
<news-page name="Front page" layout="front">
  <news-group dir="rows" style="flex: 1 1 0">
    <news-box name="masthead" style="flex: 0 0 90px">…<news-story>…</news-story></news-box>
    …
  </news-group>
</news-page>
```

(Element names are the builder's choice; they're shown here to fix the structure: groups, boxes, panels inside boxes.)

- Panels inside a box render with the existing `renderPanel`. Their `Placement`: `size` from the block's `size:` key,
  else `lead` for the page's first block, else `column`; `span`/`rows` don't apply in layout boxes.
- CSS, in `public/css/base.css` (shared by all styles):
  - groups are flexboxes: `rows` → column, `cols` → row; `gap` from the existing `--row-gap`/`--col-gap` tokens.
  - size → `flex`: `grow N` = `N 1 0`, `fixed` = `0 0 Npx`, `fit` = `0 0 auto`.
  - **content always wins**: `min-width: 0` on items (so columns can narrow and text wraps), but never a
    `min-height` below content; long words break (`overflow-wrap: anywhere`).
  - **narrow screens**: `<news-page>` is a size container (`container-type: inline-size`); below **620px** of its own
    width, every `cols` group stacks (column), and every item becomes `flex: 0 0 auto`. *(620px matches the grid's
    existing small-screen breakpoint.)* Using a container query, not `@media`, so the Studio's preview at phone
    width shows the real behaviour even without an iframe.
  - the `plain` style stacks everything, at any width (it's one column today).
  - each style's existing story rules (rules between columns, fonts) keep working, since panels are unchanged.
- The page has no fixed height: `grow` shares only spare space within a group whose height is set by its tallest
  sibling or its content. *(Matches the prototype, where it reads right.)*

### Errors

Following the reader's rule that broken things show a small placeholder rather than breaking the page:

- `layout:` names a file that doesn't exist, or has no valid root → render with the default grid, plus a placeholder
  panel first: "Missing layout: front".
- Malformed lines → skipped; in edit mode only, a placeholder notes how many lines were skipped.
- Duplicate box names → the first wins; later ones behave as unnamed (they still receive rule-2 blocks).

### Tests (step 1)

- Layout parser: valid trees, sizes, defaults, bad lines, duplicate names, indentation errors.
- Slot assignment: named, unnamed fill order, unknown slot, overflow to the last box, stacking.
- Rendering: emits the right structure and flex values; preset names still use the grid; missing layout placeholder.
- Permissions: changing `slot` needs `can-layout`.
- Loader: the layout file is read at the page's issue/pin version.

## Step 2: the Studio

A new Vite entry, `/studio.html`, like `/playground.html`. It works in two modes, chosen at the top:
**live** (signed in, the real API, saves and publishes like edit mode) and **sketch** (in-memory, like the
playground, with Reset and Show changes). *(My call: reuse the playground's `memoryApi` for sketch mode.)*

### What it opens on (decided)

- `/studio.html?page=<path>` opens that page (reached from **Open in Studio** in edit mode).
- Opened without `?page=`, it shows a page picker built from the paper's sections.
- **Sample page**: to design a layout with no real page, the Studio uses a built-in, unsaved sample page whose
  blocks fill every box with example text. It's the default when the picker is skipped, and when editing a layout
  from the gallery without a page open. Nothing about it is written.
- New pages are made with the existing **+ Page** flow, then opened in the Studio.

### Screen

As in the prototype:

- **Top bar**: Build | Preview tabs. In Build: pane toggles **Layout** / **Content** (either or both; at least one
  on), **Layout shows** Wireframe / Selected / All. Width presets Phone (375) / Tablet (768) / Desktop (1000) / Fill
  pane, the current width in px, and the layout pane's corner can be dragged to any width.
- **Left panel**:
  - The layout gallery from `layouts/index.md` (each drawn as its empty boxes).
  - + Blank, Duplicate, and the layout's name.
  - For the selected box or group: a breadcrumb (page › … › box) to select parent groups, plus name, size (grow N /
    fixed px / fit), Split ↔ / Split ↕, Flip direction (groups), and Delete.
  - The layout file's text.
- **Layout pane** (top): the page rendered by the **real reader** at the chosen width.
  - Must be an `<iframe>`: the shell's masthead and the existing grid use `@media` (viewport width), which only
    responds to the iframe's width.
  - Clicking a box selects it.
  - Modes:
    - **Wireframe**: boxes only, labelled with name, size, and what fills them.
    - **Selected**: only the selected box shows its content.
    - **All**: everything, with empty boxes shown as "+ fill".
- **Splitter** between the panes, draggable; each pane scrolls on its own.
- **Content pane** (below): for the selected box.
  - Lists **every block in the box** (a box can hold several, see Assigning blocks to boxes), each editable.
  - **+ Add**: new story, teaser (→ a page), or include (→ a source file). New blocks are appended to the end of the
    page with `slot: <box>` *(my call)*.
  - Any block the Studio adds or edits gets an explicit `slot:`, so it stops depending on page order *(my call)*.
  - **Remove** deletes the block from the page, after a confirm *(my call)*.
  - For stories: kicker, headline, body in the existing Milkdown editor (from `src/edit/panel.ts`), bold/italic,
    plus **Short / Medium / Long** example-text buttons for testing how a box copes with content.
  - The layout pane updates as you type.
- **Preview tab**: a style picker (the five styles); the same resizable iframe showing the page exactly as a reader
  sees it (no labels, empty boxes hidden).

### What it writes

- Layout edits → `layouts/<name>.md` (and `layouts/index.md` for new/renamed layouts). Needs `can-layout` on the
  layouts folder.
- Picking a layout for a page → the page's `layout:`. Filling/emptying a box → adding/editing/removing blocks with
  `slot:`. Content edits → block fields and body. Uses the existing `EditSession` in `src/edit/model.ts` (and its
  `setHeadKey`, `insert`, `remove`, `editBlock`), so permissions and the save/publish flow are unchanged.
- **Renaming a box** in a layout also rewrites matching `slot:` values on the page being filled *(my call)*; other
  pages using the layout aren't scanned (no list API), so their blocks with the old name fall back to rule 2.
- **Changing a layout** changes every page that uses it (that's the point of reusable layouts). The Studio says so
  next to Save, and **Publish layout** is separate from publishing the page (see Publishing).

### Choosing what to fill

"Include → a source file" needs a path. With no list API, it's a text field with the source names from
`paper.md`'s `sources:` as a dropdown prefix (`weather:` + path). *(My call; browsing files is a later feature.)*

## Constraints

- Lit + TypeScript strict, Vite, Bun tests, no new runtime dependencies. Native CSS (flexbox, container queries).
- Raw HTML in Markdown stays escaped; layout and box names are restricted to `[a-z0-9-]` and are escaped on output.
- Permissions model unchanged (`can-layout` / `can-edit`, inherited through `index.md` files).

## Left to the builder

- Element/class names for groups and boxes; how the parser reports errors internally.
- How the Studio talks to the iframe (same-origin; `postMessage` or direct DOM access), and how Wireframe/Selected
  modes are applied (a class on the iframe's document is likely enough).
- How to extract the Milkdown editor from `panel.ts` so both the panel editor and the Studio use it.
- Step ordering within each step, and any refactor of `renderPage` needed to keep the grid path untouched.
