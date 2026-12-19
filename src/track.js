/**
 * Counts quote actions (download / share / copy / email / text) so we know the tool is used.
 * Sends only the action name: no prices, names or anything typed in.
 * The counter lives in functions/api/event.js and runs on Cloudflare.
 */
const ACTIONS = new Set(['download', 'share', 'copy', 'email', 'text']);

export function track(action) {
  if (import.meta.env.DEV || !ACTIONS.has(action)) return;
  try {
    navigator.sendBeacon?.(`${import.meta.env.BASE_URL}api/event`, JSON.stringify({ action }));
  } catch {
    // Counting must never get in the way of sending a quote.
  }
}
