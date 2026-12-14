import type { Book } from '../book';
import { currentScene } from './nav';
import type { View } from './timeline';

/**
 * One copy of a scene to draw. Normally there is a single live, 3D layer. While a page
 * turns, four flat half-scenes take over: one under each side of the leaf and one on
 * each face of it, so the folded scene really turns over with the page.
 */
export interface Layer {
  readonly key: string;
  readonly scene: string;
  readonly mode: 'live' | 'flat';
  /** Which half of the spread this layer shows. */
  readonly side: 'both' | 'L' | 'R';
  readonly role: 'live' | 'under' | 'leaf-front' | 'leaf-back';
  /** Direction of the turn, for leaf layers. */
  readonly dir: 'next' | 'prev' | null;
  /** The live scene's pieces are folding flat. */
  readonly folding: boolean;
}

export function layers(book: Book, v: View): Layer[] {
  const cur = currentScene(book, v.nav);
  if (v.phase.kind !== 'flip') {
    return [{ key: 'live', scene: cur, mode: 'live', side: 'both', role: 'live', dir: null, folding: v.phase.kind === 'fold' }];
  }
  const target = book.spreads[v.phase.to];
  if (target === undefined) throw new Error(`bug: flipping to missing spread ${v.phase.to}`);
  const flat = (key: string, scene: string, side: 'L' | 'R', role: Layer['role'], dir: Layer['dir']): Layer =>
    ({ key, scene, mode: 'flat', side, role, dir, folding: false });
  return v.phase.to > v.nav.spread
    ? [flat('under-l', cur, 'L', 'under', null), flat('under-r', target, 'R', 'under', null), flat('leaf-front', cur, 'R', 'leaf-front', 'next'), flat('leaf-back', target, 'L', 'leaf-back', 'next')]
    : [flat('under-l', target, 'L', 'under', null), flat('under-r', cur, 'R', 'under', null), flat('leaf-front', cur, 'L', 'leaf-front', 'prev'), flat('leaf-back', target, 'R', 'leaf-back', 'prev')];
}
