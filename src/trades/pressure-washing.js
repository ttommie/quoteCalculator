/**
 * Pressure washing trade config (US, USD).
 *
 * Default prices approved 2026-12-18 from docs/pricing-research.md section 5,
 * with the driveway default raised to $0.30/sq ft. Rates are for normal
 * condition and a single story; owners can change all of them.
 *
 * @type {import('./types.js').TradeConfig}
 */
const r = (low, typical, high) => ({ low, typical, high });

export default {
  id: 'pressure-washing',
  name: 'Pressure Washing',
  currency: 'USD',
  minimumCharge: 175,

  conditions: [
    { id: 'light', label: 'Light', description: 'Light dirt, cleaned in the last year or two', multiplier: 1 },
    { id: 'moderate', label: 'Moderate', description: 'Noticeable buildup, some mildew or algae', multiplier: 1.15 },
    { id: 'heavy', label: 'Heavy', description: 'Heavy staining or mildew, years since cleaned', multiplier: 1.3 },
  ],

  stories: [
    { id: '1', label: '1 story', multiplier: 1 },
    { id: '2', label: '2 stories', multiplier: 1.3 },
    { id: '3', label: '3 stories', multiplier: 1.5 },
  ],

  services: [
    // Concrete & hardscape
    { id: 'driveway', label: 'Driveway', category: 'Concrete & pavers', unit: 'sqft', rate: r(0.15, 0.30, 0.40), defaultSize: 600, sizeHint: 'A 2-car driveway is about 600 sq ft', addOns: ['oil-stain', 'rust', 'seal-concrete'] },
    { id: 'sidewalk', label: 'Sidewalk / walkway', category: 'Concrete & pavers', unit: 'sqft', rate: r(0.12, 0.20, 0.35), defaultSize: 150, addOns: ['rust', 'seal-concrete'] },
    { id: 'patio', label: 'Patio (concrete)', category: 'Concrete & pavers', unit: 'sqft', rate: r(0.15, 0.25, 0.40), defaultSize: 300, addOns: ['oil-stain', 'rust', 'seal-concrete'] },
    { id: 'pavers', label: 'Pavers (patio or walkway)', category: 'Concrete & pavers', unit: 'sqft', rate: r(0.25, 0.35, 0.60), defaultSize: 300, sizeHint: 'Cleaning only; add sand + seal separately', addOns: ['oil-stain', 'seal-pavers'] },
    { id: 'pool-deck', label: 'Pool deck (concrete)', category: 'Concrete & pavers', unit: 'sqft', rate: r(0.15, 0.25, 0.40), defaultSize: 800, addOns: ['rust', 'seal-concrete'] },
    { id: 'garage-floor', label: 'Garage floor', category: 'Concrete & pavers', unit: 'sqft', rate: r(0.20, 0.35, 0.65), defaultSize: 400, sizeHint: 'A 2-car garage is about 400 sq ft', addOns: ['oil-stain', 'rust'] },

    // House
    { id: 'house-vinyl', label: 'House wash (vinyl siding)', category: 'House', unit: 'sqft', rate: r(0.10, 0.15, 0.30), defaultSize: 2000, sizeHint: "Enter the home's living area in sq ft", usesStories: true },
    { id: 'house-brick', label: 'House wash (brick)', category: 'House', unit: 'sqft', rate: r(0.12, 0.18, 0.35), defaultSize: 2000, sizeHint: "Enter the home's living area in sq ft", usesStories: true },
    { id: 'house-stucco', label: 'House wash (stucco)', category: 'House', unit: 'sqft', rate: r(0.14, 0.21, 0.40), defaultSize: 2000, sizeHint: "Enter the home's living area in sq ft", usesStories: true },

    // Decks & fences
    { id: 'deck-wood', label: 'Deck (wood)', category: 'Decks & fences', unit: 'sqft', rate: r(0.25, 0.35, 0.60), defaultSize: 400, addOns: ['seal-deck'] },
    { id: 'deck-composite', label: 'Deck (composite)', category: 'Decks & fences', unit: 'sqft', rate: r(0.20, 0.30, 0.50), defaultSize: 400 },
    { id: 'fence-wood', label: 'Fence (wood)', category: 'Decks & fences', unit: 'linft', rate: r(1.00, 1.75, 3.00), defaultSize: 150, sizeHint: 'Priced for a 6 ft fence, one side. For both sides, double the length', addOns: ['stain-fence'] },
    { id: 'fence-vinyl', label: 'Fence (vinyl)', category: 'Decks & fences', unit: 'linft', rate: r(0.75, 1.25, 2.40), defaultSize: 150, sizeHint: 'Priced for a 6 ft fence, one side. For both sides, double the length' },

    // Roof & gutters
    { id: 'roof', label: 'Roof soft wash (asphalt shingle)', category: 'Roof & gutters', unit: 'sqft', rate: r(0.25, 0.35, 0.75), defaultSize: 2000, sizeHint: 'Roof area, not living area', usesStories: true },
    { id: 'gutters', label: 'Gutter brightening (outside)', category: 'Roof & gutters', unit: 'linft', rate: r(0.75, 1.25, 2.00), defaultSize: 150, usesStories: true },
  ],

  addOns: [
    { id: 'oil-stain', label: 'Oil stain treatment (per stain)', pricing: 'each', rate: r(25, 40, 75) },
    { id: 'rust', label: 'Rust stain removal', pricing: 'flat', rate: r(50, 75, 200) },
    { id: 'seal-concrete', label: 'Concrete sealing', pricing: 'per-unit', rate: r(0.50, 0.75, 1.50) },
    { id: 'seal-pavers', label: 'Paver sand + seal', pricing: 'per-unit', rate: r(0.60, 1.00, 2.00) },
    { id: 'seal-deck', label: 'Deck stain / seal', pricing: 'per-unit', rate: r(1.00, 1.50, 3.50) },
    { id: 'stain-fence', label: 'Fence stain / seal', pricing: 'per-unit', rate: r(6.00, 9.00, 15.00) },
  ],

  fees: [
    { id: 'travel', label: 'Travel fee', amount: 25, enabledByDefault: false },
  ],
};
