import { defineConfig } from 'vite';

// Root index.html is the one page; public/ (css/, content/) is copied into dist/ as-is.
export default defineConfig({ base: '/', build: { outDir: 'dist', emptyOutDir: true } });
