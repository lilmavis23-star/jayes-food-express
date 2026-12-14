'use strict';
/* Munch Express — vendor setup checklist on the vendor dashboard.
   Shows how ready a restaurant is (logo, dishes, bank details, link shared, first order)
   with a progress bar. Each unfinished step opens the right screen.
   No existing file is edited. */
(function () {
  var open = true;
  var firstOrder = {};   /* restaurant id -> true once we know it has had an order */

  var css = [
    '.vc-card{margin:12px 16px;background:#fff;border:1px solid #EFEAE3;border-radius:18px;padding:16px;box-shadow:0 2px 12px rgba(0,0,0,.05)}',
    '.vc-head{display:flex;align-items:center;justify-content:space-between;gap:10px;cursor:pointer}',
    '.vc-head h3{margin:0;font-size:16px;font-weight:800;color:#2F6F63;display:flex;align-items:center;gap:8px}',
    '.vc-head h3:before{content:"";width:4px;height:16px;border-radius:2px;background:#F97316}',
    '.vc-count{font-size:12px;font-weight:800;background:#FFF1E6;color:#C2410C;padding:4px 10px;border-radius:999px;white-space:nowrap}',
    '.vc-bar{height:8px;background:#F0ECE6;border-radius:4px;overflow:hidden;margin:12px 0 4px}',
    '.vc-bar i{display:block;height:100%;background:linear-gradient(90deg,#F97316,#FBBF24);border-radius:4px;transition:width .4s}',
    '.vc-list{margin-top:8px}',
    '.vc-row{display:flex;align-items:center;gap:12px;padding:11px 2px;border-top:1px solid #F4F1EC}',
    '.vc-row.todo{cursor:pointer}',
    '.vc-tick{width:24px;height:24px;border-radius:50%;flex:none;display:grid;place-items:center;border:2px solid #D6D3CD;font-size:13px;color:#fff;font-weight:900}',
    '.vc-row.done .vc-tick{background:#3E8B5F;border-color:#3E8B5F}',
    '.vc-txt{flex:1;min-width:0}',
    '.vc-txt b{display:block;font-size:14px;font-weight:700;color:#1A1A1A}',
    '.vc-row.done .vc-txt b{color:#6B7280;text-decoration:line-through}',
    '.vc-txt small{display:block;font-size:12px;color:#6B7280;margin-top:1px}',
    '.vc-go{font-size:18px;font-weight:800;color:#F97316}',
    '.vc-done{display:flex;align-items:center;gap:10px;font-size:14px;font-weight:800;color:#2F6F63}',
    '.vc-done span{width:26px;height:26px;border-radius:50%;background:#3E8B5F;color:#fff;display:grid;place-items:center;font-size:14px}'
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
  function has(v) { return !!(v && String(v).trim()); }
  function sharedKey(r) { return 'munch_vc_shared_' + r.id; }
  function isShared(r) { try { return localStorage.getItem(sharedKey(r)) === '1'; } catch (e) { return false; } }

  function items(r) {
    var prods = (typeof getProductsFor === 'function') ? getProductsFor(r.id) : [];
    var n = prods.length, withPhoto = 0;
    for (var i = 0; i < prods.length; i++) if (isImageSrc(prods[i].image)) withPhoto++;
    var needPhoto = Math.min(5, n);
    return [
      { done: r.approved !== false, t: 'Account approved', s: 'Munch Express switches your restaurant on', go: null },
      { done: isImageSrc(r.image), t: 'Add your logo or photo', s: 'Customers choose with their eyes', go: 'settings' },
      { done: has(r.description), t: 'Describe your restaurant', s: 'One or two lines about your food', go: 'settings' },
      { done: n >= 5, t: 'Add at least 5 dishes', s: n + ' of 5 added', go: 'menu' },
      { done: n > 0 && withPhoto >= needPhoto, t: 'Add photos to your dishes', s: withPhoto + ' of ' + needPhoto + ' have photos', go: 'menu' },
      { done: has(r.bankName) && has(r.accountName) && has(r.accountNumber), t: 'Add your bank details', s: 'So customers can pay you', go: 'settings' },
      { done: (typeof normalizeWhatsApp === 'function') ? !!normalizeWhatsApp(r.whatsapp) : has(r.whatsapp), t: 'Add your WhatsApp number', s: 'For order alerts', go: 'settings' },
      { done: has(r.address) || !!(r.lat && r.lng), t: 'Set your location', s: 'Customers and riders find you', go: 'settings' },
      { done: isShared(r), t: 'Share your link with customers', s: 'WhatsApp status, groups, Instagram bio', go: 'share' },
      { done: !!firstOrder[r.id], t: 'Receive your first order', s: 'Reply fast and pack it well', go: null }
    ];
  }

  function cardHTML(r) {
    var list = items(r), done = 0, i;
    for (i = 0; i < list.length; i++) if (list[i].done) done++;
    var pct = Math.round(done / list.length * 100);
    if (done === list.length) {
      return '<div class="vc-done"><span>\u2713</span>Your restaurant is fully set up. Keep sharing your link!</div>';
    }
    var h = '<div class="vc-head" onclick="vcToggle()"><h3>Set up your restaurant</h3><span class="vc-count">' + done + ' of ' + list.length + '</span></div>' +
            '<div class="vc-bar"><i style="width:' + pct + '%"></i></div>';
    if (open) {
      h += '<div class="vc-list">';
      for (i = 0; i < list.length; i++) {
        var it = list[i];
        h += '<div class="vc-row ' + (it.done ? 'done' : 'todo') + '"' + (!it.done && it.go ? ' onclick="vcGo(\'' + it.go + '\')"' : '') + '>' +
             '<span class="vc-tick">' + (it.done ? '\u2713' : '') + '</span>' +
             '<div class="vc-txt"><b>' + esc(it.t) + '</b>' + (it.done ? '' : '<small>' + esc(it.s) + '</small>') + '</div>' +
             (!it.done && it.go ? '<span class="vc-go">\u203a</span>' : '') + '</div>';
      }
      h += '</div>';
    }
    return h;
  }

  window.vcToggle = function () { open = !open; paint(); };

  window.vcGo = function (where) {
    if (where === 'menu' && typeof openMenuManager === 'function') openMenuManager();
    else if (where === 'settings' && typeof openRestaurantSettings === 'function') openRestaurantSettings();
    else if (where === 'share') {
      var c = document.getElementById('vs-card');
      if (c) c.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  };

  /* tapping Copy / WhatsApp / More on the share card counts as "shared" */
  document.addEventListener('click', function (e) {
    var t = e.target && e.target.closest ? e.target.closest('#vs-card .vs-btn') : null;
    var r0 = mine();
    if (!t || !r0) return;
    try { localStorage.setItem(sharedKey(r0), '1'); } catch (er) {}
    setTimeout(paint, 400);
  });

  function loadFirstOrder(r) {
    if (firstOrder[r.id] !== undefined) return;
    firstOrder[r.id] = false;
    sb.from('orders').select('id', { count: 'exact', head: true }).eq('restaurant_id', r.id)
      .then(function (res) {
        if (!res.error && res.count > 0) { firstOrder[r.id] = true; paint(); }
      }, function () {});
  }

  function paint() {
    var card = document.getElementById('vc-card');
    var r0 = mine();
    if (!card || !r0) return;
    var h = cardHTML(fresh(r0));
    if (card._h !== h) { card.innerHTML = h; card._h = h; }
  }

  function inject() {
    var scr = document.getElementById('screen-vendor-dashboard');
    var r0 = mine();
    if (!scr || !r0) return;
    var r = fresh(r0);
    loadFirstOrder(r);
    var card = document.getElementById('vc-card');
    if (!card) {
      var head = scr.querySelector('.dash-head');
      if (!head && !scr.children.length) return;
      card = document.createElement('div');
      card.id = 'vc-card';
      card.className = 'vc-card';
      if (head) head.parentNode.insertBefore(card, head.nextSibling);
      else scr.insertBefore(card, scr.firstChild);
    }
    /* checklist sits above the share card */
    var vs = document.getElementById('vs-card');
    if (vs && vs.parentNode === card.parentNode && (vs.compareDocumentPosition(card) & 4)) {
      vs.parentNode.insertBefore(card, vs);
    }
    paint();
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
        setTimeout(inject, 700);
      }
      return res;
    };
  })();
})();
