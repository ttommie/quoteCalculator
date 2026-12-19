/**
 * "Create quote": business details (saved once), customer and quote details,
 * then Download PDF / Share / Copy as text. Everything stays on the device.
 */
import { calculateQuote } from '../calculator/pricing.js';
import { buildQuoteDocument, quoteFileName, DEFAULT_TERMS, parseIsoDate, addDays, formatDate } from '../quote/document.js';
import { quoteToText } from '../quote/text.js';
import { createQuotePdf, preloadPdf } from '../quote/pdf.js';
import { esc } from './format.js';
import { track } from '../track.js';
import site from '../../site.config.js';

const LOGO_MAX = { w: 600, h: 300 };

/** Shrink an uploaded logo so it fits in browser storage and the PDF stays small. */
async function processLogo(file) {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((resolve, reject) => {
      const i = new Image();
      i.onload = () => resolve(i);
      i.onerror = () => reject(new Error('Could not read that image.'));
      i.src = url;
    });
    const scale = Math.min(1, LOGO_MAX.w / img.naturalWidth, LOGO_MAX.h / img.naturalHeight);
    const width = Math.max(1, Math.round(img.naturalWidth * scale));
    const height = Math.max(1, Math.round(img.naturalHeight * scale));
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    const png = file.type === 'image/png';
    if (!png) {
      ctx.fillStyle = '#ffffff'; // JPEG has no transparency
      ctx.fillRect(0, 0, width, height);
    }
    ctx.drawImage(img, 0, 0, width, height);
    return { dataUrl: canvas.toDataURL(png ? 'image/png' : 'image/jpeg', 0.88), width, height, format: png ? 'PNG' : 'JPEG' };
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** Copy text; falls back to the old way on http pages (phone testing over Wi-Fi). */
async function copyText(text) {
  if (navigator.clipboard && window.isSecureContext) {
    await navigator.clipboard.writeText(text);
    return;
  }
  const ta = document.createElement('textarea');
  ta.value = text;
  ta.setAttribute('readonly', '');
  ta.style.position = 'fixed';
  ta.style.opacity = '0';
  document.body.append(ta);
  ta.select();
  const ok = document.execCommand('copy');
  ta.remove();
  if (!ok) throw new Error('copy failed');
}

function downloadBlob(blob, name) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
  // While testing with `npm run dev`, keep a copy in the project's quote-pdf-test
  // folder (see build/dev-quote-saver.js). Never runs on the live site.
  if (import.meta.env.DEV) {
    fetch(`/__save-quote?name=${encodeURIComponent(name)}`, { method: 'POST', body: blob }).catch(() => {});
  }
}

const canShareFiles = () => {
  try {
    return !!navigator.canShare && navigator.canShare({ files: [new File([''], 'test.pdf', { type: 'application/pdf' })] });
  } catch {
    return false;
  }
};

/**
 * @param {ReturnType<import('../calculator/store.js').createStore>} store
 */
export function openQuoteDetails(store) {
  preloadPdf().catch(() => {}); // start loading the PDF library now

  const details = store.ensureDetails();
  const b = store.business;
  const needsBusiness = !b.businessName;

  const dialog = document.createElement('dialog');
  dialog.className = 'settings quote-details';
  dialog.setAttribute('aria-labelledby', 'qd-h');
  document.body.append(dialog);

  const text = (id, label, value, attrs = '') => `
    <div class="field">
      <label for="${id}">${label}</label>
      <input type="text" id="${id}" value="${esc(value ?? '')}" ${attrs}>
    </div>`;
  const area = (id, label, value, attrs = '') => `
    <div class="field">
      <label for="${id}">${label}</label>
      <textarea id="${id}" rows="3" ${attrs}>${esc(value ?? '')}</textarea>
    </div>`;

  const validUntilText = () => {
    const d = parseIsoDate(details.date);
    const days = Math.floor(Number(details.validDays) || 0);
    return d && days > 0 ? `Valid until ${formatDate(addDays(d, days))}` : 'No end date';
  };

  dialog.innerHTML = `
    <form method="dialog" class="settings-inner" novalidate>
      <header class="settings-head">
        <div>
          <h2 id="qd-h">Create quote</h2>
          <p class="muted small">Nothing you enter here leaves this device.</p>
        </div>
        <button type="submit" class="btn btn-secondary">Close</button>
      </header>

      <div class="settings-body">
        <details class="qd-section" ${needsBusiness ? 'open' : ''}>
          <summary>
            <span>Your business</span>
            <span class="muted small" data-business-summary>${esc(b.businessName || 'Add your details once')}</span>
          </summary>
          <div class="qd-fields">
            ${text('b-name', 'Business name', b.businessName, 'data-b="businessName" autocomplete="organization" required')}
            ${text('b-owner', 'Your name', b.ownerName, 'data-b="ownerName" autocomplete="name"')}
            ${text('b-phone', 'Phone', b.phone, 'data-b="phone" inputmode="tel" autocomplete="tel"')}
            ${text('b-email', 'Email', b.email, 'data-b="email" inputmode="email" autocomplete="email"')}
            ${text('b-web', 'Website', b.website, 'data-b="website" inputmode="url" autocomplete="url"')}
            ${text('b-tag', 'Line under your name <span class="muted">(optional)</span>', b.tagline, 'data-b="tagline" placeholder="Licensed & insured"')}
            <div class="field">
              <span class="label">Logo <span class="muted">(optional)</span></span>
              <div class="logo-row">
                <div class="logo-preview" data-logo-preview>${b.logo ? `<img src="${b.logo.dataUrl}" alt="Your logo">` : '<span class="muted small">No logo</span>'}</div>
                <label class="btn btn-secondary btn-small">
                  <input type="file" accept="image/png,image/jpeg" data-logo-input class="visually-hidden">
                  ${b.logo ? 'Change' : 'Upload'}
                </label>
                <button type="button" class="btn-link" data-action="remove-logo" ${b.logo ? '' : 'hidden'}>Remove</button>
              </div>
            </div>
            ${area('b-terms', 'Terms <span class="muted">(on every quote)</span>', b.terms ?? DEFAULT_TERMS, 'data-b="terms"')}
          </div>
        </details>

        <section class="qd-section-plain">
          <h3>Customer</h3>
          ${text('c-name', 'Name', details.customerName, 'data-d="customerName" autocomplete="off"')}
          ${text('c-contact', 'Phone or email', details.customerContact, 'data-d="customerContact" autocomplete="off"')}
          ${area('c-address', 'Job address', details.customerAddress, 'data-d="customerAddress" rows="2" autocomplete="off"')}
        </section>

        <section class="qd-section-plain">
          <h3>Quote</h3>
          <div class="qd-grid">
            ${text('q-number', 'Quote number', details.number, 'data-d="number" autocomplete="off"')}
            <div class="field">
              <label for="q-date">Date</label>
              <input type="date" id="q-date" value="${esc(details.date)}" data-d="date">
            </div>
            <div class="field">
              <label for="q-valid">Valid for</label>
              <div class="input-unit">
                <input type="text" id="q-valid" inputmode="numeric" value="${esc(details.validDays)}" data-d="validDays" aria-describedby="q-valid-until">
                <span>days</span>
              </div>
              <p class="hint" id="q-valid-until" data-valid-until>${esc(validUntilText())}</p>
            </div>
          </div>
          ${area('q-notes', 'Notes for this customer <span class="muted">(optional)</span>', details.notes, 'data-d="notes" placeholder="e.g. Gate code, best time to come, what is not included"')}
        </section>
      </div>

      <footer class="qd-actions">
        <p class="qd-status" role="status" aria-live="polite" data-status></p>
        ${site.feedbackUrl ? `<p class="qd-feedback small" data-feedback hidden>How did it go? <a href="${esc(site.feedbackUrl)}" target="_blank" rel="noopener">Tell us in 1 minute</a></p>` : ''}
        <div class="qd-buttons">
          <button type="button" class="btn btn-primary" data-action="download">Download PDF</button>
          <button type="button" class="btn btn-secondary" data-action="share" ${canShareFiles() ? '' : 'hidden'}>Share</button>
          <button type="button" class="btn btn-secondary" data-action="copy">Copy as text</button>
        </div>
      </footer>
    </form>`;

  const $ = (sel) => dialog.querySelector(sel);
  const status = $('[data-status]');
  const say = (msg, kind = '') => {
    status.textContent = msg;
    status.dataset.kind = kind;
  };
  /** A quote went out: count it and offer the feedback link. */
  const done = (action) => {
    track(action);
    const fb = $('[data-feedback]');
    if (fb) fb.hidden = false;
  };

  // ---------- Building the quote ----------

  const buildDoc = () => {
    const result = calculateQuote(store.config, store.quote);
    return buildQuoteDocument({ config: store.config, quote: store.quote, result, business: store.business, details: store.quote.details });
  };

  /** Problems that stop a quote from being made, with the field to fix. */
  const check = () => {
    const doc = buildDoc();
    if (!doc.lines.length) return { msg: 'Add at least one job to the quote first.' };
    if (!doc.business.name) return { msg: 'Add your business name so the customer knows who the quote is from.', focus: '#b-name' };
    return null;
  };

  const blocked = () => {
    const problem = check();
    if (!problem) return false;
    say(problem.msg, 'error');
    if (problem.focus) {
      $('.qd-section').open = true;
      $(problem.focus).focus();
    }
    return true;
  };

  // A PDF made ahead of time, so Share can open the share menu right away.
  // (iPhones only allow sharing straight after a tap, with no waiting.)
  let cached = null; // { key, blob, name }
  let building = null;
  const docKey = () => JSON.stringify([store.quote, store.business, store.config]);
  const buildPdf = async () => {
    const key = docKey();
    if (cached?.key === key) return cached;
    const doc = buildDoc();
    const blob = await createQuotePdf(doc);
    cached = { key, blob, name: quoteFileName(doc) };
    return cached;
  };
  let timer;
  const prebuild = () => {
    clearTimeout(timer);
    if (!canShareFiles() || check()) return;
    timer = setTimeout(() => {
      building = buildPdf().catch(() => null);
    }, 400);
  };

  // ---------- Events ----------

  dialog.addEventListener('input', (e) => {
    const el = /** @type {HTMLInputElement} */ (e.target);
    if (el.dataset.b) {
      store.updateBusiness((biz) => { biz[el.dataset.b] = el.value; });
      if (el.dataset.b === 'businessName') $('[data-business-summary]').textContent = el.value || 'Add your details once';
    } else if (el.dataset.d) {
      store.updateQuote((q) => { q.details[el.dataset.d] = el.value; });
      if (el.dataset.d === 'date' || el.dataset.d === 'validDays') $('[data-valid-until]').textContent = validUntilText();
    } else {
      return;
    }
    if (status.dataset.kind === 'error' && !check()) say('');
    prebuild();
  });

  dialog.addEventListener('change', async (e) => {
    const el = /** @type {HTMLInputElement} */ (e.target);
    if (!el.matches('[data-logo-input]') || !el.files?.[0]) return;
    try {
      const logo = await processLogo(el.files[0]);
      const saved = store.updateBusiness((biz) => { biz.logo = logo; });
      if (!saved) {
        store.updateBusiness((biz) => { delete biz.logo; });
        say('That logo is too large to save. Try a smaller image.', 'error');
        return;
      }
      $('[data-logo-preview]').innerHTML = `<img src="${logo.dataUrl}" alt="Your logo">`;
      $('[data-action="remove-logo"]').hidden = false;
      say('Logo added.');
      prebuild();
    } catch {
      say('Could not read that image. Use a PNG or JPG file.', 'error');
    } finally {
      el.value = '';
    }
  });

  dialog.addEventListener('click', async (e) => {
    const target = /** @type {HTMLElement} */ (e.target);
    if (target === dialog) { dialog.close(); return; }
    const btn = target.closest('[data-action]');
    if (!btn) return;

    switch (btn.dataset.action) {
      case 'remove-logo':
        store.updateBusiness((biz) => { delete biz.logo; });
        $('[data-logo-preview]').innerHTML = '<span class="muted small">No logo</span>';
        btn.hidden = true;
        prebuild();
        break;

      case 'download': {
        if (blocked()) return;
        btn.disabled = true;
        say('Making your PDF…');
        try {
          const { blob, name } = await buildPdf();
          downloadBlob(blob, name);
          store.markQuoteSent();
          done('download');
          say(`Downloaded ${name}`, 'ok');
        } catch {
          say('Something went wrong making the PDF. Please try again.', 'error');
        } finally {
          btn.disabled = false;
        }
        break;
      }

      case 'share': {
        if (blocked()) return;
        const fresh = cached?.key === docKey() ? cached : null;
        if (!fresh) {
          // Not ready yet: make it, then ask for one more tap (see note on `cached`).
          say('Getting the PDF ready…');
          if (building) await building;
          try {
            await buildPdf();
            say('Ready. Tap Share again to send it.', 'ok');
          } catch {
            say('Something went wrong making the PDF. Please try again.', 'error');
          }
          return;
        }
        const file = new File([fresh.blob], fresh.name, { type: 'application/pdf' });
        try {
          const doc = buildDoc();
          await navigator.share({ files: [file], title: `Quote ${doc.number}` });
          store.markQuoteSent();
          done('share');
          say('Shared.', 'ok');
        } catch (err) {
          if (err?.name === 'AbortError') return; // closed the share menu
          downloadBlob(fresh.blob, fresh.name);
          store.markQuoteSent();
          done('download');
          say(`Sharing didn't work here, so the PDF was downloaded instead.`, 'ok');
        }
        break;
      }

      case 'copy': {
        if (blocked()) return;
        try {
          await copyText(quoteToText(buildDoc()));
          store.markQuoteSent();
          done('copy');
          say('Quote copied. Paste it into a text or email.', 'ok');
        } catch {
          say('Could not copy on this device.', 'error');
        }
        break;
      }
    }
  });

  dialog.addEventListener('close', () => dialog.remove());

  dialog.showModal();
  prebuild();
  if (needsBusiness) $('#b-name').focus();
}
