import type { Book } from './book';
import type { BlockT } from './schema';

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] as string);

function blocks(bs: readonly BlockT[]): string {
  return bs.map((b) => {
    switch (b.type) {
      case 'heading': return `<h3>${esc(b.text)}</h3>`;
      case 'paragraph': return `<p>${esc(b.text)}</p>`;
      case 'list': return `<ul>${b.items.map((i) => `<li>${esc(i)}</li>`).join('')}</ul>`;
      case 'links': return `<ul>${b.items.map((i) => `<li><a href="${esc(i.href)}">${esc(i.label)}</a></li>`).join('')}</ul>`;
    }
  }).join('');
}

/**
 * Pure: the book's words as plain, semantic HTML: every reachable scene with its title,
 * summary and body, linked by route. Put it inside <popup-book> at build time (it is
 * light-DOM fallback: shown if scripts do not run, and read by search engines), or use it
 * for a "text only" version of the site.
 */
export function toOutlineHtml(book: Book, routeHref: (route: string) => string = (r) => '#' + r): string {
  const items = book.contents.map((c) => {
    const s = book.scene(c.route[c.route.length - 1] as string);
    const route = '/' + c.route.join('/');
    return `<li><article><h2 id="${esc(c.route.join('-'))}"><a href="${esc(routeHref(route))}">${esc(s.title)}</a></h2><p>${esc(s.summary)}</p>${blocks(s.body)}</article></li>`;
  });
  return `<nav aria-label="${esc(book.title)}"><ol>${items.join('')}</ol></nav>`;
}
