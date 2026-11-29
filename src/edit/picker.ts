/** The link picker: choose a page (or one story on it) from a list instead of typing a path. */
import { readDoc } from '../doc.ts';
import { parseFile } from '../parse.ts';
import { contentCandidates } from '../routes.ts';
import { pagePathToFile } from './fields.ts';
import { filterRows, pageRows, sitePathOf, storiesOf, withStoryId, type PageRow } from './links.ts';
import { newPageText } from './model.ts';
import { api, contentSource, currentPage, el, errorMessage, session } from './mode.ts';

export interface Target { href: string; title: string }

/** "New page…": asks for a site path; links to it if it exists, else creates it (if allowed). Null = cancelled. */
export async function newPage(): Promise<string | null> {
  const input = prompt('Site path of the new page (e.g. /news/bus-shelter)');
  if (input === null) return null;
  const file = pagePathToFile(input);
  if (!file) throw new Error('Not a valid page path');
  const site = sitePathOf(file); // the same path dirty() counts links by (a/index.md is /a)
  const src = session().source({ url: () => '#', get: async () => null }); // untagged reads go to the session
  for (const c of contentCandidates(site, {})) if ((await src.get(c)) !== null) return site;
  if (!(await api().me(file)).canCreate) throw new Error(`You may not create pages at ${site}`);
  const name = site.split('/').at(-1)!.replace(/-+/g, ' ');
  session().create(file, newPageText(name.charAt(0).toUpperCase() + name.slice(1)));
  return site;
}

/** Picks a link target; the title is for link text. `stories` defaults to on (pages expand to their stories); pass false to pick pages only. Null = cancelled. */
export async function pickTarget(o: { web?: boolean; stories?: boolean }): Promise<Target | null> {
  const files = await api().pages();
  // ponytail: one read per page for titles; add titles to /api/pages if the paper grows past ~100 pages
  const titles: Record<string, string> = {};
  await Promise.all(files.map(async (f) => {
    try {
      const t = parseFile((await contentSource().get(f)) ?? '').meta.title;
      if (typeof t === 'string') titles[f] = t;
    } catch { /* untitled */ }
  }));
  const rows = pageRows(files, titles, currentPage()?.paper?.sections ?? []);

  return new Promise((resolve) => {
    let result: Target | null = null;
    let expanded = false;
    const finish = (t: Target) => { result = t; d.close(); };
    const q = el('input', { type: 'search', placeholder: 'Search pages', ariaLabel: 'Search pages', autofocus: true });
    const list = el('div', { className: 'ed-pick-list' });
    const msg = el('p', { className: 'ed-dlg-msg', role: 'alert' });
    const guard = (f: () => Promise<void>) => () => { msg.textContent = ''; f().catch((e) => { msg.textContent = errorMessage(e); }); };

    const expand = async (r: PageRow) => {
      const text = (await contentSource().get(r.file)) ?? '';
      expanded = true;
      list.replaceChildren(
        el('button', { type: 'button', className: 'ed-pick-row', textContent: `${r.title} (whole page)`, onclick: () => finish({ href: r.site, title: r.title }) }),
        ...storiesOf(text).map((s) => el('button', { type: 'button', className: 'ed-pick-row ed-pick-story', textContent: s.headline || '(untitled)', onclick: guard(async () => {
          let id = s.anchor;
          if (!s.hasId && (await api().me(r.file)).rights?.edit) {
            await session().doc(r.file);
            const w = withStoryId(text, s.index);
            session().update(r.file, readDoc(w.text));
            id = w.id;
          }
          finish({ href: `${r.site}#${id}`, title: s.headline || r.title });
        }) })));
    };
    const rowButton = (r: PageRow) => el('button', { type: 'button', className: 'ed-pick-row', title: r.site, onclick: guard(async () => {
      if (o.stories !== false) await expand(r); else finish({ href: r.site, title: r.title });
    }) }, r.title, el('small', { textContent: ` ${r.site}` }));
    const render = () => { expanded = false; list.replaceChildren(...filterRows(rows, q.value).map(rowButton)); };
    q.oninput = render;
    render();

    const d = el('dialog', { className: 'ed-dialog ed-picker' }, el('h3', { textContent: 'Link to…' }), q, list, msg,
      el('div', { className: 'ed-dlg-actions' },
        el('button', { type: 'button', textContent: 'Cancel', onclick: () => d.close() }),
        el('button', { type: 'button', textContent: '+ New page…', onclick: guard(async () => {
          const site = await newPage();
          if (site !== null) finish({ href: site, title: site.split('/').at(-1) || site });
        }) }),
        ...(o.web ? [el('button', { type: 'button', textContent: 'Web address…', onclick: () => {
          const href = prompt('Link address');
          if (href) finish({ href, title: href });
        } })] : [])));
    d.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') e.stopPropagation(); // cancels the picker only, not the panel editor behind it
      if (e.key !== 'Enter' || e.target !== q) return;
      e.preventDefault();
      // in the expanded (stories) view Enter does nothing: click "whole page" or a story
      if (!expanded) list.querySelector('button')?.click(); // Enter picks the first visible row
    });
    d.addEventListener('close', () => { d.remove(); resolve(result); });
    document.body.append(d);
    d.showModal();
  });
}

/** Like pickTarget but returns just the link; `stories` defaults to on. */
export const pickLink = async (o: { web?: boolean; stories?: boolean }): Promise<string | null> => (await pickTarget(o))?.href ?? null;
