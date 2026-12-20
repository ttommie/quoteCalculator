/**
 * Draws a quote document as a US Letter PDF with jsPDF, in one of four
 * layouts (see LAYOUTS). jsPDF is loaded only when a PDF is made, so the
 * calculator page stays small.
 *
 * Every layout shares notes, terms, the line to sign, page breaks and the
 * footer. Each one draws its own header, customer block, jobs and totals.
 */

const PAGE = { w: 612, h: 792 }; // US Letter in points
const M = 54; // page margin
const BOTTOM = PAGE.h - 52; // content stops here; footer below

const INK = [23, 32, 42];
const MUTED = [93, 102, 114];
const LINE = [222, 220, 212];
const NAVY = [15, 26, 43];
const BLUE = [47, 111, 208];
const TINT = [230, 240, 252]; // pale blue behind the Bold total
const SOFT = [243, 244, 246]; // light grey cards and header bars
const ZEBRA = [244, 245, 247];

/** Contact details two to a line, so they sit in even rows: "name  ·  phone" / "email  ·  website". */
function contactPairs(lines) {
  const rows = [];
  for (let i = 0; i < lines.length; i += 2) rows.push(lines.slice(i, i + 2).join('  ·  '));
  return rows;
}

/** The layouts to choose from, in the order the picker shows them. */
export const LAYOUTS = [
  { id: 'classic', label: 'Classic' },
  { id: 'bold', label: 'Bold' },
  { id: 'modern', label: 'Modern' },
  { id: 'compact', label: 'Compact' },
];
export const DEFAULT_LAYOUT = 'classic';
export const layoutOrDefault = (id) => (LAYOUTS.some((l) => l.id === id) ? id : DEFAULT_LAYOUT);

let jsPdfPromise;
/** Start loading jsPDF early (e.g. when the quote screen opens). */
export function preloadPdf() {
  jsPdfPromise ??= import('jspdf').then((m) => m.jsPDF);
  return jsPdfPromise;
}

/**
 * @param {ReturnType<typeof import('./document.js').buildQuoteDocument>} doc
 * @param {string} [layout] one of LAYOUTS' ids; Classic if missing or unknown
 * @returns {Promise<Blob>}
 */
export async function createQuotePdf(doc, layout = DEFAULT_LAYOUT) {
  const JsPDF = await preloadPdf();
  const pdf = new JsPDF({ unit: 'pt', format: 'letter', compress: true });
  pdf.setProperties({ title: `Service Quote ${doc.number}`, subject: 'Service Quote', creator: doc.footer });

  const money = (n) => `${n < 0 ? '-' : ''}$${Math.abs(n).toLocaleString('en-US')}`;
  const font = (size, style = 'normal', color = INK) => {
    pdf.setFont('helvetica', style);
    pdf.setFontSize(size);
    pdf.setTextColor(...color);
  };
  const rule = (y, x1 = M, x2 = PAGE.w - M, color = LINE, width = 0.75) => {
    pdf.setDrawColor(...color);
    pdf.setLineWidth(width);
    pdf.line(x1, y, x2, y);
  };
  const box = (x, y, w, h, fill, r = 0) => {
    pdf.setFillColor(...fill);
    if (r) pdf.roundedRect(x, y, w, h, r, r, 'F');
    else pdf.rect(x, y, w, h, 'F');
  };
  const wrap = (text, width) => pdf.splitTextToSize(String(text), width);
  const lineH = (size) => size * 1.3;
  /** An adjustment's amount as it reads on the quote: fees and minimums with a +. */
  const adjAmount = (a) => (a.kind === 'minimum' || a.kind === 'fee' ? `+${money(a.amount)}` : money(a.amount));
  /** Draws the logo at (x, y) inside maxW × maxH; returns its height, or 0 (its width goes in ctx.logoW). */
  const logo = (x, y, maxW, maxH, alignRight = false) => {
    if (!doc.business.logo?.dataUrl) return 0;
    const { dataUrl, width, height, format } = doc.business.logo;
    const s = Math.min(maxW / width, maxH / height);
    try {
      pdf.addImage(dataUrl, format, alignRight ? x - width * s : x, y, width * s, height * s);
      ctx.logoW = width * s;
      return height * s;
    } catch {
      return 0; // A broken logo shouldn't stop the quote.
    }
  };
  const c = doc.customer;
  const hasCustomer = !!(c.name || c.contact || c.address);
  const customerLines = () => [c.contact, ...c.address.split('\n')].map((s) => s && s.trim()).filter(Boolean);
  const meta = () => [['Quote #', doc.number], ['Date', doc.date], ['Valid until', doc.validUntil]].filter(([, v]) => v);

  const ctx = { pdf, doc, font, rule, box, wrap, lineH, money, adjAmount, logo, hasCustomer, customerLines, meta };
  ctx.y = M;
  ctx.onNewPage = null; // redraws the table header when a table row spills onto a new page
  /** Start a new page if `needed` points don't fit. Returns true if it did. */
  ctx.ensureSpace = (needed) => {
    if (ctx.y + needed <= BOTTOM) return false;
    pdf.addPage();
    ctx.y = M;
    ctx.onNewPage?.();
    return true;
  };

  const draw = DRAW[layoutOrDefault(layout)];
  draw.header(ctx);
  draw.customer(ctx);
  draw.items(ctx);
  ctx.onNewPage = null;
  draw.totals(ctx);

  // ---------- Notes, terms, acceptance (every layout) ----------
  // keepWithNext: extra space to keep on the same page (the signature line after Terms).
  const paragraph = (title, text, keepWithNext = 0) => {
    if (!text) return;
    font(9.5);
    const lines = text.split('\n').flatMap((p) => (p.trim() ? wrap(p.trim(), PAGE.w - 2 * M) : ['']));
    const whole = 20 + lines.length * lineH(9.5) + keepWithNext;
    ctx.ensureSpace(whole <= BOTTOM - M ? whole : 20 + Math.min(lines.length, 3) * lineH(9.5));
    font(10, 'bold');
    pdf.text(title, M, ctx.y);
    ctx.y += 15;
    font(9.5, 'normal', [55, 63, 74]);
    for (const l of lines) {
      ctx.ensureSpace(lineH(9.5));
      pdf.text(l, M, ctx.y);
      ctx.y += lineH(9.5);
    }
    ctx.y += 14;
  };
  paragraph('Notes', doc.notes);
  paragraph('Terms', doc.terms, 36);

  ctx.ensureSpace(24);
  ctx.y += 14;
  font(9, 'normal', MUTED);
  pdf.text('Accepted by', M, ctx.y);
  rule(ctx.y + 2, M + 60, M + 290, MUTED, 0.5);
  pdf.text('Date', M + 310, ctx.y);
  rule(ctx.y + 2, M + 336, PAGE.w - M, MUTED, 0.5);

  // ---------- On every page: footer, and Modern's blue edge ----------
  const pages = pdf.getNumberOfPages();
  for (let p = 1; p <= pages; p++) {
    pdf.setPage(p);
    if (layout === 'modern') box(0, 0, 8, PAGE.h, BLUE);
    font(8, 'normal', [140, 146, 155]);
    pdf.text(doc.footer, PAGE.w / 2, PAGE.h - 30, { align: 'center' });
    if (pages > 1) pdf.text(`Page ${p} of ${pages}`, PAGE.w - M, PAGE.h - 30, { align: 'right' });
  }

  return pdf.output('blob');
}

// ---------------------------------------------------------------------------
// Shared pieces
// ---------------------------------------------------------------------------

/**
 * The jobs list most layouts use: each job's label and detail on the left and
 * its price on the right, add-ons indented under their job, and a thin line
 * between jobs. `header` draws the column titles (again on each new page).
 */
function plainItems(ctx, header) {
  const { pdf, doc, font, rule, wrap, lineH, money } = ctx;
  const amountX = PAGE.w - M;
  const descW = PAGE.w - 2 * M - 110;
  header();
  ctx.onNewPage = header;

  doc.lines.forEach((line, i) => {
    const indent = line.sub ? 16 : 0;
    const size = line.sub ? 10 : 11;
    font(size); // wrap with the size the text is drawn at
    const labelLines = wrap(line.label, descW - indent);
    font(9);
    const detailLines = line.detail ? wrap(line.detail, descW - indent) : [];
    const height = labelLines.length * lineH(size) + detailLines.length * lineH(9);

    if (line.sub) {
      ctx.y += 12; // add-on sits one line below the job's last line
      ctx.ensureSpace(height);
    } else if (i > 0) {
      // A thin line between jobs (not between a job and its own add-ons).
      if (!ctx.ensureSpace(height + 26)) {
        ctx.y += 8;
        rule(ctx.y);
        ctx.y += 17;
      }
    } else {
      ctx.ensureSpace(height);
    }

    font(size, 'normal', line.sub ? MUTED : INK);
    labelLines.forEach((l, k) => pdf.text(l, M + indent, ctx.y + k * lineH(size)));
    pdf.text(money(line.amount), amountX, ctx.y, { align: 'right' });
    ctx.y += (labelLines.length - 1) * lineH(size);
    if (detailLines.length) {
      font(9, 'normal', MUTED);
      detailLines.forEach((l, k) => pdf.text(l, M + indent, ctx.y + 13 + k * lineH(9)));
      ctx.y += 13 + (detailLines.length - 1) * lineH(9);
    }
    ctx.y += 4;
  });
}

/** The subtotal, fees and discount as label/amount rows starting at x. */
function adjustmentRows(ctx, x, size = 10) {
  const { pdf, doc, font, adjAmount } = ctx;
  for (const a of doc.adjustments) {
    font(size, 'normal', INK);
    pdf.text(a.label, x, ctx.y);
    pdf.text(adjAmount(a), PAGE.w - M, ctx.y, { align: 'right' });
    ctx.y += size + 8;
  }
}

/** "Prepared for" with the customer's name, contact and address, at x. */
function preparedFor(ctx, x, width, label = 'PREPARED FOR') {
  const { pdf, doc, font, wrap, customerLines } = ctx;
  const c = doc.customer;
  let y = ctx.y;
  font(8, 'bold', MUTED);
  pdf.text(label, x, y, { charSpace: 0.8 });
  y += 15;
  if (c.name) {
    font(12, 'bold');
    pdf.text(wrap(c.name, width)[0], x, y);
    y += 14;
  }
  font(10, 'normal');
  for (const l of customerLines()) {
    for (const w of wrap(l, width)) {
      pdf.text(w, x, y);
      y += 13;
    }
  }
  return y;
}

// ---------------------------------------------------------------------------
// The four layouts
// ---------------------------------------------------------------------------

const DRAW = {
  // 1. Classic: logo and business on the left, SERVICE QUOTE on the right, lines between parts.
  classic: {
    header(ctx) {
      const { pdf, doc, font, rule, wrap, logo, meta } = ctx;
      let leftY = M;
      const leftW = 300;
      const h = logo(M, leftY, 150, 52);
      if (h) leftY += h + 8;
      if (doc.business.name) {
        font(15, 'bold');
        for (const l of wrap(doc.business.name, leftW)) {
          leftY += 15;
          pdf.text(l, M, leftY);
        }
      }
      if (doc.business.tagline) {
        font(9, 'normal', MUTED);
        leftY += 13;
        pdf.text(wrap(doc.business.tagline, leftW)[0], M, leftY);
      }
      // Contact details two to a line.
      font(9.5, 'normal', INK);
      const contactRows = contactPairs(doc.business.contactLines);
      if (contactRows.length) leftY += 4;
      for (const row of contactRows) {
        for (const l of wrap(row, leftW)) {
          leftY += 13;
          pdf.text(l, M, leftY);
        }
      }

      let rightY = M + 20;
      font(24, 'bold', INK);
      pdf.text('SERVICE QUOTE', PAGE.w - M, rightY, { align: 'right' });
      rightY += 10;
      for (const [label, value] of meta()) {
        rightY += 15;
        font(9, 'normal', MUTED);
        pdf.text(label, PAGE.w - M - 170, rightY);
        font(10, 'bold', INK);
        pdf.text(value, PAGE.w - M, rightY, { align: 'right' });
      }

      ctx.y = Math.max(leftY, rightY) + 18;
      rule(ctx.y);
      ctx.y += 24;
    },
    customer(ctx) {
      if (!ctx.hasCustomer) return;
      ctx.y = preparedFor(ctx, M, 400) + 14;
    },
    items(ctx) {
      const { pdf, font, rule } = ctx;
      plainItems(ctx, () => {
        font(8, 'bold', MUTED);
        pdf.text('DESCRIPTION', M, ctx.y);
        pdf.text('AMOUNT', PAGE.w - M, ctx.y, { align: 'right' });
        ctx.y += 8;
        rule(ctx.y, M, PAGE.w - M, INK, 1);
        ctx.y += 18;
      });
    },
    totals(ctx) {
      const { pdf, doc, font, rule, money } = ctx;
      const totX = PAGE.w - M - 240;
      ctx.ensureSpace(doc.adjustments.length * 18 + 60);
      ctx.y += 10;
      rule(ctx.y, M, PAGE.w - M, INK, 1);
      ctx.y += 20;
      adjustmentRows(ctx, totX);
      if (doc.adjustments.length) {
        rule(ctx.y - 8, totX, PAGE.w - M);
        ctx.y += 8;
      }
      font(12, 'bold');
      pdf.text('Total', totX, ctx.y + 4);
      font(20, 'bold', INK);
      pdf.text(money(doc.total), PAGE.w - M, ctx.y + 6, { align: 'right' });
      ctx.y += 34;
    },
  },

  // 2. Bold: a navy band across the top with the business, the total in a pale blue box.
  bold: {
    header(ctx) {
      const { pdf, doc, font, box, wrap, logo } = ctx;
      font(9.5);
      // Two details to a line.
      const contactLines = contactPairs(doc.business.contactLines).flatMap((l) => wrap(l, 330));
      const hasLogo = !!doc.business.logo?.dataUrl;
      const textX = hasLogo ? M + 68 : M;
      const bandH = Math.max(hasLogo ? 92 : 0, 50 + (doc.business.tagline ? 13 : 0) + contactLines.length * 13 + 14);
      box(0, 0, PAGE.w, bandH, NAVY);
      if (hasLogo) {
        // On a white tile, so a dark logo still shows on the navy band.
        box(M, (bandH - 56) / 2, 56, 56, [255, 255, 255], 6);
        logo(M + 4, (bandH - 56) / 2 + 4, 48, 48);
      }
      let y = 40;
      if (doc.business.name) {
        font(16, 'bold', [255, 255, 255]);
        pdf.text(wrap(doc.business.name, 300)[0], textX, y);
      }
      if (doc.business.tagline) {
        y += 14;
        font(9, 'normal', [178, 196, 222]);
        pdf.text(wrap(doc.business.tagline, 300)[0], textX, y);
      }
      font(9.5, 'normal', [210, 222, 240]);
      contactLines.forEach((l) => { y += 13; pdf.text(l, textX, y); });

      font(20, 'bold', [255, 255, 255]);
      pdf.text('SERVICE QUOTE', PAGE.w - M, 40, { align: 'right' });
      font(10, 'normal', [178, 196, 222]);
      pdf.text(doc.number, PAGE.w - M, 56, { align: 'right' });
      ctx.y = bandH + 30;
    },
    customer(ctx) {
      const { pdf, font, meta } = ctx;
      const top = ctx.y;
      const leftEnd = ctx.hasCustomer ? preparedFor(ctx, M, 300) : top;
      let y = top;
      for (const [label, value] of meta().filter(([l]) => l !== 'Quote #')) {
        font(9, 'normal', MUTED);
        pdf.text(label, PAGE.w - M - 150, y);
        font(10, 'bold', INK);
        pdf.text(value, PAGE.w - M, y, { align: 'right' });
        y += 15;
      }
      ctx.y = Math.max(leftEnd, y) + 16;
    },
    items(ctx) {
      const { pdf, font, rule } = ctx;
      plainItems(ctx, () => {
        font(8, 'bold', MUTED);
        pdf.text('JOB', M, ctx.y);
        pdf.text('PRICE', PAGE.w - M, ctx.y, { align: 'right' });
        ctx.y += 8;
        rule(ctx.y, M, PAGE.w - M, NAVY, 1.5);
        ctx.y += 18;
      });
    },
    totals(ctx) {
      const { pdf, doc, font, rule, box, money } = ctx;
      const totX = PAGE.w - M - 240;
      ctx.ensureSpace(doc.adjustments.length * 18 + 76);
      ctx.y += 8;
      rule(ctx.y);
      ctx.y += 20;
      adjustmentRows(ctx, totX);
      box(totX - 14, ctx.y - 6, PAGE.w - M - totX + 14 + 0, 40, TINT, 6);
      font(12, 'bold', NAVY);
      pdf.text('Total', totX, ctx.y + 19);
      font(20, 'bold', NAVY);
      pdf.text(money(doc.total), PAGE.w - M - 12, ctx.y + 21, { align: 'right' });
      ctx.y += 56;
    },
  },

  // 3. Modern: a big "Service Quote", From and For side by side in grey cards, a blue edge.
  modern: {
    // The title on the left, the quote number and dates level with it on the right.
    header(ctx) {
      const { pdf, doc, font } = ctx;
      font(30, 'bold', INK);
      pdf.text('Service Quote', M, M + 22);
      const meta = [doc.number, doc.date, doc.validUntil && `Valid until ${doc.validUntil}`].filter(Boolean);
      meta.forEach((m, i) => {
        if (i === 0) font(11, 'bold', INK);
        else font(10, 'normal', MUTED);
        pdf.text(m, PAGE.w - M, M + 6 + i * 14, { align: 'right' });
      });
      ctx.y = Math.max(M + 22, M + 6 + (meta.length - 1) * 14) + 22;
    },
    // A FROM card with the logo beside the business details, and a FOR card.
    // With no customer, the FROM card takes the full width.
    customer(ctx) {
      const { pdf, doc, font, box, wrap, logo, customerLines } = ctx;
      const gap = 14;
      const to = ctx.hasCustomer;
      const fullW = PAGE.w - 2 * M;
      const w = to ? (fullW - gap) / 2 : fullW;
      const L = doc.business.logo;
      const ls = L?.dataUrl ? Math.min(52 / L.width, 44 / L.height) : 0;
      const lw = L ? L.width * ls : 0;
      const lh = L ? L.height * ls : 0;
      const card = (label, name, lines, indent) => {
        const inner = w - 28 - indent;
        font(10);
        // A pair too wide for the card goes on two lines, never wrapping mid-pair.
        const wrapped = lines.flatMap((l) => (pdf.getTextWidth(l) > inner ? l.split('  ·  ') : [l])).flatMap((l) => wrap(l, inner));
        return { label, name: name ? wrap(name, inner)[0] : '', lines: wrapped, indent };
      };
      const cards = [card('FROM', doc.business.name, contactPairs(doc.business.contactLines), lw ? lw + 14 : 0)];
      if (to) cards.push(card('FOR', doc.customer.name, customerLines(), 0));
      const height = (k) => 40 + (k.name ? 15 : 0) + k.lines.length * 13;
      const h = Math.max(...cards.map(height), lh + 28);
      cards.forEach((k, i) => {
        const x = M + i * (w + gap);
        box(x, ctx.y, w, h, SOFT, 6);
        if (i === 0 && lw) logo(x + 14, ctx.y + (h - lh) / 2, 52, 44);
        const tx = x + 14 + k.indent;
        let y = ctx.y + 22;
        font(8, 'bold', MUTED);
        pdf.text(k.label, tx, y, { charSpace: 0.8 });
        if (k.name) { y += 16; font(12, 'bold'); pdf.text(k.name, tx, y); }
        font(10, 'normal');
        k.lines.forEach((l) => { y += 13; pdf.text(l, tx, y); });
      });
      ctx.y += h + 26;
    },
    items(ctx) {
      const { pdf, font, box } = ctx;
      plainItems(ctx, () => {
        box(M - 8, ctx.y - 13, PAGE.w - 2 * M + 16, 22, SOFT, 4);
        font(8, 'bold', MUTED);
        pdf.text('JOB', M, ctx.y);
        pdf.text('PRICE', PAGE.w - M, ctx.y, { align: 'right' });
        ctx.y += 28;
      });
    },
    totals(ctx) {
      const { pdf, doc, font, rule, money } = ctx;
      const totX = PAGE.w - M - 240;
      ctx.ensureSpace(doc.adjustments.length * 18 + 60);
      ctx.y += 8;
      rule(ctx.y);
      ctx.y += 20;
      adjustmentRows(ctx, totX);
      ctx.y += 4;
      font(12, 'bold', BLUE);
      pdf.text('Total', totX, ctx.y + 4);
      font(24, 'bold', BLUE);
      pdf.text(money(doc.total), PAGE.w - M, ctx.y + 7, { align: 'right' });
      ctx.y += 38;
    },
  },

  // 4. Compact: a short header line, the customer on one line, and a table with columns.
  compact: {
    header(ctx) {
      const { pdf, doc, font, rule, wrap, logo } = ctx;
      const h = logo(M, M - 6, 90, 30);
      const textX = h ? M + ctx.logoW + 14 : M;
      font(13, 'bold');
      if (doc.business.name) pdf.text(wrap(doc.business.name, 260)[0], textX, M + 8);
      font(9, 'normal', MUTED);
      // Two details to a line.
      const contactLines = contactPairs(doc.business.contactLines).flatMap((l) => wrap(l, PAGE.w - M - 150 - textX));
      contactLines.forEach((l, i) => pdf.text(l, textX, M + 22 + i * 12));
      font(13, 'bold');
      pdf.text(`SERVICE QUOTE ${doc.number}`, PAGE.w - M, M + 8, { align: 'right' });
      font(9, 'normal', MUTED);
      // The dates stacked, so this column stays narrow next to the contact details.
      const dates = [doc.date, doc.validUntil && `Valid until ${doc.validUntil}`].filter(Boolean);
      dates.forEach((d, i) => pdf.text(d, PAGE.w - M, M + 22 + i * 12, { align: 'right' }));
      const lines = Math.max(contactLines.length, dates.length);
      ctx.y = Math.max(M + 22 + Math.max(0, lines - 1) * 12, M - 6 + h) + 14;
      rule(ctx.y, M, PAGE.w - M, INK, 1);
      ctx.y += 20;
    },
    customer(ctx) {
      if (!ctx.hasCustomer) return;
      const { pdf, doc, font, wrap, customerLines } = ctx;
      const parts = [doc.customer.name, ...customerLines()].filter(Boolean);
      font(10, 'bold');
      pdf.text('For', M, ctx.y);
      font(10, 'normal');
      const lines = wrap(parts.join('  ·  '), PAGE.w - 2 * M - 26);
      lines.forEach((l, i) => pdf.text(l, M + 24, ctx.y + i * 13));
      ctx.y += lines.length * 13 + 14;
    },
    items(ctx) {
      const { pdf, doc, font, box, wrap, money } = ctx;
      const W = PAGE.w - 2 * M;
      const cols = { job: M + 8, detail: M + 230, price: PAGE.w - M - 8 };
      const jobW = cols.detail - cols.job - 12;
      const detailW = cols.price - cols.detail - 70;
      const header = () => {
        box(M, ctx.y, W, 22, INK, 3);
        font(8.5, 'bold', [255, 255, 255]);
        pdf.text('JOB', cols.job, ctx.y + 14.5);
        pdf.text('DETAILS', cols.detail, ctx.y + 14.5);
        pdf.text('PRICE', cols.price, ctx.y + 14.5, { align: 'right' });
        ctx.y += 22;
      };
      header();
      ctx.onNewPage = header;
      let row = 0;
      for (const line of doc.lines) {
        const indent = line.sub ? 12 : 0;
        font(line.sub ? 9.5 : 10);
        const jobLines = wrap(line.sub ? `+ ${line.label}` : line.label, jobW - indent);
        font(9);
        const detailLines = line.detail ? wrap(line.detail, detailW) : [];
        const h = Math.max(jobLines.length, detailLines.length, 1) * 12.5 + 10;
        ctx.ensureSpace(h);
        if (row % 2 === 1) box(M, ctx.y, W, h, ZEBRA);
        const base = ctx.y + 15;
        font(line.sub ? 9.5 : 10, 'normal', line.sub ? MUTED : INK);
        jobLines.forEach((l, k) => pdf.text(l, cols.job + indent, base + k * 12.5));
        font(9, 'normal', MUTED);
        detailLines.forEach((l, k) => pdf.text(l, cols.detail, base + k * 12.5));
        font(10, 'normal', line.sub ? MUTED : INK);
        pdf.text(money(line.amount), cols.price, base, { align: 'right' });
        ctx.y += h;
        row += 1;
      }
      // A hairline under the table.
      ctx.rule(ctx.y, M, PAGE.w - M, [214, 217, 222], 0.75);
      ctx.y += 20;
    },
    totals(ctx) {
      const { pdf, doc, font, money } = ctx;
      const totX = PAGE.w - M - 220;
      ctx.ensureSpace(doc.adjustments.length * 16 + 50);
      adjustmentRows(ctx, totX, 9.5);
      const label = `Total  ${money(doc.total)}`;
      font(14, 'bold');
      const w = pdf.getTextWidth(label) + 24;
      pdf.setDrawColor(...INK);
      pdf.setLineWidth(1.25);
      pdf.roundedRect(PAGE.w - M - w, ctx.y - 6, w, 28, 4, 4, 'S');
      pdf.text(label, PAGE.w - M - 12, ctx.y + 12.5, { align: 'right' });
      ctx.y += 44;
    },
  },
};
