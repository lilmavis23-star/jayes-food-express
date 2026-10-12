'use strict';
/* Munch Express — admin dashboard: orders + service fees across all restaurants. */

var ADMIN_EMAIL = 'lilmavis23@gmail.com';

function openAdminPanel() {
  if (!currentVendorUser || currentVendorUser.email !== ADMIN_EMAIL) {
    toast('Access denied.');
    return;
  }
  renderAdminScreen();
  showScreen('admin');
}

function renderAdminScreen() {
  var el = document.getElementById('screen-admin');
  if (!el) return;

  var h = '<div class="dash-head">';
  h += '<button class="back-btn" onclick="adminLogout()">Log out</button>';
  h += '<h2>Admin</h2>';
  h += '<p>All restaurants and fees owed</p>';
  h += '</div>';
  h += '<div id="admin-body" style="padding:0 16px 24px;">';
  h += '<p style="text-align:center;color:var(--muted);padding:30px 0;">Loading...</p>';
  h += '</div>';
  el.innerHTML = h;

  Promise.all([
    SupaAdmin.listAllOrders(),
    SupaAdmin.listAllRestaurants(),
    SupaAdmin.listAllProducts()
  ]).then(function (results) {
    renderAdminBody(results[0], results[1], results[2]);
  }).catch(function (err) {
    console.error('[Munch admin] Load failed:', err);
    var body = document.getElementById('admin-body');
    if (body) body.innerHTML = '<p style="text-align:center;color:var(--muted);padding:30px 0;">Could not load data.</p>';
  });
}
function renderAdminBody(orders, restaurants, products) {
  var body = document.getElementById('admin-body');
  if (!body) return;

  /* Build order stats per restaurant */
  var stats = {};
  for (var i = 0; i < orders.length; i++) {
    var o = orders[i];
    var key = o.restaurant_id || 'unknown';
    if (!stats[key]) stats[key] = { orders: 0, sales: 0, fees: 0 };
    stats[key].orders += 1;
    stats[key].sales += Number(o.grand_total) || 0;
    stats[key].fees += Number(o.service_fee) || 0;
  }

  /* Build dish count per restaurant */
  var dishCount = {};
  for (var j = 0; j < products.length; j++) {
    var rid = products[j].restaurant_id;
    if (!rid) continue;
    dishCount[rid] = (dishCount[rid] || 0) + 1;
  }

  if (!restaurants.length) {
    body.innerHTML = '<p style="text-align:center;color:var(--muted);padding:40px 0;">No restaurants yet.</p>';
    return;
  }

  /* Totals */
  var totalFees = 0;
  var totalOrders = 0;
  for (var k in stats) {
    if (stats.hasOwnProperty(k)) {
      totalFees += stats[k].fees;
      totalOrders += stats[k].orders;
    }
  }

  /* Sort: highest fees first, then newest */
  restaurants.sort(function (a, b) {
    var fa = stats[a.id] ? stats[a.id].fees : 0;
    var fb = stats[b.id] ? stats[b.id].fees : 0;
    if (fa !== fb) return fb - fa;
    return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
  });

  var html = '';
  html += '<div style="background:var(--teal-soft);border-radius:14px;padding:18px;margin-bottom:18px;">';
  html += '<p style="font-size:11px;color:var(--teal);text-transform:uppercase;letter-spacing:.06em;font-weight:800;margin-bottom:4px;">Total Service Fees Owed</p>';
  html += '<p style="font-size:28px;font-weight:900;color:var(--teal);margin:0;">' + money(totalFees) + '</p>';
  html += '<p style="font-size:12px;color:var(--muted);margin-top:6px;">' + totalOrders + ' order' + (totalOrders === 1 ? '' : 's') + ' \u00b7 ' + restaurants.length + ' restaurant' + (restaurants.length === 1 ? '' : 's') + '</p>';
  html += '</div>';

  for (var x = 0; x < restaurants.length; x++) {
    var r = restaurants[x];
    var stat = stats[r.id] || { orders: 0, sales: 0, fees: 0 };
    html += buildAdminRestaurantCard(r, stat, dishCount[r.id] || 0);
  }

  body.innerHTML = html;
}

function adminLogout() {
  SupaAuth.signOut().then(function () {
    currentVendorUser = null;
    currentVendorRestaurant = null;
    toast('Logged out.');
    showScreen('customer-app');
  });
}

/* ============ Admin login & deep link ============ */
function openAdminLogin() {
  showScreen('admin-login');
}

function handleAdminLogin(e) {
  if (e && e.preventDefault) e.preventDefault();
  var email = fieldVal('al-email').toLowerCase();
  var passEl = document.getElementById('al-pass');
  var pass = passEl ? passEl.value : '';
  if (!email || !pass) { toast('Enter email and password.'); return false; }

  if (email !== ADMIN_EMAIL.toLowerCase()) {
    toast('Access denied.');
    return false;
  }

  var btn = e.target.querySelector('button[type=submit]');
  if (btn) { btn.disabled = true; btn.textContent = 'Checking...'; }

  SupaAuth.signIn(email, pass)
    .then(function () { return SupaAuth.getUser(); })
    .then(function (user) {
      if (!user || user.email !== ADMIN_EMAIL) {
        toast('Access denied.');
        return SupaAuth.signOut();
      }
      currentVendorUser = user;
      openAdminPanel();
    })
    .catch(function (err) {
      console.error('[Munch admin] Login failed:', err);
      var msg = err.message || 'Login failed.';
      if (/invalid login credentials/i.test(msg)) msg = 'Incorrect email or password.';
      if (/email not confirmed/i.test(msg)) msg = 'Please confirm your email first.';
      toast(msg);
    })
    .then(function () {
      if (btn) { btn.disabled = false; btn.textContent = 'Enter'; }
    });

  return false;
}

/* Returns true if the URL has ?admin and we routed to admin */
function checkAdminDeepLink() {
  try {
    var params = new URLSearchParams(window.location.search);
    if (!params.has('admin')) return false;

    SupaAuth.getUser().then(function (user) {
      if (user && user.email === ADMIN_EMAIL) {
        currentVendorUser = user;
        openAdminPanel();
      } else {
        openAdminLogin();
      }
    }).catch(function () {
      openAdminLogin();
    });
    return true;
  } catch (e) {
    console.warn('[Munch admin] URL check failed:', e);
    return false;
  }
}

function buildAdminRestaurantCard(r, stat, dishCount) {
  var isNew = stat.orders === 0;
  var phone = r.whatsapp || r.phone || '';
  var waNumber = normalizePhoneForWA(phone);
  var waMessage = 'Hi \uD83D\uDC4B I\u2019m Ola, founder of Munch Express. Saw you registered \u2014 thank you for trusting the platform \uD83D\uDE4F';
  var waUrl = waNumber ? ('https://wa.me/' + waNumber + '?text=' + encodeURIComponent(waMessage)) : '';

  var card = '<div style="background:#fff;border:1px solid var(--border);border-radius:14px;padding:16px;margin-bottom:10px;">';

  /* Header: name + WhatsApp chat button */
  card += '<div style="display:flex;justify-content:space-between;align-items:flex-start;gap:10px;margin-bottom:10px;">';
  card += '<div style="min-width:0;flex:1;">';
  card += '<p style="font-size:15px;font-weight:800;color:var(--text);margin:0;">' + esc(r.name || 'Unnamed') + '</p>';
  card += '<p style="font-size:11px;color:var(--muted);margin:2px 0 0;">' + esc(r.city || 'Ijebu Ode') + ' \u00b7 ' + esc(phone || 'No phone') + '</p>';
  card += '</div>';
  if (waUrl) {
    card += '<a href="' + waUrl + '" target="_blank" rel="noopener" style="text-decoration:none;background:#25D366;color:#fff;padding:8px 14px;border-radius:10px;font-size:12px;font-weight:800;flex:none;">\uD83D\uDCAC Chat</a>';
  }
  card += '</div>';

  /* Badges */
  if (isNew) {
    card += '<div style="margin-bottom:10px;"><span style="display:inline-block;font-size:10px;font-weight:800;padding:3px 8px;border-radius:6px;background:#FBEEE5;color:#C66436;letter-spacing:.04em;">NEW \u00b7 NO ORDERS YET</span></div>';
  }
  if (dishCount === 0) {
    card += '<div style="margin-bottom:10px;"><span style="display:inline-block;font-size:10px;font-weight:800;padding:3px 8px;border-radius:6px;background:#FDECEC;color:#B85A5A;letter-spacing:.04em;">NO MENU YET</span></div>';
  }

  /* Stats */
  if (!isNew) {
    card += '<div class="row-between"><span class="rs">Orders</span><span class="rt">' + stat.orders + '</span></div>';
    card += '<div class="row-between"><span class="rs">Total Sales</span><span class="rt">' + money(stat.sales) + '</span></div>';
    card += '<div class="row-between" style="border-top:1px dashed var(--border);padding-top:8px;margin-top:4px;">';
    card += '<span class="rt" style="font-weight:800;">Fees Owed</span>';
    card += '<span class="rt" style="color:var(--orange);font-weight:900;font-size:16px;">' + money(stat.fees) + '</span>';
    card += '</div>';
  } else {
    card += '<p style="font-size:12px;color:var(--muted);margin:0;">Just signed up \u00b7 ' + dishCount + ' dish' + (dishCount === 1 ? '' : 'es') + ' added</p>';
  }

  card += '</div>';
  return card;
}

function normalizePhoneForWA(phone) {
  var d = String(phone || '').replace(/\D/g, '');
  if (!d) return '';
  if (d.indexOf('0') === 0) return '234' + d.slice(1);
  if (d.indexOf('234') === 0) return d;
  if (d.length >= 10) return '234' + d;
  return d;
}