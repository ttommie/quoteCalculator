/**
 * A number that counts from its last value to a new one, easing out, so a
 * changing total visibly ticks up (or down). The first value shows at once,
 * and people who ask for reduced motion get the new value straight away.
 *
 * Pass a key to remember the last value shown across remounts: the total bar
 * is unmounted while the job picker is open, and should count on from where
 * it was when it comes back.
 */
import { useEffect, useRef, useState } from 'react';

const ease = (t) => 1 - (1 - t) ** 3;
const remembered = new Map();

export function useCountUp(value, key, ms = 600) {
  const initial = key != null && remembered.has(key) ? remembered.get(key) : value;
  const [shown, setShown] = useState(initial);
  const from = useRef(initial);
  const frame = useRef(0);

  useEffect(() => {
    const start = from.current;
    if (key != null) remembered.set(key, value);
    if (start === value) return undefined;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      from.current = value;
      setShown(value);
      return undefined;
    }
    // The clock starts on the first frame, so a busy moment (a sheet closing)
    // delays the count rather than skipping it.
    let t0 = null;
    const tick = (now) => {
      t0 ??= now;
      const t = Math.min(1, (now - t0) / ms);
      const v = t === 1 ? value : start + (value - start) * ease(t);
      from.current = v; // a change mid-count carries on from where it is
      setShown(v);
      if (t < 1) frame.current = requestAnimationFrame(tick);
    };
    frame.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame.current);
  }, [value, key, ms]);

  return shown;
}
