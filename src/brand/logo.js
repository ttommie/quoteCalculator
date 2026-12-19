/**
 * The QuoteTruck mark: a pressure washing rig, a pickup carrying a green water
 * tank. The windows and wheel gaps are cut out with a mask, so the mark works on
 * any background and takes the text color (currentColor) of wherever it sits.
 * Plain SVG strings so the static pages (build/site-plugin.js) and the React app
 * share one drawing.
 */
const TRUCK = (id, body) => `<defs><mask id="${id}"><rect width="40" height="30" fill="#fff"/><circle cx="9" cy="23" r="5.4" fill="#000"/><circle cx="30" cy="23" r="5.4" fill="#000"/><path d="M25.2 12h4.9l4.1 4.5h-9z" fill="#000"/></mask></defs><g mask="url(#${id})" fill="${body}"><rect x="2" y="13" width="20.2" height="9" rx="1.5"/><path d="M23.2 22V10h7.4l6.6 6.6V22z"/></g><rect x="4.5" y="6.5" width="13" height="7.5" rx="3.75" fill="#22a85f" style="fill:var(--go,#22a85f)"/><circle cx="9" cy="23" r="4" fill="${body}"/><circle cx="30" cy="23" r="4" fill="${body}"/>`;

/** Inline mark for headers and footers. `size` is its height in px. */
export const logoMark = (size = 28, cls = 'logo-mark') =>
  `<svg class="${cls}" viewBox="0 0 40 30" width="${Math.round((size * 4) / 3)}" height="${size}" aria-hidden="true">${TRUCK('qt-cut', 'currentColor')}</svg>`;

/** Browser tab icon: the truck on a dark tile. */
export const FAVICON_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" rx="8" fill="#1c1d1a"/><svg x="2" y="2.5" width="28" height="27" viewBox="0 0 40 30">${TRUCK('qt-cut-fav', '#f3f2ed')}</svg></svg>`;
