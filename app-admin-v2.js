'use strict';
/* Munch Express — admin dashboard v2.
   Load this AFTER app-admin.js. It replaces only the dashboard's look (same function names).
   Approve / reject / chat / Mark Fees Paid / support tickets / riders still use the originals
   in app-admin.js, and the sales + fee maths is unchanged.
   To roll back: remove the <script> and <link> lines for this file from index.html. */

var _admData = null;
var _admView = null;
var _admCounts = { pendingRiders: 0, activeRiders: 0, openTickets: 0 };
var _admRange = 7;
var _admShowAllPending = false;
var _admShowAllRest = false;

var ADM_DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
var ADM_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

var ADM_PENDING_WA = 'Hi \uD83D\uDC4B I\u2019m Ola, founder of Munch Express.\n\nThank you for registering your restaurant. Before I approve your account, here\u2019s how the app works so we\u2019re on the same page:\n\nHOW MUNCH EXPRESS MAKES MONEY\n\u2022 Service fee per order, paid by the customer at checkout \u2014 added on top of their total, nothing comes out of your food price\n\u2022 Scales with order size: \u20a6150 for small orders, \u20a6300 for \u20a65k\u2013\u20a610k, \u20a6600 for \u20a610k\u2013\u20a620k, up to \u20a65,000 for \u20a6100k+ orders\n\u2022 You keep 100% of your menu prices and delivery fee\n\u2022 No signup fee. You pay nothing until you receive orders.\n\nWEEKLY COLLECTION\nEvery week I\u2019ll tally the service fees from your orders and send you the total. You transfer it to me \u2014 the fee money already landed in your bank with the food money.\n\nAPPROVAL\nI\u2019ll approve your restaurant once you confirm you agree to these terms. Reply \u201cI agree\u201d and I\u2019ll switch your account on within minutes.\n\nTake your time setting up your menu, bank details, and opening hours. If anything isn\u2019t clear, message me anytime \uD83D\uDE4F\n\n\u2014 Ola';
var ADM_REST_WA = 'Hi \uD83D\uDC4B I\u2019m Ola, founder of Munch Express. Saw you registered \u2014 thank you for trusting the platform \uD83D\uDE4F';

var ADM_ICONS = {
  bell: '<path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.7 21a2 2 0 0 1-3.4 0"/>',
  chart: '<line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/>',
  wallet: '<path d="M20 12V8H6a2 2 0 0 1 0-4h12v4"/><path d="M4 6v12a2 2 0 0 0 2 2h14v-4"/><path d="M18 12a2 2 0 0 0 0 4h4v-4z"/>',
  headset: '<path d="M3 11h3a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-5Zm0 0a9 9 0 1 1 18 0m0 0v5a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3Z"/><path d="M21 16v2a4 4 0 0 1-4 4h-5"/>',
  bike: '<circle cx="18.5" cy="17.5" r="3.5"/><circle cx="5.5" cy="17.5" r="3.5"/><circle cx="15" cy="5" r="1"/><path d="M12 17.5V14l-3-3 4-3 2 3h2"/>',
  clock: '<circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>',
  utensils: '<path d="M3 2v7c0 1.1.9 2 2 2h4a2 2 0 0 0 2-2V2"/><path d="M7 2v20"/><path d="M21 15V2a5 5 0 0 0-5 5v6c0 1.1.9 2 2 2h3zm0 0v7"/>',
  layout: '<rect x="3" y="3" width="7" height="9" rx="1"/><rect x="14" y="3" width="7" height="5" rx="1"/><rect x="14" y="12" width="7" height="9" rx="1"/><rect x="3" y="16" width="7" height="5" rx="1"/>',
  sliders: '<line x1="21" y1="4" x2="14" y2="4"/><line x1="10" y1="4" x2="3" y2="4"/><line x1="21" y1="12" x2="12" y2="12"/><line x1="8" y1="12" x2="3" y2="12"/><line x1="21" y1="20" x2="16" y2="20"/><line x1="12" y1="20" x2="3" y2="20"/><line x1="14" y1="2" x2="14" y2="6"/><line x1="8" y1="10" x2="8" y2="14"/><line x1="16" y1="18" x2="16" y2="22"/>',
  check: '<polyline points="20 6 9 17 4 12"/>',
  x: '<line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>',
  chat: '<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>',
  logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/>',
  chev: '<polyline points="9 18 15 12 9 6"/>',
  shield: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>',
  home: '<path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/>',
  star: '<polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/>',
  pause: '<rect x="6" y="4" width="4" height="16"/><rect x="14" y="4" width="4" height="16"/>',
  trash: '<polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/>',
  camera: '<path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/>',
  store: '<path d="M3 9l1-6h16l1 6"/><path d="M3 9v11a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V9"/><path d="M3 9h18"/><path d="M9 22V12h6v10"/>'
};

var ADM_LOGO = '<svg viewBox="0 0 40 40" xmlns="http://www.w3.org/2000/svg"><defs><linearGradient id="admGrad" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#FB923C"/><stop offset="100%" stop-color="#EA580C"/></linearGradient></defs><rect width="40" height="40" rx="11" fill="url(#admGrad)"/><path d="M13 12 L23 20 L13 28" stroke="#FFFFFF" stroke-width="3.5" fill="none" stroke-linecap="round" stroke-linejoin="round"/><path d="M22 12 L32 20 L22 28" stroke="#FFFFFF" stroke-width="3.5" fill="none" stroke-linecap="round" stroke-linejoin="round" opacity="0.45"/></svg>';

function admIcon(name, size) {
  size = size || 20;
  return '<svg viewBox="0 0 24 24" width="' + size + '" height="' + size + '" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (ADM_ICONS[name] || '') + '</svg>';
}

/* ---------- small helpers ---------- */
function admFmtK(n) {
  n = Number(n) || 0;
  if (n >= 1e6) return (Math.round(n / 1e5) / 10) + 'M';
  if (n >= 1e3) {
    var k = n / 1e3;
    return (k >= 100 ? Math.round(k) : Math.round(k * 10) / 10) + 'k';
  }
  return String(Math.round(n));
}

function admNiceMax(v) {
  if (v <= 0) return 1000;
  var p = Math.pow(10, Math.floor(Math.log(v) / Math.LN10));
  var f = v / p;
  var nf = f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10;
  return nf * p;
}

function admDayKey(d) { return d.getFullYear() + '-' + d.getMonth() + '-' + d.getDate(); }

function admBuildDays(orders, n) {
  var days = [], map = {}, i;
  var today = new Date();
  today.setHours(0, 0, 0, 0);
  for (i = n - 1; i >= 0; i--) {
    var d = new Date(today);
    d.setDate(d.getDate() - i);
    var o = { date: d, total: 0, count: 0 };
    map[admDayKey(d)] = o;
    days.push(o);
  }
  for (i = 0; i < orders.length; i++) {
    var c = orders[i].created_at;
    if (!c) continue;
    var m = map[admDayKey(new Date(c))];
    if (m) { m.total += Number(orders[i].grand_total) || 0; m.count++; }
  }
  return days;
}

/* window of whole calendar days: from (b) days ago up to (a) days ago */
function admSumRange(orders, a, b) {
  var today = new Date();
  today.setHours(0, 0, 0, 0);
  var end = new Date(today);
  end.setDate(end.getDate() - a + 1);
  var start = new Date(today);
  start.setDate(start.getDate() - b + 1);
  var sum = 0;
  for (var i = 0; i < orders.length; i++) {
    if (!orders[i].created_at) continue;
    var t = new Date(orders[i].created_at).getTime();
    if (t >= start.getTime() && t < end.getTime()) sum += Number(orders[i].grand_total) || 0;
  }
  return sum;
}

function admWho() {
  var u = (typeof currentVendorUser !== 'undefined' && currentVendorUser) ? currentVendorUser : null;
  var email = (u && u.email) || ADMIN_EMAIL || '';
  var local = email.split('@')[0] || 'admin';
  var parts = local.split(/[._\-0-9]+/).filter(Boolean);
  var first = parts.length ? parts[0] : local;
  var name = first.charAt(0).toUpperCase() + first.slice(1);
  var ini = (parts.length > 1 ? parts[0].charAt(0) + parts[1].charAt(0) : local.slice(0, 2)).toUpperCase();
  return { email: email, name: name, initials: ini };
}

function admAvatar(r) {
  var img = r.image_url || r.image || '';
  if (typeof isImageSrc === 'function' && isImageSrc(img)) {
    return '<div class="adm-av"><img src="' + esc(img) + '" alt="" loading="lazy"></div>';
  }
  return '<div class="adm-av">' + esc(String(r.name || '?').charAt(0).toUpperCase()) + '</div>';
}

/* ---------- header, counts, badges ---------- */
function admHeaderHTML() {
  var w = admWho();
  return '<div class="adm-top">' +
    '<button class="adm-brand" onclick="openHome()" aria-label="Munch Express home">' + ADM_LOGO +
      '<span><b>Munch Express</b><i>Admin</i></span></button>' +
    '<div class="adm-top-r">' +
      '<button class="adm-ic" onclick="admOpenBell()" aria-label="Notifications">' + admIcon('bell', 22) +
        '<span class="adm-dot" id="adm-bell-count" style="display:none">0</span></button>' +
      '<button class="adm-avatar" onclick="admOpenProfile()" aria-label="Profile">' + esc(w.initials) + '</button>' +
    '</div></div>';
}

function admPendingRestCount() {
  if (!_admData) return 0;
  var n = 0;
  for (var i = 0; i < _admData.restaurants.length; i++) if (_admData.restaurants[i].approved !== true) n++;
  return n;
}

function admRefreshBadges() {
  var total = admPendingRestCount() + _admCounts.pendingRiders + _admCounts.openTickets;
  var b = document.getElementById('adm-bell-count');
  if (b) { b.textContent = total > 9 ? '9+' : String(total); b.style.display = total ? '' : 'none'; }
  var t = document.getElementById('adm-q-tickets');
  if (t) { t.textContent = _admCounts.openTickets; t.className = 'adm-q-badge ' + (_admCounts.openTickets ? 'warn' : 'zero'); }
  var rb = document.getElementById('adm-q-riders');
  if (rb) rb.textContent = _admCounts.activeRiders;
  var rs = document.getElementById('adm-q-riders-sub');
  if (rs) {
    rs.textContent = _admCounts.pendingRiders ? (_admCounts.pendingRiders + ' pending review') : 'Active riders';
    rs.className = _admCounts.pendingRiders ? 'pend' : '';
  }
}

function admLoadCounts() {
  SupaRiders.listPending().then(function (a) { _admCounts.pendingRiders = a.length; admRefreshBadges(); }).catch(function () {});
  SupaRiders.listApproved().then(function (a) { _admCounts.activeRiders = a.length; admRefreshBadges(); }).catch(function () {});
  sb.from('support_tickets').select('id', { count: 'exact', head: true }).eq('status', 'open').then(function (res) {
    if (res && !res.error) { _admCounts.openTickets = res.count || 0; admRefreshBadges(); }
  }, function () {});
}

/* ---------- main screen ---------- */
function renderAdminScreen() {
  var el = document.getElementById('screen-admin');
  if (!el) return;
  el.innerHTML = '<div class="adm">' + admHeaderHTML() +
    '<div class="adm-title"><h1>Admin Dashboard</h1><p>Manage your platform efficiently</p></div>' +
    '<div id="admin-body"><div class="adm-skel"></div><div class="adm-skel tall"></div><div class="adm-skel"></div></div></div>';
  admRefreshBadges();
  admLoadCounts();

  Promise.all([
    SupaAdmin.listAllOrders(),
    SupaAdmin.listAllRestaurants(),
    SupaAdmin.listAllProducts()
  ]).then(function (results) {
    renderAdminBody(results[0], results[1], results[2]);
  }).catch(function (err) {
    console.error('[Munch admin] Load failed:', err);
    var body = document.getElementById('admin-body');
    if (body) body.innerHTML = '<p class="adm-note" style="text-align:center;padding:30px 0;">Could not load data.</p>';
  });
}

function renderAdminBody(orders, restaurants, products) {
  var body = document.getElementById('admin-body');
  if (!body) return;
  _admData = { orders: orders, restaurants: restaurants, products: products };

  var pending = [], approved = [], i;
  for (i = 0; i < restaurants.length; i++) {
    if (restaurants[i].approved === true) approved.push(restaurants[i]);
    else pending.push(restaurants[i]);
  }

  /* same maths as before: sales per restaurant, fees only while unpaid */
  var stats = {}, totalRevenue = 0, feeOrders = 0, cutoff30 = Date.now() - 30 * 86400000;
  for (i = 0; i < orders.length; i++) {
    var o = orders[i];
    var key = o.restaurant_id || 'unknown';
    if (!stats[key]) stats[key] = { orders: 0, sales: 0, fees: 0, recent30: 0, delivered: 0 };
    stats[key].orders += 1;
    if (o.status === 'delivered') stats[key].delivered += 1;
    if (o.created_at && new Date(o.created_at).getTime() >= cutoff30) stats[key].recent30 += 1;
    stats[key].sales += Number(o.grand_total) || 0;
    totalRevenue += Number(o.grand_total) || 0;
    if (!o.is_fee_paid) {
      var fee = Number(o.service_fee) || 0;
      stats[key].fees += fee;
      if (fee > 0) feeOrders++;
    }
  }
  var totalFees = 0;
  for (var k in stats) if (stats.hasOwnProperty(k)) totalFees += stats[k].fees;

  var dishCount = {};
  for (i = 0; i < products.length; i++) {
    var rid = products[i].restaurant_id;
    if (rid) dishCount[rid] = (dishCount[rid] || 0) + 1;
  }

  approved.sort(function (a, b) {
    var fa = stats[a.id] ? stats[a.id].fees : 0;
    var fb = stats[b.id] ? stats[b.id].fees : 0;
    if (fa !== fb) return fb - fa;
    return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
  });

  _admView = { pending: pending, approved: approved, stats: stats, dishCount: dishCount };

  if (!restaurants.length) {
    body.innerHTML = '<p class="adm-note" style="text-align:center;padding:40px 0;">No restaurants yet.</p>';
    admRefreshBadges();
    return;
  }

  var cur = admSumRange(orders, 0, 7), prev = admSumRange(orders, 7, 14);
  var revChip = '<span class="adm-chip">All time</span>';
  if (prev > 0) {
    var pc = Math.round(((cur - prev) / prev) * 100);
    revChip = '<span class="adm-chip ' + (pc >= 0 ? 'up' : 'down') + '">' + (pc >= 0 ? '\u25b2 ' : '\u25bc ') + Math.abs(pc) + '% this week</span>';
  }
  var feeChip = feeOrders
    ? '<span class="adm-chip due">' + feeOrders + ' unpaid order' + (feeOrders === 1 ? '' : 's') + '</span>'
    : '<span class="adm-chip up">All settled</span>';

  var html = '';
  html += '<div class="adm-metrics">' +
    '<div class="adm-metric rev"><div class="adm-m-top"><span class="adm-m-ic">' + admIcon('chart', 17) + '</span><span class="adm-m-lbl">Total Revenue</span></div>' +
      '<div class="adm-m-val">' + money(totalRevenue) + '</div>' + revChip + '</div>' +
    '<div class="adm-metric fee"><div class="adm-m-top"><span class="adm-m-ic">' + admIcon('wallet', 17) + '</span><span class="adm-m-lbl">Fees Owed</span></div>' +
      '<div class="adm-m-val">' + money(totalFees) + '</div>' + feeChip + '</div>' +
    '</div>';

  html += '<div class="adm-card" id="adm-chart">' + admChartInner() + '</div>';

  html += '<div class="adm-quick">' +
    '<button class="adm-q" onclick="openAdminSupport()"><span class="adm-q-top"><span class="adm-q-ic sup">' + admIcon('headset', 20) + '</span>' +
      '<span class="adm-q-badge ' + (_admCounts.openTickets ? 'warn' : 'zero') + '" id="adm-q-tickets">' + _admCounts.openTickets + '</span></span>' +
      '<b>Support Tickets</b><small>Open tickets</small></button>' +
    '<button class="adm-q" onclick="openAdminRiders()"><span class="adm-q-top"><span class="adm-q-ic rid">' + admIcon('bike', 20) + '</span>' +
      '<span class="adm-q-badge ok" id="adm-q-riders">' + _admCounts.activeRiders + '</span></span>' +
      '<b>Riders</b><small id="adm-q-riders-sub">Active riders</small></button>' +
    '</div>';

  html += '<div id="adm-pending-wrap">' + admPendingHTML() + '</div>';

  html += '<div class="adm-sec-title" id="adm-restaurants"><h3>' + admIcon('utensils', 18) + ' Restaurants</h3><span class="adm-chip">' + approved.length + '</span></div>';
  html += '<div id="adm-rest-wrap">' + admRestListHTML() + '</div>';

  body.innerHTML = html;
  admRefreshBadges();
}

/* ---------- chart ---------- */
function admChartInner() {
  var n = _admRange, days = admBuildDays(_admData.orders, n), i;
  var max = 0, sum = 0;
  for (i = 0; i < days.length; i++) { if (days[i].total > max) max = days[i].total; sum += days[i].total; }
  var top = admNiceMax(max), dense = n > 7;

  var grid = '', ticks = [1, 0.75, 0.5, 0.25, 0];
  for (i = 0; i < ticks.length; i++) {
    grid += '<div class="adm-gl" style="bottom:' + (ticks[i] * 100) + '%"><span>' + admFmtK(top * ticks[i]) + '</span></div>';
  }

  var bars = '', xs = '';
  for (i = 0; i < days.length; i++) {
    var d = days[i];
    var pct = top ? (d.total / top) * 100 : 0;
    if (d.total > 0 && pct < 3) pct = 3;
    var tip = ADM_DAYS[d.date.getDay()] + ' ' + d.date.getDate() + ' ' + ADM_MONTHS[d.date.getMonth()] +
      ' \u00b7 ' + money(d.total) + ' \u00b7 ' + d.count + (d.count === 1 ? ' order' : ' orders');
    bars += '<div class="adm-col" data-tip="' + esc(tip) + '" onclick="admBarTip(this)"><div class="adm-bar' + (d.total ? '' : ' zero') + '" style="height:' + pct + '%"></div></div>';
    if (!dense) {
      xs += '<div class="adm-xcol"><b>' + ADM_DAYS[d.date.getDay()] + '</b><small>' + (d.total ? '\u20a6' + admFmtK(d.total) : '-') + '</small></div>';
    } else {
      xs += '<div class="adm-xcol"><b>' + (((days.length - 1 - i) % 5 === 0) ? d.date.getDate() : '&nbsp;') + '</b></div>';
    }
  }

  return '<div class="adm-ch-head"><div class="adm-ch-title"><span class="adm-tile">' + admIcon('chart', 18) + '</span>' +
      '<div><h3>Sales</h3><small>Last ' + n + ' days \u00b7 ' + money(sum) + '</small></div></div>' +
      '<div class="adm-seg"><button class="' + (n === 7 ? 'on' : '') + '" onclick="setAdminRange(7)">7D</button>' +
      '<button class="' + (n === 30 ? 'on' : '') + '" onclick="setAdminRange(30)">30D</button></div></div>' +
    '<div class="adm-plot">' + grid + (sum ? '' : '<div class="adm-empty-chart">No sales in this period yet</div>') +
      '<div class="adm-bars' + (dense ? ' dense' : '') + '">' + bars + '</div></div>' +
    '<div class="adm-xrow' + (dense ? ' dense' : '') + '">' + xs + '</div>' +
    '<div class="adm-tip" id="adm-tip">Tap a bar for details</div>';
}

function setAdminRange(n) {
  _admRange = n;
  var c = document.getElementById('adm-chart');
  if (c && _admData) c.innerHTML = admChartInner();
}

function admBarTip(el) {
  var cols = document.querySelectorAll('#adm-chart .adm-col');
  for (var i = 0; i < cols.length; i++) cols[i].classList.remove('act');
  el.classList.add('act');
  var t = document.getElementById('adm-tip');
  if (t) t.textContent = el.getAttribute('data-tip') || '';
}

/* ---------- pending approvals ---------- */
function admPendingHTML() {
  if (!_admView || !_admView.pending.length) return '';
  var list = _admView.pending;
  var lim = _admShowAllPending ? list.length : 3;
  var rows = '';
  for (var i = 0; i < Math.min(lim, list.length); i++) rows += admPendingRow(list[i]);
  var more = list.length > 3
    ? '<button class="adm-more" onclick="admTogglePending()">' + (_admShowAllPending ? 'Show less' : 'View all ' + list.length) + '</button>'
    : '';
  return '<div class="adm-card"><div class="adm-sec-head"><span class="adm-tile or">' + admIcon('clock', 18) + '</span>' +
    '<div><h3>Pending Approvals</h3><small>' + list.length + ' restaurant' + (list.length === 1 ? '' : 's') + ' waiting for your review</small></div></div>' +
    rows + more + '</div>';
}

function admPendingRow(r) {
  var phone = r.whatsapp || r.phone || '';
  var wa = normalizePhoneForWA(phone);
  var url = wa ? 'https://wa.me/' + wa + '?text=' + encodeURIComponent(ADM_PENDING_WA) : '';
  return '<div class="adm-row">' + admAvatar(r) +
    '<div class="adm-row-info"><b>' + esc(r.name || 'Unnamed') + '</b><small>' + esc(r.city || '') + ' \u00b7 ' + esc(phone || 'No phone') + '</small></div>' +
    '<div class="adm-acts">' +
      (url ? '<a class="adm-act chat" href="' + url + '" target="_blank" rel="noopener" aria-label="Chat on WhatsApp">' + admIcon('chat', 17) + '</a>' : '') +
      '<button class="adm-act ok" onclick="adminApproveRestaurant(\'' + esc(r.id) + '\')" aria-label="Approve">' + admIcon('check', 18) + '</button>' +
      '<button class="adm-act no" onclick="adminRejectRestaurant(\'' + esc(r.id) + '\')" aria-label="Reject">' + admIcon('x', 18) + '</button>' +
    '</div></div>';
}

function admTogglePending() {
  _admShowAllPending = !_admShowAllPending;
  var w = document.getElementById('adm-pending-wrap');
  if (w) w.innerHTML = admPendingHTML();
}

/* ---------- restaurants ---------- */
function admRestCard(r, st, dishes) {
  var isNew = st.orders === 0;
  var phone = r.whatsapp || r.phone || '';
  var wa = normalizePhoneForWA(phone);
  var url = wa ? 'https://wa.me/' + wa + '?text=' + encodeURIComponent(ADM_REST_WA) : '';
  var openTag = '';
  try {
    var mr = getRestaurant(r.id);
    if (mr) {
      var op = isRestaurantOpen(mr);
      openTag = '<span class="adm-open ' + (op ? 'on' : 'off') + '">' + (op ? 'Open now' : 'Closed') + '</span>';
    }
  } catch (e) {}
  var tick = (r.verified && typeof cvTick === 'function') ? cvTick(15) : '';

  var h = '<div class="adm-rc">';
  if (typeof isImageSrc === 'function' && isImageSrc(r.cover_url)) {
    h += '<div class="adm-cover"><img src="' + esc(r.cover_url) + '" alt="" loading="lazy"></div>';
  }
  h += '<div class="adm-rc-head">' + admAvatar(r) +
    '<div class="adm-row-info"><b>' + esc(r.name || 'Unnamed') + tick + '</b><small>' + esc(r.city || 'Ijebu Ode') + ' \u00b7 ' + esc(phone || 'No phone') + '</small>' + openTag + '</div>' +
    (url ? '<a class="adm-act chat" href="' + url + '" target="_blank" rel="noopener" aria-label="Chat on WhatsApp">' + admIcon('chat', 17) + '</a>' : '') +
    '</div>';

  var tags = '';
  if (isNew) tags += '<span class="adm-tag new">NEW \u00b7 NO ORDERS YET</span>';
  if (!dishes) tags += '<span class="adm-tag nomenu">NO MENU YET</span>';
  var fu = r.featured_until ? new Date(r.featured_until) : null;
  if (r.featured === true && (!fu || fu.getTime() > Date.now())) {
    tags += '<span class="adm-tag feat">\u2605 FEATURED' + (fu ? ' \u00b7 until ' + fu.getDate() + ' ' + ADM_MONTHS[fu.getMonth()] : '') + '</span>';
  } else if (r.featured === true && fu) {
    tags += '<span class="adm-tag">FEATURE ENDED</span>';
  }
  if (tags) h += '<div class="adm-tags">' + tags + '</div>';

  if (!isNew) {
    h += '<div class="adm-stats">' +
      '<div><small>Orders</small><b>' + st.orders + '</b></div>' +
      '<div><small>Sales</small><b>' + money(st.sales) + '</b></div>' +
      '<div class="fee"><small>Fees owed</small><b>' + money(st.fees) + '</b></div></div>';
    h += '<div class="adm-perf">' +
      '<span>\u2605 ' + (Number(r.rating) || 0).toFixed(1) + '</span>' +
      '<span>Delivered ' + (st.delivered || 0) + '</span>' +
      '<span>Last 30 days: ' + (st.recent30 || 0) + '</span></div>';
    if (st.fees > 0) {
      h += '<button class="adm-paid" data-id="' + esc(r.id) + '" data-name="' + esc(r.name || '') + '" onclick="admFeesPaid(this)">' + admIcon('check', 16) + ' Mark Fees Paid</button>';
    }
  } else {
    h += '<p class="adm-note">Just signed up \u00b7 ' + dishes + ' dish' + (dishes === 1 ? '' : 'es') + ' added</p>';
  }

  h += '<div class="adm-vrow">' +
    '<button class="adm-vbtn' + (r.verified ? ' off' : '') + '" data-id="' + esc(r.id) + '" data-name="' + esc(r.name || '') + '" data-v="' + (r.verified ? '0' : '1') + '" onclick="admToggleVerify(this)">' +
      (r.verified ? admIcon('x', 15) + ' Remove blue tick' : admIcon('check', 15) + ' Give blue tick') + '</button>' +
    '<button class="adm-vbtn cam" data-id="' + esc(r.id) + '" onclick="admCoverBtn(this)">' + admIcon('camera', 15) + ' Cover photo</button>' +
    '</div>';
  h += '<button class="adm-manage" data-id="' + esc(r.id) + '" onclick="admManage(this)">' + admIcon('sliders', 15) + ' Manage restaurant</button>';
  return h + '</div>';
}

function admRestListHTML() {
  if (!_admView) return '';
  var list = _admView.approved;
  var lim = _admShowAllRest ? list.length : 4;
  var h = '';
  for (var i = 0; i < Math.min(lim, list.length); i++) {
    var r = list[i];
    h += admRestCard(r, _admView.stats[r.id] || { orders: 0, sales: 0, fees: 0 }, _admView.dishCount[r.id] || 0);
  }
  if (list.length > 4) {
    h += '<button class="adm-more" onclick="admToggleRest()">' + (_admShowAllRest ? 'Show less' : 'View all ' + list.length + ' restaurants') + '</button>';
  }
  return h;
}

function admToggleRest() {
  _admShowAllRest = !_admShowAllRest;
  var w = document.getElementById('adm-rest-wrap');
  if (w) w.innerHTML = admRestListHTML();
}

/* the original Mark Fees Paid does the real work; this only reads the name safely */
function admFeesPaid(btn) {
  markFeesPaid(btn.getAttribute('data-id'), btn.getAttribute('data-name'));
}

/* ---------- bottom sheets: notifications + profile ---------- */
function admOpenSheet(inner) {
  admCloseSheet(true);
  var el = document.createElement('div');
  el.id = 'adm-sheet';
  el.onclick = function (e) { if (e.target === el) admCloseSheet(); };
  el.innerHTML = '<div class="adm-sheet-card"><div class="adm-grab"></div>' + inner + '</div>';
  document.body.appendChild(el);
  setTimeout(function () { el.classList.add('open'); }, 10);
}

function admCloseSheet(now) {
  var el = document.getElementById('adm-sheet');
  if (!el) return;
  if (now) { if (el.parentNode) el.parentNode.removeChild(el); return; }
  el.classList.remove('open');
  setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 220);
}

function admNoteRow(icon, text, act) {
  return '<button class="adm-note-row" onclick="admCloseSheet();' + act + '"><span class="adm-tile or">' + admIcon(icon, 18) + '</span><b>' + text + '</b>' + admIcon('chev', 18) + '</button>';
}

function admOpenBell() {
  var pr = admPendingRestCount(), pd = _admCounts.pendingRiders, tk = _admCounts.openTickets;
  var rows = '';
  if (pr) rows += admNoteRow('store', pr + ' restaurant' + (pr === 1 ? '' : 's') + ' waiting for approval', 'admGoPending()');
  if (tk) rows += admNoteRow('headset', tk + ' open support ticket' + (tk === 1 ? '' : 's'), 'openAdminSupport()');
  if (pd) rows += admNoteRow('bike', pd + ' rider application' + (pd === 1 ? '' : 's') + ' to review', 'openAdminRiders()');
  if (!rows) rows = '<div class="adm-note-row"><span class="adm-tile">' + admIcon('check', 18) + '</span><b>You\u2019re all caught up</b></div>';
  admOpenSheet('<div class="adm-sheet-title">Notifications</div>' + rows);
}

function admGoPending() {
  var el = document.getElementById('adm-pending-wrap');
  if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function admOpenProfile() {
  var w = admWho();
  admOpenSheet(
    '<div class="adm-prof"><div class="adm-avatar lg">' + esc(w.initials) + '</div>' +
      '<h3>' + esc(w.name) + '</h3><p>' + esc(w.email) + '</p>' +
      '<span class="adm-role">' + admIcon('shield', 14) + ' Admin</span></div>' +
    '<button class="adm-sheet-btn" onclick="admCloseSheet();openHome()">' + admIcon('home', 18) + ' Go to customer site</button>' +
    '<button class="adm-sheet-btn danger" onclick="admCloseSheet();adminLogout()">' + admIcon('logout', 18) + ' Log out</button>'
  );
}

/* ---------- admin bottom navigation ---------- */
function admEnsureNav() {
  var nav = document.getElementById('adm-nav');
  if (nav) return nav;
  var items = [
    ['dash', 'layout', 'Dashboard', 'admNavDash()'],
    ['rest', 'utensils', 'Restaurants', 'admNavRest()'],
    ['riders', 'bike', 'Riders', 'admNavRiders()'],
    ['set', 'sliders', 'Settings', 'admOpenProfile()']
  ];
  nav = document.createElement('nav');
  nav.id = 'adm-nav';
  var h = '<div class="adm-nav-in">';
  for (var i = 0; i < items.length; i++) {
    h += '<button data-k="' + items[i][0] + '" onclick="' + items[i][3] + '">' + admIcon(items[i][1], 22) + '<span>' + items[i][2] + '</span></button>';
  }
  nav.innerHTML = h + '</div>';
  document.body.appendChild(nav);
  return nav;
}

function admSetNav(key) {
  var nav = document.getElementById('adm-nav');
  if (!nav) return;
  var bs = nav.querySelectorAll('button');
  for (var i = 0; i < bs.length; i++) bs[i].classList.toggle('on', bs[i].getAttribute('data-k') === key);
}

function admOnDashboard() {
  var s = document.getElementById('screen-admin');
  return !!(s && s.classList.contains('active') && document.getElementById('admin-body'));
}

function admNavDash() {
  if (admOnDashboard()) { window.scrollTo({ top: 0, behavior: 'smooth' }); admSetNav('dash'); return; }
  renderAdminScreen();
  showScreen('admin');
}

function admNavRest() {
  function go() {
    var el = document.getElementById('adm-restaurants');
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    admSetNav('rest');
  }
  if (admOnDashboard() && document.getElementById('adm-restaurants')) { go(); return; }
  renderAdminScreen();
  showScreen('admin');
  setTimeout(go, 1000);
}

function admNavRiders() { openAdminRiders(); }

function admOnScreen(name) {
  var on = (name === 'admin' || name === 'admin-riders');
  document.body.classList.toggle('admin-mode', on);
  if (on) {
    var nav = admEnsureNav();
    nav.style.display = 'block';
    admSetNav(name === 'admin-riders' ? 'riders' : 'dash');
  } else {
    var n = document.getElementById('adm-nav');
    if (n) n.style.display = 'none';
    admCloseSheet(true);
  }
}

/* run our nav/header switch after every screen change */
(function () {
  var orig = window.showScreen;
  if (typeof orig !== 'function') return;
  window.showScreen = function (name) {
    var res = orig.apply(this, arguments);
    admOnScreen(name);
    return res;
  };
})();


/* ---------- blue tick + cover photo (admin only) ---------- */
function admFindRow(id) {
  if (!_admData) return null;
  for (var i = 0; i < _admData.restaurants.length; i++) if (_admData.restaurants[i].id === id) return _admData.restaurants[i];
  return null;
}

function admRerenderRest() {
  var w = document.getElementById('adm-rest-wrap');
  if (w) w.innerHTML = admRestListHTML();
}

function admToggleVerify(btn) {
  var id = btn.getAttribute('data-id');
  var name = btn.getAttribute('data-name') || 'this restaurant';
  var on = btn.getAttribute('data-v') === '1';
  var msg = on ? 'Give ' + name + ' the blue tick? Customers will see it next to the name everywhere.' : 'Remove the blue tick from ' + name + '?';
  if (!confirm(msg)) return;
  var when = on ? new Date().toISOString() : null;
  sb.from('restaurants').update({ verified: on, verified_at: when }).eq('id', id).select().single().then(function (res) {
    if (res.error) { toast('Could not update: ' + res.error.message); return; }
    if ((res.data && res.data.verified === true) !== on) {
      toast('Not allowed. Check the admin email in the database rule.');
      return;
    }
    var row = admFindRow(id);
    if (row) { row.verified = on; row.verified_at = when; }
    admRerenderRest();
    toast(on ? 'Blue tick given' : 'Blue tick removed');
    if (typeof SupaData !== 'undefined') SupaData.reloadRestaurants().then(function () {
      if (typeof renderRestaurantList === 'function') renderRestaurantList();
    }, function () {});
  }, function (err) {
    toast('Could not update: ' + ((err && err.message) || 'try again'));
  });
}

function admCoverBtn(btn) {
  var id = btn.getAttribute('data-id');
  var row = admFindRow(id);
  cvPickCover(id, row ? row.cover_url : '', function (url) {
    if (row) row.cover_url = url;
    admRerenderRest();
  });
}


/* ---------- Manage sheet: feature, suspend, delete ---------- */
(function () {
  if (document.getElementById('adm-style2')) return;
  var st = document.createElement('style');
  st.id = 'adm-style2';
  st.textContent = [
    '.adm-tag.feat{background:#FFF4D6;color:#B7791F}',
    '.adm-manage{display:flex;align-items:center;justify-content:center;gap:6px;width:100%;margin-top:8px;padding:10px;border-radius:12px;background:#1F2933;color:#fff;font-size:12.5px;font-weight:800}',
    '.adm-act-row{cursor:pointer}',
    '.adm-act-txt{flex:1;display:block}',
    '.adm-act-txt b{display:block;font-size:14px;font-weight:800;color:#1F2933}',
    '.adm-act-txt small{display:block;font-size:12px;color:#6B7280;margin-top:1px;font-weight:600}',
    '.adm-act-row.danger .adm-act-txt b{color:#B85A5A}',
    '.adm-tile.red{background:#FDECEC;color:#B85A5A}',
    '.adm-resolve{display:inline-block;margin-left:8px;background:#E5F0ED;color:#245449;padding:8px 14px;border-radius:8px;font-size:12px;font-weight:800;border:none;cursor:pointer;font-family:inherit}'
  ].join('\n');
  document.head.appendChild(st);
})();

function admActRow(icon, title, sub, act, cls) {
  return '<button class="adm-note-row adm-act-row ' + (cls || '') + '" onclick="admCloseSheet();' + act + '">' +
    '<span class="adm-tile ' + (cls === 'danger' ? 'red' : 'or') + '">' + admIcon(icon, 18) + '</span>' +
    '<span class="adm-act-txt"><b>' + esc(title) + '</b><small>' + esc(sub) + '</small></span>' + admIcon('chev', 18) + '</button>';
}

function admRefreshCustomer() {
  if (typeof SupaData === 'undefined') return;
  SupaData.reloadRestaurants().then(function () {
    if (typeof renderRestaurantList === 'function') renderRestaurantList();
  }, function () {});
}

function admFail(err) {
  toast('Could not update: ' + ((err && err.message) || 'try again'));
}

function admManage(btn) {
  var id = btn.getAttribute('data-id');
  var r = admFindRow(id);
  if (!r) return;
  var fu = r.featured_until ? new Date(r.featured_until) : null;
  var featNow = r.featured === true && (!fu || fu.getTime() > Date.now());
  var rows = '';
  if (featNow) {
    rows += admActRow('star', 'Remove from Featured',
      fu ? 'Featured until ' + fu.getDate() + ' ' + ADM_MONTHS[fu.getMonth()] : 'Featured with no end date',
      "admSetFeatured('" + id + "',-1)", '');
  } else {
    rows += admActRow('star', 'Feature on Home', 'Show it in the Featured row', "admFeatureSheet('" + id + "')", '');
  }
  rows += admActRow('pause', 'Suspend restaurant', 'Hide it from customers. You can approve it again later', "admSuspend('" + id + "')", '');
  rows += admActRow('trash', 'Delete restaurant', 'Permanently remove it and its menu', "admDelete('" + id + "')", 'danger');
  admOpenSheet('<div class="adm-sheet-title">' + esc(r.name || 'Restaurant') + '</div>' + rows);
}

function admFeatureSheet(id) {
  var r = admFindRow(id);
  if (!r) return;
  var opts = [[7, '7 days'], [30, '30 days'], [90, '90 days'], [0, 'No end date']];
  var rows = '';
  for (var i = 0; i < opts.length; i++) {
    rows += admActRow('star', opts[i][1], opts[i][0] ? 'Stops showing automatically' : 'Stays until you remove it',
      "admSetFeatured('" + id + "'," + opts[i][0] + ")", '');
  }
  admOpenSheet('<div class="adm-sheet-title">Feature ' + esc(r.name || 'restaurant') + '</div>' + rows);
}

/* days: -1 = remove, 0 = no end date, n = n days */
function admSetFeatured(id, days) {
  var on = days >= 0;
  var until = (on && days > 0) ? new Date(Date.now() + days * 86400000).toISOString() : null;
  sb.from('restaurants').update({ featured: on, featured_until: until }).eq('id', id).select().single().then(function (res) {
    if (res.error) { admFail(res.error); return; }
    var row = admFindRow(id);
    if (row) { row.featured = on; row.featured_until = until; }
    admRerenderRest();
    toast(on ? 'Now featured on Home' : 'Removed from Featured');
    admRefreshCustomer();
  }, admFail);
}

function admSuspend(id) {
  var r = admFindRow(id);
  if (!r) return;
  var name = r.name || 'this restaurant';
  if (!confirm('Suspend ' + name + '? Customers will stop seeing it. It moves back to Pending Approvals, where you can approve it again.')) return;
  sb.from('restaurants').update({ approved: false }).eq('id', id).select().single().then(function (res) {
    if (res.error) { admFail(res.error); return; }
    toast('Restaurant suspended');
    admRefreshCustomer();
    renderAdminScreen();
  }, admFail);
}

function admDelete(id) {
  var r = admFindRow(id);
  if (!r) return;
  var name = r.name || 'this restaurant';
  var st = _admView && _admView.stats ? _admView.stats[id] : null;
  if (st && st.orders > 0) {
    alert(name + ' has ' + st.orders + ' order' + (st.orders === 1 ? '' : 's') + ' on record. Deleting it would erase that order history and the fee records. Use Suspend instead.');
    return;
  }
  if (!confirm('Permanently delete ' + name + ' and its whole menu? This cannot be undone.')) return;
  var typed = prompt('Type DELETE to confirm');
  if (!typed || typed.trim().toUpperCase() !== 'DELETE') { toast('Delete cancelled'); return; }

  function done() {
    try { if (r.cover_url) SupaImages.remove(r.cover_url); if (r.image_url) SupaImages.remove(r.image_url); } catch (e) {}
    toast('Restaurant deleted');
    admRefreshCustomer();
    renderAdminScreen();
  }
  function attempt(afterMenu) {
    sb.from('restaurants').delete().eq('id', id).select().then(function (res) {
      if (res.error) {
        if (!afterMenu && res.error.code === '23503') {
          sb.from('products').delete().eq('restaurant_id', id).then(function (pr) {
            if (pr.error) { toast('Could not delete the menu: ' + pr.error.message); return; }
            attempt(true);
          }, admFail);
          return;
        }
        toast('Could not delete: ' + res.error.message);
        return;
      }
      if (!res.data || !res.data.length) { toast('Nothing was deleted. Check the admin permission.'); return; }
      done();
    }, admFail);
  }
  attempt(false);
}

/* ---------- Support tickets: now with Mark resolved ---------- */
function openAdminSupport() {
  var el = document.getElementById('screen-admin');
  if (!el) return;
  el.innerHTML =
    '<div class="dash-head"><button class="back-btn" onclick="renderAdminScreen()">\u2190 Back</button><h2>Support Tickets</h2></div>' +
    '<div id="admin-support-body" style="padding:0 16px 24px;"><p style="text-align:center;padding:30px;">Loading...</p></div>';

  sb.from('support_tickets').select('*').order('created_at', { ascending: false }).then(function (res) {
    var body = document.getElementById('admin-support-body');
    if (!body) return;
    if (res.error || !res.data || !res.data.length) {
      body.innerHTML = '<p style="text-align:center;color:var(--muted);padding:30px;">No tickets yet.</p>';
      return;
    }
    var list = res.data.slice().sort(function (a, b) { return (a.status === 'open' ? 0 : 1) - (b.status === 'open' ? 0 : 1); });
    var html = '';
    list.forEach(function (t) {
      var isOpen = t.status === 'open';
      var date = new Date(t.created_at).toLocaleDateString();
      var phone = String(t.customer_phone || '');
      html += '<div style="background:#fff;border:1px solid var(--border);border-radius:14px;padding:16px;margin-bottom:10px;">';
      html += '<div style="display:flex;justify-content:space-between;margin-bottom:8px;">';
      html += '<strong style="color:var(--text);">' + esc(t.customer_name) + '</strong>';
      html += '<span style="font-size:11px;font-weight:800;color:' + (isOpen ? 'var(--orange)' : 'var(--green)') + ';text-transform:uppercase;">' + esc(t.status) + '</span></div>';
      html += '<p style="font-size:13px;color:var(--muted);margin-bottom:8px;">' + esc(phone) + ' \u00b7 ' + date + '</p>';
      html += '<p style="font-size:14px;color:var(--text);line-height:1.5;margin-bottom:12px;">' + esc(t.message) + '</p>';
      html += '<a href="https://wa.me/234' + phone.replace(/^0/, '') + '" target="_blank" rel="noopener" style="display:inline-block;background:#25D366;color:#fff;text-decoration:none;padding:8px 14px;border-radius:8px;font-size:12px;font-weight:800;">Reply via WhatsApp</a>';
      if (isOpen) html += '<button class="adm-resolve" onclick="admResolveTicket(\'' + esc(t.id) + '\')">Mark resolved</button>';
      html += '</div>';
    });
    body.innerHTML = html;
  }, function () {
    var body = document.getElementById('admin-support-body');
    if (body) body.innerHTML = '<p style="text-align:center;color:var(--muted);padding:30px;">Could not load tickets.</p>';
  });
}

function admResolveTicket(id) {
  sb.from('support_tickets').update({ status: 'resolved' }).eq('id', id).select().then(function (res) {
    if (res.error) { admFail(res.error); return; }
    if (!res.data || !res.data.length) { toast('Not updated. Check the admin permission.'); return; }
    toast('Ticket resolved');
    _admCounts.openTickets = Math.max(0, _admCounts.openTickets - 1);
    openAdminSupport();
  }, admFail);
}
