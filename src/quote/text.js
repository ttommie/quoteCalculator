/** Plain-text version of a quote, for pasting into a text message or email. */
import { money } from '../ui/format.js';

/** @param {ReturnType<typeof import('./document.js').buildQuoteDocument>} doc */
export function quoteToText(doc) {
  const m = (n) => money(n, doc.currency);
  const out = [];

  const from = doc.business.name ? ` from ${doc.business.name}` : '';
  out.push(`Service Quote ${doc.number}${from}`.trim());
  if (doc.customer.name) out.push(`For: ${doc.customer.name}${doc.customer.address ? `, ${doc.customer.address.replace(/\s*\n\s*/g, ', ')}` : ''}`);
  out.push('');

  for (const l of doc.lines) {
    if (l.sub) out.push(`  + ${l.label}: ${m(l.amount)}`);
    // The size after a comma, not in brackets: some job names already have them.
    else out.push(`${l.label}${l.detail ? `, ${l.detail}` : ''}: ${m(l.amount)}`);
  }
  for (const a of doc.adjustments) {
    if (a.kind === 'subtotal') out.push('', `Subtotal: ${m(a.amount)}`);
    else if (a.kind === 'discount') out.push(`Discount: -${m(-a.amount)}`);
    else out.push(`${a.label}: ${m(a.amount)}`);
  }
  out.push('', `Total: ${m(doc.total)}`);

  if (doc.validUntil) out.push(`Valid until ${doc.validUntil}.`);
  if (doc.notes) out.push('', `Notes: ${doc.notes}`);

  const contact = [doc.business.phone, doc.business.email].filter(Boolean).join(' or ');
  if (contact) out.push('', `Questions? Reach me at ${contact}.`);

  return out.join('\n');
}
