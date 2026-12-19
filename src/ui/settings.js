/**
 * "My prices": the owner sets their own rates, minimum, surcharges and fees.
 * Changes save as they type. Empty box = use the default.
 */
import { esc, rateMoney, unitLabel, groupBy, inputNumber } from './format.js';

/**
 * @param {ReturnType<import('../calculator/store.js').createStore>} store
 * @param {() => void} onChange  called after any change so the quote re-prices
 */
export function openSettings(store, onChange) {
  const dialog = document.createElement('dialog');
  dialog.className = 'settings';
  dialog.setAttribute('aria-labelledby', 'settings-h');
  document.body.append(dialog);

  const trade = store.trade;
  const cur = trade.currency;

  /** One price box. kind = settings key; scale "money" stores as-is, "percent" stores a multiplier. */
  function priceField({ kind, id, label, defaultValue, unit, scale = 'money', range }) {
    const override = kind === 'minimumCharge' ? store.settings.minimumCharge : store.settings[kind]?.[id];
    const toShown = (v) => {
      if (scale === 'percent') return inputNumber(Math.round((v - 1) * 1000) / 10);
      return Number.isInteger(v) ? String(v) : v.toFixed(2); // "0.30", not "0.3"
    };
    const value = typeof override === 'number' ? toShown(override) : '';
    const inputId = `set-${kind}-${id ?? ''}`;
    return `
      <div class="set-row">
        <label for="${esc(inputId)}">
          ${esc(label)}
          ${range ? `<small>Typical ${esc(range)}</small>` : ''}
        </label>
        <div class="input-unit ${scale === 'percent' ? 'input-percent' : 'input-money'}">
          ${scale === 'percent' ? '<span>+</span>' : '<span>$</span>'}
          <input id="${esc(inputId)}" type="text" inputmode="decimal" autocomplete="off"
            data-kind="${esc(kind)}" data-id="${esc(id ?? '')}" data-scale="${scale}"
            placeholder="${esc(toShown(defaultValue))}" value="${esc(value)}">
          <span>${esc(scale === 'percent' ? '%' : unit ? `/ ${unit}` : '')}</span>
        </div>
      </div>`;
  }

  const range = (r) => `${rateMoney(r.low, cur)}–${rateMoney(r.high, cur)}`;

  function render() {
    const serviceGroups = groupBy(trade.services, (s) => s.category);
    const addOnUnit = (a) => {
      if (a.pricing === 'each') return 'each';
      if (a.pricing !== 'per-unit') return '';
      // Per-unit add-ons follow the unit of the jobs that offer them.
      const host = trade.services.find((s) => s.addOns?.includes(a.id));
      return host ? unitLabel(host.unit) : '';
    };

    dialog.innerHTML = `
      <form method="dialog" class="settings-inner">
        <header class="settings-head">
          <div>
            <h2 id="settings-h">My prices</h2>
            <p class="muted small">Leave a box empty to use the default shown in grey. Saved on this device.</p>
          </div>
          <button type="submit" class="btn btn-primary">Done</button>
        </header>

        <div class="settings-body">
          <section>
            <h3>Job minimum and fees</h3>
            ${priceField({ kind: 'minimumCharge', label: 'Minimum job charge', defaultValue: trade.minimumCharge })}
            ${trade.fees.map((f) => priceField({ kind: 'fees', id: f.id, label: f.label, defaultValue: f.amount })).join('')}
          </section>

          <section>
            <h3>Surcharges</h3>
            ${trade.conditions.slice(1).map((c) => priceField({ kind: 'conditions', id: c.id, label: `${c.label} condition`, defaultValue: c.multiplier, scale: 'percent' })).join('')}
            ${(trade.stories ?? []).slice(1).map((st) => priceField({ kind: 'stories', id: st.id, label: st.label, defaultValue: st.multiplier, scale: 'percent' })).join('')}
          </section>

          ${[...serviceGroups].map(([category, services]) => `
          <section>
            <h3>${esc(category)}</h3>
            ${services.map((s) => priceField({ kind: 'services', id: s.id, label: s.label, defaultValue: s.rate.typical, unit: unitLabel(s.unit), range: range(s.rate) })).join('')}
          </section>`).join('')}

          <section>
            <h3>Add-ons</h3>
            ${trade.addOns.map((a) => priceField({ kind: 'addOns', id: a.id, label: a.label.replace(/ \(per stain\)$/, ''), defaultValue: a.rate.typical, unit: addOnUnit(a), range: range(a.rate) })).join('')}
          </section>

          <div class="settings-foot">
            <button type="button" class="btn btn-secondary" data-action="reset">Reset all to defaults</button>
          </div>
        </div>
      </form>`;
  }

  dialog.addEventListener('input', (e) => {
    const el = /** @type {HTMLInputElement} */ (e.target);
    const { kind, id, scale } = el.dataset;
    if (!kind) return;
    const raw = el.value.replace(/[,$%+\s]/g, '');
    const n = raw === '' ? NaN : parseFloat(raw);
    const valid = Number.isFinite(n) && n >= 0;
    el.setAttribute('aria-invalid', String(raw !== '' && !valid));

    store.updateSettings((s) => {
      const value = valid ? (scale === 'percent' ? 1 + n / 100 : n) : undefined;
      if (kind === 'minimumCharge') {
        if (value === undefined) delete s.minimumCharge;
        else s.minimumCharge = value;
      } else {
        s[kind] ??= {};
        if (value === undefined) delete s[kind][id];
        else s[kind][id] = value;
      }
    });
    onChange();
  });

  dialog.addEventListener('click', (e) => {
    const target = /** @type {HTMLElement} */ (e.target);
    if (target.closest('[data-action="reset"]')) {
      if (window.confirm('Reset all your prices to the defaults?')) {
        store.resetSettings();
        render();
        onChange();
      }
    } else if (target === dialog) {
      dialog.close(); // tap on the backdrop
    }
  });

  dialog.addEventListener('close', () => dialog.remove());

  render();
  dialog.showModal();
}
