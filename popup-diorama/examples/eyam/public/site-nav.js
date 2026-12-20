// <site-nav>: the site header and its links, shared by every page. Wide screens show the links inline;
// narrow ones put them in a popover behind a ☰ button. Links resolve from this script's folder (the site root),
// so the same element works on the book page and on /veecee/ or /miners/.
// [label, href, glyph, tile colour]: the menu uses the first two, the phone's app icons all four. An app's id is its href.
export const LINKS = [
  ['Explore', '#/village', '🏘️', '#5b7f4a'],
  ['The church', '#/st-lawrences', '⛪', '#7a5c8e'],
  ['The Institute', '#/church-street', '🏛️', '#8e6b3f'],
  ['The green and stocks', '#/the-green', '🌳', '#3f7d5c'],
  ['Museum', '#/museum', '🏺', '#a0563b'],
  ['Sports field', '#/sports-field', '⚽', '#2f7a8a'],
  ['Playground', '#/playground', '🛝', '#c0743a'],
  ['The Miners Arms', '#/village/miners-arms', '🍺', '#8a3b3b'],
  ['Miners game', 'miners/', '⛏️', '#4a4f6b'],
  ['VeeCee game', 'veecee/', '🎮', '#3b5f8a'],
  ['Pump track game', 'pump-track/', '🚲', '#b08a2e'],
  ['Read as text', '#text', '📖', '#6b6355'],
];

const CSS = `
site-nav { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 12px 24px; padding: 16px clamp(16px, 3vw, 32px); border-bottom: 1px solid #34413a; font-family: "Figtree", system-ui, sans-serif; }
site-nav .home { font-family: "Fraunces", Georgia, serif; font-size: 22px; font-weight: 650; color: #f3ead7; text-decoration: none; }
site-nav ul { display: flex; flex-wrap: wrap; gap: 6px 20px; list-style: none; margin: 0; padding: 0; font-weight: 600; }
site-nav nav a { color: #f3ead7; text-decoration: none; padding: 6px 2px; }
site-nav nav a:hover, site-nav nav a[aria-current] { text-decoration: underline; }
site-nav .end { order: 1; display: flex; align-items: center; gap: 12px; }
site-nav .views { display: flex; border: 1px solid #34413a; border-radius: 8px; overflow: hidden; }
site-nav .views button { font: inherit; font-size: 14px; font-weight: 600; color: #f3ead7; background: none; border: 0; padding: 7px 12px; cursor: pointer; }
site-nav .views button[aria-pressed="true"] { background: #e8b04a; color: #1f2a25; }
site-nav .menu { display: none; font: inherit; font-size: 22px; line-height: 1; color: #f3ead7; background: none; border: 1px solid #34413a; border-radius: 8px; padding: 6px 10px; cursor: pointer; }
@media (min-width: 1101px) {
  site-nav nav[popover] { flex: 1 1 0; min-width: 0; display: block; position: static; inset: auto; margin: 0; padding: 0; border: 0; background: none; color: inherit; overflow: visible; }
}
@media (max-width: 1100px) {
  site-nav .menu { display: block; }
  site-nav nav[popover] { inset: 64px 12px auto auto; margin: 0; min-width: 220px; max-height: calc(100vh - 80px); overflow: auto; padding: 8px; background: #26312c; color: #f3ead7; border: 1px solid #34413a; border-radius: 10px; box-shadow: 0 12px 32px #0008; }
  site-nav ul { flex-direction: column; gap: 0; }
  site-nav nav a { display: block; padding: 10px 12px; border-radius: 6px; }
  site-nav nav a:hover { background: #34413a; text-decoration: none; }
}`;

const root = new URL('./', import.meta.url);
const onRoot = [root.pathname, root.pathname + 'index.html'].includes(location.pathname);
const { current: view, withView } = globalThis.eyamView; // from view.js, loaded first in <head>
const hasView = new URLSearchParams(location.search).has('view');

// A site URL as a phone app id: a #hash on the book page, or a path from the site root (miners/).
const idFor = (url) => (url.pathname === root.pathname || url.pathname === root.pathname + 'index.html' ? url.hash || '#/village' : url.pathname.slice(root.pathname.length));
// The phone lives on the book page; elsewhere, Phone view goes there and opens this page as an app.
const phoneUrl = () => { const u = new URL(root); u.searchParams.set('view', 'phone'); u.searchParams.set('open', idFor(new URL(location.href))); return u.href; };
if (view === 'phone' && !onRoot) location.replace(phoneUrl());

// Every link on the site keeps ?view. In Phone view, the header's links open their page inside the phone.
// (Clicks inside <phone-home> arrive retargeted to it, with no <a>, so the phone handles its own.)
document.addEventListener('click', (e) => {
  const a = e.target.closest?.('a[href]');
  if (!a || a.target || a.hasAttribute('download')) return;
  const url = new URL(a.href);
  if (url.origin !== location.origin) return;
  const phone = view === 'phone' && document.querySelector('phone-home');
  if (phone && !(e.metaKey || e.ctrlKey || e.shiftKey || e.button)) {
    e.preventDefault();
    if (a.classList.contains('home')) phone.close(); else phone.open(idFor(url));
    return;
  }
  // Hash-only links keep the query anyway, and main.ts (VITE_ROUTING=none) looks for them by their #/ href.
  if (hasView && !a.getAttribute('href').startsWith('#')) a.href = withView(a.getAttribute('href'), location.href, view);
}, true);

function switchTo(next) {
  if (next === view) return;
  if (next === 'phone' && !onRoot) { location.href = phoneUrl(); return; }
  const here = new URL(location.href), open = here.searchParams.get('open');
  // Leaving the phone with a game open goes to that game's page.
  const to = (next === 'book' && open && globalThis.eyamView.siteUrl(open, root.href)) || here;
  to.searchParams.delete('open');
  to.searchParams.set('view', next);
  location.href = to.href;
}
// On the book page, keep #/… links relative: they then change only the hash, which the book follows.
const href = (to) => (onRoot && to.startsWith('#') ? to : new URL(to, root).href);

class SiteNav extends HTMLElement {
  connectedCallback() {
    if (this.firstChild) return;
    const style = document.createElement('style');
    // Inside the phone, the phone is the frame: no header.
    style.textContent = view === 'app' ? 'site-nav{display:none}' : CSS;
    document.head.append(style);
    const here = new URL(location.href);
    const a = (label, to) => {
      const el = Object.assign(document.createElement('a'), { href: href(to), textContent: label });
      if (!to.startsWith('#') && new URL(to, root).pathname === here.pathname) el.setAttribute('aria-current', 'page');
      return el;
    };
    const home = a('Eyam', onRoot ? '#/village' : './');
    home.className = 'home';
    const menu = Object.assign(document.createElement('button'), { type: 'button', className: 'menu', textContent: '☰' });
    menu.setAttribute('aria-label', 'Menu');
    menu.setAttribute('popovertarget', 'site-nav');
    const nav = document.createElement('nav');
    Object.assign(nav, { id: 'site-nav', popover: 'auto' });
    nav.setAttribute('aria-label', 'Site');
    const ul = document.createElement('ul');
    for (const [label, to] of LINKS) { const li = document.createElement('li'); li.append(a(label, to)); ul.append(li); }
    nav.append(ul);
    // Choosing a link closes the narrow-screen menu.
    nav.addEventListener('click', (e) => { if (e.target.closest('a') && nav.matches(':popover-open')) nav.hidePopover(); });
    const views = document.createElement('div');
    views.className = 'views';
    views.setAttribute('role', 'group');
    views.setAttribute('aria-label', 'View');
    for (const [label, v] of [['Book', 'book'], ['Phone', 'phone']]) {
      const b = Object.assign(document.createElement('button'), { type: 'button', textContent: label });
      b.setAttribute('aria-pressed', String(view === v));
      b.addEventListener('click', () => switchTo(v));
      views.append(b);
    }
    const end = document.createElement('div');
    end.className = 'end';
    end.append(views, menu);
    this.append(home, end, nav);
  }
}
customElements.define('site-nav', SiteNav);
