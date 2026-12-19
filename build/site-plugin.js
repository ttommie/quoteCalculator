/**
 * Vite plugin for the static pages:
 *  - <!--@head-->, <!--@header-->, <!--@footer-->: shared head tags, header and footer
 *  - {{tokens}}: prices taken straight from the trade config, so the guides can
 *    never disagree with the calculator (see `tokens` below for the list)
 *  - <!--@table:Category--> / <!--@table:all--> / <!--@addons-->: price tables
 *  - sitemap.xml and robots.txt at build time
 * Unknown tokens stop the build, so a typo can't reach the live site.
 */
import { readdirSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import site from '../site.config.js';
import trade from '../src/trades/pressure-washing.js';
import { applySettings, calculateQuote } from '../src/calculator/pricing.js';
import { rateMoney, money, unitLabel } from '../src/ui/format.js';

const config = applySettings(trade);
const cur = config.currency;

const esc = (v) => String(v ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

/** Every page: any index.html in the project, outside build output and packages. */
export function findPages(root) {
  const skip = new Set(['quote-pdf-test', 'node_modules', 'dist', '.git', '.claude', 'docs', 'src', 'public', 'build']);
  const pages = [];
  const walk = (dir) => {
    for (const name of readdirSync(dir)) {
      const full = join(dir, name);
      if (statSync(full).isDirectory()) {
        if (!skip.has(name)) walk(full);
      } else if (name === 'index.html') {
        pages.push(full);
      }
    }
  };
  walk(root);
  return pages;
}

/** "/pressure-washing-prices/" for a page file. */
const pagePath = (root, file) => {
  const rel = relative(root, file).split(sep).join('/');
  return '/' + rel.replace(/index\.html$/, '');
};

// ---------- Prices ----------

const service = (id) => {
  const s = config.services.find((x) => x.id === id);
  if (!s) throw new Error(`Unknown service "${id}"`);
  return s;
};
const addOn = (id) => {
  const a = config.addOns.find((x) => x.id === id);
  if (!a) throw new Error(`Unknown add-on "${id}"`);
  return a;
};
const per = (s) => (s.unit === 'flat' ? '' : ` per ${unitLabel(s.unit)}`);
const pct = (m) => `+${Math.round((m - 1) * 100)}%`;

function addOnUnit(a) {
  if (a.pricing === 'each') return ' per stain';
  if (a.pricing !== 'per-unit') return '';
  const host = config.services.find((s) => s.addOns?.includes(a.id));
  return host ? ` per ${unitLabel(host.unit)}` : '';
}

/** Price of one job at a size, condition and story count, using the real pricing code. */
function jobPrice(id, size, conditionId = config.conditions[0].id, storyId = config.stories[0].id) {
  const r = calculateQuote(config, { jobs: [{ uid: 'x', serviceId: id, size: Number(size), conditionId, storyId }] });
  return r.jobs[0].base;
}

const tokens = {
  year: () => String(site.year),
  site: () => site.name,
  url: () => site.url,
  updated: () => site.contentUpdated,
  updatedLong: () => new Date(`${site.contentUpdated}T12:00:00`).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' }),
  min: () => money(config.minimumCharge, cur),
  // {{rate:driveway}} -> "$0.30 per sq ft"
  rate: (id) => `${rateMoney(service(id).rate.typical, cur)}${per(service(id))}`,
  // {{range:driveway}} -> "$0.15–$0.40 per sq ft"
  range: (id) => { const s = service(id); return `${rateMoney(s.rate.low, cur)}–${rateMoney(s.rate.high, cur)}${per(s)}`; },
  // {{size:driveway}} -> "600 sq ft"
  size: (id) => `${service(id).defaultSize.toLocaleString('en-US')} ${unitLabel(service(id).unit)}`,
  // {{price:driveway}} or {{price:driveway:600:heavy:2}} -> "$234"
  price: (id, size, cond, story) => money(jobPrice(id, size ?? service(id).defaultSize, cond, story), cur),
  // {{addon:oil-stain}} -> "$40 per stain"
  addon: (id) => `${rateMoney(addOn(id).rate.typical, cur)}${addOnUnit(addOn(id))}`,
  addonrange: (id) => { const a = addOn(id); return `${rateMoney(a.rate.low, cur)}–${rateMoney(a.rate.high, cur)}${addOnUnit(a)}`; },
  // {{addonprice:seal-concrete:600}} -> "$450"; {{addonprice:oil-stain:2}} -> "$80"
  addonprice: (id, qty = 1) => money(Math.round(addOn(id).rate.typical * Number(qty)), cur),
  // {{jobtotal:driveway:600:heavy:1:oil-stain*2}} -> job plus add-ons, e.g. "$314".
  // Add-ons are separated with "+", each "id" or "id*quantity".
  jobtotal: (id, size, cond, story, addOnList = '') => {
    const addOns = Object.fromEntries(addOnList.split('+').filter(Boolean).map((part) => {
      const [aid, qty] = part.split('*');
      addOn(aid);
      return [aid, { on: true, qty: Number(qty ?? 1) }];
    }));
    const r = calculateQuote(config, { jobs: [{ uid: 'x', serviceId: id, size: Number(size), conditionId: cond, storyId: story, addOns }] });
    return money(r.jobs[0].total, cur);
  },
  cond: (id) => pct(config.conditions.find((c) => c.id === id).multiplier),
  story: (id) => pct(config.stories.find((s) => s.id === id).multiplier),
  fee: (id) => money(config.fees.find((f) => f.id === id).amount, cur),
  // {{link:driveway}} -> calculator link with that job added
  link: (id) => { service(id); return `/?job=${id}`; },
};

function replaceTokens(html, file) {
  return html.replace(/\{\{\s*([a-zA-Z]+)((?::[^}:\s]+)*)\s*\}\}/g, (match, name, args) => {
    const fn = tokens[name];
    if (!fn) throw new Error(`${file}: unknown token ${match}`);
    try {
      return esc(fn(...args.split(':').slice(1)));
    } catch (e) {
      throw new Error(`${file}: ${match}: ${e.message}`);
    }
  });
}

// ---------- Tables ----------

function serviceTable(services, caption) {
  const rows = services.map((s) => `
        <tr>
          <th scope="row">${esc(s.label)}</th>
          <td>${esc(`${rateMoney(s.rate.typical, cur)}${per(s)}`)}</td>
          <td>${esc(`${rateMoney(s.rate.low, cur)}–${rateMoney(s.rate.high, cur)}`)}</td>
          <td>${s.defaultSize ? esc(`${money(jobPrice(s.id, s.defaultSize), cur)} for ${s.defaultSize.toLocaleString('en-US')} ${unitLabel(s.unit)}`) : ''}</td>
        </tr>`).join('');
  return `
    <div class="table-wrap">
      <table class="price-table">
        ${caption ? `<caption>${esc(caption)}</caption>` : ''}
        <thead><tr><th scope="col">Job</th><th scope="col">Our default</th><th scope="col">Typical range</th><th scope="col">Example</th></tr></thead>
        <tbody>${rows}
        </tbody>
      </table>
    </div>`;
}

function addOnTable(ids) {
  const list = ids ? ids.map(addOn) : config.addOns;
  const rows = list.map((a) => `
        <tr>
          <th scope="row">${esc(a.label.replace(/\s*\(per [^)]*\)$/, ''))}</th>
          <td>${esc(`${rateMoney(a.rate.typical, cur)}${addOnUnit(a)}`)}</td>
          <td>${esc(`${rateMoney(a.rate.low, cur)}–${rateMoney(a.rate.high, cur)}`)}</td>
        </tr>`).join('');
  return `
    <div class="table-wrap">
      <table class="price-table">
        <thead><tr><th scope="col">Add-on</th><th scope="col">Our default</th><th scope="col">Typical range</th></tr></thead>
        <tbody>${rows}
        </tbody>
      </table>
    </div>`;
}

function expandTables(html, file) {
  return html
    .replace(/<!--@table:([^>]+?)-->/g, (_, arg) => {
      const key = arg.trim();
      if (key === 'all') return serviceTable(config.services);
      if (key.startsWith('ids=')) return serviceTable(key.slice(4).split(',').map((id) => service(id.trim())));
      const list = config.services.filter((s) => s.category === key);
      if (!list.length) throw new Error(`${file}: no services in category "${key}"`);
      return serviceTable(list);
    })
    .replace(/<!--@addons(?::([^>]+?))?-->/g, (_, ids) => addOnTable(ids ? ids.split(',').map((x) => x.trim()) : null));
}

// ---------- Shared chrome ----------

function headTags(html, path) {
  const title = /<title>([^<]*)<\/title>/.exec(html)?.[1] ?? site.name;
  const description = /<meta name="description" content="([^"]*)"/.exec(html)?.[1] ?? '';
  const canonical = site.url + path;
  const notFound = path.endsWith('404.html');
  return `${notFound ? '' : `
    <link rel="canonical" href="${canonical}">`}
    <link rel="icon" href="/favicon.svg" type="image/svg+xml">
    <link rel="apple-touch-icon" href="/apple-touch-icon.png">
    <meta name="theme-color" content="#ffffff">
    <meta property="og:type" content="website">
    <meta property="og:site_name" content="${site.name}">
    <meta property="og:title" content="${title}">
    <meta property="og:description" content="${description}">
    <meta property="og:url" content="${canonical}">
    <meta property="og:image" content="${site.url}/og-image.png">
    <meta property="og:image:width" content="1200">
    <meta property="og:image:height" content="630">
    <meta name="twitter:card" content="summary_large_image">
    <link rel="stylesheet" href="/src/site.css">`;
}

const logo = `<svg class="logo-mark" viewBox="0 0 32 32" width="28" height="28" aria-hidden="true"><rect width="32" height="32" rx="8" fill="#1f56c3"/><path d="M6 11h12v10H6zM18 14h4.5l3.5 3.5V21h-8z" fill="#fff"/><circle cx="10" cy="22" r="2.6" fill="#1f56c3" stroke="#fff" stroke-width="1.6"/><circle cx="22" cy="22" r="2.6" fill="#1f56c3" stroke="#fff" stroke-width="1.6"/></svg>`;

function header(path) {
  const links = site.nav.map((n) => {
    const current = n.href === path;
    return `<a href="${n.href}"${current ? ' aria-current="page"' : ''}>${esc(n.label)}</a>`;
  }).join('');
  return `
  <a class="skip-link" href="#content">Skip to content</a>
  <header class="site-header">
    <div class="site-header-inner">
      <a class="brand-link" href="/" aria-label="${site.name} home">${logo}<span>${site.name}</span></a>
      <nav class="site-nav" aria-label="Main">${links}</nav>
    </div>
  </header>`;
}

function footer() {
  return `
  <footer class="site-footer">
    <div class="site-footer-inner">
      <div>
        <a class="brand-link" href="/">${logo}<span>${site.name}</span></a>
        <p>Free price calculator and quote maker for pressure washing businesses. Your prices and customers stay on your device.</p>
      </div>
      <nav aria-label="Guides">
        <h2>Pricing guides</h2>
        <ul>${site.guides.map((g) => `<li><a href="${g.href}">${esc(g.label)}</a></li>`).join('')}</ul>
      </nav>
      <nav aria-label="About">
        <h2>${site.name}</h2>
        <ul>
          <li><a href="/">Price calculator</a></li>
          <li><a href="/privacy/">Privacy</a></li>${site.feedbackUrl ? `
          <li><a href="${esc(site.feedbackUrl)}" rel="noopener">Send feedback</a></li>` : ''}
        </ul>
      </nav>
    </div>
    <p class="site-footer-legal">© ${new Date(site.contentUpdated).getFullYear()} ${site.name}. Prices are starting points based on published US rates; set your own in the calculator.</p>
  </footer>`;
}

// ---------- Plugin ----------

export default function sitePlugin() {
  let root;
  return {
    name: 'quotetruck-site',
    configResolved(c) {
      root = c.root;
    },
    transformIndexHtml: {
      order: 'pre',
      handler(html, ctx) {
        const file = ctx.filename;
        const path = pagePath(root, file);
        let out = html
          .replace('<!--@head-->', headTags(html, path))
          .replace('<!--@header-->', header(path))
          .replace('<!--@footer-->', footer());
        out = expandTables(out, file);
        out = replaceTokens(out, file);
        return out;
      },
    },
    generateBundle() {
      const paths = findPages(root).map((f) => pagePath(root, f)).sort();
      const urls = paths.map((p) => `  <url><loc>${site.url}${p}</loc><lastmod>${site.contentUpdated}</lastmod></url>`).join('\n');
      this.emitFile({
        type: 'asset',
        fileName: 'sitemap.xml',
        source: `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`,
      });
      this.emitFile({ type: 'asset', fileName: 'robots.txt', source: `User-agent: *\nAllow: /\n\nSitemap: ${site.url}/sitemap.xml\n` });
    },
  };
}
