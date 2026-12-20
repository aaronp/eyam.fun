# Phone view for the Eyam site

## Intent

Add a second way to get around the Eyam example site: a phone home screen. The site's destinations (book scenes, the
three games, "Read as text") are app icons. It is aimed at narrow screens, where a phone-like launcher is more natural
than the pop-up book plus a ☰ menu, but any visitor can switch to it on desktop too. Each visitor arranges their own
home screen, and it stays arranged on their next visit.

## Goals

- A home screen of app icons, one per site destination, spread over pages you swipe between, plus a dock.
- Press and hold an icon to enter **jiggle mode**. Icons wobble and can be dragged to reorder, dragged onto another icon
  to make a folder (or into an existing folder), and dragged to the screen edge to move to the next or previous page.
- Tapping an app **opens it inside the phone**: the destination page fills the phone screen in an embedded frame, with
  a home bar at the bottom. Swipe up on it or tap it to go back to the home screen.
- A **view switch** (Book / Phone) in the site header, on every page. On desktop, Phone view shows the phone in a
  phone-shaped frame in the middle of the page.
- Each visitor's layout is saved in their browser (`localStorage`). The view lives in the URL (`?view=book|phone`).

## Non-goals

- Shared or editor-controlled layouts, or accounts. Layouts are per browser only.
- Deleting or hiding apps, widgets, an app switcher, notifications, a lock screen.
- Any change to the `<popup-book>` component or its schema. This is example-site code only.

## Anti-goals

- It must not look like a copy of a real phone OS: no Apple branding, no copied icons or wallpapers. Generic rounded
  icons, page dots and a dock, in the site's own theme colours and fonts.
- No new dependencies. Plain custom elements, like `site-nav`.
- The book view must keep working exactly as it does now for anyone who never touches the switch.

## Approaches considered

1. **Apps open inside the phone in an embedded frame (chosen).** Every app opens the same way, whether it's a book
   scene or a game, and you never leave the phone. Costs: each open reloads that page, and pages need an "embedded"
   mode that hides the site header.
2. **The phone is only a launcher.** A tap switches to Book view or goes to the game page. Smallest build, but you
   leave the phone after the first tap.
3. **Hybrid.** Book scenes open in the phone without a frame and games leave. Inconsistent, and more code than 1.

Aaron picked 1.

## Decided

- Each visitor arranges their own home screen, saved in their browser.
- Tapping an app opens it inside the phone (approach 1).
- There is a Book / Phone view switch, usable on desktop as well.
- The view is a `view` query parameter, `book` or `phone`. When it's missing, the screen size picks the default. Navigation in
  either view keeps the parameter.

## Design (my calls, open to correction)

**One list of destinations.** `LINKS` in `public/site-nav.js` becomes the single source for both the menu and the apps.
Each entry gains an icon glyph and a tile colour: `[label, href, glyph, colour]`. An app's id is its href, so a layout
survives labels changing.

**Files.**
- `public/phone-layout.js`: pure functions over a layout object, with no DOM: `defaultLayout(links)`,
  `reconcile(layout, links)` (drops apps that no longer exist and adds new ones to the end of the last page), `move`,
  `makeFolder`, `addToFolder`, `removeFromFolder` (a folder left with one app turns back into that app), and
  `load`/`save` wrapping `localStorage`. Unit-tested in `test/phone-layout.test.ts` with vitest, as with the existing
  tests.
- `public/phone-home.js`: the `<phone-home>` element (rendering, gestures, opening apps).
- `public/site-nav.js`: exports `LINKS`, adds the view switch, keeps `?view` on site links, and renders nothing in
  embedded mode.
- `index.html`: adds `<phone-home>` and the CSS that shows either the book or the phone based on the chosen view.

**Layout data.** `{ pages: Item[][], dock: Item[] }`, where an `Item` is either an app id or
`{ folder: name, apps: id[] }`. Pages hold at most 4×6 items and the dock holds 4. Stored under `eyam.phone.layout`.
Unreadable stored data falls back to the default layout and is not thrown away silently: it is logged to the console.

**The `view` parameter.** `?view=book` or `?view=phone` (decided). When it's missing, screens narrower than 700px get
Phone view and wider screens Book view (my call on the width), worked out on each load and not stored. An unknown value
is treated as missing. The view is applied as `data-view` on `<html>` before first paint (a small inline script in the
head) so the page doesn't flash. Links can be shared with or without it: with it, everyone sees that view; without it,
each reader gets the one that suits their screen.

**Keeping the parameter.** Navigation keeps `?view` (decided). One click handler in `site-nav.js` covers every
same-origin link on the page, including links in the HTML that we don't generate, like a game's "← Back to the pop-up
book": if the current URL has `?view` and the link has none, the handler adds it. Hash-only links on the root page
don't need it, because they keep the query string anyway.

**View switch.** A two-option toggle (Book / Phone) next to the ☰ button. It reloads the current URL with `?view` set to
the choice. Choosing Phone on a game page goes to the site root with `?view=phone`.

**Links that name a place, in Phone view** (my call). With `?view=phone#/st-lawrences`, the phone opens that scene as
an app straight away, with the home bar to get back. The ☰ menu's links do the same, and the "Eyam" title closes any
open app. Places without their own icon, such as the VeeCee scene, open the same way. `<phone-home>` listens for
`hashchange` to do this. Closing an app clears the hash.

**Phone view on the root page.** `main` and `footer` are hidden and `<phone-home>` is shown. On narrow screens it fills
the viewport below the header. On wide screens it is a phone-shaped frame (about 390×844, scaled down to fit the
window's height) centred on the table colour. It has a status bar showing the time, a wallpaper drawn from the theme
colours, home-screen pages that scroll horizontally with CSS scroll-snap, page dots, and the dock.

**Opening an app.** Tapping an icon zooms a screen-sized layer out from the icon and loads an `<iframe>` with the app's
URL and `?view=app`: for a scene `./?view=app#/st-lawrences`, for a game `pump-track/?view=app`. In embedded mode `site-nav`
renders nothing and the page never switches to Phone view, so phones don't open inside phones. A home bar sits over
the bottom of the app layer, and tapping it or swiping up from it closes the app with the zoom reversed. One app is
open at a time.

`view=app` is the third value of the same parameter. It is internal and is not shown in the switch. It is kept on
navigation like the others, so links followed inside an app stay embedded and inside the phone. As a backstop, a page
inside a frame (`window.self !== window.top`) is also treated as `app`. (My call.)

**Jiggle mode.** A 500ms press without moving enters it, as does an "Edit" button for keyboard and mouse users. While
it's on:
- Icons wobble (CSS animation). With `prefers-reduced-motion` they get an outline instead.
- Dragging uses pointer events. The dragged icon follows the finger and the others shift to make room.
- Dropping on the middle of another icon makes a folder named "Folder", or adds the icon to an existing folder.
- Holding at the left or right edge for 600ms moves to that page. Going past the last page makes a new page, and empty
  pages are removed when jiggle mode ends.
- Dropping into or out of the dock works the same way as dropping on a page.
- A "Done" button ends it, and so does tapping empty wallpaper.
- A "Reset layout" button restores the default after a `confirm()`.

**Folders.** Tapping a folder opens it over the home screen as a larger panel showing its apps; tapping outside closes
it. In jiggle mode the folder's name can be edited and apps can be dragged out of the panel onto the home screen.

**Accessibility.** Icons are real links or buttons with their labels. In jiggle mode, a focused icon can be moved with
the arrow keys and folders can be renamed through an input. The app layer traps focus, and Escape closes it.

## Left to the builder

The exact glyphs and colours, the timing of the animations, how the wobble and the zoom look, the wallpaper, and how
the pure functions and the element are split internally.
