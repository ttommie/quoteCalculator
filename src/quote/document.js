/**
 * Builds the content of a quote (what the PDF and the text version show)
 * from the priced quote plus the owner's business details. Plain logic, no
 * drawing, so it can be tested.
 */
import { unitLabel } from '../ui/format.js';

export const DEFAULT_TERMS =
  'Payment is due when the work is complete. Customer provides access to an outdoor water spigot. ' +
  'Prices are based on the conditions described; if conditions on the day are different, we will discuss any change before starting.';

export const DEFAULT_VALID_DAYS = 30;
export const FIRST_QUOTE_NUMBER = 1001;
export const FOOTER_TEXT = 'Made with QuoteTruck, the free pressure washing quote maker';

/**
 * @typedef {Object} Business
 * @property {string} [businessName]
 * @property {string} [ownerName]
 * @property {string} [phone]
 * @property {string} [email]
 * @property {string} [website]
 * @property {string} [tagline]       e.g. "Licensed & insured"
 * @property {{dataUrl: string, width: number, height: number, format: 'PNG'|'JPEG'}} [logo]
 * @property {string} [terms]
 * @property {number} [nextNumber]
 */

/**
 * @typedef {Object} QuoteDetails
 * @property {string} number
 * @property {string} date            yyyy-mm-dd
 * @property {number|string} validDays
 * @property {string} [customerName]
 * @property {string} [customerContact]
 * @property {string} [customerAddress]
 * @property {string} [notes]
 */

/** Today's date as yyyy-mm-dd in local time. */
export function todayIso(now = new Date()) {
  const p = (n) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${p(now.getMonth() + 1)}-${p(now.getDate())}`;
}

/** Parse yyyy-mm-dd as a local date (new Date('2026-12-18') would be UTC). */
export function parseIsoDate(iso) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso ?? ''));
  if (!m) return null;
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  return Number.isNaN(d.getTime()) ? null : d;
}

export function addDays(date, days) {
  const d = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  d.setDate(d.getDate() + days);
  return d;
}

export const formatDate = (d) => d.toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });

/** "Q-1001" for a counter value. */
export const formatQuoteNumber = (n) => `Q-${n}`;

/** The counter value after a quote with this number has been sent. */
export function nextNumberAfter(number, current) {
  const m = /(\d+)\s*$/.exec(String(number ?? ''));
  const used = m ? Number(m[1]) + 1 : current;
  return Math.max(current ?? FIRST_QUOTE_NUMBER, used || FIRST_QUOTE_NUMBER);
}

/** Fresh quote details for a new quote. */
export function newQuoteDetails(business = {}, now = new Date()) {
  return {
    number: formatQuoteNumber(business.nextNumber ?? FIRST_QUOTE_NUMBER),
    date: todayIso(now),
    validDays: DEFAULT_VALID_DAYS,
    customerName: '',
    customerContact: '',
    customerAddress: '',
    notes: '',
  };
}

/**
 * Short description under a job, e.g. "600 sq ft · Heavy · 2 stories".
 * The base condition and single story are left out, since they add nothing.
 */
export function jobDetail(config, quoteJob, pricedJob) {
  const s = config.services.find((x) => x.id === pricedJob.serviceId);
  if (!s) return '';
  const parts = [];
  if (s.unit !== 'flat') parts.push(`${pricedJob.size.toLocaleString('en-US')} ${unitLabel(s.unit)}`);
  if (s.usesCondition !== false && quoteJob?.conditionId && quoteJob.conditionId !== config.conditions[0]?.id) {
    const c = config.conditions.find((x) => x.id === quoteJob.conditionId);
    if (c) parts.push(`${c.label} condition`);
  }
  if (s.usesStories && quoteJob?.storyId && quoteJob.storyId !== config.stories?.[0]?.id) {
    const st = config.stories.find((x) => x.id === quoteJob.storyId);
    if (st) parts.push(st.label);
  }
  return parts.join(' · ');
}

/** Add-on name for a line, without pricing hints like "(per stain)". */
export const addOnName = (label) => label.replace(/\s*\(per [^)]*\)$/, '');

const clean = (v) => String(v ?? '').trim();

/**
 * @param {Object} args
 * @param {import('../trades/types.js').TradeConfig} args.config
 * @param {import('../calculator/pricing.js').Quote} args.quote
 * @param {ReturnType<typeof import('../calculator/pricing.js').calculateQuote>} args.result
 * @param {Business} args.business
 * @param {QuoteDetails} args.details
 */
export function buildQuoteDocument({ config, quote, result, business, details }) {
  const date = parseIsoDate(details.date) ?? new Date();
  const validDays = Math.max(0, Math.floor(Number(details.validDays) || 0));

  /** @type {{label: string, detail?: string, amount: number, sub?: boolean}[]} */
  const lines = [];
  for (const j of result.jobs) {
    const qj = quote.jobs.find((x) => x.uid === j.uid);
    lines.push({ label: j.label, detail: jobDetail(config, qj, j), amount: j.base });
    for (const a of j.addOns) {
      lines.push({ label: `${addOnName(a.label)}${a.pricing === 'each' ? ` × ${a.qty}` : ''}`, amount: a.amount, sub: true });
    }
  }
  for (const l of result.customLines) lines.push({ label: l.label || 'Additional work', amount: l.amount });

  /** @type {{label: string, amount: number, kind: 'subtotal'|'minimum'|'fee'|'discount'}[]} */
  const adjustments = [];
  if (result.minimumAdjustment || result.fees.length || result.discount) {
    adjustments.push({ label: 'Subtotal', amount: result.itemsSubtotal, kind: 'subtotal' });
    if (result.minimumAdjustment) adjustments.push({ label: 'Minimum job charge', amount: result.minimumAdjustment, kind: 'minimum' });
    for (const f of result.fees) adjustments.push({ label: f.label, amount: f.amount, kind: 'fee' });
    if (result.discount) adjustments.push({ label: 'Discount', amount: -result.discount, kind: 'discount' });
  }

  const contactLines = [clean(business.ownerName), clean(business.phone), clean(business.email), clean(business.website)].filter(Boolean);

  return {
    currency: config.currency,
    business: {
      name: clean(business.businessName),
      tagline: clean(business.tagline),
      contactLines,
      phone: clean(business.phone),
      email: clean(business.email),
      logo: business.logo ?? null,
    },
    number: clean(details.number),
    date: formatDate(date),
    validUntil: validDays > 0 ? formatDate(addDays(date, validDays)) : '',
    customer: {
      name: clean(details.customerName),
      contact: clean(details.customerContact),
      address: clean(details.customerAddress),
    },
    lines,
    adjustments,
    total: result.total,
    notes: clean(details.notes),
    terms: clean(business.terms ?? DEFAULT_TERMS),
    footer: FOOTER_TEXT,
  };
}

/** Safe file name, e.g. "Quote-Q-1001-Jane-Smith.pdf". */
export function quoteFileName(doc) {
  const part = (s) => s.normalize('NFKD').replace(/[^\w\s-]/g, '').trim().replace(/\s+/g, '-');
  return ['Quote', part(doc.number), part(doc.customer.name)].filter(Boolean).join('-').slice(0, 80) + '.pdf';
}
