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

  const current = viewFor(location.search, innerWidth, self !== top);
  document.documentElement.dataset.view = current;
  globalThis.eyamView = { viewFor, withView, current };
})();
