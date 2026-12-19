/**
 * Extras: custom items and a discount, added from the Extras tab of the Add a
 * job sheet. Custom items then sit in the job list like jobs, and the discount
 * shows in an Extras row. (The travel fee is on the Customer step.)
 */
import { useState } from 'react';
import { Check, ChevronDown, PencilLine, Plus, Tag, Trash2, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { money } from '@/ui/format.js';
import { cn } from '@/lib/utils';
import { newUid } from '@/calculator/store.js';
import { useQuote } from '../state.js';
import { NumberBox, Segments } from './bits.jsx';


/** Adds a custom line to the quote. */
export function addCustomLine(act, label, amount) {
  act((st) => st.updateQuote((qq) => qq.customLines.push({ uid: newUid(), label, amount })));
}

/** What's on, for the Extras row on the page: ["$20 off"]. */
export function useActiveExtras() {
  const { store, result } = useQuote();
  const cur = store.config.currency;
  return [
    result.discount ? `${money(result.discount, cur)} off` : '',
  ].filter(Boolean);
}

/** A tappable extra, shaped like the job cards: icon, name, a line under it and a +. */
function ExtraButton({ icon: Icon, label, hint, onClick, disabled }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="group flex items-center gap-3 rounded-xl border border-border bg-card p-4 text-left transition-[border-color,background-color,transform] duration-150 enabled:hover:border-go/60 enabled:hover:bg-[#172435] enabled:active:scale-[0.98] disabled:opacity-60"
    >
      <span className="grid size-11 shrink-0 place-items-center rounded-lg bg-tile text-tile-foreground">
        <Icon className="size-5" strokeWidth={1.75} />
      </span>
      <span className="min-w-0 flex-1 leading-tight">
        <span className="block font-medium">{label}</span>
        <span className="block truncate text-sm text-muted-foreground">{hint}</span>
      </span>
      {disabled ? <Check className="size-5 shrink-0 text-muted-foreground" aria-hidden="true" /> : <Plus className="size-5 shrink-0 text-muted-foreground" aria-hidden="true" />}
    </button>
  );
}

/** The confirm form a tapped extra opens, across the whole row. */
function ExtraForm({ title, onSubmit, onCancel, canSubmit, submitLabel, extra, children }) {
  return (
    <form
      onSubmit={(e) => { e.preventDefault(); if (canSubmit) onSubmit(); }}
      onKeyDown={(e) => { if (e.key === 'Escape') { e.stopPropagation(); onCancel(); } }}
      className="rounded-xl border border-go/60 bg-[#172435] p-4 sm:col-span-2 lg:col-span-3"
      aria-label={title}
    >
      <p className="mb-3 font-medium">{title}</p>
      {children}
      <div className="mt-3 flex flex-wrap items-center justify-end gap-2">
        {extra}
        <Button type="button" variant="ghost" onClick={onCancel}>Cancel</Button>
        <Button type="submit" variant="go" disabled={!canSubmit}><Plus /> {submitLabel}</Button>
      </div>
    </form>
  );
}

/**
 * The Extras tab of the Add a job sheet. Custom item and Discount each open a
 * small form to fill in and confirm; onDone(message) closes the sheet.
 */
export function ExtrasPanel({ onDone }) {
  const { store, act, result } = useQuote();
  const q = store.quote;
  const cur = store.config.currency;
  const updateQ = (fn) => act((st) => st.updateQuote(fn));
  const hasDiscount = Number(q.discount?.value) > 0;

  // The open form: { kind: 'custom', label, amount } or { kind: 'discount', type, value }.
  const [draft, setDraft] = useState(null);
  const set = (patch) => setDraft({ ...draft, ...patch });

  const customOk = draft?.kind === 'custom' && draft.label.trim() && Number(draft.amount) > 0;
  const discountValue = Number(draft?.value);
  const discountOk = draft?.kind === 'discount' && discountValue > 0 && (draft.type !== 'percent' || discountValue <= 100);

  const addCustom = () => {
    addCustomLine(act, draft.label.trim(), draft.amount);
    setDraft(null);
    onDone(`Added ${draft.label.trim()}`);
  };
  const applyDiscount = () => {
    updateQ((qq) => { qq.discount = { type: draft.type, value: draft.value }; });
    setDraft(null);
    onDone(draft.type === 'percent' ? `${discountValue}% discount added` : `${money(discountValue, cur)} discount added`);
  };
  const removeDiscount = () => {
    updateQ((qq) => { qq.discount = { type: qq.discount?.type ?? 'amount', value: '' }; });
    setDraft(null);
    onDone('Discount removed');
  };

  const customForm = draft?.kind === 'custom' && (
    <ExtraForm title="Custom item" submitLabel="Add to quote" canSubmit={customOk} onSubmit={addCustom} onCancel={() => setDraft(null)}>
      <div className="flex gap-2">
        <Input
          autoFocus
          aria-label="Custom item description"
          placeholder="Describe the work"
          value={draft.label}
          onChange={(e) => set({ label: e.target.value })}
          className="h-11 min-w-0 flex-1 rounded-lg bg-card text-base"
        />
        <NumberBox aria-label="Custom item price" prefix="$" placeholder="0" value={draft.amount} onChange={(v) => set({ amount: v })} className="w-28 shrink-0" />
      </div>
    </ExtraForm>
  );

  const discountForm = draft?.kind === 'discount' && (
    <ExtraForm
      title="Discount"
      submitLabel={hasDiscount ? 'Update' : 'Add discount'}
      canSubmit={discountOk}
      onSubmit={applyDiscount}
      onCancel={() => setDraft(null)}
      extra={hasDiscount && <Button type="button" variant="ghost" className="mr-auto text-muted-foreground" onClick={removeDiscount}><Trash2 /> Remove</Button>}
    >
      <div className="flex gap-2">
        <Segments
          className="w-28 shrink-0"
          value={draft.type}
          onChange={(v) => set({ type: v })}
          options={[{ value: 'amount', label: '$', aria: 'Dollars off' }, { value: 'percent', label: '%', aria: 'Percent off' }]}
        />
        <NumberBox
          autoFocus
          aria-label={draft.type === 'percent' ? 'Percent off' : 'Dollars off'}
          prefix={draft.type === 'percent' ? undefined : '$'}
          suffix={draft.type === 'percent' ? '%' : undefined}
          value={draft.value}
          placeholder="0"
          onChange={(v) => set({ value: v })}
          className="min-w-0 flex-1"
        />
      </div>
      {draft.type === 'percent' && discountValue > 100 && <p className="mt-2 text-sm text-destructive">A discount can't be more than 100%.</p>}
    </ExtraForm>
  );

  // Side by side on wider screens, like the job cards.
  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {customForm || discountForm || (
        <>
          <ExtraButton icon={PencilLine} label="Custom item" hint="Your own line and price" onClick={() => setDraft({ kind: 'custom', label: '', amount: '' })} />

          <ExtraButton
            icon={Tag}
            label="Discount"
            hint={hasDiscount ? `${money(result.discount, cur)} off now. Tap to change` : 'Dollars or percent off'}
            onClick={() => setDraft({ kind: 'discount', type: q.discount?.type === 'percent' ? 'percent' : 'amount', value: hasDiscount ? q.discount.value : '' })}
          />
        </>
      )}
    </div>
  );
}

/**
 * An extra in the job list (a custom item). It looks like a
 * job card: folded it shows the name and price, unfolded you can change them.
 * Removing asks first.
 */
function ExtraLineCard({ id, icon: Icon, name, sub, amount, open, onToggle, onRemove, children }) {
  const { store } = useQuote();
  const [confirming, setConfirming] = useState(null); // 'top' | 'bottom' | null

  const confirmRow = (
    <div role="group" aria-label={`Remove ${name}?`} className="flex flex-wrap items-center gap-2 p-3 sm:p-4" onKeyDown={(e) => { if (e.key === 'Escape') setConfirming(null); }}>
      <p className="min-w-0 flex-1 text-sm">Remove <span className="font-semibold">{name}</span> from this quote?</p>
      <Button type="button" variant="ghost" size="sm" autoFocus onClick={() => setConfirming(null)}>Keep it</Button>
      <Button type="button" variant="destructive" size="sm" onClick={onRemove}><Trash2 /> Remove</Button>
    </div>
  );

  return (
    <article id={id} aria-label={name} className={cn('rounded-xl border bg-jobcard transition-[border-color] duration-200', open ? 'border-foreground/20' : 'border-border')}>
      {confirming === 'top' ? confirmRow : (
        <div className="flex items-center pr-2 sm:pr-3">
          <button type="button" onClick={onToggle} aria-expanded={open} aria-controls={`${id}-body`} className="flex min-w-0 flex-1 items-center gap-3 p-3 pr-1 text-left sm:p-4 sm:pr-2">
            <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-tile text-tile-foreground">
              <Icon className="size-[18px]" strokeWidth={1.75} />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate font-medium leading-tight">{name}</span>
              <span className="block truncate text-sm text-muted-foreground">{sub}</span>
            </span>
            <span className="font-display text-xl font-semibold tnum">{money(amount, store.config.currency)}</span>
            <ChevronDown className={cn('size-4 shrink-0 text-muted-foreground transition-transform duration-200', open && 'rotate-180')} />
          </button>
          <Button type="button" variant="ghost" size="icon" className="size-9 shrink-0 text-muted-foreground hover:text-foreground" aria-label={`Remove ${name}`} onClick={() => setConfirming('top')}>
            <X className="size-[18px]" />
          </Button>
        </div>
      )}

      {open && (
        <div id={`${id}-body`} className="space-y-5 border-t border-border px-3 pt-4 pb-3 sm:px-4">
          {children}
          {confirming === 'bottom' ? <div className="-mx-3 -mb-3 border-t border-border sm:-mx-4">{confirmRow}</div> : (
            <div className="flex items-center justify-between">
              <Button type="button" variant="ghost" size="sm" className="text-muted-foreground" onClick={() => setConfirming('bottom')}><Trash2 /> Remove</Button>
              <Button type="button" variant="secondary" size="sm" onClick={onToggle}>Done</Button>
            </div>
          )}
        </div>
      )}
    </article>
  );
}

/** A custom item in the job list: change its description and price. */
export function CustomLineCard({ line, open, onToggle }) {
  const { act } = useQuote();
  const updateQ = (fn) => act((st) => st.updateQuote(fn));
  return (
    <ExtraLineCard
      id={`custom-${line.uid}`}
      icon={PencilLine}
      name={line.label.trim() || 'Custom item'}
      sub="Custom item"
      amount={Number(line.amount) || 0}
      open={open}
      onToggle={onToggle}
      onRemove={() => updateQ((qq) => { qq.customLines = qq.customLines.filter((x) => x.uid !== line.uid); })}
    >
      <div className="flex gap-2">
        <div className="min-w-0 flex-1">
          <label htmlFor={`custom-label-${line.uid}`} className="mb-2 block text-sm font-medium">Description</label>
          <Input
            id={`custom-label-${line.uid}`}
            placeholder="Describe the work"
            value={line.label}
            onChange={(e) => updateQ(() => { line.label = e.target.value; })}
            className="h-11 rounded-lg bg-card text-base"
          />
        </div>
        <div className="w-28 shrink-0">
          <label htmlFor={`custom-price-${line.uid}`} className="mb-2 block text-sm font-medium">Price</label>
          <NumberBox id={`custom-price-${line.uid}`} prefix="$" placeholder="0" value={line.amount} onChange={(v) => updateQ(() => { line.amount = v; })} />
        </div>
      </div>
    </ExtraLineCard>
  );
}
