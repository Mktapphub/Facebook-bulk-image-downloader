import { useEffect, useRef, useState } from 'react';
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

  useEffect(() => {
    pagesRef.current = pages;
  }, [pages]);

  useEffect(() => {
    return () => {
      pagesRef.current.forEach((p) => {
        if (p.startsWith('blob:')) URL.revokeObjectURL(p);
      });
    };
  }, []);

  const addBlobs = (list) => {
    const next = [];
    for (const b of list) {
      if (b && b.type && b.type.startsWith('image/')) {
        next.push(URL.createObjectURL(b));
      }
    }
    if (!next.length) return;
    setPages((prev) => {
      const updated = [...prev, ...next];
      setStatus(`${updated.length} photo${updated.length === 1 ? '' : 's'} queued locally.`);
      return updated;
    });
  };

  const handleOpen = (e) => {
    e.preventDefault();
    if (!isValidFacebookUrl(link.trim())) {
      setStatus('Paste a valid https:// Facebook post or page URL.');
      return;
    }
    window.open(link.trim(), '_blank', 'noopener');
    setStatus('Opened in a new tab — scroll to load photos, then add them here.');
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
        <label className="btn">
          Add photos
          <input
            type="file"
            accept="image/*"
            multiple
            style={{ display: 'none' }}
            onChange={(e) => {
              addBlobs(Array.from(e.target.files || []));
              e.target.value = '';
            }}
          />
        </label>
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
