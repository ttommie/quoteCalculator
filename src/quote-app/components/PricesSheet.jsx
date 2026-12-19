/**
 * "My prices": the owner's own rates, minimum and surcharges, in a side panel
 * with search. (The travel fee is set on the Customer step, under the address.) Saves as you type; an empty box means the default.
 */
import { useState } from 'react';
import { Search } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { rateMoney, unitLabel, groupBy, inputNumber } from '@/ui/format.js';
import { useQuote } from '../state.js';
import { NumberBox } from './bits.jsx';

const toShown = (v, scale) => {
  if (scale === 'percent') return inputNumber(Math.round((v - 1) * 1000) / 10);
  return Number.isInteger(v) ? String(v) : v.toFixed(2); // "0.30", not "0.3"
};

export function PricesSheet({ open, onOpenChange }) {
  const { store, act } = useQuote();
  const trade = store.trade;
  const cur = trade.currency;
  const [query, setQuery] = useState('');
  const [drafts, setDrafts] = useState({}); // what's typed, so "0." isn't rewritten mid-typing
  const [confirmReset, setConfirmReset] = useState(false);
  const range = (r) => `${rateMoney(r.low, cur)}–${rateMoney(r.high, cur)}`;

  const addOnUnit = (a) => {
    if (a.pricing === 'each') return 'each';
    if (a.pricing !== 'per-unit') return '';
    const host = trade.services.find((s) => s.addOns?.includes(a.id));
    return host ? unitLabel(host.unit) : '';
  };

  const sections = [
    {
      title: 'Minimum charge',
      rows: [
        { kind: 'minimumCharge', label: 'Minimum job charge', def: trade.minimumCharge },
      ],
    },
    {
      title: 'Surcharges',
      rows: [
        ...trade.conditions.slice(1).map((c) => ({ kind: 'conditions', id: c.id, label: `${c.label} condition`, def: c.multiplier, scale: 'percent' })),
        ...(trade.stories ?? []).slice(1).map((s) => ({ kind: 'stories', id: s.id, label: s.label, def: s.multiplier, scale: 'percent' })),
      ],
    },
    ...[...groupBy(trade.services, (s) => s.category)].map(([category, services]) => ({
      title: category,
      rows: services.map((s) => ({ kind: 'services', id: s.id, label: s.label, def: s.rate.typical, unit: unitLabel(s.unit), range: range(s.rate) })),
    })),
    {
      title: 'Add-ons',
      rows: trade.addOns.map((a) => ({ kind: 'addOns', id: a.id, label: a.label.replace(/ \(per stain\)$/, ''), def: a.rate.typical, unit: addOnUnit(a), range: range(a.rate) })),
    },
  ];

  const q = query.trim().toLowerCase();
  const visible = sections
    .map((sec) => ({ ...sec, rows: q ? sec.rows.filter((r) => r.label.toLowerCase().includes(q) || sec.title.toLowerCase().includes(q)) : sec.rows }))
    .filter((sec) => sec.rows.length);

  const keyOf = (r) => `${r.kind}:${r.id ?? ''}`;
  const stored = (r) => (r.kind === 'minimumCharge' ? store.settings.minimumCharge : store.settings[r.kind]?.[r.id]);

  function onEdit(r, text) {
    setDrafts((d) => ({ ...d, [keyOf(r)]: text }));
    const raw = text.replace(/[,$%+\s]/g, '');
    const n = raw === '' ? NaN : parseFloat(raw);
    const valid = Number.isFinite(n) && n >= 0;
    act((st) => st.updateSettings((s) => {
      const value = valid ? (r.scale === 'percent' ? 1 + n / 100 : n) : undefined;
      if (r.kind === 'minimumCharge') {
        if (value === undefined) delete s.minimumCharge;
        else s.minimumCharge = value;
      } else {
        s[r.kind] ??= {};
        if (value === undefined) delete s[r.kind][r.id];
        else s[r.kind][r.id] = value;
      }
    }));
  }

  function reset() {
    if (!confirmReset) { setConfirmReset(true); return; }
    act((st) => st.resetSettings());
    setDrafts({});
    setConfirmReset(false);
  }

  return (
    <Sheet open={open} onOpenChange={(o) => { onOpenChange(o); if (!o) { setConfirmReset(false); setQuery(''); } }}>
      <SheetContent side="right" showCloseButton={false} className="w-full gap-0 p-0 sm:max-w-md">
        <SheetHeader className="border-b border-border">
          <SheetTitle className="font-display text-2xl">My prices</SheetTitle>
          <SheetDescription>Leave a box empty to use the default in grey. Saved on this device.</SheetDescription>
          <div className="relative mt-2">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Driveway, roof, minimum" aria-label="Search prices" className="h-11 rounded-lg bg-card pl-9 text-base" />
          </div>
        </SheetHeader>

        <div className="flex-1 overflow-y-auto px-4 pb-6">
          {visible.map((sec) => (
            <section key={sec.title} className="pt-5">
              <h3 className="mb-1 text-sm text-muted-foreground">{sec.title}</h3>
              <ul className="divide-y divide-border">
                {sec.rows.map((r) => {
                  const k = keyOf(r);
                  const v = stored(r);
                  const text = drafts[k] ?? (typeof v === 'number' ? toShown(v, r.scale) : '');
                  const raw = text.replace(/[,$%+\s]/g, '');
                  const invalid = raw !== '' && !(Number.isFinite(parseFloat(raw)) && parseFloat(raw) >= 0);
                  const id = `price-${k}`;
                  return (
                    <li key={k} className="flex items-center gap-3 py-2.5">
                      <label htmlFor={id} className="min-w-0 flex-1 text-sm leading-tight">
                        {r.label}
                        {r.range && <span className="block font-mono text-xs text-muted-foreground">Typical {r.range}</span>}
                      </label>
                      <NumberBox
                        id={id}
                        value={text}
                        invalid={invalid}
                        onChange={(t) => onEdit(r, t)}
                        prefix={r.scale === 'percent' ? '+' : '$'}
                        suffix={r.scale === 'percent' ? '%' : r.unit ? `/ ${r.unit}` : ''}
                        placeholder={toShown(r.def, r.scale)}
                        className="w-40 shrink-0"
                      />
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
          {!visible.length && <p className="pt-6 text-sm text-muted-foreground">No prices match “{query}”.</p>}
        </div>

        <div className="flex items-center justify-between gap-3 border-t border-border p-4">
          <Button variant={confirmReset ? 'destructive' : 'ghost'} onClick={reset}>
            {confirmReset ? 'Tap again to reset all' : 'Reset to defaults'}
          </Button>
          <Button onClick={() => onOpenChange(false)}>Done</Button>
        </div>
      </SheetContent>
    </Sheet>
  );
}
