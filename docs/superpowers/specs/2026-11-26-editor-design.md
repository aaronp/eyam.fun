# In-page editor: design

Date: 2026-11-26. Status: draft for approval (builder check done). Builds on `2026-11-26-content-and-layout-design.md` (the reader),
implemented on branch `content-reader`.

## Intent

Let people edit the paper **inside the paper**. An edit toggle turns the page they're reading into an editable
version of itself. Panels flip into a rich-text editor, layouts are picked from presets, photos are pasted in, and
stories continue on pages the author chooses or creates. Everything is still saved as the plain Markdown the reader
already renders, in git, so issues and time travel keep working.

The editor is for the admin/editor first. Section owners come later (the football club edits `/sport`, the carnival
committee edits `/carnival`), using the same rules, with no special cases.

## Goals

- An edit mode on any page, shown to signed-in people who have rights on that page.
- **One permission rule for every page, the front page included:** who may change a page's *layout* and who may
  change its *content*. Permissions are inherited from the parent page.
- A layout picker (the presets), and adding, removing and reordering panels for the layout owner.
- Panels flip in place into a rich-text editor, with **Maximise** and **Preview** (side by side: edit on the left,
  the reader's rendering on the right, in a chosen style). The panel's space limits and a fits/overflows badge show
  while typing.
- Paste or drop a photo. It is shrunk in the browser and saved next to the page.
- "Continues on": pick an existing page or create a new one.
- Per-panel display settings set by the page owner: fit (clip with "…" or grow), photo position (including wrap
  around), and columns. The reader supports them, including "Read more" and "Open ↗".
- Save and publish through a small server-side function that alone holds the GitHub write credentials.

## Non-goals (for now)

- Publish batches, approval workflows, scheduled publishing, and the admin's "cut an issue" step (beyond what v1 needs, see §7).
- Writing to sources other than `main` (other people's repos stay read-only).
- Real-time co-editing, comments, image cropping or filters.
- The sign-in project itself (welive.here). Managing who holds which claims.
- The 5-minute raw.githubusercontent cache delay. It is accepted for v1; the fix is to serve content through the
  Worker later.

## Anti-goals

- A separate admin screen with forms. Editing happens on the newspaper page.
- Special cases for the front page or for the admin's own sections.
- Files that stop being readable as plain text after the editor has touched them.
- Trusting the browser for permissions: the server re-checks every write.
- Readers downloading editor code.

## Approaches considered

- **A. An edit module in the same app plus a Cloudflare function that commits to GitHub (chosen).** Content
  stays in git, so issues, `live` and history are unchanged, and there is one renderer. Costs: about 1–2 s per
  save, and up to 5 minutes before readers see a publish (the raw-file cache).
- **B. Move content into Cloudflare storage (R2 or D1).** Instant saves, but issues, tags and history would have to
  be rebuilt, which discards git as the time machine.
- **C. An existing git CMS (Decap, Tina, Sveltia).** Committing and uploads come ready-made, but these are
  separate form screens with their own sign-in and no per-page layout/content rights.

## Design

### 1. Sign-in (welive.here)

A "Create account | Sign in" link sends the person to welive.here, which returns them to the page they came from with
a JWT. The editor keeps the token for the session and sends it as `Authorization: Bearer <jwt>` on every write. The
function verifies the token against welive.here's published keys (`WELIVE_JWKS_URL`) and checks the expiry and
the audience.

**welive.here is not live yet, so v1 ships a stub with the same contract.**
- In dev, a "Sign in as…" menu offers admin, editor, or `category:<name>`.
- It mints an RS256 JWT with a local test key and returns to the page with the token in the URL fragment
  (`#token=…`). The editor removes the fragment and keeps the token in `sessionStorage`, one tab per sign-in.
- The function verifies against a local JWKS (`/api/dev-jwks`), which exists only when `DEV_AUTH=1`.
- Swapping in welive.here later means changing three settings: the sign-in URL, `WELIVE_JWKS_URL` and the audience.
  The fragment hand-off is the assumed contract, to be confirmed with that project.

Claims are matched as `name:value`, for example `role:editor` or `category:foo`. A claim that is an array matches if any
of its elements matches. The exact claim names come from the sign-in project. This design only needs "a set of
name/value claims on a verified token".

### 2. Permissions: two rights per page, inherited

In a file's top block:

```markdown
---
title: Carnival
can-layout: role:editor
can-edit: category:carnival, role:editor
---
```

- `can-layout`: may change the file's **layout**, which covers the top block (including these permission lines),
  adding, removing and reordering blocks, and a block's display keys (`size`, `span`, `rows`, `fit`, `image-pos`, `columns`).
- `can-edit`: may change **content**, meaning a block's content keys (`kicker`, `headline`, `summary`, `byline`,
  `image`, `alt`, `caption`, `continued`, `id`, `src`) and its body.
- A comma-separated list matches if any entry matches.
- **`can-layout` implies `can-edit`.** The layout owner owns the page. *(My call.)*
- **Inheritance is by file path.** A file without the line uses the line from its folder's `index.md`, then the
  parent folder's, up to the root `index.md`. `paper.md` is treated as part of the root page's layout.
- **Creating** a file under folder `F/` needs `can-layout` on `F/index.md`, after inheritance. So layout rights on the
  front page allow creating any page.
- **Bootstrap:** the claim in `ADMIN_CLAIM` (function config, e.g. `role:admin`) has every right everywhere, even with no
  permission lines anywhere.
- **Delegating** a front-page panel to `foo` means adding a `--- include` / `src: /foo/front.md` panel, where
  `/foo/front.md` (or `foo/index.md`) carries `can-edit: category:foo`. The front page's owner controls where the
  panel sits and how it fits; `foo` controls what's in it.

**The function decides which right a save needs** by parsing the stored file and the new file with the existing
`parseFile` and comparing them:
- If the top block, the block count, order or types, or any display key changed, it needs `can-layout`.
- If any content key or body changed, it needs `can-edit`.
- A save can need both.
- Permissions are always read from the **stored** file at the branch head, never from the submitted one.

### 3. Edit mode (in the page)

- The editor is a separate module, loaded only when someone is signed in, so readers never download it.
- Edit mode loads the page at head, so drafts show (`?issue=latest` already means head for `main`).
- Panels the person may edit get a dashed outline and a ✎. Panels they may not edit, such as other sources or no
  rights, look the same as in the reader.
- The page's layout owner also gets a toolbar with: **Layout** (preset picker), **+ Panel** (story, or include another
  page's content), and move up, move down and remove on each panel.
- **Unsaved edits are kept in an in-memory source** layered over the real one. Every change re-runs
  `loadPage`/`renderPage`, so what you see is exactly what readers will get.

### 4. The panel editor

- Clicking ✎ flips the panel in place:
  - The headline, kicker, summary and byline become editable where they sit, in the paper's own type.
  - The body becomes a rich-text editor with bold, italic, link, heading, list and photo.
  - Toolbar buttons: **👁 Preview**, **⤢ Maximise** / **⤡ Restore**, **✓ Done**.
- **Maximise:** the same editor fills the width.
- **Preview:** a split view, with the editor on the left and, on the right, the panel rendered as readers will see it,
  with its placement and fit settings. A style picker on the preview switches between broadsheet, tabloid and the
  other styles.
- **Limits:** the panel's available area is outlined while editing. In `fit: clip` panels a badge shows **fits** or
  **overflows by N lines**. The preview shows the clipped result.
- **Continues on:** a picker listing existing pages, plus **New page…**. Choosing a page writes `continued: <path>`.
  New page… asks for a path under folders where the person may create, then creates a file with a title and a story
  stub.
- **Photos:** paste or drop an image, or use the 📷 button.
  - The browser shrinks it to at most 1600 px on the long side and encodes it as JPEG at quality 0.85 (PNG stays
    PNG if it has transparency).
  - It is uploaded to `<page folder>/images/<slug>-<n>.<ext>`.
  - The function sets `image:` as a relative path, or inserts `![alt](images/…)` in the body.
- **Done** closes the editor. **Save** commits all changed files for the page, and is offered in the page toolbar.
- **Round-trip rule:** opening and saving a panel without changes must leave its file byte-for-byte the same.
  Edited blocks are rewritten; untouched blocks keep their original text.

### 5. Display settings (page owner) and reader support

These go on the block's entry in the page that places it, so they belong to the layout owner:

| key | values | effect |
| --- | --- | --- |
| `fit` | `grow` (default), `clip` | `clip`: the panel keeps its grid height, text ends in "…" with **Read more ⤢** (expands in place) and **Open ↗** |
| `image-pos` | `top` (default), `left`, `right`, `wrap-left`, `wrap-right`, `full` | photo placement; `wrap-*` floats it so text flows around |
| `columns` | `1`–`3` | the body flows across N columns inside the panel |

Story anchors: each story gets the id `id:` if set, otherwise a slug of its headline. `/news#plague-sunday-walk`
scrolls to that story and expands it. **Open ↗** goes to the story's `continued:` page if it has one, otherwise to
`<page>#<id>`.

**An include is one panel** *(my call; changes the reader)*. Today `--- include` splices the included file's
blocks into the page. It becomes a single panel: the include entry's display keys (`size`, `span`, `rows`, `fit`,
`image-pos`, `columns`) place it, and the included file's blocks render stacked inside it. ✎ inside the panel edits
the included file under its own permissions. The layout toolbar edits the include entry in the placing page.
Placement for the panel comes from the include entry (preset or default rule), as for any block.

Note: the reader currently uses `image:` for the photo path. The position key is `image-pos` so the two don't collide.

### 6. The write function (Cloudflare Pages Function, same origin)

`functions/api/*` in this repo, deployed with the site. It runs on the same origin, so there is no CORS. It holds a
GitHub token with contents read and write on the content repo only (`GITHUB_TOKEN`), plus `CONTENT_REPO`,
`WELIVE_JWKS_URL`, `ADMIN_CLAIM`.

| endpoint | body | does |
| --- | --- | --- |
| `GET /api/me` | — | the verified claims, plus which rights the caller has on a given `?path=` |
| `POST /api/save` | `{ files: [{ path, text, baseSha \| null }] }` | permission check per file (§2), then **one commit** to the default branch. `baseSha` mismatch → 409 "changed since you opened it" |
| `POST /api/upload` | image bytes + `path` | checks `can-edit` on the page, content type (jpeg, png or webp), ≤ 2 MB; commits the image |
| `GET /api/file?path=` | — | fresh text + blob sha from the default branch head, read with the server token. Edit mode reads `main` through this, not raw URLs, so it never sees the 5-minute cache and always has a `baseSha` *(my call)* |
| `POST /api/publish` | `{ path }` | §7 |

Files are written through the GitHub Git Data API (blob, tree, commit, ref update), so a save with several files is
one atomic commit. Paths go through the reader's `normalizePath`/`resolvePath` rules: no `..`, no backslashes, `.md`
files and `images/` only.

### 6a. Content repo and local dev

- Content moves to a **separate public repo** (e.g. `eyam-content`). The sample from `public/content/` moves there.
  `@2026-04-02/` becomes a real git tag `2026-04-02`, and `live` is created as a branch.
- The site sets `VITE_MAIN_SOURCE=github:<owner>/eyam-content`, and the function sets `CONTENT_REPO` to the same repo.
- **Local dev works offline** *(my call)*. Under `wrangler pages dev` with `CONTENT_DIR=public/content`, the function
  reads and writes a local folder instead of GitHub, with the same API. `baseSha` is a hash of the file text. The local reader already treats `live` as the
  plain folder, so saves show up immediately and "Publish" is a no-op locally that only reports what it would carry. The sample stays in `public/content/` for this purpose.

### 7. Publishing (v1 minimum; batches deferred)

`live` becomes a **branch**. The reader reads the ref by name either way, so nothing changes there. **Publish** of a
page copies that page's file, plus the images it references, from the default branch head onto `live` in one commit.
It needs `can-edit` or `can-layout` on the page. Publish also carries, in the same commit, the files in `main` the
page includes and the new pages its `continued:` links point to, where the publisher has rights on them. If any can't
be carried, the dialog lists them ("not yet live: /foo/front.md"). Publishing the root page also carries `paper.md`.
Publishing requires the page to be saved first. *(My calls.)* Content owners publish their own pages immediately, which is the
agreed default. Issue tags are cut from `live` by the admin outside this project for now, for example with a GitHub
release.

### 8. Code layout (proposed)

- `src/edit/`: the edit module (toolbar, panel editor, preview, photo handling, API client), loaded on demand.
- Pure and shared, with tests: `src/permissions.ts` (claim matching, inheritance, layout/content diff
  classification), and a block serialiser that writes a `Block` back to text for round-tripping.
- `functions/api/`: thin handlers over the pure modules, plus a small GitHub client. Tests use a fake GitHub.
- Reader changes: `fit`, `image-pos`, `columns`, anchors, Read more / Open, in `render.ts`, `layout.ts` and the CSS.

## Constraints

- Keep the stack: Bun, Vite, TypeScript strict, Lit. Add **one** rich-text library that reads and writes Markdown
  (builder's choice, for example Milkdown or Tiptap with a Markdown extension). It must be MIT/Apache licensed and
  loaded only in edit mode. Nothing else new except what the function needs to verify JWTs (`jose`).
- Same-origin hosting on Cloudflare Pages, with Pages Functions for `/api`.
- Content stays plain Markdown in the existing format. The editor adds no new syntax beyond the keys above.
- Security: bearer token, not cookies (so no CSRF). The server re-checks permissions from the stored file. Size limits
  on saves (≤ 256 KB per file) and uploads (≤ 2 MB).

## Left to the builder

- Which rich-text library to use, and how it maps the story fields onto in-place editable elements.
- How overflow is measured (e.g. `scrollHeight > clientHeight` on the clipped body) and how "N lines" is estimated.
- The look of the toolbar, outlines, badges and the page picker.
- Image file naming details, and JPEG vs WebP if browser support is fine.
- How the GitHub client is structured and retried.
