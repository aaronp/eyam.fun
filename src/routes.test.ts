import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { contentCandidates, isPageFile, neighbours, normalizePath, sectionIndex, withParams } from './routes.ts'

const sections = [
  { name: 'Front', path: '/' },
  { name: 'News', path: '/news' },
  { name: 'Sport', path: '/sport' },
  { name: 'Games', path: '/games' },
]

describe('normalizePath', () => {
  it('cleans and decodes', () => {
    assert.equal(normalizePath('/news/'), '/news')
    assert.equal(normalizePath('/news//x'), '/news/x')
    assert.equal(normalizePath('/'), '/')
    assert.equal(normalizePath('/caf%C3%A9'), '/café')
  })
  it('rejects dot segments and bad encoding', () => {
    assert.equal(normalizePath('/../paper'), null)
    assert.equal(normalizePath('/%2e%2e/paper'), null)
    assert.equal(normalizePath('/a/./b'), null)
    assert.equal(normalizePath('/%E0%A4%A'), null)
    for (const bad of ['/%2e%2e%2fpaper', '/a%2Fb', '/%2F', '/a%5Cb', '/a%00b']) assert.equal(normalizePath(bad), null, bad)
  })
})

describe('contentCandidates', () => {
  it('maps paths to refs', () => {
    assert.deepEqual(contentCandidates('/', {}), ['index.md'])
    assert.deepEqual(contentCandidates('/news', {}), ['news.md', 'news/index.md'])
    assert.deepEqual(contentCandidates('/sport', { '/sport': 'sport:index.md' }), ['sport:index.md'])
  })
})

describe('sectionIndex', () => {
  it('finds the longest owning section', () => {
    assert.equal(sectionIndex('/', sections), 0)
    assert.equal(sectionIndex('/news', sections), 1)
    assert.equal(sectionIndex('/news/plague-walk', sections), 1)
    assert.equal(sectionIndex('/newsletter', sections), -1)
    assert.equal(sectionIndex('/carnival', sections), -1)
  })
})

describe('neighbours', () => {
  it('gives prev and next', () => {
    assert.deepEqual(neighbours(sections, 0), { prev: null, next: 1 })
    assert.deepEqual(neighbours(sections, 3), { prev: 2, next: null })
    assert.deepEqual(neighbours(sections, -1), { prev: null, next: null })
  })
})

describe('withParams', () => {
  const q = new URLSearchParams('issue=T&style=plain&x=1')
  it('carries issue and style', () => {
    assert.equal(withParams('/news', q), '/news?issue=T&style=plain')
    assert.equal(withParams('/news?style=tabloid', q), '/news?style=tabloid&issue=T')
    assert.equal(withParams('/news#top', q), '/news?issue=T&style=plain#top')
  })
  it('leaves other hrefs alone', () => {
    assert.equal(withParams('https://x.org/a', q), 'https://x.org/a')
    assert.equal(withParams('//x.org/a', q), '//x.org/a')
    assert.equal(withParams('/news', new URLSearchParams()), '/news')
  })
})

describe('isPageFile', () => {
  it('keeps pages, drops layouts, dated, paper, parts', () => {
    for (const p of ['index.md', 'a/b.md', 'paper/x.md', 'layouts.md']) assert.equal(isPageFile(p), true, p)
    for (const p of ['layouts/front.md', '@2026-04-02/index.md', 'a/@x/b.md', 'paper.md', 'parts/t.md', 'news/parts/x.md']) assert.equal(isPageFile(p), false, p)
  })
})
