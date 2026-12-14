import type { CameraT } from '../schema';

/** Where the viewer looks from: tilt (pitch) and turn (yaw), in degrees. */
export interface CameraState {
  readonly pitch: number;
  readonly yaw: number;
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

export function clampCamera(cfg: CameraT, c: CameraState): CameraState {
  if (!Number.isFinite(c.pitch) || !Number.isFinite(c.yaw)) throw new Error(`bug: camera is not finite (${c.pitch}, ${c.yaw})`);
  return { pitch: clamp(c.pitch, cfg.pitchMin, cfg.pitchMax), yaw: clamp(c.yaw, cfg.yawMin, cfg.yawMax) };
}

export function initialCamera(cfg: CameraT): CameraState {
  return clampCamera(cfg, { pitch: cfg.pitch, yaw: cfg.yaw });
}

/**
 * Camera for a drag that began at `start` and has moved (dx, dy) screen px.
 * Drag up looks more from above (the far edge tips away); drag right swings the book right.
 */
export function cameraFromDrag(cfg: CameraT, start: CameraState, dx: number, dy: number): CameraState {
  const c = clampCamera(cfg, { pitch: start.pitch - dy * cfg.pitchPerPx, yaw: start.yaw + dx * cfg.yawPerPx });
  return { pitch: Math.round(c.pitch * 10) / 10, yaw: Math.round(c.yaw * 10) / 10 };
}
