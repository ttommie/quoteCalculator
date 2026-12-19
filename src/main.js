import './style.css';
import trade from './trades/pressure-washing.js';
import { validateTradeConfig } from './trades/validate.js';
import { createStore } from './calculator/store.js';
import { mountApp } from './ui/app.js';

if (import.meta.env.DEV) {
  const problems = validateTradeConfig(trade);
  if (problems.length) console.error('Trade config problems:', problems);
}

const app = mountApp(document.querySelector('#app'), createStore(trade));

const pricesButton = document.querySelector('[data-open-prices]');
if (pricesButton) {
  pricesButton.hidden = false;
  pricesButton.addEventListener('click', () => app.openSettings());
}

// Links from the guides, e.g. /?job=driveway, add that job once, then tidy the address
// so a refresh doesn't add it again.
const params = new URLSearchParams(location.search);
const job = params.get('job');
if (job) {
  app.addJob(job);
  params.delete('job');
  const rest = params.toString();
  history.replaceState(null, '', location.pathname + (rest ? `?${rest}` : '') + location.hash);
}
