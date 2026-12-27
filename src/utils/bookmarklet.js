/* Headless collector bookmarklet (no floating HUD) */
export function collectUrlsScript(toolUrl) {
  function run(target) {
    var seen = new Map();
    function bestSrc(im) {
      var ss = im.getAttribute('srcset') || '';
      var best = '', bw = 0;
      ss.split(',').forEach(function (part) {
        var t = part.trim().split(/\s+/);
        var w = parseInt((t[1] || '0').replace('w', ''), 10) || 0;
        if (t[0] && w >= bw) { bw = w; best = t[0]; }
      });
      return best || im.currentSrc || im.src || '';
    }
    function keyOf(u) {
      try {
        var p = new URL(u);
        var stem = p.pathname.split('/').pop().replace(/^(?:s|p)\d+x\d+_/, '').replace(/(_n|_o)\.[a-z0-9]+$/i, '');
        return (p.searchParams.get('fbid') || '') + ':' + stem;
      } catch (e) {
        return u.split('?')[0];
      }
    }
    var dialogs = document.querySelectorAll('[role=dialog]');
    var root = dialogs.length ? dialogs[dialogs.length - 1] : document;
    root.querySelectorAll('img').forEach(function (im) {
      var u = bestSrc(im);
      var w = Math.max(im.naturalWidth || 0, im.clientWidth || 0);
      if (!u || !/(fbcdn\.net|scontent)/i.test(u) || /emoji|rsrc\.php/i.test(u) || w < 240) return;
      var k = keyOf(u), prev = seen.get(k);
      if (!prev || w >= prev.w) seen.set(k, { u: u, w: w });
    });
    var urls = Array.from(seen.values()).map(function (x) { return x.u; });
    if (!urls.length) { alert('No Facebook photos found on this view.'); return; }
    var payload = JSON.stringify({ source: 'fb-photo-to-pdf', urls: urls });
    var win = window.open(target, '_blank');
    if (win) {
      try { win.name = payload; } catch (e) {}
      var n = 0, id = setInterval(function () {
        n++;
        try { win.postMessage({ type: 'FB_PHOTO_URLS', urls: urls }, '*'); } catch (e) {}
        if (n > 20) clearInterval(id);
      }, 250);
    } else {
      try { window.name = payload; } catch (e) {}
      location.href = target + '#d=' + encodeURIComponent(JSON.stringify(urls.slice(0, 20)));
    }
  }
  return 'javascript:' + encodeURIComponent('(' + run.toString() + ')(' + JSON.stringify(toolUrl) + ')');
}
