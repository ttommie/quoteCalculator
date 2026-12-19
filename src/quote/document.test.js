import { describe, it, expect } from 'vitest';
import trade from '../trades/pressure-washing.js';
import { applySettings, calculateQuote } from '../calculator/pricing.js';
import {
  buildQuoteDocument, newQuoteDetails, nextNumberAfter, parseIsoDate, addDays, todayIso, quoteFileName,
  jobDetail, DEFAULT_TERMS,
} from './document.js';
import { quoteToText } from './text.js';

const config = applySettings(trade);

const quote = {
  jobs: [
    { uid: 'a', serviceId: 'driveway', size: '600', conditionId: 'heavy', storyId: '1', addOns: { 'oil-stain': { on: true, qty: 2 } } },
    { uid: 'b', serviceId: 'house-vinyl', size: '2,000', conditionId: 'light', storyId: '2', addOns: {} },
  ],
  customLines: [{ uid: 'c', label: 'Clean mailbox', amount: '20' }],
  discount: { type: 'amount', value: '50' },
  fees: { travel: true },
};
const result = calculateQuote(config, quote);
const business = { businessName: 'Bright Clean Exteriors', ownerName: 'Sam Lee', phone: '(555) 123-4567', email: 'sam@example.com', nextNumber: 1007 };
const details = { number: 'Q-1007', date: '2026-12-18', validDays: 30, customerName: 'Jane Doe', customerContact: 'jane@example.com', customerAddress: '12 Oak St\nSpringfield', notes: 'Gate code 1234' };

describe('dates and numbers', () => {
  it('parses dates as local dates', () => {
    const d = parseIsoDate('2026-12-18');
    expect([d.getFullYear(), d.getMonth(), d.getDate()]).toEqual([2026, 11, 18]);
    expect(parseIsoDate('nope')).toBeNull();
  });
  it('adds days across month and year ends', () => {
    const d = addDays(parseIsoDate('2026-12-18'), 30);
    expect(todayIso(d)).toBe('2027-01-17');
  });
  it('new quotes use the next number and today', () => {
    const d = newQuoteDetails({ nextNumber: 1042 }, new Date(2026, 11, 18));
    expect(d.number).toBe('Q-1042');
    expect(d.date).toBe('2026-12-18');
    expect(d.validDays).toBe(30);
    expect(newQuoteDetails({}).number).toBe('Q-1001');
  });
  it('counter moves past the number that was used', () => {
    expect(nextNumberAfter('Q-1001', 1001)).toBe(1002);
    expect(nextNumberAfter('Q-1500', 1001)).toBe(1501); // owner typed a higher number
    expect(nextNumberAfter('Q-900', 1001)).toBe(1001); // never goes backwards
    expect(nextNumberAfter('Smith job', 1001)).toBe(1001); // no number in it
  });
});

describe('quote document', () => {
  const doc = buildQuoteDocument({ config, quote, result, business, details });

  it('has business, customer and dates', () => {
    expect(doc.business.name).toBe('Bright Clean Exteriors');
    expect(doc.business.contactLines).toEqual(['Sam Lee', '(555) 123-4567', 'sam@example.com']);
    expect(doc.customer).toEqual({ name: 'Jane Doe', contact: 'jane@example.com', address: '12 Oak St\nSpringfield' });
    expect(doc.date).toBe('December 18, 2026');
    expect(doc.validUntil).toBe('January 17, 2027');
  });

  it('lines match the calculator', () => {
    expect(doc.lines).toEqual([
      { label: 'Driveway', detail: '600 sq ft · Heavy condition', amount: 234 },
      { label: 'Oil stain treatment × 2', amount: 80, sub: true },
      { label: 'House wash (vinyl siding)', detail: '2,000 sq ft · 2 stories', amount: 390 },
      { label: 'Clean mailbox', amount: 20 },
    ]);
    expect(doc.adjustments).toEqual([
      { label: 'Subtotal', amount: 724, kind: 'subtotal' },
      { label: 'Travel fee', amount: 25, kind: 'fee' },
      { label: 'Discount', amount: -50, kind: 'discount' },
    ]);
    expect(doc.total).toBe(result.total);
    expect(doc.total).toBe(699);
  });

  it('uses default terms until the owner writes their own', () => {
    expect(doc.terms).toBe(DEFAULT_TERMS);
    expect(buildQuoteDocument({ config, quote, result, business: { ...business, terms: 'Cash only.' }, details }).terms).toBe('Cash only.');
  });

  it('shows the minimum charge on small jobs', () => {
    const small = { jobs: [{ uid: 's', serviceId: 'sidewalk', size: 150, conditionId: 'light' }] };
    const d = buildQuoteDocument({ config, quote: small, result: calculateQuote(config, small), business, details });
    expect(d.adjustments).toContainEqual({ label: 'Minimum job charge', amount: 145, kind: 'minimum' });
    expect(d.total).toBe(175);
  });

  it('no valid-until date when valid days is 0 or empty', () => {
    expect(buildQuoteDocument({ config, quote, result, business, details: { ...details, validDays: '' } }).validUntil).toBe('');
  });

  it('job detail leaves out the base condition and single story', () => {
    const r = calculateQuote(config, { jobs: [quote.jobs[1]] });
    expect(jobDetail(config, { ...quote.jobs[1], storyId: '1' }, r.jobs[0])).toBe('2,000 sq ft');
  });

  it('makes a safe file name', () => {
    expect(quoteFileName(doc)).toBe('Quote-Q-1007-Jane-Doe.pdf');
    expect(quoteFileName({ number: 'Q/1', customer: { name: 'José <b>' } })).toBe('Quote-Q1-Jose-b.pdf');
  });
});

describe('text version', () => {
  it('reads like a text message', () => {
    const doc = buildQuoteDocument({ config, quote, result, business, details });
    expect(quoteToText(doc)).toBe([
      'Service Quote Q-1007 from Bright Clean Exteriors',
      'For: Jane Doe, 12 Oak St, Springfield',
      '',
      'Driveway, 600 sq ft · Heavy condition: $234',
      '  + Oil stain treatment × 2: $80',
      'House wash (vinyl siding), 2,000 sq ft · 2 stories: $390',
      'Clean mailbox: $20',
      '',
      'Subtotal: $724',
      'Travel fee: $25',
      'Discount: -$50',
      '',
      'Total: $699',
      'Valid until January 17, 2027.',
      '',
      'Notes: Gate code 1234',
      '',
      'Questions? Reach me at (555) 123-4567 or sam@example.com.',
    ].join('\n'));
  });
});
