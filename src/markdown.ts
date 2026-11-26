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

export function renderMarkdown(md: string, image: (p: string) => string, link: (href: string) => string = (h) => h): string {
  const m = new Marked({ renderer: { html: ({ text }) => esc(text) } });
  m.use({
    walkTokens(t) {
      if (t.type === 'link') t.href = link(safeUrl(t.href));
      else if (t.type === 'image') t.href = safeUrl(t.href.startsWith('/') || !SCHEME.test(t.href) ? image(t.href) : t.href);
    },
  });
  return m.parse(md, { async: false });
}
