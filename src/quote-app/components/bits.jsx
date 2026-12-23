/** Small shared pieces: segmented picker, number box with unit, field label. */
import { useId, useLayoutEffect, useRef, useState } from 'react';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';
import { logoMark } from '@/brand/logo.js';

/**
 * One-of-several picker: the choices sit in one dark strip and the chosen one
 * fills light blue, like the main buttons.
 */
export function Segments({ label, value, options, onChange, className }) {
  const id = useId();
  return (
    <div className={className}>
      {label && <p id={id} className="mb-2 text-sm font-medium">{label}</p>}
      <ToggleGroup
        type="single"
        value={value}
        onValueChange={(v) => v && onChange(v)}
        aria-labelledby={label ? id : undefined}
        spacing={0.75}
        className={trackClass}
        style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}
      >
        <SlideMark />
        {options.map((o) => (
          <ToggleGroupItem
            key={o.value}
            value={o.value}
            aria-label={o.aria ?? o.label}
            className={segmentClass}
          >
            <span className="flex flex-col items-center leading-tight">
              <span className="font-medium">{o.label}</span>
              {o.note && <span className="text-xs font-normal opacity-75">{o.note}</span>}
            </span>
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
    </div>
  );
}

/**
 * The blue highlight in a strip, as its own layer: it slides to the chosen
 * choice (a transform, so it stays smooth) instead of the choice filling in.
 * Put it first inside the strip; it finds the choice with data-state="on".
 * With nothing chosen (a typed size that matches no quick size) it fades out.
 */
export function SlideMark() {
  const ref = useRef(null);
  const [box, setBox] = useState(null);
  // Slides only between placements: the first placement (and one after a
  // resize) is drawn in place, then sliding is switched on straight away,
  // without waiting for a frame, so the very first tap slides too.
  const [ready, setReady] = useState(false);
  const measure = () => {
    const on = ref.current?.parentElement?.querySelector(':scope > [data-state="on"]');
    const next = on ? { x: on.offsetLeft, y: on.offsetTop, w: on.offsetWidth, h: on.offsetHeight } : null;
    setBox((b) => {
      if (!next) return !b || b.hidden ? b : { ...b, hidden: true }; // keep its place, faded out
      if (!b) setReady(false); // first time anything is chosen: appear in place
      const same = b && !b.hidden && b.x === next.x && b.y === next.y && b.w === next.w && b.h === next.h;
      return same ? b : next;
    });
  };
  useLayoutEffect(measure); // after every render: the choice may have changed
  useLayoutEffect(() => {
    const track = ref.current?.parentElement;
    if (!track) return undefined;
    let first = true; // the observer always reports once on start; that isn't a resize
    const ro = new ResizeObserver(() => {
      if (first) { first = false; return; }
      setReady(false);
      measure();
    });
    ro.observe(track);
    return () => ro.disconnect();
  }, []);
  useLayoutEffect(() => {
    if (box && !ready) {
      ref.current?.getBoundingClientRect(); // lay out this placement first
      setReady(true);
    }
  }, [box, ready]);
  return (
    <span
      ref={ref}
      aria-hidden="true"
      className={cn('slide-mark pointer-events-none absolute top-0 left-0 rounded-[3px] bg-go', ready && 'is-ready')}
      style={box ? { width: box.w, height: box.h, transform: `translate(${box.x}px, ${box.y}px)`, opacity: box.hidden ? 0 : 1 } : { opacity: 0 }}
    />
  );
}

/** The dark strip a picker's choices sit in. */
export const trackClass = 'relative grid w-full rounded-sm bg-track p-[3px]';

/** One choice in the strip. Also used by the quick size buttons. */
export const segmentClass = cn(
  'h-auto min-h-control rounded-[3px] border-0 bg-transparent px-2 py-1.5 text-sm text-muted-foreground press',
  'hover:bg-accent/60 hover:text-foreground',
  // The chosen one's blue comes from SlideMark underneath, so it stays see-through.
  'relative z-[1] data-[state=on]:bg-transparent data-[state=on]:text-go-ink data-[state=on]:font-semibold data-[state=on]:hover:bg-transparent',
);

/** Text box for numbers with a unit or currency beside it. Selects all on tap so it's quick to replace. */
export function NumberBox({ id, value, onChange, prefix, suffix, placeholder, className, invalid, ...rest }) {
  return (
    <div
      className={cn(
        'flex h-control items-center rounded-sm border border-transparent bg-input/30 transition-[border-color,box-shadow] duration-150 focus-within:border-ring focus-within:ring-3 focus-within:ring-ring/50',
        invalid && 'border-destructive',
        className,
      )}
    >
      {prefix && <span className="pl-3 text-sm text-muted-foreground">{prefix}</span>}
      <Input
        id={id}
        type="text"
        inputMode="decimal"
        autoComplete="off"
        value={value ?? ''}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
        onFocus={(e) => { const el = e.target; setTimeout(() => el.select(), 0); }}
        aria-invalid={invalid || undefined}
        className="h-full min-w-0 flex-1 border-0 bg-transparent px-2.5 text-base shadow-none tnum focus-visible:ring-0"
        {...rest}
      />
      {suffix && <span className="pr-3 text-sm whitespace-nowrap text-muted-foreground">{suffix}</span>}
    </div>
  );
}

export function Field({ label, htmlFor, hint, children, className }) {
  return (
    <div className={cn('space-y-1.5', className)}>
      <label htmlFor={htmlFor} className="block text-sm font-medium">{label}</label>
      {children}
      {hint && <p className="text-sm text-muted-foreground">{hint}</p>}
    </div>
  );
}

/** The QuoteTruck truck mark (same drawing as src/brand/logo.js). */
export function LogoMark({ size = 28, className }) {
  return <span className={cn('inline-flex shrink-0', className)} dangerouslySetInnerHTML={{ __html: logoMark(size, '') }} />;
}

/** True when the person asked their device for less motion. */
export const reducedMotion = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * A card's details that ease open and shut (.fold in app.css; not "collapse", which is a Tailwind class that hides things). They stay
 * mounted while closing so the close can play, then unmount; while closed or
 * closing they are inert, so keyboard focus can't land in them.
 */
export function Collapse({ open, children }) {
  const [mounted, setMounted] = useState(open);
  const [shown, setShown] = useState(open);
  const ref = useRef(null);
  if (open && !mounted) setMounted(true); // mount at once, drawn closed

  // Opening: the closed state is laid out first (reading its size forces that),
  // then it is marked open, so the height eases from 0. No waiting on frames.
  useLayoutEffect(() => {
    if (open && mounted && !shown) {
      ref.current?.getBoundingClientRect();
      setShown(true);
    }
  }, [open, mounted, shown]);

  // Closing: ease shut straight away (before the next paint), then unmount.
  useLayoutEffect(() => {
    if (open) return undefined;
    setShown(false);
    const t = setTimeout(() => setMounted(false), reducedMotion() ? 0 : 240);
    return () => clearTimeout(t);
  }, [open]);

  if (!mounted) return null;
  return (
    <div ref={ref} className="fold" data-open={shown}>
      <div inert={!open || undefined}><div>{children}</div></div>
    </div>
  );
}

/**
 * Removing a card: it fades out (.anim-out) and is taken off after that.
 * Returns [leaving, leave(fn)].
 */
export function useLeave() {
  const [leaving, setLeaving] = useState(false);
  const leave = (fn) => {
    if (reducedMotion()) return fn();
    setLeaving(true);
    setTimeout(fn, 160);
  };
  return [leaving, leave];
}
