/**
 * Dev server only: every quote PDF downloaded while testing with `npm run dev`
 * is also saved to ./quote-pdf-test, so test quotes are easy to find and check.
 * The folder is in .gitignore. This plugin does nothing in the production build.
 */
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { basename, join } from 'node:path';

export const QUOTE_DIR = 'quote-pdf-test';
const MAX_BYTES = 10 * 1024 * 1024;

/** "Quote-Q-1001.pdf", or "Quote-Q-1001 (2).pdf" if that name is taken. */
function freeName(dir, name) {
  const stem = name.replace(/\.pdf$/i, '');
  let file = `${stem}.pdf`;
  for (let i = 2; existsSync(join(dir, file)); i++) file = `${stem} (${i}).pdf`;
  return file;
}

export default function devQuoteSaver() {
  return {
    name: 'quotetruck-dev-quote-saver',
    apply: 'serve',
    configureServer(server) {
      const dir = join(server.config.root, QUOTE_DIR);
      server.middlewares.use('/__save-quote', (req, res) => {
        if (req.method !== 'POST') { res.statusCode = 405; return res.end(); }
        const url = new URL(req.url, 'http://localhost');
        // Keep only a plain file name: no folders, no odd characters.
        const raw = basename(url.searchParams.get('name') || 'quote.pdf');
        const name = raw.replace(/[^\w .()-]/g, '_').slice(0, 100) || 'quote.pdf';
        const chunks = [];
        let size = 0;
        req.on('data', (c) => {
          size += c.length;
          if (size > MAX_BYTES) req.destroy();
          else chunks.push(c);
        });
        req.on('end', () => {
          const body = Buffer.concat(chunks);
          if (body.subarray(0, 5).toString() !== '%PDF-') { res.statusCode = 400; return res.end('Not a PDF'); }
          mkdirSync(dir, { recursive: true });
          const file = freeName(dir, name);
          writeFileSync(join(dir, file), body);
          server.config.logger.info(`  saved test quote: ${QUOTE_DIR}/${file}`);
          res.statusCode = 204;
          res.end();
        });
      });
    },
  };
}
