// The phone's home-screen layout, as plain data: no DOM. Every function returns a new layout and leaves its input alone.
/** @typedef {string | { folder: string, apps: string[] }} Item  an app id (its LINKS href) or a folder of them */
/** @typedef {{ pages: Item[][], dock: Item[] }} Layout */
/** @typedef {({ where: 'dock' } | { where: 'page', page: number }) & { index: number }} Slot */

export const PAGE_SIZE = 24; // 4 columns × 6 rows
export const DOCK_SIZE = 4;
const KEY = 'eyam.phone.layout';

/** @param {string[]} ids @returns {Layout} */
export function defaultLayout(ids) {
  const rest = ids.slice(DOCK_SIZE), pages = [];
  for (let i = 0; i < rest.length; i += PAGE_SIZE) pages.push(rest.slice(i, i + PAGE_SIZE));
  return { dock: ids.slice(0, DOCK_SIZE), pages: pages.length ? pages : [[]] };
}

/** A stored layout made to fit the current apps. Anything that is not a layout gives the default. @returns {Layout} */
export function reconcile(layout, ids) {
  const ok = layout && Array.isArray(layout.dock) && Array.isArray(layout.pages) && layout.pages.every(Array.isArray);
  if (!ok) return defaultLayout(ids);
  const known = new Set(ids), seen = new Set();
  const take = (id) => typeof id === 'string' && known.has(id) && !seen.has(id) && seen.add(id);
  const clean = (items) => items.flatMap((it) => {
    if (typeof it === 'string') return take(it) ? [it] : [];
    if (!it || !Array.isArray(it.apps)) return [];
    const apps = it.apps.filter(take);
    if (apps.length < 2) return apps;
    return [{ folder: typeof it.folder === 'string' && it.folder.trim() ? it.folder : 'Folder', apps }];
  });
  const out = { dock: clean(layout.dock), pages: layout.pages.map(clean) };
  if (!out.pages.length) out.pages.push([]);
  out.pages[out.pages.length - 1].push(...ids.filter((id) => !seen.has(id)));
  return overflow(out);
}

/** @param {Layout} layout @param {Slot} from @param {Slot} to @returns {Layout} */
export function move(layout, from, to) {
  const l = structuredClone(layout);
  const [item] = list(l, from).splice(from.index, 1);
  if (item === undefined) return layout;
  const cap = to.where === 'dock' ? DOCK_SIZE : PAGE_SIZE;
  list(l, to).splice(Math.min(to.index, cap - 1), 0, item); // dropped past the end of a full row: it stays, the last one moves on
  return overflow(l);
}

/** Drop the item at `from` onto the one at `onto`: app on app makes a folder, app on folder joins it. @returns {Layout} */
export function group(layout, from, onto) {
  const l = structuredClone(layout);
  const item = list(l, from)[from.index], target = list(l, onto)[onto.index];
  if (typeof item !== 'string' || target === undefined || same(from, onto)) return layout;
  list(l, onto)[onto.index] = typeof target === 'string' ? { folder: 'Folder', apps: [target, item] } : { ...target, apps: [...target.apps, item] };
  list(l, from).splice(from.index, 1); // after replacing, so `onto` still points at the right slot
  return l;
}

/** Take `appId` out of the folder at `folderAt` and put it at `to`. A folder left with one app becomes that app. */
export function ungroup(layout, folderAt, appId, to) {
  const l = structuredClone(layout);
  const items = list(l, folderAt), folder = items[folderAt.index];
  if (!folder || typeof folder === 'string' || !folder.apps.includes(appId)) return layout;
  folder.apps = folder.apps.filter((a) => a !== appId);
  if (folder.apps.length === 1) items[folderAt.index] = folder.apps[0];
  list(l, to).splice(to.index, 0, appId);
  return overflow(l);
}

export function renameFolder(layout, at, name) {
  const l = structuredClone(layout), items = list(l, at), it = items[at.index];
  if (!it || typeof it === 'string') return layout;
  items[at.index] = { ...it, folder: name.trim() || 'Folder' };
  return l;
}

/** Without empty pages, keeping at least one. */
export function prune(layout) {
  const pages = layout.pages.filter((p) => p.length);
  return { dock: [...layout.dock], pages: pages.length ? structuredClone(pages) : [[]] };
}

// What one screen of the home grid holds, from the grid's free space in px. Rows shrink to a 48px tile (a 72px
// row) before a row is dropped; up to 6 rows of 4. Screens too short for 4 rows (a phone on its side) widen instead.
const ROW = 72, CELL = 88, GAP = 4;
/** @returns {{ cols: number, rows: number }} */
export function gridFor(width, height) {
  const rows = Math.max(1, Math.min(6, Math.floor((height + GAP) / (ROW + GAP))));
  const cols = rows < 4 ? Math.max(4, Math.min(8, Math.floor(width / CELL))) : 4;
  return { cols, rows };
}

/** The screens to swipe through: each page cut into runs of `per`, at least one screen per page.
 *  @returns {{ page: number, offset: number, items: Item[] }[]} */
export function screens(pages, per) {
  return pages.flatMap((items, page) => Array.from({ length: Math.max(1, Math.ceil(items.length / per)) },
    (_, k) => ({ page, offset: k * per, items: items.slice(k * per, (k + 1) * per) })));
}

/** @param {Storage} storage @param {string[]} ids @returns {Layout} */
export function load(storage, ids) {
  try {
    const raw = storage.getItem(KEY);
    return raw === null ? defaultLayout(ids) : reconcile(JSON.parse(raw), ids);
  } catch (e) {
    console.warn(`phone: using the default layout, the saved one could not be read (${e.message})`);
    return defaultLayout(ids);
  }
}

/** @param {Storage} storage @param {Layout} layout */
export function save(storage, layout) {
  try { storage.setItem(KEY, JSON.stringify(layout)); } catch (e) {
    console.warn(`phone: the layout could not be saved, it will last until the page is closed (${e.message})`);
  }
}

const list = (l, slot) => (slot.where === 'dock' ? l.dock : (l.pages[slot.page] ??= []));
const same = (a, b) => a.where === b.where && a.index === b.index && (a.where === 'dock' || a.page === b.page);

// A full dock pushes its last item to the start of the first page; a full page pushes onto the next, making it if needed.
function overflow(l) {
  if (!l.pages.length) l.pages.push([]);
  while (l.dock.length > DOCK_SIZE) l.pages[0].unshift(l.dock.pop());
  for (let p = 0; p < l.pages.length; p++) {
    while (l.pages[p].length > PAGE_SIZE) (l.pages[p + 1] ??= []).unshift(l.pages[p].pop());
  }
  return l;
}
