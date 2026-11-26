/** Entry point: load the page for this URL from content and hand it to <newspaper-shell>. */
import type { NewspaperShell } from './newspaper-shell.ts';
import { loadPage } from './load.ts';
import { renderPage } from './render.ts';
import { createSource } from './sources.ts';

const page = await loadPage(new URL(location.href), {
  main: createSource(import.meta.env.VITE_MAIN_SOURCE ?? 'local:/content'),
  make: createSource,
});
const p = page.paper;
const name = p?.name || 'Newspaper';
const shell = document.querySelector<NewspaperShell>('newspaper-shell')!;

document.querySelector<HTMLLinkElement>('#style')!.href = `/css/${page.style}.css`;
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
// defined last so the shell's first render already has the paper (no flash of its [placeholder] defaults)
await import('./newspaper-shell.ts');
