/**
 * Step 3, Review: every detail of the quote as plain text, each part with an
 * Edit link back to where it's set.
 * Step 4, Send: every way to send it, listed (Share PDF, Text, Email, Download
 * and Copy), and the PDF itself under them.
 * The PDF is made ahead of time on phones that can share, because iPhones only
 * allow sharing straight after a tap.
 */
import { useEffect, useRef, useState } from 'react';
import { Check, ChevronRight, Copy, Download, Mail, MessageSquare, Pencil, Share2 } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { buildQuoteDocument, quoteFileName } from '@/quote/document.js';
import { quoteToText } from '@/quote/text.js';
import { customerEmail, customerPhone, emailLink, textLink } from '@/quote/send-links.js';
import { LAYOUTS, createQuotePdf, layoutOrDefault, preloadPdf } from '@/quote/pdf.js';
import { QuotePreview } from './QuotePreview.jsx';
import { money } from '@/ui/format.js';
import { track } from '@/track.js';
import { canShareFiles, copyText, downloadBlob } from '../lib/share.js';
import { cn } from '@/lib/utils';
import { useQuote } from '../state.js';

/** One block of the review: a title, an Edit link back to the step it came from, and its rows. */
function ReviewCard({ title, onEdit, children }) {
  return (
    <section className="rounded-sm surface" aria-label={title}>
      <div className="flex items-center justify-between border-b border-border px-4 py-2.5">
        <h3 className="text-sm font-medium text-muted-foreground">{title}</h3>
        {onEdit && (
          <button type="button" onClick={onEdit} className="press -mr-2 inline-flex items-center gap-1.5 rounded px-2 py-1 text-sm text-muted-foreground transition-colors hover:text-foreground">
            <Pencil className="size-3.5" aria-hidden="true" /> Edit
          </button>
        )}
      </div>
      <div className="px-4 py-3">{children}</div>
    </section>
  );
}

/** Step 3: every detail of the quote as plain text to check over, before making the PDF. */
export function ReviewStep({ onEdit }) {
  const { store, act, result } = useQuote();
  useEffect(() => { if (!store.quote.details) act((st) => st.ensureDetails()); }, [store, act]);
  useEffect(() => { preloadPdf().catch(() => {}); }, []);
  if (!store.quote.details) return null;
  const doc = buildQuoteDocument({ config: store.config, quote: store.quote, result, business: store.business, details: store.quote.details });
  const cur = doc.currency;
  const c = doc.customer;
  const missing = <span className="text-muted-foreground">Not added</span>;
  const row = (label, value) => (
    <div className="flex gap-3 py-1 text-sm">
      <dt className="w-24 shrink-0 text-muted-foreground">{label}</dt>
      <dd className="min-w-0 flex-1 whitespace-pre-line">{value || missing}</dd>
    </div>
  );

  return (
    <div className="space-y-4">
      <div>
        <h2 className="font-display text-3xl font-semibold">Check it over</h2>
        <p className="text-muted-foreground">Make sure everything is right, then make the PDF.</p>
      </div>

      <ReviewCard title="Customer" onEdit={() => onEdit('customer')}>
        <dl>
          {row('Name', c.name)}
          {row('Contact', c.contact)}
          {row('Address', c.address)}
        </dl>
      </ReviewCard>

      <ReviewCard title="Jobs" onEdit={() => onEdit('jobs')}>
        <ul className="divide-y divide-border tnum">
          {doc.lines.map((l, i) => (
            <li key={i} className={cn('flex justify-between gap-3 text-sm', l.sub ? 'py-1 pl-4 text-muted-foreground' : 'py-2')}>
              <span className="min-w-0">{l.label}{l.detail && <span className="block text-xs text-muted-foreground">{l.detail}</span>}</span>
              <span className="shrink-0">{money(l.amount, cur)}</span>
            </li>
          ))}
        </ul>
        <div className="mt-2 border-t border-border pt-2 text-sm tnum">
          {doc.adjustments.map((a) => (
            <p key={a.label} className="flex justify-between py-0.5 text-muted-foreground">
              <span>{a.label}</span>
              <span>{a.kind === 'subtotal' ? money(a.amount, cur) : `${a.amount < 0 ? '−' : '+'}${money(Math.abs(a.amount), cur)}`}</span>
            </p>
          ))}
          <p className="mt-1 flex items-baseline justify-between">
            <span className="font-medium">Total</span>
            <span className="font-display text-2xl font-semibold">{money(doc.total, cur)}</span>
          </p>
        </div>
      </ReviewCard>

      <ReviewCard title="Quote" onEdit={() => onEdit('customer')}>
        <dl>
          {row('Number', doc.number)}
          {row('Date', doc.date)}
          {row('Valid until', doc.validUntil)}
          {row('Notes', doc.notes)}
        </dl>
      </ReviewCard>

      <ReviewCard title="From" onEdit={() => onEdit('customer')}>
        <dl>
          {row('Business', doc.business.name)}
          {row('Contact', doc.business.contactLines.join('\n'))}
        </dl>
      </ReviewCard>
    </div>
  );
}

/** Step 4: the PDF is ready; pick how to send it. */
export function SendStep() {
  const { store, act, result, version } = useQuote();
  const [used, setUsed] = useState(() => new Set()); // ways already tapped show a check
  const [busy, setBusy] = useState(false);
  const share = canShareFiles();
  const cached = useRef(null); // { key, blob, name }

  const buildDoc = () => buildQuoteDocument({ config: store.config, quote: store.quote, result, business: store.business, details: store.quote.details });
  const doc = store.quote.details ? buildDoc() : null;
  const key = JSON.stringify([store.quote, store.business, store.config]); // includes the layout
  const layout = layoutOrDefault(store.business.pdfLayout);
  const pickLayout = (id) => act((st) => st.updateBusiness((b) => { b.pdfLayout = id; }));

  async function buildPdf() {
    if (cached.current?.key === key) return cached.current;
    const d = buildDoc();
    const blob = await createQuotePdf(d, layout);
    cached.current = { key, blob, name: quoteFileName(d) };
    return cached.current;
  }

  useEffect(() => { preloadPdf().catch(() => {}); }, []);
  useEffect(() => {
    if (!share || !doc) return;
    const t = setTimeout(() => { buildPdf().catch(() => {}); }, 300);
    return () => clearTimeout(t);
  }, [version]); // eslint-disable-line react-hooks/exhaustive-deps

  // way: the card to tick (Share can end in a download, but its card still gets the check).
  const done = (action, msg, way = action) => {
    setUsed((u) => new Set(u).add(way));
    act((st) => st.markQuoteSent());
    track(action);
    toast.success(msg);
  };

  async function onDownload() {
    setBusy(true);
    try {
      const { blob, name } = await buildPdf();
      downloadBlob(blob, name);
      done('download', `Downloaded ${name}`);
    } catch {
      toast.error('Something went wrong making the PDF. Try again.');
    } finally {
      setBusy(false);
    }
  }

  async function onShare() {
    const fresh = cached.current?.key === key ? cached.current : null;
    if (!fresh) {
      setBusy(true);
      try { await buildPdf(); toast('Ready. Tap Share again to send it.'); } catch { toast.error('Something went wrong making the PDF. Try again.'); }
      setBusy(false);
      return;
    }
    try {
      await navigator.share({ files: [new File([fresh.blob], fresh.name, { type: 'application/pdf' })], title: `Service Quote ${doc.number}` });
      done('share', 'Shared');
    } catch (err) {
      if (err?.name === 'AbortError') return;
      downloadBlob(fresh.blob, fresh.name);
      done('download', "Sharing didn't work here, so the PDF was downloaded instead.", 'share');
    }
  }

  async function onCopy() {
    try {
      await copyText(quoteToText(buildDoc()));
      done('copy', 'Copied. Paste it into a text or email.');
    } catch {
      toast.error('Could not copy on this device.');
    }
  }

  if (!doc) return null;
  const who = doc.customer.name || 'your customer';
  const email = customerEmail(doc.customer.contact);
  const phone = customerPhone(doc.customer.contact);
  const pick = (fn) => () => fn?.();

  // Each way to send, in the order most owners use them. Links open the phone's own apps.
  const ways = [
    share && { key: 'share', icon: Share2, label: 'Share PDF', hint: 'Pick any app, with the PDF attached', onClick: pick(onShare) },
    { key: 'text', icon: MessageSquare, label: 'Text', hint: phone ? `To ${doc.customer.contact}` : 'Opens your messages app', href: textLink(doc), onClick: pick(() => done('text', 'Opening your messages app')) },
    { key: 'email', icon: Mail, label: 'Email', hint: email ? `To ${email}` : 'Opens your email app', href: emailLink(doc), onClick: pick(() => done('email', 'Opening your email app')) },
    { key: 'download', icon: Download, label: 'Download PDF', hint: 'Save it to attach yourself', onClick: pick(onDownload) },
    { key: 'copy', icon: Copy, label: 'Copy as text', hint: 'Paste it anywhere', onClick: pick(onCopy) },
  ].filter(Boolean);

  return (
    <div className="space-y-5">
      <div>
        <h2 className="font-display text-3xl font-semibold">Ready to send</h2>
        <p className="text-muted-foreground">Your PDF is ready. Pick how to send it to {who}. It's shown below.</p>
      </div>


      <ul className="grid gap-2 sm:grid-cols-2">
        {ways.map((w, i) => {
          const Icon = w.icon;
          const inner = (
            <>
              <span className={cn('grid size-11 shrink-0 place-items-center rounded-sm', 'bg-tile text-tile-foreground')}><Icon className="size-5" strokeWidth={1.75} /></span>
              <span className="min-w-0 flex-1 leading-tight">
                <span className="block font-medium">{w.label}</span>
                <span className="block truncate text-sm text-muted-foreground">{w.hint}</span>
              </span>
              {/* The arrow turns into a check once this way has been used. */}
              <span className="relative grid size-5 shrink-0 place-items-center" aria-hidden="true">
                <ChevronRight className={cn('absolute size-4 text-muted-foreground transition-[opacity,transform] duration-300', used.has(w.key) && 'scale-50 opacity-0')} />
                <Check className={cn('absolute size-5 text-go transition-[opacity,transform] duration-300', used.has(w.key) ? 'scale-100 opacity-100' : 'scale-50 opacity-0')} strokeWidth={2.5} />
              </span>
            </>
          );
          const cls = 'press-soft flex w-full items-center gap-3 rounded-sm surface p-3 text-left hover:bg-accent disabled:opacity-60';
          return (
            <li key={w.key} className="anim-in" style={{ animationDelay: `${i * 40}ms` }}>
              {w.href
                ? <a href={w.href} onClick={w.onClick} className={cls}>{inner}</a>
                : <button type="button" onClick={w.onClick} disabled={busy} className={cls}>{inner}</button>}
            </li>
          );
        })}
      </ul>

      {/* The layout picker: the preview below and the PDF that goes out follow it. */}
      <div>
        <p className="mb-2 text-sm text-muted-foreground" id="layout-label">PDF layout</p>
        <div role="radiogroup" aria-labelledby="layout-label" className="grid grid-cols-4 gap-2">
          {LAYOUTS.map((l) => (
            <button
              key={l.id}
              type="button"
              role="radio"
              aria-checked={layout === l.id}
              onClick={() => pickLayout(l.id)}
              className={cn(
                'press flex flex-col items-center gap-1.5 rounded-sm p-2 text-xs font-medium',
                layout === l.id ? 'bg-primary/15 text-foreground' : 'surface text-muted-foreground hover:bg-accent hover:text-foreground',
              )}
            >
              <LayoutThumb id={l.id} />
              {l.label}
            </button>
          ))}
        </div>
      </div>

      {/* Keyed by layout, so a new layout fades in rather than snapping. */}
      <div key={layout} className="anim-fade"><QuotePreview doc={doc} layout={layout} /></div>
    </div>
  );
}

/** A tiny sketch of each layout for the picker. */
function LayoutThumb({ id }) {
  const bar = 'h-[3px] rounded-full bg-[#c9ced6]';
  return (
    <span aria-hidden="true" className={cn('relative flex h-14 w-11 flex-col gap-[3px] overflow-hidden rounded-[3px] bg-white p-1.5', id === 'modern' && 'border-l-[3px] border-[#2f6fd0]')}>
      {id === 'bold' && <span className="-mx-1.5 -mt-1.5 mb-0.5 h-3.5 bg-[#0f1a2b]" />}
      {id === 'classic' && <span className="flex justify-between"><span className="h-[3px] w-3 rounded-full bg-[#17202a]" /><span className="h-[4px] w-4 rounded-full bg-[#17202a]" /></span>}
      {id === 'modern' && <span className="h-[5px] w-6 rounded-full bg-[#17202a]" />}
      {id === 'modern' && <span className="flex gap-[3px]"><span className="h-2 flex-1 rounded-[2px] bg-[#eef0f3]" /><span className="h-2 flex-1 rounded-[2px] bg-[#eef0f3]" /></span>}
      {id === 'compact' && <span className="h-[4px] rounded-[1px] bg-[#17202a]" />}
      <span className={bar} />
      <span className={cn(bar, id === 'compact' && 'bg-[#e4e7eb]')} />
      <span className={bar} />
      <span className={cn('mt-auto ml-auto h-[4px] w-4 rounded-full', id === 'modern' ? 'bg-[#2f6fd0]' : id === 'bold' ? 'bg-[#bcd3f2]' : 'bg-[#17202a]')} />
    </span>
  );
}
