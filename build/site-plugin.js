/**
 * Vite plugin for the static pages:
 *  - <!--@head[:variant]-->, <!--@header[:landing]-->, <!--@footer[:landing]-->: shared head tags, header and footer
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
import { logoMark } from '../src/brand/logo.js';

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
  // {{host}} -> "quotetruck.pages.dev", the address without https://
  host: () => new URL(site.url).host,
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
  link: (id) => { service(id); return `/quote/?job=${id}`; },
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

/**
 * Head tags. `variant`: '' (guide, privacy and 404 pages: src/styles/guide.css),
 * 'landing' (home page: src/styles/app.css) or 'app' (the React app imports its
 * own styles).
 */
function headTags(html, path, variant = '') {
  const title = /<title>([^<]*)<\/title>/.exec(html)?.[1] ?? site.name;
  const description = /<meta name="description" content="([^"]*)"/.exec(html)?.[1] ?? '';
  const canonical = site.url + path;
  const notFound = path.endsWith('404.html');
  return `${notFound ? '' : `
    <link rel="canonical" href="${canonical}">`}
    <link rel="icon" href="/favicon.svg" type="image/svg+xml">
    <link rel="apple-touch-icon" href="/apple-touch-icon.png">
    <meta name="theme-color" content="#040910">
    <link rel="preload" href="/fonts/archivo-latin-wdth-normal.woff2" as="font" type="font/woff2" crossorigin>
    <meta property="og:type" content="website">
    <meta property="og:site_name" content="${site.name}">
    <meta property="og:title" content="${title}">
    <meta property="og:description" content="${description}">
    <meta property="og:url" content="${canonical}">
    <meta property="og:image" content="${site.url}/og-image.png">
    <meta property="og:image:width" content="1200">
    <meta property="og:image:height" content="630">
    <meta name="twitter:card" content="summary_large_image">
    <link rel="stylesheet" href="${variant === 'guide' || !variant ? '/src/styles/guide.css' : '/src/styles/app.css'}">`;
}

/**
 * Site header, the same on every page (the quote app draws a copy in App.jsx).
 * On the home page it floats over the hero (`overlay`); elsewhere it sits at
 * the top of the page. Either way it has no background of its own.
 */
function landingHeader(overlay = true, path = '/') {
  const navLink = (href, label) => {
    const current = href === path;
    return `<a href="${href}"${current ? ' aria-current="page"' : ''} class="hidden rounded-md px-3 py-2 transition-colors hover:text-white sm:inline-block ${current ? 'text-white' : 'text-clean-200'}">${label}</a>`;
  };
  return `
  <a class="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-50 focus:rounded-md focus:bg-card focus:px-3 focus:py-2" href="#content">Skip to content</a>
  <header${overlay ? ' class="absolute inset-x-0 top-0 z-20"' : ''}>
    <div class="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:h-20 sm:px-6">
      <a href="/" class="font-display flex items-center gap-2 text-xl font-bold text-clean-50" aria-label="${site.name} home">${logoMark(24, 'shrink-0')}<span>${site.name}</span></a>
      <nav aria-label="Main" class="flex items-center gap-1 text-sm">
        <a href="/"${path === '/' ? ' aria-current="page"' : ''} class="inline-flex h-10 items-center rounded-md px-2.5 transition-colors hover:text-white sm:px-3 ${path === '/' ? 'text-white' : 'text-clean-200'}">Home</a>
        ${navLink('/pressure-washing-prices/', 'Price guide')}
        ${navLink('/pressure-washing-quote-template/', 'Quote template')}
        <a href="/quote/" class="ml-1 inline-flex h-10 items-center whitespace-nowrap rounded-lg border border-go/60 bg-[#172435] px-3.5 font-semibold text-clean-100 transition-colors hover:border-go/85 hover:bg-[#213247] sm:px-4"><span class="sm:hidden">Quote</span><span class="hidden sm:inline">Start a quote</span></a>
      </nav>
    </div>
  </header>`;
}

function landingFooter() {
  const col = (title, items) => `
      <nav aria-label="${esc(title)}">
        <h2 class="mb-3 text-sm text-clean-300">${esc(title)}</h2>
        <ul class="space-y-2 text-sm">${items.map((g) => `<li><a class="text-clean-100 transition-colors hover:text-white" href="${esc(g.href)}"${g.ext ? ' rel="noopener"' : ''}>${esc(g.label)}</a></li>`).join('')}</ul>
      </nav>`;
  const about = [{ href: '/quote/', label: 'Create Quote' }, { href: '/privacy/', label: 'Privacy' }];
  if (site.feedbackUrl) about.push({ href: site.feedbackUrl, label: 'Send feedback', ext: true });
  return `
  <footer class="bg-slab text-clean-100">
    <div class="edge" aria-hidden="true"></div>
    <div class="mx-auto grid max-w-6xl gap-10 px-4 py-12 sm:grid-cols-[1.4fr_1fr_1fr] sm:px-6">
      <div>
        <a href="/" class="font-display flex items-center gap-2 text-xl font-bold text-clean-50">${logoMark(22, 'shrink-0')}<span>${site.name}</span></a>
        <p class="mt-3 max-w-xs text-sm text-clean-300">Free price calculator and quote maker for pressure washing businesses. Your prices and customers stay on your device.</p>
      </div>${col('Pricing guides', site.guides)}${col('Quote Truck', about)}
    </div>
    <p class="mx-auto max-w-6xl border-t border-white/10 px-4 py-6 text-xs text-clean-300 sm:px-6">© ${new Date(site.contentUpdated).getFullYear()} ${site.name}. Prices are starting points based on published US rates; set your own in the calculator.</p>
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
        // One look everywhere: the Blueprint theme (src/styles/app.css).
        let out = html
          .replace('<html lang="en">', '<html lang="en" class="dark theme-blueprint">')
          .replace(/<!--@head(?::(\w+))?-->/, (_, variant) => headTags(html, path, variant))
          .replace(/<!--@logo:(\d+)-->/g, (_, size) => logoMark(Number(size), 'shrink-0'))
          .replace('<!--@header:landing-->', landingHeader())
          .replace('<!--@footer:landing-->', landingFooter())
          .replace('<!--@header-->', landingHeader(false, path))
          .replace('<!--@footer-->', landingFooter());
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
