import type { LightT } from '../schema';
import type { CameraState } from './camera';

/** CSS values that fake lighting for one camera angle. */
export interface Lighting {
  /** `filter` for a standing piece: a cast shadow plus brightness. */
  readonly pieceFilter: string;
  /** `filter` for a piece folded flat on the page. */
  readonly flatFilter: string;
  /** Translucent colour laid over the pages: darker or lighter than as painted. */
  readonly pageTint: string;
  /** A soft glint across the paper: its centre (% across the spread) and strength. */
  readonly sheenCentre: number;
  readonly sheenAlpha: number;
}

type Vec = readonly [number, number, number];
const RAD = Math.PI / 180;
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const lambert = (n: Vec, l: Vec) => Math.max(0, n[0] * l[0] + n[1] * l[1] + n[2] * l[2]);

/** Pieces stand facing the viewer, so their normal turns only with yaw. */
const pieceNormal = (yaw: number): Vec => [Math.sin(yaw * RAD), 0, Math.cos(yaw * RAD)];
/** The page lies tilted by pitch, then the whole book turns by yaw. */
const pageNormal = (c: CameraState): Vec => [
  Math.cos(c.pitch * RAD) * Math.sin(c.yaw * RAD),
  -Math.sin(c.pitch * RAD),
  Math.cos(c.pitch * RAD) * Math.cos(c.yaw * RAD),
];

const FLAT_SHADOW = 'drop-shadow(1px 1px 1px rgba(0,0,0,.25))';

/**
 * Pure: shading for `camera`, relative to `reference` (the book's starting view), so the
 * starting view looks exactly as painted and moving away from it shades the paper.
 */
export function lighting(cfg: LightT, camera: CameraState, reference: CameraState): Lighting {
  if (!cfg.enabled) {
    return { pieceFilter: 'drop-shadow(3px 3px 2px rgba(0,0,0,.22))', flatFilter: FLAT_SHADOW, pageTint: 'rgba(0,0,0,0)', sheenCentre: 50, sheenAlpha: 0 };
  }
  const len = Math.hypot(...cfg.direction);
  if (len === 0) throw new Error('bug: light direction is the zero vector');
  const l: Vec = [cfg.direction[0] / len, cfg.direction[1] / len, cfg.direction[2] / len];

  const brightness = clamp(1 + (lambert(pieceNormal(camera.yaw), l) - lambert(pieceNormal(reference.yaw), l)) * 0.6, 0.72, 1.2);

  // The light as seen from a piece (rotated by -yaw). The more it grazes the piece, the
  // longer the shadow, which falls away from the light.
  const y = camera.yaw * RAD;
  const lx = Math.cos(y) * l[0] - Math.sin(y) * l[2];
  const lz = Math.sin(y) * l[0] + Math.cos(y) * l[2];
  const grazing = Math.max(lz, 0.15);
  const sx = clamp((-lx / grazing) * 4, -16, 16);
  const sy = clamp((-l[1] / grazing) * 3, -12, 12);
  const blur = 2 + Math.hypot(sx, sy) * 0.22;
  const alpha = clamp(0.18 + (1 - grazing) * 0.12, 0.18, 0.3);
  const b = brightness.toFixed(3);

  const pageDelta = lambert(pageNormal(camera), l) - lambert(pageNormal(reference), l);
  const pageTint = pageDelta < 0
    ? `rgba(0,0,0,${Math.min(0.26, -pageDelta * 0.75).toFixed(3)})`
    : `rgba(255,255,255,${Math.min(0.18, pageDelta * 0.6).toFixed(3)})`;

  return {
    pieceFilter: `drop-shadow(${sx.toFixed(1)}px ${sy.toFixed(1)}px ${blur.toFixed(1)}px rgba(0,0,0,${alpha.toFixed(2)})) brightness(${b})`,
    flatFilter: `${FLAT_SHADOW} brightness(${b})`,
    pageTint,
    sheenCentre: 50 - (camera.yaw - reference.yaw) * 1.4 + (camera.pitch - reference.pitch) * 0.8,
    sheenAlpha: 0.12,
  };
}
