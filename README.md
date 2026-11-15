# Newspaper starter

Four newspaper editions on one small web component, `<newspaper-shell>`. Each edition is an HTML page plus a stylesheet, so you can copy the one you like and fill in the [brackets].

| Edition | Page | Look |
| --- | --- | --- |
| Broadsheet | `public/broadsheet.html` + `css/broadsheet.css` | Blackletter masthead with ears, six ruled columns, justified text, drop caps, halftone photos. |
| Tabloid | `public/tabloid.html` + `css/tabloid.css` | Red flag with puffs, photo splash under a giant condensed headline, bold intros, back-page sport. |
| Gazette | `public/gazette.html` + `css/gazette.css` | Old-style small capitals, eight dense ruled columns, notices, almanac and price tables, boxed adverts. |
| Digital | `public/digital.html` + `css/digital.css` | A modern news site: sticky header, section fronts, an article page; follows the reader's dark mode. |

## Run it

```sh
make dev             # bun install + Vite dev server with live reload at http://localhost:8000
bun run build        # builds public/ into dist/
bun run preview      # serves dist/
```

`make clone NAME=my-paper` copies this starter into `../my-paper` as a new git repo. If `gh` is logged in, it also creates the GitHub repo, pushes it, and turns on Pages; `.github/workflows/pages.yml` builds and deploys `dist/` on every push to `main`.

`bun test src/` runs the unit tests, `bun run typecheck` runs `tsc --strict`.

## How a page is built

```html
<newspaper-shell variant="broadsheet" name="The [Town] Courier" date="[Weekday, Month Day, Year]" volume="Vol. [I]" price="[Price]">
  <span slot="motto">…</span> <span slot="ear-left">…</span> <span slot="ear-right">…</span>
  <news-page name="Front page">
    <news-story size="lead" span="4" rows="2">
      <span slot="kicker">…</span> <h2 slot="headline">…</h2> <p slot="deck">…</p> <span slot="byline">…</span>
      <figure slot="media">…</figure> <div slot="body"><p>…</p></div>
    </news-story>
  </news-page>
  <div slot="imprint">…</div>
</newspaper-shell>
```

- **variant** picks the masthead layout: `broadsheet`, `tabloid`, `gazette` or `digital`. Colours and fonts come from the edition's stylesheet (`--paper`, `--ink`, `--accent`, `--rule`, `--masthead-font`, `--display-font`, `--body-font`, `--ui-font`), so you can mix a masthead with another edition's typography.
- **Pages** are `<news-page name="…">`. One shows at a time; the masthead lists them, and the foot links to the previous and next page. Address a page as `#page-2`, or give it an `id` and link `#world`. Add `nav-hidden` for pages that are linked but not listed (the digital edition's article page).
- **Stories** are `<news-story size="lead|feature|column|brief" span="1–6" rows="1–3">` (span up to 8 in the gazette). They are plain HTML: children with `slot="kicker|headline|deck|byline|media|body|widget"` are styled by the stylesheet, so any markup, table or widget can go in.
- **Images** are placeholders (`<span class="img halftone">` etc.); swap in `<img>` and keep the aspect ratio.
- Narrow screens fall back to two columns, then one.

Each page turn fires a `news-page-change` event on the shell with `{ index, name }`.

## Files

```
public/index.html          chooser linking the four editions
public/<edition>.html      the edition pages
public/css/base.css        the shared page grid and story structure
public/css/<edition>.css   tokens and typography per edition
public/main.ts             entry script every page loads
src/newspaper-shell.ts     the shell: mastheads, navigation, page turning
src/pages.ts               pure navigation helpers (tested)
```
