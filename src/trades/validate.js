/**
 * Checks a trade config for mistakes (missing fields, bad rates, unknown
 * add-on ids). Returns a list of problems; an empty list means it's valid.
 * @param {import('./types.js').TradeConfig} config
 * @returns {string[]}
 */
export function validateTradeConfig(config) {
  const problems = [];
  const units = ['sqft', 'linft', 'each', 'flat'];
  const addOnPricing = ['flat', 'each', 'per-unit', 'percent'];

  const checkRate = (where, rate) => {
    if (!rate || typeof rate !== 'object') return problems.push(`${where}: missing rate`);
    for (const k of ['low', 'typical', 'high']) {
      if (typeof rate[k] !== 'number' || !Number.isFinite(rate[k]) || rate[k] < 0) {
        problems.push(`${where}: rate.${k} must be a number >= 0`);
      }
    }
    if (rate.low > rate.typical || rate.typical > rate.high) {
      problems.push(`${where}: rates must be low <= typical <= high`);
    }
  };

  const checkUniqueIds = (where, items) => {
    const seen = new Set();
    for (const item of items) {
      if (!item.id) problems.push(`${where}: item without id`);
      else if (seen.has(item.id)) problems.push(`${where}: duplicate id "${item.id}"`);
      seen.add(item.id);
    }
    return seen;
  };

  for (const k of ['id', 'name', 'currency']) {
    if (!config[k]) problems.push(`missing "${k}"`);
  }
  if (typeof config.minimumCharge !== 'number' || config.minimumCharge < 0) {
    problems.push('minimumCharge must be a number >= 0');
  }

  const conditions = config.conditions ?? [];
  const stories = config.stories ?? [];
  const services = config.services ?? [];
  const addOns = config.addOns ?? [];
  const fees = config.fees ?? [];

  checkUniqueIds('conditions', conditions);
  for (const c of conditions) {
    if (typeof c.multiplier !== 'number' || c.multiplier <= 0) {
      problems.push(`condition "${c.id}": multiplier must be > 0`);
    }
  }

  checkUniqueIds('stories', stories);
  for (const st of stories) {
    if (typeof st.multiplier !== 'number' || st.multiplier <= 0) {
      problems.push(`story "${st.id}": multiplier must be > 0`);
    }
  }
  if (stories.length === 0 && services.some((s) => s.usesStories)) {
    problems.push('services use stories but no stories are defined');
  }

  const addOnIds = checkUniqueIds('addOns', addOns);
  for (const a of addOns) {
    if (!addOnPricing.includes(a.pricing)) problems.push(`addOn "${a.id}": unknown pricing "${a.pricing}"`);
    checkRate(`addOn "${a.id}"`, a.rate);
  }

  if (services.length === 0) problems.push('no services');
  checkUniqueIds('services', services);
  for (const s of services) {
    if (!s.label) problems.push(`service "${s.id}": missing label`);
    if (!units.includes(s.unit)) problems.push(`service "${s.id}": unknown unit "${s.unit}"`);
    checkRate(`service "${s.id}"`, s.rate);
    for (const id of s.addOns ?? []) {
      if (!addOnIds.has(id)) problems.push(`service "${s.id}": unknown add-on "${id}"`);
    }
  }

  checkUniqueIds('fees', fees);
  for (const f of fees) {
    if (typeof f.amount !== 'number' || f.amount < 0) problems.push(`fee "${f.id}": amount must be >= 0`);
  }

  return problems;
}
