import type { Book } from '../book';
import { trail, type NavState } from './nav';

/**
 * Routes name a place in the book: `/spread/scene/scene…`, e.g. `/village/church/vestry`.
 * Each scene after the spread must be reachable from the one before through an `enter` hotspot.
 */
export function encodeRoute(book: Book, s: NavState): string {
  return '/' + trail(book, s).join('/');
}

export type RouteResult =
  | { readonly ok: true; readonly nav: NavState }
  | { readonly ok: false; readonly reason: string };

function enters(book: Book, from: string, to: string): boolean {
  return book.scene(from).pieces.some((p) => p.hotspots.some((h) => h.action.type === 'enter' && h.action.scene === to));
}

/**
 * Turn a route (from a URL, typed by anyone) into a place in the book. Never throws:
 * a bad route is an ordinary outcome, returned with the reason so the host can decide.
 * An empty route is the first spread.
 */
export function decodeRoute(book: Book, route: string): RouteResult {
  const parts = route.replace(/^#/, '').split('/').filter((p) => p.length > 0).map((p) => decodeURIComponent(p));
  if (parts.length === 0) return { ok: true, nav: { spread: 0, path: [] } };
  const [spreadId, ...rest] = parts as [string, ...string[]];
  const spread = book.spreads.indexOf(spreadId);
  if (spread < 0) return { ok: false, reason: `"${spreadId}" is not a spread of this book` };
  let from = spreadId;
  for (const id of rest) {
    if (!book.hasScene(id)) return { ok: false, reason: `"${id}" is not a scene of this book` };
    if (!enters(book, from, id)) return { ok: false, reason: `"${id}" cannot be reached from "${from}"` };
    from = id;
  }
  return { ok: true, nav: { spread, path: rest.map((scene) => ({ scene, origin: null })) } };
}
