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
- **Layout files**: `layouts/<name>.md` holds a reusable page layout as an indented tree (two spaces per level, one box per line: `name [rows|cols] [grow N | fixed Npx | fit]`). A page opts in with `layout: <name>`; a block picks its box with `slot: <box>`, and blocks without a `slot` fill the empty boxes in order. The preset names above still work. See `layouts/front.md` and `layout-demo.md`.
- **Links**: a teaser's `src:` can target one story with `/page#story`. In the editor, "Continues on" and the 🔗 button open a picker listing pages and their stories; picking a story that has no `id:` writes one (when you can edit that page). A teaser whose target is missing is hidden from readers and shown in edit mode.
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

## Editing

Pages are edited in place, in the browser. Editing is off until you sign in.

**Sign in.** The "Sign in" link goes to `VITE_SIGNIN_URL` (default `/api/dev-login`, which only exists with `DEV_AUTH=1`; see local dev). In local dev use the page's Sign in link (or open `/api/dev-login?return=/`). The sign-in service returns a JWT; the page keeps it for the tab and sends it as `Authorization: Bearer`. After sign-in, **Edit** appears at the foot; it switches on panel controls, a layout toolbar, **Save** and **Publish**.

**Roles.** Rights come from lines in a file's top block, matched against the user's claims (`name:value`; a comma list matches if any entry does):

```markdown
---
title: Carnival
can-layout: role:editor
can-edit: category:carnival, role:editor
---
```

- `can-layout`: change the top block (including these lines), add, remove and reorder blocks, and display keys.
- `can-edit`: change a block's content keys and body. `can-layout` implies `can-edit`.
- A file without the line inherits it from its folder's `index.md`, then its parent's, up to the root `index.md`. `paper.md` counts as part of the root page.
- Creating a file under `F/` needs `can-layout` on `F/index.md`.
- Inheritance overrides, it does not add: a subfolder's own `can-layout` (or `can-edit`) replaces its parent's, so a root `can-layout: role:editor` does not reach a folder that sets its own. Only the `ADMIN_CLAIM` claim can create everywhere.
- Swapping two blocks of the same type whose display keys are identical counts as a content edit (it is the same as editing both in place), so `can-edit` allows it.
- The `ADMIN_CLAIM` claim has every right everywhere, so a fresh site needs no permission lines.
- Rights are always read from the stored file, never from what is submitted.

**Delegation.** To let the carnival committee own one panel of the front page, give the front page `can-layout: role:editor` and add `--- include` / `src: /carnival/front.md`. In `carnival/front.md` put `can-edit: category:carnival`. The front page's owner controls where the panel sits and how it fits; the committee controls what is in it.

**Display keys** (layout rights; invalid values are ignored):

| Key | Values |
| --- | --- |
| `size` | `lead`, `feature`, `column`, `brief` |
| `span` | `1`–`8` columns |
| `rows` | `1`–`3` |
| `fit` | `grow` (default), `clip` |
| `image-pos` | `top` (default), `left`, `right`, `wrap-left`, `wrap-right`, `full` |
| `columns` | `1`–`3` |

**Photos.** Paste, drop or upload a photo into a panel. Uploads accept jpg, png and webp up to 2 MB and land in the page folder's `images/`; photos are shrunk to 1600 px on the long side first.

**Publish.** Editing saves to the content repo's `main` branch; the live site reads the `live` branch. **Publish** copies the current page from `main` to `live`, along with the images, included pages and continued pages it uses. It copies at most 12 files per page (a page referencing more gets "too many files to publish") and also carries existing gif and svg images. Files it leaves out are listed as "Not yet live" with the reason (for example no rights, or missing). Publish is enabled only after everything is saved.

### Local dev

```sh
bun run dev      # Vite dev server with the API inside it; dev sign-in is on
```

Use the page's Sign in link (or open `/api/dev-login?return=/`) and pick admin, editor, or a category. Saves write straight into `public/content/` (or `CONTENT_DIR`). Publish is a dry run: it lists what would be published and changes nothing.

### Playground

`make dev` opens `/start.html`, a dev-only index with cards for the layout demo, the playground and the Studio prototype (`dev/studio-prototype.html`), plus the front page in each style. Neither is built or deployed.

`/studio.html` bootstraps a new paper: name and style, the front page's layout (a preset, a layout file, or a new blank one), the page tree with each page's path and layout, then **Write**. It fills every box with placeholder text (front-page boxes after the lead become teasers to the top-level pages) and writes one file per page, matching the tree (`news/index.md` for a page with children, `committee.md` without). Write needs sign-in, shows what it will create, replace and leave alone first, replaces the generated pages (the front page included), edits `paper.md` (name, motto, style, the menu) and keeps its other keys. It writes at most 20 files. The draft is kept in the tab until you start again. It is never built or deployed.

With `bun run dev` running, open `/playground.html` to try layouts, panels, photos, pages, sections and styles with no sign-in. It runs the real editor on in-memory copies of the sample pages: Save keeps changes in this browser tab (they survive a reload), **Show changes** lists each changed file's text so you can copy a design into real content, and **Reset** brings the sample back. Nothing is written to disk, and the playground is never built or deployed.

The editor bar also has **Sections** (rename, reorder, add or remove menu entries; needs layout rights on the front page), **Page** (title, style and menu entry for the current page) and **+ Page** (create a page at a path, optionally adding it to the menu).

### Deployment

The API is a Cloudflare Pages Function. Environment variables:

| Name | Meaning |
| --- | --- |
| `GITHUB_TOKEN` | fine-grained token, see below |
| `CONTENT_REPO` | `owner/repo` of the content repo |
| `CONTENT_BRANCH` | branch edits go to, default `main` |
| `WELIVE_JWKS_URL` | where tokens are verified (RS256, `exp` and audience checked) |
| `AUTH_AUDIENCE` | expected token audience, default `eyam-fun` |
| `ADMIN_CLAIM` | claim with every right, e.g. `role:admin` |
| `DEV_AUTH` | `1` enables dev sign-in. **Never set it in production.** |
| `CONTENT_DIR` | local content folder (local dev only) |

Client (build time): `VITE_MAIN_SOURCE`, `VITE_SIGNIN_URL`.

### Content repo

`CONTENT_REPO` must be a **dedicated** content repo whose root is the content root: the token can write any `.md` file in it, so do not point it at this code repo. It must be **public**: the reader fetches `raw.githubusercontent.com` without credentials, and `/api/file` (which reads through the token) needs only sign-in, so nothing in it is private anyway. Run these yourself (replace `<owner>`):

```sh
gh repo create <owner>/eyam-content --public        # or create it on github.com
mkdir ../eyam-content && cd ../eyam-content && git init -b main
cp -R ../eyam-fun/public/content/. .                # the contents of public/content/ at the root...
rm -rf '@2026-04-02'                                # ...without the @2026-04-02/ folder
git add -A && git commit -m "Initial content"
# the April issue: the commit holding the April files is the tag
git tag 2026-04-02 <commit-with-the-April-files>
git branch live                                     # publish needs this branch to exist
git remote add origin git@github.com:<owner>/eyam-content.git
git push origin main live --tags
```

Then:

1. Set `VITE_MAIN_SOURCE=github:<owner>/eyam-content` for the build, and `CONTENT_REPO=<owner>/eyam-content` for the function.
2. Create a fine-grained personal access token limited to that one repository, with **Contents: read and write**, and set it as `GITHUB_TOKEN`.
3. Without a `live` branch, Publish answers "no live branch".
4. Workers Free allows 50 subrequests per request; a save or publish costs about 2–3 per file plus about 8 (see `MAX_PUBLISH_FILES` in `server/api.ts`), so large saves and publishes may need the Paid plan.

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
