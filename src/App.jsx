import { useEffect, useMemo, useRef, useState } from 'react';
import { collectUrlsScript } from './utils/bookmarklet';
import { exportPagesToPdf } from './utils/pdfExport';

function isValidFacebookUrl(raw) {
  try {
    const u = new URL(raw);
    return u.protocol === 'https:' && /(^|\.)(facebook\.com|fb\.watch|fb\.com)$/.test(u.hostname);
  } catch {
    return false;
  }
}

export default function App() {
  const [link, setLink] = useState('');
  const [pages, setPages] = useState([]);
  const [status, setStatus] = useState('');
  const [quality, setQuality] = useState('best');
  const [pageSize, setPageSize] = useState('fit');
  const [exporting, setExporting] = useState(false);
  const pagesRef = useRef([]);
  const fileInputRef = useRef(null);

  useEffect(() => { pagesRef.current = pages; }, [pages]);
  useEffect(() => () => {
    pagesRef.current.forEach((p) => { if (p.startsWith('blob:')) URL.revokeObjectURL(p); });
  }, []);

  const bookmarklet = useMemo(
    () => collectUrlsScript(window.location.origin + window.location.pathname),
    []
  );

  const addFiles = (list) => {
    const next = [];
    for (const f of list) {
      if (f && (f.type?.startsWith('image/') || /\.(jpe?g|png|webp|gif|bmp)$/i.test(f.name || ''))) {
        next.push(URL.createObjectURL(f));
      }
    }
    if (!next.length) {
      setStatus('Select image files (JPG, PNG, or WebP).');
      return;
    }
    setPages((prev) => {
      const updated = [...prev, ...next];
      setStatus(`${updated.length} photo${updated.length === 1 ? '' : 's'} queued locally.`);
      return updated;
    });
  };

  const removePage = (index) => {
    setPages((prev) => {
      const target = prev[index];
      if (target?.startsWith('blob:')) URL.revokeObjectURL(target);
      const updated = prev.filter((_, i) => i !== index);
      setStatus(updated.length ? `${updated.length} photo${updated.length === 1 ? '' : 's'} queued locally.` : '');
      return updated;
    });
  };

  const clearPages = () => {
    pages.forEach((p) => { if (p.startsWith('blob:')) URL.revokeObjectURL(p); });
    setPages([]);
    setStatus('');
  };

  const ingestUrls = async (urls) => {
    const seen = new Set();
    const clean = (urls || []).filter((u) => {
      if (typeof u !== 'string' || !/^https:\/\/[^/]+\.(fbcdn\.net|facebook\.com)/.test(u) || seen.has(u)) return false;
      seen.add(u);
      return true;
    });
    if (!clean.length) return;
    const blobs = [];
    let blocked = 0;
    for (let i = 0; i < clean.length; i++) {
      setStatus(`Fetching ${i + 1} of ${clean.length}…`);
      try {
        const res = await fetch(clean[i], { referrerPolicy: 'no-referrer' });
        if (!res.ok) throw new Error('fetch');
        const blob = await res.blob();
        if (!blob.type.startsWith('image/')) throw new Error('type');
        blobs.push(blob);
      } catch {
        blocked++;
      }
    }
    if (blobs.length) addFiles(blobs);
    if (blocked) setStatus(`${blobs.length} loaded, ${blocked} blocked by CDN — use Add photos for the rest.`);
  };

  useEffect(() => {
    const readTransfer = () => {
      let urls = null;
      if (window.name && (window.name.includes('"source":"fb-photo-to-pdf"') || window.name.includes('"source":"pixbinder"'))) {
        try {
          const parsed = JSON.parse(window.name);
          if (Array.isArray(parsed?.urls)) urls = parsed.urls;
        } catch {}
        window.name = '';
      }
      if (!urls && window.location.hash.startsWith('#d=')) {
        try {
          urls = JSON.parse(decodeURIComponent(window.location.hash.slice(3)));
        } catch {
          setStatus('Transfer incomplete — send again.');
        }
        window.history.replaceState(null, '', window.location.pathname + window.location.search);
      }
      if (urls?.length) ingestUrls(urls);
    };

    const onMsg = (e) => {
      const t = e.data?.type;
      if ((t === 'FB_PHOTO_URLS' || t === 'PIXBINDER_URLS') && Array.isArray(e.data.urls)) {
        ingestUrls(e.data.urls);
      }
    };

    window.addEventListener('hashchange', readTransfer);
    window.addEventListener('message', onMsg);
    readTransfer();
    return () => {
      window.removeEventListener('hashchange', readTransfer);
      window.removeEventListener('message', onMsg);
    };
  }, []);

  const handleOpen = (e) => {
    e.preventDefault();
    const clean = link.trim();
    if (!isValidFacebookUrl(clean)) {
      setStatus('Paste a valid https:// Facebook post or page URL.');
      return;
    }
    window.open(clean, '_blank', 'noopener,noreferrer');
    setStatus('Opened in a new tab — scroll to load photos, then tap Grab bookmark.');
  };

  const handleCopyBookmarklet = () => {
    if (!navigator.clipboard?.writeText) {
      setStatus('Drag Grab bookmark to your bookmarks bar or save its URL.');
      return;
    }
    navigator.clipboard.writeText(bookmarklet).then(
      () => setStatus('Grab bookmark code copied — drag it or paste as a bookmark URL.'),
      () => setStatus('Drag Grab bookmark to your bookmarks bar or save its URL.')
    );
  };

  const handleExport = async () => {
    if (!pages.length || exporting) return;
    setExporting(true);
    try {
      await exportPagesToPdf(pages, {
        quality,
        pageSize,
        onProgress: (cur, tot) => setStatus(`Binding ${cur} of ${tot}…`),
      });
      setStatus('PDF downloaded.');
    } catch {
      setStatus('Could not read one of the photos.');
    } finally {
      setExporting(false);
    }
  };

  return (
    <main className="shell">
      <header>
        <svg className="brand-mark" viewBox="0 0 48 48" aria-hidden="true">
          <rect width="48" height="48" rx="12" fill="#071122" />
          <rect x="1.5" y="1.5" width="45" height="45" rx="10.5" fill="none" stroke="#ebc572" strokeOpacity="0.7" strokeWidth="1.5" />
          <rect x="12" y="14" width="16" height="20" rx="2.5" fill="none" stroke="#fae5b2" strokeWidth="2" />
          <path d="M28 17h6a2 2 0 0 1 2 2v15a2 2 0 0 1-2 2H17" fill="none" stroke="#ebc572" strokeWidth="2" />
          <path d="M15.5 30l4-5 3 3.5 2.5-3 3.5 4.5z" fill="#fae5b2" />
        </svg>
        <h1>FB Photo to PDF</h1>
        <p>Combine Facebook post photos into one PDF locally in your browser</p>
      </header>

      <form className="bar" onSubmit={handleOpen}>
        <input
          type="url"
          required
          value={link}
          onChange={(e) => setLink(e.target.value)}
          placeholder="Paste a Facebook post or page URL"
          aria-label="Facebook post or page URL"
        />
        <button className="primary" type="submit">Open</button>
      </form>

      <div className="actions">
        <button type="button" onClick={() => fileInputRef.current?.click()}>Add photos</button>
        <a
          className="btn grab-btn"
          href={bookmarklet}
          onClick={(e) => { e.preventDefault(); handleCopyBookmarklet(); }}
        >
          Grab bookmark
        </a>
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          multiple
          hidden
          onChange={(e) => {
            addFiles(Array.from(e.target.files || []));
            e.target.value = '';
          }}
        />
      </div>

      <div className="panel">
        <div className="panel-row">
          <span className="muted">Photos queued: <span className="gold">{pages.length}</span></span>
          <span className="muted">No server upload</span>
        </div>
        <div className="export-row">
          <select aria-label="Quality" value={quality} onChange={(e) => setQuality(e.target.value)}>
            <option value="best">Best quality</option>
            <option value="small">Smaller file</option>
          </select>
          <select aria-label="Page size" value={pageSize} onChange={(e) => setPageSize(e.target.value)}>
            <option value="fit">Fit photo</option>
            <option value="a4">A4</option>
          </select>
          <button className="primary" type="button" disabled={!pages.length || exporting} onClick={handleExport}>
            {exporting ? 'Binding…' : 'Download PDF'}
          </button>
        </div>
      </div>

      <section className="overview" hidden={!pages.length} aria-label="PDF page overview">
        <div className="overview-head">
          <h2>PDF page overview</h2>
          <button type="button" onClick={clearPages}>Clear</button>
        </div>
        <div className="page-grid">
          {pages.map((src, i) => (
            <figure className="pdf-page" key={src}>
              <img src={src} alt={`PDF page ${i + 1}`} />
              <button type="button" onClick={() => removePage(i)}>Remove</button>
            </figure>
          ))}
        </div>
      </section>

      <section className="guide" aria-label="How to use">
        <h2>How to use</h2>
        <p className="muted">
          Paste your Facebook post link and hit Open so you can view all the pictures, then tap Add photos to bring them in from your phone or computer. Pick your quality and page size and click Download PDF to save one neat file right to your device—nothing ever leaves your browser. Behind the scenes, a small JavaScript runner resizes your pictures on a canvas and packs them into a PDF using jsPDF.
        </p>
      </section>

      <p className="status" role="status">{status}</p>
    </main>
  );
}
