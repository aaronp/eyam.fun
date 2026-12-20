import { beforeAll, describe, expect, it } from 'vitest';
import { createBook } from '../src/book';
import { decodeRoute } from '../src/core/route';
import { toOutlineHtml } from '../src/outline';
import { eyam } from '../examples/eyam/manifest';
import { views } from '../examples/eyam/views';

type N = typeof import('../examples/eyam/public/phone-nav.js');
let N: N;
const root = 'http://x/';
const book = createBook(eyam);
const site = { book, views, outline: toOutlineHtml(book), decode: (r: string) => decodeRoute(book, r) };
const stack = (url: string) => N.stackFromUrl(site, url, root);

beforeAll(async () => {
  const classic = '../examples/eyam/public/view.js'; // phone-nav uses eyamView.siteUrl
  await import(/* @vite-ignore */ classic);
  N = await import('../examples/eyam/public/phone-nav.js');
});

describe('slugOf', () => {
  it('turns site links into slugs and leaves other sites out', () => {
    expect(N.slugOf('./veecee/', root)).toBe('veecee/');
    expect(N.slugOf('#/museum', root)).toBe('#/museum');
    expect(N.slugOf('https://o.org/', root)).toBeNull();
  });
});

describe('stackFromUrl', () => {
  it('makes a screen per scene in the route', () => {
    expect(stack('http://x/?view=phone#/church-street/veecee')).toEqual({
      ok: true,
      screens: [{ type: 'scene', id: 'church-street', route: '/church-street' }, { type: 'scene', id: 'veecee', route: '/church-street/veecee' }],
    });
  });
  it('puts an opened page on top of the scenes', () => {
    const r = stack('http://x/?view=phone&open=veecee/#/church-street/veecee');
    if (!r.ok) throw new Error(r.reason);
    expect(r.screens!.at(-1)).toEqual({ type: 'slug', slug: 'veecee/' });
    expect(r.screens!.length).toBe(3);
  });
  it('is empty on the home screen', () => {
    expect(stack('http://x/?view=phone')).toEqual({ ok: true, screens: [] });
  });
  it('reads #text as the text version', () => {
    expect(stack('http://x/?view=phone#text')).toEqual({ ok: true, screens: [{ type: 'outline' }] });
  });
  it('refuses routes the book does not have, and pages off the site', () => {
    expect(stack('http://x/?view=phone#/nope').ok).toBe(false);
    expect(stack('http://x/?view=phone&open=' + encodeURIComponent('javascript:alert(1)//')).ok).toBe(false);
    expect(stack('http://x/?view=phone&open=' + encodeURIComponent('https://e.com/')).ok).toBe(false);
    expect(stack('http://x/?view=phone&open=veecee:calendar').ok).toBe(false);
  });
  it('refuses a broken percent-escape instead of throwing', () => {
    expect(stack('http://x/?view=phone#/%E0%A4%A').ok).toBe(false);
  });
  it('refuses empty, index and scene-id slugs (the book itself, or a scene, inside the phone)', () => {
    for (const open of ['', 'index.html', 'veecee']) expect(stack('http://x/?view=phone&open=' + open).ok, open).toBe(false);
  });
  it('does not take names from Object.prototype as configured views', () => {
    expect(N.appViewFor(site, 'constructor')).toEqual({ look: 'page' });
    expect(N.titleOf(site, { type: 'slug', slug: 'constructor' })).toBe('constructor');
  });
});

describe('urlFor', () => {
  it('round-trips through stackFromUrl', () => {
    for (const u of ['http://x/?view=phone#/church-street/veecee', 'http://x/?view=phone&open=veecee%2F#/church-street/veecee', 'http://x/?view=phone', 'http://x/?view=phone#text', 'http://x/?view=phone&open=miners%2F']) {
      const r = stack(u);
      if (!r.ok) throw new Error(r.reason);
      expect(stack(N.urlFor(root, r.screens!))).toEqual(r);
    }
  });
  it('adds nothing for a panel', () => {
    const base = [{ type: 'scene', id: 'veecee', route: '/church-street/veecee' }] as const;
    expect(N.urlFor(root, [...base, { type: 'panel', id: 'village-club' }])).toBe(N.urlFor(root, [...base]));
  });
});

describe('itemsFor', () => {
  it("lists a scene's places, without its way out", () => {
    const items = N.itemsFor(site, { type: 'scene', id: 'veecee', route: '/church-street/veecee' });
    expect(items.map((i) => i.label)).toEqual(['About the Village Club', 'Play Last Orders at the VeeCee']);
    expect(items[0]).toMatchObject({ to: { type: 'panel', id: 'village-club' }, mode: 'push', glyph: '📜' });
    expect(items[1]).toMatchObject({ to: { type: 'slug', slug: 'veecee/' }, mode: 'push', glyph: '🎮' });
  });
  it('enters child scenes under the current route', () => {
    const items = N.itemsFor(site, { type: 'scene', id: 'church-street', route: '/church-street' });
    expect(items.find((i) => i.label.startsWith('Up to the VeeCee'))).toMatchObject({ to: { type: 'scene', id: 'veecee', route: '/church-street/veecee' }, mode: 'push', glyph: '🚪' });
  });
});

describe('otherSpreads', () => {
  it('lists the other spreads in book order, replacing the screen', () => {
    const items = N.otherSpreads(site, 'village');
    expect(items).toHaveLength(7);
    expect(items[0]).toMatchObject({ to: { type: 'scene', id: 'st-lawrences', route: '/st-lawrences' }, mode: 'replace' });
  });
});

describe('appViewFor and titleOf', () => {
  it('uses the config, else the page look', () => {
    expect(N.appViewFor(site, 'veecee')).toEqual({ look: 'icons' });
    expect(N.appViewFor(site, 'museum')).toEqual({ look: 'page' });
  });
  it('names each kind of screen', () => {
    expect(N.titleOf(site, { type: 'scene', id: 'veecee', route: '/church-street/veecee' })).toBe('The VeeCee');
    expect(N.titleOf(site, { type: 'slug', slug: 'miners/' })).toBe('Miners game');
    expect(N.titleOf(site, { type: 'panel', id: 'whats-on' })).toBe("What's on at the Institute");
    expect(N.titleOf(site, { type: 'outline' })).toBe('Read as text');
  });
});
