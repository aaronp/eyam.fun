import { createBook, type Book } from '../book';
import { browserScheduler, createController, type Controller } from '../controller';
import { cameraFromDrag, initialCamera, type CameraState } from '../core/camera';
import { layers, type Layer } from '../core/layers';
import { lighting } from '../core/light';
import { STAGE_CENTRE, currentScene, trail, type NavState, type Origin } from '../core/nav';
import { particles } from '../core/particles';
import { decodeRoute, encodeRoute } from '../core/route';
import { isIdle, type View } from '../core/timeline';
import type { ActionT, PanelT } from '../schema';
import { ICONS, h, icon, pullKey, renderBlocks, renderLayer, renderParticles, type HotspotRef } from './render';
import { mechanismPose, pullFromDrag, pullFromKey } from '../core/mechanism';
import { styles } from './styles';

/** Detail of the cancelable `popup-action` event, fired before any hotspot does its thing. */
export interface PopupActionDetail {
  readonly action: ActionT;
  readonly from: HotspotRef;
}
/** Detail of `popup-navigate`, fired whenever the reader arrives somewhere. */
export interface PopupNavigateDetail {
  readonly route: string;
  readonly scene: string;
  readonly title: string;
}
/** Detail of `popup-mechanism`, fired as a pull tab moves. */
export interface PopupMechanismDetail {
  readonly scene: string;
  readonly piece: string;
  /** 0 at rest, 1 pulled fully. */
  readonly pull: number;
}
/** Detail of `popup-panel`, fired when a panel opens or closes. */
export interface PopupPanelDetail {
  readonly panel: string;
  readonly open: boolean;
}

interface Parts {
  readonly frame: HTMLElement;
  readonly crumbs: HTMLOListElement;
  readonly viewport: HTMLElement;
  readonly stage: HTMLElement;
  readonly zoom: HTMLElement;
  readonly book: HTMLElement;
  readonly layers: HTMLElement;
  readonly particles: HTMLElement;
  readonly veil: HTMLElement;
  readonly title: HTMLHeadingElement;
  readonly summary: HTMLParagraphElement;
  readonly hint: HTMLParagraphElement;
  readonly readMore: HTMLButtonElement;
  readonly dots: HTMLElement;
  readonly where: HTMLElement;
  readonly left: HTMLElement;
  readonly right: HTMLElement;
  readonly dialog: HTMLDialogElement;
  readonly live: HTMLElement;
}

const STAGE_MARGIN_X = 120;

/**
 * <popup-book>: a pop-up book you can turn, tilt and walk into.
 *
 * Give it a book with the `manifest` property (an object) or the `src` attribute (a JSON URL).
 * Attributes: `routing="hash"` keeps the place in the URL (#/spread/scene); `seed` (integer)
 * places particles; `motion="reduce"` forces reduced motion (otherwise the visitor's setting).
 * Events: `popup-navigate`, `popup-action` (cancelable), `popup-panel`, `popup-error`.
 */
export class PopupBookElement extends HTMLElement {
  static define(tag = 'popup-book'): void {
    if (!customElements.get(tag)) customElements.define(tag, PopupBookElement);
  }

  static get observedAttributes(): string[] {
    return ['src'];
  }

  readonly #root: ShadowRoot;
  #book: Book | null = null;
  #ctl: Controller | null = null;
  #parts: Parts | null = null;
  #cleanups: (() => void)[] = [];
  #layersKey = '';
  #sceneKey = '';
  #navKey = '';
  #drag: { x: number; y: number; start: CameraState; moved: boolean; id: number } | null = null;
  #pendingCamera: CameraState | null = null;
  #raf = 0;
  #suppressClick = false;
  #opener: HTMLElement | null = null;
  #openPanel: string | null = null;
  /** How far each pull tab is pulled, by scene/piece. Kept while the page is open, so tabs stay where they were left. */
  readonly #pulls = new Map<string, number>();
  #tug: { scene: string; piece: string; x: number; y: number; start: number; id: number; pxPerScreenPx: number } | null = null;

  constructor() {
    super();
    this.#root = this.attachShadow({ mode: 'open' });
  }

  // ------------------------------------------------------------ public API

  /** Set the book from a manifest object. Throws BookError (and shows it) if it is invalid. */
  set manifest(input: unknown) {
    try {
      this.#book = createBook(input);
    } catch (e) {
      this.#showError(e);
      throw e;
    }
    if (this.isConnected) this.#mount();
  }

  get book(): Book | null {
    return this.#book;
  }

  /** Turn one page forward (1) or back (-1). Returns false if it could not. */
  turn(dir: 1 | -1): boolean {
    const ctl = this.#need();
    const to = ctl.view().nav.spread + dir;
    if (ctl.view().nav.path.length || to < 0 || to >= ctl.book.spreads.length) return false;
    return ctl.run({ type: 'turn', to });
  }

  /** Go to a route such as "/village/church". Returns the reason when the route is not in the book. */
  go(route: string): { ok: true } | { ok: false; reason: string } {
    const ctl = this.#need();
    const r = decodeRoute(ctl.book, route);
    if (!r.ok) return r;
    this.#jump(r.nav);
    return { ok: true };
  }

  /** Step out of the current scene, if inside one. */
  stepOut(): boolean {
    const ctl = this.#need();
    const depth = ctl.view().nav.path.length;
    if (depth === 0) return false;
    return ctl.run({ type: 'popTo', depth: depth - 1, origin: STAGE_CENTRE, veil: this.#tableColour() });
  }

  openPanel(id: string): void {
    this.#showPanel(id, null);
  }

  closePanel(): void {
    this.#parts?.dialog.close();
  }

  // ------------------------------------------------------------ lifecycle

  connectedCallback(): void {
    if (this.#book) this.#mount();
    else if (this.getAttribute('src')) void this.#fetchManifest(this.getAttribute('src') as string);
  }

  disconnectedCallback(): void {
    this.#unmount();
  }

  attributeChangedCallback(name: string, old: string | null, value: string | null): void {
    if (name === 'src' && value && value !== old && this.isConnected) void this.#fetchManifest(value);
  }

  async #fetchManifest(url: string): Promise<void> {
    try {
      const res = await fetch(url);
      if (!res.ok) throw new Error(`Could not load the book from ${url}: HTTP ${res.status}`);
      this.manifest = await res.json();
    } catch (e) {
      this.#showError(e);
    }
  }

  #need(): Controller {
    if (!this.#ctl) throw new Error('popup-book: no book yet; set `manifest` or `src` first');
    return this.#ctl;
  }

  #showError(e: unknown): void {
    this.#unmount();
    const message = e instanceof Error ? e.message : String(e);
    this.#root.replaceChildren(h('style', {}, styles), h('div', { class: 'error', role: 'alert' }, message));
    this.dispatchEvent(new CustomEvent('popup-error', { detail: { message }, bubbles: true, composed: true }));
  }

  #motionScale(): number {
    const attr = this.getAttribute('motion');
    if (attr !== null && attr !== 'reduce' && attr !== 'full') throw new Error(`popup-book: motion="${attr}" must be "reduce" or "full"`);
    const reduce = attr === 'reduce' || (attr === null && typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches);
    return reduce ? 0.01 : 1;
  }

  #seed(): number {
    const raw = this.getAttribute('seed');
    if (raw === null) return 1;
    const n = Number(raw);
    if (!Number.isInteger(n)) throw new Error(`popup-book: seed="${raw}" must be an integer`);
    return n;
  }

  #routing(): boolean {
    const r = this.getAttribute('routing');
    if (r !== null && r !== 'hash') throw new Error(`popup-book: routing="${r}" must be "hash" (or left out)`);
    return r === 'hash';
  }

  #initialNav(book: Book): NavState {
    if (!this.#routing() || location.hash.length <= 1) return { spread: 0, path: [] };
    const r = decodeRoute(book, location.hash);
    if (r.ok) return r.nav;
    // A bad link is not a crash: open at the start, and say so.
    console.warn(`popup-book: ${r.reason}; opening at the start`);
    this.dispatchEvent(new CustomEvent('popup-route-error', { detail: { route: location.hash, reason: r.reason }, bubbles: true, composed: true }));
    return { spread: 0, path: [] };
  }

  #mount(): void {
    const book = this.#book;
    if (!book) throw new Error('bug: mount without a book');
    this.#unmount();
    const scale = this.#motionScale();
    this.#ctl = createController({ book, scheduler: browserScheduler, motionScale: scale, nav: this.#initialNav(book) });
    this.#parts = this.#build(book, scale);
    this.#cleanups.push(this.#ctl.subscribe((v, c) => this.#render(v, c)));
    this.#wire();
    this.#render(this.#ctl.view(), this.#ctl.camera());
  }

  #unmount(): void {
    this.#cleanups.forEach((f) => f());
    this.#cleanups = [];
    this.#ctl?.dispose();
    this.#ctl = null;
    this.#parts = null;
    this.#layersKey = this.#sceneKey = this.#navKey = '';
    cancelAnimationFrame(this.#raf);
  }

  // ------------------------------------------------------------ building

  #build(book: Book, motionScale: number): Parts {
    const m = book.manifest;
    const cam = m.camera;
    const stageW = book.spreadWidth + STAGE_MARGIN_X * 2;
    const stageH = Math.round(book.pageHeight * 1.135);
    const ms = (n: number) => `${Math.round(n * motionScale)}ms`;
    const vars: Record<string, string> = {
      '--table': m.theme.table, '--cover': m.theme.cover, '--ink': m.theme.ink, '--muted': m.theme.muted, '--accent': m.theme.accent,
      '--panel': m.theme.panel, '--panel-ink': m.theme.panelInk, '--font-display': m.theme.fontDisplay, '--font-body': m.theme.fontBody,
      '--stage-w': `${stageW}px`, '--stage-h': `${stageH}px`, '--book-left': `${STAGE_MARGIN_X}px`, '--book-top': `${Math.round(book.pageHeight * 0.186)}px`,
      '--page-w': `${book.pageWidth}px`, '--page-h': `${book.pageHeight}px`, '--spread-w': `${book.spreadWidth}px`,
      '--rise-ms': ms(m.motion.riseMs), '--fold-ms': ms(m.motion.foldMs), '--flip-ms': ms(m.motion.flipMs), '--dive-ms': ms(m.motion.diveMs),
      '--emerge-ms': ms(m.motion.emergeMs), '--retreat-ms': ms(m.motion.retreatMs), '--return-ms': ms(m.motion.returnMs),
      '--scale': '1', '--viewport-h': `${stageH}px`,
    };
    Object.entries(vars).forEach(([k, v]) => this.style.setProperty(k, v));


    const crumbs = h('ol', { class: 'crumbs' });
    const stage = h('div', { class: 'stage', part: 'stage' });
    const zoom = h('div', { class: 'zoom' });
    const bookEl = h('div', { class: 'book' });
    const layersEl = h('div', { class: 'layers' });
    const particlesEl = h('div', { class: 'particles', 'aria-hidden': 'true' });
    const veil = h('div', { class: 'veil' });
    bookEl.append(h('div', { class: 'cover' }), h('div', { class: 'edge' }), h('div', { class: 'page l' }), h('div', { class: 'page r' }), h('div', { class: 'gutter' }), h('div', { class: 'shade' }), layersEl);
    zoom.append(h('div', { class: 'persp' }, bookEl), particlesEl);
    stage.append(zoom, veil);
    const viewport = h('div', { class: 'viewport' }, stage);

    const title = h('h2', {});
    const summary = h('p', { class: 'summary' });
    const hint = h('p', { class: 'hint' });
    const readMore = h('button', { type: 'button', class: 'linkish', 'data-do': 'read' }, 'Read more');
    const dots = h('span', { class: 'dots', role: 'group', 'aria-label': 'Pages' });
    const where = h('span', {});
    const left = h('div', { class: 'side' });
    const right = h('div', { class: 'side' });
    const dialog = h('dialog', { class: 'panel' });
    const live = h('p', { class: 'sr-only', 'aria-live': 'polite' });

    const bar = h('header', { class: 'bar', part: 'bar' },
      h('nav', { 'aria-label': `${book.title}: where you are` }, crumbs),
      h('div', { class: 'tools' },
        cam.freeLook ? h('button', { type: 'button', class: 'chip', 'data-do': 'reset' }, 'Reset view') : null,
        h('button', { type: 'button', class: 'chip', 'data-do': 'contents', 'aria-haspopup': 'dialog' }, 'Contents'),
      ),
    );
    const caption = h('div', { class: 'caption', part: 'caption' },
      h('div', { class: 'mid' }, title, summary, hint, h('div', { class: 'meta' }, dots, where, readMore)),
    );
    // The turn buttons sit either side of the book.
    const row = h('div', { class: 'row' }, left, viewport, right);
    const frame = h('section', { class: cam.freeLook ? 'frame' : 'frame freeze', 'aria-label': book.title }, bar, row, caption, dialog, live);
    const extra = m.css ? h('style', {}, m.css) : null;
    this.#root.replaceChildren(h('style', {}, styles), ...(extra ? [extra] : []), frame);

    return { frame, crumbs, viewport, stage, zoom, book: bookEl, layers: layersEl, particles: particlesEl, veil, title, summary, hint, readMore, dots, where, left, right, dialog, live };
  }

  #wire(): void {
    const p = this.#parts;
    const ctl = this.#ctl;
    if (!p || !ctl) throw new Error('bug: wire before build');
    const on = <K extends keyof HTMLElementEventMap>(el: EventTarget, type: K, fn: (e: HTMLElementEventMap[K]) => void) => {
      el.addEventListener(type, fn as EventListener);
      this.#cleanups.push(() => el.removeEventListener(type, fn as EventListener));
    };

    // Fit the stage to the width we are given, and to the window's height so the bar and caption stay in view.
    // Space above the book counts only when the book starts within the first screen (under a site header, say).
    const chrome = [p.frame.querySelector<HTMLElement>('.bar'), p.frame.querySelector<HTMLElement>('.caption')];
    const fit = () => {
      const stageW = ctl.book.spreadWidth + STAGE_MARGIN_X * 2;
      const stageH = Math.round(ctl.book.pageHeight * 1.135);
      const top = this.getBoundingClientRect().top + scrollY;
      const roomH = innerHeight - (top < innerHeight ? Math.max(0, top) : 0) - chrome.reduce((n, el) => n + (el?.offsetHeight ?? 0), 0);
      const s = Math.min(1.35, p.viewport.clientWidth / stageW, roomH > 0 ? roomH / stageH : Infinity);
      if (!(s > 0)) return; // not laid out yet
      this.style.setProperty('--scale', s.toFixed(4));
      this.style.setProperty('--viewport-h', `${Math.round(stageH * s)}px`);
    };
    if (typeof ResizeObserver === 'function') {
      const ro = new ResizeObserver(fit);
      ro.observe(p.viewport);
      this.#cleanups.push(() => ro.disconnect());
    }
    on(window, 'resize', fit);
    fit();

    // Clicks: hotspots and chrome buttons, by delegation.
    on(p.frame, 'click', (e) => {
      const target = e.target as HTMLElement;
      const hotspot = target.closest<HTMLButtonElement>('.hotspot');
      if (hotspot) {
        if (this.#suppressClick) return;
        this.#activate({ scene: hotspot.dataset.scene!, piece: hotspot.dataset.piece!, hotspot: hotspot.dataset.hotspot! }, hotspot);
        return;
      }
      const btn = target.closest<HTMLButtonElement>('[data-do]');
      if (!btn) return;
      const v = ctl.view();
      switch (btn.dataset.do) {
        case 'prev': ctl.run({ type: 'turn', to: v.nav.spread - 1 }); break;
        case 'next': ctl.run({ type: 'turn', to: v.nav.spread + 1 }); break;
        case 'page': { const to = Number(btn.dataset.spread); if (to !== v.nav.spread) ctl.run({ type: 'turn', to }); break; }
        case 'out': this.stepOut(); break;
        case 'crumb': {
          const depth = Number(btn.dataset.depth);
          ctl.run({ type: 'popTo', depth, origin: STAGE_CENTRE, veil: this.#tableColour() });
          break;
        }
        case 'reset': ctl.setCamera(initialCamera(ctl.book.manifest.camera)); break;
        case 'contents': this.#showContents(btn); break;
        case 'read': this.#showReading(btn); break;
        case 'close': p.dialog.close(); break;
        case 'goto': {
          p.dialog.close();
          this.go(btn.dataset.route!);
          break;
        }
        default: throw new Error(`bug: unknown button action "${btn.dataset.do}"`);
      }
    });

    // Drag to look around. A press that moves less than 5px is still a click.
    on(p.stage, 'pointerdown', (e) => {
      const tab = (e.target as HTMLElement).closest<HTMLElement>('.live .tab');
      if (tab) {
        if (e.button !== 0 || !isIdle(ctl.view())) return;
        const scene = tab.dataset.scene!, piece = tab.dataset.piece!;
        const bookWidth = p.book.getBoundingClientRect().width;
        this.#tug = { scene, piece, x: e.clientX, y: e.clientY, start: this.#pulls.get(pullKey(scene, piece)) ?? 0, id: e.pointerId, pxPerScreenPx: bookWidth > 0 ? ctl.book.spreadWidth / bookWidth : 1 };
        tab.setPointerCapture(e.pointerId);
        p.stage.classList.add('tugging');
        e.preventDefault();
        return;
      }
      if (!ctl.book.manifest.camera.freeLook || e.button !== 0 || !isIdle(ctl.view())) return;
      this.#drag = { x: e.clientX, y: e.clientY, start: ctl.camera(), moved: false, id: e.pointerId };
    });
    on(p.stage, 'pointermove', (e) => {
      const t = this.#tug;
      if (t && e.pointerId === t.id) {
        const m = this.#mechanism(t.scene, t.piece);
        const along = m.kind === 'pull' ? e.clientY - t.y : e.clientX - t.x; // a pull tab comes out towards the reader: down the screen
        this.#setPull(t.scene, t.piece, pullFromDrag(m, t.start, along * t.pxPerScreenPx));
        return;
      }
      const d = this.#drag;
      if (!d || e.pointerId !== d.id) return;
      const dx = e.clientX - d.x;
      const dy = e.clientY - d.y;
      if (!d.moved) {
        if (Math.hypot(dx, dy) < 5) return;
        d.moved = true;
        p.stage.setPointerCapture(e.pointerId);
        p.stage.classList.add('dragging');
      }
      this.#pendingCamera = cameraFromDrag(ctl.book.manifest.camera, d.start, dx, dy);
      if (!this.#raf) {
        this.#raf = requestAnimationFrame(() => {
          this.#raf = 0;
          if (this.#pendingCamera) ctl.setCamera(this.#pendingCamera);
        });
      }
    });
    const endDrag = () => {
      if (this.#tug) {
        this.#tug = null;
        p.stage.classList.remove('tugging');
        return;
      }
      const d = this.#drag;
      this.#drag = null;
      if (!d?.moved) return;
      p.stage.classList.remove('dragging');
      this.#suppressClick = true;
      setTimeout(() => { this.#suppressClick = false; }, 0);
    };
    on(p.stage, 'pointerup', endDrag);
    on(p.stage, 'pointercancel', endDrag);

    // Keys, when focus is inside the book.
    on(this, 'keydown', (e) => {
      const origin = e.composedPath()[0] as HTMLElement | undefined;
      if (origin && (origin.tagName === 'INPUT' || origin.tagName === 'TEXTAREA' || origin.isContentEditable)) return;
      if (p.dialog.open) return; // the dialog handles Escape itself
      if (origin?.classList.contains('tab') && origin.dataset.piece) {
        const scene = origin.dataset.scene!, piece = origin.dataset.piece;
        const next = pullFromKey(this.#pulls.get(pullKey(scene, piece)) ?? 0, e.key);
        if (next !== null) {
          e.preventDefault();
          if (isIdle(ctl.view())) this.#setPull(scene, piece, next);
          return;
        }
      }
      const v = ctl.view();
      if (e.key === 'ArrowRight' && this.turn(1)) e.preventDefault();
      else if (e.key === 'ArrowLeft' && this.turn(-1)) e.preventDefault();
      else if (e.key === 'Escape' && v.nav.path.length && this.stepOut()) e.preventDefault();
    });

    on(p.dialog, 'close', () => {
      if (this.#openPanel) this.dispatchEvent(new CustomEvent<PopupPanelDetail>('popup-panel', { detail: { panel: this.#openPanel, open: false }, bubbles: true, composed: true }));
      this.#openPanel = null;
      p.dialog.replaceChildren();
      this.#opener?.focus();
      this.#opener = null;
    });

    if (this.#routing()) {
      const onHash = () => {
        const r = decodeRoute(ctl.book, location.hash);
        if (!r.ok) {
          console.warn(`popup-book: ${r.reason}`);
          this.dispatchEvent(new CustomEvent('popup-route-error', { detail: { route: location.hash, reason: r.reason }, bubbles: true, composed: true }));
          return;
        }
        if (encodeRoute(ctl.book, r.nav) !== encodeRoute(ctl.book, ctl.view().nav)) this.#jump(r.nav);
      };
      window.addEventListener('hashchange', onHash);
      this.#cleanups.push(() => window.removeEventListener('hashchange', onHash));
    }
  }

  // ------------------------------------------------------------ pull tabs

  #mechanism(scene: string, piece: string) {
    const m = this.#need().book.scene(scene).pieces.find((x) => x.id === piece)?.mechanism;
    if (!m) throw new Error(`bug: ${scene}.${piece} has no pull tab`);
    return m;
  }

  /** Move a pull tab: update the live scene in place (no rebuild) and tell the host. */
  #setPull(scene: string, piece: string, pull: number): void {
    const p = this.#parts;
    if (!p) throw new Error('bug: pull before build');
    const pose = mechanismPose(this.#mechanism(scene, piece), pull);
    this.#pulls.set(pullKey(scene, piece), pose.pull);
    const live = p.layers.querySelector(`.live .scene[data-scene="${CSS.escape(scene)}"]`);
    const pieceEl = live?.querySelector<HTMLElement>(`.pop[data-piece="${CSS.escape(piece)}"]`);
    const tabEl = live?.querySelector<HTMLElement>(`.tab[data-piece="${CSS.escape(piece)}"]`);
    if (!pieceEl || !tabEl) return; // the scene is not on show (e.g. mid page-turn)
    pieceEl.style.setProperty('--pull', String(pose.pull));
    pieceEl.style.setProperty('--sx', `${pose.shiftX}px`);
    pieceEl.style.setProperty('--sy', `${-pose.shiftY}px`);
    tabEl.style.left = `${pose.tabLeft}px`;
    tabEl.style.setProperty('--out', `${pose.tabOut}px`);
    const pct = Math.round(pose.pull * 100);
    tabEl.setAttribute('aria-valuenow', String(pct));
    tabEl.setAttribute('aria-valuetext', `${pct}% ${tabEl.classList.contains('pull') ? 'out' : 'pulled'}`);
    this.dispatchEvent(new CustomEvent<PopupMechanismDetail>('popup-mechanism', { detail: { scene, piece, pull: pose.pull }, bubbles: true, composed: true }));
  }

  // ------------------------------------------------------------ actions

  #tableColour(): string {
    return this.#need().book.manifest.theme.table;
  }

  #originOf(el: Element): Origin {
    const stage = this.#parts?.stage;
    if (!stage) throw new Error('bug: measuring before build');
    const s = stage.getBoundingClientRect();
    const b = el.getBoundingClientRect();
    if (s.width === 0 || s.height === 0) return STAGE_CENTRE; // not laid out (e.g. hidden): zoom from the middle
    return [((b.left + b.width / 2 - s.left) / s.width) * 100, ((b.top + b.height / 2 - s.top) / s.height) * 100];
  }

  #jump(nav: NavState): void {
    const ctl = this.#need();
    ctl.run({ type: 'jump', nav, veil: ctl.book.scene(currentScene(ctl.book, nav)).paper });
  }

  #activate(ref: HotspotRef, el: HTMLElement): void {
    const ctl = this.#need();
    const book = ctl.book;
    const hs = book.scene(ref.scene).pieces.find((p) => p.id === ref.piece)?.hotspots.find((x) => x.id === ref.hotspot);
    if (!hs) throw new Error(`bug: clicked unknown hotspot ${ref.scene}/${ref.piece}/${ref.hotspot}`);
    if (!isIdle(ctl.view())) return;
    const proceed = this.dispatchEvent(new CustomEvent<PopupActionDetail>('popup-action', { detail: { action: hs.action, from: ref }, bubbles: true, composed: true, cancelable: true }));
    if (!proceed) return;
    const a = hs.action;
    const v = ctl.view();
    switch (a.type) {
      case 'enter':
        ctl.run({ type: 'enter', scene: a.scene, origin: this.#originOf(el), veil: a.veil ?? book.scene(a.scene).paper, piece: ref.piece });
        return;
      case 'exit':
        if (v.nav.path.length === 0) throw new Error(`scenes.${ref.scene}.${ref.piece}.${ref.hotspot}: "exit" used on a spread, which has nothing to step out of`);
        ctl.run({ type: 'popTo', depth: v.nav.path.length - 1, origin: this.#originOf(el), veil: this.#tableColour() });
        return;
      case 'home':
        ctl.run({ type: 'home', origin: this.#originOf(el), veil: book.scene(book.spreads[0]!).paper, piece: ref.piece });
        return;
      case 'spread': {
        const to = book.spreads.indexOf(a.spread);
        if (v.nav.path.length === 0 && to !== v.nav.spread) ctl.run({ type: 'turn', to });
        else this.#jump({ spread: to, path: [] });
        return;
      }
      case 'panel':
        this.#showPanel(a.panel, el);
        return;
      case 'link':
        if (a.newTab) window.open(a.href, '_blank', 'noopener');
        else location.assign(a.href);
        return;
    }
  }

  #present(name: string, width: number | null, body: HTMLElement, bare: boolean, opener: HTMLElement | null): void {
    const p = this.#parts;
    if (!p) throw new Error('bug: panel before build');
    this.#opener = opener;
    const close = h('button', { type: 'button', class: 'close', 'data-do': 'close', 'aria-label': 'Close' }, icon(ICONS.close));
    const sheet = h('div', { class: bare ? 'sheet bare' : 'sheet' }, close, body);
    p.dialog.replaceChildren(sheet);
    p.dialog.setAttribute('aria-label', name);
    p.dialog.style.setProperty('--panel-w', width ? `${width}px` : '720px');
    if (opener) {
      const r = opener.getBoundingClientRect();
      p.dialog.style.transformOrigin = `${r.left + r.width / 2}px ${r.top + r.height / 2}px`;
    }
    if (!p.dialog.open) p.dialog.showModal();
    close.focus();
  }

  #showPanel(id: string, opener: HTMLElement | null): void {
    const panel: PanelT = this.#need().book.panel(id);
    if (panel.kind === 'text') {
      const body = h('div', { class: panel.skin ? `text ${panel.skin}` : 'text' }, h('h2', {}, panel.title), renderBlocks(panel.blocks));
      this.#present(panel.title, null, body, false, opener);
    } else {
      if (!customElements.get(panel.tag)) throw new Error(`panels.${id}: <${panel.tag}> is not defined; define it before opening the panel`);
      const el = document.createElement(panel.tag);
      Object.entries(panel.attributes).forEach(([k, v]) => el.setAttribute(k, v));
      this.#present(panel.title, panel.width, el, true, opener);
    }
    this.#openPanel = id;
    this.dispatchEvent(new CustomEvent<PopupPanelDetail>('popup-panel', { detail: { panel: id, open: true }, bubbles: true, composed: true }));
  }

  #showReading(opener: HTMLElement): void {
    const ctl = this.#need();
    const scene = ctl.book.scene(currentScene(ctl.book, ctl.view().nav));
    this.#present(scene.title, null, h('div', { class: 'text' }, h('h2', {}, scene.title), renderBlocks(scene.body)), false, opener);
  }

  #showContents(opener: HTMLElement): void {
    const ctl = this.#need();
    const here = encodeRoute(ctl.book, ctl.view().nav);
    const items = ctl.book.contents.map((c) => {
      const route = '/' + c.route.join('/');
      return h('li', {}, h('button', { type: 'button', 'data-do': 'goto', 'data-route': route, 'aria-current': route === here ? 'page' : null, style: `padding-left:${12 + c.depth * 22}px` }, c.title));
    });
    this.#present('Contents', null, h('div', { class: 'contents' }, h('h2', {}, 'Contents'), h('ol', {}, ...items)), false, opener);
  }

  // ------------------------------------------------------------ rendering

  #render(v: View, camera: CameraState): void {
    const p = this.#parts;
    const ctl = this.#ctl;
    if (!p || !ctl) return;
    const book = ctl.book;
    const m = book.manifest;
    const sceneId = currentScene(book, v.nav);
    const scene = book.scene(sceneId);

    // Camera and light: CSS variables only, so dragging never rebuilds anything.
    const light = lighting(m.light, camera, initialCamera(m.camera));
    const b = p.book.style;
    b.setProperty('--pitch', `${camera.pitch}deg`);
    b.setProperty('--yaw', `${camera.yaw}deg`);
    b.setProperty('--stand', `${-camera.pitch}deg`);
    // Looking more head-on brings the near edge of the book (and its pull tabs) further down the screen:
    // push the caption down to match. Zero at the usual 50deg tilt and above.
    this.style.setProperty('--tilt-room', `${Math.max(0, (Math.cos(camera.pitch * Math.PI / 180) - Math.cos(50 * Math.PI / 180)) * 300).toFixed(0)}px`);
    b.setProperty('--piece-filter', light.pieceFilter);
    b.setProperty('--flat-filter', light.flatFilter);
    b.setProperty('--page-tint', light.pageTint);
    b.setProperty('--sheen', `${light.sheenCentre.toFixed(1)}%`);
    b.setProperty('--sheen-alpha', String(light.sheenAlpha));
    b.setProperty('--paper', scene.paper);

    // Layers: rebuilt only when what is drawn changes.
    const ls: Layer[] = layers(book, v);
    const key = ls.map((l) => `${l.key}:${l.scene}:${l.folding}`).join('|');
    if (key !== this.#layersKey) {
      this.#layersKey = key;
      p.layers.replaceChildren(...ls.map((l) => renderLayer(book, l, this.#pulls)));
    }
    const busy = !isIdle(v);
    p.layers.querySelectorAll<HTMLButtonElement>('.hotspot').forEach((btn) => { btn.disabled = busy; });
    p.layers.querySelectorAll<HTMLElement>('.live .tab').forEach((tab) => tab.setAttribute('aria-disabled', String(busy)));
    p.layers.querySelectorAll<HTMLElement>('.live .pop').forEach((el) => el.classList.toggle('is-activating', el.dataset.piece === v.activating));

    // Zoom and veil.
    const zoomKind = v.phase.kind === 'dive' || v.phase.kind === 'emerge' || v.phase.kind === 'retreat' || v.phase.kind === 'return' ? v.phase.kind : '';
    p.zoom.className = zoomKind ? `zoom ${zoomKind}` : 'zoom';
    p.zoom.style.transformOrigin = `${v.origin[0]}% ${v.origin[1]}%`;
    p.veil.className = v.phase.kind === 'dive' || v.phase.kind === 'retreat' ? 'veil in' : v.phase.kind === 'emerge' || v.phase.kind === 'return' ? 'veil out' : 'veil';
    p.veil.style.setProperty('--veil', v.veil);

    // Scene-level chrome: only when the scene (or depth) changes.
    const sceneKey = `${encodeRoute(book, v.nav)}`;
    if (sceneKey !== this.#sceneKey) {
      this.#sceneKey = sceneKey;
      p.particles.replaceChildren(renderParticles(particles(scene.ambient, this.#seed())));
      p.title.textContent = scene.title;
      p.summary.textContent = scene.summary;
      p.hint.textContent = scene.hint ?? '';
      p.hint.hidden = !scene.hint;
      p.readMore.hidden = scene.body.length === 0;
      this.#renderCrumbs(v.nav);
    }
    this.#renderTurns(v);

    // Arrived somewhere new: update the URL, tell the host, tell screen readers.
    if (isIdle(v) && sceneKey !== this.#navKey) {
      const first = this.#navKey === '';
      this.#navKey = sceneKey;
      if (this.#routing() && location.hash !== '#' + sceneKey) {
        if (first) history.replaceState(history.state, '', '#' + sceneKey);
        else history.pushState(history.state, '', '#' + sceneKey);
      }
      if (!first) p.live.textContent = `${scene.title}. ${scene.summary}`;
      this.dispatchEvent(new CustomEvent<PopupNavigateDetail>('popup-navigate', { detail: { route: sceneKey, scene: sceneId, title: scene.title }, bubbles: true, composed: true }));
    }
  }

  #renderCrumbs(nav: NavState): void {
    const p = this.#parts;
    const ctl = this.#ctl;
    if (!p || !ctl) throw new Error('bug: crumbs before build');
    const ids = trail(ctl.book, nav);
    p.crumbs.replaceChildren(
      ...ids.map((id, i) => {
        const title = ctl.book.scene(id).title;
        return i === ids.length - 1
          ? h('li', {}, h('span', { 'aria-current': 'location' }, title))
          : h('li', {}, h('button', { type: 'button', 'data-do': 'crumb', 'data-depth': i }, title));
      }),
    );
  }

  #renderTurns(v: View): void {
    const p = this.#parts;
    const ctl = this.#ctl;
    if (!p || !ctl) throw new Error('bug: turns before build');
    const busy = !isIdle(v);
    const inside = v.nav.path.length > 0;
    const count = ctl.book.spreads.length;
    const btn = (doWhat: string, label: string, iconPath: string, disabled: boolean, iconAfter = false) =>
      h('button', { type: 'button', class: 'turn', 'data-do': doWhat, title: label, disabled }, ...(iconAfter ? [h('span', {}, label), icon(iconPath)] : [icon(iconPath), h('span', {}, label)]));
    const want = inside ? `out:${busy}` : `turns:${v.nav.spread}:${busy}`;
    if (p.left.dataset.state === want) return;
    p.left.dataset.state = want;
    if (inside) {
      p.left.replaceChildren(btn('out', 'Step back out', ICONS.out, busy));
      p.right.replaceChildren();
      p.dots.replaceChildren();
      const d = v.nav.path.length;
      p.where.textContent = d === 1 ? 'One fold deep' : `${d} folds deep`;
    } else {
      p.left.replaceChildren(btn('prev', 'Turn back', ICONS.prev, busy || v.nav.spread === 0));
      p.right.replaceChildren(btn('next', 'Turn the page', ICONS.next, busy || v.nav.spread === count - 1, true));
      p.dots.replaceChildren(...ctl.book.spreads.map((id, i) => h('button', {
        type: 'button', class: i === v.nav.spread ? 'dot on' : 'dot', 'data-do': 'page', 'data-spread': i, disabled: busy,
        title: ctl.book.scene(id).title, 'aria-label': `Page ${i + 1}: ${ctl.book.scene(id).title}`, 'aria-current': i === v.nav.spread ? 'page' : null,
      })));
      p.where.textContent = `Spread ${v.nav.spread + 1} of ${count}`;
    }
  }
}
