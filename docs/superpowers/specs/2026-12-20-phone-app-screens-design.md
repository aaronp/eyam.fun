# App screens for the phone view

Follows on from `2026-12-20-phone-view-design.md`. That design is built (branch `updated`). In it, tapping an app framed
the full book page inside the phone.

## Intent

Today every phone "app" is the pop-up book squeezed into a phone screen, with the book's own controls. A game's
"← Back to the pop-up book" link turns the app into the book (Aaron's report). The phone should instead show **app
screens built for a phone**:
- a top bar to go back up a level, breadcrumbs, and a way to close
- swipe up to go home
- swipe from the left edge to go back

Every scene gets a sensible screen generated from the book's data. Any page can swap in its own content for a given
view, just as the games are web components served from other domains.

## Goals

- Opening an app shows a generated **app screen** for that place. Moving between places pushes and pops screens, like a
  phone app, and never shows the book.
- Each screen has one of two looks:
  - **page**: a phone-friendly scrolling page. This is the default.
  - **icons**: a launcher, a grid of app icons like a folder. The VeeCee could show its game, its welcome, and later a
    calendar, photos or a guest book, each of which is an app in its own right.
- **Overrides per page, per view.** A site file maps a page (a scene route or a site path) to its own view for `app`:
  - the icons look, optionally with extra apps
  - a web component, from any domain, loaded by module URL
  - a whole page, shown in a frame
- Ways out on every screen:
  - a back button, labelled with the parent's title, that goes up one level
  - a ✕ that closes the app
  - the home bar (tap or swipe up)
  - an edge swipe from the left that goes back
  - Escape (back)
  - the browser's Back button, which pops one screen

## Non-goals

- New content: no calendar, photos or guest book. They plug in as overrides once they exist.
- Changing the `<popup-book>` component or its schema. Overrides live in the example site, not in the manifest.
- Book-view overrides. The config is shaped to allow them later (`{ app?, book? }`), but only `app` is read.
- Deep links to a panel. Panels are screens with a history entry but no URL of their own.

## Anti-goals

- Screens that look like a copy of a real phone OS. Keep the site's own colours and fonts and generic controls.
- Writing anything twice. Screens come from the manifest, and the content isn't duplicated in the config.
- Breaking Book view, or the game pages (`miners/`, `veecee/`, `pump-track/`), which stay as they are for Book view.

## Approaches considered

1. **The phone draws app screens itself (chosen).** `main.ts` gives `<phone-home>` the validated book and the views
   config, and the phone keeps its own stack of screens. Games and element overrides are mounted directly, and page
   overrides use a frame.
   - Gains: it feels like an app (slide transitions, edge swipe), with no reload per screen and every way out in one
     place. Phone view can skip building the hidden book.
   - Costs: the root page needs the games' import map, and `phone-home.js` grows.
2. **Keep the frames, with an app renderer for `?view=app` pages.** Every screen reloads the page and the book bundle,
   and transitions are awkward.
3. **Build an app view into `<popup-book>` and its schema.** This changes the library, so it's only worth doing if other
   books need it.

Aaron picked 1. He added that apps can act like folders (the icons look) or like a mobile page, and that custom content
can be set per page and per view.

## Decided (by Aaron)

- The phone renders app screens itself (approach 1).
- Every place has a generated fallback screen, and any page can have custom content per view, including web components
  from other domains.
- An app screen can be a launcher of icons, or a mobile-friendly page with an app look and feel.

## Design (my calls, open to correction)

### Where things live

- **`examples/eyam/views.ts` (new):** the per-page views config. Its type, written here as TypeScript:
  ```ts
  type AppView =
    | { look: 'page' }                          // the default: generated page
    | { look: 'icons'; extra?: ExtraApp[] }     // launcher: the place's own items, then any extras
    | { element: string; module?: string; attrs?: Record<string, string>; title?: string } // a web component
    | { src: string; title?: string };          // a whole page, framed
  type ExtraApp = { id: string; label: string; glyph: string; colour: string; view: AppView };
  export const views: Record<string, { app?: AppView }>;
  ```
  - Keys are **slugs**. A scene is its route without the spread when it is reachable from more than one place;
    to keep it simple, the key is the **scene id** (`veecee`). A site page is its path (`miners/`).
  - Extra apps get slug `<parent slug>:<id>` (`veecee:calendar`). A colon can't be a site path here (`new URL` reads it
    as a scheme), so these never clash with pages. Configured slugs are looked up first. (My call, from the review.)
- **`main.ts`:** in Phone view, it does not build the book. It sets `phone.book = createBook(eyam)`,
  `phone.views = views`, and `phone.outline = toOutlineHtml(book)` (for the "Read as text" app).
- **`index.html`:** gains the nano import map from the game pages, so `<nano-host>` can mount on the root page, and
  loads `/nano-host.js`.
- **`public/phone-home.js`:** keeps the home screen and jiggle mode. The frame-per-app is replaced by the screen stack.
  If the file passes about 900 lines, the screens move to `public/phone-screens.js`; the builder decides.

### Seeded overrides

- `miners/`, `veecee/` and `pump-track/` become `{ element: 'nano-host', module: '/nano-host.js', attrs: { src, pod,
  attrs? } }`, copied from each game page, so the games mount directly in the phone.
- `veecee` (the scene) becomes `{ look: 'icons' }`, as the working example of a launcher. Its icons are its real
  items: Play Last Orders, About the Village Club. The "Back down the stairs" exit isn't shown, because back covers it.

### What a screen shows (generated)

Each screen has a **top bar**: ‹ parent title on the left (hidden on the first screen), the current title in the
middle, and ✕ on the right. When the stack is 4 or more deep (at 3 the trail would only repeat ‹ and the title), a one-line breadcrumb trail under the bar shows the full
path; tapping an earlier crumb pops back to it. The home bar sits over the bottom, as now.

The **page look** for a scene shows, in order:
1. A **front view** of the scene: its pieces' art placed left to right by `x`, standing on a baseline, with pieces
   further back (higher `depth`) drawn behind and slightly higher. It is not interactive. The builder may simplify this.
2. The title, summary and hint.
3. **Places here:** one row per hotspot, with a glyph, the hotspot's label and a ›. Each action maps as follows:
   - `enter` → push that scene's screen.
   - `panel` → push a panel screen.
   - `link` to a site page → push that page's view (its override, else a frame).
   - `link` to another site → open it in a new tab.
   - `spread` → **replace** the current screen with that spread's scene. Spreads are siblings, and the route
     (spread, then scenes) can record only one. (My call, from the review.)
   - `exit` and `home` → leave it out (back and ✕ cover them).
   - Hotspots on a scene's `controls` (if any) are listed the same way.
4. The body blocks (headings, paragraphs, lists, source links), rendered as on the text version.
5. On a spread's own screen (the first in a route), an **Other pages** section lists every other spread, in book order.
   Tapping one replaces the screen with that spread, the way turning the page would. This is the only way to reach
   spreads without a home icon, such as `boundary`. (My call, from the review.)

The **icons look** shows the same items (places, then any `extra` apps) as an icon grid, with the scene's title above.
Items without their own glyph take one by action type:

| Action | Glyph |
|---|---|
| enter | 🚪 |
| panel | 📜 |
| link | 🔗 |
| game or element | 🎮 |

Tile colours come from the scene's `paper` colour, darkened.

**Panels:**
- A `text` panel is a page of its blocks.
- An `element` panel mounts its tag with its attributes, for example the gazette.

**"Read as text"** (`#text`) is a page of the outline HTML.

### Navigation and the URL

- **The stack.** The stack is a list of screens. The URL records it, so links, reloads and Back all work:
  - Scenes use the hash route, `#/church-street/veecee` (the spread, then each scene entered).
  - A top screen that isn't a scene adds `&open=<slug>`. For example, the VeeCee game opened from the VeeCee is
    `?view=phone&open=veecee/#/church-street/veecee`.
  - Panels add a history entry carrying `{ panel: id }` in `history.state`, with the URL unchanged.
- **Push and pop.**
  - A push calls `pushState`, and back calls `history.back()`. Every pop goes through `popstate`, so the browser's Back
    and the on-screen back behave the same way.
  - ✕ and the home bar close the app with `history.go(-n)`, where n is the depth the app pushed. When the app was opened
    by a link (nothing pushed), they use `pushState` with the home URL.
- **Opening a deep link, or a home icon that names a deep place**, builds the whole stack and gives **every level its
  own history entry**. On the home screen, opening "The Miners Arms" (`#/village/miners-arms`) pushes `#/village`, then
  `#/village/miners-arms`.
  - The browser's Back and the on-screen ‹ therefore always agree, and ✕ goes back by exactly the stack depth.
  - When the page loads straight onto a deep URL (nothing pushed yet), it first replaces the entry with the home URL,
    then pushes each level.
  - (My call, from the review: the other options made Back and ‹ disagree.)
- **Checking the URL.** `?open=` must pass `siteUrl` or be a configured slug. A hash that doesn't decode closes the app
  and logs the reason.
- **Animations.** A push slides the new screen in from the right and a pop slides it out. With reduced motion, screens
  swap instantly.
  - The **edge swipe** starts within 20px of the left edge, and dragging past 35% of the width goes back.
  - Opening and closing the app keeps the existing zoom from and to the icon.

### Kept from the first design

The `view` parameter, the switch, jiggle mode, folders and the home-screen layout are unchanged. `?view=app` and
framing remain for `{ src }` overrides and as a fallback.

## Left to the builder

- Normalising hrefs like `./veecee/` to `veecee/`.
- Loading `nano-host` only when a game opens, so Book view never fetches from the games' domain. (Then index.html needs
  only the import map.)
- `controls` doesn't exist in the schema: ignore that line.

- How the front view is drawn.
- Glyph and colour details.
- Transition timing.
- Whether the screens move into their own file.
- How `<nano-host>` and other element overrides are styled to fit a phone-sized screen.
