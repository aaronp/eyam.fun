import { defineConfig } from 'vite';

// Builds the Eyam example as a static site (relative paths, so it can be hosted anywhere).
// Each extra page is a folder with an index.html, so it is served at its own slug (/veecee/).
export default defineConfig({
  root: 'examples/eyam',
  base: './',
  build: {
    outDir: '../../dist-example',
    emptyOutDir: true,
    rollupOptions: { input: ['index.html', 'veecee/index.html', 'miners/index.html', 'pump-track/index.html'].map((f) => `examples/eyam/${f}`) },
  },
});
