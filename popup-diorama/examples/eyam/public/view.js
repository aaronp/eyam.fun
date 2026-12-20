// Which view this page shows: ?view=book|phone, or by screen width when missing; 'app' inside the phone's frame.
// A classic (blocking) script in <head>, so <html data-view> is set before first paint and nothing flashes.
// Exposes globalThis.eyamView for site-nav.js and phone-home.js.
(() => {
  const NARROW = 700; // px: narrower screens default to the phone

  /** @returns {'book'|'phone'|'app'} */
  function viewFor(search, width, framed) {
    if (framed) return 'app';
    const v = new URLSearchParams(search).get('view');
    if (v === 'book' || v === 'phone' || v === 'app') return v;
    return width < NARROW ? 'phone' : 'book';
  }

  // The link's absolute URL with ?view set, if it stays on this site and doesn't name a view already.
  function withView(href, base, view) {
    const url = new URL(href, base);
    if (url.origin !== new URL(base).origin) return href;
    if (!url.searchParams.has('view')) url.searchParams.set('view', view);
    return url.href;
  }

  // A page of this site as a URL, or null for anything else (another site, javascript:, outside the site's folder).
  // Used for ?open=, which comes from the URL and so from anyone.
  function siteUrl(id, root) {
    let url;
    try { url = new URL(id, root); } catch { return null; }
    const r = new URL(root);
    return url.origin === r.origin && url.pathname.startsWith(r.pathname) ? url : null;
  }

  // Navigation the page doesn't control (the book's links use location.assign) drops ?view: take it from the page we came from.
  function inheritedView(search, referrer, origin) {
    if (new URLSearchParams(search).has('view') || !referrer) return null;
    let from;
    try { from = new URL(referrer); } catch { return null; }
    const v = from.searchParams.get('view');
    return from.origin === origin && (v === 'book' || v === 'phone') ? v : null;
  }

  const inherited = inheritedView(location.search, document.referrer, location.origin);
  if (inherited) {
    const url = new URL(location.href);
    url.searchParams.set('view', inherited);
    location.replace(url);
  }

  // Only the phone frames our pages: another site embedding the book still gets Book view, header and all.
  let framed = false;
  try { framed = self !== top && top.location.origin === location.origin; } catch { /* cross-origin parent */ }
  const current = viewFor(inherited ? `?view=${inherited}` : location.search, innerWidth, framed);
  document.documentElement.dataset.view = current;
  globalThis.eyamView = { viewFor, withView, siteUrl, inheritedView, current };
})();
