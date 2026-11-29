import './edit.css';
import { loadPage, type LoadedPage } from '../load.ts';
import { createSource, type ContentSource } from '../sources.ts';
import { normalizePath, withParams } from '../routes.ts';
import { DISPLAY_VALUES } from '../render.ts';
import { PRESETS } from '../layout.ts';
import { DISPLAY_KEYS, type Rights } from '../permissions.ts';
import { ApiError, createApi, type Api, type Published } from './api.ts';
import { EditSession, insert, move, remove, setDisplay, setPreset } from './model.ts';
import type { Doc } from '../doc.ts';

import type { Show } from '../show.ts';

/** How a site URL maps to the browser's address bar (identity on the site; the playground maps it into ?page=). */
export interface Address { toAddress(site: URL): string; fromAddress(loc: Pick<Location, 'href'>): URL }
/** A history move is a new page only when path or query changed; hash-only moves (anchors) just scroll. */
export const pageChanged = (from: URL, to: URL): boolean => from.pathname + from.search !== to.pathname + to.search;

export const siteAddress: Address = {
  toAddress: (u) => u.pathname + u.search + u.hash,
  fromAddress: (loc) => new URL(loc.href),
};
type PanelHook = (el: HTMLElement, file: string, index: number, rights: Rights) => void;

const TOKEN_KEY = 'eyam-token';
// allowed values per display key; '' = remove the key
const CHOICES: Record<string, readonly string[]> = {
  size: ['lead', 'feature', 'column', 'brief'],
  span: ['1', '2', '3', '4', '5', '6', '7', '8'],
  rows: ['1', '2', '3'],
  ...DISPLAY_VALUES,
};

// ---- pure decisions (unit-tested) ----

/** The panel's rights if it is an editable `main:` file, else null. */
export const panelRights = (file: string, rights: ReadonlyMap<string, Rights>): Rights | null =>
  file.startsWith('main:') ? (rights.get(file.slice(5)) ?? null) : null;

export const isEditable = (file: string, rights: ReadonlyMap<string, Rights>): boolean => !!panelRights(file, rights)?.edit;

/** A top-level block of the page file: layout ops apply only when the user has `layout` on it. */
export const isTopLevel = (file: string, pageFile: string | undefined, rights: Rights | null | undefined): boolean =>
  !!pageFile && !!rights?.layout && file === `main:${pageFile}`;

export const moveDelta = (i: number, n: number): { up: boolean; down: boolean } => ({ up: i > 0, down: i < n - 1 });

export const errorMessage = (e: unknown): string => {
  if (e instanceof ApiError && e.status === 409) {
    const path = (e.body as { path?: string } | null)?.path ?? 'a file';
    return `Changed since you opened it: ${path}. Reload to see the new version; your edits are kept until you leave the page.`;
  }
  return e instanceof Error ? e.message : String(e);
};

/** The ⚙ keys that make sense: never `slot`; no grid keys on layout-file pages. */
export const displayKeysFor = (page: Pick<LoadedPage, 'tree'>): string[] =>
  DISPLAY_KEYS.filter((k) => k !== 'slot' && !(page.tree && ['size', 'span', 'rows'].includes(k)));

/** Publish applies to pages served from the main source (not a pinned issue or other source). */
export const publishable = (page: Pick<LoadedPage, 'file'> | null): boolean => page?.file?.source === 'main';

/** Lines for the publish dialog (plain text). */
export const publishLines = (r: Published): string[] => [
  `${r.dryRun ? 'Local mode: would publish' : 'Published:'} ${r.carried.join(', ') || 'nothing'}`,
  ...r.skipped.map((s) => `Not yet live: ${s.path} (${s.reason})`),
];

export const saveLabel = (n: number): string => `Save (${n})`;

/** A typed include path -> content-root path, or null if invalid. */
export const includeSrc = (input: string): string | null => {
  const p = normalizePath(input.trim());
  return p && p !== '/' ? p : null;
};

// ---- state ----

let st: { api: Api; session: EditSession; show: Show; url: URL; source: ContentSource; address: Address; page: LoadedPage | null; editing: boolean; rights: Map<string, Rights> } | null = null;
let hooks: PanelHook[] = [];
let flushers: (() => Promise<void>)[] = [];
let ui: { bar: HTMLElement; err: HTMLElement; save: HTMLButtonElement; publish: HTMLButtonElement; toggle: HTMLButtonElement; extra: HTMLElement } | null = null;

export const session = (): EditSession => { if (!st) throw new Error('edit mode not started'); return st.session; };
export const currentPage = (): LoadedPage | null => st?.page ?? null;
export const onPanels = (fn: PanelHook): void => void hooks.push(fn);
export const api = (): Api => { if (!st) throw new Error('edit mode not started'); return st.api; };
/** Runs `fn` (e.g. closing an open panel editor) before any layout change, save or mode switch. */
export const beforeChange = (fn: () => Promise<void>): void => void flushers.push(fn);
const openEdits: (() => boolean)[] = [];
/** Registers a check for text typed in an open panel editor (not yet in the session). */
export const onOpenEdits = (fn: () => boolean): void => void openEdits.push(fn);
const unsaved = () => !!st?.session.dirty().length || openEdits.some((f) => f());
const flush = async () => { for (const f of flushers) await f(); };
/** Commits an open panel editor (as before a layout change); dialogs call it before reading the session. */
export const flushOpen = (): Promise<void> => flush();
type ToolbarHook = (extra: HTMLElement, r: { page?: Rights; root?: Rights }) => void;
const toolbars: ToolbarHook[] = [];
/** Adds controls to the edit toolbar after each render, given the page's and the front page's rights. */
export const onToolbar = (fn: ToolbarHook): void => void toolbars.push(fn);
/** Main content as edit mode sees it: head, plus unsaved edits. */
export const contentSource = (): ContentSource => { if (!st) throw new Error('edit mode not started'); return st.session.source(st.source); };

const shellEl = () => document.querySelector('newspaper-shell')!;
export const el = <K extends keyof HTMLElementTagNameMap>(tag: K, props: Partial<HTMLElementTagNameMap[K]> = {}, ...kids: (Node | string)[]): HTMLElementTagNameMap[K] => {
  const e = Object.assign(document.createElement(tag), props);
  e.append(...kids);
  return e;
};

const fail = (e: unknown) => { if (ui) ui.err.textContent = errorMessage(e); console.error(e); };
const refreshSave = () => {
  if (!ui) return;
  const n = st!.session.dirty().length, busy = n > 0 || openEdits.some((f) => f());
  ui.save.textContent = saveLabel(n); ui.save.disabled = n === 0;
  const pub = publishable(st!.page);
  ui.publish.hidden = !(pub && st!.editing);
  ui.publish.disabled = busy || !pub; ui.publish.title = busy ? 'Save first' : 'Publish this page';
};

function showDialog(lines: string[]) {
  const d = el('dialog', { className: 'ed-dialog' }, ...lines.map((l) => el('p', { textContent: l })),
    el('button', { type: 'button', textContent: 'Close', onclick: () => d.close() }));
  d.addEventListener('close', () => d.remove());
  document.body.append(d);
  d.showModal();
}

async function publishPage() {
  ui!.err.textContent = '';
  try {
    await flush();
    refreshSave();
    if (ui!.publish.disabled) return fail(new Error('Save first'));
    const r = await st!.api.publish(st!.page!.file!.path);
    showDialog(publishLines(r));
  } catch (e) {
    if (e instanceof ApiError && e.status === 409 && /no live branch/.test(e.message)) {
      showDialog(['There is no live branch in the content repo yet. Create it (git branch live), then try again. See the README, "Content repo".']);
    } else fail(e);
  }
}

let seq = 0;
export async function rerender(): Promise<void> {
  if (!st) return;
  const mine = ++seq;
  const u = new URL(st.url);
  u.searchParams.set('issue', 'latest');
  const page = await loadPage(u, { main: st.session.source(st.source), make: createSource });
  if (mine !== seq) return; // a newer render superseded this one
  st.page = page;
  st.show(page, { edit: st.editing });
  if (st.editing) await decorate();
  refreshSave();
}

async function decorate(): Promise<void> {
  const s = st!, page = s.page!;
  const shell = shellEl();
  const nodes = [...shell.querySelectorAll<HTMLElement>('[data-file]')];
  const files = new Set(nodes.map((n) => n.dataset.file!).concat(page.file ? [`main:${page.file.path}`] : [], ['main:index.md']));
  await Promise.all([...files].filter((f) => f.startsWith('main:') && !s.rights.has(f.slice(5))).map(async (f) => {
    try { const me = await s.api.me(f.slice(5)); s.rights.set(f.slice(5), me.rights ?? { layout: false, edit: false }); }
    catch (e) { fail(e); } // not cached: retried on the next render
  }));
  const pageRights = page.file ? s.rights.get(page.file.path) : undefined;
  renderExtra(pageRights, s.rights.get('index.md'));
  const top = nodes.filter((n) => n.tagName === 'NEWS-STORY');
  for (const n of nodes) {
    const file = n.dataset.file!, index = Number(n.dataset.block);
    const r = panelRights(file, s.rights);
    if (r?.edit) {
      n.classList.add('editable');
      const ctl = el('span', { className: 'ed-ctl' });
      if (n.tagName === 'NEWS-STORY') n.append(ctl);
      else n.prepend(ctl);
      // the panel editor (and Milkdown) loads on first use
      ctl.append(el('button', { type: 'button', textContent: '✎', title: 'Edit this panel', onclick: () => void import('./panel.ts').then((m) => m.openPanel(n)).catch(fail) }));
      for (const h of hooks) h(n, file, index, r);
    }
  }
  if (!pageRights?.layout) return;
  const mine = top.filter((n) => isTopLevel(n.dataset.file!, page.file?.path, pageRights));
  mine.forEach((n, k) => layoutControls(n, Number(n.dataset.block), k, mine.length));
}

const withDoc = (fn: (d: Doc) => Doc) => async () => {
  try {
    await flush();
    const path = st!.page!.file!.path;
    st!.session.update(path, fn(await st!.session.doc(path)));
    await rerender();
  } catch (e) { fail(e); }
};

function layoutControls(n: HTMLElement, i: number, k: number, count: number) {
  const ctl = n.querySelector<HTMLElement>(':scope > .ed-ctl') ?? n.appendChild(el('span', { className: 'ed-ctl' }));
  const { up, down } = moveDelta(k, count);
  const b = (text: string, title: string, on: () => void, disabled = false) => ctl.append(el('button', { type: 'button', textContent: text, title, disabled, onclick: on }));
  if (!st!.page?.tree) {
    b('↑', 'Move up', withDoc((d) => move(d, i, -1)), !up);
    b('↓', 'Move down', withDoc((d) => move(d, i, 1)), !down);
  }
  b('✕', 'Remove', () => { if (confirm('Remove this panel?')) void withDoc((d) => remove(d, i))(); });
  b('⚙', 'Display', () => togglePop(n, i));
}

async function togglePop(n: HTMLElement, i: number) {
  const old = n.querySelector('.ed-pop');
  if (old) return old.remove();
  const path = st!.page!.file!.path;
  let doc: Doc;
  try { doc = await st!.session.doc(path); } catch (e) { return fail(e); }
  const meta = doc.blocks[i]?.block.meta ?? {};
  const pop = el('div', { className: 'ed-pop' });
  for (const key of displayKeysFor(st!.page!)) {
    const cur = meta[key] ?? '';
    const opts = ['', ...(CHOICES[key] ?? [])];
    if (!opts.includes(cur)) opts.push(cur);
    const sel: HTMLSelectElement = el('select', { onchange: withDoc((d) => setDisplay(d, i, key, sel.value || null)) },
      ...opts.map((o) => el('option', { value: o, textContent: o || '(default)', selected: o === cur })));
    pop.append(el('label', { textContent: key }), sel);
  }
  n.append(pop);
}

function renderExtra(r: Rights | undefined, root: Rights | undefined) {
  const x = ui!.extra;
  x.replaceChildren();
  for (const h of toolbars) h(x, { page: r, root });
  if (!r?.layout) return;
  const page = st!.page!;
  const sel: HTMLSelectElement = el('select', { title: 'Layout preset', onchange: withDoc((d) => setPreset(d, sel.value || null)) },
    ...['', ...Object.keys(PRESETS)].map((o) => el('option', { value: o, textContent: o || '(no preset)', selected: o === (page.layout ?? '') })));
  const addStory = el('button', { type: 'button', textContent: '+ Story', onclick: () =>
    void withDoc((d) => insert(d, d.blocks.length, { type: 'story', meta: { headline: 'New story' }, body: 'Write here.' }))() });
  const addInclude = el('button', { type: 'button', textContent: '+ Include', onclick: () => {
    const src = includeSrc(prompt('Path of the file to include (e.g. /carnival/index.md)') ?? '');
    if (src) void withDoc((d) => insert(d, d.blocks.length, { type: 'include', meta: { src }, body: '' }))();
    else fail(new Error('Not a valid path'));
  } });
  x.prepend(...(page.tree ? [] : [sel]), addStory, addInclude);
}

async function setEditing(on: boolean) {
  const s = st!;
  try { await flush(); } catch (e) { return fail(e); }
  s.editing = on;
  ui!.toggle.setAttribute('aria-pressed', String(on));
  ui!.bar.classList.toggle('on', on);
  ui!.err.textContent = '';
  for (const c of ui!.bar.querySelectorAll<HTMLElement>('.ed-only')) c.hidden = !on;
  try { await rerender(); } catch (e) { fail(e); }
}

export async function startEditMode(o: {
  token: string; show: Show; url: URL;
  api?: Api; source?: ContentSource; address?: Address; editing?: boolean; playground?: boolean;
}): Promise<void> {
  const api = o.api ?? createApi(o.token);
  const source = o.source ?? createSource(import.meta.env?.VITE_MAIN_SOURCE ?? 'local:/content');
  st = { api, session: new EditSession(api), show: o.show, url: o.url, source, address: o.address ?? siteAddress, page: null, editing: false, rights: new Map() };
  const toggle = el('button', { type: 'button', textContent: '✎ Edit', onclick: () => void setEditing(!st!.editing) });
  const save = el('button', { type: 'button', className: 'ed-only', textContent: saveLabel(0), disabled: true, onclick: async () => {
    ui!.err.textContent = '';
    try { await flush(); await st!.session.save(); } catch (e) { fail(e); }
    refreshSave();
  } });
  const publish = el('button', { type: 'button', className: 'ed-only', textContent: 'Publish', title: 'Publish this page', onclick: () => void publishPage() });
  const out = el('button', { type: 'button', className: 'ed-only', textContent: 'Sign out', onclick: () => {
    if (unsaved() && !confirm('You have unsaved edits. Sign out and lose them?')) return;
    try { sessionStorage.removeItem(TOKEN_KEY); } catch { /* storage blocked */ }
    removeEventListener('beforeunload', guard);
    location.reload();
  } });
  const extra = el('span', { className: 'ed-only' });
  const err = el('div', { className: 'ed-err', role: 'alert' });
  // the playground has nothing to sign out of or publish to: those buttons stay out of its bar
  const bar = el('div', { className: 'ed-bar' }, toggle, extra, save, ...(o.playground ? [] : [publish, out]), err);
  for (const c of bar.querySelectorAll<HTMLElement>('.ed-only')) c.hidden = true;
  ui = { bar, err, save, publish, toggle, extra };
  document.body.append(bar);
  addEventListener('beforeunload', guard);
  addEventListener('popstate', () => {
    const to = st!.address.fromAddress(location);
    if (pageChanged(st!.url, to)) void go(to, false);
  });
  try { (await import('./pages.ts')).install(); } catch (e) { console.error(e); }
  if (o.editing) await setEditing(true);
}

/** The editor bar, so a host page (the playground) can add its own buttons. */
export const bar = (): HTMLElement => { if (!ui) throw new Error('edit mode not started'); return ui.bar; };

async function go(url: URL, push: boolean): Promise<void> {
  try { await flush(); } catch (e) { return fail(e); }
  st!.url = url;
  if (push) history.pushState(null, '', st!.address.toAddress(url));
  try { await rerender(); } catch (e) { fail(e); }
}

/** Shows another page without a reload, keeping `issue`/`style` and the session's unsaved edits. */
export function navigate(sitePath: string): Promise<void> {
  const cur = st!.url;
  const keep = new URLSearchParams([...cur.searchParams].filter(([k]) => k === 'issue' || k === 'style'));
  return go(new URL(withParams(sitePath, keep), cur), true);
}

function guard(e: BeforeUnloadEvent) {
  if (unsaved()) e.preventDefault();
}
