import type { Book } from '../book';
import type { MotionT } from '../schema';
import { STAGE_CENTRE, canTurnTo, currentScene, stepNav, type NavState, type Origin } from './nav';

/** What the book is doing right now. Everything but `idle` is an animation in progress. */
export type Phase =
  | { readonly kind: 'idle' }
  | { readonly kind: 'fold'; readonly to: number } // pieces folding flat before a page turn
  | { readonly kind: 'flip'; readonly to: number } // the leaf turning over
  | { readonly kind: 'open' } // a portal's piece reacting (doors swing) before the dive
  | { readonly kind: 'dive' } // zooming into a portal
  | { readonly kind: 'emerge' } // arriving in the new scene
  | { readonly kind: 'retreat' } // zooming out when stepping back
  | { readonly kind: 'return' }; // settling into the outer scene

/** Everything the renderer needs apart from the camera. */
export interface View {
  readonly nav: NavState;
  readonly phase: Phase;
  /** Where on the stage zooms happen (% of stage). */
  readonly origin: Origin;
  /** Colour the view fades through while diving or stepping out. */
  readonly veil: string;
  /** The piece whose hotspot was just used: it gets `is-activating` until the dive ends. */
  readonly activating: string | null;
}

export type Intent =
  | { readonly type: 'turn'; readonly to: number }
  | { readonly type: 'enter'; readonly scene: string; readonly origin: Origin; readonly veil: string; readonly piece: string }
  | { readonly type: 'home'; readonly origin: Origin; readonly veil: string; readonly piece: string | null }
  | { readonly type: 'popTo'; readonly depth: number; readonly origin: Origin; readonly veil: string }
  | { readonly type: 'jump'; readonly nav: NavState; readonly veil: string };

/** A change to make `at` ms after the plan starts. */
export interface Step {
  readonly at: number;
  readonly next: (v: View) => View;
}

/** What to show now, and what to change later. Executing it is the caller's job (side effects at the edge). */
export interface Plan {
  readonly now: View;
  readonly steps: readonly Step[];
}

export function initialView(nav: NavState, veil: string): View {
  return { nav, phase: { kind: 'idle' }, origin: STAGE_CENTRE, veil, activating: null };
}

export const isIdle = (v: View): boolean => v.phase.kind === 'idle';

const idle = (v: View): View => ({ ...v, phase: { kind: 'idle' } });

/**
 * Pure: the animation plan for an intent. Throws if the book is mid-animation or the
 * move is impossible; callers check `isIdle` and offer only possible moves.
 * `scale` multiplies every duration (0.01 for visitors who prefer reduced motion).
 */
export function plan(book: Book, v: View, intent: Intent, motion: MotionT, scale: number): Plan {
  if (!isIdle(v)) throw new Error(`bug: planned "${intent.type}" during "${v.phase.kind}"`);
  if (!(scale > 0)) throw new Error(`bug: motion scale must be positive, got ${scale}`);
  const t = (ms: number) => Math.round(ms * scale);

  switch (intent.type) {
    case 'turn': {
      if (!canTurnTo(book, v.nav, intent.to)) throw new Error(`bug: cannot turn to spread ${intent.to}`);
      const to = intent.to;
      return {
        now: { ...v, phase: { kind: 'fold', to } },
        steps: [
          { at: t(motion.foldMs), next: (x) => ({ ...x, phase: { kind: 'flip', to } }) },
          { at: t(motion.foldMs + motion.flipMs), next: (x) => idle({ ...x, nav: stepNav(book, x.nav, { type: 'turn', to }) }) },
        ],
      };
    }
    case 'enter':
    case 'home': {
      const arrive = (x: View): NavState =>
        intent.type === 'enter'
          ? stepNav(book, x.nav, { type: 'enter', scene: intent.scene, origin: intent.origin })
          : { spread: 0, path: [] };
      return {
        now: { ...v, phase: { kind: 'open' }, origin: intent.origin, veil: intent.veil, activating: intent.piece },
        steps: [
          { at: t(motion.openMs), next: (x) => ({ ...x, phase: { kind: 'dive' } }) },
          { at: t(motion.openMs + motion.diveMs), next: (x) => ({ ...x, nav: arrive(x), phase: { kind: 'emerge' }, activating: null }) },
          { at: t(motion.openMs + motion.diveMs + motion.emergeMs), next: idle },
        ],
      };
    }
    case 'popTo': {
      const entry = v.nav.path[intent.depth];
      if (!entry) throw new Error(`bug: cannot step out to depth ${intent.depth} from depth ${v.nav.path.length}`);
      return {
        now: { ...v, phase: { kind: 'retreat' }, origin: intent.origin, veil: intent.veil },
        steps: [
          {
            at: t(motion.retreatMs),
            next: (x) => ({ ...x, nav: stepNav(book, x.nav, { type: 'popTo', depth: intent.depth }), phase: { kind: 'return' }, origin: entry.origin ?? STAGE_CENTRE }),
          },
          { at: t(motion.retreatMs + motion.returnMs), next: idle },
        ],
      };
    }
    case 'jump':
      currentScene(book, intent.nav); // validates the target before animating
      return {
        now: { ...v, phase: { kind: 'dive' }, origin: STAGE_CENTRE, veil: intent.veil },
        steps: [
          { at: t(motion.diveMs), next: (x) => ({ ...x, nav: intent.nav, phase: { kind: 'emerge' } }) },
          { at: t(motion.diveMs + motion.emergeMs), next: idle },
        ],
      };
  }
}
