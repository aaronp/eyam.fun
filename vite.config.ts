import { defineConfig } from 'vite';
import { readdirSync } from 'node:fs';
import { resolve } from 'node:path';

// public/ holds the pages; every .html in it is built into dist/.
export default defineConfig({
  root: 'public',
  base: './', // relative URLs, so it works under a GitHub Pages /<repo>/ path
  build: {
    outDir: '../dist',
    emptyOutDir: true,
    rolldownOptions: {
      input: readdirSync('public').filter((f) => f.endsWith('.html')).map((f) => resolve('public', f)),
    },
  },
});
