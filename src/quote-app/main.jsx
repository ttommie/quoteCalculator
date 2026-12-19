import '@/styles/app.css';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import trade from '@/trades/pressure-washing.js';
import { validateTradeConfig } from '@/trades/validate.js';
import { createStore } from '@/calculator/store.js';
import App from './App.jsx';

if (import.meta.env.DEV) {
  const problems = validateTradeConfig(trade);
  if (problems.length) console.error('Trade config problems:', problems);
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App store={createStore(trade)} />
  </StrictMode>,
);
