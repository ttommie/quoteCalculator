/** Small display helpers shared by the UI. */

const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
/** Escape text for safe use in HTML (content and attributes). */
export const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ESC[c]);

const formatters = new Map();
function formatter(currency, digits) {
  const key = `${currency}:${digits}`;
  if (!formatters.has(key)) {
    formatters.set(key, new Intl.NumberFormat('en-US', {
      style: 'currency', currency, minimumFractionDigits: digits, maximumFractionDigits: digits,
    }));
  }
  return formatters.get(key);
}

/** Whole-dollar money, e.g. "$1,250". */
export const money = (n, currency = 'USD') => formatter(currency, 0).format(n);

/** A rate, with cents only when it has them, e.g. "$0.30", "$40". */
export const rateMoney = (n, currency = 'USD') => formatter(currency, Number.isInteger(n) ? 0 : 2).format(n);

export const UNIT_LABELS = { sqft: 'sq ft', linft: 'ft', each: 'each', flat: '' };
export const unitLabel = (unit) => UNIT_LABELS[unit] ?? unit;

/** "$0.30 / sq ft", "$250" */
export function serviceRateLabel(service, currency) {
  const r = rateMoney(service.rate.typical, currency);
  return service.unit === 'flat' ? r : `${r} / ${unitLabel(service.unit)}`;
}

/** How an add-on is priced, given the job it's on. */
export function addOnRateLabel(addOn, service, currency) {
  const r = rateMoney(addOn.rate.typical, currency);
  switch (addOn.pricing) {
    case 'each': return `${r} each`;
    case 'per-unit': return `${r} / ${unitLabel(service.unit)}`;
    case 'percent': return `${addOn.rate.typical}%`;
    default: return r;
  }
}

/** Multiplier -> "+15%" style text. */
export const surchargeLabel = (m) => {
  const pct = Math.round((m - 1) * 1000) / 10;
  return pct === 0 ? 'no extra' : `${pct > 0 ? '+' : ''}${pct}%`;
};

/** Group items by a key, keeping first-seen order. */
export function groupBy(items, keyFn) {
  const groups = new Map();
  for (const item of items) {
    const k = keyFn(item);
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k).push(item);
  }
  return groups;
}

/** Plain number for an input box, without trailing float noise. */
export const inputNumber = (n) => (Number.isFinite(n) ? String(Math.round(n * 10000) / 10000) : '');
