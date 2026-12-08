'use strict';
/* Munch Express — idle order alerts (admin only).
   Lists orders the vendor has not accepted for 10+ minutes, with a button that opens
   WhatsApp to the vendor with a prefilled message. No API, no automation: you tap send. */
(function () {
  var IDLE_MIN = 10;
  var FINAL = ['delivered', 'cancelled', 'rejected', 'declined'];
  var KEY = 'munch_idle_pinged';
  var orders = [];
  var lastLoad = 0;
  var busy = false;

  /* ---------- styles (injected, so styless.css needs no edit) ---------- */
  var css = [
    '#idle-card{margin:12px 16px 4px;background:#fff;border:1.5px solid #F5C2A8;border-radius:16px;padding:12px 12px 4px;box-shadow:0 2px 10px rgba(0,0,0,.05)}',
    '#idle-card .idle-head{display:flex;justify-content:space-between;align-items:center;font-size:14px;font-weight:800;color:#C2410C;margin:0 2px 10px}',
    '#idle-card .idle-head b{background:#F97316;color:#fff;font-size:12px;min-width:22px;height:22px;border-radius:11px;display:grid;place-items:center;padding:0 6px}',
    '#idle-card .idle-row{background:#FFF8F3;border:1px solid #F8DCC8;border-radius:12px;padding:12px;margin-bottom:10px}',
    '#idle-card .idle-top{display:flex;justify-content:space-between;align-items:center;gap:8px}',
    '#idle-card .idle-code{font-family:monospace;font-size:13px;font-weight:800;color:#2F6B62}',
    '#idle-card .idle-age{font-size:11px;font-weight:800;color:#B91C1C;background:#FDECEC;padding:3px 8px;border-radius:999px;white-space:nowrap}',
    '#idle-card .idle-rest{font-size:15px;font-weight:800;color:#1A1A1A;margin:6px 0 2px}',
    '#idle-card .idle-meta{display:flex;flex-wrap:wrap;gap:6px 12px;font-size:12px;color:#6B7280;font-weight:600;margin-bottom:10px}',
    '#idle-card .idle-status{text-transform:capitalize;color:#B8843F;font-weight:800}',
    '#idle-card .idle-btn{display:flex;align-items:center;justify-content:center;gap:8px;background:#25D366;color:#fff;text-decoration:none;font-weight:800;font-size:14px;padding:12px;border-radius:12px}',
    '#idle-card .idle-btn.sent{background:#E5F3EB;color:#2F6B62}',
    '#idle-card .idle-none{font-size:12px;font-weight:700;color:#B85A5A;background:#F5E6E6;padding:10px;border-radius:10px;text-align:center}'
  ].join('');
  var st = document.createElement('style');
  st.textContent = css;
  document.head.appendChild(st);

  /* ---------- helpers ---------- */
  function getPinged() {
    try { return JSON.parse(localStorage.getItem(KEY) || '{}'); } catch (e) { return {}; }
  }
  function fmt(mins) {
    return mins >= 60 ? Math.floor(mins / 60) + 'h ' + (mins % 60) + 'm' : mins + ' min';
  }
  function agoText(ts) {
    var m = Math.floor((Date.now() - ts) / 60000);
    return m < 1 ? 'just now' : m + 'm ago';
  }
  function orderCode(o) {
    return o.code || o.order_code || o.order_number || String(o.id).slice(0, 6).toUpperCase();
  }
  function buildMsg(o, code, status, mins) {
    return 'Hello ' + (o.restaurant_name || 'there') + ' \ud83d\udc4b\n\n' +
      'You have a Munch Express order waiting for you:\n' +
      '\u2022 Order: ' + code + '\n' +
      '\u2022 Customer: ' + (o.customer_name || '-') + '\n' +
      '\u2022 Amount: ' + money(o.grand_total) + '\n' +
      '\u2022 Status: ' + status + '\n' +
      '\u2022 Waiting: ' + fmt(mins) + '\n\n' +
      'Please open your Munch Express vendor dashboard and accept it now so the customer is not kept waiting.';
  }

  /* ---------- rendering ---------- */
  function rowHTML(o, mins, pinged) {
    var r = (typeof getRestaurant === 'function') ? getRestaurant(o.restaurant_id) : null;
    var num = (r && typeof normalizeWhatsApp === 'function') ? normalizeWhatsApp(r.whatsapp || r.phone) : '';
    var code = orderCode(o);
    var status = String(o.status || 'awaiting');
    var h = '<div class="idle-row">' +
      '<div class="idle-top"><span class="idle-code">' + esc(code) + '</span>' +
      '<span class="idle-age">\u23f1 ' + fmt(mins) + ' idle</span></div>' +
      '<div class="idle-rest">' + esc(o.restaurant_name || (r && r.name) || 'Restaurant') + '</div>' +
      '<div class="idle-meta"><span>\ud83d\udc64 ' + esc(o.customer_name || 'Customer') + '</span>' +
      '<span>' + money(o.grand_total) + '</span>' +
      '<span class="idle-status">' + esc(status) + '</span></div>';
    if (!num) {
      h += '<div class="idle-none">No WhatsApp number saved for this vendor</div>';
    } else {
      var url = 'https://wa.me/' + num + '?text=' + encodeURIComponent(buildMsg(o, code, status, mins));
      var p = pinged[o.id];
      h += '<a class="idle-btn' + (p ? ' sent' : '') + '" href="' + esc(url) + '" target="_blank" rel="noopener" onclick="idleMarkSent(\'' + esc(o.id) + '\')">' +
        (p ? '\u2713 Sent ' + agoText(p) + ' \u00b7 Send again' : 'Alert vendor on WhatsApp') + '</a>';
    }
    return h + '</div>';
  }

  function paint() {
    var scr = document.getElementById('screen-admin');
    var card = document.getElementById('idle-card');
    var rows = [];
    var now = Date.now();
    for (var i = 0; i < orders.length; i++) {
      var mins = Math.floor((now - new Date(orders[i].created_at).getTime()) / 60000);
      if (mins >= IDLE_MIN) rows.push({ o: orders[i], mins: mins });
    }
    if (!scr || !rows.length) {
      if (card && card.parentNode) card.parentNode.removeChild(card);
      return;
    }
    var pinged = getPinged();
    var h = '<div class="idle-head"><span>\u26a0\ufe0f Orders waiting on vendors</span><b>' + rows.length + '</b></div>';
    for (var k = 0; k < rows.length; k++) h += rowHTML(rows[k].o, rows[k].mins, pinged);
    if (!card) {
      card = document.createElement('div');
      card.id = 'idle-card';
      scr.insertBefore(card, scr.firstChild);
    }
    if (card._h !== h) { card.innerHTML = h; card._h = h; }
  }

  /* ---------- data ---------- */
  function load() {
    if (busy) return;
    busy = true;
    lastLoad = Date.now();
    var since = new Date(Date.now() - 24 * 3600 * 1000).toISOString();
    sb.from('orders').select('*')
      .is('accepted_at', null)
      .gt('created_at', since)
      .order('created_at', { ascending: true })
      .then(function (res) {
        busy = false;
        if (res.error) return;
        orders = (res.data || []).filter(function (o) {
          return FINAL.indexOf(String(o.status || '').toLowerCase()) === -1;
        });
        paint();
      }, function () { busy = false; });
  }

  window.idleMarkSent = function (id) {
    var m = getPinged();
    m[id] = Date.now();
    try { localStorage.setItem(KEY, JSON.stringify(m)); } catch (e) {}
    setTimeout(paint, 300);
  };

  /* Runs only while the admin screen is open. Re-adds the card if the admin screen re-renders. */
  setInterval(function () {
    var scr = document.getElementById('screen-admin');
    if (!scr || !scr.classList.contains('active')) { lastLoad = 0; return; }
    if (Date.now() - lastLoad > 30000) load(); else paint();
  }, 5000);
})();
