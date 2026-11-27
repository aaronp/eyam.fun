/** Renders a loaded page into <newspaper-shell>; shared by the site (app.ts) and the playground. */
import type { NewspaperShell } from './newspaper-shell.ts';
import type { LoadedPage } from './load.ts';
import { shellHtml } from './render.ts';

export type Show = (page: LoadedPage, opts?: { edit?: boolean }) => void;

const setExpanded = (st: Element, on: boolean) => {
  st.toggleAttribute('expanded', on);
  const btn = st.querySelector('.read-more');
  if (btn) { btn.setAttribute('aria-expanded', String(on)); btn.textContent = on ? 'Show less' : 'Read more ⤢'; }
};

/**
 * `search()` is the query string the shell's menu links carry; `signIn()` is the Sign in href, or null for none.
 * The returned `show` replaces whatever the shell held, so it can run again (edit mode re-renders).
 */
export function makeShow(o: { shell: NewspaperShell; styleLink: HTMLLinkElement; search: () => string; signIn?: () => string | null }): Show {
  const { shell, styleLink } = o;
  // delegated, attached once so show() can run again
  shell.addEventListener('click', (e) => {
    const b = (e.target as Element).closest('.read-more');
    if (b) setExpanded(b.closest('news-story')!, !b.closest('news-story')!.hasAttribute('expanded'));
  });

  return (page, opts = {}) => {
    const p = page.paper;
    const name = p?.name || 'Newspaper';

    styleLink.href = `/css/${page.style}.css`;
    document.title = page.title && page.title !== name ? `${page.title} · ${name}` : name;

    Object.assign(shell, {
      variant: page.style, name, date: p?.date ?? '', volume: p?.volume ?? '', price: p?.price ?? '',
      sections: p?.sections ?? [], current: page.section, search: o.search(),
    });
    shell.replaceChildren();
    for (const [slot, text] of [['motto', p?.motto], ['ear-left', p?.earLeft], ['ear-right', p?.earRight], ['imprint', p?.imprint]] as const) {
      const el = document.createElement(slot === 'imprint' ? 'div' : 'span');
      el.slot = slot;
      el.textContent = text ?? '';
      shell.append(el);
    }
    const signIn = o.signIn?.() ?? null;
    if (signIn) {
      const a = document.createElement('a');
      a.slot = 'imprint';
      a.className = 'sign-in';
      a.href = signIn;
      a.textContent = 'Sign in';
      shell.append(a);
    }
    // renderPage escapes all content and metadata
    shell.insertAdjacentHTML('beforeend', shellHtml(page, opts));
    if (opts.edit) return;
    let id = location.hash.slice(1);
    try { id = decodeURIComponent(id); } catch { /* malformed escape (#%E0): use it raw */ }
    const target = id ? shell.querySelector(`news-story[id="${CSS.escape(id)}"]`) : null;
    if (target) setExpanded(target, true);
    target?.scrollIntoView();
  };
}
