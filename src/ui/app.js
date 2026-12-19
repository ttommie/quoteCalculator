/**
 * The calculator screen: job picker, job cards, extras and the quote total.
 *
 * Structure is rendered with template strings; typing into a field only
 * updates prices (refresh), so inputs keep focus while the owner types.
 */
import { calculateQuote } from '../calculator/pricing.js';
import { newUid } from '../calculator/store.js';
import {
  esc, money, unitLabel, serviceRateLabel, addOnRateLabel, surchargeLabel, groupBy,
} from './format.js';
import { openSettings } from './settings.js';
import { openQuoteDetails } from './quote-details.js';
import { jobDetail, addOnName } from '../quote/document.js';

const reduceMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * @param {HTMLElement} root
 * @param {ReturnType<import('../calculator/store.js').createStore>} store
 */
export function mountApp(root, store) {
  const cur = () => store.config.currency;

  // The page heading and "My prices" button live in the page's HTML (so search
  // engines see the heading); this renders the calculator itself.
  root.innerHTML = `
    <div class="layout">
      <div class="main">
        <section class="section" aria-labelledby="jobs-h">
          <div class="section-head">
            <h2 id="jobs-h">Jobs on this quote</h2>
            <button type="button" class="btn-link" data-action="clear" hidden>Start over</button>
          </div>
          <div id="jobs" class="jobs"></div>
        </section>

        <section class="section card" aria-labelledby="add-h">
          <h2 id="add-h">Add a job</h2>
          <div id="picker"></div>
        </section>

        <section class="section card" aria-labelledby="extras-h">
          <h2 id="extras-h">Extras</h2>
          <div id="extras"></div>
        </section>
      </div>

      <aside class="summary" aria-label="Quote total">
        <div class="summary-inner">
          <div class="summary-bar">
            <button type="button" class="summary-toggle" data-action="toggle-summary" aria-expanded="false" aria-controls="breakdown">
              <span class="summary-label">Quote total
                <span class="summary-more"><span data-more-text>Details</span>
                  <svg viewBox="0 0 20 20" width="14" height="14" aria-hidden="true"><path d="M5 12.5 10 7.5l5 5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>
                </span>
              </span>
              <span class="summary-total" data-total>$0</span>
            </button>
            <button type="button" class="btn btn-primary" data-action="create-quote">Create quote</button>
          </div>
          <h2 class="summary-heading">Quote total</h2>
          <div class="breakdown" id="breakdown"></div>
          <div class="summary-actions">
            <button type="button" class="btn btn-primary btn-block" data-action="create-quote">Create quote</button>
          </div>
        </div>
      </aside>
    </div>
  `;

  const $ = (sel) => root.querySelector(sel);
  const els = {
    jobs: $('#jobs'), picker: $('#picker'), extras: $('#extras'), breakdown: $('#breakdown'),
    total: $('[data-total]'), summary: $('.summary'), toggle: $('.summary-toggle'), clear: $('[data-action="clear"]'),
  };

  const serviceById = (id) => store.config.services.find((s) => s.id === id);
  const addOnById = (id) => store.config.addOns.find((a) => a.id === id);
  const jobByUid = (uid) => store.quote.jobs.find((j) => j.uid === uid);
  const lineByUid = (uid) => store.quote.customLines.find((l) => l.uid === uid);

  // ---------- Rendering ----------

  function renderPicker() {
    const groups = groupBy(store.config.services, (s) => s.category);
    els.picker.innerHTML = [...groups].map(([category, services]) => `
      <div class="picker-group">
        <h3>${esc(category)}</h3>
        <div class="chips">
          ${services.map((s) => `
            <button type="button" class="chip" data-add="${esc(s.id)}">
              <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><path d="M8 3v10M3 8h10" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>
              ${esc(s.label)}
            </button>`).join('')}
        </div>
      </div>`).join('');
  }

  function segmented(name, legend, options, selectedId) {
    return `
      <fieldset class="field seg">
        <legend>${esc(legend)}</legend>
        <div class="seg-options">
          ${options.map((o) => `
            <label class="seg-option">
              <input type="radio" name="${esc(name)}" value="${esc(o.id)}" ${o.id === selectedId ? 'checked' : ''}>
              <span>${esc(o.label)}<small>${esc(surchargeLabel(o.multiplier))}</small></span>
            </label>`).join('')}
        </div>
      </fieldset>`;
  }

  function jobCard(job) {
    const s = serviceById(job.serviceId);
    if (!s) return '';
    const uid = esc(job.uid);
    const sizeId = `size-${uid}`;
    const unit = unitLabel(s.unit);
    const offered = (s.addOns ?? []).map(addOnById).filter(Boolean);

    return `
      <article class="job card" data-uid="${uid}">
        <header class="job-head">
          <div>
            <h3>${esc(s.label)}</h3>
            <p class="muted small">${esc(serviceRateLabel(s, cur()))}</p>
          </div>
          <div class="job-head-right">
            <span class="job-price" data-job-price>$0</span>
            <button type="button" class="icon-btn" data-action="remove-job" aria-label="Remove ${esc(s.label)}">
              <svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true"><path d="M5 5l10 10M15 5 5 15" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>
            </button>
          </div>
        </header>

        ${s.unit === 'flat' ? '' : `
        <div class="field">
          <label for="${sizeId}">Size</label>
          <div class="input-unit">
            <input id="${sizeId}" type="text" inputmode="decimal" autocomplete="off" data-field="size" value="${esc(job.size)}" ${s.sizeHint ? `aria-describedby="${sizeId}-hint"` : ''}>
            <span>${esc(unit)}</span>
          </div>
          ${s.sizeHint ? `<p class="hint" id="${sizeId}-hint">${esc(s.sizeHint)}</p>` : ''}
        </div>`}

        ${s.usesCondition === false ? '' : segmented(`cond-${job.uid}`, 'Condition', store.config.conditions, job.conditionId)}
        ${s.usesStories ? segmented(`story-${job.uid}`, 'Stories', store.config.stories, job.storyId) : ''}

        ${offered.length ? `
        <fieldset class="field addons">
          <legend>Add-ons</legend>
          ${offered.map((a) => {
            const sel = job.addOns?.[a.id];
            const on = !!sel?.on;
            return `
            <div class="addon">
              <label class="check">
                <input type="checkbox" data-addon="${esc(a.id)}" ${on ? 'checked' : ''}>
                <span class="check-text">${esc(a.label)} <span class="muted">${esc(addOnRateLabel(a, s, cur()))}</span></span>
              </label>
              ${a.pricing === 'each' ? `
              <div class="stepper" data-stepper="${esc(a.id)}" ${on ? '' : 'hidden'}>
                <button type="button" class="icon-btn" data-action="qty-dec" data-id="${esc(a.id)}" aria-label="Fewer">−</button>
                <span class="stepper-value" data-qty aria-live="polite">${Math.max(1, sel?.qty ?? 1)}</span>
                <button type="button" class="icon-btn" data-action="qty-inc" data-id="${esc(a.id)}" aria-label="More">+</button>
              </div>` : ''}
            </div>`;
          }).join('')}
        </fieldset>` : ''}
      </article>`;
  }

  function renderJobs() {
    const jobs = store.quote.jobs;
    els.jobs.innerHTML = jobs.length
      ? jobs.map(jobCard).join('')
      : `<div class="empty"><p><strong>No jobs yet.</strong></p><p class="muted">Pick a job type below to start the quote.</p></div>`;
    els.clear.hidden = jobs.length === 0 && store.quote.customLines.length === 0;
  }

  function renderExtras() {
    const q = store.quote;
    const d = q.discount ?? { type: 'amount', value: '' };
    els.extras.innerHTML = `
      <div class="field">
        <span class="label">Custom items</span>
        <div class="custom-lines">
          ${q.customLines.map((l) => `
            <div class="custom-line" data-line="${esc(l.uid)}">
              <input type="text" class="grow" placeholder="Description" aria-label="Custom item description" data-field="line-label" value="${esc(l.label)}">
              <div class="input-unit input-money">
                <span>$</span>
                <input type="text" inputmode="decimal" autocomplete="off" placeholder="0" aria-label="Custom item price" data-field="line-amount" value="${esc(l.amount)}">
              </div>
              <button type="button" class="icon-btn" data-action="remove-line" aria-label="Remove custom item">
                <svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true"><path d="M5 5l10 10M15 5 5 15" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>
              </button>
            </div>`).join('')}
        </div>
        <button type="button" class="btn btn-secondary btn-small" data-action="add-line">Add custom item</button>
      </div>

      <div class="field">
        <label for="discount-value">Discount</label>
        <div class="discount-row">
          <div class="seg-options seg-compact" role="radiogroup" aria-label="Discount type">
            <label class="seg-option"><input type="radio" name="discount-type" value="amount" ${d.type !== 'percent' ? 'checked' : ''}><span>$</span></label>
            <label class="seg-option"><input type="radio" name="discount-type" value="percent" ${d.type === 'percent' ? 'checked' : ''}><span>%</span></label>
          </div>
          <input id="discount-value" type="text" inputmode="decimal" autocomplete="off" placeholder="0" data-field="discount" value="${esc(d.value)}">
        </div>
      </div>

      ${store.config.fees.map((f) => {
        const on = q.fees?.[f.id] ?? f.enabledByDefault ?? false;
        return `
        <label class="switch-row">
          <span>${esc(f.label)} <span class="muted">${esc(money(f.amount, cur()))}</span></span>
          <input type="checkbox" role="switch" class="switch" data-fee="${esc(f.id)}" ${on ? 'checked' : ''}>
        </label>`;
      }).join('')}
    `;
  }

  /** Recalculate and update every price on screen. */
  function refresh() {
    const result = calculateQuote(store.config, store.quote);
    const c = cur();

    for (const j of result.jobs) {
      const card = els.jobs.querySelector(`[data-uid="${CSS.escape(j.uid)}"]`);
      if (card) card.querySelector('[data-job-price]').textContent = money(j.total, c);
    }

    els.total.textContent = money(result.total, c);
    const empty = result.jobs.length === 0 && result.customLines.length === 0;
    for (const b of root.querySelectorAll('[data-action="create-quote"]')) b.disabled = empty;


    const rows = [];
    for (const j of result.jobs) {
      const detail = jobDetail(store.config, jobByUid(j.uid), j);
      rows.push(`<div class="row"><span>${esc(j.label)}<small>${esc(detail)}</small></span><span>${money(j.base, c)}</span></div>`);
      for (const a of j.addOns) {
        rows.push(`<div class="row row-sub"><span>${esc(addOnName(a.label))}${a.pricing === 'each' ? ` × ${a.qty}` : ''}</span><span>${money(a.amount, c)}</span></div>`);
      }
    }
    for (const l of result.customLines) {
      rows.push(`<div class="row"><span>${esc(l.label || 'Custom item')}</span><span>${money(l.amount, c)}</span></div>`);
    }

    const adjustments = [];
    if (result.minimumAdjustment) {
      adjustments.push(`<div class="row row-note"><span>Minimum job charge<small>Raises the quote to ${money(result.minimumCharge, c)}</small></span><span>+${money(result.minimumAdjustment, c)}</span></div>`);
    }
    for (const f of result.fees) adjustments.push(`<div class="row"><span>${esc(f.label)}</span><span>${money(f.amount, c)}</span></div>`);
    if (result.discount) adjustments.push(`<div class="row row-discount"><span>Discount</span><span>−${money(result.discount, c)}</span></div>`);

    els.breakdown.innerHTML = rows.length || adjustments.length
      ? `${rows.join('')}
         ${adjustments.length ? `<div class="row row-subtotal"><span>Subtotal</span><span>${money(result.itemsSubtotal, c)}</span></div>${adjustments.join('')}` : ''}
         <div class="row row-total"><span>Total</span><span>${money(result.total, c)}</span></div>`
      : `<p class="muted small">Add a job to see the price.</p>`;
  }

  function renderAll() {
    renderPicker();
    renderJobs();
    renderExtras();
    refresh();
  }

  // ---------- Events ----------

  root.addEventListener('click', (e) => {
    const target = /** @type {HTMLElement} */ (e.target);

    const addBtn = target.closest('[data-add]');
    if (addBtn) {
      const job = store.newJob(addBtn.dataset.add);
      store.updateQuote((q) => q.jobs.push(job));
      renderJobs();
      refresh();
      const card = els.jobs.querySelector(`[data-uid="${CSS.escape(job.uid)}"]`);
      card?.scrollIntoView({ behavior: reduceMotion() ? 'auto' : 'smooth', block: 'center' });
      card?.classList.add('is-new');
      return;
    }

    const btn = target.closest('[data-action]');
    if (!btn) return;
    const uid = btn.closest('[data-uid]')?.dataset.uid;

    switch (btn.dataset.action) {
      case 'remove-job':
        store.updateQuote((q) => { q.jobs = q.jobs.filter((j) => j.uid !== uid); });
        renderJobs();
        refresh();
        break;

      case 'qty-inc':
      case 'qty-dec': {
        const id = btn.dataset.id;
        const delta = btn.dataset.action === 'qty-inc' ? 1 : -1;
        let qty = 1;
        store.updateQuote(() => {
          const job = jobByUid(uid);
          job.addOns ??= {};
          const sel = (job.addOns[id] ??= { on: true, qty: 1 });
          sel.qty = qty = Math.min(99, Math.max(1, (sel.qty ?? 1) + delta));
        });
        btn.closest('.stepper').querySelector('[data-qty]').textContent = String(qty);
        refresh();
        break;
      }

      case 'add-line': {
        const line = { uid: newUid(), label: '', amount: '' };
        store.updateQuote((q) => q.customLines.push(line));
        renderExtras();
        els.clear.hidden = false;
        els.extras.querySelector(`[data-line="${CSS.escape(line.uid)}"] input`)?.focus();
        break;
      }

      case 'remove-line': {
        const lineUid = btn.closest('[data-line]')?.dataset.line;
        store.updateQuote((q) => { q.customLines = q.customLines.filter((l) => l.uid !== lineUid); });
        renderExtras();
        refresh();
        break;
      }

      case 'clear':
        if (window.confirm('Start a new quote? This clears every job and extra on the current one.')) {
          store.clearQuote();
          renderAll();
        }
        break;

      case 'create-quote':
        openQuoteDetails(store);
        break;

      case 'open-settings':
        openSettings(store, () => renderAll());
        break;

      case 'toggle-summary': {
        const open = els.summary.classList.toggle('is-open');
        els.toggle.setAttribute('aria-expanded', String(open));
        root.querySelector('[data-more-text]').textContent = open ? 'Hide' : 'Details';
        break;
      }
    }
  });

  root.addEventListener('input', (e) => {
    const el = /** @type {HTMLInputElement} */ (e.target);
    const field = el.dataset.field;
    if (!field) return;

    if (field === 'size') {
      const uid = el.closest('[data-uid]').dataset.uid;
      store.updateQuote(() => { jobByUid(uid).size = el.value; });
    } else if (field === 'line-label' || field === 'line-amount') {
      const uid = el.closest('[data-line]').dataset.line;
      store.updateQuote(() => {
        const line = lineByUid(uid);
        if (field === 'line-label') line.label = el.value;
        else line.amount = el.value;
      });
    } else if (field === 'discount') {
      store.updateQuote((q) => { q.discount = { ...(q.discount ?? { type: 'amount' }), value: el.value }; });
    }
    refresh();
  });

  root.addEventListener('change', (e) => {
    const el = /** @type {HTMLInputElement} */ (e.target);
    const uid = el.closest('[data-uid]')?.dataset.uid;

    if (el.type === 'radio' && el.name.startsWith('cond-')) {
      store.updateQuote(() => { jobByUid(uid).conditionId = el.value; });
    } else if (el.type === 'radio' && el.name.startsWith('story-')) {
      store.updateQuote(() => { jobByUid(uid).storyId = el.value; });
    } else if (el.dataset.addon) {
      const id = el.dataset.addon;
      store.updateQuote(() => {
        const job = jobByUid(uid);
        job.addOns ??= {};
        job.addOns[id] = { ...(job.addOns[id] ?? { qty: 1 }), on: el.checked };
      });
      const stepper = el.closest('.addon').querySelector('[data-stepper]');
      if (stepper) stepper.hidden = !el.checked;
    } else if (el.name === 'discount-type') {
      store.updateQuote((q) => { q.discount = { ...(q.discount ?? { value: '' }), type: el.value }; });
    } else if (el.dataset.fee) {
      store.updateQuote((q) => { q.fees = { ...(q.fees ?? {}), [el.dataset.fee]: el.checked }; });
    } else {
      return;
    }
    refresh();
  });

  // Select the whole number when tapping a size or money box, so it's quick to replace.
  root.addEventListener('focusin', (e) => {
    const el = /** @type {HTMLInputElement} */ (e.target);
    if (el.matches?.('input[inputmode="decimal"]')) setTimeout(() => el.select(), 0);
  });

  renderAll();

  return {
    /** Open "My prices" (for buttons outside the calculator). */
    openSettings: () => openSettings(store, () => renderAll()),
    /** Add a job by service id, e.g. from a link like /?job=driveway. */
    addJob(serviceId) {
      if (!store.config.services.some((s) => s.id === serviceId)) return false;
      const job = store.newJob(serviceId);
      store.updateQuote((q) => q.jobs.push(job));
      renderJobs();
      refresh();
      return true;
    },
  };
}

