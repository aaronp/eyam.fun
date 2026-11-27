/** Sections (the paper's menu), Page settings and + Page: toolbar dialogs for layout owners. */
import { STYLES } from '../load.ts';
import { parseFile } from '../parse.ts';
import { writeDoc } from '../doc.ts';
import { pagePathToFile } from './fields.ts';
import { checkSitePath, menuOf, newPageText, reorderedNames, setMenu, setMenuEntry, setPageSetting, type MenuEntry } from './model.ts';
import { api, contentSource, currentPage, el, errorMessage, flushOpen, navigate, onToolbar, rerender, session } from './mode.ts';

export type NewPagePlan = { kind: 'create' | 'go'; site: string; file: string } | { kind: 'error'; message: string };

/** What + Page should do with a typed path: create `<p>.md`, go to an existing `<p>.md` or `<p>/index.md`, or refuse. */
export async function planNewPage(input: string, exists: (file: string) => Promise<boolean>): Promise<NewPagePlan> {
  const site = checkSitePath(input);
  if (site === '/') return { kind: 'error', message: 'Pick a path other than the front page' };
  const file = site && pagePathToFile(site);
  if (!site || !file) return { kind: 'error', message: 'Not a valid page path' };
  if (await exists(file)) return { kind: 'go', site, file };
  const index = `${site.slice(1)}/index.md`;
  if (await exists(index)) return { kind: 'go', site, file: index };
  return { kind: 'create', site, file };
}

const PAPER = 'paper.md';
const exists = async (file: string) => (await contentSource().get(file)) !== null;

function dialog(title: string, body: Node[], apply: (msg: HTMLElement) => Promise<boolean | void>): void {
  const msg = el('p', { className: 'ed-dlg-msg', role: 'alert' });
  const d = el('dialog', { className: 'ed-dialog' }, el('h3', { textContent: title }), ...body, msg,
    el('div', { className: 'ed-dlg-actions' },
      el('button', { type: 'button', textContent: 'Cancel', onclick: () => d.close() }),
      el('button', { type: 'button', textContent: 'Apply', onclick: async () => {
        msg.textContent = '';
        try { if ((await apply(msg)) !== false) d.close(); } catch (e) { msg.textContent = errorMessage(e); }
      } })));
  d.addEventListener('close', () => d.remove());
  document.body.append(d);
  d.showModal();
}

async function openSections(): Promise<void> {
  await flushOpen();
  const paper = await session().doc(PAPER);
  const rows = el('div', { className: 'ed-rows' });
  const warn = el('p', { className: 'ed-warn' });
  const read = (): MenuEntry[] => [...rows.children].map((r) => {
    const [n, p] = r.querySelectorAll('input');
    return [n!.value.trim(), p!.value.trim()];
  });
  const check = () => {
    const odd = reorderedNames(read());
    warn.textContent = odd.length ? `The menu will show ${odd.join(', ')} first (names that are whole numbers sort first).` : '';
  };
  const row = ([name, path]: MenuEntry) => {
    const r = el('div', { className: 'ed-row' },
      el('input', { value: name, placeholder: 'Name', ariaLabel: 'Section name', oninput: check }),
      el('input', { value: path, placeholder: '/path', ariaLabel: 'Section path' }),
      el('button', { type: 'button', textContent: '↑', title: 'Move up', onclick: () => { r.previousElementSibling?.before(r); } }),
      el('button', { type: 'button', textContent: '↓', title: 'Move down', onclick: () => { r.nextElementSibling?.after(r); } }),
      el('button', { type: 'button', textContent: '✕', title: 'Remove', onclick: () => { r.remove(); check(); } }));
    return r;
  };
  rows.append(...menuOf(paper).map(row));
  check();
  const add = el('button', { type: 'button', textContent: '+ Section', onclick: () => rows.append(row(['', '/'])) });
  dialog('Sections', [rows, add, warn], async (msg) => {
    const entries = read();
    for (const [i, [n, p]] of entries.entries()) {
      const site = checkSitePath(p);
      if (!n || !site) { msg.textContent = `Row ${i + 1}: ${n ? 'not a valid path' : 'needs a name'}`; return false; }
      entries[i] = [n, site];
    }
    session().update(PAPER, setMenu(await session().doc(PAPER), entries));
    await rerender();
  });
}

async function openPageSettings(rootLayout: boolean): Promise<void> {
  await flushOpen();
  const page = currentPage()!;
  const file = page.file!.path;
  const doc = await session().doc(file);
  const meta = parseFile(writeDoc(doc)).meta;
  const str = (v: unknown) => (typeof v === 'string' ? v : '');
  const title = el('input', { value: str(meta.title), ariaLabel: 'Title' });
  const style = el('select', { ariaLabel: 'Style' },
    ...['', ...STYLES].map((s) => el('option', { value: s, textContent: s || '(paper default)', selected: s === str(meta.style) })));
  const entries = rootLayout ? menuOf(await session().doc(PAPER)) : [];
  const current = entries.find(([, p]) => p === page.path);
  const inMenu = el('input', { type: 'checkbox', checked: !!current, disabled: !rootLayout });
  const menuName = el('input', { value: current?.[0] ?? (str(meta.title) || page.title), ariaLabel: 'Menu name', disabled: !rootLayout });
  const note = rootLayout ? [] : [el('p', { className: 'ed-warn', textContent: 'Needs front-page layout rights' })];
  dialog('Page', [
    el('label', {}, 'Title ', title),
    el('label', {}, 'Style ', style),
    el('label', {}, inMenu, ' Show in menu as ', menuName),
    ...note,
  ], async () => {
    let d = setPageSetting(doc, 'title', title.value.trim() || null);
    d = setPageSetting(d, 'style', style.value || null);
    session().update(file, d);
    if (rootLayout) {
      const paper = await session().doc(PAPER);
      const want = inMenu.checked ? menuName.value.trim() || page.title : null;
      session().update(PAPER, setMenu(paper, setMenuEntry(menuOf(paper), page.path, want)));
    }
    await rerender();
  });
}

async function openNewPage(rootLayout: boolean): Promise<void> {
  await flushOpen();
  const path = el('input', { placeholder: '/section/page', ariaLabel: 'Page path' });
  const title = el('input', { placeholder: 'Title', ariaLabel: 'Title' });
  path.addEventListener('input', () => {
    const last = path.value.split('/').filter(Boolean).at(-1) ?? '';
    title.placeholder = last ? last[0]!.toUpperCase() + last.slice(1).replace(/-/g, ' ') : 'Title';
  });
  const addToMenu = el('input', { type: 'checkbox', disabled: !rootLayout });
  dialog('New page', [
    el('label', {}, 'Path ', path),
    el('label', {}, 'Title ', title),
    el('label', {}, addToMenu, ' Add to menu'),
  ], async (msg) => {
    const plan = await planNewPage(path.value, exists);
    if (plan.kind === 'error') { msg.textContent = plan.message; return false; }
    if (plan.kind === 'create') {
      if (!(await api().me(plan.file)).canCreate) { msg.textContent = "You can't create pages there"; return false; }
      const t = title.value.trim() || title.placeholder;
      session().create(plan.file, newPageText(t), { keep: true });
      if (addToMenu.checked) {
        const paper = await session().doc(PAPER);
        session().update(PAPER, setMenu(paper, setMenuEntry(menuOf(paper), plan.site, t)));
      }
    }
    await navigate(plan.site);
  });
}

/** Adds the Sections / Page / + Page buttons to the edit toolbar for whoever has the layout rights they need. */
export function install(): void {
  onToolbar((x, r) => {
    const root = !!r.root?.layout, page = !!r.page?.layout && currentPage()?.file?.source === 'main';
    const b = (text: string, title: string, on: () => Promise<void>) =>
      x.append(el('button', { type: 'button', textContent: text, title, onclick: () => void on().catch((e) => console.error(e)) }));
    if (root) b('Sections', "Edit the paper's menu", openSections);
    if (page) b('Page', "This page's title, style and menu entry", () => openPageSettings(root));
    if (root || page) b('+ Page', 'Create a new page', () => openNewPage(root));
  });
}
