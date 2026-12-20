// <phone-home>: the site as a phone home screen. Apps are the site's LINKS; tapping one opens it as a stack of app
// screens drawn from the book (phone-screens.js), with a top bar, breadcrumbs and a home bar. Home-screen pages swipe
// sideways; the layout is the visitor's own (localStorage).
// The URL says what is open (#/route for scenes, ?open= for other pages: see phone-nav.js), and every screen the phone
// pushes is one history entry whose state is { phone: depth, back: title of the screen behind, panel? }. So ‹ is always
// history.back(), ✕ is history.go(-depth), and the browser's Back and reloads agree with what is on screen.
// main.ts sets .site = { book, views, decode } (Phone view only); until then no app can open.
import { LINKS } from './site-nav.js';
import * as L from './phone-layout.js';
import { slugOf, stackFromUrl, titleOf, urlFor } from './phone-nav.js';
import { renderScreen, SCREEN_STYLE } from './phone-screens.js';

const root = new URL('./', import.meta.url);
const APPS = new Map(LINKS.map(([label, id, glyph, colour]) => [id, { label, glyph, colour }]));
const IDS = [...APPS.keys()];
const reduced = matchMedia('(prefers-reduced-motion: reduce)');

const STYLE = `
:host { display: flex; box-sizing: border-box; font-family: "Figtree", system-ui, sans-serif; color: #f3ead7; }
.phone { width: 100%; height: 100%; }
.screen { position: relative; height: 100%; overflow: hidden; display: flex; flex-direction: column;
  background: radial-gradient(120% 70% at 20% 0%, #3d6b52 0%, transparent 60%), linear-gradient(165deg, #2c4a3c, #1f2a25 55%, #3f2a1e); }
.status { display: flex; justify-content: space-between; align-items: center; height: 44px; padding: 0 18px 0 26px; font-weight: 600; font-size: 15px; flex: none; }
.status button { font: inherit; font-size: 13px; color: #f3ead7; background: #0004; border: 0; border-radius: 999px; padding: 4px 12px; cursor: pointer; }
.pages { flex: 1; display: flex; overflow-x: auto; overflow-y: hidden; scroll-snap-type: x mandatory; scrollbar-width: none; overscroll-behavior-x: contain; }
.pages::-webkit-scrollbar { display: none; }
.page { flex: 0 0 100%; scroll-snap-align: start; display: grid; grid-template-columns: repeat(var(--cols, 4), 1fr); grid-template-rows: repeat(var(--rows, 6), minmax(0, 1fr)); grid-auto-rows: 0; /* an icon held over a full screen: its overflow row takes no space */ gap: 4px 4px; padding: 12px max(12px, (100% - 720px) / 2) 0; /* wide screens: the grid stays tablet-sized, centred */ box-sizing: border-box; }
.dots { display: flex; justify-content: center; gap: 8px; padding: 8px; flex: none; }
.dots button { width: 8px; height: 8px; padding: 0; border: 0; border-radius: 50%; background: #f3ead766; cursor: pointer; }
.dots button[aria-current] { background: #f3ead7; }
.dock { display: grid; grid-auto-flow: column; grid-auto-columns: minmax(0, 1fr); /* one row, even with an extra icon held over it */ margin: 0 auto 14px; width: min(100% - 24px, 600px); box-sizing: border-box; padding: 12px 6px; min-height: 76px; border-radius: 30px; background: #f3ead722; backdrop-filter: blur(12px); flex: none; }
.dock .label { display: none; }
.icon { display: flex; flex-direction: column; align-items: center; justify-content: start; gap: 5px; min-width: 0; color: inherit; text-decoration: none; background: none; border: 0; padding: 0; font: inherit; cursor: pointer; -webkit-touch-callout: none; user-select: none; -webkit-user-select: none; touch-action: pan-x; }
.icon:focus-visible { outline: none; }
.icon:focus-visible .tile { outline: 3px solid #e8b04a; outline-offset: 2px; }
.tile { width: 60px; height: 60px; border-radius: 16px; display: grid; place-items: center; font-size: 32px; box-shadow: 0 2px 6px #0005; }
/* the tile gives way (down to 48px, see gridFor) to keep its label inside its row */
.page { container-type: size; --tile: min(60px, (100cqh - (var(--rows, 6) - 1) * 4px) / var(--rows, 6) - 21px); }
.page .tile { width: var(--tile); height: var(--tile); }
.page .icon:not(.folder) .tile { font-size: calc(var(--tile) * .53); }
.folder .tile { background: #f3ead733; backdrop-filter: blur(8px); grid-template-columns: repeat(3, 1fr); padding: 7px; box-sizing: border-box; gap: 2px; font-size: 11px; }
.label { font-size: 11.5px; max-width: 76px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; text-shadow: 0 1px 2px #000a; }
.panel { position: absolute; inset: 0; display: grid; place-items: center; background: #0006; backdrop-filter: blur(14px); z-index: 5; }
.panel[hidden], .app[hidden] { display: none; }
.panel .box { width: 300px; }
.panel h2, .panel input { font: 600 26px "Fraunces", Georgia, serif; color: #f3ead7; text-align: center; margin: 0 0 14px; background: none; border: 0; width: 100%; }
.panel input { border-bottom: 1px solid #f3ead766; }
.panel .grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 18px 8px; padding: 22px 12px; border-radius: 32px; background: #f3ead726; }
.app { position: absolute; inset: 0; z-index: 10; background: #1f2a25; }
.app { display: flex; flex-direction: column; font-family: "Figtree", system-ui, sans-serif; }
.bar { display: grid; grid-template-columns: 1fr auto 1fr; align-items: center; gap: 6px; padding: 14px 10px 8px; flex: none; border-bottom: 1px solid #f3ead71a; }
.bar h1 { margin: 0; font: 650 16px "Figtree", system-ui, sans-serif; max-width: 180px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; text-align: center; }
.bar button { font: 600 15px "Figtree", system-ui, sans-serif; color: #e8b04a; background: none; border: 0; padding: 6px; cursor: pointer; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.bar .back { justify-self: start; max-width: 100%; }
.bar .back[hidden] { display: block; visibility: hidden; }
.bar .x { justify-self: end; font-size: 18px; color: #f3ead7; }
.crumbs { display: flex; gap: 4px; padding: 4px 14px 6px; font-size: 12.5px; color: #b9c2b4; overflow-x: auto; scrollbar-width: none; white-space: nowrap; flex: none; }
.crumbs[hidden] { display: none; }
.crumbs button { font: inherit; color: #e8b04a; background: none; border: 0; padding: 0; cursor: pointer; }
.crumbs span { color: #f3ead7; }
.stage { position: relative; flex: 1; overflow: hidden; touch-action: pan-y; }
.view { position: absolute; inset: 0; overflow-y: auto; overscroll-behavior: contain; background: #1f2a25; }
.view:has(.fill) { overflow: hidden; }
.home { position: absolute; left: 50%; bottom: 0; translate: -50% 0; width: 160px; height: 26px; border: 0; background: none; cursor: pointer; touch-action: none; }
.editing .icon { touch-action: none; }
.editing .tile { animation: jiggle .16s ease-in-out infinite alternate; }
.editing .icon:nth-child(2n) .tile { animation-delay: -.08s; animation-direction: alternate-reverse; }
@keyframes jiggle { from { rotate: -4deg; translate: 0 -1px; } to { rotate: 4deg; translate: 0 1px; } }
@media (prefers-reduced-motion: reduce) { .editing .tile { animation: none; outline: 2px solid #e8b04a; outline-offset: 2px; } }
.icon.held { opacity: .25; }
.icon.target .tile { outline: 3px solid #e8b04a; outline-offset: 3px; scale: 1.08; }
.ghost { position: fixed; z-index: 20; pointer-events: none; transform-origin: top left; margin: 0; }
.ghost .tile { scale: 1.12; box-shadow: 0 10px 24px #000a; }
.ghost .label { display: none; }
.home::after { content: ""; position: absolute; left: 13px; right: 13px; bottom: 8px; height: 5px; border-radius: 3px; background: #f3ead7; box-shadow: 0 0 4px #000a; }
`;

const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
const home = () => { const u = new URL(root); u.searchParams.set('view', 'phone'); return u.href; };
// The URL an app id (a LINKS href: #/route or a page path) opens at.
const urlOf = (id) => { const u = new URL(home()); if (id.startsWith('#')) u.hash = id; else u.searchParams.set('open', id); return u.href; };
const keyOf = (s) => JSON.stringify(s);
const SLIDE = 280;
const glyphOf = (id) => APPS.get(id)?.glyph ?? '📍';

class PhoneHome extends HTMLElement {
  #layout = L.load(localStorage, IDS);
  #site = null;
  #stack = []; // what the app shows: [{ key, screen, node }], bottom first; empty when no app is open
  #busy = Promise.resolve(); // screen changes run one at a time, in order
  #swipe = null; // an edge swipe in progress: { x, dx, id }
  #leaving = false; // a history.go() is on its way: more backs before it lands would overshoot, out of the phone
  #opener = null; // the icon an app opened from, for the zoom back and for focus
  #folderAt = null; // the slot of the folder whose panel is open
  #off = [];
  #s; #screen; #pages; #dots; #dock; #panel; #app; #clock; #tools; #stage; #title; #back; #crumbs;
  #editing = false;
  #press = null; // a pointer down on an icon: { id, x, y, icon, timer }
  #drag = null; // an icon being dragged: { icon, from, inFolder, ghost, dx, dy, k, target, edge }
  #grid = { cols: 4, rows: 6 }; // the home grid's shape, from its size (L.gridFor)
  #screens = []; // what each swipeable screen shows (L.screens): a saved page is cut into as many as it needs

  connectedCallback() {
    if (document.documentElement.dataset.view !== 'phone') return; // hidden by the page's CSS in other views
    if (!this.shadowRoot) this.#build();
    const on = (t, type, fn) => { t.addEventListener(type, fn); this.#off.push(() => t.removeEventListener(type, fn)); };
    on(window, 'popstate', () => { this.#leaving = false; this.#sync(); });
    on(window, 'hashchange', () => this.#sync());
    on(window, 'resize', () => this.#fit());
    on(document, 'keydown', (e) => { if (e.key === 'Escape') this.#escape(); });
    on(window, 'blur', () => this.#cancelDrag());
    const tick = () => { this.#clock.textContent = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }); };
    tick();
    const timer = setInterval(tick, 15000);
    this.#off.push(() => clearInterval(timer));
    this.#fit();
    this.#sync();
  }
  disconnectedCallback() { for (const f of this.#off.splice(0)) f(); }

  /** The book and the views, from main.ts. Apps can open once this is set. */
  set site(site) { this.#site = site; if (this.shadowRoot) this.#sync(); }
  get site() { return this.#site; }

  /** Open an app: a LINKS href (#/route), a page path (miners/) or a views slug. Each level gets a history entry. */
  open(id, from = this.#iconFor(id)) {
    if (!this.#site) return;
    const r = stackFromUrl(this.#site, urlOf(id), root.href);
    if (!r.ok || !r.screens.length) { console.warn(`phone: can't open "${id}": ${r.ok ? 'nothing to show' : r.reason}`); return; }
    this.#opener = from ?? null;
    this.#pushLevels(r.screens, history.state?.phone ?? 0, this.#topTitle());
    this.#sync();
  }

  /** Back to the home screen: undo every entry the app pushed (or, if a link opened it, add a home entry). */
  close() {
    if (!this.#stack.length || this.#leaving) return;
    const depth = history.state?.phone;
    if (depth) this.#go(-depth);
    else { history.pushState(null, '', home()); this.#sync(); }
  }

  // Step back through the phone's own entries, once at a time: a second press before the first lands is ignored.
  #go(n) {
    if (this.#leaving || !history.state?.phone) return;
    this.#leaving = true;
    history.go(Math.max(n, -history.state.phone));
  }

  #build() {
    const s = this.attachShadow({ mode: 'open' });
    this.#s = s;
    this.#clock = el('span');
    this.#pages = el('div', { className: 'pages' });
    this.#dots = el('div', { className: 'dots' });
    this.#dock = el('div', { className: 'dock' });
    this.#dock.setAttribute('aria-label', 'Dock');
    this.#panel = el('div', { className: 'panel', hidden: true });
    const home = el('button', { className: 'home', type: 'button' }); // the home bar
    home.setAttribute('aria-label', 'Home');
    this.#back = el('button', { type: 'button', className: 'back', hidden: true });
    this.#title = el('h1');
    const x = el('button', { type: 'button', className: 'x', textContent: '✕' });
    x.setAttribute('aria-label', 'Close');
    this.#crumbs = el('nav', { className: 'crumbs', hidden: true });
    this.#crumbs.setAttribute('aria-label', 'Breadcrumbs');
    this.#stage = el('div', { className: 'stage' });
    this.#app = el('div', { className: 'app', hidden: true }, el('div', { className: 'bar' }, this.#back, this.#title, x), this.#crumbs, this.#stage, home);
    this.#back.addEventListener('click', () => this.#go(-1));
    x.addEventListener('click', () => this.close());
    this.#app.addEventListener('click', (e) => this.#appLink(e));
    this.#stage.addEventListener('pointerdown', (e) => this.#swipeStart(e));
    this.#stage.addEventListener('pointermove', (e) => this.#swipeMove(e));
    this.#stage.addEventListener('pointerup', (e) => this.#swipeEnd(e));
    this.#stage.addEventListener('pointercancel', (e) => this.#swipeEnd(e, true));
    this.#app.setAttribute('role', 'dialog');
    this.#tools = el('span', { className: 'tools' });
    const status = el('div', { className: 'status' }, this.#clock, this.#tools);
    this.#screen = el('div', { className: 'screen' }, status, this.#pages, this.#dots, this.#dock, this.#panel, this.#app);
    s.append(el('style', { textContent: STYLE + SCREEN_STYLE }), el('div', { className: 'phone' }, this.#screen));

    // Home bar: tap, or swipe up from it.
    home.addEventListener('click', () => this.close());
    home.addEventListener('pointerdown', (e) => {
      home.setPointerCapture(e.pointerId);
      const y = e.clientY;
      home.addEventListener('pointerup', (u) => { if (y - u.clientY > 40) this.close(); }, { once: true });
    });
    this.#pages.addEventListener('scroll', () => this.#markDot(), { passive: true });
    // Turning the phone (or resizing) can change how many icons fit on a screen: re-cut the pages, saved layout untouched.
    new ResizeObserver(() => { if (!this.#drag && !sameGrid(this.#measure(), this.#grid)) this.#render(); }).observe(this.#pages);
    this.#panel.addEventListener('click', (e) => { if (e.target === this.#panel) this.#closeFolder(); });
    s.addEventListener('click', (e) => this.#tap(e));
    s.addEventListener('keydown', (e) => this.#key(e));
    s.addEventListener('contextmenu', (e) => { if (e.target.closest('.icon')) e.preventDefault(); });
    // Jiggle mode owns the finger: no page scrolling while it is on (the hold that started it had not scrolled yet).
    s.addEventListener('touchmove', (e) => { if ((this.#editing || this.#drag) && e.cancelable) e.preventDefault(); }, { passive: false });
    s.addEventListener('pointerdown', (e) => this.#down(e));
    this.#screen.addEventListener('pointermove', (e) => this.#moveTo(e));
    this.#screen.addEventListener('pointerup', (e) => this.#up(e));
    this.#screen.addEventListener('pointercancel', () => this.#cancelDrag());
    this.#screen.addEventListener('lostpointercapture', () => this.#cancelDrag());
    this.#render();
  }

  // ---- rendering ----

  #render() {
    const was = this.#screens[this.#page()];
    this.#grid = this.#measure();
    const { cols, rows } = this.#grid, per = cols * rows;
    this.#pages.style.setProperty('--cols', cols);
    this.#pages.style.setProperty('--rows', rows);
    this.#screens = L.screens(this.#layout.pages, per);
    const n = this.#screens.length;
    this.#pages.replaceChildren(...this.#screens.map(({ page, offset, items }, i) => {
      const g = el('div', { className: 'page' }, ...items.map((it, k) => this.#icon(it, { where: 'page', page, index: offset + k })));
      Object.assign(g.dataset, { page: String(page), offset: String(offset) });
      g.setAttribute('aria-label', `Page ${i + 1} of ${n}`);
      return g;
    }));
    this.#dock.replaceChildren(...this.#layout.dock.map((it, index) => this.#icon(it, { where: 'dock', index })));
    this.#dots.replaceChildren(...this.#screens.map((_, i) => {
      const b = el('button', { type: 'button' });
      b.setAttribute('aria-label', `Page ${i + 1}`);
      b.addEventListener('click', () => this.#goPage(i));
      return b;
    }));
    // Stay on the screen showing what was showing (its first icon), or as near as there is.
    const at = was ? this.#screens.findLastIndex((x) => x.page === was.page && x.offset <= was.offset) : 0;
    this.#goPage(at >= 0 ? at : Math.min(this.#page(), n - 1), 'instant');
    this.#screen.classList.toggle('editing', this.#editing);
    this.#renderTools();
    if (this.#folderAt) this.#renderFolder();
  }

  #icon(item, slot) {
    const label = el('span', { className: 'label' });
    let node;
    if (typeof item === 'string') {
      const app = APPS.get(item);
      label.textContent = app.label;
      node = el('a', { className: 'icon', href: this.#shareUrl(item) }, el('span', { className: 'tile', textContent: app.glyph, style: `background:${app.colour}` }), label);
      node.dataset.id = item;
    } else {
      label.textContent = item.folder;
      node = el('button', { className: 'icon folder', type: 'button' }, el('span', { className: 'tile' }, ...item.apps.slice(0, 9).map((id) => el('span', { textContent: glyphOf(id) }))), label);
      node.dataset.folder = '';
    }
    node.setAttribute('aria-label', label.textContent);
    node.setAttribute('draggable', 'false');
    Object.assign(node.dataset, { where: slot.where, index: String(slot.index) }, slot.where === 'page' ? { page: String(slot.page) } : {});
    return node;
  }

  #shareUrl(id) {
    const url = new URL(root);
    url.searchParams.set('view', 'phone');
    if (id.startsWith('#')) url.hash = id; else url.searchParams.set('open', id);
    return url.href;
  }

  // The grid's free space: .page's content box (see its padding in STYLE).
  #measure() {
    const w = this.#pages.clientWidth, h = this.#pages.clientHeight;
    return w && h ? L.gridFor(Math.min(w - 24, 720), h - 12) : this.#grid;
  }
  #page() { return this.#pages.clientWidth ? Math.round(this.#pages.scrollLeft / this.#pages.clientWidth) : 0; }
  #goPage(p, behavior = reduced.matches ? 'instant' : 'smooth') { this.#pages.scrollTo({ left: p * this.#pages.clientWidth, behavior }); this.#markDot(p); }
  #markDot(p = this.#page()) { [...this.#dots.children].forEach((d, i) => d.toggleAttribute('aria-current', i === p)); }

  // The phone fills the window below the header, on any screen.
  #fit() {
    const top = this.getBoundingClientRect().top + scrollY;
    this.style.height = `${innerHeight - top}px`;
  }

  // ---- taps ----

  #tap(e) {
    if (e.target.closest('.app')) return; // the open app handles its own taps
    const icon = e.target.closest('.icon');
    if (this.#editing && !icon && e.target.closest('.pages, .dock')) { this.#setEditing(false); return; } // tap on the wallpaper
    if (!icon || e.metaKey || e.ctrlKey || e.shiftKey) return;
    e.preventDefault();
    if (icon.dataset.id && icon.dataset.inFolder === undefined && this.#editing) return; // jiggling apps don't open
    if (icon.dataset.id) this.open(icon.dataset.id, icon);
    else this.#openFolder(this.#slotOf(icon), icon);
  }

  // ---- jiggle mode ----

  #renderTools() {
    const button = (text, fn) => { const b = el('button', { type: 'button', textContent: text }); b.addEventListener('click', fn); return b; };
    this.#tools.replaceChildren(...(this.#editing
      ? [button('Reset layout', () => this.#reset()), ' ', button('Done', () => this.#setEditing(false))]
      : [button('Edit', () => this.#setEditing(true))]));
  }

  #setEditing(on) {
    if (this.#editing === on) return;
    this.#editing = on;
    if (!on) { this.#layout = L.prune(this.#layout); this.#commit(); this.#closeFolder(); return; }
    this.#render();
  }

  #reset() {
    if (!confirm('Put every app back where it started?')) return;
    this.#layout = L.defaultLayout(IDS);
    this.#closeFolder();
    this.#commit();
  }

  #commit() { L.save(localStorage, this.#layout); this.#render(); }

  // Hold still on an icon for 500ms to start jiggling; in jiggle mode, moving 8px picks the icon up.
  #down(e) {
    const icon = e.target.closest('.icon:not(.app *)');
    if (!icon || e.button || this.#drag) return;
    const press = { x: e.clientX, y: e.clientY, icon, id: e.pointerId, timer: 0 };
    if (!this.#editing) press.timer = setTimeout(() => { this.#setEditing(true); press.icon = this.#same(icon) ?? icon; }, 500);
    this.#press = press;
  }

  // The icon at the same place after a re-render.
  #same(icon) {
    const d = icon.dataset;
    if (d.inFolder !== undefined) return this.#panel.querySelector(`.icon[data-in-folder="${d.inFolder}"]`);
    return this.#s.querySelector(`.icon:not(.panel *)[data-where="${d.where}"][data-index="${d.index}"]${d.page ? `[data-page="${d.page}"]` : ''}`);
  }

  #moveTo(e) {
    const p = this.#press;
    if (p && !this.#drag && e.pointerId === p.id && Math.hypot(e.clientX - p.x, e.clientY - p.y) > 8) {
      clearTimeout(p.timer);
      if (this.#editing && p.icon.isConnected) this.#lift(e, p.icon); else this.#press = null;
    }
    if (this.#drag) this.#dragTo(e.clientX, e.clientY);
  }

  #up(e) {
    if (this.#press) { clearTimeout(this.#press.timer); this.#press = null; }
    if (!this.#drag) return;
    const d = this.#drag;
    this.#drag = null;
    clearTimeout(d.edge?.timer);
    d.ghost.remove();
    this.#screen.releasePointerCapture?.(e.pointerId);
    this.#layout = this.#dropped(d);
    this.#commit();
  }

  #lift(e, icon) {
    const r = icon.getBoundingClientRect();
    const k = this.#screen.getBoundingClientRect().width / this.#screen.offsetWidth; // the frame's scale on wide screens
    const ghost = icon.cloneNode(true);
    ghost.classList.add('ghost');
    ghost.removeAttribute('data-id');
    this.#s.append(ghost); // outside the scaled .phone, so position: fixed is the viewport's
    Object.assign(ghost.style, { width: `${icon.offsetWidth}px`, transform: `scale(${k})` });
    const inFolder = icon.dataset.inFolder !== undefined;
    this.#drag = { icon, from: this.#slotOf(icon), inFolder, ghost, dx: this.#press.x - r.left, dy: this.#press.y - r.top, target: null, edge: null };
    this.#press = null;
    icon.classList.add('held');
    this.#screen.setPointerCapture(e.pointerId);
  }

  #dragTo(x, y) {
    const d = this.#drag;
    Object.assign(d.ghost.style, { left: `${x - d.dx}px`, top: `${y - d.dy}px` });
    d.target?.classList.remove('target');
    d.target = null;
    this.#edgeHold(x);
    const under = this.#s.elementFromPoint(x, y);
    if (d.inFolder) {
      if (under?.closest('.panel .box')) return; // still inside the folder: nothing to do until it leaves
      this.#panel.hidden = true; // out of the folder: carry the app onto the home screen
    }
    if (under?.closest('.held')) return; // over its own slot
    const box = under?.closest('.page, .dock');
    if (!box) return;
    // The icon under the pointer, or else the nearest one (the pointer is in a gap).
    const near = (n) => { const t = n.querySelector('.tile').getBoundingClientRect(); return Math.hypot(x - t.left - t.width / 2, y - t.top - t.height / 2); };
    const icon = under.closest('.icon:not(.held)') ?? [...box.querySelectorAll('.icon:not(.held)')].sort((a, b) => near(a) - near(b))[0];
    if (icon) {
      const t = icon.querySelector('.tile').getBoundingClientRect();
      const middle = Math.abs(x - (t.left + t.width / 2)) < t.width / 4 && Math.abs(y - (t.top + t.height / 2)) < t.height / 4;
      if (middle && d.icon.dataset.id && !d.inFolder) { d.target = icon; icon.classList.add('target'); return; } // drop here to group
      const after = x > t.left + t.width / 2 || y > t.bottom + 20; // right of it, or below its row
      const ref = after ? icon.nextElementSibling : icon;
      if (ref !== d.icon && d.icon.nextElementSibling !== ref || d.icon.parentElement !== box) box.insertBefore(d.icon, ref);
    } else if (d.icon.parentElement !== box || box.lastElementChild !== d.icon) box.append(d.icon);
  }

  // Holding the icon at the screen's left or right edge for 600ms turns the page (and makes a new one past the last).
  #edgeHold(x) {
    const d = this.#drag, r = this.#screen.getBoundingClientRect(), k = r.width / this.#screen.offsetWidth;
    const dir = x < r.left + 24 * k ? -1 : x > r.right - 24 * k ? 1 : 0;
    if (d.edge?.dir === dir) return;
    clearTimeout(d.edge?.timer);
    d.edge = { dir, timer: 0 };
    if (!dir) return;
    const turn = () => {
      const pages = [...this.#pages.children], next = this.#page() + dir;
      if (next < 0) return;
      if (next >= pages.length) {
        if (!pages.at(-1).querySelector('.icon:not(.held)')) return; // the last page is already empty
        const g = el('div', { className: 'page' });
        Object.assign(g.dataset, { page: String(this.#layout.pages.length), offset: '0' });
        this.#pages.append(g);
        this.#dots.append(el('button', { type: 'button' }));
      }
      this.#goPage(next);
      d.edge.timer = setTimeout(turn, 600);
    };
    d.edge.timer = setTimeout(turn, 600);
  }

  // Where the dragged icon ended up, as a new layout. Its DOM position is its final slot.
  #dropped(d) {
    if (d.target) return L.group(this.#layout, d.from, this.#slotOf(d.target));
    const box = d.icon.parentElement, at = [...box.children].indexOf(d.icon);
    if (d.inFolder && box.closest('.panel')) return this.#layout; // let go inside the folder
    let to = { where: 'dock', index: at };
    if (!box.classList.contains('dock')) {
      to = { where: 'page', page: Number(box.dataset.page), index: Number(box.dataset.offset) + at };
      // From an earlier screen of the same page: taking it out first shifts everything after it back one.
      const from = d.from;
      if (!d.inFolder && from.where === 'page' && from.page === to.page && from.index < Number(box.dataset.offset)) to.index--;
    }
    return d.inFolder ? L.ungroup(this.#layout, d.from, d.icon.dataset.id, to) : L.move(this.#layout, d.from, to);
  }

  #cancelDrag() {
    if (this.#press) { clearTimeout(this.#press.timer); this.#press = null; }
    if (!this.#drag) return;
    clearTimeout(this.#drag.edge?.timer);
    this.#drag.ghost.remove();
    this.#drag = null;
    this.#render(); // the layout is unchanged: put every icon back
    if (this.#folderAt) this.#panel.hidden = false;
  }

  // Jiggle mode, keyboard: arrows move the focused icon one slot (up and down: a row).
  #key(e) {
    const icon = e.target.closest?.('.icon');
    const cols = icon?.closest('.dock') ? 4 : this.#grid.cols;
    const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -cols, ArrowDown: cols }[e.key];
    if (!this.#editing || !icon || !step || icon.dataset.inFolder !== undefined || icon.closest('.app')) return;
    e.preventDefault();
    const from = this.#slotOf(icon);
    const size = (from.where === 'dock' ? this.#layout.dock : this.#layout.pages[from.page]).length;
    const index = Math.max(0, Math.min(size - 1, from.index + step));
    if (index === from.index) return;
    this.#layout = L.move(this.#layout, from, { ...from, index });
    this.#commit();
    this.#same({ dataset: { ...icon.dataset, index: String(index) } })?.focus();
  }

  #slotOf(node) {
    const index = Number(node.dataset.index);
    return node.dataset.where === 'dock' ? { where: 'dock', index } : { where: 'page', page: Number(node.dataset.page), index };
  }
  #at(slot) { return (slot.where === 'dock' ? this.#layout.dock : this.#layout.pages[slot.page])?.[slot.index]; }

  #iconFor(id) {
    const direct = this.#s?.querySelector(`.icon[data-id="${CSS.escape(id)}"]:not(.panel *)`);
    if (direct) return direct;
    return [...(this.#s?.querySelectorAll('.icon.folder') ?? [])].find((f) => this.#at(this.#slotOf(f))?.apps?.includes(id)) ?? null;
  }

  #escape() {
    if (this.#drag) this.#cancelDrag();
    else if (this.#stack.length) this.#go(-1);
    else if (this.#folderAt) this.#closeFolder();
    else this.#setEditing(false);
  }

  // ---- folders ----

  #openFolder(slot) {
    this.#folderAt = slot;
    this.#renderFolder();
    this.#panel.hidden = false;
    this.#panel.querySelector('.icon')?.focus();
  }

  #renderFolder() {
    const f = this.#at(this.#folderAt);
    if (!f || typeof f === 'string') { this.#closeFolder(); return; }
    const grid = el('div', { className: 'grid' }, ...f.apps.map((id, index) => {
      const n = this.#icon(id, this.#folderAt);
      n.dataset.inFolder = String(index);
      return n;
    }));
    let title = el('h2', { textContent: f.folder });
    if (this.#editing) {
      title = el('input', { value: f.folder });
      title.setAttribute('aria-label', 'Folder name');
      title.addEventListener('change', () => { this.#layout = L.renameFolder(this.#layout, this.#folderAt, title.value); this.#commit(); });
    }
    this.#panel.replaceChildren(el('div', { className: 'box' }, title, grid));
  }

  #closeFolder() {
    if (!this.#folderAt) return;
    const at = this.#folderAt;
    this.#folderAt = null;
    this.#panel.hidden = true;
    this.#panel.replaceChildren();
    this.#s.querySelector(`.icon.folder[data-where="${at.where}"][data-index="${at.index}"]${at.where === 'page' ? `[data-page="${at.page}"]` : ''}`)?.focus();
  }

  // ---- apps ----

  // Push a history entry per screen, from level base+1 up. `back` is the title of the screen behind the first one.
  #pushLevels(screens, base, back) {
    screens.forEach((_, i) => {
      history.pushState({ phone: base + i + 1, back }, '', urlFor(root.href, screens.slice(0, i + 1)));
      back = titleOf(this.#site, screens[i]);
    });
  }

  #topTitle() { const top = this.#stack.at(-1); return top ? titleOf(this.#site, top.screen) : null; }

  // Make the screen match the URL (and history.state): called on load, popstate, hashchange and after every push.
  #sync() {
    if (!this.#site) return;
    this.#busy = this.#busy.then(() => this.#apply()).catch((e) => console.error('phone:', e));
  }

  async #apply() {
    const r = stackFromUrl(this.#site, location.href, root.href);
    let screens = r.ok ? r.screens : [];
    if (!r.ok) { console.warn(`phone: ${r.reason}`); history.replaceState(null, '', home()); }
    // Arrived by a link or a reload of an entry we didn't push: rebuild the levels, so Back walks down through them.
    if (screens.length && !history.state?.phone) {
      history.replaceState(null, '', home());
      this.#opener = this.#iconFor(this.#appIdOf(screens));
      this.#pushLevels(screens, 0, null);
    }
    if (history.state?.panel) screens = [...screens, { type: 'panel', id: history.state.panel }];
    await this.#showStack(screens);
    this.#swipe = null;
  }

  // The home-screen app a stack belongs to, for the zoom from its icon.
  #appIdOf(screens) {
    const s = screens[0];
    return s.type === 'scene' ? '#' + screens.findLast((x) => x.type === 'scene').route : s.slug;
  }

  async #showStack(screens) {
    const keys = screens.map(keyOf), old = this.#stack;
    let same = 0;
    while (same < old.length && same < keys.length && old[same].key === keys[same]) same++;
    if (same === old.length && same === keys.length) { this.#bar(); return; }
    if (!screens.length) { await this.#hide(); return; }

    const wasOpen = old.length > 0;
    const top = screens.length - 1;
    const node = (same > top && old[top].node) || await this.#view(screens[top]); // levels below a deep link were never drawn
    this.#stack = screens.map((screen, i) => ({ key: keys[i], screen, node: i < same ? old[i].node : i === top ? node : null }));
    const leaving = old.at(-1)?.node;
    this.#bar();
    if (!wasOpen) { this.#stage.replaceChildren(node); await this.#show(); return; }
    const kind = keys.length > old.length && same === old.length ? 'push' : keys.length < old.length && same === keys.length ? 'pop' : 'swap';
    await this.#transition(leaving, node, kind);
  }

  async #view(screen) {
    const body = await renderScreen(this.#site, screen, { root: root.href, onItem: (item) => this.#item(item) });
    return el('section', { className: 'view' }, body);
  }

  // A place, panel or page chosen on a screen.
  #item(item) {
    if (item.mode === 'external') { window.open(item.to.href, '_blank', 'noopener'); return; }
    const depth = history.state?.phone ?? 0, here = this.#stack.map((x) => x.screen).filter((x) => x.type !== 'panel');
    // A second tap before the first screen is drawn: the URL already says where it's going, so don't push it twice.
    const target = item.to.type === 'panel' ? location.href : urlFor(root.href, item.mode === 'replace' ? [item.to] : [...here, item.to]);
    if (this.#leaving || (target === location.href && (item.to.type === 'panel' ? history.state?.panel === item.to.id : !history.state?.panel))) return;
    if (item.mode === 'replace') history.replaceState(history.state, '', urlFor(root.href, [item.to]));
    else if (item.to.type === 'panel') history.pushState({ phone: depth + 1, back: this.#topTitle(), panel: item.to.id }, '', location.href);
    else history.pushState({ phone: depth + 1, back: this.#topTitle() }, '', urlFor(root.href, [...here, item.to]));
    this.#sync();
  }

  // Links inside an app. A page of this site opens as the next screen; the text version's #/route links start that
  // place as the app, in place of this one. Other sites open in a new tab (as their links say).
  #appLink(e) {
    const a = e.target.closest('a[href]');
    if (!a || !this.#site || a.target === '_blank' || e.metaKey || e.ctrlKey || e.shiftKey) return;
    const slug = slugOf(a.getAttribute('href'), root.href);
    if (slug === null) return;
    e.preventDefault();
    if (!slug.startsWith('#')) { this.#item({ to: { type: 'slug', slug }, mode: 'push' }); return; }
    const r = stackFromUrl(this.#site, urlOf(a.getAttribute('href')), root.href);
    if (!r.ok || !r.screens.length) return;
    const base = (history.state?.phone ?? 1) - 1, back = history.state?.back ?? null;
    history.replaceState({ phone: base + 1, back }, '', urlFor(root.href, r.screens.slice(0, 1)));
    this.#pushLevels(r.screens.slice(1), base + 1, titleOf(this.#site, r.screens[0]));
    this.#sync();
  }

  // The top bar: ‹ the screen behind (none on an app's first screen), the title, and crumbs when 4 or more deep.
  #bar() {
    const screens = this.#stack.map((x) => x.screen), depth = history.state?.phone ?? 0;
    this.#title.textContent = screens.length ? titleOf(this.#site, screens.at(-1)) : '';
    const back = depth > 1 ? history.state?.back : null;
    this.#back.hidden = !back;
    this.#back.textContent = back ? `‹ ${back}` : '';
    this.#back.setAttribute('aria-label', back ? `Back to ${back}` : 'Back');
    // Crumbs only past what ‹ and the title already say (3 deep they'd just add the root), and only when each screen
    // is its own history entry, so a crumb can step back to it exactly.
    const show = screens.length >= 4 && screens.length === depth;
    this.#crumbs.hidden = !show;
    this.#crumbs.replaceChildren(...(show ? screens.flatMap((sc, i) => {
      const t = titleOf(this.#site, sc);
      if (i === screens.length - 1) return [el('span', { textContent: t })];
      const b = el('button', { type: 'button', textContent: t });
      b.addEventListener('click', () => this.#go(-(screens.length - 1 - i)));
      return [b, document.createTextNode(' › ')];
    }) : []));
  }

  // Slide screens like an app: a new one in from the right, a closed one out to the right; anything else crossfades.
  async #transition(from, to, kind) {
    const offset = this.#swipe?.released ?? 0; // a released edge swipe: carry on from where the finger let go
    this.#swipe = null;
    if (from === to) return;
    this.#stage.append(to);
    if (kind === 'pop') this.#stage.append(from); // the leaving screen stays on top as it slides away
    if (!reduced.matches && from) {
      const w = this.#stage.offsetWidth, opts = { duration: SLIDE, easing: 'cubic-bezier(.3,.7,.2,1)' };
      const moves = kind === 'push' ? [[to, [`${w}px 0`, '0 0']], [from, ['0 0', `${-w * 0.3}px 0`]]]
        : kind === 'pop' ? [[from, [`${offset}px 0`, `${w}px 0`]], [to, [`${-w * 0.3 + offset * 0.3}px 0`, '0 0']]]
        : [[to, null], [from, null]];
      await Promise.all(moves.map(([n, t]) => n.animate(t ? { translate: t } : { opacity: n === to ? [0, 1] : [1, 0] }, opts).finished.catch(() => {})));
    }
    from?.remove();
    to.style.translate = '';
    to.querySelector('h1, button, a')?.focus({ preventScroll: true });
  }

  async #show() {
    this.#setEditing(false);
    this.#closeFolder();
    this.#app.hidden = false;
    this.#setInert(true);
    await this.#zoom(false);
    this.#back.hidden ? this.#app.querySelector('.x').focus() : this.#back.focus();
  }

  async #hide() {
    this.#stack = [];
    this.#setInert(false);
    await this.#zoom(true);
    if (this.#stack.length) return; // reopened meanwhile
    this.#app.hidden = true;
    this.#stage.replaceChildren(); // unmounts any game
    this.#opener?.focus();
  }

  // ---- edge swipe: from the left edge, drag the screen right; past 35% of the width goes back ----

  #swipeStart(e) {
    const r = this.#stage.getBoundingClientRect(), k = r.width / this.#stage.offsetWidth;
    if (e.clientX - r.left > 20 * k || this.#swipe || !this.#stack.length) return;
    this.#swipe = { x: e.clientX, dx: 0, id: e.pointerId, k, released: 0 };
    this.#stage.setPointerCapture(e.pointerId);
  }

  #swipeMove(e) {
    const sw = this.#swipe;
    if (!sw || e.pointerId !== sw.id || sw.done) return;
    sw.dx = Math.max(0, (e.clientX - sw.x) / sw.k);
    this.#stack.at(-1).node.style.translate = `${sw.dx}px 0`;
  }

  #swipeEnd(e, cancelled = false) {
    const sw = this.#swipe;
    if (!sw || e.pointerId !== sw.id || sw.done) return;
    sw.done = true;
    const node = this.#stack.at(-1).node;
    if (!cancelled && sw.dx > this.#stage.offsetWidth * 0.35) { sw.released = sw.dx; node.style.translate = ''; this.#go(-1); return; }
    node.animate({ translate: [`${sw.dx}px 0`, '0 0'] }, { duration: reduced.matches ? 0 : 180 }).finished.catch(() => {}).then(() => { node.style.translate = ''; });
    this.#swipe = null;
  }

  #setInert(on) { for (const n of this.#s.querySelectorAll('.status, .pages, .dots, .dock')) n.inert = on; }

  // The app grows out of its icon and shrinks back into it.
  #zoom(back) {
    if (reduced.matches) return Promise.resolve();
    const screen = this.#s.querySelector('.screen').getBoundingClientRect();
    const r = this.#opener?.isConnected ? this.#opener.querySelector('.tile').getBoundingClientRect() : null;
    const k = screen.width / (this.#s.querySelector('.screen').offsetWidth || screen.width); // the frame's scale
    const x = r ? (r.left + r.width / 2 - screen.left) / k : screen.width / 2 / k;
    const y = r ? (r.top + r.height / 2 - screen.top) / k : screen.height / 2 / k;
    const small = { transform: 'scale(0.1)', opacity: 0, borderRadius: '120px' }, full = { transform: 'scale(1)', opacity: 1, borderRadius: '0px' };
    this.#app.style.transformOrigin = `${x}px ${y}px`;
    return this.#app.animate(back ? [full, small] : [small, full], { duration: 320, easing: 'cubic-bezier(.3,.7,.2,1)' }).finished.catch(() => {});
  }
}

const sameGrid = (a, b) => a.cols === b.cols && a.rows === b.rows;

customElements.define('phone-home', PhoneHome);
