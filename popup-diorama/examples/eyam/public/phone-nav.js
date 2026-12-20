// The phone's app navigation as plain data: which screens the URL names, which URL a stack of screens has, and what
// each scene offers. No DOM. `site` is { book, views, outline, decode } from main.ts.
/** @typedef {{ type: 'scene', id: string, route: string } | { type: 'slug', slug: string } | { type: 'panel', id: string } | { type: 'outline' }} Screen */
/** @typedef {{ label: string, glyph: string, to: Screen | { href: string }, mode: 'push' | 'replace' | 'external' }} Item */

// Manifest links are relative to the site root; any base works for telling a site page from another site.
const BASE = 'http://site.invalid/';

/** A link as a phone slug: a site path (`veecee/`) or a `#/route`; null for another site. */
export function slugOf(href, root) {
  const r = new URL(root), url = new URL(href, r);
  if (url.origin !== r.origin || !url.pathname.startsWith(r.pathname)) return null;
  const path = url.pathname.slice(r.pathname.length);
  return path === '' || path === 'index.html' ? url.hash || null : path;
}

/** The screens a URL names, from the bottom of the stack up. Anything it can't trust is refused, with the reason. */
export function stackFromUrl(site, url, root) {
  const u = new URL(url), screens = [];
  if (u.hash === '#text') screens.push({ type: 'outline' });
  else if (u.hash.startsWith('#/')) {
    let r, ids;
    try {
      r = site.decode(u.hash.slice(1));
      ids = u.hash.slice(2).split('/').filter(Boolean).map(decodeURIComponent);
    } catch (e) { return { ok: false, reason: `the route "${u.hash}" can't be read (${e.message})` }; }
    if (!r.ok) return { ok: false, reason: r.reason };
    let route = '';
    for (const id of ids) {
      route += '/' + id;
      screens.push({ type: 'scene', id, route });
    }
  }
  const open = u.searchParams.get('open');
  if (open !== null) {
    if (!knownSlug(site, open, root)) return { ok: false, reason: `"${open}" is not a page of this site` };
    screens.push({ type: 'slug', slug: open });
  }
  return { ok: true, screens };
}

/** The URL of a stack: the last scene's route as the hash, a page on top as ?open=. Panels have no URL of their own. */
export function urlFor(root, screens) {
  const url = new URL(root);
  url.searchParams.set('view', 'phone');
  const scene = screens.findLast((s) => s.type === 'scene');
  if (scene) url.hash = scene.route;
  if (screens.some((s) => s.type === 'outline')) url.hash = 'text';
  const top = screens.findLast((s) => s.type !== 'panel');
  if (top?.type === 'slug') url.searchParams.set('open', top.slug);
  return url.href;
}

/** A scene's places, from its hotspots in piece order. Ways out (exit, home) are left out: back and ✕ do that. @returns {Item[]} */
export function itemsFor(site, screen) {
  const items = [];
  for (const piece of site.book.scene(screen.id).pieces) {
    for (const h of piece.hotspots) {
      const a = h.action, label = h.label;
      if (a.type === 'enter') items.push({ label, glyph: '🚪', to: { type: 'scene', id: a.scene, route: `${screen.route}/${a.scene}` }, mode: 'push' });
      else if (a.type === 'panel') items.push({ label, glyph: '📜', to: { type: 'panel', id: a.panel }, mode: 'push' });
      else if (a.type === 'spread') items.push({ label, glyph: '📖', to: { type: 'scene', id: a.spread, route: `/${a.spread}` }, mode: 'replace' });
      else if (a.type === 'link') {
        const slug = slugOf(a.href, BASE);
        if (slug && !slug.startsWith('#') && !a.newTab) items.push({ label, glyph: 'element' in appViewFor(site, slug) ? '🎮' : '🔗', to: { type: 'slug', slug }, mode: 'push' });
        else items.push({ label, glyph: '🔗', to: { href: a.href }, mode: 'external' });
      }
    }
  }
  return items;
}

/** The book's other spreads, in book order: on the phone, these stand in for turning the page. @returns {Item[]} */
export function otherSpreads(site, spreadId) {
  return site.book.spreads.filter((id) => id !== spreadId)
    .map((id) => ({ label: site.book.scene(id).title, glyph: '📖', to: { type: 'scene', id, route: `/${id}` }, mode: 'replace' }));
}

/** How a page shows as an app: its configured view, else the generated page. A `parent:id` slug is a launcher's extra app. */
export function appViewFor(site, slug) {
  const extra = extraFor(site, slug);
  if (extra) return extra.view;
  return site.views[slug]?.app ?? { look: 'page' };
}

export function titleOf(site, screen) {
  if (screen.type === 'scene') return site.book.scene(screen.id).title;
  if (screen.type === 'panel') return site.book.panel(screen.id).title;
  if (screen.type === 'outline') return 'Read as text';
  const extra = extraFor(site, screen.slug), view = appViewFor(site, screen.slug);
  return extra?.label ?? view.title ?? screen.slug.replace(/\/$/, '');
}

function extraFor(site, slug) {
  const i = slug.indexOf(':');
  if (i < 0) return null;
  const app = site.views[slug.slice(0, i)]?.app;
  return (app && 'extra' in app && app.extra?.find((e) => e.id === slug.slice(i + 1))) || null;
}

// A slug the phone may open: configured, a launcher's extra app, or a page of this site.
// Not the book page itself (that would put the book inside the phone), and not a scene id: scenes go in the hash.
function knownSlug(site, slug, root) {
  if (slug.includes(':')) return !!extraFor(site, slug);
  if (slug === '' || slug === 'index.html' || site.book.hasScene(slug)) return false;
  return Object.hasOwn(site.views, slug) || !!globalThis.eyamView.siteUrl(slug, root);
}
