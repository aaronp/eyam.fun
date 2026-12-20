import { createBook, toOutlineHtml } from '../../src/index';
import './gazette';
import { eyam } from './manifest';

const book = document.querySelector('popup-book');
if (!book) throw new Error('example: no <popup-book> on the page');

// Hosts that cannot use #/path URLs (e.g. an embedded preview) build with VITE_ROUTING=none:
// the book then keeps its place itself, and the site's links drive it through book.go().
const routing = import.meta.env.VITE_ROUTING ?? 'hash';
if (routing !== 'hash' && routing !== 'none') throw new Error(`example: VITE_ROUTING="${routing}" must be "hash" or "none"`);
if (routing === 'none') {
  book.removeAttribute('routing');
  document.addEventListener('click', (e) => {
    const a = (e.target as Element).closest<HTMLAnchorElement>('a[href^="#/"]');
    if (!a) return;
    e.preventDefault();
    const r = book.go(a.getAttribute('href')!.slice(1));
    if (!r.ok) throw new Error(`example: site link to a route the book does not have: ${r.reason}`);
    book.scrollIntoView({ behavior: 'smooth', block: 'start' });
  });
}

// In Phone view the book is hidden and the phone owns the URL's hash, so the book must not write it.
if (document.documentElement.dataset.view === 'phone') book.removeAttribute('routing');

book.manifest = eyam;

// The same words as plain HTML, for the "read it as text" section and search engines.
// On a real site, render this at build time into the page instead of at runtime.
const text = document.querySelector('#text-version');
if (!text) throw new Error('example: no #text-version on the page');
text.innerHTML = toOutlineHtml(createBook(eyam));
