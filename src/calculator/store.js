/**
 * Holds the current quote and the owner's prices, and saves both in the
 * browser (localStorage) so a refresh doesn't lose anything.
 */
import { applySettings } from './pricing.js';
import { newQuoteDetails, nextNumberAfter, FIRST_QUOTE_NUMBER } from '../quote/document.js';

/** Unique id for jobs and lines. (crypto.randomUUID needs https, which a phone
 * testing over home Wi-Fi doesn't have, so use a simple counter instead.) */
let counter = 0;
export const newUid = () => `${Date.now().toString(36)}-${(counter++).toString(36)}`;

function load(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    const value = raw ? JSON.parse(raw) : null;
    return value && typeof value === 'object' ? value : fallback;
  } catch {
    return fallback;
  }
}

function save(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Storage full or blocked (private mode): keep working without saving.
  }
}

const emptyQuote = () => ({ jobs: [], customLines: [], discount: { type: 'amount', value: '' }, fees: {} });

/**
 * @param {import('../trades/types.js').TradeConfig} trade
 */
export function createStore(trade) {
  const keys = {
    quote: `nqc:${trade.id}:quote`,
    settings: `nqc:${trade.id}:settings`,
    business: 'nqc:business', // one business, shared by every trade
  };

  let settings = load(keys.settings, {});
  /** @type {import('../quote/document.js').Business} */
  let business = load(keys.business, {});
  let quote = { ...emptyQuote(), ...load(keys.quote, {}) };
  // Drop anything malformed or for services that no longer exist.
  const serviceIds = new Set(trade.services.map((s) => s.id));
  quote.jobs = (Array.isArray(quote.jobs) ? quote.jobs : []).filter((j) => j && serviceIds.has(j.serviceId) && j.uid);
  quote.customLines = (Array.isArray(quote.customLines) ? quote.customLines : []).filter((l) => l && l.uid);

  let config = applySettings(trade, settings);

  return {
    trade,
    get config() { return config; },
    get quote() { return quote; },
    get settings() { return settings; },
    get business() { return business; },

    /** Change the quote in place, then save. */
    updateQuote(fn) {
      fn(quote);
      save(keys.quote, quote);
    },

    /** Change the owner's prices in place, then save. */
    updateSettings(fn) {
      fn(settings);
      config = applySettings(trade, settings);
      save(keys.settings, settings);
    },

    resetSettings() {
      settings = {};
      config = applySettings(trade, settings);
      save(keys.settings, settings);
    },

    /** Change the business details in place, then save. Returns false if the
     * browser refused to save (e.g. the logo is too big for storage). */
    updateBusiness(fn) {
      fn(business);
      try {
        localStorage.setItem(keys.business, JSON.stringify(business));
        return true;
      } catch {
        return false;
      }
    },

    /** Quote number, customer and dates for the current quote, created on first use. */
    ensureDetails() {
      if (!quote.details) {
        quote.details = newQuoteDetails(business);
        save(keys.quote, quote);
      }
      return quote.details;
    },

    /** After a quote is downloaded or shared, move the counter past its number. */
    markQuoteSent() {
      const next = nextNumberAfter(quote.details?.number, business.nextNumber ?? FIRST_QUOTE_NUMBER);
      if (next !== business.nextNumber) this.updateBusiness((b) => { b.nextNumber = next; });
    },

    clearQuote() {
      quote = emptyQuote();
      save(keys.quote, quote);
    },

    /** A new job with the service's typical size and the base condition/story. */
    newJob(serviceId) {
      const service = config.services.find((s) => s.id === serviceId);
      return {
        uid: newUid(),
        serviceId,
        size: service?.defaultSize ?? '',
        conditionId: config.conditions[0]?.id,
        storyId: config.stories[0]?.id,
        addOns: {},
      };
    },
  };
}
