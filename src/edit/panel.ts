/** The ✎ panel editor: flips a story panel in place into editable fields and a Milkdown body. Loaded on first use. */
import { Editor, defaultValueCtx, editorViewCtx, rootCtx } from '@milkdown/kit/core';
import { commonmark, toggleEmphasisCommand, toggleLinkCommand, toggleStrongCommand, wrapInBulletListCommand, wrapInHeadingCommand } from '@milkdown/kit/preset/commonmark';
import { history } from '@milkdown/kit/plugin/history';
import { listener, listenerCtx } from '@milkdown/kit/plugin/listener';
import { TextSelection } from '@milkdown/kit/prose/state';
import { callCommand, getMarkdown } from '@milkdown/kit/utils';
import { editBlock } from '../doc.ts';
import { COLS } from '../layout.ts';
import { STYLES, type ResolvedBlock, type Style } from '../load.ts';
import { esc } from '../markdown.ts';
import type { Block } from '../parse.ts';
import { pagePlacements, renderPanel, slug } from '../render.ts';
import { blockFromFields } from './fields.ts';
import { overflowLines } from './fit.ts';
import { ApiError } from './api.ts';
import { api, beforeChange, currentPage, el as h, errorMessage as messageOf, onOpenEdits, rerender, session } from './mode.ts';
import { relativeTo, shrink } from './photo.ts';
import { pickLink, pickTarget } from './picker.ts';

interface Open {
  el: HTMLElement; file: string; path: string; index: number; old: Block;
  editor: Editor; initial: string; fields: HTMLElement[]; cont: string;
  snap: string; uploads: Promise<void>; pending: number; frame: HTMLIFrameElement; badge: HTMLElement; msg: HTMLElement; style: Style; width: number; timer?: ReturnType<typeof setTimeout>;
}

// key, tag, slot: the reader's own slots, so the fields keep the paper's type
const FIELDS = [['kicker', 'span', 'kicker'], ['headline', '', 'headline'], ['summary', 'p', 'deck'], ['byline', 'span', 'byline']] as const;

let open: Open | null = null;
let queue = Promise.resolve();
beforeChange(() => done());
onOpenEdits(() => !!open && JSON.stringify(current(open)) !== open.snap);

const photoError = (e: unknown) =>
  e instanceof ApiError && e.status === 413 ? 'That photo is too large (2 MB limit) even after shrinking.'
    : e instanceof ApiError && e.status === 415 ? 'Only JPEG, PNG or WebP photos can be used.' : messageOf(e);

const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') void done().catch(console.error); };

/** Opens the editor on a panel (closing any other first). Serialised so rapid clicks don't interleave. */
export function openPanel(el: HTMLElement): Promise<void> {
  return (queue = queue.then(() => openNow(el), () => openNow(el)));
}

async function openNow(target: HTMLElement): Promise<void> {
  if (open?.el === target) return;
  const file = target.dataset.file!, index = Number(target.dataset.block);
  await done();
  // done() re-renders, so the clicked element may be gone: find its replacement
  const el = target.isConnected ? target
    : document.querySelector<HTMLElement>(`newspaper-shell [data-file="${CSS.escape(file)}"][data-block="${index}"]`);
  if (!el) return;
  const path = file.slice('main:'.length);
  const old = (await session().doc(path)).blocks[index]?.block;
  if (old?.type !== 'story') {
    const b = el.querySelector<HTMLButtonElement>(':scope > .ed-ctl button');
    if (b) { b.textContent = 'Not editable here'; b.disabled = true; }
    return;
  }

  const story = el.closest('news-story') as HTMLElement;
  const width = story.offsetWidth;
  const liveBody = el.querySelector<HTMLElement>(':scope > [slot="body"]');
  const clipH = el === story && story.getAttribute('fit') === 'clip' && liveBody ? parseFloat(getComputedStyle(liveBody).maxHeight) : NaN;
  const media = el.querySelector(':scope > [slot="media"]');
  const headTag = el.querySelector(':scope > [slot="headline"]')?.tagName.toLowerCase() ?? (story.getAttribute('size') === 'lead' ? 'h2' : 'h3');

  const fields = FIELDS.map(([key, tag, slot]) => {
    const f = document.createElement(tag || headTag);
    f.slot = slot;
    f.contentEditable = 'plaintext-only';
    f.dataset.key = key;
    f.dataset.ph = key;
    f.setAttribute('aria-label', key);
    f.textContent = old.meta[key] ?? '';
    return f;
  });
  const body = h('div', { className: 'ed-body' });
  body.slot = 'body';

  const cur = old.meta.continued ?? '';
  const contBtn = h('button', { type: 'button', title: 'Continues on' });
  const contClear = h('button', { type: 'button', textContent: '✕', title: 'Clear "Continues on"' });
  const showCont = () => { contBtn.textContent = o.cont || '(none)'; contClear.hidden = !o.cont; };
  const frame = h('iframe', { title: 'Preview' });
  frame.setAttribute('sandbox', 'allow-same-origin'); // same origin to measure it; no scripts
  frame.style.width = `${innerWidth}px`; // the live viewport, so the stylesheets' media queries match
  const styleSel = h('select', { title: 'Preview style' }, ...STYLES.map((s) => h('option', { value: s, textContent: s, selected: s === currentPage()?.style })));
  const preview = h('div', { className: 'ed-preview' }, h('label', {}, 'Style ', styleSel), frame);
  const badge = h('span', { className: 'ed-badge', hidden: true });
  const msg = h('span', { className: 'ed-msg', role: 'alert' });

  const editor = await Editor.make()
    .config((ctx) => {
      ctx.set(rootCtx, body);
      ctx.set(defaultValueCtx, old.body);
      ctx.get(listenerCtx).markdownUpdated(() => schedule());
    })
    .use(commonmark).use(history).use(listener)
    .create();
  const o: Open = {
    el, file, path, index, old, editor, snap: JSON.stringify(old), uploads: Promise.resolve(), pending: 0, initial: editor.action(getMarkdown()), fields, cont: cur, frame, badge, msg,
    style: currentPage()?.style ?? 'broadsheet', width,
  };
  if (clipH > 0) { const line = h('div', { className: 'ed-clipline', title: 'Clip height' }); line.style.height = `${clipH}px`; body.append(line); }

  const cmd = (text: string, title: string, run: () => void, disabled = false) => {
    const b = h('button', { type: 'button', textContent: text, title, disabled, onclick: run });
    b.onmousedown = (e) => e.preventDefault(); // keep the selection in the editor
    return b;
  };
  const pick = h('input', { type: 'file', accept: 'image/*', hidden: true });
  pick.onchange = () => { const f = pick.files?.[0]; pick.value = ''; if (f) void photo(o, f, true); };
  body.addEventListener('paste', (e) => takeImages(e, e.clipboardData, o), true);
  body.addEventListener('drop', (e) => takeImages(e, e.dataTransfer, o), true);
  const call = (macro: ReturnType<typeof callCommand>) => () => o.editor.action(macro);
  const maxBtn = cmd('⤢ Maximise', 'Fill the width', () => {
    const on = el.classList.toggle('ed-max');
    maxBtn.textContent = on ? '⤡ Restore' : '⤢ Maximise';
  });
  const tools = h('div', { className: 'ed-tools' },
    cmd('B', 'Bold', call(callCommand(toggleStrongCommand.key))),
    cmd('I', 'Italic', call(callCommand(toggleEmphasisCommand.key))),
    cmd('🔗', 'Link', () => void linkSelection(o).catch((e) => { msg.textContent = messageOf(e); })),
    cmd('H', 'Heading', call(callCommand(wrapInHeadingCommand.key, 3))),
    cmd('•', 'List', call(callCommand(wrapInBulletListCommand.key))),
    cmd('📷', 'Add a photo', () => pick.click()),
    cmd('👁 Preview', 'Show the panel as readers will see it', () => { el.classList.toggle('ed-split'); refresh(o); }),
    maxBtn,
    cmd('✓ Done', 'Close the editor (Esc)', () => void done().catch(console.error)),
    h('label', {}, 'Continues on ', contBtn, contClear), pick, badge, msg);

  contBtn.onclick = async () => {
    try {
      const v = await pickLink({});
      if (v === null) return;
      o.cont = v; showCont(); msg.textContent = ''; schedule();
    } catch (e) { msg.textContent = messageOf(e); }
  };
  contClear.onclick = () => { o.cont = ''; showCont(); schedule(); };
  showCont();
  styleSel.onchange = () => { o.style = styleSel.value as Style; refresh(o); };
  frame.addEventListener('load', () => {
    measure(o);
    void frame.contentDocument?.fonts.ready.then(() => measure(o));
  });
  for (const f of fields) f.addEventListener('input', () => schedule());

  story.setAttribute('expanded', ''); // no clipping while editing; the outline shows the clip
  el.classList.add('ed-open');
  el.replaceChildren(tools, ...fields, ...(media ? [media] : []), body, preview);
  open = o;
  addEventListener('keydown', onKey);
  refresh(o);
}

function takeImages(e: Event, dt: DataTransfer | null, o: Open) {
  const files = [...(dt?.files ?? [])].filter((f) => f.type.startsWith('image/'));
  if (!files.length) return; // text pastes and drops stay Milkdown's
  e.preventDefault();
  e.stopPropagation();
  for (const f of files) void photo(o, f, false);
}

/** Shrinks and uploads a photo: sets `image:` (the 📷 button) or inserts it at the cursor (paste/drop). */
function photo(o: Open, file: Blob, asImage: boolean): Promise<void> {
  // one at a time per editor: same-slug uploads would race on the server's file name and branch head
  o.pending++;
  o.msg.textContent = `Uploading…${o.pending > 1 ? ` (${o.pending - 1} left)` : ''}`;
  return (o.uploads = o.uploads.then(() => upload(o, file, asImage)).finally(() => {
    o.pending--;
    if (o.pending > 0) o.msg.textContent = `Uploading…${o.pending > 1 ? ` (${o.pending - 1} left)` : ''}`;
  }));
}

async function upload(o: Open, file: Blob, asImage: boolean): Promise<void> {
  try {
    const { blob } = await shrink(file);
    const name = slug(o.fields[1]!.textContent ?? '').slice(0, 60).replace(/-+$/, '') || 'photo';
    const rel = relativeTo(o.path, (await api().upload(o.path, name, blob)).path);
    if (open !== o) return;
    if (asImage) {
      o.old = { ...o.old, meta: { ...o.old.meta, image: rel } };
      o.el.classList.add('ed-split'); // the live panel's media is a stale snapshot: show the refreshed preview
    } else o.editor.action((ctx) => {
      const view = ctx.get(editorViewCtx);
      view.dispatch(view.state.tr.replaceSelectionWith(view.state.schema.nodes.image!.create({ src: rel, alt: '' })));
    });
    if (o.pending <= 1) o.msg.textContent = '';
    refresh(o);
  } catch (e) { console.error(e); o.msg.textContent = photoError(e); }
}

function schedule() {
  const o = open;
  if (!o) return;
  clearTimeout(o.timer);
  o.timer = setTimeout(() => refresh(o), 300);
}

function current(o: Open): Block {
  const md = o.editor.action(getMarkdown());
  const fields = Object.fromEntries(o.fields.map((f) => [f.dataset.key!, f.textContent ?? '']));
  // Milkdown normalises Markdown: an untouched body keeps its original text
  return blockFromFields(o.old, { ...fields, continued: o.cont }, md === o.initial ? o.old.body : md.trim());
}

/** The preview document: the panel as readers will see it, in the chosen style, at the live panel's width. */
function previewHtml(o: Open): string {
  const page = currentPage();
  if (!page) return '';
  const nb = current(o);
  const swap = (b: ResolvedBlock): ResolvedBlock => {
    if (b.type === 'story' && `${b.file.source}:${b.file.path}` === o.file && b.index === o.index)
      return { ...b, ...nb, link: nb.meta.continued === b.meta.continued ? b.link : undefined };
    if (!b.parts) return b;
    const parts = b.parts.map(swap);
    return parts.some((p, j) => p !== b.parts![j]) ? { ...b, parts } : b;
  };
  const k = page.blocks.findIndex((b) => swap(b) !== b);
  if (k < 0) return '';
  const s = esc(o.style);
  const panel = renderPanel(swap(page.blocks[k]!), pagePlacements(page)[k]!, page);
  return `<!doctype html><html><head><link rel="stylesheet" href="/css/base.css"><link rel="stylesheet" href="/css/${s}.css">`
    + `<style>newspaper-shell{display:block;--cols:${COLS[o.style]}}</style></head>`
    + `<body><newspaper-shell variant="${s}"><div style="width:${o.width}px">${panel}</div></newspaper-shell></body></html>`;
}

function refresh(o: Open) {
  if (open !== o) return;
  clearTimeout(o.timer);
  try { o.frame.srcdoc = previewHtml(o); } catch (e) { o.msg.textContent = messageOf(e); }
}

/** Sizes the preview and updates the fit badge (fit: clip only), measured in the preview iframe. */
function measure(o: Open) {
  const d = o.frame.contentDocument;
  if (!d || open !== o) return;
  o.frame.style.height = `${d.documentElement.scrollHeight}px`;
  const body = d.querySelector<HTMLElement>('news-story[fit="clip"] > [slot="body"]');
  o.badge.hidden = !body;
  if (!body) return;
  const cs = d.defaultView!.getComputedStyle(body.querySelector('p') ?? body);
  const n = overflowLines(body.scrollHeight, body.clientHeight, parseFloat(cs.lineHeight) || parseFloat(cs.fontSize) * 1.2);
  o.badge.textContent = n ? `overflows by ${n} line${n === 1 ? '' : 's'}` : 'fits';
  o.badge.classList.toggle('over', n > 0);
}

/** 🔗: picks a target; links the selection, or inserts the target's title as linked text when nothing is selected. */
async function linkSelection(o: Open): Promise<void> {
  const t = await pickTarget({ web: true });
  if (!t) return;
  const empty = o.editor.action((ctx) => ctx.get(editorViewCtx).state.selection.empty);
  if (empty) o.editor.action((ctx) => {
    const view = ctx.get(editorViewCtx);
    const { from } = view.state.selection;
    view.dispatch(view.state.tr.insertText(t.title, from).setSelection(TextSelection.create(view.state.doc, from, from + t.title.length)));
  });
  o.editor.action(callCommand(toggleLinkCommand.key, { href: t.href }));
}

/** Done: writes the fields and body back to the block (unchanged -> file untouched) and re-renders. */
async function done(): Promise<void> {
  const o = open;
  if (!o) return;
  open = null;
  try {
    const nb = current(o);
    const doc = await session().doc(o.path);
    session().update(o.path, editBlock(doc, o.index, nb));
  } catch (e) {
    open = o; // keep the editor and its text
    o.msg.textContent = messageOf(e);
    throw e;
  }
  clearTimeout(o.timer);
  removeEventListener('keydown', onKey);
  await o.editor.destroy();
  await rerender();
}
