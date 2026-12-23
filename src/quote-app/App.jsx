/**
 * The quote maker: one task per screen (Jobs, Customer, Review, Send) in one centered
 * column, the same on phones and desktop, with the total and the Next button
 * pinned to the bottom of the screen.
 */
import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Moon, Plus, SlidersHorizontal, Sun } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { Toaster } from '@/components/ui/sonner';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { QuoteContext, STEPS, useQuote, useQuoteState, useStep } from './state.js';
import { LogoMark } from './components/bits.jsx';
import { EXTRAS_TAB, JobPicker } from './components/JobPicker.jsx';
import { JobCard } from './components/JobCard.jsx';
import { CustomLineCard, useActiveExtras } from './components/Extras.jsx';
import { TotalBar } from './components/Total.jsx';
const PricesSheet = lazy(() => import('./components/PricesSheet.jsx').then((m) => ({ default: m.PricesSheet })));
const CustomerStep = lazy(() => import('./components/CustomerStep.jsx').then((m) => ({ default: m.CustomerStep })));
const SendStep = lazy(() => import('./components/SendStep.jsx').then((m) => ({ default: m.SendStep })));
const ReviewStep = lazy(() => import('./components/SendStep.jsx').then((m) => ({ default: m.ReviewStep })));

/** Opens My prices. It sits on the Jobs screen, so the site's nav bar stays the same on every page. */
function PricesButton({ onPrices }) {
  return (
    <Button variant="outline" size="sm" className="shrink-0" onClick={onPrices} onPointerEnter={() => import('./components/PricesSheet.jsx')}>
      <SlidersHorizontal /> My prices
    </Button>
  );
}

function JobsStep({ openUid, setOpenUid, onAdd, onNewQuote, onPrices }) {
  const { store, act, result } = useQuote();
  const [picking, setPicking] = useState(false);
  const [pickTab, setPickTab] = useState(undefined);
  const jobs = store.quote.jobs;
  const custom = store.quote.customLines;
  const extras = useActiveExtras();
  const empty = jobs.length === 0 && custom.length === 0;
  // Cards already on the list when the step opened don't animate; ones added after do.
  const seen = useRef(null);
  seen.current ??= new Set([...jobs, ...custom].map((x) => x.uid));
  const isNew = (uid) => !seen.current.has(uid);

  const openPicker = (tab) => { setPickTab(tab); setPicking(true); };
  const onExtraDone = (message) => {
    setPicking(false);
    toast.success(message);
  };

  // The discount, shown under the jobs. Tapping it opens the Extras tab.
  const extrasRow = extras.length > 0 && (
    <button
      type="button"
      onClick={() => openPicker(EXTRAS_TAB)}
      className="press-soft mt-3 flex w-full items-center gap-3 rounded-sm surface px-4 py-3 text-left hover:bg-accent"
    >
      <span className="min-w-0 flex-1 leading-tight">
        <span className="block text-sm text-muted-foreground">Extras</span>
        <span className="block truncate font-medium">{extras.join(' · ')}</span>
      </span>
      <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
    </button>
  );

  const sheet = (
    <Sheet open={picking} onOpenChange={setPicking}>
      <SheetContent side="bottom" className="max-h-[85dvh] gap-0 overflow-y-auto rounded-t-lg p-0">
        <SheetHeader className="border-b border-border">
          <SheetTitle className="font-display text-2xl">Add a job</SheetTitle>
          <SheetDescription className="sr-only">Pick a job type to add to the quote</SheetDescription>
        </SheetHeader>
        <div className="p-4 pb-8">
          <JobPicker initialTab={pickTab} onExtraDone={onExtraDone} onPick={(id) => { setPicking(false); onAdd(id); }} />
        </div>
      </SheetContent>
    </Sheet>
  );

  return (
    <div>
      {empty ? (
        <>
          <div className="mb-1 flex items-center justify-between gap-3">
            <h2 className="font-display text-3xl font-semibold">What are you washing?</h2>
            <PricesButton onPrices={onPrices} />
          </div>
          <p className="mb-5 text-muted-foreground">Add your first job to start the quote.</p>
          <button
            type="button"
            onClick={() => openPicker()}
            className="press-soft group flex w-full items-center gap-4 rounded-sm surface p-5 text-left hover:bg-accent"
          >
            <span className="grid size-12 shrink-0 place-items-center rounded-sm bg-primary text-primary-foreground transition-colors group-hover:bg-primary/85">
              <Plus className="size-6" strokeWidth={2.25} />
            </span>
            <span className="leading-tight">
              <span className="block text-lg font-semibold">Add a job</span>
              <span className="block text-sm text-muted-foreground">Driveways, house washes, decks, roofs and more</span>
            </span>
          </button>
          {extrasRow}
        </>
      ) : (
        <>
          <div className="mb-3 flex items-center justify-between gap-3">
            <h2 className="font-display text-3xl font-semibold">Jobs</h2>
            <div className="flex items-center gap-1">
              <Button variant="ghost" size="sm" className="text-muted-foreground" onClick={onNewQuote}>New quote</Button>
              <PricesButton onPrices={onPrices} />
            </div>
          </div>
          <div className="space-y-2">
            {jobs.map((job) => (
              <JobCard
                key={job.uid}
                job={job}
                priced={result.jobs.find((j) => j.uid === job.uid)}
                open={openUid === job.uid}
                isNew={isNew(job.uid)}
                onToggle={() => setOpenUid(openUid === job.uid ? null : job.uid)}
              />
            ))}
            {custom.map((line) => <CustomLineCard key={line.uid} line={line} isNew={isNew(line.uid)} open={openUid === line.uid} onToggle={() => setOpenUid(openUid === line.uid ? null : line.uid)} />)}
          </div>
          {extrasRow}
          <Button variant="outline" size="lg" className="mt-3 w-full" onClick={() => openPicker()}>
            <Plus /> Add a job
          </Button>
        </>
      )}
      {sheet}
    </div>
  );
}

/**
 * Above each step: a way back, where you are, and a thin bar per step. A bar you
 * can reach is a button that jumps to that step.
 */
function StepHeader({ step, canReach, go }) {
  const index = STEPS.findIndex((s) => s.id === step);
  const prev = STEPS[index - 1];
  return (
    <nav aria-label="Quote steps" className="mb-6">
      <div className="mb-3 flex h-9 items-center justify-between text-sm">
        {prev ? (
          <button type="button" onClick={() => go(prev.id)} className="press -ml-2 inline-flex h-control items-center gap-1 rounded-sm px-2 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground">
            <ChevronLeft className="size-4" aria-hidden="true" /> {prev.label}
          </button>
        ) : <span />}
        <span className="text-muted-foreground">Step {index + 1} of {STEPS.length}</span>
      </div>
      <ol className="grid gap-1.5" style={{ gridTemplateColumns: `repeat(${STEPS.length}, minmax(0, 1fr))` }}>
        {STEPS.map((s, i) => (
          <li key={s.id}>
            <button
              type="button"
              disabled={!canReach(s.id) || i === index}
              onClick={() => go(s.id)}
              aria-current={i === index ? 'step' : undefined}
              aria-label={`${s.label}${i < index ? ' (done)' : ''}`}
              className="group block w-full py-1 disabled:cursor-default"
            >
              <span className={cn('block h-1.5 rounded-full transition-colors duration-300', i <= index ? 'bg-primary' : 'bg-foreground/10', i < index && 'group-hover:bg-primary/85')} />
            </button>
          </li>
        ))}
      </ol>
    </nav>
  );
}

const BASE = import.meta.env.BASE_URL; // '/' or '/quoteCalculator/' on GitHub Pages

export default function App({ store }) {
  const q = useQuoteState(store);
  const { result, act } = q;
  const [step, go] = useStep();
  const firstStep = useRef(step);
  const stepMoved = useRef(false);
  if (step !== firstStep.current) stepMoved.current = true;
  const [openUid, setOpenUid] = useState(null);
  const [prices, setPrices] = useState(false);
  const [pricesUsed, setPricesUsed] = useState(false); // load My prices on first open
  const [confirmNew, setConfirmNew] = useState(false);
  const [fromReview, setFromReview] = useState(false); // came here from an Edit on Review, so Next goes straight back
  const [businessError, setBusinessError] = useState('');
  const handledLink = useRef(false);

  const hasLines = result.jobs.length + result.customLines.length > 0;
  const businessOk = !!store.business.businessName?.trim();
  const canReach = useCallback((id) => id === 'jobs' || (hasLines && (id === 'customer' || businessOk)), [hasLines, businessOk]);

  const addJob = useCallback((serviceId) => {
    if (!store.config.services.some((s) => s.id === serviceId)) return;
    const job = store.newJob(serviceId);
    act((st) => st.updateQuote((qq) => qq.jobs.push(job)));
    setOpenUid(job.uid);
    requestAnimationFrame(() => document.getElementById(`job-${job.uid}`)?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }));
  }, [store, act]);

  // Links from the guides, like /quote/?job=driveway: add that job once, then tidy the address.
  useEffect(() => {
    if (handledLink.current) return;
    handledLink.current = true;
    const params = new URLSearchParams(location.search);
    const job = params.get('job');
    if (!job) return;
    if (step !== 'jobs') go('jobs', { replace: true });
    addJob(job);
    params.delete('job');
    const rest = params.toString();
    history.replaceState(null, '', location.pathname + (rest ? `?${rest}` : ''));
  }, [addJob, go, step]);

  // Don't land on a step that isn't ready (e.g. a refresh on #review with no jobs).
  useEffect(() => {
    if (!canReach(step)) go(hasLines ? 'customer' : 'jobs', { replace: true });
  }, [step, canReach, go, hasLines]);

  useEffect(() => { if (businessOk) setBusinessError(''); }, [businessOk]);
  useEffect(() => { if (step === 'review' || step === 'send') setFromReview(false); }, [step]);

  // Fetch the next steps in the background once there's something to quote.
  useEffect(() => {
    if (!hasLines) return;
    const t = setTimeout(() => { import('./components/CustomerStep.jsx'); import('./components/SendStep.jsx'); }, 1500);
    return () => clearTimeout(t);
  }, [hasLines]);

  function next() {
    if (step === 'jobs') {
      if (!hasLines) { toast.error('Add a job to the quote first.'); return; }
      setOpenUid(null);
      go(fromReview && businessOk ? 'review' : 'customer');
    } else if (step === 'customer') {
      if (!businessOk) {
        setBusinessError('Add your business name so the customer knows who the quote is from.');
        requestAnimationFrame(() => document.getElementById('b-name')?.focus());
        return;
      }
      go('review');
    } else if (step === 'review') {
      go('send');
    }
  }
  const action = step === 'jobs'
    ? { label: fromReview && businessOk ? 'Back to Review' : 'Customer Details', onClick: next }
    : step === 'customer'
      ? { label: fromReview ? 'Back to Review' : 'Review', onClick: next }
      : step === 'review'
        ? { label: 'Generate PDF', onClick: next }
        : { label: 'New quote', onClick: () => setConfirmNew(true), quiet: true };

  function newQuote() {
    act((st) => st.clearQuote());
    setConfirmNew(false);
    setOpenUid(null);
    setFromReview(false);
    go('jobs');
  }

  return (
    <QuoteContext.Provider value={q}>
      {/* The same bar as every other page (build/site-plugin.js landingHeader).
          Here "Start a quote" is the current page, so it goes back to Jobs. */}
      <header className="border-b border-sidebar-border bg-sidebar">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
          <a href={`${BASE}`} className="flex items-center gap-2 font-display text-xl font-bold text-foreground" aria-label="QuoteTruck home">
            <LogoMark size={24} className="shrink-0" /><span>QuoteTruck</span>
          </a>
          <nav aria-label="Main" className="flex items-center gap-1 text-sm">
            <a href={`${BASE}`} className="inline-flex h-control items-center rounded-sm px-2.5 text-muted-foreground transition-colors hover:text-foreground sm:px-3">Home</a>
            <a href={`${BASE}pressure-washing-prices/`} className="hidden rounded-sm px-3 py-2 text-muted-foreground transition-colors hover:text-foreground sm:inline-block">Price guide</a>
            <a href={`${BASE}pressure-washing-quote-template/`} className="hidden rounded-sm px-3 py-2 text-muted-foreground transition-colors hover:text-foreground sm:inline-block">Quote template</a>
            <a
              href={`${BASE}quote/`}
              aria-current="page"
              className="ml-1 inline-flex h-control items-center whitespace-nowrap rounded-sm bg-primary px-3.5 font-semibold text-primary-foreground transition-colors hover:bg-primary/85 sm:px-4"
              onClick={(e) => { e.preventDefault(); go('jobs'); window.scrollTo({ top: 0, behavior: 'smooth' }); }}
            >
              <span className="sm:hidden">Quote</span><span className="hidden sm:inline">Start a quote</span>
            </a>
            <ThemeButton />
          </nav>
        </div>
      </header>

      <h1 className="sr-only">Pressure washing price calculator and quote maker</h1>

      <main className="mx-auto max-w-2xl px-4 pt-1 pb-40">
        <StepHeader step={step} canReach={canReach} go={go} />
        {/* Keyed by step, so each step fades up as it opens (not on the first page load, which main already does). */}
        <div key={step} className={stepMoved.current ? 'anim-in' : undefined}>
        {step === 'jobs' && <JobsStep openUid={openUid} setOpenUid={setOpenUid} onAdd={addJob} onNewQuote={() => setConfirmNew(true)} onPrices={() => { setPricesUsed(true); setPrices(true); }} />}
        <Suspense fallback={<div className="h-96" />}>
          {step === 'customer' && <CustomerStep businessError={businessError} />}
          {step === 'review' && <ReviewStep onEdit={(id) => { setFromReview(true); go(id); }} />}
          {step === 'send' && <SendStep />}
        </Suspense>
        </div>
      </main>

      <TotalBar next={action} />
      {pricesUsed && <Suspense fallback={null}><PricesSheet open={prices} onOpenChange={setPrices} /></Suspense>}

      <Dialog open={confirmNew} onOpenChange={setConfirmNew}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Start a new quote?</DialogTitle>
            <DialogDescription>This clears every job and extra on the current one. Your prices and business details stay.</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirmNew(false)}>Keep this quote</Button>
            <Button onClick={newQuote}>Start new quote</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Toaster position="top-center" theme="dark" />
    </QuoteContext.Provider>
  );
}

/* The sun/moon switch. The page head's script handles the click (data-theme-toggle)
   and remembers the choice; this only draws the button. */
function ThemeButton() {
  return (
    <button
      type="button"
      data-theme-toggle
      aria-label="Switch between light and dark"
      title="Light or dark"
      className="press inline-flex size-control shrink-0 items-center justify-center rounded-sm text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
    >
      <Moon className="size-4 dark:hidden" aria-hidden="true" />
      <Sun className="hidden size-4 dark:block" aria-hidden="true" />
    </button>
  );
}
