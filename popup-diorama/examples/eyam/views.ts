/**
 * Per-page views for the phone. A page is a scene id (`veecee`) or a site path (`miners/`); any page not listed gets
 * the generated screen. Only `app` (inside the phone) is read for now; the shape leaves room for `book` later.
 * Read by public/phone-nav.js and public/phone-screens.js.
 */

/** How a page shows as a phone app. */
export type AppView =
  | { look: 'page' } // the default: a generated, scrolling page
  | { look: 'icons'; extra?: ExtraApp[] } // a launcher: the page's own places as icons, then any extra apps
  | { element: string; module?: string; attrs?: Record<string, string>; title?: string } // a web component, from anywhere
  | { src: string; title?: string }; // a whole page, framed

/** An app that lives only inside a launcher; its slug is `<parent>:<id>`. */
export type ExtraApp = { id: string; label: string; glyph: string; colour: string; view: AppView };

const NANO = '/nano-host.js'; // loads the games' modules; the import map is in index.html

export const views: Record<string, { app?: AppView }> = {
  veecee: { app: { look: 'icons' } },
  'miners/': { app: { element: 'nano-host', module: NANO, title: 'Miners game', attrs: { src: 'https://aaronp.github.io/last-orders/nano.json', pod: 'last-orders', attrs: '{"pub":"miners"}' } } },
  'veecee/': { app: { element: 'nano-host', module: NANO, title: 'VeeCee game', attrs: { src: 'https://aaronp.github.io/last-orders/nano.json', pod: 'last-orders', attrs: '{"pub":"veecee"}' } } },
  'pump-track/': { app: { element: 'nano-host', module: NANO, title: 'Pump track game', attrs: { src: 'https://aaronp.github.io/pump-track/nano.json', pod: 'pump-track' } } },
};
