// The body of one phone app screen, drawn from the book's data (or a page's own view from views.ts).
// The top bar, the stack and the gestures belong to phone-home.js. Manifest text always goes in as text, never HTML;
// only piece art (SVG from the manifest) and the outline (built from it by toOutlineHtml) are trusted as markup.
import { appViewFor, itemFor, itemsFor, otherSpreads } from './phone-nav.js';

export const SCREEN_STYLE = `
.body { padding: 0 0 48px; color: #f3ead7; }
.body h1 { font: 650 26px/1.2 "Fraunces", Georgia, serif; margin: 18px 18px 6px; }
.body h2 { font: 600 13px "Figtree", system-ui, sans-serif; text-transform: uppercase; letter-spacing: .06em; color: #b9c2b4; margin: 22px 18px 8px; }
.body p, .body li { font-size: 15px; line-height: 1.5; color: #d9d4c6; }
.body > p, .body > ul:not(.places):not(.spreads) { margin: 0 18px 10px; }
.body .summary { font-size: 16px; color: #f3ead7; }
.body a { color: #e8b04a; }
.front { position: relative; margin: 0; overflow: hidden; }
.front div { position: absolute; }
.front svg, .front img { width: 100%; height: 100%; display: block; }
.front .spot { position: absolute; padding: 0; border: 0; background: none; cursor: pointer; }
.places, .spreads { list-style: none; margin: 0 12px; padding: 0; border-radius: 16px; background: #f3ead714; overflow: hidden; }
.places li + li, .spreads li + li { border-top: 1px solid #f3ead71a; }
.places button, .spreads button { display: flex; align-items: center; gap: 12px; width: 100%; padding: 13px 14px; border: 0; background: none; color: inherit; font: 600 15px "Figtree", system-ui, sans-serif; text-align: left; cursor: pointer; }
.places button:active, .spreads button:active { background: #f3ead71a; }
.places .label, .spreads .label { flex: 1; max-width: none; white-space: normal; font-size: 15px; text-shadow: none; } /* not the home screen's icon labels */
.places .chev, .spreads .chev { color: #b9c2b4; }
.grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 18px 4px; padding: 12px; }
.grid .icon { display: flex; flex-direction: column; align-items: center; gap: 5px; border: 0; background: none; color: inherit; font: inherit; cursor: pointer; padding: 0; }
.grid .tile { width: 60px; height: 60px; border-radius: 16px; display: grid; place-items: center; font-size: 30px; box-shadow: 0 2px 6px #0005; }
.grid .label { font-size: 11.5px; text-align: center; max-width: 80px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.empty, .error { margin: 24px 18px; color: #b9c2b4; }
.error { color: #f0a08a; }
.fill { position: absolute; inset: 0; border: 0; width: 100%; height: 100%; display: block; }
.mount { min-height: 100%; }
/* a game (a nano pod): centred, on the games' own near-black */
.view:has(nano-host) { background: #140e0a; }
.body:has(> .mount nano-host) { min-height: 100%; padding: 0; display: flex; flex-direction: column; }
.mount:has(nano-host) { flex: 1; display: flex; flex-direction: column; justify-content: center; }
.view:has(nano-host) { container-type: size; }
.mount nano-host > * { margin-inline: auto; }
.mount nano-host > :not([max]) { width: min(1120px, 100%, 100cqh * 14 / 9); } /* a 14:9 game fits under the bar, not the window */
`;

const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };

/** The body of a screen. Async: an app from another site may have a module to load first. */
export async function renderScreen(site, screen, { onItem, root }) {
  const body = el('div', { className: 'body' });
  if (screen.type === 'panel') {
    const panel = site.book.panel(screen.id);
    if (panel.kind === 'text') body.append(el('h1', { textContent: panel.title }), ...blocks(panel.blocks));
    else body.append(el('div', { className: 'mount' }, withAttrs(document.createElement(panel.tag), panel.attributes)));
  } else if (screen.type === 'scene') {
    const view = appViewFor(site, screen.id);
    if ('element' in view || 'src' in view) return mountView(body, view, null, root);
    if (view.look === 'icons') icons(body, site, screen, view, onItem);
    else page(body, site, screen, onItem);
  } else {
    await mountView(body, appViewFor(site, screen.slug), screen.slug, root);
  }
  return body;
}

function page(body, site, screen, onItem) {
  const scene = site.book.scene(screen.id);
  const items = itemsFor(site, screen);
  const front = frontView(site.book, scene, (h) => itemFor(site, screen, h), onItem);
  if (front) body.append(front);
  body.append(el('h1', { textContent: scene.title }), el('p', { className: 'summary', textContent: scene.summary }));
  // No hint: it describes the book's gestures (pull the tab, push the lever), which the phone doesn't have.
  if (items.length) body.append(el('h2', { textContent: 'Places here' }), rows('places', items, onItem));
  body.append(...blocks(scene.body ?? []));
  if (screen.route.split('/').filter(Boolean).length === 1) body.append(el('h2', { textContent: 'Other pages' }), rows('spreads', otherSpreads(site, screen.id), onItem));
}

function icons(body, site, screen, view, onItem) {
  const scene = site.book.scene(screen.id);
  const tint = `color-mix(in srgb, ${scene.paper} 40%, #1f2a25)`;
  const items = [
    ...itemsFor(site, screen),
    ...(view.extra ?? []).map((e) => ({ label: e.label, glyph: e.glyph, colour: e.colour, to: { type: 'slug', slug: `${screen.id}:${e.id}` }, mode: 'push' })),
  ];
  body.append(el('h1', { textContent: scene.title }));
  if (!items.length) { body.append(el('p', { className: 'empty', textContent: 'Nothing here yet.' })); return; }
  body.append(el('div', { className: 'grid' }, ...items.map((item) => {
    const b = el('button', { type: 'button', className: 'icon' }, el('span', { className: 'tile', textContent: item.glyph, style: `background:${item.colour ?? tint}` }), el('span', { className: 'label', textContent: item.label }));
    b.setAttribute('aria-label', item.label);
    b.addEventListener('click', () => onItem(item));
    return b;
  })));
}

function rows(className, items, onItem) {
  return el('ul', { className }, ...items.map((item) => {
    const b = el('button', { type: 'button' }, el('span', { className: 'glyph', textContent: item.glyph }), el('span', { className: 'label', textContent: item.label }), el('span', { className: 'chev', textContent: item.mode === 'external' ? '↗' : '›' }));
    b.addEventListener('click', () => onItem(item));
    return el('li', {}, b);
  }));
}

// A front view of the pieces: left to right by x, further back (bigger depth) drawn behind and a little higher.
// Its hotspots can be tapped, as in the book: each does what its row under "Places here" does. The rows stay the
// accessible way in, so the picture stays hidden from assistive tech.
function frontView(book, scene, itemOf, onItem) {
  const RISE = 0.35; // how much higher, per px of depth
  if (!scene.pieces.length) return null;
  const W = book.spreadWidth, H = Math.max(...scene.pieces.map((p) => p.height + p.depth * RISE));
  const front = el('figure', { className: 'front', style: `aspect-ratio:${W}/${H};background:${scene.paper}` });
  front.setAttribute('aria-hidden', 'true');
  for (const p of [...scene.pieces].sort((a, b) => b.depth - a.depth)) {
    const d = el('div', { style: `left:${(p.x / W) * 100}%;width:${(p.width / W) * 100}%;height:${(p.height / H) * 100}%;bottom:${((p.depth * RISE) / H) * 100}%` });
    if ('svg' in p.art) d.innerHTML = p.art.svg; // the manifest's own art
    else d.append(el('img', { src: p.art.src, alt: '' }));
    for (const h of p.hotspots) {
      const item = itemOf(h);
      if (!item) continue;
      const b = el('button', { type: 'button', tabIndex: -1, className: 'spot', style: `left:${(h.x / p.width) * 100}%;top:${(h.y / p.height) * 100}%;width:${(h.w / p.width) * 100}%;height:${(h.h / p.height) * 100}%` });
      b.addEventListener('click', () => onItem(item));
      d.append(b);
    }
    front.append(d);
  }
  return front;
}

function blocks(list) {
  return list.map((b) => {
    if (b.type === 'heading') return el('h2', { textContent: b.text });
    if (b.type === 'paragraph') return el('p', { textContent: b.text });
    if (b.type === 'list') return el('ul', {}, ...b.items.map((t) => el('li', { textContent: t })));
    return el('ul', { className: 'links' }, ...b.items.map((l) => {
      const a = el('a', { href: l.href, textContent: l.label });
      if (/^https?:/.test(l.href)) Object.assign(a, { target: '_blank', rel: 'noopener' });
      return el('li', {}, a);
    }));
  });
}

// A page's own view: a web component (its module loaded first) or a framed page. Without one, a site page is framed.
async function mountView(body, view, slug, root) {
  if ('element' in view) {
    const mount = () => el('div', { className: 'mount' }, withAttrs(document.createElement(view.element), view.attrs ?? {}));
    if (!view.module) { body.append(mount()); return body; }
    // Show the screen now and the app when its module arrives: a module that hangs mustn't hold up the phone.
    // A root-relative module is the site's own: resolve it under the site root, wherever the site is hosted.
    const url = view.module.startsWith('/') ? new URL('.' + view.module, root) : new URL(view.module, root);
    const waiting = el('p', { className: 'empty', textContent: 'Loading…' });
    body.append(waiting);
    import(/* @vite-ignore */ url.href).then(
      () => waiting.replaceWith(mount()),
      (e) => waiting.replaceWith(el('p', { className: 'error', textContent: `Couldn't load this app: ${e.message}` })),
    );
    return body;
  }
  const src = 'src' in view ? new URL(view.src, root) : globalThis.eyamView.siteUrl(slug, root);
  if (!src) { body.append(el('p', { className: 'error', textContent: "Couldn't load this app: it isn't a page of this site." })); return body; }
  if (src.origin === new URL(root).origin) src.searchParams.set('view', 'app');
  body.append(el('iframe', { className: 'fill', src: src.href, title: slug ?? 'App' }));
  return body;
}

const withAttrs = (node, attrs) => { for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v); return node; };
