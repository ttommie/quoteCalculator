import { defineConfig } from 'vite';
import sitePlugin, { findPages } from './build/site-plugin.js';

const root = import.meta.dirname;

export default defineConfig({
  plugins: [sitePlugin()],
  build: {
    rollupOptions: {
      // Every folder with an index.html is a page (see build/site-plugin.js).
      input: findPages(root),
    },
  },
  test: {
    include: ['src/**/*.test.js', 'build/**/*.test.js'],
  },
});
