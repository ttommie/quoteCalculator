/**
 * Step 3, Review: every detail of the quote as plain text, each part with an
 * Edit link back to where it's set.
 * Step 4, Send: every way to send it, listed (Share PDF, Text, Email, Download
 * and Copy), and the PDF itself under them.
 * The PDF is made ahead of time on phones that can share, because iPhones only
 * allow sharing straight after a tap.
 */
import { useEffect, useRef, useState } from 'react';
import { ChevronRight, Copy, Download, Mail, MessageSquare, Pencil, Share2 } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { buildQuoteDocument, quoteFileName } from '@/quote/document.js';
import { quoteToText } from '@/quote/text.js';
import { customerEmail, customerPhone, emailLink, textLink } from '@/quote/send-links.js';
import { createQuotePdf, preloadPdf } from '@/quote/pdf.js';
import { money } from '@/ui/format.js';
import { track } from '@/track.js';
import site from '../../../site.config.js';
import { canShareFiles, copyText, downloadBlob } from '../lib/share.js';
import { cn } from '@/lib/utils';
import { useQuote } from '../state.js';

function QuotePreview({ doc }) {
  const cur = doc.currency;
  return (
    <article className="light rounded-lg bg-white p-5 text-[13px] leading-snug text-grime-900 shadow-[0_1px_2px_rgb(28_29_26/0.08),0_12px_32px_rgb(28_29_26/0.10)] sm:p-8" aria-label="Quote preview">
      <header className="flex items-start justify-between gap-4 border-b border-border pb-4">
        <div className="min-w-0">
          {doc.business.logo && <img src={doc.business.logo.dataUrl} alt="" className="mb-2 max-h-12 max-w-32 object-contain" />}
          <p className="text-base font-semibold">{doc.business.name}</p>
          {doc.business.tagline && <p className="text-xs text-muted-foreground">{doc.business.tagline}</p>}
          <p className="mt-1 text-xs text-muted-foreground">{doc.business.contactLines.join(' · ')}</p>
        </div>
        <div className="shrink-0 text-right text-xs">
          <p className="font-display mb-1 text-2xl font-bold">Service Quote</p>
          <p className="font-mono">{doc.number}</p>
          <p className="text-muted-foreground">{doc.date}</p>
          {doc.validUntil && <p className="text-muted-foreground">Valid until {doc.validUntil}</p>}
        </div>
      </header>
      {(doc.customer.name || doc.customer.contact || doc.customer.address) && (
        <div className="border-b border-border py-3">
          <p className="text-xs text-muted-foreground">Prepared for</p>
          <p className="font-medium">{doc.customer.name}</p>
          {doc.customer.contact && <p className="text-xs">{doc.customer.contact}</p>}
          {doc.customer.address && <p className="text-xs whitespace-pre-line">{doc.customer.address}</p>}
        </div>
      )}
      <ul className="divide-y divide-border tnum">
        {doc.lines.map((l, i) => (
          <li key={i} className={l.sub ? 'flex justify-between py-1.5 pl-4 text-muted-foreground' : 'flex justify-between py-2'}>
            <span>{l.label}{l.detail && <span className="block text-xs text-muted-foreground">{l.detail}</span>}</span>
            <span>{money(l.amount, cur)}</span>
          </li>
        ))}
      </ul>
      <div className="ml-auto max-w-64 border-t-2 border-grime-900 pt-2 tnum">
        {doc.adjustments.map((a) => (
          <p key={a.label} className={'flex justify-between py-0.5'}>
            <span>{a.label}</span>
            <span>{a.kind === 'subtotal' ? money(a.amount, cur) : `${a.amount < 0 ? '−' : '+'}${money(Math.abs(a.amount), cur)}`}</span>
          </p>
        ))}
        <p className="mt-1 flex items-baseline justify-between">
          <span className="font-semibold">Total</span>
          <span className="font-display text-2xl font-bold">{money(doc.total, cur)}</span>
        </p>
      </div>
      {doc.notes && <div className="mt-4"><p className="font-semibold">Notes</p><p className="whitespace-pre-line">{doc.notes}</p></div>}
      {doc.terms && <div className="mt-4"><p className="font-semibold">Terms</p><p className="text-xs text-muted-foreground">{doc.terms}</p></div>}
      <p className="mt-6 flex gap-6 text-xs text-muted-foreground"><span className="flex-1 border-t border-grime-500 pt-1">Accepted by</span><span className="w-28 border-t border-grime-500 pt-1">Date</span></p>
    </article>
  );
}

/** One block of the review: a title, an Edit link back to the step it came from, and its rows. */
function ReviewCard({ title, onEdit, children }) {
  return (
    <section className="rounded-xl border border-border bg-card" aria-label={title}>
      <div className="flex items-center justify-between border-b border-border px-4 py-2.5">
        <h3 className="text-sm font-medium text-muted-foreground">{title}</h3>
        {onEdit && (
          <button type="button" onClick={onEdit} className="-mr-2 inline-flex items-center gap-1.5 rounded px-2 py-1 text-sm text-muted-foreground transition-colors hover:text-foreground">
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
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const share = canShareFiles();
  const cached = useRef(null); // { key, blob, name }

  const buildDoc = () => buildQuoteDocument({ config: store.config, quote: store.quote, result, business: store.business, details: store.quote.details });
  const doc = store.quote.details ? buildDoc() : null;
  const key = JSON.stringify([store.quote, store.business, store.config]);

  async function buildPdf() {
    if (cached.current?.key === key) return cached.current;
    const d = buildDoc();
    const blob = await createQuotePdf(d);
    cached.current = { key, blob, name: quoteFileName(d) };
    return cached.current;
  }

  useEffect(() => { preloadPdf().catch(() => {}); }, []);
  useEffect(() => {
    if (!share || !doc) return;
    const t = setTimeout(() => { buildPdf().catch(() => {}); }, 300);
    return () => clearTimeout(t);
  }, [version]); // eslint-disable-line react-hooks/exhaustive-deps

  const done = (action, msg) => {
    act((st) => st.markQuoteSent());
    track(action);
    setSent(true);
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
      done('download', "Sharing didn't work here, so the PDF was downloaded instead.");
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
              <span className={cn('grid size-11 shrink-0 place-items-center rounded-lg', i === 0 ? 'bg-go text-go-ink' : 'bg-tile text-tile-foreground')}><Icon className="size-5" strokeWidth={1.75} /></span>
              <span className="min-w-0 flex-1 leading-tight">
                <span className="block font-medium">{w.label}</span>
                <span className="block truncate text-sm text-muted-foreground">{w.hint}</span>
              </span>
              <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
            </>
          );
          const cls = 'flex w-full items-center gap-3 rounded-xl border border-border bg-card p-3 text-left transition-colors hover:border-go/60 hover:bg-[#172435] disabled:opacity-60';
          return (
            <li key={w.key}>
              {w.href
                ? <a href={w.href} onClick={w.onClick} className={cls}>{inner}</a>
                : <button type="button" onClick={w.onClick} disabled={busy} className={cls}>{inner}</button>}
            </li>
          );
        })}
      </ul>

      {sent && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-card p-4">
          <p className="text-sm">
            Quote {doc.number} is on its way.
            {site.feedbackUrl && <> <a className="font-medium text-go-text underline underline-offset-2" href={site.feedbackUrl} target="_blank" rel="noopener">How did it go?</a></>}
          </p>
        </div>
      )}

      <QuotePreview doc={doc} />
    </div>
  );
}
