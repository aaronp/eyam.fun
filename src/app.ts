/** Entry point: load the page for this URL from content and hand it to <newspaper-shell>. */
import type { NewspaperShell } from './newspaper-shell.ts';
import { loadPage } from './load.ts';
import { renderPage } from './render.ts';
import { createSource } from './sources.ts';

const shell = document.querySelector<NewspaperShell>('newspaper-shell')!;
const styleLink = document.querySelector<HTMLLinkElement>('#style')!;

try {
  const page = await loadPage(new URL(location.href), {
    main: createSource(import.meta.env.VITE_MAIN_SOURCE ?? 'local:/content'),
    make: createSource,
  });
  const p = page.paper;
  const name = p?.name || 'Newspaper';

  styleLink.href = `/css/${page.style}.css`;
  document.title = page.title && page.title !== name ? `${page.title} · ${name}` : name;

  Object.assign(shell, {
    variant: page.style, name, date: p?.date ?? '', volume: p?.volume ?? '', price: p?.price ?? '',
    sections: p?.sections ?? [], current: page.section, search: location.search,
  });
  for (const [slot, text] of [['motto', p?.motto], ['ear-left', p?.earLeft], ['ear-right', p?.earRight], ['imprint', p?.imprint]] as const) {
    const el = document.createElement(slot === 'imprint' ? 'div' : 'span');
    el.slot = slot;
    el.textContent = text ?? '';
    shell.append(el);
  }
  // renderPage escapes all content and metadata
  shell.insertAdjacentHTML('beforeend', renderPage(page));
  const setExpanded = (st: Element, on: boolean) => {
    st.toggleAttribute('expanded', on);
    const btn = st.querySelector('.read-more');
    if (btn) { btn.setAttribute('aria-expanded', String(on)); btn.textContent = on ? 'Show less' : 'Read more ⤢'; }
  };
  shell.addEventListener('click', (e) => {
    const b = (e.target as Element).closest('.read-more');
    if (b) setExpanded(b.closest('news-story')!, !b.closest('news-story')!.hasAttribute('expanded'));
  });
  const target = location.hash.length > 1 ? shell.querySelector(`news-story[id="${CSS.escape(decodeURIComponent(location.hash.slice(1)))}"]`) : null;
  if (target) setExpanded(target, true);
  target?.scrollIntoView();
} catch (e) {
  console.error(e);
  styleLink.href = '/css/broadsheet.css';
  document.title = 'Newspaper';
  Object.assign(shell, { variant: 'broadsheet', name: 'Newspaper', date: '', volume: '', price: '', sections: [], current: -1, search: location.search });
  const pageEl = document.createElement('news-page');
  pageEl.setAttribute('name', 'Error');
  const story = document.createElement('news-story');
  const head = document.createElement('h2');
  head.slot = 'headline';
  head.textContent = 'This paper could not be loaded.';
  const msg = document.createElement('p');
  msg.slot = 'body';
  msg.className = 'placeholder';
  msg.textContent = e instanceof Error ? e.message : String(e);
  const home = document.createElement('a');
  home.setAttribute('href', '/');
  home.textContent = 'Back to the front page';
  story.append(head, msg, home);
  pageEl.append(story);
  const slots = ['ear-left', 'ear-right'].map((s) => Object.assign(document.createElement('span'), { slot: s }));
  shell.replaceChildren(...slots, pageEl);
}
// defined last so the shell's first render already has the paper (no flash of its [placeholder] defaults)
await import('./newspaper-shell.ts');
