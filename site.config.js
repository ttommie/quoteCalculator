/**
 * Site-wide settings used by the build (titles, links, sitemap).
 */
export default {
  name: 'QuoteTruck',
  /** Live address, used for canonical links, the sitemap and link previews.
   * Placeholder until the site is deployed in Phase 4. */
  url: 'https://quotetruck.pages.dev',
  /** Feedback form (e.g. a free Tally form). Leave empty to hide the links. */
  feedbackUrl: '',
  /** Year shown in page titles; update once a year. */
  year: 2027,
  /** When the guide content was last reviewed (yyyy-mm-dd). */
  contentUpdated: '2026-12-18',
  /** Navigation shown in the header, in order. */
  nav: [
    { href: '/', label: 'Calculator' },
    { href: '/pressure-washing-prices/', label: 'Pricing guide' },
    { href: '/pressure-washing-quote-template/', label: 'Quote template' },
  ],
  /** Guide links shown in the footer and on the home page. */
  guides: [
    { href: '/pressure-washing-prices/', label: 'How much to charge for pressure washing' },
    { href: '/driveway-cleaning-price/', label: 'Driveway cleaning prices' },
    { href: '/house-washing-price/', label: 'House washing prices' },
    { href: '/roof-gutter-cleaning-price/', label: 'Roof and gutter cleaning prices' },
    { href: '/deck-fence-cleaning-price/', label: 'Deck and fence cleaning prices' },
    { href: '/pressure-washing-quote-template/', label: 'Pressure washing quote template' },
  ],
};
