/* Post-scoped photo collector, delivered as a bookmarklet.
   run() is stringified, so it must stay self-contained (no imports, no outer variables). */
export function collectUrlsScript(toolUrl) {
  function run(target) {
    if (window.__fbp2pdfBusy) return;
    var sleep = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
    var all = function (root, sel) { return Array.prototype.slice.call(root.querySelectorAll(sel)); };
    var srcOf = function (im) { return im.currentSrc || im.src || ''; };
    var mediaKey = function (u) {
      var m = (u || '').match(/\d+_\d+_\d+_n/);
      return m ? m[0] : (u || '').split('?')[0];
    };
    var isFbImg = function (im) {
      var u = srcOf(im);
      return /fbcdn\.net/.test(u) && !/emoji|rsrc\.php/i.test(u);
    };
    var param = function (href, name) {
      try { return new URL(href, location.href).searchParams.get(name) || ''; } catch (e) { return ''; }
    };
    var setOf = function (href) { return param(href, 'set'); };
    /* pcb. and gm. sets belong to one post. a. sets are whole albums. */
    var isPostSet = function (s) { return /^(pcb|gm)\./.test(s); };
    var isPhotoRoute = function () { return /\/photo/.test(location.pathname); };
    var photoId = function () { return param(location.href, 'fbid') || location.pathname; };

    /* How much of an element is on screen, used to pick the post you are looking at. */
    var onScreen = function (el) {
      var r = el.getBoundingClientRect();
      var w = Math.max(0, Math.min(r.right, innerWidth) - Math.max(r.left, 0));
      var h = Math.max(0, Math.min(r.bottom, innerHeight) - Math.max(r.top, 0));
      return w * h;
    };
    var photoLinks = function (root) {
      return all(root, 'a[href*="/photo"]').filter(function (a) { return a.querySelector('img'); });
    };
    var findPost = function () {
      var dialog = all(document, '[role="dialog"]').filter(function (d) { return photoLinks(d).length; }).pop();
      var links = photoLinks(dialog || document);
      var groups = new Map();
      links.forEach(function (a) {
        var id = setOf(a.href) || a.closest('[role="article"]') || a.href;
        if (!groups.has(id)) groups.set(id, []);
        groups.get(id).push(a);
      });
      var best = null, bestScore = 0;
      groups.forEach(function (list) {
        var score = list.reduce(function (s, a) { return s + onScreen(a); }, 0);
        if (score > bestScore) { bestScore = score; best = list; }
      });
      /* Nothing on screen: only guess when there is a single candidate. */
      if (!best && groups.size === 1) best = groups.values().next().value;
      return best || [];
    };
    /* Facebook shows "+N" on the last tile when a post has more photos than tiles. */
    var hiddenCount = function (links) {
      var n = 0;
      links.forEach(function (a) {
        var box = a.parentElement && photoLinks(a.parentElement).length <= 1 ? a.parentElement : a;
        all(box, 'div,span').concat([a]).forEach(function (el) {
          var m = (el.textContent || '').trim().match(/^\+\s?(\d{1,3})$/);
          if (m) n = Math.max(n, Number(m[1]));
        });
      });
      return n;
    };
    /* Caption, layer 1: the attributes Facebook puts on post text.
       Layer 2: the longest plain text block, for layouts without those attributes. */
    var captionIn = function (root, before) {
      var usable = function (el) {
        var comment = el.closest('[role="article"]');
        if (comment && comment !== root && root.contains(comment)) return false;
        return !before || !!(el.compareDocumentPosition(before) & Node.DOCUMENT_POSITION_FOLLOWING);
      };
      var text = function (el) { return (el.innerText || el.textContent || '').trim(); };
      var marked = all(root, '[data-ad-preview="message"],[data-ad-comet-preview="message"],[data-ad-rendering-role="story_message"]')
        .filter(usable).map(text).filter(Boolean)[0];
      var guess = marked || all(root, 'div[dir="auto"],span[dir="auto"]')
        .filter(function (el) { return usable(el) && !el.closest('h1,h2,h3,h4,a,button,[role="button"],form,[role="navigation"],[role="banner"]'); })
        .map(text)
        .reduce(function (best, t) { return t.length > best.length ? t : best; }, '');
      return guess.slice(0, 300);
    };
    /* The box around one post. */
    var postBox = function (link) {
      var box = link.closest('[aria-posinset],[role="article"],[role="dialog"]');
      if (box) return box;
      box = link;
      while (box.parentElement && box.parentElement !== document.body && box.parentElement.getAttribute('role') !== 'feed') box = box.parentElement;
      return box;
    };
    /* In the photo viewer the caption sits in the side panel. */
    var viewerCaption = function () {
      var panel = document.querySelector('[role="complementary"]') || all(document, '[role="dialog"]').pop();
      return panel ? captionIn(panel) : '';
    };
    /* Last resort: the tab title, unless it only says "Facebook". */
    var tabCaption = function () {
      var t = document.title.replace(/^\(\d+\+?\)\s*/, '').replace(/\s*[|\-]\s*Facebook\s*$/i, '').trim();
      return /^facebook$/i.test(t) ? '' : t;
    };
    var viewerImg = function () {
      var marked = all(document, 'img[data-visualcompletion="media-viewer-image"]').filter(isFbImg).pop();
      if (marked) return srcOf(marked);
      var root = all(document, '[role="dialog"]').filter(function (d) { return all(d, 'img').some(isFbImg); }).pop() || document;
      var best = '', bestArea = 0;
      all(root, 'img').forEach(function (im) {
        if (!isFbImg(im) || im.closest('[role="article"],[role="complementary"]')) return;
        var r = im.getBoundingClientRect();
        var area = r.width * r.height;
        if (area > bestArea) { bestArea = area; best = srcOf(im); }
      });
      return best;
    };

    var box = document.createElement('div');
    box.style.cssText = 'position:fixed;z-index:2147483647;left:50%;bottom:24px;transform:translateX(-50%);width:min(340px,92vw);background:#fff;color:#111;border:1px solid #d5d8de;border-radius:14px;box-shadow:0 12px 40px rgba(0,0,0,.35);padding:14px;font:600 14px/1.4 system-ui,sans-serif;text-align:center';
    var label = document.createElement('div');
    var row = document.createElement('div');
    row.style.cssText = 'display:flex;gap:8px;margin-top:10px';
    var button = function (text, primary, onClick) {
      var b = document.createElement('button');
      b.type = 'button';
      b.textContent = text;
      b.style.cssText = 'flex:1;min-height:40px;border-radius:9px;cursor:pointer;font:600 14px system-ui,sans-serif;border:1px solid ' + (primary ? '#0866ff;background:#0866ff;color:#fff' : '#d5d8de;background:#fff;color:#111');
      b.onclick = onClick;
      row.appendChild(b);
      return b;
    };
    var stopped = false, timer = 0;
    var close = function () { stopped = true; clearInterval(timer); box.remove(); window.__fbp2pdfBusy = false; };

    var send = function (urls, expected, title) {
      var data = { type: 'FB_PHOTO_URLS', batch: Date.now().toString(36) + Math.random().toString(36).slice(2), urls: urls, expected: expected, title: title };
      var origin = new URL(target).origin;
      var win = window.open(target, '_blank');
      if (!win) {
        location.href = target + '#d=' + encodeURIComponent(JSON.stringify(data));
        return;
      }
      /* Repeat only until the tool confirms it has the batch. */
      var tries = 0;
      var onAck = function (e) {
        if (e.source === win && e.data && e.data.type === 'FB_PHOTO_ACK' && e.data.batch === data.batch) finish();
      };
      var finish = function () { window.removeEventListener('message', onAck); close(); };
      window.addEventListener('message', onAck);
      timer = setInterval(function () {
        if (++tries > 120 || win.closed) return finish();
        win.postMessage(data, origin);
      }, 250);
    };

    (async function () {
      window.__fbp2pdfBusy = true;
      row.textContent = '';
      box.appendChild(label);
      box.appendChild(row);
      label.textContent = 'Looking for the post…';
      button('Cancel', false, close);
      document.body.appendChild(box);

      var fromViewer = isPhotoRoute();
      var links = fromViewer ? [] : findPost();
      /* Read before the viewer covers the post. */
      var title = links.length ? captionIn(postBox(links[0]), links[0]) : viewerCaption();
      var thumbs = new Map();
      links.forEach(function (a) {
        all(a, 'img').filter(isFbImg).forEach(function (im) { thumbs.set(mediaKey(srcOf(im)), srcOf(im)); });
      });
      var expected = links.length ? thumbs.size + hiddenCount(links) : 0;
      var isMobile = /^m\./.test(location.hostname) || /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent);
      var found = new Map();

      if (!isMobile) {
        if (!fromViewer && links[0]) {
          links[0].click();
          for (var t = 0; t < 50 && !isPhotoRoute(); t++) await sleep(100);
          await sleep(1000);
        }
        if (isPhotoRoute()) {
          title = title || viewerCaption();
          var postSet = setOf(location.href);
          /* Without a known count, only a post-specific set is safe to walk. */
          var limit = expected || (isPostSet(postSet) ? 100 : 1);
          while (!stopped && found.size < limit) {
            var cur = viewerImg();
            if (!cur || found.has(mediaKey(cur))) break;
            found.set(mediaKey(cur), cur);
            label.textContent = 'Collecting photo ' + found.size + (expected ? ' of ' + expected : '') + '…';
            if (found.size >= limit) break;
            var id = photoId();
            var next = document.querySelector('[aria-label="Next photo"]');
            if (next) next.click();
            else document.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', keyCode: 39, bubbles: true }));
            for (var w = 0; w < 60 && (photoId() === id || viewerImg() === cur); w++) await sleep(100);
            if (photoId() === id || viewerImg() === cur) break;
            if (setOf(location.href) !== postSet) break; /* left the post */
            await sleep(400);
          }
        }
      }
      if (stopped) return;

      /* Keep any thumbnail the viewer did not reach. */
      title = title || tabCaption();
      thumbs.forEach(function (u, k) { if (!found.has(k)) found.set(k, u); });
      var urls = Array.from(found.values());
      row.textContent = '';
      if (!urls.length) {
        label.textContent = 'No post photos found. Open the post (or its first photo) and try again.';
        button('Close', false, close);
        return;
      }
      label.textContent = 'Found ' + urls.length + (expected > urls.length ? ' of ' + expected : '') + ' photo' + (urls.length === 1 ? '' : 's') + '.';
      /* Shows what was read, so a missing caption is visible straight away. */
      var nameLine = document.createElement('div');
      nameLine.style.cssText = 'margin-top:6px;font-weight:400;font-size:13px;overflow:hidden;white-space:nowrap;text-overflow:ellipsis';
      nameLine.textContent = title ? 'Caption: ' + title.split('\n')[0] : 'No caption found';
      label.appendChild(nameLine);
      button('Cancel', false, close);
      /* A real tap lets the browser open the new tab without blocking it. */
      var go = button('Send to PDF tool', true, function () { go.disabled = true; send(urls, expected, title); });
    })().catch(function () {
      label.textContent = 'Something went wrong. Reload the page and try again.';
      row.textContent = '';
      button('Close', false, close);
    });
  }
  return 'javascript:' + encodeURIComponent('(' + run.toString() + ')(' + JSON.stringify(toolUrl) + ')');
}
