/** Entry point: load the page for this URL from content and hand it to <newspaper-shell>. */
import type { NewspaperShell } from './newspaper-shell.ts';
import { loadPage } from './load.ts';
import { signInHref, takeToken } from './session.ts';
import { makeShow } from './show.ts';
import { createSource } from './sources.ts';

const shell = document.querySelector<NewspaperShell>('newspaper-shell')!;
const styleLink = document.querySelector<HTMLLinkElement>('#style')!;

let session: { token: string | null; hash: string };
try { session = takeToken(location.hash, sessionStorage); } catch { session = { token: null, hash: location.hash }; }
const { token, hash } = session;
if (hash !== location.hash) history.replaceState(null, '', location.pathname + location.search + hash);

const show = makeShow({
  shell, styleLink,
  search: () => location.search,
  signIn: () => (token ? null : signInHref(location.pathname + location.search)),
});

try {
  const url = new URL(location.href);
  const page = await loadPage(url, {
    main: createSource(import.meta.env.VITE_MAIN_SOURCE ?? 'local:/content'),
    make: createSource,
  });
  show(page);
  // only signed-in visitors download editor code
  if (token) {
    try { await (await import('./edit/mode.ts')).startEditMode({ token, show, url }); } catch (e) { console.error(e); }
  }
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
