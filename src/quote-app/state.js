/**
 * React glue around the existing store (src/calculator/store.js), which already
 * prices, saves and loads the quote. Components read `store` directly and call
 * `act()` to change it, which re-renders and re-prices.
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useReducer, useState } from 'react';
import { calculateQuote } from '@/calculator/pricing.js';

export const QuoteContext = createContext(null);

export function useQuoteState(store) {
  const [version, bump] = useReducer((x) => x + 1, 0);
  const act = useCallback((fn) => {
    fn(store);
    bump();
  }, [store]);
  const result = useMemo(() => calculateQuote(store.config, store.quote), [store, version]);
  return { store, act, result, version };
}

/** { store, act, result, version } */
export const useQuote = () => useContext(QuoteContext);

export const STEPS = [
  { id: 'jobs', label: 'Jobs' },
  { id: 'customer', label: 'Customer' },
  { id: 'review', label: 'Review' },
  { id: 'send', label: 'Send' },
];

const stepFromHash = () => {
  const id = location.hash.slice(1);
  return STEPS.some((s) => s.id === id) ? id : 'jobs';
};

/** The current step lives in the address (#customer), so the phone's back button goes back a step. */
export function useStep() {
  const [step, setStep] = useState(stepFromHash);
  useEffect(() => {
    const onHash = () => setStep(stepFromHash());
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);
  const go = useCallback((id, { replace = false } = {}) => {
    const url = id === 'jobs' ? location.pathname + location.search : `#${id}`;
    if (replace) history.replaceState(null, '', url);
    else history.pushState(null, '', url);
    setStep(id);
    window.scrollTo({ top: 0 });
  }, []);
  return [step, go];
}

/** "House wash (vinyl siding)" -> { main: "House wash", sub: "vinyl siding" } */
export function splitLabel(label) {
  const m = /^(.*?)\s*\(([^)]*)\)\s*$/.exec(label);
  return m ? { main: m[1], sub: m[2] } : { main: label, sub: '' };
}
