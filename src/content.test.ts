import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { loadPage } from './load.ts';
import { parseFile } from './parse.ts';
import { renderPage } from './render.ts';
import { memorySource } from './sources.ts';

const ROOT = new URL('../public/content/', import.meta.url);
const files: Record<string, string> = {};
for (const f of readdirSync(ROOT, { recursive: true, encoding: 'utf8' })) {
  if (/\.(md|json)$/.test(f)) files[f] = readFileSync(new URL(f, ROOT), 'utf8');
}
// `parts/x` -> `x`, `@T/parts/x` -> `@T/x`; everything else is not in the parts source
const parts = Object.fromEntries(
  Object.entries(files).flatMap(([k, v]) => (/^(@[^/]+\/)?parts\//.test(k) ? [[k.replace('parts/', ''), v]] : [])),
);
const opts = {
  main: memorySource(files),
  make: (spec: string) => {
    if (spec !== 'local:/content/parts') throw new Error(`unexpected source ${spec}`);
    return memorySource(parts);
  },
};

const sections = Object.values(parseFile(files['paper.md']!).meta.sections as Record<string, string>);

test('every section and issue loads cleanly', async () => {
  const urls = [...sections, '/news/plague-walk', '/?issue=2026-04-02'];
  for (const u of urls) {
    const page = await loadPage(new URL(u, 'http://x'), opts);
    assert.equal(page.status, 'ok', u);
    assert.ok(!page.blocks.some((b) => b.type === 'placeholder'), `${u}: placeholder block`);
    assert.ok(!/placeholder/.test(renderPage(page)), `${u}: placeholder in html`);
  }
});

test('layout-demo uses the front layout; layout files are not pages', async () => {
  const page = await loadPage(new URL('/layout-demo', 'http://x'), opts);
  assert.equal(page.status, 'ok');
  assert.deepEqual(page.tree?.kids.map((k) => k.name), ['masthead', 'hero', 'body']);
  assert.ok(!page.layoutMissing);
  const html = renderPage(page);
  assert.ok(html.includes('layout="front"'));
  assert.ok(html.includes('<news-box name="hero"'));
  assert.ok(html.includes('Walkers fill the lane for Plague Sunday'));
  assert.match(html, /<news-story[^>]*size="lead"[^>]*>(?:(?!<\/news-story>).)*Walkers fill/s);
  assert.equal((await loadPage(new URL('/layouts/front', 'http://x'), opts)).status, 'not-found');
});

test('April issue: every section loads, own name, live weather text', async () => {
  const april = Object.values(parseFile(files['@2026-04-02/paper.md']!).meta.sections as Record<string, string>);
  for (const s of april) {
    const page = await loadPage(new URL(`${s}${s.includes('?') ? '&' : '?'}issue=2026-04-02`, 'http://x'), opts);
    assert.equal(page.status, 'ok', s);
    assert.ok(!page.blocks.some((b) => b.type === 'placeholder'), `${s}: placeholder`);
  }
  const old = await loadPage(new URL('/?issue=2026-04-02', 'http://x'), opts);
  const live = await loadPage(new URL('/', 'http://x'), opts);
  assert.notEqual(old.paper?.name, live.paper?.name);
  assert.ok(renderPage(live).includes(files['parts/today.md']!.split('\n').find((l) => l.startsWith('**'))!.match(/Fair and mild/)![0]));
});
