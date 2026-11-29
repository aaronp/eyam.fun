/** The Studio's bootstrap wizard: Paper · Layout · Pages · Write, then Done. Plain DOM, re-rendered on each change. */
import { ApiError, createApi, type Api } from '../edit/api.ts';
import { el } from '../edit/mode.ts';
import { PRESETS } from '../layout.ts';
import { STYLES, type Style } from '../load.ts';
import { signInHref } from '../session.ts';
import { draftEdits, draftFiles, flatten, MAX_WRITE_FILES, problems, settleBlanks, titleFromSlug, type Disk, type Draft, type DraftPage, type LayoutChoice } from './draft.ts';
import { doWrite, gitRm, planWrite, writeError, type WritePlan } from './write.ts';

const STEPS = ['Paper', 'Layout', 'Pages', 'Write'] as const;
type Step = (typeof STEPS)[number] | 'Done';

/** `reset` clears the stored draft and reopens the Studio. */
export function startWizard(o: { root: HTMLElement; disk: Disk; draft: Draft; token: string | null; save: (d: Draft) => void; reset: () => void }): void {
  let d = o.draft;
  let disk = o.disk;
  let token = o.token;
  let planSeq = 0, planning = false, planError = '';
  /** Refreshes what typing changes (paths, files, count, problems) without rebuilding inputs, so focus and clicks survive. */
  let refresh = () => {};
  let step: Step = 'Paper';
  let plan: WritePlan | null = null;
  let note = '';
  const nav = el('nav', { className: 'st-steps' });
  const pane = el('section', { className: 'st-pane' });
  o.root.replaceChildren(el('h1', { textContent: 'Studio' }), el('div', { className: 'st-grid' }, nav, pane));

  const change = (fn: () => void) => { fn(); o.save(d); render(); };
  /** Text fields: keep the draft and saved copy current, but don't rebuild the pane under the user's cursor. */
  const typed = (fn: () => void) => { fn(); o.save(d); refresh(); };
  const go = (s: Step) => { step = s; note = ''; plan = null; planError = ''; planning = false; planSeq++; render(); };

  const choiceKey = (c: LayoutChoice) => (c.kind === 'parent' ? 'parent' : `${c.kind}:${c.name}`);
  const choiceLabel = (c: LayoutChoice) =>
    c.kind === 'parent' ? 'Same as parent' : c.kind === 'blank' ? `New: ${c.name}` : c.kind === 'file' ? (disk.layouts[c.name]?.title ?? c.name) : c.name;
  const askBlank = (): LayoutChoice | null => {
    const name = prompt('Name for the new layout (a–z, 0–9, -)', 'my-layout')?.trim();
    return name ? { kind: 'blank', name } : null;
  };
  const ready: LayoutChoice[] = [
    ...Object.keys(PRESETS).map((name): LayoutChoice => ({ kind: 'preset', name })),
    ...Object.keys(disk.layouts).map((name): LayoutChoice => ({ kind: 'file', name })),
  ];
  const boxes = (c: LayoutChoice): string[] =>
    c.kind === 'file' ? disk.layouts[c.name]?.boxes ?? [] : c.kind === 'preset' ? Array<string>(PRESETS[c.name]?.(6).length ?? 0).fill('') : ['main'];

  function parentOf(n: DraftPage, at: DraftPage = d.root): DraftPage | null {
    for (const k of at.kids) { if (k === n) return at; const p = parentOf(n, k); if (p) return p; }
    return null;
  }

  function paperStep(): (Node | string)[] {
    const input = (label: string, value: string, set: (v: string) => void) =>
      el('label', {}, label, el('input', { value, oninput: (e) => typed(() => set((e.target as HTMLInputElement).value)) }));
    const style = el('select', { onchange: () => change(() => { d.paper.style = style.value as Style; }) },
      ...STYLES.map((s) => el('option', { value: s, textContent: s, selected: s === d.paper.style })));
    return [el('h2', { textContent: 'Paper' }), input('Name', d.paper.name, (v) => { d.paper.name = v; }),
      input('Motto', d.paper.motto, (v) => { d.paper.motto = v; }), el('label', {}, 'Style', style)];
  }

  function card(c: LayoutChoice | null, title: string, picked: boolean, pick: () => void): HTMLElement {
    const b = c ? boxes(c) : ['+'];
    return el('button', { type: 'button', className: `st-card${picked ? ' on' : ''}`, onclick: pick },
      el('div', { className: 'st-boxes' }, ...b.map((n) => el('span', { textContent: n }))), el('strong', { textContent: title }));
  }

  function layoutStep(): (Node | string)[] {
    const cur = choiceKey(d.root.layout);
    return [el('h2', { textContent: 'Front page layout' }),
      el('div', { className: 'st-gallery' },
        card(null, d.root.layout.kind === 'blank' ? `Blank: ${d.root.layout.name}` : 'Blank', d.root.layout.kind === 'blank', () => {
          const c = askBlank();
          if (c) change(() => { d.root.layout = c; });
        }),
        ...ready.map((c) => card(c, choiceLabel(c), choiceKey(c) === cur, () => change(() => { d.root.layout = c; }))))];
  }

  function layoutSelect(n: DraftPage, isRoot: boolean): HTMLSelectElement {
    const opts: LayoutChoice[] = [...(isRoot ? [] : [{ kind: 'parent' } as LayoutChoice]), ...ready];
    if (n.layout.kind === 'blank') opts.push(n.layout);
    const s = el('select', { onchange: () => {
      if (s.value === 'new') { const c = askBlank(); if (c) change(() => { n.layout = c; }); else render(); return; }
      change(() => { n.layout = opts.find((c) => choiceKey(c) === s.value)!; });
    } }, ...opts.map((c) => el('option', { value: choiceKey(c), textContent: choiceLabel(c), selected: choiceKey(c) === choiceKey(n.layout) })),
    el('option', { value: 'new', textContent: 'Blank…' }));
    return s;
  }

  function pagesStep(): (Node | string)[] {
    const sites: HTMLElement[] = [], files: HTMLElement[] = [];
    const rows = flatten(d).map((p) => {
      const n = p.node, isRoot = p.depth === 0, parent = parentOf(n);
      const sibs = parent?.kids ?? [];
      const i = sibs.indexOf(n);
      const shift = (by: number) => change(() => { sibs.splice(i, 1); sibs.splice(i + by, 0, n); });
      return row(p.depth,
        sites[sites.length] = el('code', { textContent: p.site }),
        el('input', { value: n.title, ariaLabel: 'Title', oninput: (e) => typed(() => { n.title = (e.target as HTMLInputElement).value; }) }),
        isRoot ? el('span') : el('input', { value: n.slug, ariaLabel: 'Path', size: 12, oninput: (e) => typed(() => { n.slug = (e.target as HTMLInputElement).value.trim(); }) }),
        layoutSelect(n, isRoot),
        files[files.length] = el('span', { className: 'st-file', textContent: p.file }),
        el('span', { className: 'st-acts' },
          isRoot ? '' : el('button', { type: 'button', textContent: '↑', title: 'Move up', disabled: i === 0, onclick: () => shift(-1) }),
          isRoot ? '' : el('button', { type: 'button', textContent: '↓', title: 'Move down', disabled: i === sibs.length - 1, onclick: () => shift(1) }),
          el('button', { type: 'button', textContent: '+ child', onclick: () => change(() => { n.kids.push(newPage(n)); }) }),
          isRoot ? '' : el('button', { type: 'button', textContent: 'Remove', onclick: () => {
            if (n.kids.length && !confirm(`Remove ${p.site} and the pages under it?`)) return;
            change(() => { sibs.splice(i, 1); });
          } })));
    });
    const count = el('span');
    const probs = problemList();
    refresh = () => {
      flatten(d).forEach((p, i) => { sites[i]!.textContent = p.site; files[i]!.textContent = p.file; });
      count.textContent = ` ${Object.keys(draftFiles(d, disk)).length} of ${MAX_WRITE_FILES} files`;
      probs.replaceChildren(...problemList().childNodes);
    };
    refresh();
    return [el('h2', { textContent: 'Pages' }), ...rows,
      el('p', {}, el('button', { type: 'button', textContent: '+ Page', onclick: () => change(() => { d.root.kids.push(newPage(d.root)); }) }), count),
      probs];
  }

  function newPage(parent: DraftPage): DraftPage {
    let k = parent.kids.length + 1;
    while (parent.kids.some((x) => x.slug === `page-${k}`)) k++;
    return { slug: `page-${k}`, title: titleFromSlug(`page-${k}`), layout: { kind: 'parent' }, kids: [] };
  }

  const row = (depth: number, ...kids: (Node | string)[]) => {
    const r = el('div', { className: 'st-row' }, ...kids);
    r.style.setProperty('--depth', String(depth));
    return r;
  };
  const problemList = () => el('ul', { className: 'st-problems' }, ...problems(d, disk).map((t) => el('li', { textContent: t })));
  const list = (title: string, items: string[]) =>
    el('div', {}, el('h3', { textContent: `${title} (${items.length})` }), el('ul', {}, ...items.map((t) => el('li', { textContent: t }))));

  const failed = (e: unknown) => { if (e instanceof ApiError && e.status === 401) token = null; return writeError(e); };

  /** One plan request at a time; a result from an older request (the user left and came back) is dropped. */
  function startPlan(api: Api): void {
    const seq = ++planSeq;
    planning = true;
    planWrite(draftFiles(d, disk), api, draftEdits(d)).then(
      (p) => { if (seq === planSeq) { planning = false; plan = p; render(); } },
      (e) => { if (seq === planSeq) { planning = false; planError = failed(e); render(); } });
  }

  function writeStep(): (Node | string)[] {
    const head = el('h2', { textContent: 'Write' });
    if (!token) {
      return [head, el('p', { className: 'st-err', textContent: planError || note }),
        el('p', {}, 'Writing saves through the editor API, so sign in first. Your draft is kept. ',
          el('a', { href: signInHref('/studio.html'), textContent: 'Sign in' }))];
    }
    const api = createApi(token);
    if (!plan) {
      if (planError) {
        return [head, el('p', { className: 'st-err', role: 'alert', textContent: planError }),
          el('button', { type: 'button', textContent: 'Retry', onclick: () => { planError = ''; render(); } })];
      }
      if (!planning) startPlan(api);
      return [head, el('p', { className: 'st-err', textContent: note }), el('p', { textContent: 'Checking what is there…' })];
    }
    const blocked = [...problems(d, disk),
      ...plan.hides.map((h) => `${h} would be shown instead of the new ${h.slice(0, -3)}/index.md: remove it first (git rm line above)`)];
    const rm = gitRm(plan.leftover);
    const p = plan;
    return [head,
      list('Create', p.create), list('Replace', p.replace), list('Left as they are', p.leftover),
      ...(rm ? [el('pre', { textContent: rm }), el('button', { type: 'button', textContent: 'Copy', onclick: () => void navigator.clipboard.writeText(rm) })] : []),
      blocked.length ? el('ul', { className: 'st-problems' }, ...blocked.map((t) => el('li', { textContent: t }))) : '',
      el('p', { className: 'st-err', role: 'alert', textContent: note }),
      el('button', { type: 'button', className: 'st-primary', textContent: `Write ${p.files.length} files`, disabled: blocked.length > 0, onclick: async (e) => {
        (e.target as HTMLButtonElement).disabled = true;
        try {
          await doWrite(p, api);
          ({ draft: d, disk } = settleBlanks(d, disk));
          o.save(d);
          go('Done');
        } catch (err) { note = failed(err); plan = null; render(); }
      } })];
  }

  function doneStep(): (Node | string)[] {
    return [el('h2', { textContent: 'Done' }), el('p', { textContent: 'Your paper is written. Open a page and use Edit at its foot to put in real content.' }),
      ...flatten(d).map((p) => row(p.depth,
        el('code', { textContent: p.site }), el('span', { textContent: p.title }), el('span', { className: 'st-file', textContent: p.file }),
        el('a', { href: p.site, target: '_blank', textContent: 'Open' }))),
      el('p', {}, el('button', { type: 'button', textContent: 'Start again', onclick: () => {
        if (confirm('Clear the draft and start a new one?')) o.reset();
      } }))];
  }

  function render(): void {
    refresh = () => {};
    nav.replaceChildren(...STEPS.map((s, i) => el('button', { type: 'button', className: s === step ? 'on' : '', textContent: `${i + 1} ${s}`, onclick: () => go(s) })));
    const body = { Paper: paperStep, Layout: layoutStep, Pages: pagesStep, Write: writeStep, Done: doneStep }[step]();
    const at = STEPS.indexOf(step as (typeof STEPS)[number]);
    const foot = step === 'Done' ? [] : [el('div', { className: 'st-foot' },
      el('button', { type: 'button', textContent: 'Back', disabled: at <= 0, onclick: () => go(STEPS[at - 1]!) }),
      at < STEPS.length - 1 ? el('button', { type: 'button', textContent: 'Next', onclick: () => go(STEPS[at + 1]!) }) : '')];
    pane.replaceChildren(...body, ...foot);
  }
  render();
}
