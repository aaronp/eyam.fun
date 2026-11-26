# Newspaper starter

A newspaper site rendered from Markdown content by one small web component, `<newspaper-shell>`. The same content reads in five styles: `broadsheet`, `tabloid`, `gazette`, `digital` and `plain` (distraction-free, one column).

## Run it

```sh
make dev             # bun install + Vite dev server with live reload at http://localhost:8000
bun run build        # builds index.html + src/ into dist/, copies public/ as-is
bun run preview      # serves dist/
```

`make clone NAME=my-paper` copies this starter into `../my-paper` as a new git repo. If `gh` is logged in, it also creates the GitHub repo, pushes it, and turns on Pages; `.github/workflows/pages.yml` builds and deploys `dist/` on every push to `main`.

`bun test src/` runs the unit tests, `bun run typecheck` runs `tsc --strict`.

## Content

Content lives in `public/content/` (served as `/content/`). `paper.md` sets up the paper:

```markdown
---
name: The [Town] Courier
motto: [Motto or tagline]
date: [Weekday, Month Day, Year]
volume: Vol. [I] · No. [1]
price: [Price]
style: broadsheet
ear-left: [12°] [Fair and mild]
ear-right: [Late edition]
imprint: Published by [Publisher], [Town].
sources:
  sport: github:eyam-fc/results@a1b2c3d
sections:
  Front page: /
  News: /news
routes:
  /sport: sport:index.md
---
```

`sections` is the navigation in order (a section's position is its page number). `sources` adds content sources (`local:/dir` or `github:owner/repo[/subdir]`, optionally `@version`) beside the built-in `main`. `routes` maps a URL path to a content reference.

A page is an optional top block (`title`, `style`, `layout`, `issue`, `renderer`) followed by blocks:

```markdown
--- story
kicker: Village life
headline: Plague Sunday walk draws record crowd
summary: Over 400 followed the route
byline: By J. Smith
image: images/walk.svg
---
Markdown body…

--- teaser
src: /news/plague-walk
---

--- include
src: weather:today.md
---

--- crossword
src: games/daily/crossword.json
---
```

- **Blocks**: `story` (add `continued: /path` to show the opening and link on), `teaser` (headline and summary of another page, with a "More on page N" link), `include` (inline another file's blocks), `crossword`. Unknown or missing blocks show a small placeholder instead of breaking the page.
- **Layout**: order is importance (lead, two features, then columns; short stories become briefs). Override per block with `size:`, `span:`, `rows:`, or per page with `layout: big-picture | three-columns | lead-and-briefs`.
- **References**: paths are relative to the file's folder, `/…` is the source root, `source:path` names another source, and `@tag` pins a version (`@latest` = newest).
- **Issues**: `public/content/@<tag>/` holds a past issue (its own `paper.md` and pages). A page's `issue:` pins it to one.
- Raw HTML in Markdown is escaped, and unsafe link schemes become `#`.

## URLs

```
/                                     front page of the live issue (the `live` tag; the plain folder for `local:`), the paper's style
/news/plague-walk                     <path>.md, else <path>/index.md (or a routes entry)
/news/plague-walk?issue=2026-04-02    as published in that issue
/news?style=plain                     another style
```

Style order: `?style=` → the page's `style:` → `paper.md` → `broadsheet`. Links keep `issue` and `style`; the foot of every page has "Read as:" links for each style.

`VITE_MAIN_SOURCE` (build-time env) sets the main source, default `local:/content`, e.g. `VITE_MAIN_SOURCE=github:me/my-paper-content bun run build`. A GitHub main source needs a `live` tag, or `paper.md` is missing.

## Hosting

Every path serves `index.html`, which loads the page in the browser. Cloudflare Pages does this by default (no `404.html` needed): build command `bun run build`, output `dist`. The GitHub Pages workflow copies `index.html` to `404.html` for the same effect; as asset paths start at `/`, GitHub Pages needs a custom domain or a `<user>.github.io` repo.

## Files

```
index.html                 the one page
src/app.ts                 entry: loads the page from content and fills the shell
src/newspaper-shell.ts     the shell: mastheads, navigation, page turning, style links
src/load.ts                URL → paper + page + resolved blocks (sources, refs, issues)
src/render.ts              blocks → <news-page>/<news-story> HTML
src/layout.ts              placement rules and presets
src/parse.ts               Markdown file → metadata + blocks
src/refs.ts                reference, path and version rules
src/routes.ts              URL normalising, section and route lookup
src/sources.ts             content sources (local, GitHub, memory)
src/markdown.ts            safe Markdown and escaping
public/css/base.css        the shared page grid and story structure
public/css/<style>.css     tokens and typography per style
public/content/            sample paper
```
