import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import sitePlugin, { findPages } from './build/site-plugin.js';
import devQuoteSaver, { QUOTE_DIR } from './build/dev-quote-saver.js';

const root = import.meta.dirname;

// Where the site is served from: '/' locally and on its own domain, or a
// folder such as '/quoteCalculator/' on GitHub Pages (set by the deploy).
const base = process.env.BASE_PATH || '/';

/** Points the site's own links (href="/quote/") into `base` once the page is built. */
function baseLinks() {
  if (base === '/') return null;
  const skip = base.slice(1); // already inside base, e.g. assets Vite rewrote
  const re = new RegExp(`(\\s(?:href|src|content)=")/(?!/|${skip})`, 'g');
  return { name: 'base-links', transformIndexHtml: { order: 'post', handler: (html) => html.replace(re, `$1${base}`) } };
}

export default defineConfig({
  base,
  plugins: [sitePlugin(), react(), tailwindcss(), devQuoteSaver(), baseLinks()],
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
