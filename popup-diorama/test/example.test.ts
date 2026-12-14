import { describe, expect, it } from 'vitest';
import { createBook } from '../src/book';
import { decodeRoute } from '../src/core/route';
import { toOutlineHtml } from '../src/outline';
import { eyam } from '../examples/eyam/manifest';

describe('the Eyam example', () => {
  it('is a valid book whose every scene is reachable', () => {
    const book = createBook(eyam);
    const reached = new Set(book.contents.map((c) => c.route[c.route.length - 1]));
    expect([...reached].sort()).toEqual(Object.keys(eyam.scenes).sort());
  });

  it('opens at the routes the site navigation links to', () => {
    const book = createBook(eyam);
    for (const r of ['/village', '/st-lawrences', '/st-lawrences/church', '/church-street/veecee', '/church-street/institute', '/the-green', '/museum', '/sports-field', '/playground', '/village/miners-arms', '/boundary']) {
      expect(decodeRoute(book, r)).toMatchObject({ ok: true });
    }
  });

  it('renders an escaped text outline', () => {
    const html = toOutlineHtml(createBook(eyam));
    expect(html).toContain('St Lawrence&#39;s Church');
    expect(html).toContain('href="#/village/church"');
  });
});
