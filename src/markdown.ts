import { Marked } from 'marked';

const ENT: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const esc = (s: string): string => s.replace(/[&<>"']/g, (c) => ENT[c]!);

const SCHEME = /^[a-z][a-z0-9+.-]*:/i;
/** Allow http(s), mailto and scheme-less URLs; any other scheme becomes '#'. */
export function safeUrl(u: string): string {
  const t = u.replace(/^[\s\u0000-\u001f]+/, '');
  // Browsers drop tabs/newlines inside the scheme, so strip them before testing.
  const probe = t.replace(/[\u0000-\u001f]/g, '');
  return SCHEME.test(probe) && !/^(https?|mailto):/i.test(probe) ? '#' : t;
}

/** For <img src> only: safeUrl, plus base64 raster data URLs (the playground's uploaded photos). SVG stays out. */
export const safeImageUrl = (u: string): string =>
  /^data:image\/(png|jpeg|webp|gif);base64,[A-Za-z0-9+/=]+$/.test(u) ? u : safeUrl(u);

export function renderMarkdown(md: string, image: (p: string) => string, link: (href: string) => string = (h) => h): string {
  const m = new Marked({
    renderer: {
      html: ({ text }) => esc(text),
      // Escape href/title ourselves: marked leaves `&` raw, so entity-encoded schemes would be decoded by the browser.
      link({ href, title, tokens }) {
        return `<a href="${esc(href)}"${title ? ` title="${esc(title)}"` : ''}>${this.parser.parseInline(tokens)}</a>`;
      },
      image: ({ href, title, text }) => `<img src="${esc(href)}" alt="${esc(text)}"${title ? ` title="${esc(title)}"` : ''}>`,
    },
  });
  m.use({
    walkTokens(t) {
      if (t.type === 'link') t.href = link(safeUrl(t.href));
      else if (t.type === 'image') t.href = safeImageUrl(t.href.startsWith('/') || !SCHEME.test(t.href) ? image(t.href) : t.href);
    },
  });
  return m.parse(md, { async: false });
}
