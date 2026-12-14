import type { MechanismT } from '../schema';

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

/** Where things are for a pull tab pulled `pull` of the way (0 at rest, 1 fully). */
export interface MechanismPose {
  /** Left edge of the tab, in px across the spread. */
  readonly tabLeft: number;
  /** How far a pull tab is drawn out of the page, in px (0 for tabs in a slot). */
  readonly tabOut: number;
  /** How far the piece is moved: right and up, in px (0 for a lever). */
  readonly shiftX: number;
  readonly shiftY: number;
  readonly pull: number;
}

export function mechanismPose(m: MechanismT, pull: number): MechanismPose {
  if (!Number.isFinite(pull)) throw new Error(`bug: pull must be finite, got ${pull}`);
  const p = clamp01(pull);
  if (m.kind === 'pull') return { tabLeft: m.tabX, tabOut: p * m.travel, shiftX: 0, shiftY: 0, pull: p };
  const tabLeft = m.tabX + p * m.travel;
  if (m.kind === 'lever') return { tabLeft, tabOut: 0, shiftX: 0, shiftY: 0, pull: p };
  if (m.path) {
    const [x, y] = alongPath(m.path, p);
    return { tabLeft, tabOut: 0, shiftX: x, shiftY: y, pull: p };
  }
  return { tabLeft, tabOut: 0, shiftX: p * (m.carry ?? m.travel), shiftY: 0, pull: p };
}

/** The point `t` (0 to 1) of the way along a polyline, measured by distance so the speed is steady. */
export function alongPath(path: readonly (readonly [number, number])[], t: number): [number, number] {
  const first = path[0];
  if (!first || path.length < 2) throw new Error('bug: a path needs at least two points');
  const legs = path.slice(1).map((pt, i) => {
    const from = path[i] as readonly [number, number];
    return { from, to: pt, len: Math.hypot(pt[0] - from[0], pt[1] - from[1]) };
  });
  const total = legs.reduce((sum, l) => sum + l.len, 0);
  if (total === 0) return [first[0], first[1]];
  let remaining = clamp01(t) * total;
  for (const leg of legs) {
    if (remaining <= leg.len || leg === legs[legs.length - 1]) {
      const f = leg.len === 0 ? 1 : Math.min(1, remaining / leg.len);
      return [leg.from[0] + (leg.to[0] - leg.from[0]) * f, leg.from[1] + (leg.to[1] - leg.from[1]) * f];
    }
    remaining -= leg.len;
  }
  throw new Error('bug: walked off the end of a path');
}

/** Pull after dragging the tab `d` book px along its axis (sideways for a slot, towards the reader for a pull) from `start`. Dragging past either end stops there. */
export function pullFromDrag(m: MechanismT, start: number, d: number): number {
  if (m.travel === 0) throw new Error('bug: a tab with no travel cannot be dragged');
  return clamp01(start + d / m.travel);
}

/** Pull after a key press on the focused tab, or null for keys the tab does not use. */
export function pullFromKey(start: number, key: string): number | null {
  switch (key) {
    case 'ArrowRight': case 'ArrowUp': return clamp01(start + 0.1);
    case 'ArrowLeft': case 'ArrowDown': return clamp01(start - 0.1);
    case 'PageUp': return clamp01(start + 0.25);
    case 'PageDown': return clamp01(start - 0.25);
    case 'Home': return 0;
    case 'End': return 1;
    default: return null;
  }
}
