import './style.css';
import trade from './trades/pressure-washing.js';
import { validateTradeConfig } from './trades/validate.js';
import { createStore } from './calculator/store.js';
import { mountApp } from './ui/app.js';

if (import.meta.env.DEV) {
  const problems = validateTradeConfig(trade);
  if (problems.length) console.error('Trade config problems:', problems);
}

mountApp(document.querySelector('#app'), createStore(trade));
