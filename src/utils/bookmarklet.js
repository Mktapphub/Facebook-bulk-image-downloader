/* Headless collector bookmarklet adapted from the bolunpdf post-scoped collector */
export function collectUrlsScript(toolUrl) {
  function run(target) {
    var sleep = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
    var srcOf = function (im) { return im.currentSrc || im.src || ''; };
    var mediaKey = function (u) {
      var m = (u || '').match(/\d+_\d+_\d+_n/);
      return m ? m[0] : (u || '').split('?')[0];
    };
    var isFbImg = function (im) {
      var u = srcOf(im);
      return /fbcdn\.net/.test(u) && !/emoji|static\.xx\.fbcdn\.net\/rsrc\.php/i.test(u);
    };
    var setIdOf = function (a) {
      var m = (a.href || '').match(/[?&]set=((?:pcb|gm|a)\.[\w.]+)/);
      return m ? m[1] : '';
    };
    var postPhotoLinks = function () {
      var dialogs = Array.from(document.querySelectorAll('[role="dialog"]')).filter(function (d) {
        return d.querySelector('a[href*="/photo"] img');
      });
      var scope = dialogs.pop() || document;
      var links = Array.from(scope.querySelectorAll('a[href*="/photo"]')).filter(function (a) {
        return a.querySelector('img');
      });
      var anchor = links.find(function (a) { return /^(pcb|gm)\./.test(setIdOf(a)); });
      if (anchor) return links.filter(function (a) { return setIdOf(a) === setIdOf(anchor); });
      var article = scope.querySelector('[role="article"]') || document.querySelector('[role="article"]');
      return article ? links.filter(function (a) { return article.contains(a); }) : links;
    };
    var collectUnique = function (imgs, minEdge) {
      var map = new Map();
      imgs.forEach(function (im) {
        var u = srcOf(im);
        if (!isFbImg(im)) return;
        if (Math.max(im.naturalWidth || 0, im.naturalHeight || 0) < minEdge) return;
        var k = mediaKey(u);
        if (!map.has(k)) map.set(k, u);
      });
      return Array.from(map.values());
    };
    var viewerBestSrc = function () {
      var dlgs = Array.from(document.querySelectorAll('[role="dialog"]')).filter(function (d) {
        return Array.from(d.querySelectorAll('img')).some(isFbImg);
      });
      var root = dlgs.pop() || document;
      var best = null, bestArea = 0;
      root.querySelectorAll('img').forEach(function (im) {
        if (!isFbImg(im)) return;
        var area = (im.naturalWidth || 0) * (im.naturalHeight || 0);
        if (area > bestArea) { bestArea = area; best = srcOf(im); }
      });
      return best;
    };
    var isPhotoRoute = function () { return /\/photo/.test(location.pathname); };
    var nextBtn = function () { return document.querySelector('[aria-label="Next photo"]'); };

    (async function () {
      var links = postPhotoLinks();
      var urls = collectUnique(
        links.reduce(function (acc, a) { return acc.concat(Array.from(a.querySelectorAll('img'))); }, []),
        150
      );
      if (!urls.length) {
        var article = document.querySelector('[role="article"]') || document;
        urls = collectUnique(Array.from(article.querySelectorAll('img')), 300);
      }

      var isMobile = /^m\.|\/m\./.test(location.hostname) || /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent);
      var viewerUrls = [];
      if (!isMobile) {
        if (!isPhotoRoute() && links[0]) {
          links[0].click();
          for (var t = 0; t < 50 && !isPhotoRoute(); t++) await sleep(100);
          await sleep(1000);
        }
        if (isPhotoRoute()) {
          var seenKeys = [];
          for (var n = 0; n < 120; n++) {
            var cur = viewerBestSrc();
            var k = mediaKey(cur);
            if (!cur || seenKeys.indexOf(k) !== -1) break;
            seenKeys.push(k);
            viewerUrls.push(cur);
            var nb = nextBtn();
            if (nb) nb.click();
            else document.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', keyCode: 39, bubbles: true }));
            for (var w = 0; w < 50 && viewerBestSrc() === cur; w++) await sleep(100);
            if (viewerBestSrc() === cur) break;
            await sleep(450);
          }
        }
      }

      var finalUrls = viewerUrls.length > 1 || viewerUrls.length >= urls.length ? viewerUrls : urls;
      if (!finalUrls.length) {
        alert('No Facebook post photos found on this view.');
        return;
      }

      var payload = JSON.stringify({ source: 'fb-photo-to-pdf', urls: finalUrls });
      var win = window.open(target, '_blank');
      if (win) {
        try { win.name = payload; } catch (e) {}
        var tries = 0, iv = setInterval(function () {
          tries++;
          try { win.postMessage({ type: 'FB_PHOTO_URLS', urls: finalUrls }, '*'); } catch (e) {}
          if (tries > 20) clearInterval(iv);
        }, 250);
      } else {
        try { window.name = payload; } catch (e) {}
        location.href = target + '#d=' + encodeURIComponent(JSON.stringify(finalUrls.slice(0, 20)));
      }
    })();
  }
  return 'javascript:' + encodeURIComponent('(' + run.toString() + ')(' + JSON.stringify(toolUrl) + ')');
}
