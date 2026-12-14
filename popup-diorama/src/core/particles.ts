import type { Static } from '@sinclair/typebox';
import type { Ambient } from '../schema';

export interface Particle {
  readonly kind: 'snow' | 'motes';
  /** Position in % of the stage. */
  readonly x: number;
  readonly y: number;
  /** Diameter in px. */
  readonly size: number;
  /** Seconds for one cycle, and a (negative) start offset so they are spread out from the first frame. */
  readonly duration: number;
  readonly delay: number;
}

/** Deterministic pseudo-random numbers in [0, 1) (mulberry32). Same seed, same sequence. */
export function rng(seed: number): () => number {
  if (!Number.isInteger(seed)) throw new Error(`bug: seed must be an integer, got ${seed}`);
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Pure: where the particles of an ambient effect go, for a given seed. */
export function particles(ambient: Static<typeof Ambient> | undefined, seed: number): Particle[] {
  if (ambient === undefined) return [];
  const r = rng(seed);
  const snow = ambient.kind === 'snow';
  return Array.from({ length: ambient.count }, () => {
    const x = r() * 100;
    const y = snow ? -3 : 20 + r() * 65;
    const size = snow ? 2 + r() * 4 : 3 + r() * 3;
    const duration = snow ? 6 + r() * 8 : 2.5 + r() * 3;
    return { kind: ambient.kind, x, y, size, duration, delay: -r() * duration };
  });
}
