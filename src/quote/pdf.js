/**
 * Draws a quote document as a US Letter PDF with jsPDF.
 * jsPDF is loaded only when a PDF is made, so the calculator page stays small.
 */

const PAGE = { w: 612, h: 792 }; // US Letter in points
const M = 54; // page margin
const BOTTOM = PAGE.h - 52; // content stops here; footer below

const INK = [23, 32, 42];
const MUTED = [93, 102, 114];
const LINE = [222, 220, 212];
const ACCENT = [31, 86, 195];

let jsPdfPromise;
/** Start loading jsPDF early (e.g. when the quote screen opens). */
export function preloadPdf() {
  jsPdfPromise ??= import('jspdf').then((m) => m.jsPDF);
  return jsPdfPromise;
}

/**
 * @param {ReturnType<typeof import('./document.js').buildQuoteDocument>} doc
 * @returns {Promise<Blob>}
 */
export async function createQuotePdf(doc) {
  const JsPDF = await preloadPdf();
  const pdf = new JsPDF({ unit: 'pt', format: 'letter', compress: true });
  pdf.setProperties({ title: `Quote ${doc.number}`, subject: 'Quote', creator: doc.footer });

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
  const wrap = (text, width) => pdf.splitTextToSize(String(text), width);
  const lineH = (size) => size * 1.3;

  let y = M;
  let onNewPage = null; // redraws the table header when a table row spills onto a new page
  /** Start a new page if `needed` points don't fit. Returns true if it did. */
  const ensureSpace = (needed) => {
    if (y + needed <= BOTTOM) return false;
    pdf.addPage();
    y = M;
    onNewPage?.();
    return true;
  };

  // ---------- Header ----------
  let leftY = M;
  const leftW = 300;
  if (doc.business.logo?.dataUrl) {
    const { dataUrl, width, height, format } = doc.business.logo;
    const s = Math.min(150 / width, 52 / height);
    try {
      pdf.addImage(dataUrl, format, M, leftY, width * s, height * s);
      leftY += height * s + 8;
    } catch {
      // A broken logo shouldn't stop the quote.
    }
  }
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
  // Contact details two to a line: "Sam Lee  ·  (555) 123-4567" / "email  ·  website"
  font(9.5, 'normal', INK);
  const contacts = doc.business.contactLines;
  const contactRows = [];
  for (let i = 0; i < contacts.length; i += 2) contactRows.push(contacts.slice(i, i + 2).join('  ·  '));
  if (contactRows.length) leftY += 4;
  for (const row of contactRows) {
    for (const l of wrap(row, leftW)) {
      leftY += 13;
      pdf.text(l, M, leftY);
    }
  }

  let rightY = M + 20;
  font(24, 'bold', ACCENT);
  pdf.text('QUOTE', PAGE.w - M, rightY, { align: 'right' });
  rightY += 10;
  const meta = [['Quote #', doc.number], ['Date', doc.date]];
  if (doc.validUntil) meta.push(['Valid until', doc.validUntil]);
  for (const [label, value] of meta) {
    if (!value) continue;
    rightY += 15;
    font(9, 'normal', MUTED);
    pdf.text(label, PAGE.w - M - 170, rightY);
    font(10, 'bold', INK);
    pdf.text(value, PAGE.w - M, rightY, { align: 'right' });
  }

  y = Math.max(leftY, rightY) + 18;
  rule(y);
  y += 24;

  // ---------- Prepared for ----------
  const c = doc.customer;
  if (c.name || c.contact || c.address) {
    font(8, 'bold', MUTED);
    pdf.text('PREPARED FOR', M, y, { charSpace: 0.8 });
    y += 15;
    if (c.name) {
      font(12, 'bold');
      pdf.text(wrap(c.name, 400)[0], M, y);
      y += 14;
    }
    font(10, 'normal');
    for (const l of [c.contact, ...c.address.split('\n')].filter((s) => s && s.trim())) {
      for (const w of wrap(l.trim(), 400)) {
        pdf.text(w, M, y);
        y += 13;
      }
    }
    y += 14;
  }

  // ---------- Line items ----------
  const amountX = PAGE.w - M;
  const descW = PAGE.w - 2 * M - 110;
  const tableHeader = () => {
    font(8, 'bold', MUTED);
    pdf.text('DESCRIPTION', M, y);
    pdf.text('AMOUNT', amountX, y, { align: 'right' });
    y += 8;
    rule(y, M, PAGE.w - M, INK, 1);
    y += 18;
  };
  tableHeader();
  onNewPage = tableHeader;

  doc.lines.forEach((line, i) => {
    const indent = line.sub ? 16 : 0;
    const size = line.sub ? 10 : 11;
    font(size); // wrap with the size the text is drawn at
    const labelLines = wrap(line.label, descW - indent);
    font(9);
    const detailLines = line.detail ? wrap(line.detail, descW - indent) : [];
    const height = labelLines.length * lineH(size) + detailLines.length * lineH(9);

    if (line.sub) {
      y += 12; // add-on sits one line below the job's last line
      ensureSpace(height);
    } else if (i > 0) {
      // A thin line between jobs (not between a job and its own add-ons).
      if (!ensureSpace(height + 26)) {
        y += 8;
        rule(y);
        y += 17;
      }
    } else {
      ensureSpace(height);
    }

    font(size, 'normal', line.sub ? MUTED : INK);
    labelLines.forEach((l, k) => pdf.text(l, M + indent, y + k * lineH(size)));
    pdf.text(money(line.amount), amountX, y, { align: 'right' });
    y += (labelLines.length - 1) * lineH(size);
    if (detailLines.length) {
      font(9, 'normal', MUTED);
      detailLines.forEach((l, k) => pdf.text(l, M + indent, y + 13 + k * lineH(9)));
      y += 13 + (detailLines.length - 1) * lineH(9);
    }
    y += 4;
  });
  onNewPage = null;

  // ---------- Totals ----------
  const totX = PAGE.w - M - 240;
  ensureSpace(doc.adjustments.length * 18 + 60);
  y += 10;
  rule(y, M, PAGE.w - M, INK, 1);
  y += 20;
  for (const a of doc.adjustments) {
    font(10, 'normal', a.kind === 'discount' ? [29, 107, 58] : INK);
    pdf.text(a.label, totX, y);
    pdf.text(a.kind === 'minimum' || a.kind === 'fee' ? `+${money(a.amount)}` : money(a.amount), amountX, y, { align: 'right' });
    y += 18;
  }
  if (doc.adjustments.length) {
    rule(y - 8, totX, PAGE.w - M);
    y += 8;
  }
  font(12, 'bold');
  pdf.text('Total', totX, y + 4);
  font(20, 'bold', ACCENT);
  pdf.text(money(doc.total), amountX, y + 6, { align: 'right' });
  y += 34;

  // ---------- Notes, terms, acceptance ----------
  // keepWithNext: extra space to keep on the same page (the signature line after Terms).
  const paragraph = (title, text, keepWithNext = 0) => {
    if (!text) return;
    font(9.5);
    const lines = text.split('\n').flatMap((p) => (p.trim() ? wrap(p.trim(), PAGE.w - 2 * M) : ['']));
    const whole = 20 + lines.length * lineH(9.5) + keepWithNext;
    ensureSpace(whole <= BOTTOM - M ? whole : 20 + Math.min(lines.length, 3) * lineH(9.5));
    font(10, 'bold');
    pdf.text(title, M, y);
    y += 15;
    font(9.5, 'normal', [55, 63, 74]);
    for (const l of lines) {
      ensureSpace(lineH(9.5));
      pdf.text(l, M, y);
      y += lineH(9.5);
    }
    y += 14;
  };
  paragraph('Notes', doc.notes);
  paragraph('Terms', doc.terms, 36);

  ensureSpace(24);
  y += 14;
  font(9, 'normal', MUTED);
  pdf.text('Accepted by', M, y);
  rule(y + 2, M + 60, M + 290, MUTED, 0.5);
  pdf.text('Date', M + 310, y);
  rule(y + 2, M + 336, PAGE.w - M, MUTED, 0.5);

  // ---------- Footer on every page ----------
  const pages = pdf.getNumberOfPages();
  for (let p = 1; p <= pages; p++) {
    pdf.setPage(p);
    font(8, 'normal', [140, 146, 155]);
    pdf.text(doc.footer, PAGE.w / 2, PAGE.h - 30, { align: 'center' });
    if (pages > 1) pdf.text(`Page ${p} of ${pages}`, PAGE.w - M, PAGE.h - 30, { align: 'right' });
  }

  return pdf.output('blob');
}
