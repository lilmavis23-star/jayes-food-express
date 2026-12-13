'use strict';
/* Munch Express — "Share your restaurant" card on the vendor dashboard.
   Link, one-tap Copy / WhatsApp / Share, and a QR code vendors can save and print.
   No existing file is edited. */
(function () {
  var BASE = 'https://munchxpress.com.ng/?r=';

  var css = [
    '.vs-card{margin:12px 16px;background:#fff;border:1px solid #EFEAE3;border-radius:18px;padding:16px;box-shadow:0 2px 12px rgba(0,0,0,.05)}',
    '.vs-card h3{display:flex;align-items:center;gap:8px;margin:0 0 4px;font-size:16px;font-weight:800;color:#2F6F63}',
    '.vs-card h3:before{content:"";width:4px;height:16px;border-radius:2px;background:#F97316}',
    '.vs-sub{margin:0 0 12px;font-size:13px;color:#6B7280;line-height:1.4}',
    '.vs-link{display:flex;align-items:center;gap:8px;background:#F4F1EC;border-radius:12px;padding:12px;margin-bottom:12px}',
    '.vs-link span{flex:1;min-width:0;font-size:13px;font-weight:700;color:#1A1A1A;word-break:break-all}',
    '.vs-actions{display:flex;gap:8px;margin-bottom:14px}',
    '.vs-btn{flex:1;display:flex;align-items:center;justify-content:center;gap:6px;border:none;border-radius:12px;padding:12px 8px;font-weight:800;font-size:14px;font-family:inherit;cursor:pointer;text-decoration:none}',
    '.vs-btn.copy{background:#E5F0ED;color:#2F6F63}',
    '.vs-btn.wa{background:#25D366;color:#fff}',
    '.vs-btn.more{background:#FFF1E6;color:#C2410C}',
    '.vs-qr{display:flex;gap:14px;align-items:center;border-top:1px dashed #E7E2DA;padding-top:14px}',
    '.vs-qr img{width:112px;height:112px;border-radius:12px;border:1px solid #EFEAE3;background:#fff;flex:none}',
    '.vs-qr p{margin:0 0 8px;font-size:13px;color:#4B5563;line-height:1.4}',
    '.vs-qr a{font-size:13px;font-weight:800;color:#2F6F63}',
    '.vs-tip{margin:12px 0 0;font-size:12px;color:#6B7280;line-height:1.5}',
    '.vs-off{font-size:13px;color:#B8843F;background:#F7EEDE;border-radius:12px;padding:12px;margin:0}'
  ].join('');
  var st = document.createElement('style');
  st.textContent = css;
  document.head.appendChild(st);

  function mine() {
    return (typeof currentVendorRestaurant !== 'undefined' && currentVendorRestaurant && currentVendorRestaurant.id) ? currentVendorRestaurant : null;
  }
  function fresh(r) {
    try { return (typeof SupaData !== 'undefined' && SupaData.getRestaurant(r.id)) || r; } catch (e) { return r; }
  }
  function linkFor(r) { return BASE + encodeURIComponent(r.slug || r.id); }
  function msgFor(r) {
    return 'Hello! You can now order from ' + r.name + ' online, for delivery or pickup \ud83d\udef5\n\nOrder here: ' + linkFor(r);
  }

  function cardHTML(r) {
    var url = linkFor(r);
    if (r.approved === false) {
      return '<h3>Share your restaurant</h3><p class="vs-off">Your restaurant is not live yet. Once Munch Express approves it, your share link and QR code will appear here.</p>';
    }
    var qr = 'https://api.qrserver.com/v1/create-qr-code/?size=480x480&margin=12&data=' + encodeURIComponent(url);
    var canShare = !!navigator.share;
    return '<h3>Share your restaurant</h3>' +
      '<p class="vs-sub">Send this link to your customers so they can order from you on Munch Express.</p>' +
      '<div class="vs-link"><span>' + esc(url.replace('https://', '')) + '</span></div>' +
      '<div class="vs-actions">' +
        '<button class="vs-btn copy" onclick="vsCopy()">Copy link</button>' +
        '<a class="vs-btn wa" target="_blank" rel="noopener" href="https://wa.me/?text=' + encodeURIComponent(msgFor(r)) + '">WhatsApp</a>' +
        (canShare ? '<button class="vs-btn more" onclick="vsMore()">More</button>' : '') +
      '</div>' +
      '<div class="vs-qr"><img src="' + esc(qr) + '" alt="QR code for your restaurant">' +
        '<div><p>Customers scan this with their phone camera to open your menu.</p>' +
        '<a href="' + esc(qr) + '" target="_blank" rel="noopener">Open QR to save or print</a></div></div>' +
      '<p class="vs-tip">Post your link on your WhatsApp status, Instagram bio and customer groups, and print the QR on your packaging or receipts.</p>';
  }

  window.vsCopy = function () {
    var r0 = mine();
    if (!r0) return;
    var url = linkFor(fresh(r0));
    function done() { toast('Link copied'); }
    function fallback() {
      var t = document.createElement('textarea');
      t.value = url;
      t.setAttribute('readonly', '');
      t.style.position = 'fixed';
      t.style.opacity = '0';
      document.body.appendChild(t);
      t.select();
      try { document.execCommand('copy'); done(); } catch (e) { toast('Could not copy. Press and hold the link to copy it.'); }
      document.body.removeChild(t);
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(url).then(done, fallback);
    } else {
      fallback();
    }
  };

  window.vsMore = function () {
    var r0 = mine();
    if (!r0 || !navigator.share) return;
    var r = fresh(r0);
    navigator.share({ title: r.name, text: msgFor(r).split('\n\n')[0], url: linkFor(r) }).catch(function () {});
  };

  function inject() {
    var scr = document.getElementById('screen-vendor-dashboard');
    var r0 = mine();
    if (!scr || !r0 || document.getElementById('vs-card')) return;
    var head = scr.querySelector('.dash-head');
    if (!head && !scr.children.length) return;   /* dashboard not drawn yet */
    var d = document.createElement('div');
    d.id = 'vs-card';
    d.className = 'vs-card';
    d.innerHTML = cardHTML(fresh(r0));
    if (head) head.parentNode.insertBefore(d, head.nextSibling);
    else scr.insertBefore(d, scr.firstChild);
  }

  (function () {
    var sec = document.getElementById('screen-vendor-dashboard');
    if (sec && window.MutationObserver) {
      new MutationObserver(function () { try { inject(); } catch (e) {} }).observe(sec, { childList: true });
    }
    var orig = window.showScreen;
    if (typeof orig !== 'function') return;
    window.showScreen = function (name) {
      var res = orig.apply(this, arguments);
      if (name === 'vendor-dashboard') {
        setTimeout(inject, 80);
        setTimeout(inject, 600);
      }
      return res;
    };
  })();
})();
