/**
 * Pricing math. Pure functions only (no DOM, no storage) so it can be tested.
 *
 * Rules (approved in the Phase 1 plan):
 *  - Job price = size x rate x condition multiplier x story multiplier
 *  - Add-ons are priced on their own; condition and stories don't change them
 *  - If jobs + add-ons + custom lines are under the minimum, a line raises them to it
 *  - Then fees (travel) are added and the discount is subtracted
 *  - Every line is rounded to the nearest whole dollar
 */

/** @typedef {import('../trades/types.js').TradeConfig} TradeConfig */

/**
 * Owner's own prices, layered over the trade defaults. Every field is optional;
 * anything missing falls back to the default.
 * @typedef {Object} PriceSettings
 * @property {number} [minimumCharge]
 * @property {Record<string, number>} [services]    service id -> rate per unit
 * @property {Record<string, number>} [addOns]      add-on id -> rate
 * @property {Record<string, number>} [conditions]  condition id -> multiplier
 * @property {Record<string, number>} [stories]     story id -> multiplier
 * @property {Record<string, number>} [fees]        fee id -> amount
 */

/**
 * @typedef {Object} QuoteJob
 * @property {string} uid
 * @property {string} serviceId
 * @property {number|string} size
 * @property {string} [conditionId]
 * @property {string} [storyId]
 * @property {Record<string, {on: boolean, qty?: number}>} [addOns]
 */

/**
 * @typedef {Object} Quote
 * @property {QuoteJob[]} jobs
 * @property {{uid: string, label: string, amount: number|string}[]} [customLines]
 * @property {{type: 'amount'|'percent', value: number|string}} [discount]
 * @property {Record<string, boolean>} [fees]   fee id -> on/off (missing = fee's default)
 */

/** Round to the nearest whole dollar. Bad input counts as 0. */
export function roundDollar(n) {
  return Number.isFinite(n) ? Math.round(n) : 0;
}

/** Parse user input ("1,200", " 600 ", 600) into a number >= 0; anything else is 0. */
export function toAmount(v) {
  const n = typeof v === 'number' ? v : parseFloat(String(v ?? '').replace(/[,$\s]/g, ''));
  return Number.isFinite(n) && n > 0 ? n : 0;
}

const isValid = (v) => typeof v === 'number' && Number.isFinite(v) && v >= 0;
const pick = (override, fallback) => (isValid(override) ? override : fallback);

/**
 * Apply the owner's prices to a trade config. The returned config has the
 * owner's rate in `rate.typical`; low/high stay as the research guidance.
 * @param {TradeConfig} trade
 * @param {PriceSettings} [s]
 * @returns {TradeConfig}
 */
export function applySettings(trade, s = {}) {
  return {
    ...trade,
    minimumCharge: pick(s.minimumCharge, trade.minimumCharge),
    conditions: trade.conditions.map((c) => ({ ...c, multiplier: pick(s.conditions?.[c.id], c.multiplier) })),
    stories: (trade.stories ?? []).map((st) => ({ ...st, multiplier: pick(s.stories?.[st.id], st.multiplier) })),
    services: trade.services.map((sv) => ({ ...sv, rate: { ...sv.rate, typical: pick(s.services?.[sv.id], sv.rate.typical) } })),
    addOns: trade.addOns.map((a) => ({ ...a, rate: { ...a.rate, typical: pick(s.addOns?.[a.id], a.rate.typical) } })),
    fees: trade.fees.map((f) => ({ ...f, amount: pick(s.fees?.[f.id], f.amount) })),
  };
}

/**
 * Price a whole quote.
 * @param {TradeConfig} config  a config with the owner's prices applied
 * @param {Quote} quote
 */
export function calculateQuote(config, quote) {
  const services = new Map(config.services.map((s) => [s.id, s]));
  const addOnDefs = new Map(config.addOns.map((a) => [a.id, a]));
  const conditions = new Map(config.conditions.map((c) => [c.id, c]));
  const stories = new Map((config.stories ?? []).map((st) => [st.id, st]));

  const jobs = [];
  for (const job of quote.jobs ?? []) {
    const service = services.get(job.serviceId);
    if (!service) continue;

    const size = service.unit === 'flat' ? 1 : toAmount(job.size);
    const conditionMult = service.usesCondition === false ? 1 : (conditions.get(job.conditionId)?.multiplier ?? 1);
    const storyMult = service.usesStories ? (stories.get(job.storyId)?.multiplier ?? 1) : 1;
    const base = roundDollar(size * service.rate.typical * conditionMult * storyMult);

    const addOns = [];
    for (const id of service.addOns ?? []) {
      const selected = job.addOns?.[id];
      const def = addOnDefs.get(id);
      if (!selected?.on || !def) continue;

      const rate = def.rate.typical;
      let qty = 1;
      let amount;
      switch (def.pricing) {
        case 'each':
          qty = Math.max(1, Math.floor(toAmount(selected.qty ?? 1)));
          amount = qty * rate;
          break;
        case 'per-unit':
          amount = size * rate;
          break;
        case 'percent':
          amount = (base * rate) / 100;
          break;
        default: // flat
          amount = rate;
      }
      addOns.push({ id, label: def.label, pricing: def.pricing, qty, amount: roundDollar(amount) });
    }

    const total = base + addOns.reduce((sum, a) => sum + a.amount, 0);
    jobs.push({ uid: job.uid, serviceId: service.id, label: service.label, unit: service.unit, size, base, addOns, total });
  }

  const customLines = (quote.customLines ?? [])
    .map((l) => ({ uid: l.uid, label: String(l.label ?? '').trim(), amount: roundDollar(toAmount(l.amount)) }))
    .filter((l) => l.amount > 0);

  const itemsSubtotal =
    jobs.reduce((sum, j) => sum + j.total, 0) + customLines.reduce((sum, l) => sum + l.amount, 0);

  const minimumCharge = roundDollar(config.minimumCharge);
  const minimumAdjustment = itemsSubtotal > 0 && itemsSubtotal < minimumCharge ? minimumCharge - itemsSubtotal : 0;
  const workTotal = itemsSubtotal + minimumAdjustment;

  const fees = config.fees
    .filter((f) => quote.fees?.[f.id] ?? f.enabledByDefault ?? false)
    .map((f) => ({ id: f.id, label: f.label, amount: roundDollar(f.amount) }))
    .filter((f) => f.amount > 0);
  const feesTotal = fees.reduce((sum, f) => sum + f.amount, 0);

  // Discount applies to the work, not to fees.
  let discount = 0;
  const d = quote.discount;
  if (d && workTotal > 0) {
    const value = toAmount(d.value);
    discount = d.type === 'percent'
      ? roundDollar((workTotal * Math.min(value, 100)) / 100)
      : Math.min(roundDollar(value), workTotal);
  }

  const total = Math.max(0, workTotal + feesTotal - discount);

  return { jobs, customLines, itemsSubtotal, minimumCharge, minimumAdjustment, fees, feesTotal, discount, total };
}
