import { jsPDF } from 'jspdf';

async function loadImage(src) {
  const im = new Image();
  im.decoding = 'async';
  im.src = src;
  if (typeof im.decode === 'function') {
    try {
      await im.decode();
      return im;
    } catch {}
  }
  await new Promise((resolve, reject) => {
    im.onload = () => resolve();
    im.onerror = () => reject(new Error('image load failed'));
  });
  return im;
}

export async function exportPagesToPdf(pages, { quality = 'best', pageSize = 'fit', onProgress, fileName = 'fb-photos' } = {}) {
  const best = quality === 'best';
  const a4 = pageSize === 'a4';
  let doc = null;

  for (let i = 0; i < pages.length; i++) {
    if (onProgress) onProgress(i + 1, pages.length);
    const im = await loadImage(pages[i]);
    const natW = im.naturalWidth || im.width;
    const natH = im.naturalHeight || im.height;
    const maxDim = best ? 2400 : 1200;
    const scale = Math.min(1, maxDim / Math.max(natW, natH));
    const cw = Math.max(1, Math.round(natW * scale));
    const ch = Math.max(1, Math.round(natH * scale));

    const canvas = document.createElement('canvas');
    canvas.width = cw;
    canvas.height = ch;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, cw, ch);
    ctx.drawImage(im, 0, 0, cw, ch);

    const fmt = a4 ? 'a4' : [cw, ch];
    const orientation = cw > ch ? 'l' : 'p';
    if (!doc) doc = new jsPDF({ unit: 'pt', format: fmt, orientation });
    else doc.addPage(fmt, orientation);

    const pageW = doc.internal.pageSize.getWidth();
    const pageH = doc.internal.pageSize.getHeight();
    const ratio = Math.min(pageW / cw, pageH / ch);
    const drawW = cw * ratio;
    const drawH = ch * ratio;

    doc.addImage(
      canvas.toDataURL('image/jpeg', best ? 0.92 : 0.65),
      'JPEG',
      (pageW - drawW) / 2,
      (pageH - drawH) / 2,
      drawW,
      drawH
    );
  }

  doc.save(`${fileName}.pdf`);
}
