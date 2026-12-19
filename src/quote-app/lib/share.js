/**
 * Getting a quote off the phone: logo shrinking, download, share and copy.
 * Moved from the old quote dialog unchanged.
 */
const LOGO_MAX = { w: 600, h: 300 };

/** Shrink an uploaded logo so it fits in browser storage and the PDF stays small. */
export async function processLogo(file) {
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
export async function copyText(text) {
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

export function downloadBlob(blob, name) {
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

export const canShareFiles = () => {
  try {
    return !!navigator.canShare && navigator.canShare({ files: [new File([''], 'test.pdf', { type: 'application/pdf' })] });
  } catch {
    return false;
  }
};
