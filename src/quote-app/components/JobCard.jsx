/**
 * One job on the quote. Folded, it's a single line ("Driveway · 600 sq ft ·
 * Heavy condition  $234"). Tap to unfold and change size, condition, stories
 * and add-ons. The X (and Remove inside) asks before taking the job off.
 */
import { useEffect, useRef, useState } from 'react';
import { ChevronDown, Minus, Plus, Trash2, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { money, unitLabel, addOnRateLabel, surchargeLabel } from '@/ui/format.js';
import { jobDetail, addOnName } from '@/quote/document.js';
import { cn } from '@/lib/utils';
import { JOB_ICONS, QUICK_SIZES } from '../jobs-meta.js';
import { splitLabel, useQuote } from '../state.js';
import { Collapse, NumberBox, Segments, SlideMark, segmentClass, trackClass, useLeave } from './bits.jsx';
import { useCountUp } from '../useCountUp.js';

export function JobCard({ job, priced, open, onToggle, isNew }) {
  const { store, act } = useQuote();
  // Where the "Remove this job?" row shows: 'top' (from the X), 'bottom' (from Remove) or null.
  const [confirming, setConfirming] = useState(null);
  const xRef = useRef(null);
  const removeRef = useRef(null);
  const [leaving, leave] = useLeave();
  const [ticked, setTicked] = useState(() => new Set()); // add-ons ticked while open: only these bounce
  useEffect(() => { if (!open) setTicked(new Set()); }, [open]); // reopening doesn't replay them
  const shownPrice = useCountUp(priced?.total ?? 0, `job-${job.uid}`); // counts when the price changes
  const config = store.config;
  const s = config.services.find((x) => x.id === job.serviceId);
  if (!s) return null;
  const cur = config.currency;
  const Icon = JOB_ICONS[s.id];
  const { main, sub } = splitLabel(s.label);
  const offered = (s.addOns ?? []).map((id) => config.addOns.find((a) => a.id === id)).filter(Boolean);
  const addOnCount = priced?.addOns.length ?? 0;
  const detail = priced ? jobDetail(config, job, priced) : '';
  const summary = [sub, detail, addOnCount ? `${addOnCount} add-on${addOnCount > 1 ? 's' : ''}` : ''].filter(Boolean).join(' · ');
  const sizeId = `size-${job.uid}`;

  const update = (fn) => act((st) => st.updateQuote(() => fn(job)));
  const setAddOn = (id, patch) => update((j) => {
    j.addOns ??= {};
    j.addOns[id] = { qty: 1, ...(j.addOns[id] ?? {}), ...patch };
  });
  const remove = () => leave(() => act((st) => st.updateQuote((q) => { q.jobs = q.jobs.filter((j) => j.uid !== job.uid); })));
  const cancel = () => {
    const back = confirming === 'top' ? xRef : removeRef;
    setConfirming(null);
    requestAnimationFrame(() => back.current?.focus());
  };
  const confirmRow = (
    <div
      role="group"
      aria-label={`Remove ${main}?`}
      className="flex flex-wrap items-center gap-2 p-3 sm:p-4"
      onKeyDown={(e) => { if (e.key === 'Escape') cancel(); }}
    >
      <p className="min-w-0 flex-1 text-sm">Remove <span className="font-semibold">{main}</span> from this quote?</p>
      <Button type="button" variant="ghost" size="sm" autoFocus onClick={cancel}>Keep it</Button>
      <Button type="button" variant="destructive" size="sm" onClick={remove}><Trash2 /> Remove</Button>
    </div>
  );

  return (
    <article
      id={`job-${job.uid}`}
      className={cn(
        'rounded-sm surface',
        isNew && 'anim-in',
        leaving && 'anim-out',
      )}
    >
      {confirming === 'top' ? confirmRow : (
      <div className="flex items-center pr-2 sm:pr-3">
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        aria-controls={`job-body-${job.uid}`}
        className="press-soft flex min-w-0 flex-1 items-center gap-3 p-3 pr-1 text-left sm:p-4 sm:pr-2"
      >
        {Icon && (
          <span className="grid size-10 shrink-0 place-items-center rounded-sm bg-tile text-tile-foreground">
            <Icon className="size-[18px]" strokeWidth={1.75} />
          </span>
        )}
        <span className="min-w-0 flex-1">
          <span className="block font-medium leading-tight">{main}</span>
          <span className="block truncate text-sm text-muted-foreground">{summary || 'Tap to set the size'}</span>
        </span>
        <span className="font-display text-xl font-semibold tnum">{money(shownPrice, cur)}</span>
        <ChevronDown className={cn('size-4 shrink-0 text-muted-foreground transition-transform duration-200', open && 'rotate-180')} />
      </button>
      <Button
        ref={xRef}
        type="button"
        variant="ghost"
        size="icon"
        className="size-9 shrink-0 text-muted-foreground hover:text-foreground"
        aria-label={`Remove ${main}`}
        onClick={() => setConfirming('top')}
      >
        <X className="size-[18px]" />
      </Button>
      </div>
      )}

      <Collapse open={open}>
        <div id={`job-body-${job.uid}`} className="space-y-5 border-t border-border px-3 pt-4 pb-3 sm:px-4">
          {s.unit !== 'flat' && (
            <div>
              <label htmlFor={sizeId} className="mb-2 block text-sm font-medium">Size</label>
              <div className="flex items-center gap-2">
                <NumberBox
                  id={sizeId}
                  value={job.size}
                  onChange={(v) => update((j) => { j.size = v; })}
                  suffix={unitLabel(s.unit)}
                  className="w-30 shrink-0"
                  aria-describedby={s.sizeHint ? `${sizeId}-hint` : undefined}
                />
                {(QUICK_SIZES[s.id] ?? []).length > 0 && (
                  <div className={cn(trackClass, 'min-w-0 flex-1 grid-flow-col auto-cols-fr gap-[3px]')}>
                    <SlideMark />
                    {QUICK_SIZES[s.id].map((p) => (
                      <button
                        key={p.size}
                        type="button"
                        aria-pressed={Number(job.size) === p.size}
                        data-state={Number(job.size) === p.size ? 'on' : 'off'}
                        onClick={() => update((j) => { j.size = p.size; })}
                        className={cn(segmentClass, 'min-h-9 min-w-0 px-1 whitespace-nowrap')}
                      >
                        {p.label}
                      </button>
                    ))}
                  </div>
                )}
              </div>
              {s.sizeHint && <p id={`${sizeId}-hint`} className="mt-1.5 text-sm text-muted-foreground">{s.sizeHint}</p>}
            </div>
          )}

          {s.usesCondition !== false && (
            <Segments
              label="Condition"
              value={job.conditionId}
              onChange={(v) => update((j) => { j.conditionId = v; })}
              options={config.conditions.map((c) => ({ value: c.id, label: c.label, note: surchargeLabel(c.multiplier) }))}
            />
          )}

          {s.usesStories && (
            <Segments
              label="Stories"
              value={job.storyId}
              onChange={(v) => update((j) => { j.storyId = v; })}
              options={config.stories.map((st) => ({ value: st.id, label: st.label.replace(/ stor(y|ies)$/, ''), aria: st.label, note: surchargeLabel(st.multiplier) }))}
            />
          )}

          {offered.length > 0 && (
            <div>
              <p className="mb-2 text-sm font-medium">Add-ons</p>
              <ul className="divide-y divide-border border-y border-border">
                {offered.map((a) => {
                  const sel = job.addOns?.[a.id];
                  const on = !!sel?.on;
                  const qty = Math.max(1, sel?.qty ?? 1);
                  const cbId = `ao-${job.uid}-${a.id}`;
                  return (
                    <li key={a.id} data-on={on} className={cn('addon-row relative flex min-h-[52px] items-center gap-3 py-1.5', ticked.has(a.id) && 'is-ticked')}>
                      <Checkbox id={cbId} checked={on} onCheckedChange={(v) => { setTicked((t) => new Set(t).add(a.id)); setAddOn(a.id, { on: !!v }); }} className="size-5 data-[state=checked]:border-go data-[state=checked]:bg-go data-[state=checked]:text-go-ink dark:data-[state=checked]:bg-go" />
                      <label htmlFor={cbId} className={cn('press flex-1 cursor-pointer py-2 text-sm leading-tight', a.pricing === 'each' && 'pr-28')}>
                        <span className="addon-name">{addOnName(a.label)}</span>
                        <span className="addon-rate ml-1.5 font-mono text-xs">{addOnRateLabel(a, s, cur)}</span>
                      </label>
                      {on && a.pricing === 'each' && (
                        <div className="anim-pop absolute top-1/2 right-0 flex -translate-y-1/2 items-center gap-0.5 rounded-sm bg-track p-0.5">
                          <Button type="button" size="icon" variant="ghost" className="size-8" aria-label={`Fewer ${addOnName(a.label)}`} onClick={() => setAddOn(a.id, { qty: Math.max(1, qty - 1) })}>
                            <Minus />
                          </Button>
                          <span className="w-7 text-center tnum" aria-live="polite">{qty}</span>
                          <Button type="button" size="icon" variant="ghost" className="size-8" aria-label={`More ${addOnName(a.label)}`} onClick={() => setAddOn(a.id, { qty: Math.min(99, qty + 1) })}>
                            <Plus />
                          </Button>
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
            </div>
          )}

          {confirming === 'bottom' ? <div className="-mx-3 -mb-3 border-t border-border sm:-mx-4">{confirmRow}</div> : (
          <div className="flex items-center justify-between">
            <Button ref={removeRef} type="button" variant="ghost" size="sm" className="text-muted-foreground" onClick={() => setConfirming('bottom')}>
              <Trash2 /> Remove
            </Button>
            <Button type="button" variant="secondary" size="sm" onClick={onToggle}>Done</Button>
          </div>
          )}
        </div>
      </Collapse>
    </article>
  );
}
