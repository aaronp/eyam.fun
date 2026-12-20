import { describe, expect, it, vi } from 'vitest';
import * as L from '../examples/eyam/public/phone-layout.js';

const ids = ['a', 'b', 'c', 'd', 'e', 'f'];
const def = () => L.defaultLayout(ids);
const memory = (init: Record<string, string> = {}) => {
  const m = new Map(Object.entries(init));
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) } as unknown as Storage;
};

describe('defaultLayout', () => {
  it('fills the dock first, then pages in order', () => {
    expect(def()).toEqual({ dock: ['a', 'b', 'c', 'd'], pages: [['e', 'f']] });
  });
});

describe('reconcile', () => {
  it('drops unknown and duplicate ids, unwraps one-app folders, appends missing apps', () => {
    expect(L.reconcile({ dock: ['a', 'zz', 'a'], pages: [[{ folder: 'F', apps: ['b'] }]] }, ids))
      .toEqual({ dock: ['a'], pages: [['b', 'c', 'd', 'e', 'f']] });
  });
  it('removes folders left empty', () => {
    expect(L.reconcile({ dock: [], pages: [[{ folder: 'F', apps: ['zz'] }, ...ids]] }, ids)).toEqual({ dock: [], pages: [ids] });
  });
  it('falls back to the default for anything that is not a layout', () => {
    expect(L.reconcile('junk', ids)).toEqual(def());
    expect(L.reconcile({ dock: 'x', pages: [] }, ids)).toEqual(def());
  });
});

describe('move', () => {
  it('moves from the dock to a page', () => {
    const out = L.move(def(), { where: 'dock', index: 0 }, { where: 'page', page: 0, index: 0 });
    expect(out).toEqual({ dock: ['b', 'c', 'd'], pages: [['a', 'e', 'f']] });
  });
  it('reorders within a page', () => {
    expect(L.move(def(), { where: 'page', page: 0, index: 1 }, { where: 'page', page: 0, index: 0 }).pages).toEqual([['f', 'e']]);
  });
  it('overflows a full dock onto the start of the first page', () => {
    const out = L.move(def(), { where: 'page', page: 0, index: 0 }, { where: 'dock', index: 0 });
    expect(out).toEqual({ dock: ['e', 'a', 'b', 'c'], pages: [['d', 'f']] });
  });
  it('dropping at the end of a full dock keeps the dropped app and pushes out the last one', () => {
    const out = L.move(def(), { where: 'page', page: 0, index: 0 }, { where: 'dock', index: 4 });
    expect(out).toEqual({ dock: ['a', 'b', 'c', 'e'], pages: [['d', 'f']] });
  });
  it('overflows a full page onto a new page', () => {
    const many = Array.from({ length: 25 }, (_, i) => `x${i}`);
    const start = { dock: ['x24'], pages: [many.slice(0, 24)] };
    const out = L.move(start, { where: 'dock', index: 0 }, { where: 'page', page: 0, index: 0 });
    expect(out.pages[0]).toHaveLength(24);
    expect(out.pages[0]![0]).toBe('x24');
    expect(out.pages[1]).toEqual(['x23']);
  });
  it('does not change its input', () => {
    const start = def();
    L.move(start, { where: 'dock', index: 0 }, { where: 'page', page: 0, index: 0 });
    expect(start).toEqual(def());
  });
});

describe('folders', () => {
  it('dropping an app on an app makes a folder in the target slot', () => {
    const start = def();
    const out = L.group(start, { where: 'page', page: 0, index: 0 }, { where: 'page', page: 0, index: 1 });
    expect(out.pages[0]).toEqual([{ folder: 'Folder', apps: ['f', 'e'] }]);
    expect(start).toEqual(def());
  });
  it('dropping an app on a folder adds it', () => {
    const f = L.group(def(), { where: 'page', page: 0, index: 0 }, { where: 'page', page: 0, index: 1 });
    const out = L.group(f, { where: 'dock', index: 0 }, { where: 'page', page: 0, index: 0 });
    expect(out.pages[0]).toEqual([{ folder: 'Folder', apps: ['f', 'e', 'a'] }]);
    expect(out.dock).toEqual(['b', 'c', 'd']);
  });
  it('a folder cannot be dropped on anything', () => {
    const f = L.group(def(), { where: 'page', page: 0, index: 0 }, { where: 'page', page: 0, index: 1 });
    expect(L.group(f, { where: 'page', page: 0, index: 0 }, { where: 'dock', index: 0 })).toEqual(f);
  });
  it('taking the last-but-one app out turns the folder back into an app', () => {
    const f = L.group(def(), { where: 'page', page: 0, index: 0 }, { where: 'page', page: 0, index: 1 });
    const out = L.ungroup(f, { where: 'page', page: 0, index: 0 }, 'e', { where: 'page', page: 0, index: 1 });
    expect(out.pages[0]).toEqual(['f', 'e']);
  });
  it('renames, with an empty name becoming Folder', () => {
    const f = L.group(def(), { where: 'page', page: 0, index: 0 }, { where: 'page', page: 0, index: 1 });
    const at = { where: 'page', page: 0, index: 0 } as const;
    expect(L.renameFolder(f, at, 'Walks').pages[0]![0]).toEqual({ folder: 'Walks', apps: ['f', 'e'] });
    expect(L.renameFolder(f, at, '  ').pages[0]![0]).toEqual({ folder: 'Folder', apps: ['f', 'e'] });
  });
});

describe('gridFor', () => {
  it('keeps 6 rows of 4 on a tall screen and drops rows, not tiles, on a short one', () => {
    expect(L.gridFor(360, 600)).toEqual({ cols: 4, rows: 6 });
    expect(L.gridFor(360, 455)).toEqual({ cols: 4, rows: 6 }); // tiles shrink a little
    expect(L.gridFor(360, 400)).toEqual({ cols: 4, rows: 5 });
  });
  it('widens a screen too short for 4 rows (a phone on its side)', () => {
    expect(L.gridFor(700, 150)).toEqual({ cols: 7, rows: 2 });
    expect(L.gridFor(2000, 40)).toEqual({ cols: 8, rows: 1 });
  });
});

describe('screens', () => {
  it('cuts each page into screens of `per`, keeping empty pages', () => {
    expect(L.screens([['a', 'b', 'c'], [], ['d']], 2)).toEqual([
      { page: 0, offset: 0, items: ['a', 'b'] }, { page: 0, offset: 2, items: ['c'] },
      { page: 1, offset: 0, items: [] }, { page: 2, offset: 0, items: ['d'] },
    ]);
  });
});

describe('prune', () => {
  it('removes empty pages but keeps one', () => {
    expect(L.prune({ dock: [], pages: [[], ['a'], []] }).pages).toEqual([['a']]);
    expect(L.prune({ dock: ['a'], pages: [[]] }).pages).toEqual([[]]);
  });
});

describe('load and save', () => {
  it('round-trips', () => {
    const s = memory();
    const f = L.group(def(), { where: 'page', page: 0, index: 0 }, { where: 'page', page: 0, index: 1 });
    L.save(s, f);
    expect(L.load(s, ids)).toEqual(f);
  });
  it('warns and uses the default on bad JSON', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    expect(L.load(memory({ 'eyam.phone.layout': '{' }), ids)).toEqual(def());
    expect(warn).toHaveBeenCalled();
    warn.mockRestore();
  });
  it('uses the default when nothing is stored', () => {
    expect(L.load(memory(), ids)).toEqual(def());
  });
});

describe('storage that throws (blocked cookies, some private modes)', () => {
  const blocked = { getItem: () => { throw new Error('denied'); }, setItem: () => { throw new Error('denied'); } } as unknown as Storage;
  it('load warns and uses the default', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    expect(L.load(blocked, ids)).toEqual(def());
    expect(warn).toHaveBeenCalled();
    warn.mockRestore();
  });
  it('save warns and does not throw', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    expect(() => L.save(blocked, def())).not.toThrow();
    expect(warn).toHaveBeenCalled();
    warn.mockRestore();
  });
});
