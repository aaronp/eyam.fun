# popup-diorama

A portable `<popup-book>` web component for exploring a place as a pop-up book. Paper scenes fold up from the page, you can tilt and turn the book, pages turn with the pieces folded flat on them, and clickable spots carry you *into* new scenes (a door into a church, a wardrobe into a forest), open text, or open panels with their own look and feel (a broadsheet or a tabloid).

A whole site is **one data file** (the manifest), checked against a documented schema. The animation and navigation logic is pure and unit-tested; the component is plain DOM with no framework, so it works in any page, React app or Svelte app.

```
examples/eyam/     Eyam, a model village: a complete example site
src/schema.ts      the manifest schema (TypeBox), every field documented
src/book.ts        createBook(): validate, fill defaults, check references, index
src/core/          pure logic: navigation, routes, camera, light, layers, timeline, particles
src/controller.ts  runs animation plans with an injected scheduler
src/dom/           the <popup-book> element and its stylesheet
src/outline.ts     the book's words as plain HTML, for search engines and a text version
```

## Quick start

```html
<script type="module" src="/popup-diorama.js"></script>
<popup-book id="book" routing="hash"></popup-book>
<script type="module">
  document.getElementById('book').manifest = {
    title: 'My village',
    spreads: ['village'],
    theme: { table: '#1f2a25', cover: '#3f2a1e', ink: '#f3ead7', muted: '#b9c2b4', accent: '#e8b04a',
             panel: '#fbf6ea', panelInk: '#2a2530', fontDisplay: 'Georgia, serif', fontBody: 'system-ui, sans-serif' },
    scenes: {
      village: {
        title: 'The village', summary: 'Where it all happens.', paper: '#eef0de',
        pieces: [
          { id: 'church', x: 120, depth: 380, width: 240, height: 260,
            art: { src: '/art/church.webp', alt: 'The parish church' },
            hotspots: [{ id: 'door', label: 'Step inside', x: 136, y: 196, w: 50, h: 64,
                         action: { type: 'enter', scene: 'church' } }] },
        ],
      },
      church: { title: 'The church', summary: 'Inside.', paper: '#efe6d2', pieces: [] },
    },
  };
</script>
```

Or point it at a JSON file: `<popup-book src="/book.json" routing="hash"></popup-book>`. Add `"$schema": "./node_modules/popup-diorama/dist/popup-book.schema.json"` to the JSON file for autocomplete and checking in your editor.

Run the example: `npm install && npm run dev`, then open the URL it prints. `npm test` runs the tests, `npm run build` builds `dist/`.

## How a book is put together

| Concept | What it is |
|---|---|
| **Spread** | A scene shown when the book is open at that page. `spreads` lists them in page order; Turn the page moves between them. |
| **Scene** | Paper colour, optional flat art lying on the pages, pieces, and text: `title`, `summary`, `hint`, and `body` (shown by Read more). |
| **Piece** | One cut-out. `x` is where it starts across the spread (0 to 2 × page width), `depth` is where it is glued (px from the near edge: bigger is further back), `width`/`height` its size standing up, `delayMs` when it rises. |
| **Art** | `{ svg: '<svg viewBox=…>…</svg>' }` or `{ src, alt }`. Draw it to fill the piece; use a viewBox the same shape as the piece. Transparent PNG/WebP layers from an illustrator work well. |
| **Hotspot** | A clickable area on a piece (piece coordinates), with a `label` (shown on hover, read by screen readers) and an `action`. It glows gently. |
| **Panel** | Something that opens over the book: built-in text, or any custom element. |

Every field, with its purpose and examples, is documented in [`src/schema.ts`](src/schema.ts). `createBook()` reports *every* problem at once (schema errors with their paths, and references to scenes, spreads or panels that do not exist), so a broken manifest fails loudly and early rather than half-working.

### Actions

| `type` | Does |
|---|---|
| `enter` | Dives into the clicked spot and arrives in `scene`, one level deeper. `veil` sets the colour it fades through. |
| `exit` | Steps back out one level, zooming out of the portal you came in by. |
| `home` | Leaves every scene and returns to the first spread. |
| `spread` | Turns to a spread (from inside a scene, it jumps). |
| `panel` | Opens `panels[panel]`. |
| `link` | Goes to `href` (`newTab: true` for other sites). |

Every action first fires a cancelable `popup-action` event. Call `preventDefault()` to handle it yourself, for example routing a `link` through React Router or SvelteKit.

### Panels: bringing your own look (the newspaper)

A panel can be any custom element. The book creates it, sets the attributes you list, and shows it in an accessible modal dialog with a close button. Escape closes it, and focus returns to what opened it.

```js
panels: {
  gazette: { kind: 'element', title: 'The Eyam Gazette', tag: 'eyam-gazette', attributes: { variant: 'broadsheet' }, width: 980 },
  echo:    { kind: 'element', title: 'The Eyam Echo',    tag: 'eyam-gazette', attributes: { variant: 'tabloid' },    width: 720 },
}
```

To use the newspaper from your other project, wrap it as a custom element, styled in its own shadow DOM and reading options from attributes. Define it before the panel opens. [`examples/eyam/gazette.ts`](examples/eyam/gazette.ts) is a stand-in that shows the shape. If you build the newspaper with Svelte, `<svelte:options customElement="my-paper" />` compiles a component to exactly this. In React, `ReactDOM.createRoot(this.shadowRoot)` inside a small custom element class does the same.

## Pull tabs

Like a real pop-up book, a piece can have a paper **pull tab**: it sticks out of the near edge of the page in a slot cut into the paper.

```js
{ id: 'cyclist', x: 60, depth: 190, width: 130, height: 110, className: 'bike', art: { svg: cyclistSvg },
  mechanism: { kind: 'slide', label: 'Pull the tab to ride the bike down the road', tabX: 70, travel: 200, carry: 720 } }
```

- `slide` moves the whole piece sideways. The tab travels `travel` px in its slot, and the piece moves `carry` px, like a paper linkage that gears the motion up.
- A `slide` can follow a route instead: `path` lists `[right, up]` offsets from where the piece stands, and pulling the tab moves it along them at a steady speed. The Eyam museum's school group walks to the bottom step, climbs and walks on: `path: [[0, 0], [24, 0], [304, 105], [404, 105]]`. Movement is up the piece's own face, so climbers stay in front of the steps.
- `lever` leaves the piece where it is. Use it to drive a part of the piece.
- `pull` is a pull-and-push tab: it comes straight out of the edge of the page towards the reader (drag it down, or use the arrow keys) and pushes back in. Like a lever it moves nothing itself; it drives `--pull`. The Eyam nest swing uses one: `.nest .basket { transform: rotate(calc(sin(var(--pull) * 6.283rad) * 30deg)) }`, so pulling it out and pushing it back swings the basket one way and back.
- Either way the piece carries the CSS variable `--pull` (0 at rest, 1 fully pulled), so `css` can animate any part. In the Eyam example the wheels spin as the bike rolls, and a raised arm waves on a lever:

```css
.bike .wheel  { transform-box: fill-box; transform-origin: center; transform: rotate(calc(var(--pull) * 1440deg)) }
.walker .arm  { transform-box: view-box; transform-origin: 42px 48px; transform: rotate(calc(var(--pull) * -150deg)) }
```

Tabs are sliders for screen readers and the keyboard: focus one and use the arrow keys, Page Up/Down, Home or End. Each move fires `popup-mechanism` with `{ scene, piece, pull }`. A tab stays where it was left while the page is open. `createBook` refuses a slot or a slide that would run off the spread.

## Navigation, text and search engines

- **Breadcrumb** at the top. Earlier crumbs step out to that level.
- **Contents** lists every scene reachable from each spread, nested.
- **Caption** under the book: title, summary, hint, Read more, page dots, Turn back / Turn the page (or Step back out).
- **URLs**: with `routing="hash"` the place is kept in the URL, `#/village/church`. Links like `<a href="#/village/church">` in your own site navigation work, and so do the back and forward buttons. A route that is not in the book opens the start and fires `popup-route-error` with the reason.
- **Keys**: ← and → turn pages, Escape steps out, Tab reaches every hotspot.
- **Text version**: `toOutlineHtml(book)` returns every scene's words as plain, semantic HTML. Render it at build time into the page (inside `<popup-book>` it is shown if scripts do not run) so search engines and screen-reader users get the whole site as text.

## Events and methods

| Event | `detail` |
|---|---|
| `popup-navigate` | `{ route, scene, title }`: arrived somewhere (use it for analytics or your own routing). |
| `popup-action` | `{ action, from }`: cancelable, before any hotspot acts. |
| `popup-panel` | `{ panel, open }` |
| `popup-mechanism` | `{ scene, piece, pull }`: a pull tab moved. |
| `popup-error` | `{ message }`: the manifest or `src` failed. The error is also shown in place of the book. |
| `popup-route-error` | `{ route, reason }` |

Methods: `turn(1 | -1)`, `go('/village/church')` (returns `{ ok }` or `{ ok: false, reason }`), `stepOut()`, `openPanel(id)`, `closePanel()`. The `book` property gives the validated book.

Attributes: `src`, `routing="hash"`, `seed` (an integer that places snow and motes, so they land in the same places every visit), `motion="reduce" | "full"` (otherwise follows the visitor's reduced-motion setting, where everything takes 1% of the time).

## React and Svelte

```jsx
// React 19 passes properties to custom elements directly.
import 'popup-diorama';
export function Book({ manifest, onNavigate }) {
  return <popup-book manifest={manifest} routing="hash" onpopup-navigate={(e) => onNavigate(e.detail)} />;
}
```

On React 18, set the property in an effect instead: `useEffect(() => { ref.current.manifest = manifest }, [manifest])`.

```svelte
<script>
  import 'popup-diorama';
  export let manifest;
</script>
<popup-book {manifest} routing="hash" on:popup-navigate={(e) => console.log(e.detail)} />
```

## Lighting, camera and custom effects

- `camera`: starting `pitch` (tilt, 1 to 75°) and `yaw` (turn), their limits, drag sensitivity, and `freeLook` to allow dragging. Drag up to look more from above, drag sideways to turn the book. Reset view returns to the starting view.
- `light`: one imaginary light (`direction`, default up and to the left, in front). Pieces brighten and darken as the book turns, cast shadows that fall away from the light, and the pages shade and catch a glint. The starting view always looks exactly as painted.
- `css`: extra CSS scoped to the book. A piece gets `is-activating` while its hotspot runs, and `className` lets you target it. The Eyam doors swing open this way: `.doors.is-activating .door-leaf { transform: scaleX(.12) }`.

## Using the core without the element

Everything the element does is built from pure functions you can test or reuse: `createBook`, `decodeRoute`/`encodeRoute`, `plan` (an animation plan: what to show now and what to change at which millisecond), `layers` (which copies of which scenes to draw), `lighting`, `cameraFromDrag`, `particles(ambient, seed)`. `createController({ book, scheduler, motionScale, nav })` runs plans with whatever scheduler you inject. The tests use a manual clock.

## Notes and limits

- SVG art is inserted as markup: it must come from you, never from visitors. Text fields are always plain text, so they are safe to fill from a CMS.
- The bundle is about 39 kB gzipped, most of it TypeBox for runtime validation.
- On a phone the whole book is scaled to the screen width. Keep hotspots at least about 60 book px across so they stay tappable.
- Coming next: a visual designer (place pieces on a top-down plan, set depth and height, preview in 3D, export the manifest).
