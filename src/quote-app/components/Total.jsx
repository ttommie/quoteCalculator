/**
 * The quote total, pinned to the bottom of the screen on phones and desktop alike,
 * with the Next button beside it. Tapping the total opens the full breakdown.
 */
import { useState } from 'react';
import { ChevronRight, ChevronUp } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { money } from '@/ui/format.js';
import { jobDetail, addOnName } from '@/quote/document.js';
import { useQuote } from '../state.js';
import { useCountUp } from '../useCountUp.js';

export function Breakdown() {
  const { store, result } = useQuote();
  const cur = store.config.currency;
  const rows = [];
  for (const j of result.jobs) {
    const qj = store.quote.jobs.find((x) => x.uid === j.uid);
    rows.push({ key: j.uid, label: j.label, detail: jobDetail(store.config, qj, j), amount: money(j.base, cur) });
    for (const a of j.addOns) rows.push({ key: `${j.uid}-${a.id}`, label: `${addOnName(a.label)}${a.pricing === 'each' ? ` × ${a.qty}` : ''}`, amount: money(a.amount, cur), sub: true });
  }
  for (const l of result.customLines) rows.push({ key: l.uid, label: l.label || 'Custom item', amount: money(l.amount, cur) });

  if (!rows.length) return <p className="text-sm text-muted-foreground">Add a job to see the price.</p>;

  const adj = [];
  if (result.minimumAdjustment) adj.push({ label: 'Minimum job charge', detail: `Raises the quote to ${money(result.minimumCharge, cur)}`, amount: `+${money(result.minimumAdjustment, cur)}` });
  for (const f of result.fees) adj.push({ label: f.label, amount: `+${money(f.amount, cur)}` });
  if (result.discount) adj.push({ label: 'Discount', amount: `−${money(result.discount, cur)}`, good: true });

  return (
    <div className="text-sm tnum">
      <ul className="space-y-2">
        {rows.map((r) => (
          <li key={r.key} className={r.sub ? 'flex justify-between gap-3 pl-3 text-muted-foreground' : 'flex justify-between gap-3'}>
            <span className="min-w-0">
              {r.label}
              {r.detail && <span className="block text-xs text-muted-foreground">{r.detail}</span>}
            </span>
            <span>{r.amount}</span>
          </li>
        ))}
      </ul>
      {adj.length > 0 && (
        <ul className="mt-3 space-y-2 border-t border-border pt-3">
          <li className="flex justify-between"><span>Subtotal</span><span>{money(result.itemsSubtotal, cur)}</span></li>
          {adj.map((a) => (
            <li key={a.label} className={a.good ? 'flex justify-between text-go-text' : 'flex justify-between'}>
              <span>{a.label}{a.detail && <span className="block text-xs text-muted-foreground">{a.detail}</span>}</span>
              <span>{a.amount}</span>
            </li>
          ))}
        </ul>
      )}
      <div className="mt-3 flex items-baseline justify-between border-t-2 border-foreground pt-3">
        <span className="font-medium">Total</span>
        <span className="font-total stamp text-2xl font-semibold text-total">{money(result.total, cur)}</span>
      </div>
    </div>
  );
}

/** Pinned bar with the total, the breakdown sheet and the step's main button. */
export function TotalBar({ next }) {
  const { store, result } = useQuote();
  const [open, setOpen] = useState(false);
  const cur = store.config.currency;
  const shown = useCountUp(result.total, 'quote-total'); // counts up (or down) when the total changes
  return (
    <>
      <div className="fixed inset-x-0 bottom-0 z-40 border-t border-sidebar-border bg-stub text-stub-foreground">
        <div className="mx-auto flex max-w-2xl items-center gap-3 px-4 pt-2.5 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
          <button type="button" onClick={() => setOpen(true)} className="press-soft min-w-0 flex-1 text-left">
            <span className="flex items-center gap-1 text-xs text-stub-muted">Quote total <ChevronUp className="size-3.5" /></span>
            <span aria-hidden="true" className="font-total block text-[28px] leading-none font-semibold text-stub-total tnum">{money(shown, cur)}</span>
            <span className="sr-only">{money(result.total, cur)}, show the breakdown</span>
          </button>
          {next && (next.quiet ? (
            <Button variant="outline" size="lg" className="bg-card" onClick={next.onClick}>{next.label}</Button>
          ) : (
            // Navy like the nav's "Start a quote", split by a thin line before the chevron.
            <button
              type="button"
              onClick={next.onClick}
              className="press inline-flex h-11 shrink-0 items-stretch overflow-hidden rounded-sm bg-primary text-base font-semibold text-primary-foreground hover:bg-primary/85 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden"
            >
              <span className="flex items-center px-4">{next.label}</span>
              <span className="flex items-center border-l border-primary-foreground/20 px-3" aria-hidden="true"><ChevronRight className="size-[18px]" /></span>
            </button>
          ))}
        </div>
      </div>
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent side="bottom" className="max-h-[80dvh] gap-0 overflow-y-auto rounded-t-lg p-0">
          <SheetHeader className="border-b border-border">
            <SheetTitle>Price breakdown</SheetTitle>
            <SheetDescription className="sr-only">Every line on this quote</SheetDescription>
          </SheetHeader>
          <div className="mx-auto w-full max-w-2xl p-4 pb-8"><Breakdown /></div>
        </SheetContent>
      </Sheet>
    </>
  );
}
