import { useEffect, useMemo, useRef, useState } from 'react';
import { collectUrlsScript } from './utils/bookmarklet';
import { toFileName } from './utils/fileName';

const FB_HOST = /(^|\.)(facebook\.com|fb\.watch|fb\.com)$/;

function isHost(raw, pattern) {
  try {
    const u = new URL(raw);
    return u.protocol === 'https:' && pattern.test(u.hostname);
  } catch {
    return false;
  }
}

const mediaKey = (u) => u.match(/\d+_\d+_\d+_n/)?.[0] ?? u.split('?')[0];
const plural = (n) => `${n} photo${n === 1 ? '' : 's'}`;

export default function App() {
  const [link, setLink] = useState('');
  const [pages, setPages] = useState([]);
  const [selected, setSelected] = useState(() => new Set());
  const [notice, setNotice] = useState(null);
  const [progress, setProgress] = useState(null);
  const [quality, setQuality] = useState('best');
  const [pageSize, setPageSize] = useState('fit');
  const [name, setName] = useState('');
  const [dropping, setDropping] = useState(false);
  const [exporting, setExporting] = useState(false);

  const pagesRef = useRef([]);
  const keys = useRef(new Set());
  const batches = useRef(new Set());
  const dragId = useRef(null);
  const nextId = useRef(1);
  const fileRef = useRef(null);

  const bookmarklet = useMemo(() => collectUrlsScript(window.location.origin + window.location.pathname), []);

  useEffect(() => { pagesRef.current = pages; }, [pages]);

  const say = (text, tone = 'info') => setNotice(text ? { text, tone } : null);

  /* Returns false when the photo is already in the list. */
  const addPhoto = (blob, key) => {
    if (keys.current.has(key)) return false;
    keys.current.add(key);
    const page = { id: nextId.current++, key, url: URL.createObjectURL(blob) };
    setPages((prev) => [...prev, page]);
    return true;
  };

  const addFiles = (list) => {
    const images = Array.from(list).filter((f) => f.type.startsWith('image/'));
    if (!images.length) return say('Choose image files (JPG, PNG or WebP).', 'warn');
    const added = images.filter((f) => addPhoto(f, `file:${f.name}:${f.size}:${f.lastModified}`)).length;
    const skipped = images.length - added;
    say(`Added ${plural(added)}.${skipped ? ` Skipped ${plural(skipped)} already in the list.` : ''}`);
  };

  const ingestUrls = async (urls, expected = 0) => {
    const clean = new Map();
    (urls || []).forEach((u) => {
      if (typeof u === 'string' && isHost(u, /(^|\.)(fbcdn\.net|facebook\.com)$/)) clean.set(mediaKey(u), u);
    });
    if (!clean.size) return;
    let done = 0;
    let failed = 0;
    for (const [key, url] of clean) {
      setProgress({ label: 'Loading photos', value: done, total: clean.size });
      try {
        if (!keys.current.has(key)) {
          const res = await fetch(url, { referrerPolicy: 'no-referrer' });
          if (!res.ok) throw new Error('fetch');
          const blob = await res.blob();
          if (!blob.type.startsWith('image/')) throw new Error('type');
          addPhoto(blob, key);
        }
      } catch {
        failed++;
      }
      done++;
    }
    setProgress(null);
    const loaded = clean.size - failed;
    if (failed) say(`Loaded ${loaded} of ${clean.size}. Save the other ${failed} from Facebook and add them with “Add files”.`, 'warn');
    else if (expected > loaded) say(`Loaded ${loaded} of ${expected} photos in the post. Add the missing ones with “Add files”.`, 'warn');
    else say(`Loaded ${plural(loaded)} from the post.`);
  };

  useEffect(() => {
    const accept = (data) => {
      if (!data || !Array.isArray(data.urls)) return;
      const id = data.batch || data.urls.join('|');
      if (batches.current.has(id)) return;
      batches.current.add(id);
      /* Name the files after the first post in the list. */
      if (!keys.current.size) setName(toFileName(data.title));
      ingestUrls(data.urls, Number(data.expected) || 0);
    };
    const readHash = () => {
      if (!window.location.hash.startsWith('#d=')) return;
      try {
        accept(JSON.parse(decodeURIComponent(window.location.hash.slice(3))));
      } catch {
        say('The transfer was incomplete. Send the photos again.', 'warn');
      }
      window.history.replaceState(null, '', window.location.pathname + window.location.search);
    };
    const onMessage = (e) => {
      if (e.data?.type !== 'FB_PHOTO_URLS' || !isHost(e.origin, FB_HOST)) return;
      e.source?.postMessage({ type: 'FB_PHOTO_ACK', batch: e.data.batch }, e.origin);
      accept(e.data);
    };
    window.addEventListener('message', onMessage);
    window.addEventListener('hashchange', readHash);
    readHash();
    return () => {
      window.removeEventListener('message', onMessage);
      window.removeEventListener('hashchange', readHash);
    };
  }, []);

  const remove = (ids) => {
    pagesRef.current.filter((p) => ids.has(p.id)).forEach((p) => {
      keys.current.delete(p.key);
      URL.revokeObjectURL(p.url);
    });
    setPages((prev) => prev.filter((p) => !ids.has(p.id)));
    if (!keys.current.size) setName('');
    setSelected((prev) => new Set([...prev].filter((id) => !ids.has(id))));
    say('');
  };

  const move = (id, to) => {
    setPages((prev) => {
      const from = prev.findIndex((p) => p.id === id);
      if (from < 0 || to < 0 || to >= prev.length) return prev;
      const next = [...prev];
      next.splice(to, 0, ...next.splice(from, 1));
      return next;
    });
  };

  const toggle = (id) => setSelected((prev) => {
    const next = new Set(prev);
    if (!next.delete(id)) next.add(id);
    return next;
  });

  const openPost = (e) => {
    e.preventDefault();
    const url = link.trim();
    if (!isHost(url, FB_HOST)) return say('Paste a full Facebook link that starts with https://', 'warn');
    window.open(url, '_blank', 'noopener,noreferrer');
    say('Opened in a new tab. When the post is on screen, click your “FB Photo to PDF” bookmark.');
  };

  const copyBookmark = () => {
    const fail = () => say('Could not copy. Drag the button to your bookmarks bar instead.', 'warn');
    if (!navigator.clipboard) return fail();
    navigator.clipboard.writeText(bookmarklet).then(() => say('Bookmark code copied. Create a bookmark named “FB Photo to PDF” and paste it as the address.'), fail);
  };

  const download = async () => {
    setExporting(true);
    try {
      /* Loaded on first use, so the page itself opens quickly. */
      const { exportPagesToPdf } = await import('./utils/pdfExport');
      await exportPagesToPdf(pages.map((p) => p.url), {
        quality,
        pageSize,
        fileName: toFileName(name) || undefined,
        onProgress: (value, total) => setProgress({ label: 'Building PDF', value, total }),
      });
      say('PDF downloaded.');
    } catch {
      say('One of the photos could not be read. Remove it and try again.', 'warn');
    }
    setProgress(null);
    setExporting(false);
  };

  const downloadImages = async () => {
    setExporting(true);
    try {
      const { exportImagesToZip } = await import('./utils/zipExport');
      await exportImagesToZip(pages.map((p) => p.url), {
        fileName: toFileName(name) || undefined,
        onProgress: (value, total) => setProgress({ label: 'Packing images', value, total }),
      });
      say(`Downloaded ${plural(pages.length)} as a ZIP file.`);
    } catch {
      say('The ZIP file could not be created. Try again with fewer photos.', 'warn');
    }
    setProgress(null);
    setExporting(false);
  };

  const onDrop = (e) => {
    e.preventDefault();
    setDropping(false);
    if (e.dataTransfer.files.length && dragId.current === null) addFiles(e.dataTransfer.files);
  };

  const busy = exporting || (progress !== null);

  return (
    <div
      className={dropping ? 'app dropping' : 'app'}
      onDragOver={(e) => { e.preventDefault(); if (dragId.current === null) setDropping(true); }}
      onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setDropping(false); }}
      onDrop={onDrop}
    >
      <header className="top">
        <span className="logo" aria-hidden="true">PDF</span>
        <div>
          <h1>FB Photo to PDF</h1>
          <p className="tagline">Facebook bulk image downloader and PDF tool</p>
        </div>
        <span className="privacy">Photos stay in your browser</span>
      </header>

      <main className="layout">
        <aside className="side">
          <section className="card">
            <h2><b>1</b>Set up once</h2>
            <p>Drag this button to your bookmarks bar.</p>
            <a
              className="btn grab"
              ref={(el) => el?.setAttribute('href', bookmarklet)}
              onClick={(e) => { e.preventDefault(); copyBookmark(); }}
            >
              FB Photo to PDF
            </a>
            <p className="hint">Or click it to copy the code. If you have an older “Grab” bookmark, delete it.</p>
          </section>

          <section className="card">
            <h2><b>2</b>Open the post</h2>
            <form onSubmit={openPost}>
              <input type="url" required value={link} onChange={(e) => setLink(e.target.value)} placeholder="https://facebook.com/…" aria-label="Facebook post link" />
              <button type="submit">Open</button>
            </form>
            <p className="hint">Keep the post in view, click the “FB Photo to PDF” bookmark, then “Send to PDF tool”.</p>
          </section>

          <section className="card">
            <h2><b>3</b>Save the PDF</h2>
            <label className="name-field">File name
              <input type="text" value={name} onChange={(e) => setName(e.target.value)} placeholder="fb-photos" />
            </label>
            <label>Quality
              <select value={quality} onChange={(e) => setQuality(e.target.value)}>
                <option value="best">Best</option>
                <option value="small">Smaller file</option>
              </select>
            </label>
            <label>Page size
              <select value={pageSize} onChange={(e) => setPageSize(e.target.value)}>
                <option value="fit">Fit each photo</option>
                <option value="a4">A4</option>
              </select>
            </label>
            <button type="button" className="primary" disabled={!pages.length || busy} onClick={download}>
              {exporting ? 'Working…' : pages.length ? `Download PDF (${pages.length})` : 'Download PDF'}
            </button>
            <button type="button" className="secondary" disabled={!pages.length || busy} onClick={downloadImages}>
              Download all images
            </button>
          </section>
        </aside>

        <section className="board" aria-label="PDF pages">
          <div className="toolbar">
            <h2>{pages.length ? `${pages.length} page${pages.length === 1 ? '' : 's'}` : 'Your pages'}</h2>
            <button type="button" onClick={() => fileRef.current.click()}>Add files</button>
            {pages.length > 0 && (
              <>
                <button type="button" onClick={() => setSelected(selected.size === pages.length ? new Set() : new Set(pages.map((p) => p.id)))} disabled={busy}>
                  {selected.size === pages.length ? 'Select none' : 'Select all'}
                </button>
                <button type="button" className="danger" disabled={!selected.size || busy} onClick={() => remove(selected)}>
                  Delete{selected.size ? ` (${selected.size})` : ''}
                </button>
              </>
            )}
            <input ref={fileRef} type="file" accept="image/*" multiple hidden onChange={(e) => { addFiles(e.target.files); e.target.value = ''; }} />
          </div>

          <div role="status">
            {progress ? (
              <div className="notice">
                {progress.label}: {progress.value} of {progress.total}
                <progress value={progress.value} max={progress.total} />
              </div>
            ) : notice && <div className={`notice ${notice.tone}`}>{notice.text}</div>}
          </div>

          {pages.length === 0 ? (
            <button type="button" className="empty" onClick={() => fileRef.current.click()}>
              <strong>Drop photos here</strong>
              <span>or click to choose files. Photos sent from a Facebook post also appear here.</span>
            </button>
          ) : (
            <ol className="grid">
              {pages.map((p, i) => (
                <li
                  key={p.id}
                  className={selected.has(p.id) ? 'page selected' : 'page'}
                  draggable={!busy}
                  onDragStart={(e) => { dragId.current = p.id; e.dataTransfer.setData('text/plain', String(p.id)); }}
                  onDragOver={(e) => { if (dragId.current !== null) e.preventDefault(); }}
                  onDrop={() => { if (dragId.current !== null) move(dragId.current, i); }}
                  onDragEnd={() => { dragId.current = null; }}
                >
                  <label className="thumb">
                    <img src={p.url} alt={`Page ${i + 1}`} draggable="false" />
                    <input type="checkbox" checked={selected.has(p.id)} onChange={() => toggle(p.id)} aria-label={`Select page ${i + 1}`} />
                  </label>
                  <div className="page-bar">
                    <button type="button" onClick={() => move(p.id, i - 1)} disabled={i === 0 || busy} aria-label={`Move page ${i + 1} earlier`}>←</button>
                    <span>{i + 1}</span>
                    <button type="button" onClick={() => move(p.id, i + 1)} disabled={i === pages.length - 1 || busy} aria-label={`Move page ${i + 1} later`}>→</button>
                    <button type="button" onClick={() => remove(new Set([p.id]))} disabled={busy} aria-label={`Delete page ${i + 1}`}>✕</button>
                  </div>
                </li>
              ))}
            </ol>
          )}
          {pages.length > 0 && (
            <div className="mobile-download">
              <button type="button" className="secondary" disabled={busy} onClick={downloadImages}>Download all images</button>
              <button type="button" className="primary" disabled={busy} onClick={download}>
                {exporting ? 'Working…' : `Download PDF (${pages.length})`}
              </button>
            </div>
          )}
          <p className="hint">On a phone, the bookmark may only reach the photos visible in the post. Save the rest to your gallery and use “Add files”.</p>
        </section>
      </main>
    </div>
  );
}
