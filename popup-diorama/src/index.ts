/**
 * popup-diorama: a portable <popup-book> web component.
 *
 * Importing this module defines <popup-book>. Everything else is exported for hosts that
 * want to validate manifests at build time, render an outline for search engines, or
 * drive the core from their own renderer.
 */
import { PopupBookElement } from './dom/element';

export { PopupBookElement } from './dom/element';
export type { PopupActionDetail, PopupMechanismDetail, PopupNavigateDetail, PopupPanelDetail } from './dom/element';
export { mechanismPose, pullFromDrag, pullFromKey, type MechanismPose } from './core/mechanism';
export { createBook, BookError, type Book, type BookScene, type ContentsEntry } from './book';
export { toOutlineHtml } from './outline';
export * as schema from './schema';
export type * from './schema';
export { createController, browserScheduler, type Controller, type Scheduler } from './controller';
export { decodeRoute, encodeRoute } from './core/route';
export { lighting } from './core/light';
export { cameraFromDrag, initialCamera, clampCamera, type CameraState } from './core/camera';
export { plan, initialView, isIdle, type View, type Intent, type Phase } from './core/timeline';
export { layers, type Layer } from './core/layers';
export { particles, rng } from './core/particles';

PopupBookElement.define();

declare global {
  interface HTMLElementTagNameMap {
    'popup-book': PopupBookElement;
  }
}
