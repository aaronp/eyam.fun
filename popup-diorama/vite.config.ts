import { defineConfig } from 'vite';

// Library build: one ES module that defines <popup-book>. TypeBox is bundled so the
// file works from a plain <script type="module"> with no build step on the host site.
export default defineConfig({
  build: {
    lib: { entry: 'src/index.ts', formats: ['es'], fileName: () => 'popup-diorama.js' },
    outDir: 'dist',
    emptyOutDir: true,
    sourcemap: true,
  },
  test: { environment: 'happy-dom', include: ['test/**/*.test.ts'] },
});
