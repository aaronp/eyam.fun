import type { Book } from '../book';

/** A point on the stage, in % of its width and height. Zooms dive into and out of it. */
export type Origin = readonly [x: number, y: number];

/** One scene entered through a portal, and the on-screen spot it was entered from (null: arrived by URL). */
export interface PathEntry {
  readonly scene: string;
  readonly origin: Origin | null;
}

/** Where the reader is: which spread is open, and which portals they have gone through since. */
export interface NavState {
  readonly spread: number;
  readonly path: readonly PathEntry[];
}

export type NavAction =
  | { readonly type: 'turn'; readonly to: number }
  | { readonly type: 'enter'; readonly scene: string; readonly origin: Origin | null }
  | { readonly type: 'popTo'; readonly depth: number }
  | { readonly type: 'set'; readonly nav: NavState };

export const STAGE_CENTRE: Origin = [50, 45];

export function initialNav(): NavState {
  return { spread: 0, path: [] };
}

export function currentScene(book: Book, s: NavState): string {
  const last = s.path[s.path.length - 1];
  const id = last ? last.scene : book.spreads[s.spread];
  if (id === undefined) throw new Error(`bug: spread ${s.spread} does not exist`);
  return id;
}

/** The chain of scenes from the open spread to where the reader is now. */
export function trail(book: Book, s: NavState): string[] {
  const spread = book.spreads[s.spread];
  if (spread === undefined) throw new Error(`bug: spread ${s.spread} does not exist`);
  return [spread, ...s.path.map((p) => p.scene)];
}

export function canTurnTo(book: Book, s: NavState, to: number): boolean {
  return s.path.length === 0 && to !== s.spread && to >= 0 && to < book.spreads.length;
}

/** Pure navigation reducer. Throws on moves that the UI should never have offered. */
export function stepNav(book: Book, s: NavState, a: NavAction): NavState {
  switch (a.type) {
    case 'turn':
      if (!canTurnTo(book, s, a.to)) throw new Error(`bug: cannot turn from spread ${s.spread} to ${a.to} at depth ${s.path.length}`);
      return { spread: a.to, path: [] };
    case 'enter':
      if (!book.hasScene(a.scene)) throw new Error(`bug: enter unknown scene "${a.scene}"`);
      return { spread: s.spread, path: [...s.path, { scene: a.scene, origin: a.origin }] };
    case 'popTo':
      if (!Number.isInteger(a.depth) || a.depth < 0 || a.depth >= s.path.length) throw new Error(`bug: cannot step out to depth ${a.depth} from depth ${s.path.length}`);
      return { spread: s.spread, path: s.path.slice(0, a.depth) };
    case 'set':
      return a.nav;
  }
}
