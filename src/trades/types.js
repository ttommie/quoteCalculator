/**
 * Trade config format.
 *
 * Every trade (pressure washing, window cleaning, lawn care...) is one file in
 * src/trades/ that exports a TradeConfig. The calculator, PDF and landing pages
 * read from it, so adding a trade means adding a file, not changing code.
 *
 * Prices are in whole currency units (e.g. dollars), not cents.
 */

/**
 * How a service is measured.
 *  - "sqft":  priced per square foot (driveway, patio, siding)
 *  - "linft": priced per linear foot (fence, gutters)
 *  - "each":  priced per item (e.g. per window, per story)
 *  - "flat":  one fixed price for the job
 * @typedef {"sqft" | "linft" | "each" | "flat"} Unit
 */

/**
 * A rate range. `typical` is the default the calculator uses; `low` and `high`
 * are shown as guidance so owners can see where their own price sits.
 * @typedef {Object} Rate
 * @property {number} low
 * @property {number} typical
 * @property {number} high
 */

/**
 * How dirty / difficult the surface is. Multiplies the service price.
 * @typedef {Object} Condition
 * @property {string} id
 * @property {string} label         e.g. "Heavy staining"
 * @property {string} [description] shown as help text
 * @property {number} multiplier    1 = no change, 1.25 = +25%
 */

/**
 * Building height. Multiplies the price of services with usesStories.
 * @typedef {Object} Story
 * @property {string} id
 * @property {string} label         e.g. "2 stories"
 * @property {number} multiplier    1.3 = +30%
 */

/**
 * An optional extra on a service (oil stain treatment, sealing...).
 * @typedef {Object} AddOn
 * @property {string} id
 * @property {string} label
 * @property {"flat" | "each" | "per-unit" | "percent"} pricing
 *   flat: fixed amount; each: amount x a quantity the owner enters (e.g. per oil stain);
 *   per-unit: amount x the service size; percent: % of the service price
 * @property {Rate} rate
 */

/**
 * One job type the owner can add to a quote.
 * @typedef {Object} Service
 * @property {string} id
 * @property {string} label           e.g. "Driveway"
 * @property {string} category        groups services in the picker, e.g. "Concrete"
 * @property {Unit} unit
 * @property {Rate} rate              price per unit (or the full price when unit is "flat")
 * @property {number} [defaultSize]   pre-filled size, e.g. 600 sq ft for a 2-car driveway
 * @property {string} [sizeHint]      help text, e.g. "A 2-car driveway is about 600 sq ft"
 * @property {boolean} [usesCondition] whether condition multipliers apply (default true)
 * @property {boolean} [usesStories]   whether story surcharges apply (house, roof, gutters)
 * @property {string[]} [addOns]      ids of add-ons offered with this service
 */

/**
 * A fee on the whole quote (travel, trip charge...).
 * @typedef {Object} Fee
 * @property {string} id
 * @property {string} label
 * @property {number} amount
 * @property {boolean} [enabledByDefault]
 */

/**
 * @typedef {Object} TradeConfig
 * @property {string} id              url-safe id, e.g. "pressure-washing"
 * @property {string} name            e.g. "Pressure Washing"
 * @property {string} currency        ISO code, e.g. "USD"
 * @property {number} minimumCharge   quote total never goes below this
 * @property {Condition[]} conditions
 * @property {Story[]} stories        building height surcharges, used by services with usesStories
 * @property {Service[]} services
 * @property {AddOn[]} addOns
 * @property {Fee[]} fees
 */

export {};
