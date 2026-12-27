import JSZip from 'jszip';

const EXT = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/gif': 'gif', 'image/bmp': 'bmp' };

/* Saves the original files, numbered in page order, as one ZIP. */
export async function exportImagesToZip(urls, { onProgress, fileName = 'fb-photos' } = {}) {
  const zip = new JSZip();
  const width = Math.max(2, String(urls.length).length);
  for (let i = 0; i < urls.length; i++) {
    if (onProgress) onProgress(i + 1, urls.length);
    const blob = await (await fetch(urls[i])).blob();
    zip.file(`photo-${String(i + 1).padStart(width, '0')}.${EXT[blob.type] || 'jpg'}`, blob);
  }
  const out = await zip.generateAsync({ type: 'blob' }); // images are already compressed
  const href = URL.createObjectURL(out);
  const a = document.createElement('a');
  a.href = href;
  a.download = `${fileName}.zip`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(href), 60000);
}
