/** Small shared pieces: segmented picker, number box with unit, field label. */
import { useId } from 'react';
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

/** The dark strip a picker's choices sit in. */
export const trackClass = 'grid w-full rounded-[10px] border border-track-border bg-track p-[3px]';

/** One choice in the strip. Also used by the quick size buttons. */
export const segmentClass = cn(
  'h-auto min-h-10 rounded-[7px] border-0 bg-transparent px-2 py-1.5 text-sm text-clean-200 transition-colors',
  'hover:bg-white/5 hover:text-foreground',
  'data-[state=on]:bg-go data-[state=on]:text-go-ink data-[state=on]:font-semibold data-[state=on]:hover:bg-go-hover',
);

/** Text box for numbers with a unit or currency beside it. Selects all on tap so it's quick to replace. */
export function NumberBox({ id, value, onChange, prefix, suffix, placeholder, className, invalid, ...rest }) {
  return (
    <div
      className={cn(
        'flex h-11 items-center rounded-lg border border-input bg-card dark:bg-input/30 focus-within:border-go focus-within:ring-[3px] focus-within:ring-go/25',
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
        className="h-full min-w-0 flex-1 border-0 bg-transparent dark:bg-transparent px-2.5 text-base shadow-none tnum focus-visible:ring-0"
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
