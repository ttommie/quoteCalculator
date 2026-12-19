import { describe, it, expect } from 'vitest';
import trade from '../trades/pressure-washing.js';
import { validateTradeConfig } from '../trades/validate.js';
import { applySettings, calculateQuote, toAmount, roundDollar } from './pricing.js';

const config = applySettings(trade);
const job = (serviceId, extra = {}) => ({ uid: serviceId, serviceId, size: 0, conditionId: 'light', storyId: '1', addOns: {}, ...extra });
const quote = (jobs, extra = {}) => calculateQuote(config, { jobs, ...extra });

describe('trade config', () => {
  it('pressure washing config is valid', () => {
    expect(validateTradeConfig(trade)).toEqual([]);
  });
});

describe('input parsing', () => {
  it('reads sizes the way people type them', () => {
    expect(toAmount('1,200')).toBe(1200);
    expect(toAmount(' 600 ')).toBe(600);
    expect(toAmount('$40')).toBe(40);
    expect(toAmount('')).toBe(0);
    expect(toAmount('abc')).toBe(0);
    expect(toAmount(-5)).toBe(0);
  });
  it('rounds to whole dollars', () => {
    expect(roundDollar(262.5)).toBe(263);
    expect(roundDollar(NaN)).toBe(0);
  });
});

describe('job price', () => {
  it('is size x rate', () => {
    const r = quote([job('driveway', { size: 600 })]);
    expect(r.jobs[0].base).toBe(180); // 600 x $0.30
  });
  it('applies condition', () => {
    expect(quote([job('driveway', { size: 600, conditionId: 'moderate' })]).jobs[0].base).toBe(207); // x1.15
    expect(quote([job('driveway', { size: 600, conditionId: 'heavy' })]).jobs[0].base).toBe(234); // x1.30
  });
  it('applies stories only to services that use them', () => {
    expect(quote([job('house-vinyl', { size: 2000, storyId: '2' })]).jobs[0].base).toBe(390); // 300 x1.3
    expect(quote([job('house-vinyl', { size: 2000, storyId: '3' })]).jobs[0].base).toBe(450); // 300 x1.5
    expect(quote([job('driveway', { size: 600, storyId: '2' })]).jobs[0].base).toBe(180); // unchanged
  });
  it('stacks condition and stories', () => {
    expect(quote([job('house-vinyl', { size: 2000, storyId: '2', conditionId: 'heavy' })]).jobs[0].base).toBe(507); // 300 x1.3 x1.3
  });
  it('rounds each line to the dollar', () => {
    expect(quote([job('fence-wood', { size: 150 })]).jobs[0].base).toBe(263); // 262.50
  });
  it('treats an empty size as 0', () => {
    expect(quote([job('driveway', { size: '' })]).jobs[0].base).toBe(0);
  });
  it('skips jobs whose service no longer exists', () => {
    expect(quote([job('nope', { size: 100 })]).jobs).toEqual([]);
  });
});

describe('add-ons', () => {
  it('per-stain add-on uses the count', () => {
    const r = quote([job('driveway', { size: 600, addOns: { 'oil-stain': { on: true, qty: 2 } } })]);
    expect(r.jobs[0].addOns[0]).toMatchObject({ id: 'oil-stain', qty: 2, amount: 80 });
    expect(r.jobs[0].total).toBe(260);
  });
  it('flat add-on is a fixed price', () => {
    const r = quote([job('driveway', { size: 600, addOns: { rust: { on: true } } })]);
    expect(r.jobs[0].addOns[0].amount).toBe(75);
  });
  it('per-sq-ft add-on uses the job size and ignores condition and stories', () => {
    const r = quote([job('driveway', { size: 600, conditionId: 'heavy', addOns: { 'seal-concrete': { on: true } } })]);
    expect(r.jobs[0].addOns[0].amount).toBe(450); // 600 x $0.75, no heavy surcharge
  });
  it('ignores add-ons that are switched off or not offered for the job', () => {
    const r = quote([job('driveway', { size: 600, addOns: { rust: { on: false }, 'seal-deck': { on: true } } })]);
    expect(r.jobs[0].addOns).toEqual([]);
  });
});

describe('minimum charge', () => {
  it('raises a small quote to the minimum', () => {
    const r = quote([job('sidewalk', { size: 150 })]); // $30
    expect(r.minimumAdjustment).toBe(145);
    expect(r.total).toBe(175);
  });
  it('does not apply when the quote is over the minimum', () => {
    const r = quote([job('driveway', { size: 600 })]);
    expect(r.minimumAdjustment).toBe(0);
    expect(r.total).toBe(180);
  });
  it('is not charged on an empty quote', () => {
    expect(quote([]).total).toBe(0);
  });
  it('counts custom lines toward the minimum', () => {
    const r = quote([job('sidewalk', { size: 150 })], { customLines: [{ uid: 'c', label: 'Mailbox', amount: '150' }] });
    expect(r.minimumAdjustment).toBe(0);
    expect(r.total).toBe(180);
  });
});

describe('fees and discount', () => {
  it('travel fee is off by default and added after the minimum', () => {
    expect(quote([job('sidewalk', { size: 150 })]).total).toBe(175);
    expect(quote([job('sidewalk', { size: 150 })], { fees: { travel: true } }).total).toBe(200);
  });
  it('dollar discount', () => {
    const r = quote([job('driveway', { size: 600 })], { discount: { type: 'amount', value: '30' } });
    expect(r.discount).toBe(30);
    expect(r.total).toBe(150);
  });
  it('percent discount applies to the work, not the travel fee', () => {
    const r = quote([job('driveway', { size: 1000 })], { fees: { travel: true }, discount: { type: 'percent', value: 10 } });
    expect(r.discount).toBe(30); // 10% of $300
    expect(r.total).toBe(295); // 300 + 25 - 30
  });
  it('discount never takes the total below zero', () => {
    const r = quote([job('driveway', { size: 600 })], { discount: { type: 'amount', value: 9999 } });
    expect(r.total).toBe(0);
  });
});

describe('owner prices', () => {
  it('overrides rates, minimum, surcharges and fees', () => {
    const mine = applySettings(trade, {
      services: { driveway: 0.4 },
      addOns: { 'oil-stain': 50 },
      minimumCharge: 200,
      conditions: { heavy: 1.5 },
      fees: { travel: 40 },
    });
    const r = calculateQuote(mine, {
      jobs: [job('driveway', { size: 600, conditionId: 'heavy', addOns: { 'oil-stain': { on: true, qty: 1 } } })],
      fees: { travel: true },
    });
    expect(r.jobs[0].base).toBe(360); // 600 x 0.40 x 1.5
    expect(r.jobs[0].addOns[0].amount).toBe(50);
    expect(r.total).toBe(450); // 360 + 50 + 40
    expect(mine.minimumCharge).toBe(200);
  });
  it('ignores invalid overrides', () => {
    const mine = applySettings(trade, { services: { driveway: -1 }, minimumCharge: NaN });
    expect(mine.services.find((s) => s.id === 'driveway').rate.typical).toBe(0.3);
    expect(mine.minimumCharge).toBe(175);
  });
});
