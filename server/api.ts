// The write API. Everything here is a trust boundary: paths, bodies and rights are re-checked
// from the stored files at the default-branch head, never from what the client sends.
import { PRESETS } from '../src/layout.ts';
import { parseFile } from '../src/parse.ts';
import { canCreate, classify, rightsFor, type ReadMeta } from '../src/permissions.ts';
import { parseRef, resolvePath } from '../src/refs.ts';
import { anchorOf } from '../src/render.ts';
import { contentCandidates, isPageFile, normalizePath } from '../src/routes.ts';
import { devRoutes, verify, type Env } from './auth.ts';
import { blobSha, StoreConflict, text, type Store, type Stored } from './store.ts';

const MAX_FILE = 256 * 1024;
const MAX_FILES = 20;
// JSON escaping can roughly double text with many newlines/quotes; cap before parsing.
const MAX_SAVE_BODY = MAX_FILES * MAX_FILE * 2 + 64 * 1024;
const MAX_IMAGE = 2 * 1024 * 1024;
const IMAGE_TYPES: Record<string, string> = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };
const SLUG = /^[a-z0-9-]{1,60}$/;
const MAX_NAME_PROBES = 50;
const MAGIC: Record<string, (b: Uint8Array) => boolean> = {
  jpg: (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff,
  png: (b) => b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47,
  webp: (b) => ascii(b, 0, 4) === 'RIFF' && ascii(b, 8, 12) === 'WEBP',
};
const ascii = (b: Uint8Array, from: number, to: number) => String.fromCharCode(...b.subarray(from, to));
// sub goes into commit messages; keep it on one line
const who = (sub: string) => sub.replace(/[\r\n]+/g, ' ');

type Need = 'layout' | 'edit';
const json = (body: unknown, status = 200) => Response.json(body, { status });
const fail = (status: number, error: string, extra: { path?: string; need?: Need } = {}) => json({ error, ...extra }, status);
class TooLarge extends Error {}
class TooMany extends Error {}

/** Normalised content path (no leading '/') or null. md: `*.md`; image: `…/images/<name>.(jpg|png|webp)`;
 * published-image (carried by publish, never uploaded): also jpeg, gif, svg. */
export function checkPath(p: string, kind: 'md' | 'image' | 'published-image'): string | null {
  const n = normalizePath(p)?.slice(1);
  if (!n) return null;
  const segs = n.split('/');
  // no control chars (normalizePath lets \x7f through), no dot-files/dirs (.git, .github)
  if (segs.some((s) => /[\x00-\x1f\x7f]/.test(s) || s.startsWith('.'))) return null;
  if (kind === 'md') return /\.md$/.test(n) ? n : null;
  const ext = kind === 'image' ? /\.(jpg|png|webp)$/ : /\.(jpe?g|png|webp|gif|svg)$/;
  return segs.at(-2) === 'images' && ext.test(n) ? n : null;
}

/** Reads the body, refusing (TooLarge) past `max` bytes by Content-Length or by actual bytes. */
async function readCapped(req: Request, max: number): Promise<Uint8Array> {
  if (Number(req.headers.get('content-length') ?? 0) > max) throw new TooLarge();
  if (!req.body) return new Uint8Array(0);
  const parts: Uint8Array[] = [];
  let size = 0;
  const reader = req.body.getReader();
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > max) {
      await reader.cancel();
      throw new TooLarge();
    }
    parts.push(value);
  }
  const out = new Uint8Array(size);
  let at = 0;
  for (const p of parts) out.set(p, at), (at += p.length);
  return out;
}

// One read per path per request (Workers subrequest limit): rights, baseSha checks and publish all read the
// default-branch head. Safe to share because commit() re-checks expectations itself at the head it commits on;
// other branches (live) are not cached.
const cachedReads = (store: Store): Store => {
  const seen = new Map<string, Promise<Stored | null>>();
  return {
    ...store,
    read(p, branch) {
      if (branch !== undefined) return store.read(p, branch);
      let r = seen.get(p);
      if (!r) seen.set(p, (r = store.read(p)));
      return r;
    },
  };
};
const metaReader = (store: Store): ReadMeta => async (p) => {
  const s = await store.read(p);
  return s ? parseFile(text(s)).meta : null;
};

export async function handle(req: Request, env: Env, store: Store): Promise<Response> {
  try {
    const dev = await devRoutes(req, env);
    if (dev) return dev;
    const url = new URL(req.url);
    const route = ROUTES[`${req.method} ${url.pathname}`];
    if (!route) return fail(404, 'not found'); // before auth, so dev routes are 404 without DEV_AUTH
    const user = await verify(req, env);
    if (!user) return fail(401, 'sign in required');
    const cached = cachedReads(store);
    return await route({ req, url, env, store: cached, user, readMeta: metaReader(cached) });
  } catch (e) {
    if (e instanceof TooLarge) return fail(413, 'too large');
    if (e instanceof StoreConflict) return fail(409, 'changed since you opened it');
    console.error(e);
    return fail(500, 'server error');
  }
}

interface Ctx {
  req: Request; url: URL; env: Env; store: Store;
  user: { sub: string; claims: Set<string> }; readMeta: ReadMeta;
}

async function me({ url, env, user, readMeta }: Ctx) {
  const out = { sub: user.sub, claims: [...user.claims] };
  const raw = url.searchParams.get('path');
  if (raw === null) return json(out);
  const path = checkPath(raw, 'md');
  if (!path) return fail(400, 'bad path', { path: raw });
  return json({
    ...out,
    rights: await rightsFor(path, user.claims, readMeta, env.ADMIN_CLAIM),
    canCreate: await canCreate(path, user.claims, readMeta, env.ADMIN_CLAIM),
  });
}

async function file({ url, store }: Ctx) {
  const raw = url.searchParams.get('path') ?? '';
  const path = checkPath(raw, 'md');
  if (!path) return fail(400, 'bad path', { path: raw });
  const s = await store.read(path);
  return s ? json({ text: text(s), sha: s.sha }) : fail(404, 'not found', { path });
}

async function save({ req, env, store, user, readMeta }: Ctx) {
  let body: unknown;
  try {
    body = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(await readCapped(req, MAX_SAVE_BODY)));
  } catch (e) {
    if (e instanceof TooLarge) throw e;
    return fail(400, 'bad json');
  }
  const list = (body as { files?: unknown } | null)?.files;
  if (!Array.isArray(list) || list.length === 0 || list.length > MAX_FILES) return fail(400, `files must be a list of 1–${MAX_FILES}`);

  const files: { path: string; text: string; bytes: Uint8Array; baseSha: string | null }[] = [];
  for (const f of list as unknown[]) {
    const { path: raw, text: t, baseSha } = (f ?? {}) as Record<string, unknown>;
    if (typeof raw !== 'string' || typeof t !== 'string' || !(typeof baseSha === 'string' || baseSha === null)) return fail(400, 'bad file entry');
    const path = checkPath(raw, 'md');
    if (!path) return fail(400, 'bad path', { path: raw });
    if (files.some((x) => x.path === path)) return fail(400, 'duplicate path', { path });
    const bytes = new TextEncoder().encode(t);
    if (bytes.length > MAX_FILE) return fail(400, 'file over 256 KB', { path });
    files.push({ path, text: t, bytes, baseSha });
  }

  // Check every file before committing any.
  for (const f of files) {
    const stored = await store.read(f.path);
    if ((stored?.sha ?? null) !== f.baseSha) return fail(409, 'changed since you opened it', { path: f.path });
    if (!stored) {
      if (!(await canCreate(f.path, user.claims, readMeta, env.ADMIN_CLAIM))) return fail(403, 'cannot create here', { path: f.path, need: 'layout' });
      continue;
    }
    const c = classify(text(stored), f.text, f.path);
    const r = await rightsFor(f.path, user.claims, readMeta, env.ADMIN_CLAIM);
    if (c.layout && !r.layout) return fail(403, 'layout change not allowed', { path: f.path, need: 'layout' });
    if (!r.edit) return fail(403, 'edit not allowed', { path: f.path, need: 'edit' });
  }

  // The store re-checks baseShas at the head it commits on, so a write since our read → StoreConflict → 409.
  // ponytail: rights were read above, before the commit; a can-edit/can-layout line revoked mid-save is not
  // honoured (expectations cover the written files only). Add the chain's index.md shas to `expect` if that matters.
  const expect = Object.fromEntries(files.map((f) => [f.path, f.baseSha]));
  let commit: string;
  try {
    commit = await store.commit(files.map(({ path, bytes }) => ({ path, bytes })), `Edit ${files.map((f) => f.path).join(', ')} (${who(user.sub)})`, undefined, expect);
  } catch (e) {
    if (e instanceof StoreConflict) return fail(409, 'changed since you opened it', { path: e.path ?? files[0]!.path });
    throw e;
  }
  return json({ commit, files: await Promise.all(files.map(async (f) => ({ path: f.path, sha: await blobSha(f.bytes) }))) });
}

async function upload({ req, url, env, store, user, readMeta }: Ctx) {
  const rawPage = url.searchParams.get('page') ?? '';
  const page = checkPath(rawPage, 'md');
  if (!page) return fail(400, 'bad page', { path: rawPage });
  const slug = url.searchParams.get('slug') ?? '';
  if (!SLUG.test(slug)) return fail(400, 'bad slug');
  const ext = IMAGE_TYPES[(req.headers.get('content-type') ?? '').split(';')[0]!.trim().toLowerCase()];
  if (!ext) return fail(415, 'jpeg, png or webp only');
  if (!(await rightsFor(page, user.claims, readMeta, env.ADMIN_CLAIM)).edit) return fail(403, 'edit not allowed', { path: page, need: 'edit' });

  const bytes = await readCapped(req, MAX_IMAGE);
  if (bytes.length === 0) return fail(400, 'empty body');
  if (!MAGIC[ext]!(bytes)) return fail(415, 'file is not the image type it claims');

  const dir = [...page.split('/').slice(0, -1), 'images'].join('/');
  // First free n; the commit expects the name to be absent, and a lost race retries with the next free n.
  let n = 1;
  for (let attempt = 0; attempt < 3; attempt++) {
    let path: string | null;
    for (;; n++) {
      if (n > MAX_NAME_PROBES) return fail(409, 'too many images with this name');
      path = checkPath(`${dir}/${slug}-${n}.${ext}`, 'image');
      if (!path || path.split('/').slice(0, -1).join('/') !== dir) return fail(400, 'bad image path');
      if (!(await store.read(path))) break;
    }
    try {
      await store.commit([{ path, bytes }], `Upload ${path} (${who(user.sub)})`, undefined, { [path]: null });
      return json({ path });
    } catch (e) {
      if (!(e instanceof StoreConflict)) throw e;
      n++;
    }
  }
  return fail(409, 'changed since you opened it');
}

const LIVE = 'live';
const MAX_PUBLISH_BODY = 64 * 1024;
// Subrequests (GitHub store): each carried file costs ~3 (main read, live read for its expectation, blob upload),
// +1 if over 1 MB (blob read), +1 for each folder index.md its rights chain is first to read. A page with link
// targets (continued, teaser) adds +6: two branch file lists (main, live) at 3 each (ref, commit, tree); a target
// already live costs nothing, or +1 live read when the link has a #id (to see whether live has that anchor). Fixed: ~8 (JWKS, live branch check, ref, commit, tree read, tree, commit, ref update).
// So 12 files ≈ 44-56 (50-62 with link targets): Workers Free allows 50 per request, Paid 1000.
const MAX_PUBLISH_FILES = 12;
const SCHEME = /^[a-z][a-z0-9+.-]*:/i;
// `![alt](url` in markdown bodies; the url ends at whitespace or ')'
const MD_IMAGE = /!\[[^\]]*\]\(\s*<?([^\s)>]+)/g;

async function publish({ req, env, store, user, readMeta }: Ctx) {
  let raw: unknown;
  try {
    raw = (JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(await readCapped(req, MAX_PUBLISH_BODY))) as { path?: unknown } | null)?.path;
  } catch (e) {
    if (e instanceof TooLarge) throw e;
    return fail(400, 'bad json');
  }
  const path = typeof raw === 'string' ? checkPath(raw, 'md') : null;
  if (!path) return fail(400, 'bad path', typeof raw === 'string' ? { path: raw } : {});
  if (!(await rightsFor(path, user.claims, readMeta, env.ADMIN_CLAIM)).edit) return fail(403, 'edit not allowed', { path, need: 'edit' });
  const page = await store.read(path);
  if (!page) return fail(404, 'not found', { path });
  if (!store.local && !(await store.hasBranch(LIVE))) return fail(409, 'no live branch');

  // Everything is read from the default-branch head; `seen` dedupes carried and skipped alike and guards include loops.
  const carried = new Map<string, Stored>();
  const skipped: { path: string; reason: string }[] = [];
  const seen = new Set<string>();
  const mark = (p: string) => {
    if (seen.size >= MAX_PUBLISH_FILES) throw new TooMany();
    seen.add(p);
  };
  const skip = (p: string, reason: string) => {
    if (!seen.has(p)) mark(p), skipped.push({ path: p, reason });
  };
  const carry = (p: string, s: Stored) => (mark(p), carried.set(p, s));
  /** The resolved repo path (or the raw ref when it doesn't resolve) and whether it passes checkPath. */
  const resolved = (from: string, ref: string, kind: 'md' | 'published-image'): { p: string; ok: boolean } => {
    let p: string;
    try { p = resolvePath(from, ref); } catch { return { p: ref, ok: false }; }
    const c = checkPath(p, kind);
    return c ? { p: c, ok: true } : { p, ok: false };
  };
  const editable = async (p: string) => (await rightsFor(p, user.claims, readMeta, env.ADMIN_CLAIM)).edit;

  const image = async (from: string, ref: string) => {
    if (SCHEME.test(ref) || ref.startsWith('//')) return; // remote
    const { p, ok } = resolved(from, ref, 'published-image');
    if (!ok) return skip(p, 'bad path');
    if (seen.has(p)) return;
    if (!(await editable(p))) return skip(p, 'no rights');
    const s = await store.read(p);
    if (!s) return skip(p, 'missing');
    carry(p, s);
  };

  const walk = async (file: string, s: Stored) => {
    carry(file, s);
    const parsed = parseFile(text(s));
    const layout = parsed.meta.layout;
    if (typeof layout === 'string' && !Object.hasOwn(PRESETS, layout) && /^[a-z0-9-]+$/.test(layout)) {
      const p = `layouts/${layout}.md`;
      if (!seen.has(p)) {
        const ls = await store.read(p);
        if (!ls) skip(p, 'missing');
        else if (!(await editable(p))) skip(p, 'no rights');
        // like continued pages: an already-live layout is left alone (a local dry run lists it)
        else if (!store.local && (await store.read(p, LIVE))) mark(p);
        else carry(p, ls);
      }
    }
    for (const b of parsed.blocks) {
      if (b.meta.image) await image(file, b.meta.image);
      for (const m of b.body.matchAll(MD_IMAGE)) await image(file, m[1]!);
      const src = b.meta.src;
      if (b.type === 'include' && src && !/^https?:\/\//.test(src)) {
        const r = parseRef(src);
        if (r.source) continue; // another source: not ours to publish
        const { p, ok } = resolved(file, r.path, 'md');
        if (r.tag) { skip(`${p}@${r.tag}`, 'pinned'); continue; }
        if (!ok) { skip(p, 'bad path'); continue; }
        await follow(p);
      }
      const ref = b.type === 'story' ? b.meta.continued : b.type === 'teaser' ? src : undefined;
      if (ref) await linkTarget(ref);
    }
  };
  // Branch file lists (6 subrequests, once) instead of a read per target: live targets cost nothing.
  let lists: { main: Set<string>; live: Set<string> } | undefined;
  const linkTarget = async (ref: string) => {
    const bare = ref.split('#')[0]!;
    const site = normalizePath(bare.startsWith('/') ? bare : `/${bare}`);
    // routes in paper.md may point at other sources, so only the plain candidates count
    const cands = site === null ? [] : contentCandidates(site, {}).map((c) => checkPath(c, 'md'));
    if (!cands.length || cands.some((c) => !c)) return skip(site?.slice(1) || bare, 'bad path');
    // ponytail: a truncated GitHub tree makes publishes with link targets fail; fall back to per-file reads if it bites
    lists ??= { main: new Set(await store.list()), live: store.local ? new Set() : new Set(await store.list(LIVE)) };
    const target = (cands as string[]).find((c) => carried.has(c) || lists!.main.has(c));
    if (!target) return skip(cands[0]!, 'missing');
    // A local store has no separate live branch, so a dry run lists every existing target.
    if (seen.has(target)) return;
    if (lists.live.has(target)) {
      // the picker may have just written the story's id on a live page: carry it when live lacks that anchor
      const id = ref.split('#')[1];
      if (!id) return;
      const liveCopy = await store.read(target, LIVE);
      if (liveCopy && parseFile(text(liveCopy)).blocks.some((b) => anchorOf(b) === id)) return;
    }
    await follow(target);
  };
  const follow = async (p: string) => {
    if (seen.has(p)) return;
    if (!(await editable(p))) return skip(p, 'no rights');
    const s = await store.read(p);
    if (!s) return skip(p, 'missing');
    await walk(p, s);
  };

  try {
    await walk(path, page);
    if (path === 'index.md') {
      const paper = await store.read('paper.md');
      if (paper && !seen.has('paper.md')) carry('paper.md', paper);
    }
  } catch (e) {
    if (e instanceof TooMany) return fail(413, 'too many files to publish');
    throw e;
  }

  const list = [...carried.keys()];
  if (store.local) return json({ carried: list, skipped, dryRun: true });
  const expect: Record<string, string | null> = {};
  for (const p of list) expect[p] = (await store.read(p, LIVE))?.sha ?? null;
  try {
    const commit = await store.commit(list.map((p) => ({ path: p, bytes: carried.get(p)!.bytes })), `Publish ${path} (${who(user.sub)})`, LIVE, expect);
    return json({ commit, carried: list, skipped });
  } catch (e) {
    if (e instanceof StoreConflict) return fail(409, 'changed since you opened it', { path: e.path ?? path });
    throw e;
  }
}

async function pages({ store }: Ctx) {
  return json({ pages: (await store.list()).filter((p) => checkPath(p, 'md') && isPageFile(p)) });
}

const ROUTES: Record<string, (c: Ctx) => Promise<Response>> = {
  'GET /api/me': me, 'GET /api/pages': pages, 'GET /api/file': file, 'POST /api/save': save, 'POST /api/upload': upload,
  'POST /api/publish': publish,
};
