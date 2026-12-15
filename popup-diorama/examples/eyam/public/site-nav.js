// <site-nav>: the site header and its links, shared by every page. Wide screens show the links inline;
// narrow ones put them in a popover behind a ☰ button. Links resolve from this script's folder (the site root),
// so the same element works on the book page and on /veecee/ or /miners/.
const LINKS = [
  ['Explore', '#/village'],
  ['The church', '#/st-lawrences'],
  ['The Institute', '#/church-street'],
  ['The green and stocks', '#/the-green'],
  ['Museum', '#/museum'],
  ['Sports field', '#/sports-field'],
  ['Playground', '#/playground'],
  ['The Miners Arms', '#/village/miners-arms'],
  ['Miners game', 'miners/'],
  ['VeeCee game', 'veecee/'],
  ['Pump track game', 'pump-track/'],
  ['Read as text', '#text'],
];

const CSS = `
site-nav { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 12px 24px; padding: 16px clamp(16px, 3vw, 32px); border-bottom: 1px solid #34413a; font-family: "Figtree", system-ui, sans-serif; }
site-nav .home { font-family: "Fraunces", Georgia, serif; font-size: 22px; font-weight: 650; color: #f3ead7; text-decoration: none; }
site-nav ul { display: flex; flex-wrap: wrap; gap: 6px 20px; list-style: none; margin: 0; padding: 0; font-weight: 600; }
site-nav nav a { color: #f3ead7; text-decoration: none; padding: 6px 2px; }
site-nav nav a:hover, site-nav nav a[aria-current] { text-decoration: underline; }
site-nav .menu { display: none; font: inherit; font-size: 22px; line-height: 1; color: #f3ead7; background: none; border: 1px solid #34413a; border-radius: 8px; padding: 6px 10px; cursor: pointer; }
@media (min-width: 1101px) {
  site-nav nav[popover] { display: block; position: static; inset: auto; margin: 0; padding: 0; border: 0; background: none; color: inherit; overflow: visible; }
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
// On the book page, keep #/… links relative: they then change only the hash, which the book follows.
const href = (to) => (onRoot && to.startsWith('#') ? to : new URL(to, root).href);

class SiteNav extends HTMLElement {
  connectedCallback() {
    if (this.firstChild) return;
    const style = document.createElement('style');
    style.textContent = CSS;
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
    this.append(home, menu, nav);
  }
}
customElements.define('site-nav', SiteNav);
