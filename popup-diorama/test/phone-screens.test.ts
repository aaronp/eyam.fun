import { beforeAll, describe, expect, it, vi } from 'vitest';
import { createBook } from '../src/book';
import { decodeRoute } from '../src/core/route';
import { toOutlineHtml } from '../src/outline';
import { eyam } from '../examples/eyam/manifest';
import { views } from '../examples/eyam/views';
import { fixtureManifest } from './fixture';

type S = typeof import('../examples/eyam/public/phone-screens.js');
type N = typeof import('../examples/eyam/public/phone-nav.js');
let S: S, N: N;
const root = 'http://x/';
const siteOf = (manifest: unknown, v: Record<string, unknown> = views) => {
  const book = createBook(manifest);
  return { book, views: v, outline: toOutlineHtml(book), decode: (r: string) => decodeRoute(book, r) };
};
const site = siteOf(eyam);
const render = (screen: object, s: object = site, onItem = () => {}) => S.renderScreen(s, screen, { onItem, root });

beforeAll(async () => {
  const classic = '../examples/eyam/public/view.js';
  await import(/* @vite-ignore */ classic);
  N = await import('../examples/eyam/public/phone-nav.js');
  S = await import('../examples/eyam/public/phone-screens.js');
});

describe('the page look', () => {
  it("shows a scene's title, places and words", async () => {
    const screen = { type: 'scene', id: 'museum', route: '/museum' };
    const el = await render(screen);
    expect(el.querySelector('h1')?.textContent).toBe(createBook(eyam).scene('museum').title);
    expect([...el.querySelectorAll('.places .label')].map((b) => b.textContent)).toEqual(N.itemsFor(site, screen as never).map((i) => i.label));
    expect(el.textContent).toContain('Eyam Museum was founded in 1994');
    expect(el.querySelector('.front')).not.toBeNull();
  });
  it('lists the other spreads on a spread', async () => {
    const el = await render({ type: 'scene', id: 'museum', route: '/museum' });
    expect(el.querySelectorAll('.spreads button')).toHaveLength(7);
    const inner = await render({ type: 'scene', id: 'veecee', route: '/church-street/veecee' }, { ...site, views: {} });
    expect(inner.querySelector('.spreads')).toBeNull();
  });
  it('reports the place that was chosen', async () => {
    const onItem = vi.fn();
    const screen = { type: 'scene', id: 'museum', route: '/museum' };
    const el = await render(screen, site, onItem);
    (el.querySelector('.places button') as HTMLButtonElement).click();
    expect(onItem).toHaveBeenCalledWith(N.itemsFor(site, screen as never)[0]);
  });
  it('treats manifest text as text', async () => {
    const m = fixtureManifest() as { scenes: Record<string, { body?: unknown[] }> };
    m.scenes.church!.body = [{ type: 'paragraph', text: '<script>alert(1)</script><b>x</b>' }];
    const el = await render({ type: 'scene', id: 'church', route: '/village/church' }, siteOf(m, {}));
    expect(el.querySelector('script, b')).toBeNull();
    expect(el.textContent).toContain('<script>alert(1)</script>');
  });
});

describe('a scene with no places', () => {
  const m = fixtureManifest() as { scenes: Record<string, { pieces: unknown[] }> };
  m.scenes.hills!.pieces = [{ id: 'gate', x: 0, depth: 100, width: 50, height: 50, art: { svg: '<svg viewBox="0 0 5 5"></svg>' }, hotspots: [{ id: 'out', label: 'Leave', x: 0, y: 0, w: 30, h: 30, action: { type: 'home' } }] }];
  it('has no places section as a page, and says so as icons', async () => {
    const page = await render({ type: 'scene', id: 'hills', route: '/hills' }, siteOf(m, {}));
    expect(page.querySelector('.places')).toBeNull();
    const icons = await render({ type: 'scene', id: 'hills', route: '/hills' }, siteOf(m, { hills: { app: { look: 'icons' } } }));
    expect(icons.querySelector('.empty')).not.toBeNull();
  });
});

describe('the icons look', () => {
  it("shows the VeeCee's places as icons", async () => {
    const el = await render({ type: 'scene', id: 'veecee', route: '/church-street/veecee' });
    expect(el.querySelectorAll('.icon')).toHaveLength(2);
    expect(el.querySelector('.places')).toBeNull();
  });
  it('adds extra apps after the places', async () => {
    const v = { veecee: { app: { look: 'icons', extra: [{ id: 'cal', label: 'Calendar', glyph: '📅', colour: '#345', view: { look: 'page' } }] } } };
    const el = await render({ type: 'scene', id: 'veecee', route: '/church-street/veecee' }, { ...site, views: v });
    expect([...el.querySelectorAll('.icon .label')].map((l) => l.textContent)).toContain('Calendar');
  });
});

describe('other screens', () => {
  it('shows a text panel', async () => {
    const el = await render({ type: 'panel', id: 'whats-on' });
    expect(el.textContent).toContain('To book the hall');
  });
  it('mounts an element panel with its attributes', async () => {
    const el = await render({ type: 'panel', id: 'gazette' });
    expect(el.querySelector('eyam-gazette')?.getAttribute('variant')).toBe('broadsheet');
  });
  it('shows the text version', async () => {
    const el = await render({ type: 'outline' });
    expect(el.textContent).toContain(createBook(eyam).scene('museum').title);
  });
  it('says so when an app cannot be loaded', async () => {
    const v = { 'x/': { app: { element: 'x-missing', module: '/nope-does-not-exist.js' } } };
    const el = await render({ type: 'slug', slug: 'x/' }, { ...site, views: v });
    await vi.waitFor(() => expect(el.querySelector('.error')?.textContent).toMatch(/Couldn't load this app/));
  });
  it("doesn't wait for an app's module before showing the screen", async () => {
    const v = { 'x/': { app: { element: 'x-slow', module: 'data:text/javascript,await new Promise(() => {})' } } };
    const shown = await Promise.race([render({ type: 'slug', slug: 'x/' }, { ...site, views: v }), new Promise((r) => setTimeout(() => r('timed out'), 300))]);
    expect(shown).not.toBe('timed out');
  });
  it('frames a page without a view of its own', async () => {
    const el = await render({ type: 'slug', slug: 'pump-track/' }, { ...site, views: {} });
    expect(el.querySelector('iframe')?.getAttribute('src')).toBe('http://x/pump-track/?view=app');
  });
});
