/** A tiny but complete book used by the tests. Each test builds its own copy. */
export function fixtureManifest(): Record<string, unknown> {
  const box = '<svg viewBox="0 0 10 10"><rect width="10" height="10"/></svg>';
  return {
    title: 'Test book',
    spreads: ['village', 'hills'],
    theme: { table: '#111', cover: '#522', ink: '#eee', muted: '#bbb', accent: '#fc0', panel: '#fff', panelInk: '#222', fontDisplay: 'serif', fontBody: 'sans-serif' },
    scenes: {
      village: {
        title: 'Village',
        summary: 'The green.',
        paper: '#f1e6cf',
        pieces: [
          { id: 'church', x: 100, depth: 300, width: 200, height: 250, art: { svg: box }, hotspots: [{ id: 'door', label: 'Enter the church', x: 80, y: 180, w: 40, h: 60, action: { type: 'enter', scene: 'church' } }] },
          { id: 'crier', x: 600, depth: 120, width: 80, height: 140, art: { src: 'crier.png', alt: 'The town crier' }, hotspots: [{ id: 'news', label: 'Read the news', x: 0, y: 0, w: 80, h: 140, action: { type: 'panel', panel: 'news' } }] },
        ],
      },
      hills: { title: 'Hills', summary: 'Moorland.', paper: '#e4e6cf', pieces: [] },
      church: {
        title: 'Church',
        summary: 'Inside.',
        paper: '#efe3cc',
        body: [{ type: 'paragraph', text: 'Long text.' }],
        pieces: [{ id: 'vestry-door', x: 400, depth: 400, width: 100, height: 200, art: { svg: box }, hotspots: [{ id: 'd', label: 'Into the vestry', x: 0, y: 0, w: 100, h: 200, action: { type: 'enter', scene: 'vestry' } }] }],
      },
      vestry: { title: 'Vestry', summary: 'Robes.', paper: '#eee', pieces: [], ambient: { kind: 'motes', count: 5 } },
    },
    panels: { news: { kind: 'element', title: 'Village news', tag: 'test-paper', attributes: { variant: 'tabloid' } } },
  };
}
