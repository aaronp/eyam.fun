# Phone App Screens Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the framed book inside the phone with generated app screens, in two looks (page and icons), with a
stack of screens that is kept in the URL and browser history. Per-page overrides come from `views.ts`.

**Architecture:**
- `main.ts` hands `<phone-home>` a `site` object: the book, the views, the outline, and a route decoder.
- Pure navigation logic lives in `public/phone-nav.js` (unit-tested).
- Screen DOM is built in `public/phone-screens.js` (unit-tested with happy-dom).
- `public/phone-home.js` swaps its iframe app layer for a stack of screens, with a top bar, history, transitions and an
  edge swipe.

**Tech Stack:** Vanilla JS custom elements, the popup-diorama `Book` API, vitest + happy-dom, Playwright (scratchpad)
for browser checks.

**Spec:** `docs/superpowers/specs/2026-12-20-phone-app-screens-design.md` (builds on
`2026-12-20-phone-view-design.md`)

## Global Constraints

- No changes to `popup-diorama/src/`. No new dependencies.
- Site colours and fonts only, with generic controls: nothing copied from a real phone OS.
- `?open=` must pass `eyamView.siteUrl` or be a configured slug. Extra-app slugs are `<parent>:<id>`.
- Every pushed screen is one history entry, so on-screen ‹ is always `history.back()` and ✕ is `history.go(-depth)`.
- Reduced motion: no slides and no zoom.
- Book view and the game pages behave exactly as before. Book view never fetches `nano-host` or the games' modules.

## Review Focus

1. **A hash that doesn't decode, or an `?open=` that is unknown or off-site.** Expect the app to close and log a
   warning, with no exception. → Task 2 tests.
2. **Reloading in the middle of a stack** (`?view=phone#/church-street/veecee`, then reload, then Back twice). Expect
   VeeCee › Church Street › home, never the book. → Task 4 browser check.
3. **A scene whose only hotspots are `exit` or `home`.** Expect the page look with no "Places here" section, and an
   icons look that shows an empty-state line. → Task 3 tests.
4. **An element override whose module fails to load** (offline, or a 404 from the games' domain). Expect an error
   message on the screen, with the top bar still working. → Task 5 browser check.
5. **Rapid taps or double Back during a slide.** Expect the stack and the URL to stay in step, with no orphaned
   screens. → Task 4 browser check.

---

### Task 1: Views config and wiring the site into the phone

**Files:**
- Create: `popup-diorama/examples/eyam/views.ts`
- Modify: `popup-diorama/examples/eyam/main.ts` (in Phone view, skip `book.manifest`, set `phone.site`)
- Modify: `popup-diorama/examples/eyam/index.html` (add the nano `<script type="importmap">` from `miners/index.html`
  to `<head>`, before any module script)
- Test: `popup-diorama/test/views.test.ts`

**Interfaces:**
- Produces: `export const views: Record<string, { app?: AppView }>`, with the `AppView` and `ExtraApp` types exactly as
  in the spec. They are exported as TS types.
- Produces: `phoneHome.site = { book: Book, views, outline: string, decode: (route: string) => RouteResult }`. It is
  set in `main.ts` only when `dataset.view === 'phone'`. Built with `createBook(eyam)`, `toOutlineHtml(book)`, and
  `decodeRoute(book, r)` from `../../src/index`.
- Seeds:
  - `miners/`: `{ element: 'nano-host', module: '/nano-host.js', attrs: { src: 'https://aaronp.github.io/last-orders/nano.json', pod: 'game', attrs: '{"pub":"miners"}' }, title: 'Miners game' }`
  - `veecee/` and `pump-track/`: the same shape, with `src`, `pod` and `attrs` copied from their `index.html`.
  - `veecee`: `{ app: { look: 'icons' } }`

- [ ] **Step 1: Write failing tests** in `test/views.test.ts`:
  - Every key either is a scene id in `eyam.scenes` (`createBook(eyam).hasScene(k)`), or ends in `/` and a folder
    `examples/eyam/<k>index.html` exists (`fs.existsSync`).
  - Each element view whose key ends in `/` has `attrs.src` equal to the `src` attribute of the `<nano-host>` in that
    page's `index.html` (regex), and the same for `pod`.
  - `views.veecee.app` deep-equals `{ look: 'icons' }`.
- [ ] **Step 2: Run** `cd popup-diorama && npx vitest run test/views.test.ts`. Expected: FAIL (module not found).
- [ ] **Step 3: Implement** `views.ts`, the `main.ts` wiring and the `index.html` import map.
- [ ] **Step 4: Run** `npx vitest run && npm run typecheck`. Expected: all pass.
- [ ] **Step 5: Commit** `feat(eyam): views config, handed to the phone`

### Task 2: Pure navigation model

**Files:**
- Create: `popup-diorama/examples/eyam/public/phone-nav.js`
- Test: `popup-diorama/test/phone-nav.test.ts`

**Interfaces** (`site` as in Task 1; `root` is a URL string):
- `Screen = { type: 'scene', id: string, route: string } | { type: 'slug', slug: string } | { type: 'panel', id: string } | { type: 'outline' }`
  - `route` is that scene's full route, e.g. `/church-street/veecee`.
- `slugOf(href: string, root: string): string | null`. Returns a site path relative to root (`./veecee/` → `veecee/`),
  or a scene route (`#/x/y`). It returns `null` for another site.
- `stackFromUrl(site, url: string, root: string): { ok: true, screens: Screen[] } | { ok: false, reason: string }`
  - The hash `#/s/a/b` gives three scene screens: `s`, `a`, `b`. `#text` gives `[{type:'outline'}]`.
  - `open=<slug>` adds a slug screen on top, accepted only if `site.views[slug]` exists or `siteUrl(slug, root)` is
    non-null. A colon slug must exist in some `views[parent].app.extra` with that id.
  - With no hash and no `open`, the result is `{ ok: true, screens: [] }`.
- `urlFor(root: string, screens: Screen[]): string`. Returns `?view=phone`, plus `#<route of the last scene>` and
  `&open=<slug>` when the top is a slug. Panel and outline screens add nothing beyond the screens below them.
  `#text` stands for the outline.
- `itemsFor(site, screen: Screen & {type:'scene'}): Item[]`, where
  `Item = { label, glyph, colour?, to: Screen | { href: string } , mode: 'push' | 'replace' | 'external' }`.
  - Hotspots come from every piece, in piece order:
    - `enter` → push a scene with route `<current route>/<scene>`.
    - `panel` → push a panel screen.
    - `link` → if `slugOf` gives a site path, push a slug screen; if `newTab` is set or the link goes to another site,
      the mode is external.
    - `spread` → replace with a scene of route `/<spread>`.
    - `exit` and `home` are skipped.
  - Glyphs are 🚪 📜 🔗 🎮 (🎮 when the slug's view is an element).
- `otherSpreads(site, spreadId: string): Item[]`. Lists the other spreads in book order, as replace items, each
  labelled with its scene's title.
- `appViewFor(site, slug: string): AppView`. Returns `views[slug]?.app ?? { look: 'page' }`. Colon slugs resolve to the
  extra app's `view`.
- `titleOf(site, screen): string`

- [ ] **Step 1: Write failing tests.** Build `site` from the real eyam manifest (as in Task 1) with root `http://x/`:
  - `slugOf('./veecee/', 'http://x/') === 'veecee/'`, `slugOf('https://o.org/', 'http://x/') === null`
  - `stackFromUrl(site, 'http://x/?view=phone#/church-street/veecee', root)` gives the scenes `church-street` (route
    `/church-street`) and `veecee` (route `/church-street/veecee`).
  - `...#/church-street/veecee` plus `&open=veecee/` adds `{type:'slug', slug:'veecee/'}` on top.
  - `#/nope` gives `ok: false`. `open=javascript:alert(1)//` and `open=https://e.com/` give `ok: false`.
  - `open=veecee:calendar` gives `ok: false`, because no such extra exists.
  - `#text` gives `[{type:'outline'}]`.
  - `urlFor` round-trips each of the ok cases above through `stackFromUrl`.
  - `itemsFor(site, veeceeScreen)` gives labels `['About the Village Club', 'Play Last Orders at the VeeCee']`.
    - The first is `{to:{type:'panel', id:'village-club'}, mode:'push', glyph:'📜'}`.
    - The second is `{to:{type:'slug', slug:'veecee/'}, mode:'push', glyph:'🎮'}`.
    - There is no item for the stairs (an exit).
  - `otherSpreads(site, 'village')` has 7 items, the first with route `/st-lawrences` and mode `replace`.
  - `appViewFor(site, 'veecee').look === 'icons'`, and `appViewFor(site, 'museum')` deep-equals `{look:'page'}`.
- [ ] **Step 2: Run** `npx vitest run test/phone-nav.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement** `phone-nav.js`. It reads `globalThis.eyamView.siteUrl`; tests import `view.js` first, as
  `view.test.ts` does.
- [ ] **Step 4: Run** `npx vitest run && npm run typecheck`. Expected: PASS.
- [ ] **Step 5: Commit** `feat(eyam): phone navigation model`

### Task 3: Screen rendering

**Files:**
- Create: `popup-diorama/examples/eyam/public/phone-screens.js`
- Test: `popup-diorama/test/phone-screens.test.ts` (happy-dom)

**Interfaces:**
- Consumes: `itemsFor`, `otherSpreads`, `appViewFor`, `titleOf` (Task 2).
- Produces: `renderScreen(site, screen, { onItem: (item) => void, root: string }): HTMLElement`. It returns the screen
  body only; the top bar belongs to Task 4. It gives:
  - A scene with the **page** look: an `.front` front view (absolute-positioned `<div>`s holding each piece's art, an
    SVG string or an `<img>`), the `<h1>` title, the summary, the hint in `.hint`, a "Places here" `<ul class=places>`
    of `<button>` rows, the body blocks, and "Other pages" when `screen.route` has a single segment.
  - A scene with the **icons** look: `<h1>`, then a `.grid` of `<button class=icon>` (a tile and a label) for its items
    plus any extras. With no items, it shows `<p class=empty>Nothing here yet.</p>`.
  - A **panel**: a text panel renders its blocks; an element panel creates `document.createElement(tag)` with its
    attributes.
  - An **outline**: `site.outline` as `innerHTML`. It is trusted, because it is our build output.
  - A **slug with an element view**: `await import(view.module)` if there is a module, then `customElements.whenDefined`,
    then create the element with `attrs`. If the import fails, show `<p class=error>Couldn't load this app: <message></p>`.
  - A **slug with a `src` view, or a site path with no view**: an `<iframe>` of `siteUrl` with `view=app`.
- Body blocks: `heading` → `<h2>`, `paragraph` → `<p>`, `list` → `<ul>`, `links` → `<ul class=links>` of `<a>`
  (external links get `target=_blank rel=noopener`). Use `textContent` for all manifest text, never `innerHTML`, except
  for SVG art and the outline.

- [ ] **Step 1: Write failing tests:**
  - The page look for `museum`: an `h1` with its title, `.places button` labels equal to `itemsFor` labels, and body
    paragraphs present.
  - The icons look for `veecee`: 2 `.icon` buttons and no `.places`.
  - A scene whose items are all exit or home: build a tiny manifest with `createBook` that has one such scene. The page
    look has no `.places`, and the icons look has `.empty`.
  - Clicking the first `.places button` calls `onItem` with that item.
  - A panel `village-club` renders its paragraph text.
  - A slug view `{ element: 'x-missing', module: '/nope.js' }` resolves to an element containing `.error`.
  - `<script>` in a paragraph's text shows as text: it is a text node and `querySelector('script')` is null.
- [ ] **Step 2: Run** `npx vitest run test/phone-screens.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement** `phone-screens.js`. `renderScreen` is async because of the element import. Styles are an
  exported `SCREEN_STYLE` string that the phone adds to its shadow root.
- [ ] **Step 4: Run** `npx vitest run && npm run typecheck`. Expected: PASS.
- [ ] **Step 5: Commit** `feat(eyam): generated app screens (page and icons looks)`

### Task 4: The stack in `<phone-home>`: top bar, history, transitions, edge swipe

**Files:**
- Modify: `popup-diorama/examples/eyam/public/phone-home.js`

**Interfaces:**
- Consumes: `stackFromUrl`, `urlFor`, `titleOf` (Task 2), and `renderScreen` and `SCREEN_STYLE` (Task 3).
- Changes: `open(id, from)` and `close()` keep their signatures. `open` takes a LINKS href or a slug.

- [ ] **Step 1:** Replace the iframe app layer with a `.app` that holds:
  - a top bar: a ‹ button (text is the parent's title, hidden at depth 1), an `<h1>` title, and a ✕ button
  - a `.crumbs` row, shown only at depth 3 or more, with buttons for the earlier screens
  - a `.stage` where screens are stacked
  - the existing home bar
- [ ] **Step 2: History.** The stack of screens lives in memory as `#stack`. Every entry pushed by the phone carries
  `history.state = { phone: depth }`.
  - `open(id)` resolves a stack with `stackFromUrl(site, urlFor(root, …))`, pushes one entry per level (each
    `urlFor(root, stack.slice(0, i+1))`), then renders.
  - Loading straight onto a deep URL first runs `replaceState(home URL)`, then pushes each level.
  - Pushing a screen from an item uses `pushState`. A replace item uses `replaceState`.
  - ‹ and Escape call `history.back()`. A crumb calls `history.go(-(depth - i - 1))`. ✕ and the home bar call
    `history.go(-depth)`.
  - `popstate` runs `#sync()`. It rebuilds the target stack from the URL, plus a panel from `history.state.panel`, then
    animates the difference: a slide in if the stack got deeper, a slide out if shallower, a crossfade on replace.
- [ ] **Step 3: Transitions and edge swipe.**
  - Slides use the Web Animations API on the two screens' `translate`, over about 280ms. With reduced motion they are
    instant.
  - While a transition runs, further navigation queues behind it. Keep a `#busy` promise and chain onto it.
  - The edge swipe is a `pointerdown` within 20px of the stage's left edge. The screen follows the finger. Releasing
    past 35% of the width calls `history.back()`; otherwise the screen springs back.
  - Keep the existing zoom-from-icon on open and close.
- [ ] **Step 4:** Remove the iframe-specific code (`appSrc`, frame `load` and Escape wiring). `#setInert` stays.
- [ ] **Step 5: Browser check** (scratchpad Playwright, as before, against `npx vite examples/eyam --port 5199`).
  Expected:
  - Tap The Institute (`#/church-street`), tap "Up to the VeeCee", tap "Play Last Orders": three screens; the bar says
    "‹ The VeeCee"; the crumbs show.
  - Back ×3 → home. Forward ×1 → Church Street.
  - Reload on `?view=phone#/church-street/veecee`, then Back → Church Street, Back → home.
  - "The Miners Arms" home icon gives "‹ Eyam" at depth 2.
  - ✕ from depth 3 → home, and the URL is `?view=phone`.
  - The edge swipe goes back.
  - Three rapid ‹ taps during a slide end at home, with the stack and URL agreeing.
  - Escape goes back.
  - No `iframe` exists for a scene screen.
  - `?view=book` is unchanged.
- [ ] **Step 6:** Run `npx vitest run && npm run typecheck`, then **commit** `feat(eyam): app screens stack in the
  phone`.

### Task 5: Overrides in place: games, the VeeCee launcher, framed pages

**Files:**
- Modify: `popup-diorama/examples/eyam/public/phone-home.js` and `phone-screens.js` only if the checks below need it
- Modify: `popup-diorama/examples/eyam/public/site-nav.js`. A Phone-view redirect from a game page uses the game's
  slug; this already works through `?open=`, so just confirm it.

- [ ] **Step 1: Browser check:**
  - The Miners game icon opens a screen containing `nano-host` and no `iframe`, and the game loads its canvas.
  - The VeeCee scene shows the icons look with 2 icons. Its Play icon pushes the game, and ‹ returns to the VeeCee.
  - Block `aaronp.github.io` (`page.route`) and open the game: `.error` shows and ✕ still works.
  - A `{ src }` override, added in the test by setting `site.views` at runtime, renders an iframe with `view=app`.
  - In Book view, no request goes to `nano-host.js` or `aaronp.github.io`.
  - The miners page in Book view still works.
- [ ] **Step 2:** Fix whatever the checks find, using a failing check before each fix.
- [ ] **Step 3:** Run `npx vitest run && npm run typecheck && npm run build:example`. Expected: PASS, with
  `dist-example/` containing `phone-nav.js` and `phone-screens.js`.
- [ ] **Step 4: Commit** `feat(eyam): games and launchers as phone apps`
