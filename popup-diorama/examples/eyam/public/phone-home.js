// <phone-home>: the site as a phone home screen. Apps are the site's LINKS; tapping one opens its page inside the phone
// in a frame (?view=app), with a home bar to come back. Pages swipe sideways; the layout is the visitor's own (localStorage).
// The URL says what is open: a #/scene hash, or ?open=<path> for other pages, so links, Back and reloads all work.
import { LINKS } from './site-nav.js';
import * as L from './phone-layout.js';

const root = new URL('./', import.meta.url);
const APPS = new Map(LINKS.map(([label, id, glyph, colour]) => [id, { label, glyph, colour }]));
const IDS = [...APPS.keys()];
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const narrow = matchMedia('(max-width: 699px)');
const FRAME_W = 414, FRAME_H = 868; // a 390×844 screen plus the bezel

const STYLE = `
:host { display: flex; justify-content: center; padding-top: 16px; box-sizing: border-box; font-family: "Figtree", system-ui, sans-serif; color: #f3ead7; }
.phone { width: ${FRAME_W}px; height: ${FRAME_H}px; flex: none; box-sizing: border-box; border: 12px solid #0d1310; border-radius: 52px; box-shadow: 0 24px 60px #000a; transform-origin: top center; background: #0d1310; }
.screen { position: relative; height: 100%; border-radius: 40px; overflow: hidden; display: flex; flex-direction: column;
  background: radial-gradient(120% 70% at 20% 0%, #3d6b52 0%, transparent 60%), linear-gradient(165deg, #2c4a3c, #1f2a25 55%, #3f2a1e); }
@media (max-width: 699px) {
  :host { padding: 0; }
  .phone { width: 100%; height: 100%; border: 0; border-radius: 0; box-shadow: none; }
  .screen { border-radius: 0; }
}
.status { display: flex; justify-content: space-between; align-items: center; height: 44px; padding: 0 18px 0 26px; font-weight: 600; font-size: 15px; flex: none; }
.status button { font: inherit; font-size: 13px; color: #f3ead7; background: #0004; border: 0; border-radius: 999px; padding: 4px 12px; cursor: pointer; }
.pages { flex: 1; display: flex; overflow-x: auto; overflow-y: hidden; scroll-snap-type: x mandatory; scrollbar-width: none; overscroll-behavior-x: contain; }
.pages::-webkit-scrollbar { display: none; }
.page { flex: 0 0 100%; scroll-snap-align: start; display: grid; grid-template-columns: repeat(4, 1fr); grid-template-rows: repeat(6, minmax(0, 1fr)); gap: 4px 4px; padding: 12px 12px 0; box-sizing: border-box; }
.dots { display: flex; justify-content: center; gap: 8px; padding: 8px; flex: none; }
.dots button { width: 8px; height: 8px; padding: 0; border: 0; border-radius: 50%; background: #f3ead766; cursor: pointer; }
.dots button[aria-current] { background: #f3ead7; }
.dock { display: grid; grid-auto-flow: column; grid-auto-columns: minmax(0, 1fr); /* one row, even with an extra icon held over it */ margin: 0 12px 14px; padding: 12px 6px; min-height: 76px; border-radius: 30px; background: #f3ead722; backdrop-filter: blur(12px); flex: none; }
.dock .label { display: none; }
.icon { display: flex; flex-direction: column; align-items: center; justify-content: start; gap: 5px; min-width: 0; color: inherit; text-decoration: none; background: none; border: 0; padding: 0; font: inherit; cursor: pointer; -webkit-touch-callout: none; user-select: none; -webkit-user-select: none; touch-action: pan-x; }
.icon:focus-visible { outline: none; }
.icon:focus-visible .tile { outline: 3px solid #e8b04a; outline-offset: 2px; }
.tile { width: 60px; height: 60px; border-radius: 16px; display: grid; place-items: center; font-size: 32px; box-shadow: 0 2px 6px #0005; }
.folder .tile { background: #f3ead733; backdrop-filter: blur(8px); grid-template-columns: repeat(3, 1fr); padding: 7px; box-sizing: border-box; gap: 2px; font-size: 11px; }
.label { font-size: 11.5px; max-width: 76px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; text-shadow: 0 1px 2px #000a; }
.panel { position: absolute; inset: 0; display: grid; place-items: center; background: #0006; backdrop-filter: blur(14px); z-index: 5; }
.panel[hidden], .app[hidden] { display: none; }
.panel .box { width: 300px; }
.panel h2, .panel input { font: 600 26px "Fraunces", Georgia, serif; color: #f3ead7; text-align: center; margin: 0 0 14px; background: none; border: 0; width: 100%; }
.panel input { border-bottom: 1px solid #f3ead766; }
.panel .grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 18px 8px; padding: 22px 12px; border-radius: 32px; background: #f3ead726; }
.app { position: absolute; inset: 0; z-index: 10; background: #1f2a25; }
.app iframe { width: 100%; height: 100%; border: 0; display: block; }
.home { position: absolute; left: 50%; bottom: 0; translate: -50% 0; width: 160px; height: 26px; border: 0; background: none; cursor: pointer; touch-action: none; }
.editing .icon { touch-action: none; }
.editing .tile { animation: jiggle .28s ease-in-out infinite alternate; }
.editing .icon:nth-child(2n) .tile { animation-delay: -.14s; animation-direction: alternate-reverse; }
@keyframes jiggle { from { rotate: -2deg; } to { rotate: 2deg; } }
@media (prefers-reduced-motion: reduce) { .editing .tile { animation: none; outline: 2px solid #e8b04a; outline-offset: 2px; } }
.icon.held { opacity: .25; }
.icon.target .tile { outline: 3px solid #e8b04a; outline-offset: 3px; scale: 1.08; }
.ghost { position: fixed; z-index: 20; pointer-events: none; transform-origin: top left; margin: 0; }
.ghost .tile { scale: 1.12; box-shadow: 0 10px 24px #000a; }
.ghost .label { display: none; }
.home::after { content: ""; position: absolute; left: 13px; right: 13px; bottom: 8px; height: 5px; border-radius: 3px; background: #f3ead7; box-shadow: 0 0 4px #000a; }
`;

const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
// The frame URL for an app id, or null if it isn't a page of this site (?open= comes from the URL, so from anyone).
const appSrc = (id) => {
  const url = globalThis.eyamView.siteUrl(id.startsWith('#') ? './' + id : id, root.href);
  url?.searchParams.set('view', 'app');
  return url;
};
const glyphOf = (id) => APPS.get(id)?.glyph ?? '📍';

class PhoneHome extends HTMLElement {
  #layout = L.load(localStorage, IDS);
  #openId = null;
  #opener = null; // the icon an app opened from, for the zoom back and for focus
  #folderAt = null; // the slot of the folder whose panel is open
  #off = [];
  #s; #screen; #pages; #dots; #dock; #panel; #app; #frame; #clock; #tools;
  #editing = false;
  #press = null; // a pointer down on an icon: { id, x, y, icon, timer }
  #drag = null; // an icon being dragged: { icon, from, inFolder, ghost, dx, dy, k, target, edge }

  connectedCallback() {
    if (document.documentElement.dataset.view !== 'phone') return; // hidden by the page's CSS in other views
    if (!this.shadowRoot) this.#build();
    const on = (t, type, fn) => { t.addEventListener(type, fn); this.#off.push(() => t.removeEventListener(type, fn)); };
    on(window, 'popstate', () => this.#sync());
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

  /** Open a site page as an app: a LINKS href, a #/scene hash, #text, or a path from the site root (miners/). */
  open(id, from = this.#iconFor(id)) {
    if (!appSrc(id)) return;
    const url = new URL(root);
    url.searchParams.set('view', 'phone');
    if (id.startsWith('#')) url.hash = id; else url.searchParams.set('open', id);
    if (url.href !== location.href) history.pushState({ phoneApp: true }, '', url);
    this.#show(id, from);
  }

  close() {
    if (this.#openId === null) return;
    // Opened from the home screen: step back to it, so Back doesn't reopen the app. Opened by a link: go home.
    if (history.state?.phoneApp) { history.back(); return; }
    const url = new URL(root);
    url.searchParams.set('view', 'phone');
    history.pushState(null, '', url);
    this.#hide();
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
    const home = el('button', { className: 'home', type: 'button' });
    home.setAttribute('aria-label', 'Home');
    this.#app = el('div', { className: 'app', hidden: true }, home);
    this.#app.setAttribute('role', 'dialog');
    this.#tools = el('span', { className: 'tools' });
    const status = el('div', { className: 'status' }, this.#clock, this.#tools);
    this.#screen = el('div', { className: 'screen' }, status, this.#pages, this.#dots, this.#dock, this.#panel, this.#app);
    s.append(el('style', { textContent: STYLE }), el('div', { className: 'phone' }, this.#screen));

    // Home bar: tap, or swipe up from it.
    home.addEventListener('click', () => this.close());
    home.addEventListener('pointerdown', (e) => {
      home.setPointerCapture(e.pointerId);
      const y = e.clientY;
      home.addEventListener('pointerup', (u) => { if (y - u.clientY > 40) this.close(); }, { once: true });
    });
    this.#pages.addEventListener('scroll', () => this.#markDot(), { passive: true });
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
    const page = this.#page();
    this.#pages.replaceChildren(...this.#layout.pages.map((items, p) => {
      const g = el('div', { className: 'page' }, ...items.map((it, index) => this.#icon(it, { where: 'page', page: p, index })));
      g.setAttribute('aria-label', `Page ${p + 1} of ${this.#layout.pages.length}`);
      return g;
    }));
    this.#dock.replaceChildren(...this.#layout.dock.map((it, index) => this.#icon(it, { where: 'dock', index })));
    this.#dots.replaceChildren(...this.#layout.pages.map((_, p) => {
      const b = el('button', { type: 'button' });
      b.setAttribute('aria-label', `Page ${p + 1}`);
      b.addEventListener('click', () => this.#goPage(p));
      return b;
    }));
    this.#goPage(Math.min(page, this.#layout.pages.length - 1), 'instant');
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

  #page() { return this.#pages.clientWidth ? Math.round(this.#pages.scrollLeft / this.#pages.clientWidth) : 0; }
  #goPage(p, behavior = reduced.matches ? 'instant' : 'smooth') { this.#pages.scrollTo({ left: p * this.#pages.clientWidth, behavior }); this.#markDot(p); }
  #markDot(p = this.#page()) { [...this.#dots.children].forEach((d, i) => d.toggleAttribute('aria-current', i === p)); }

  // Wide screens: the phone in a frame, scaled down to fit the window. Narrow screens: the phone fills it.
  #fit() {
    const top = this.getBoundingClientRect().top + scrollY;
    const phone = this.#s.querySelector('.phone');
    if (narrow.matches) { phone.style.transform = ''; this.style.height = `${innerHeight - top}px`; return; }
    const k = Math.min(1, (innerHeight - top - 32) / FRAME_H, (innerWidth - 32) / FRAME_W);
    phone.style.transform = `scale(${k})`;
    this.style.height = `${FRAME_H * k + 32}px`;
  }

  // ---- taps ----

  #tap(e) {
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
    const icon = e.target.closest('.icon');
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
        this.#pages.append(el('div', { className: 'page' }));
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
    const to = box.classList.contains('dock') ? { where: 'dock', index: at } : { where: 'page', page: [...this.#pages.children].indexOf(box), index: at };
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

  // Jiggle mode, keyboard: arrows move the focused icon one slot (up and down: a row of 4).
  #key(e) {
    const icon = e.target.closest?.('.icon');
    const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -4, ArrowDown: 4 }[e.key];
    if (!this.#editing || !icon || !step || icon.dataset.inFolder !== undefined) return;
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
    else if (this.#openId !== null) this.close();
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

  #sync() {
    const u = new URL(location.href);
    const id = u.searchParams.get('open') || (u.hash.startsWith('#/') || u.hash === '#text' ? u.hash : null);
    if (id) this.#show(id, this.#iconFor(id)); else this.#hide();
  }

  #show(id, from) {
    if (this.#openId === id) return;
    this.#closeFolder();
    const src = appSrc(id);
    if (!src) { this.#hide(); return; }
    this.#openId = id;
    this.#opener = from ?? null;
    // A new frame each time: changing one frame's src adds entries to the page's Back history.
    this.#frame?.remove();
    this.#frame = el('iframe', { title: APPS.get(id)?.label ?? 'App', src: src.href });
    // Keys inside the app reach the app's own document, so listen there for Escape (same origin).
    this.#frame.addEventListener('load', (e) => {
      e.target.contentWindow?.addEventListener('keydown', (k) => { if (k.key === 'Escape') this.close(); });
    });
    this.#app.prepend(this.#frame);
    this.#app.hidden = false;
    this.#setInert(true);
    this.#zoom(false);
    this.#frame.focus();
  }

  #hide() {
    if (this.#openId === null) return;
    this.#openId = null;
    this.#setInert(false);
    this.#zoom(true).then(() => {
      if (this.#openId !== null) return; // reopened meanwhile
      this.#app.hidden = true;
      this.#frame?.remove();
      this.#frame = null;
    });
    this.#opener?.focus();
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

customElements.define('phone-home', PhoneHome);
