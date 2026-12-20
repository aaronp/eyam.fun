# Phone View Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a phone home-screen view to the Eyam example site. The site's destinations are app icons that open inside
the phone, can be rearranged in jiggle mode, and are saved per browser. The view is chosen with `?view=book|phone`.

**Architecture:** Three plain scripts in `examples/eyam/public/`, served from the site root like `site-nav.js`:
- `view.js`: a classic, blocking script that decides the view before first paint and sets `data-view` on `<html>`.
- `phone-layout.js`: pure layout functions, with no DOM.
- `phone-home.js`: the `<phone-home>` element.

`site-nav.js` exports the shared `LINKS`, gains the Book / Phone switch, and keeps `?view` on links. Apps open in an
`<iframe>` with `?view=app`.

**Tech Stack:** Vanilla JS custom elements, CSS scroll-snap, pointer events, `localStorage`, vitest + happy-dom.

**Spec:** `docs/superpowers/specs/2026-12-20-phone-view-design.md`

## Global Constraints

- No new dependencies. No changes to `popup-diorama/src/` (the component) or its schema.
- Nothing that copies a real phone OS: no Apple branding, icons or wallpapers. Use the site theme colours (`#1f2a25`
  table, `#e8b04a` accent, `#f3ead7` ink, `#34413a` lines) and its fonts (Fraunces, Figtree).
- `view` values: `book`, `phone`, `app`. Missing or unknown → `phone` if `innerWidth < 700`, else `book`. Never stored.
  A page inside a frame (`window.self !== window.top`) is always `app`.
- Layout key: `localStorage['eyam.phone.layout']`. A page holds at most 24 items (4×6), the dock at most 4.
- Long press is 500ms with no movement past about 8px. An edge hold of 600ms changes page.
- `prefers-reduced-motion`: no wobble and no zoom (outline and instant show instead).
- Book view must look and behave exactly as today when `view=book`.

## Review Focus

1. **Stored layout is corrupt or from an older `LINKS`** (bad JSON, unknown ids, a missing app, duplicates). Expect the
   default layout or a reconciled one, never a crash or a lost app. → Task 2 tests.
2. **The dock or a page is full when something is dropped** (a 5th dock item, a 25th page item). Expect the dropped item
   to overflow onto the next page rather than vanish. → Task 2 tests.
3. **A link that already has a query or a hash** (`../#/sports-field`, `pump-track/?x=1`, an external `https://…`).
   Expect `view` to be added once, the hash kept, and external links left alone. → Task 1 tests.
4. **A deep link while in Phone view** (`?view=phone#/st-lawrences`, `?view=phone&open=miners/`, and browser Back after
   opening an app). Expect the app to open, and Back to return to the home screen. → Task 4 manual checks.
5. **A drag that never ends normally** (`pointercancel`, the finger leaving the window). Expect the icon to go back to
   its slot and the layout to stay unchanged. → Task 5 manual check.

---

### Task 1: View selection and keeping `?view` on links

**Files:**
- Create: `popup-diorama/examples/eyam/public/view.js`
- Modify: `popup-diorama/tsconfig.json` (add `"allowJs": true`, so tests can import the public scripts)
- Modify: `popup-diorama/examples/eyam/index.html`, `miners/index.html`, `veecee/index.html`, `pump-track/index.html`
  (add `<script src="/view.js"></script>` in `<head>`, before any other script, not `type="module"`)
- Test: `popup-diorama/test/view.test.ts`

**Interfaces:**
- Produces, on `globalThis.eyamView`:
  - `viewFor(search: string, width: number, framed: boolean): 'book'|'phone'|'app'`
  - `withView(href: string, base: string, view: string): string`. Returns an absolute URL with `view` set when `href`
    is same-origin as `base` and has no `view` already, and `href` unchanged otherwise.
  - `current: 'book'|'phone'|'app'`
- Side effect: `document.documentElement.dataset.view = current`.

- [ ] **Step 1: Write the failing tests** in `test/view.test.ts`. Import with `await import('../examples/eyam/public/view.js')`
  and read `globalThis.eyamView`.
  - `viewFor('?view=book', 400, false) === 'book'`
  - `viewFor('?view=phone', 1400, false) === 'phone'`
  - `viewFor('', 699, false) === 'phone'`
  - `viewFor('', 700, false) === 'book'`
  - `viewFor('?view=nonsense', 1400, false) === 'book'`
  - `viewFor('?view=phone', 400, true) === 'app'`
  - `withView('../#/sports-field', 'http://x/pump-track/?view=phone', 'phone') === 'http://x/?view=phone#/sports-field'`
  - `withView('pump-track/?a=1', 'http://x/', 'app') === 'http://x/pump-track/?a=1&view=app'`
  - `withView('/?view=book', 'http://x/', 'phone') === 'http://x/?view=book'` (an explicit `view` wins)
  - `withView('https://other.org/p', 'http://x/', 'phone') === 'https://other.org/p'`
  - after the import, `document.documentElement.dataset.view` is one of the three values

- [ ] **Step 2: Run** `cd popup-diorama && npx vitest run test/view.test.ts`. Expected: FAIL, because the module isn't found.

- [ ] **Step 3: Implement `view.js`** as a classic script with no `export`, assigning `globalThis.eyamView`. It uses
  `URL`/`URLSearchParams` and sets `dataset.view` from `viewFor(location.search, innerWidth, self !== top)`.

- [ ] **Step 4: Run** the tests, then `npm run typecheck`. Expected: PASS, with no type errors.

- [ ] **Step 5: Commit** `feat(eyam): pick the view from ?view or screen width`

### Task 2: Pure layout functions

**Files:**
- Create: `popup-diorama/examples/eyam/public/phone-layout.js` (ES module)
- Test: `popup-diorama/test/phone-layout.test.ts`

**Interfaces:**
- Types (JSDoc): `Item = string | { folder: string, apps: string[] }`; `Layout = { pages: Item[][], dock: Item[] }`;
  `Slot = { where: 'dock' } | { where: 'page', page: number }` plus `index: number`.
- Produces (all return a **new** Layout and never mutate their input):
  - `PAGE_SIZE = 24`, `DOCK_SIZE = 4`
  - `defaultLayout(ids: string[]): Layout`: the first 4 ids go in the dock and the rest fill pages in order.
  - `reconcile(layout: unknown, ids: string[]): Layout`: returns the default if the shape is invalid. It drops unknown
    and duplicate ids, removes empty folders, unwraps one-app folders, and appends missing ids to the last page.
  - `move(layout, from: Slot, to: Slot): Layout`: moves an item to `to`, removing it from `from` first. If the target
    is full, the last item there overflows to the start of the next page, creating one if needed.
  - `group(layout, from: Slot, onto: Slot): Layout`: drops an item on another. App on app makes
    `{folder:'Folder', apps:[onto, from]}` at `onto`'s position. App on folder appends to it. A folder can't be dropped
    onto anything, so the layout comes back unchanged.
  - `ungroup(layout, folderAt: Slot, appId: string, to: Slot): Layout`: takes one app out of a folder. A folder left
    with one app becomes that app.
  - `renameFolder(layout, at: Slot, name: string): Layout` (an empty name becomes `'Folder'`)
  - `prune(layout): Layout`: removes empty pages but always keeps at least one.
  - `load(storage: Storage, ids: string[]): Layout`: parses with `reconcile`, uses `console.warn` and the default on bad
    JSON.
  - `save(storage: Storage, layout: Layout): void`

- [ ] **Step 1: Write failing tests**, using `ids = ['a','b','c','d','e','f']`:
  - `defaultLayout(ids)` → `{dock:['a','b','c','d'], pages:[['e','f']]}`
  - `reconcile({dock:['a','zz','a'], pages:[[{folder:'F',apps:['b']}]]}, ids)` →
    `{dock:['a'], pages:[['b','c','d','e','f']]}`
  - `reconcile('junk', ids)` equals `defaultLayout(ids)`
  - `move` from the dock to page 0 at index 0 → the app is first on page 0 and the dock has 3 items
  - `move` into a full dock → the dock still has 4 items and the displaced item is at the start of page 0
  - `move` onto a full page (24 items) → the overflow goes to a new page 1
  - `group` e onto f → `pages[0][0]` deep-equals `{folder:'Folder', apps:['f','e']}`, and the input layout is unchanged
  - `ungroup` of the last-but-one app → the folder becomes a plain id
  - `prune({dock:[], pages:[[],['a'],[]]})` → `pages: [['a']]`; `prune({dock:['a'], pages:[[]]})` keeps `[[]]`
  - `load` with storage holding `'{'` → the default layout, and `console.warn` was called (spy)
  - `save` then `load` round-trips

- [ ] **Step 2: Run** `npx vitest run test/phone-layout.test.ts`. Expected: FAIL.

- [ ] **Step 3: Implement** in `phone-layout.js`. Use `structuredClone` on entry for immutability.

- [ ] **Step 4: Run** the tests and `npm run typecheck`. Expected: PASS.

- [ ] **Step 5: Commit** `feat(eyam): phone layout model`

### Task 3: Shared LINKS, view switch, embedded mode in `site-nav.js`

**Files:**
- Modify: `popup-diorama/examples/eyam/public/site-nav.js`

**Interfaces:**
- Consumes: `globalThis.eyamView` (Task 1).
- Produces: `export const LINKS: [label, href, glyph, colour][]`. Every existing entry keeps its label and href, and
  gains an emoji glyph and a tile colour. An app's id is its href.

- [ ] **Step 1:** Export `LINKS`, add the glyph and colour to each entry, and keep the menu rendering only
  `[label, href]`.
- [ ] **Step 2:** When `eyamView.current === 'app'`, `connectedCallback` adds a style
  `site-nav{display:none}` and returns. It still installs the link handler from Step 3.
- [ ] **Step 3:** Add one capture-phase `click` listener on `document`, installed once at module load. For an `<a>`
  that is same-origin and has no `target` or `download`:
  - If the current URL has `view` and the link doesn't, and the link isn't hash-only on the same page, set
    `a.href = eyamView.withView(a.getAttribute('href'), location.href, current)`. Don't call `preventDefault`.
  - If `current === 'phone'` and there is a `phone-home` element, call `preventDefault` and
    `document.querySelector('phone-home').open(idFor(a))`. `idFor` maps the link back to a `LINKS` href, or to its
    `#/…` hash for scenes without an icon. Do this for every destination link, so menu links open inside the phone.
    The `.home` "Eyam" link calls `.close()` instead.
- [ ] **Step 4:** Add the switch, two buttons ("Book" and "Phone") inside a `role="group"` with
  `aria-label="View"`, placed before the ☰ button. The current one has `aria-pressed="true"`. Clicking one sets
  `location.href` to the current URL with `view` set. On a page without `<phone-home>` (the game pages), Phone goes
  to the site root with `?view=phone&open=<this page's path relative to the root>`.
- [ ] **Step 5:** On a page without `<phone-home>` that loads with `view=phone`, use `location.replace` to send it to
  the root, the same way as the switch in Step 4.
- [ ] **Step 6: Verify** with `npm test` (still green) and `make dev`. Then check by hand at `/`, `/?view=book` and
  `/pump-track/?view=book`: the switch shows, the "← Back to the pop-up book" link keeps `view=book`, and the menu
  still works.
- [ ] **Step 7: Commit** `feat(eyam): view switch and shared LINKS in site-nav`

### Task 4: `<phone-home>`: home screen, opening apps, URL sync

**Files:**
- Create: `popup-diorama/examples/eyam/public/phone-home.js`
- Modify: `popup-diorama/examples/eyam/index.html`. Add `<phone-home></phone-home>` after `<site-nav>`, load
  `/phone-home.js` as a module, and add CSS:
  - `[data-view=phone] main, [data-view=phone] footer {display:none}`
  - `phone-home {display:none}`, and `[data-view=phone] phone-home {display:block}`
  - `[data-view=app] footer {display:none}`

**Interfaces:**
- Consumes: `LINKS` (Task 3), and `load`, `save`, `reconcile`, `prune` (Task 2).
- Produces: the element's methods `open(id: string): void` and `close(): void`. `id` is a `LINKS` href or any
  `#/…` / `#text` hash or site path.

- [ ] **Step 1: Render.** Use a shadow root. Narrow screens (<700px) fill the viewport below the header. Wider screens
  get a frame of about 390×844 with rounded corners, scaled with `transform: scale(min(1, (100vh - header)/844))` and
  centred. Inside it:
  - a status bar with an `HH:MM` clock, updated each minute
  - pages as a horizontal `scroll-snap-type: x mandatory` row, each page a 4×6 grid
  - page dots, with the current one updated on `scroll`
  - a dock
  - a wallpaper gradient from the theme colours

  Each app is an `<a href>` with the glyph on a rounded tile of its colour and the label underneath. Each folder is a
  `<button>` showing up to 9 mini glyphs.
- [ ] **Step 2: Open and close.**
  - `open(id)` builds the frame URL: `'./?view=app' + id` for hashes, and `new URL(id, root)` plus `view=app` for
    paths.
  - It shows an app layer containing the iframe, with the zoom animating from the tapped icon's rect (or from the
    centre when there is none).
  - It pushes a history entry: the hash itself for hashes, or `?view=phone&open=<path>` for paths.
  - `close()` reverses the zoom and pushes a clean `?view=…` URL.
  - The home bar is a `<button aria-label="Home">` at the bottom. A tap, or an upward drag of more than 40px, calls
    `close()`.
  - Escape closes the app. Focus moves into the layer when it opens and back to the icon when it closes.
- [ ] **Step 3: URL sync.** `#sync()` runs on connect, `popstate` and `hashchange`. An `open` param or a hash starting
  with `#/` or equal to `#text` → show that app without pushing a new entry. Anything else → hide the app layer.
- [ ] **Step 4: Tapping folders.** Tapping a folder opens a panel over the home screen with its name and its apps
  (tap an app to open it). Tapping outside the panel, or Escape, closes it.
- [ ] **Step 5: Verify by hand** (`make dev`, with a narrow devtools viewport and a wide one):
  - `/` on a narrow viewport shows the phone, and on a wide one shows the book.
  - `/?view=phone` on a wide viewport shows the phone in its frame.
  - Tapping Church zooms it open and the book appears inside, with no header.
  - Back returns to the home screen.
  - `/?view=phone#/st-lawrences` opens the church on load.
  - `/?view=phone&open=miners/` opens the Miners game.
  - A link followed inside an app (a game's "← Back") stays inside the phone with no header.
  - `/?view=book` behaves exactly as before.
- [ ] **Step 6: Commit** `feat(eyam): phone home screen that opens apps inside the phone`

### Task 5: Jiggle mode, drag, folders, keyboard

**Files:**
- Modify: `popup-diorama/examples/eyam/public/phone-home.js`

**Interfaces:**
- Consumes: `move`, `group`, `ungroup`, `renameFolder`, `prune`, `defaultLayout`, `save` (Task 2).

- [ ] **Step 1: Enter and leave.**
  - A 500ms `pointerdown` hold with under 8px of movement enters jiggle mode, as does an "Edit" button in the status
    bar.
  - Entering it suppresses the tap that would open the app.
  - In jiggle mode the status bar shows "Done" and "Reset layout". Reset calls `confirm()` and then restores
    `defaultLayout`.
  - "Done", or a tap on empty wallpaper, leaves jiggle mode and runs `prune` and then `save`.
  - Wobble is a CSS `@keyframes` rotation of ±2°. Under `prefers-reduced-motion` it is a 2px accent outline instead.
- [ ] **Step 2: Drag.**
  - Use `setPointerCapture`. Lift a fixed-position copy of the icon that follows the pointer.
  - On each move, hit-test the slot under the pointer. Within the middle 50% of an icon, highlight it as a group
    target. Otherwise, preview an insert at that index (re-render with a placeholder).
  - Holding within 24px of the left or right edge for 600ms scrolls to the previous or next page. Past the last page,
    it adds an empty page first.
  - On drop, call `group` or `move`, then save and re-render.
  - On `pointercancel`, when capture is lost, or on Escape mid-drag, restore the original layout without saving.
- [ ] **Step 3: Folder panel in jiggle mode.** The folder name becomes an `<input>` that calls `renameFolder` on
  change. Dragging an app outside the panel closes it and continues the drag. On drop, call `ungroup`.
- [ ] **Step 4: Keyboard.** In jiggle mode, arrow keys on a focused icon call `move` one slot left, right, up or down,
  then keep focus on the icon. Grouping is by drag only (the spec asks only for moving and renaming by keyboard).
- [ ] **Step 5: Verify by hand** on a touch-emulating narrow viewport and with the mouse on a wide one:
  - A long press starts the jiggle, and a quick tap still opens the app.
  - Reordering works.
  - Dropping app on app makes "Folder", and renaming it sticks after a reload.
  - Dragging out of a folder with two apps dissolves it.
  - Dragging to the edge moves to the next page and creates a new one.
  - Dropping into a full dock overflows onto a page.
  - Esc mid-drag, or pointercancel (devtools → toggle touch mid-drag), restores the layout.
  - Reset brings back the default.
  - With reduced motion on, icons get an outline and don't wobble.
- [ ] **Step 6:** Run `npm test && npm run typecheck && npm run build:example`. Expected: all pass. The build must
  copy `view.js`, `phone-layout.js` and `phone-home.js` into `dist-example/`.
- [ ] **Step 7: Commit** `feat(eyam): jiggle mode to rearrange and group apps`
