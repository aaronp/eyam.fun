/// <reference types="node" />
import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { createBook } from '../src/book';
import { eyam } from '../examples/eyam/manifest';
import { views } from '../examples/eyam/views';

const site = 'examples/eyam/'; // vitest runs from the package root
const book = createBook(eyam);

describe('the phone views config', () => {
  it('names only scenes and pages that exist', () => {
    for (const k of Object.keys(views)) {
      const ok = book.hasScene(k) || (k.endsWith('/') && existsSync(`${site}${k}index.html`));
      expect(ok, k).toBe(true);
    }
  });

  it('mounts each game as the same nano-host its page uses', () => {
    for (const [k, v] of Object.entries(views)) {
      if (!k.endsWith('/') || !v.app || !('element' in v.app)) continue;
      const html = readFileSync(`${site}${k}index.html`, 'utf8');
      const tag = html.match(/<nano-host[^>]*>/)?.[0] ?? '';
      expect(v.app.attrs?.src, k).toBe(tag.match(/src="([^"]+)"/)?.[1]);
      expect(v.app.attrs?.pod, k).toBe(tag.match(/pod="([^"]+)"/)?.[1]);
    }
    expect(Object.keys(views).filter((k) => k.endsWith('/')).sort()).toEqual(['miners/', 'pump-track/', 'veecee/']);
  });

  it('makes the VeeCee a launcher', () => {
    expect(views.veecee?.app).toEqual({ look: 'icons' });
  });
});
