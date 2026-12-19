import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import sitePlugin, { findPages } from './build/site-plugin.js';
import devQuoteSaver, { QUOTE_DIR } from './build/dev-quote-saver.js';

const root = import.meta.dirname;

export default defineConfig({
  plugins: [sitePlugin(), react(), tailwindcss(), devQuoteSaver()],
  resolve: { alias: { '@': `${root}/src` } },
  // Saved test quotes shouldn't make the dev server reload.
  server: { watch: { ignored: [`**/${QUOTE_DIR}/**`] } },
  build: {
    rollupOptions: {
      // Every folder with an index.html is a page (see build/site-plugin.js),
      // plus the "page not found" page Cloudflare shows for unknown addresses.
      input: [...findPages(root), `${root}/404.html`],
    },
  },
  test: {
    include: ['src/**/*.test.js', 'build/**/*.test.js'],
  },
});
