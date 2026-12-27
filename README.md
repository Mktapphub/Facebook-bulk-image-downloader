# FB Photo to PDF

Client-side React + Vite app for binding Facebook post photos into a PDF with no server uploads.

## Engine Fixes Included

- Restored headless bookmarklet URL handoff (`window.name`, `postMessage`, and `#d=` fallback) with `srcset` resolution selection and media-key deduplication.
- Fixed host validation and `fetch()` error handling in `App.jsx` so blocked CDN images report counts cleanly and fall back to **Add photos**.
- Hardened `pdfExport.js` image loading with `decode()` plus `onload`/`onerror` fallback.

## Deploy to Vercel

- Build command: `npm run build`
- Output directory: `dist`
