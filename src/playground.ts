/** Dev-only entry for /playground.html: the real reader and editor on in-memory content, already signed in as admin. */
import type { NewspaperShell } from './newspaper-shell.ts';
import { makeShow } from './show.ts';
import { createSource } from './sources.ts';
import { bar, el, errorMessage, navigate, startEditMode } from './edit/mode.ts';
import { memoryApi } from './playground/memory-api.ts';
import contentList from 'virtual:content-list';
import { playgroundAddress, playgroundTarget } from './playground/address.ts';

const shell = document.querySelector<NewspaperShell>('newspaper-shell')!;
const styleLink = document.querySelector<HTMLLinkElement>('#style')!;
const mem = memoryApi({ storage: sessionStorage, samples: contentList });
const source = mem.source(createSource('local:/content'));

/** The menu links carry the page's own params (issue, style), never `page`. */
const siteSearch = () => {
  const q = new URLSearchParams(location.search);
  q.delete('page');
  const s = q.toString();
  return s ? `?${s}` : '';
};
const show = makeShow({ shell, styleLink, search: siteSearch });

function showChanges(): void {
  const { files, images } = mem.overlay();
  const items = Object.entries(files).map(([path, text]) => {
    const pre = el('pre', { textContent: text });
    return el('section', {}, el('h4', { textContent: path }),
      el('button', { type: 'button', textContent: 'Copy', onclick: () => void navigator.clipboard.writeText(text) }), pre);
  });
  const imgs = Object.keys(images).map((p) => el('li', { textContent: p }));
  const d = el('dialog', { className: 'ed-dialog pg-changes' },
    el('h3', { textContent: 'Changes in this playground' }),
    ...(items.length ? items : [el('p', { textContent: 'Nothing saved yet.' })]),
    ...(imgs.length ? [el('h4', { textContent: 'Photos' }), el('ul', {}, ...imgs)] : []),
    el('button', { type: 'button', textContent: 'Close', onclick: () => d.close() }));
  d.addEventListener('close', () => d.remove());
  document.body.append(d);
  d.showModal();
}

// links inside the playground stay inside it (the shell's menu is in shadow DOM, so use the composed path)
document.addEventListener('click', (e) => {
  if (e.defaultPrevented) return;
  const a = e.composedPath().find((n): n is HTMLAnchorElement => n instanceof HTMLAnchorElement);
  if (!a) return;
  const to = playgroundTarget({ href: a.href, target: a.target, modified: e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0 }, location.href);
  if (to) { e.preventDefault(); void navigate(to); }
});

try {
  await startEditMode({
    token: 'playground', show, url: playgroundAddress.fromAddress(location),
    api: mem.api, source, address: playgroundAddress, editing: true, playground: true,
  });
  bar().append(
    el('button', { type: 'button', textContent: 'Show changes', onclick: showChanges }),
    el('button', { type: 'button', textContent: 'Reset', onclick: () => {
      if (!confirm('Throw away everything in this playground and start again from the sample?')) return;
      mem.reset();
      location.reload();
    } }),
  );
} catch (e) {
  console.error(e);
  shell.textContent = `The playground could not start: ${errorMessage(e)}`;
}
await import('./newspaper-shell.ts');
