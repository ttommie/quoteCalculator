/**
 * Step 2. Your business is asked for once (then it's one line with Edit), the
 * customer is just name and contact, and the rarely changed quote details sit
 * under "More options".
 */
import { useEffect, useState } from 'react';
import { Building2, Check, ChevronDown, ImagePlus, Pencil, Plus, Trash2, Truck, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { money } from '@/ui/format.js';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { DEFAULT_TERMS, parseIsoDate, addDays, formatDate } from '@/quote/document.js';
import { cn } from '@/lib/utils';
import { processLogo } from '../lib/share.js';
import { useQuote } from '../state.js';
import { Field, NumberBox } from './bits.jsx';

const inputClass = 'h-11 rounded-lg bg-card text-base';

/**
 * The travel fee, under the job address. A "+ Add travel fee" link opens a
 * price box (filled in with the last price used) and the check confirms it.
 * Once added it's a plain line with a pencil (change the price) and an X
 * (remove, after asking). The price is saved for the next
 * quotes, and this is the only place it's set.
 */
function TravelFee({ fee }) {
  const { store, act, result } = useQuote();
  const cur = store.config.currency;
  const on = store.quote.fees?.[fee.id] ?? fee.enabledByDefault ?? false;
  const amount = result.fees.find((x) => x.id === fee.id)?.amount ?? fee.amount;
  const [draft, setDraft] = useState(null); // the price being typed, while the box is open
  const [confirming, setConfirming] = useState(false);
  const n = Number(String(draft ?? '').replace(/[,$\s]/g, ''));
  const ok = draft !== null && String(draft).trim() !== '' && Number.isFinite(n) && n > 0;
  const name = fee.label.toLowerCase();

  const setOn = (v) => act((st) => st.updateQuote((q) => { q.fees = { ...(q.fees ?? {}), [fee.id]: v }; }));
  const confirm = (e) => {
    e.preventDefault();
    if (!ok) return;
    act((st) => st.updateSettings((s) => { s.fees = { ...(s.fees ?? {}), [fee.id]: n }; }));
    setOn(true);
    setDraft(null);
  };
  const remove = () => { setOn(false); setDraft(null); };

  // Typing the price: the box, a check to confirm and an X.
  if (draft !== null) {
    return (
      <form onSubmit={confirm} onKeyDown={(e) => { if (e.key === 'Escape') setDraft(null); }} aria-label={fee.label}>
        <label htmlFor={`fee-price-${fee.id}`} className="mb-2 block text-sm font-medium">{fee.label}</label>
        <div className="flex items-center gap-2">
          <NumberBox id={`fee-price-${fee.id}`} autoFocus prefix="$" placeholder="0" value={draft} onChange={setDraft} className="w-32 shrink-0" />
          <Button type="submit" variant="go" size="icon" disabled={!ok} className="size-11" aria-label={on ? 'Save travel fee' : 'Add travel fee'}>
            <Check className="size-5" />
          </Button>
          <Button type="button" variant="ghost" size="icon" className="size-11 text-muted-foreground hover:text-foreground" aria-label="Cancel" onClick={() => setDraft(null)}>
            <X className="size-5" />
          </Button>
        </div>
      </form>
    );
  }

  // The X asks before taking the fee off.
  if (on && confirming) {
    return (
      <div role="group" aria-label="Remove travel fee?" className="flex flex-wrap items-center gap-2 text-sm" onKeyDown={(e) => { if (e.key === 'Escape') setConfirming(false); }}>
        <p className="min-w-0 flex-1">Remove the <span className="font-semibold">{name}</span>?</p>
        <Button type="button" variant="ghost" size="sm" autoFocus onClick={() => setConfirming(false)}>Keep it</Button>
        <Button type="button" variant="destructive" size="sm" onClick={() => { setConfirming(false); remove(); }}><Trash2 /> Remove</Button>
      </div>
    );
  }

  // Added: a plain line with a pencil to change the price and an X to remove it.
  if (on) {
    return (
      <div className="flex items-center gap-2 text-sm">
        <Truck className="size-4 shrink-0 text-muted-foreground" strokeWidth={1.75} aria-hidden="true" />
        <span className="font-medium">{fee.label}</span>
        <span className="font-semibold tnum">{money(amount, cur)}</span>
        <span className="ml-auto flex items-center">
          <Button type="button" variant="ghost" size="icon" className="size-9 text-muted-foreground hover:text-foreground" aria-label="Change travel fee" onClick={() => setDraft(String(fee.amount))}>
            <Pencil className="size-4" />
          </Button>
          <Button type="button" variant="ghost" size="icon" className="size-9 text-muted-foreground hover:text-foreground" aria-label="Remove travel fee" onClick={() => setConfirming(true)}>
            <X className="size-[18px]" />
          </Button>
        </span>
      </div>
    );
  }

  // Not added: just a link under the address.
  return (
    <button type="button" onClick={() => setDraft(String(fee.amount))} className="-my-1 inline-flex items-center gap-1.5 rounded py-1 text-sm font-medium text-go transition-colors hover:text-go-hover">
      <Plus className="size-4" aria-hidden="true" /> Add {name}
    </button>
  );
}

function BusinessFields({ error, compact }) {
  const { store, act } = useQuote();
  const b = store.business;
  const [more, setMore] = useState(!compact);
  const [logoMsg, setLogoMsg] = useState('');
  const set = (k) => (e) => act((st) => st.updateBusiness((biz) => { biz[k] = e.target.value; }));

  async function onLogo(e) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const logo = await processLogo(file);
      let saved = true;
      act((st) => { saved = st.updateBusiness((biz) => { biz.logo = logo; }); });
      if (!saved) {
        act((st) => st.updateBusiness((biz) => { delete biz.logo; }));
        setLogoMsg('That logo is too large to save. Try a smaller image.');
      } else setLogoMsg('');
    } catch {
      setLogoMsg('Could not read that image. Use a PNG or JPG file.');
    }
  }

  return (
    <div className="space-y-4">
      <Field label="Business name" htmlFor="b-name">
        <Input id="b-name" className={inputClass} autoComplete="organization" value={b.businessName ?? ''} onChange={set('businessName')} aria-invalid={!!error || undefined} aria-describedby={error ? 'b-name-error' : undefined} />
        {error && <p id="b-name-error" className="text-sm text-destructive">{error}</p>}
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Phone" htmlFor="b-phone">
          <Input id="b-phone" className={inputClass} inputMode="tel" autoComplete="tel" value={b.phone ?? ''} onChange={set('phone')} />
        </Field>
        <Field label="Email" htmlFor="b-email">
          <Input id="b-email" className={inputClass} inputMode="email" autoComplete="email" value={b.email ?? ''} onChange={set('email')} />
        </Field>
      </div>

      <button type="button" onClick={() => setMore((m) => !m)} aria-expanded={more} className="flex items-center gap-1 text-sm font-medium text-go-text">
        Logo, website and terms <ChevronDown className={cn('size-4 transition-transform', more && 'rotate-180')} />
      </button>
      {more && (
        <div className="space-y-4">
          <div>
            <p className="mb-1.5 text-sm font-medium">Logo</p>
            <div className="flex items-center gap-3">
              <div className="grid h-14 w-28 place-items-center overflow-hidden rounded-lg border border-dashed border-input bg-card">
                {b.logo ? <img src={b.logo.dataUrl} alt="Your logo" className="max-h-12 max-w-24 object-contain" /> : <span className="text-xs text-muted-foreground">No logo</span>}
              </div>
              <Button asChild variant="outline" size="sm">
                <label className="cursor-pointer">
                  <ImagePlus /> {b.logo ? 'Change' : 'Upload'}
                  <input type="file" accept="image/png,image/jpeg" className="sr-only" onChange={onLogo} />
                </label>
              </Button>
              {b.logo && <Button variant="ghost" size="sm" onClick={() => act((st) => st.updateBusiness((biz) => { delete biz.logo; }))}>Remove</Button>}
            </div>
            {logoMsg && <p className="mt-1.5 text-sm text-destructive" role="alert">{logoMsg}</p>}
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Your name" htmlFor="b-owner">
              <Input id="b-owner" className={inputClass} autoComplete="name" value={b.ownerName ?? ''} onChange={set('ownerName')} />
            </Field>
            <Field label="Website" htmlFor="b-web">
              <Input id="b-web" className={inputClass} inputMode="url" autoComplete="url" value={b.website ?? ''} onChange={set('website')} />
            </Field>
          </div>
          <Field label="Line under your name" htmlFor="b-tag">
            <Input id="b-tag" className={inputClass} placeholder="Licensed and insured" value={b.tagline ?? ''} onChange={set('tagline')} />
          </Field>
          <Field label="Terms on every quote" htmlFor="b-terms">
            <Textarea id="b-terms" rows={4} className="rounded-lg bg-card text-base" value={b.terms ?? DEFAULT_TERMS} onChange={set('terms')} />
          </Field>
        </div>
      )}
    </div>
  );
}

export function CustomerStep({ businessError }) {
  const { store, act } = useQuote();
  const b = store.business;
  const [businessSaved] = useState(() => !!b.businessName?.trim());
  const [editBusiness, setEditBusiness] = useState(false);
  const [more, setMore] = useState(false);

  useEffect(() => { if (!store.quote.details) act((st) => st.ensureDetails()); }, [store, act]);
  const d = store.quote.details;
  if (!d) return null;
  const setD = (k) => (e) => act((st) => st.updateQuote((q) => { q.details[k] = e.target.value; }));
  const date = parseIsoDate(d.date);
  const days = Math.floor(Number(d.validDays) || 0);
  const validUntil = date && days > 0 ? `Valid until ${formatDate(addDays(date, days))}` : 'No end date';

  return (
    <div className="space-y-4">
      <h2 className="font-display text-3xl font-semibold">Who's it for?</h2>

      {businessSaved && !businessError ? (
        <div className="flex items-center gap-3 rounded-xl border border-border bg-card p-3">
          {b.logo ? <img src={b.logo.dataUrl} alt="" className="h-9 w-14 rounded object-contain" /> : <span className="grid size-9 place-items-center rounded-lg bg-tile text-tile-foreground"><Building2 className="size-[18px]" strokeWidth={1.75} /></span>}
          <div className="min-w-0 flex-1">
            <p className="text-xs text-muted-foreground">From</p>
            <p className="truncate font-medium">{b.businessName || 'Your business'}</p>
          </div>
          <Button variant="ghost" size="sm" onClick={() => setEditBusiness(true)}><Pencil /> Edit</Button>
        </div>
      ) : (
        <section className="rounded-xl border border-border bg-card p-4" aria-labelledby="biz-h">
          <h3 id="biz-h" className="font-medium">Your business</h3>
          <p className="mb-4 text-sm text-muted-foreground">Asked once, then saved on this device.</p>
          <BusinessFields error={businessError} compact />
        </section>
      )}

      <section className="rounded-xl border border-border bg-card p-4" aria-labelledby="cust-h">
        <h3 id="cust-h" className="mb-4 font-medium">Customer</h3>
        <div className="space-y-4">
          <Field label="Name" htmlFor="c-name">
            <Input id="c-name" className={inputClass} autoComplete="off" value={d.customerName ?? ''} onChange={setD('customerName')} />
          </Field>
          <Field label="Phone or email" htmlFor="c-contact">
            <Input id="c-contact" className={inputClass} autoComplete="off" value={d.customerContact ?? ''} onChange={setD('customerContact')} />
          </Field>
          <Field label="Job address" htmlFor="c-address">
            <Textarea id="c-address" rows={2} className="rounded-lg bg-card text-base" autoComplete="off" value={d.customerAddress ?? ''} onChange={setD('customerAddress')} />
          </Field>
          {/* Travel depends on where the job is, so it sits right under the address. */}
          {store.config.fees.map((f) => <TravelFee key={f.id} fee={f} />)}
        </div>
      </section>

      <section className="rounded-xl border border-border bg-card">
        <button type="button" onClick={() => setMore((m) => !m)} aria-expanded={more} className="flex w-full items-center gap-3 p-4 text-left">
          <span className="min-w-0 flex-1">
            <span className="block font-medium">More options</span>
            <span className="block truncate text-sm text-muted-foreground">Quote {d.number} · {validUntil.charAt(0).toLowerCase() + validUntil.slice(1)} · notes</span>
          </span>
          <ChevronDown className={cn('size-4 text-muted-foreground transition-transform', more && 'rotate-180')} />
        </button>
        {more && (
          <div className="space-y-4 border-t border-border p-4">
            <div className="grid grid-cols-2 gap-3">
              <Field label="Quote number" htmlFor="q-number">
                <Input id="q-number" className={inputClass} autoComplete="off" value={d.number ?? ''} onChange={setD('number')} />
              </Field>
              <Field label="Date" htmlFor="q-date">
                <Input id="q-date" type="date" className={inputClass} value={d.date ?? ''} onChange={setD('date')} />
              </Field>
            </div>
            <Field label="Valid for" htmlFor="q-valid" hint={validUntil}>
              <NumberBox id="q-valid" inputMode="numeric" value={d.validDays} onChange={(v) => act((st) => st.updateQuote((q) => { q.details.validDays = v; }))} suffix="days" className="w-36" />
            </Field>
            <Field label="Notes for this customer" htmlFor="q-notes">
              <Textarea id="q-notes" rows={3} className="rounded-lg bg-card text-base" placeholder="Gate code, best time to come, what's not included" value={d.notes ?? ''} onChange={setD('notes')} />
            </Field>
          </div>
        )}
      </section>

      <Dialog open={editBusiness} onOpenChange={setEditBusiness}>
        <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Your business</DialogTitle>
            <DialogDescription>Shown on every quote. Saved on this device.</DialogDescription>
          </DialogHeader>
          <BusinessFields />
          <Button onClick={() => setEditBusiness(false)}>Done</Button>
        </DialogContent>
      </Dialog>
    </div>
  );
}
