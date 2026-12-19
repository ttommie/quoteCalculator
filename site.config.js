/**
 * Site-wide settings used by the build (titles, links, sitemap).
 */
export default {
  name: 'QuoteTruck',
  /** Live address, used for canonical links, the sitemap and link previews.
   * Placeholder until the site is deployed in Phase 4. */
  // The deploy sets SITE_URL (for example the GitHub Pages address).
  url: (globalThis.process?.env?.SITE_URL || 'https://quotetruck.pages.dev').replace(/\/$/, ''),
  /** Feedback form (e.g. a free Tally form). Leave empty to hide the links. */
  feedbackUrl: '',
  /** Year shown in page titles; update once a year. */
  year: 2027,
  /** When the guide content was last reviewed (yyyy-mm-dd). */
  contentUpdated: '2026-12-18',
  /** Guide links shown in the footer and on the home page. */
  guides: [
    { href: '/pressure-washing-prices/', label: 'Pressure washing pricing guide' },
    { href: '/driveway-cleaning-price/', label: 'Driveway cleaning prices' },
    { href: '/house-washing-price/', label: 'House washing prices' },
    { href: '/roof-gutter-cleaning-price/', label: 'Roof and gutter cleaning prices' },
    { href: '/deck-fence-cleaning-price/', label: 'Deck and fence cleaning prices' },
    { href: '/pressure-washing-quote-template/', label: 'Pressure washing quote template' },
  ],
};
