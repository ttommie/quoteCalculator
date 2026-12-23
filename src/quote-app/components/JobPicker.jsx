/**
 * Job picker: a tab for each group (Concrete & pavers, House, ...) and, under
 * it, that group's jobs as cards with the price shown large on the right. The
 * last tab, Extras, holds custom items and a discount.
 */
import { SlideMark } from './bits.jsx';
import { useState } from 'react';
import { groupBy, serviceRateLabel } from '@/ui/format.js';
import { JOB_ICONS } from '../jobs-meta.js';
import { splitLabel, useQuote } from '../state.js';
import { ExtrasPanel } from './Extras.jsx';

export const EXTRAS_TAB = 'Extras';

export function JobPicker({ onPick, onExtraDone, initialTab }) {
  const { store } = useQuote();
  const groups = [...groupBy(store.config.services, (s) => s.category), [EXTRAS_TAB, []]];
  const [tab, setTab] = useState(initialTab ?? groups[0]?.[0]);
  const list = (groups.find(([c]) => c === tab) ?? groups[0])?.[1] ?? [];

  return (
    <div>
      <div
        role="tablist"
        aria-label="Job type"
        className="relative mb-4 grid gap-[3px] rounded-sm bg-track p-[3px]"
        style={{ gridTemplateColumns: `repeat(${groups.length}, minmax(0, 1fr))` }}
      >
        <SlideMark />
        {groups.map(([category]) => {
          // Phones show the first word ("Concrete & pavers" -> "Concrete") so all tabs fit on one line.
          const short = category.split(/\s*(?:&|and)\s*/)[0];
          return (
            <button
              key={category}
              type="button"
              role="tab"
              aria-selected={category === tab}
              aria-label={category}
              onClick={() => setTab(category)}
              data-state={category === tab ? 'on' : 'off'}
              className={`press relative z-[1] h-control truncate rounded-[3px] px-1 text-sm ${category === tab ? 'font-semibold text-go-ink' : 'text-muted-foreground hover:bg-accent/60'}`}
            >
              <span className="sm:hidden">{short}</span>
              <span className="hidden sm:inline">{category}</span>
            </button>
          );
        })}
      </div>

      {tab === EXTRAS_TAB ? (
        <div role="tabpanel" aria-label={tab}><ExtrasPanel onDone={onExtraDone} /></div>
      ) : (
      <div role="tabpanel" aria-label={tab} className="grid gap-3 sm:grid-cols-2">
        {list.map((s) => {
          const Icon = JOB_ICONS[s.id];
          const { main, sub } = splitLabel(s.label);
          const [price, unit] = serviceRateLabel(s, store.config.currency).split(' / ');
          return (
            <button
              key={s.id}
              type="button"
              onClick={() => onPick(s.id)}
              className="group flex items-center gap-3 rounded-sm surface p-4 text-left transition-[background-color,transform] duration-150 hover:bg-accent active:scale-[0.98]"
            >
              {Icon && (
                <span className="grid size-11 shrink-0 place-items-center rounded-sm bg-tile text-tile-foreground">
                  <Icon className="size-5" strokeWidth={1.75} />
                </span>
              )}
              <span className="min-w-0 flex-1 leading-tight">
                <span className="block font-medium">{main}</span>
                <span className="block text-sm text-muted-foreground">{sub || 'Tap to add'}</span>
              </span>
              <span className="shrink-0 text-right leading-tight">
                <span className="block font-mono text-lg font-semibold">{price}</span>
                {unit && <span className="block font-mono text-xs text-muted-foreground">/ {unit}</span>}
              </span>
            </button>
          );
        })}
      </div>
      )}
    </div>
  );
}
