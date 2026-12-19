// Phase 0 placeholder: proves the project runs and the trade config loads.
// Replaced by the real calculator in Phase 1.
import trade from './trades/pressure-washing.js';
import { validateTradeConfig } from './trades/validate.js';

const problems = validateTradeConfig(trade);
const categories = [...new Set(trade.services.map((s) => s.category))];

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

document.querySelector('#app').innerHTML = `
  <h1>${esc(trade.name)} Quote Calculator</h1>
  <p class="muted">Phase 0 placeholder. The calculator arrives in Phase 1.</p>
  <p class="${problems.length ? 'bad' : 'ok'}">
    Trade config: ${problems.length ? `${problems.length} problem(s)` : 'valid'}
    &middot; ${trade.services.length} services &middot; ${trade.addOns.length} add-ons
  </p>
  ${problems.length ? `<ul class="bad">${problems.map((p) => `<li>${esc(p)}</li>`).join('')}</ul>` : ''}
  ${categories.map((c) => `
    <h2>${esc(c)}</h2>
    <ul>${trade.services.filter((s) => s.category === c).map((s) => `<li>${esc(s.label)} <span class="muted">(${s.unit})</span></li>`).join('')}</ul>
  `).join('')}
`;
