/** The playground lives at /playground.html; the site page it shows is carried in ?page=. */
import type { Address } from '../edit/mode.ts';

const PAGE = '/playground.html';

export const playgroundAddress: Address = {
  toAddress(site) {
    const q = new URLSearchParams([['page', site.pathname], ...site.searchParams]);
    return `${PAGE}?${q}${site.hash}`;
  },
  fromAddress(loc) {
    const u = new URL(loc.href);
    const site = new URL(u.searchParams.get('page') || '/', u.origin);
    for (const [k, v] of u.searchParams) if (k !== 'page') site.searchParams.append(k, v);
    site.hash = u.hash;
    return site;
  },
};

/**
 * Where a clicked link should take the playground (a site path + search + hash), or null to let the browser
 * handle it: other origins, other schemes, /api, the playground itself, new-tab clicks and modified clicks.
 */
export function playgroundTarget(a: { href: string; target: string; modified: boolean }, base: string): string | null {
  if (a.target || a.modified) return null;
  let u: URL;
  try { u = new URL(a.href, base); } catch { return null; }
  if (u.origin !== new URL(base).origin || !/^https?:$/.test(u.protocol)) return null;
  if (u.pathname === PAGE || u.pathname === '/api' || u.pathname.startsWith('/api/')) return null;
  return u.pathname + u.search + u.hash;
}
