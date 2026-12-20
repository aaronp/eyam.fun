import { beforeAll, describe, expect, it } from 'vitest';

type EyamView = {
  viewFor(search: string, width: number, framed: boolean): 'book' | 'phone' | 'app';
  withView(href: string, base: string, view: string): string;
  current: 'book' | 'phone' | 'app';
  siteUrl(id: string, root: string): URL | null;
  inheritedView(search: string, referrer: string, origin: string): 'book' | 'phone' | null;
};
let v: EyamView;

beforeAll(async () => {
  // view.js is a classic script (no exports): import it for its side effects.
  const classic = '../examples/eyam/public/view.js';
  await import(/* @vite-ignore */ classic);
  v = (globalThis as unknown as { eyamView: EyamView }).eyamView;
});

describe('viewFor', () => {
  it('uses ?view when it is book or phone', () => {
    expect(v.viewFor('?view=book', 400, false)).toBe('book');
    expect(v.viewFor('?view=phone', 1400, false)).toBe('phone');
  });
  it('picks by width (phone below 700px) when ?view is missing or unknown', () => {
    expect(v.viewFor('', 699, false)).toBe('phone');
    expect(v.viewFor('', 700, false)).toBe('book');
    expect(v.viewFor('?view=nonsense', 1400, false)).toBe('book');
  });
  it('is always app inside a frame', () => {
    expect(v.viewFor('?view=phone', 400, true)).toBe('app');
  });
});

describe('withView', () => {
  it('adds view to a same-origin link, keeping its hash', () => {
    expect(v.withView('../#/sports-field', 'http://x/pump-track/?view=phone', 'phone')).toBe('http://x/?view=phone#/sports-field');
  });
  it('keeps an existing query', () => {
    expect(v.withView('pump-track/?a=1', 'http://x/', 'app')).toBe('http://x/pump-track/?a=1&view=app');
  });
  it('leaves an explicit view alone', () => {
    expect(v.withView('/?view=book', 'http://x/', 'phone')).toBe('http://x/?view=book');
  });
  it('leaves other sites alone', () => {
    expect(v.withView('https://other.org/p', 'http://x/', 'phone')).toBe('https://other.org/p');
  });
});

it('marks <html> with the current view', () => {
  expect(['book', 'phone', 'app']).toContain(document.documentElement.dataset.view);
  expect(document.documentElement.dataset.view).toBe(v.current);
});

describe('siteUrl', () => {
  const root = 'http://x/site/';
  it('resolves scene hashes and site paths', () => {
    expect(v.siteUrl('#/st-lawrences', root)?.href).toBe('http://x/site/#/st-lawrences');
    expect(v.siteUrl('miners/', root)?.href).toBe('http://x/site/miners/');
  });
  it('rejects anything off the site', () => {
    expect(v.siteUrl('javascript:alert(1)//', root)).toBeNull();
    expect(v.siteUrl('https://example.com/', root)).toBeNull();
    expect(v.siteUrl('//example.com/', root)).toBeNull();
    expect(v.siteUrl('../other/', root)).toBeNull();
  });
});

describe('inheritedView', () => {
  it('carries book or phone over from a same-site page when the URL has none', () => {
    expect(v.inheritedView('', 'http://x/?view=book#/village', 'http://x')).toBe('book');
    expect(v.inheritedView('', 'http://x/pump-track/?view=phone', 'http://x')).toBe('phone');
  });
  it('does nothing when the URL has a view, the referrer has none, or it is another site', () => {
    expect(v.inheritedView('?view=phone', 'http://x/?view=book', 'http://x')).toBeNull();
    expect(v.inheritedView('', 'http://x/', 'http://x')).toBeNull();
    expect(v.inheritedView('', 'https://other.org/?view=book', 'http://x')).toBeNull();
    expect(v.inheritedView('', '', 'http://x')).toBeNull();
    expect(v.inheritedView('', 'http://x/?view=app', 'http://x')).toBeNull();
  });
});
