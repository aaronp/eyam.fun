import type { Book } from './book';
import { clampCamera, initialCamera, type CameraState } from './core/camera';
import { currentScene, type NavState } from './core/nav';
import { initialView, isIdle, plan, type Intent, type View } from './core/timeline';

/** Runs `run` after `ms`; returns a function that cancels it. Injected so tests control time. */
export interface Scheduler {
  after(ms: number, run: () => void): () => void;
}

export const browserScheduler: Scheduler = {
  after(ms, run) {
    const id = setTimeout(run, ms);
    return () => clearTimeout(id);
  },
};

export type Listener = (view: View, camera: CameraState) => void;

export interface Controller {
  readonly book: Book;
  view(): View;
  camera(): CameraState;
  subscribe(listener: Listener): () => void;
  /** Start an animated move. Returns false (and does nothing) while another animation runs. */
  run(intent: Intent): boolean;
  setCamera(c: CameraState): void;
  dispose(): void;
}

export interface ControllerOptions {
  readonly book: Book;
  readonly scheduler: Scheduler;
  /** Multiplies all durations: 1 normally, 0.01 for reduced motion. */
  readonly motionScale: number;
  /** Where to open the book. */
  readonly nav: NavState;
}

/** The only stateful part of the core: holds the view and camera, and executes plans. */
export function createController(opts: ControllerOptions): Controller {
  const { book, scheduler, motionScale } = opts;
  currentScene(book, opts.nav); // fail fast on a bad starting place
  let view = initialView(opts.nav, book.scene(currentScene(book, opts.nav)).paper);
  let camera = initialCamera(book.manifest.camera);
  let pending: (() => void)[] = [];
  const listeners = new Set<Listener>();
  const emit = () => listeners.forEach((l) => l(view, camera));

  return {
    book,
    view: () => view,
    camera: () => camera,
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    run(intent) {
      if (!isIdle(view)) return false;
      const p = plan(book, view, intent, book.manifest.motion, motionScale);
      view = p.now;
      pending = p.steps.map((step) =>
        scheduler.after(step.at, () => {
          view = step.next(view);
          emit();
        }),
      );
      emit();
      return true;
    },
    setCamera(c) {
      camera = clampCamera(book.manifest.camera, c);
      emit();
    },
    dispose() {
      pending.forEach((cancel) => cancel());
      pending = [];
      listeners.clear();
    },
  };
}
