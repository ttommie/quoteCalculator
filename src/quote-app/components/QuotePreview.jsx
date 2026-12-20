/**
 * The quote as the customer will see it, on screen, in each of the PDF's
 * layouts (src/quote/pdf.js). Each layout here mirrors the PDF one, so what
 * the owner picks is what gets sent.
 */
import { money } from '@/ui/format.js';
import { cn } from '@/lib/utils';

const page = 'light rounded-lg bg-white text-[13px] leading-snug text-grime-900 shadow-[0_1px_2px_rgb(28_29_26/0.08),0_12px_32px_rgb(28_29_26/0.10)]';
const label = 'text-[10px] font-semibold tracking-wider text-muted-foreground uppercase';

/** Contact details two to a line, matching the PDF. */
const pairs = (lines) => lines.reduce((rows, l, i) => (i % 2 ? rows[rows.length - 1].push(l) : rows.push([l]), rows), []).map((r) => r.join(' · '));

const adjAmount = (a, cur) => (a.kind === 'subtotal' ? money(a.amount, cur) : `${a.amount < 0 ? '−' : '+'}${money(Math.abs(a.amount), cur)}`);

function Logo({ doc, className }) {
  return doc.business.logo ? <img src={doc.business.logo.dataUrl} alt="" className={cn('object-contain', className)} /> : null;
}

function Customer({ doc, title = 'Prepared for' }) {
  const c = doc.customer;
  if (!(c.name || c.contact || c.address)) return null;
  return (
    <div>
      <p className={label}>{title}</p>
      {c.name && <p className="mt-0.5 font-semibold">{c.name}</p>}
      {c.contact && <p className="text-xs">{c.contact}</p>}
      {c.address && <p className="text-xs whitespace-pre-line">{c.address}</p>}
    </div>
  );
}

/** Jobs with their detail, add-ons indented, a line between jobs. */
function Lines({ doc, head }) {
  return (
    <>
      {head}
      <ul className="divide-y divide-border tnum">
        {doc.lines.map((l, i) => (
          <li key={i} className={l.sub ? 'flex justify-between py-1.5 pl-4 text-muted-foreground' : 'flex justify-between gap-3 py-2'}>
            <span>{l.label}{l.detail && <span className="block text-xs text-muted-foreground">{l.detail}</span>}</span>
            <span>{money(l.amount, doc.currency)}</span>
          </li>
        ))}
      </ul>
    </>
  );
}

function Adjustments({ doc }) {
  return doc.adjustments.map((a) => (
    <p key={a.label} className="flex justify-between py-0.5">
      <span>{a.label}</span>
      <span>{adjAmount(a, doc.currency)}</span>
    </p>
  ));
}

function Closing({ doc }) {
  return (
    <>
      {doc.notes && <div className="mt-4"><p className="font-semibold">Notes</p><p className="whitespace-pre-line">{doc.notes}</p></div>}
      {doc.terms && <div className="mt-4"><p className="font-semibold">Terms</p><p className="text-xs text-muted-foreground">{doc.terms}</p></div>}
      <p className="mt-6 flex gap-6 text-xs text-muted-foreground"><span className="flex-1 border-t border-grime-500 pt-1">Accepted by</span><span className="w-28 border-t border-grime-500 pt-1">Date</span></p>
    </>
  );
}

function Classic({ doc }) {
  const cur = doc.currency;
  return (
    <article className={cn(page, 'p-5 sm:p-8')} aria-label="Quote preview, Classic layout">
      <header className="flex items-start justify-between gap-4 border-b border-border pb-4">
        <div className="min-w-0">
          <Logo doc={doc} className="mb-2 max-h-12 max-w-32" />
          <p className="text-base font-semibold">{doc.business.name}</p>
          {doc.business.tagline && <p className="text-xs text-muted-foreground">{doc.business.tagline}</p>}
          <div className="mt-1 text-xs text-muted-foreground">{pairs(doc.business.contactLines).map((l) => <p key={l}>{l}</p>)}</div>
        </div>
        <div className="shrink-0 text-right text-xs">
          <p className="font-display mb-1 text-2xl font-bold">Service Quote</p>
          <p className="font-mono">{doc.number}</p>
          <p className="text-muted-foreground">{doc.date}</p>
          {doc.validUntil && <p className="text-muted-foreground">Valid until {doc.validUntil}</p>}
        </div>
      </header>
      <div className="border-b border-border py-3 empty:hidden"><Customer doc={doc} /></div>
      <Lines doc={doc} />
      <div className="ml-auto max-w-64 border-t-2 border-grime-900 pt-2 tnum">
        <Adjustments doc={doc} />
        <p className="mt-1 flex items-baseline justify-between"><span className="font-semibold">Total</span><span className="font-display text-2xl font-bold">{money(doc.total, cur)}</span></p>
      </div>
      <Closing doc={doc} />
    </article>
  );
}

function Bold({ doc }) {
  const cur = doc.currency;
  return (
    <article className={cn(page, 'overflow-hidden')} aria-label="Quote preview, Bold layout">
      <header className="flex items-center justify-between gap-4 bg-[#0f1a2b] px-5 py-5 text-white sm:px-8">
        <div className="flex min-w-0 items-center gap-3">
          {doc.business.logo && <span className="grid size-12 shrink-0 place-items-center rounded-md bg-white p-1"><Logo doc={doc} className="max-h-10 max-w-10" /></span>}
          <div className="min-w-0">
            <p className="text-base font-semibold">{doc.business.name}</p>
            {doc.business.tagline && <p className="text-xs text-[#b2c4de]">{doc.business.tagline}</p>}
            <div className="text-xs text-[#d2def0]">{pairs(doc.business.contactLines).map((l) => <p key={l}>{l}</p>)}</div>
          </div>
        </div>
        <div className="shrink-0 text-right">
          <p className="font-display text-xl font-bold">SERVICE QUOTE</p>
          <p className="font-mono text-xs text-[#b2c4de]">{doc.number}</p>
        </div>
      </header>
      <div className="p-5 sm:p-8">
        <div className="flex items-start justify-between gap-4 pb-3">
          <Customer doc={doc} />
          <div className="ml-auto shrink-0 text-right text-xs">
            <p><span className="text-muted-foreground">Date</span> <span className="font-semibold">{doc.date}</span></p>
            {doc.validUntil && <p><span className="text-muted-foreground">Valid until</span> <span className="font-semibold">{doc.validUntil}</span></p>}
          </div>
        </div>
        <Lines doc={doc} head={<p className={cn(label, 'flex justify-between border-b-2 border-[#0f1a2b] pb-1')}><span>Job</span><span>Price</span></p>} />
        <div className="ml-auto max-w-64 border-t border-border pt-2 tnum">
          <Adjustments doc={doc} />
          <p className="mt-2 flex items-baseline justify-between rounded-md bg-[#e6f0fc] px-3 py-2 text-[#0f1a2b]"><span className="font-semibold">Total</span><span className="font-display text-2xl font-bold">{money(doc.total, cur)}</span></p>
        </div>
        <Closing doc={doc} />
      </div>
    </article>
  );
}

function Modern({ doc }) {
  const cur = doc.currency;
  const card = 'rounded-md bg-[#f3f4f6] p-3';
  const c = doc.customer;
  const hasCustomer = !!(c.name || c.contact || c.address);
  return (
    <article className={cn(page, 'border-l-[6px] border-[#2f6fd0] p-5 sm:p-8')} aria-label="Quote preview, Modern layout">
      <header className="flex items-start justify-between gap-4">
        <p className="font-display text-2xl font-bold whitespace-nowrap sm:text-3xl">Service Quote</p>
        <div className="shrink-0 pt-0.5 text-right text-xs">
          <p className="text-sm font-semibold">{doc.number}</p>
          <p className="text-muted-foreground">{doc.date}</p>
          {doc.validUntil && <p className="text-muted-foreground">Valid until {doc.validUntil}</p>}
        </div>
      </header>
      <div className={cn('mt-4 grid gap-3', hasCustomer && 'sm:grid-cols-2')}>
        <div className={cn(card, 'flex items-center gap-3')}>
          <Logo doc={doc} className="max-h-11 max-w-13 shrink-0" />
          <div className="min-w-0">
            <p className={label}>From</p>
            <p className="mt-0.5 font-semibold">{doc.business.name}</p>
            {pairs(doc.business.contactLines).map((l) => <p key={l} className="text-xs">{l}</p>)}
          </div>
        </div>
        {hasCustomer && <div className={card}><Customer doc={doc} title="For" /></div>}
      </div>
      <div className="mt-4">
        <Lines doc={doc} head={<p className={cn(label, 'flex justify-between rounded bg-[#f3f4f6] px-2 py-1.5')}><span>Job</span><span>Price</span></p>} />
      </div>
      <div className="ml-auto max-w-64 border-t border-border pt-2 tnum">
        <Adjustments doc={doc} />
        <p className="mt-1 flex items-baseline justify-between text-[#2f6fd0]"><span className="font-semibold">Total</span><span className="font-display text-3xl font-bold">{money(doc.total, cur)}</span></p>
      </div>
      <Closing doc={doc} />
    </article>
  );
}

function Compact({ doc }) {
  const cur = doc.currency;
  const c = doc.customer;
  const forLine = [c.name, c.contact, c.address?.replace(/\s*\n\s*/g, ', ')].filter(Boolean).join(' · ');
  return (
    <article className={cn(page, 'p-5 text-[12px] sm:p-8')} aria-label="Quote preview, Compact layout">
      <header className="flex flex-col gap-2 border-b border-grime-900 pb-3 sm:flex-row sm:items-start sm:justify-between sm:gap-4">
        <div className="flex min-w-0 items-center gap-3">
          <Logo doc={doc} className="max-h-8 max-w-20" />
          <div className="min-w-0">
            <p className="font-semibold">{doc.business.name}</p>
            <div className="text-[11px] text-muted-foreground">{pairs(doc.business.contactLines).map((l) => <p key={l}>{l}</p>)}</div>
          </div>
        </div>
        <div className="sm:shrink-0 sm:text-right">
          <p className="font-semibold">SERVICE QUOTE <span className="font-mono">{doc.number}</span></p>
          <p className="text-[11px] text-muted-foreground">{doc.date}</p>
          {doc.validUntil && <p className="text-[11px] text-muted-foreground">Valid until {doc.validUntil}</p>}
        </div>
      </header>
      {forLine && <p className="pt-3"><span className="font-semibold">For</span> {forLine}</p>}
      <table className="mt-3 w-full overflow-hidden rounded tnum">
        <thead>
          <tr className="bg-grime-900 text-left text-[10px] tracking-wider text-white uppercase">
            <th className="rounded-l px-2 py-1.5 font-semibold">Job</th>
            <th className="px-2 py-1.5 font-semibold">Details</th>
            <th className="rounded-r px-2 py-1.5 text-right font-semibold">Price</th>
          </tr>
        </thead>
        <tbody className="border-b border-border">
          {doc.lines.map((l, i) => (
            <tr key={i} className={cn(i % 2 === 1 && 'bg-[#f4f5f7]', l.sub && 'text-muted-foreground')}>
              <td className={cn('px-2 py-1.5 align-top', l.sub && 'pl-5')}>{l.sub ? `+ ${l.label}` : l.label}</td>
              <td className="px-2 py-1.5 align-top text-[11px] text-muted-foreground">{l.detail}</td>
              <td className="px-2 py-1.5 text-right align-top">{money(l.amount, cur)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="mt-2 ml-auto max-w-56 tnum">
        <Adjustments doc={doc} />
        <p className="mt-1.5 ml-auto w-fit rounded border-[1.5px] border-grime-900 px-3 py-1 text-base font-bold">Total {money(doc.total, cur)}</p>
      </div>
      <Closing doc={doc} />
    </article>
  );
}

const VIEWS = { classic: Classic, bold: Bold, modern: Modern, compact: Compact };

export function QuotePreview({ doc, layout = 'classic' }) {
  const View = VIEWS[layout] ?? Classic;
  return <View doc={doc} />;
}
