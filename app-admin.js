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

  var h = '';
  h += '<div class="admin-header">';
  h += '  <h2>Admin Panel</h2>';
  h += '  <p>Manage Munch Express</p>';
  h += '</div>';
  
  h += '<div style="padding:0 16px 14px; display:flex; gap:10px;">';
  h += '  <button onclick="openAdminSupport()" style="flex:1;background:#fff;border:1px solid var(--border);border-radius:12px;padding:14px;display:flex;align-items:center;justify-content:center;font-family:inherit;font-size:13px;font-weight:800;color:var(--text);cursor:pointer;box-shadow:var(--shadow);">Support Tickets</button>';
  h += '  <button onclick="openAdminRiders()" style="flex:1;background:#fff;border:1px solid var(--border);border-radius:12px;padding:14px;display:flex;align-items:center;justify-content:center;font-family:inherit;font-size:13px;font-weight:800;color:var(--text);cursor:pointer;box-shadow:var(--shadow);position:relative;">Riders';
  h += '    <span id="riders-pending-count" style="position:absolute;top:-6px;right:-6px;background:var(--orange);color:#fff;font-size:10px;font-weight:800;padding:2px 6px;border-radius:999px;border:2px solid #fff;">0</span>';
  h += '  </button>';
  h += '</div>';

  h += '<div id="admin-body" style="padding-bottom:40px;">';
  h += '<p style="text-align:center;color:var(--muted);padding:30px 0;">Loading data...</p>';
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

  var pending = [];
  var approved = [];
  for (var p = 0; p < restaurants.length; p++) {
    if (restaurants[p].approved === true) approved.push(restaurants[p]);
    else pending.push(restaurants[p]);
  }

  var stats = {};
  var totalRevenue = 0;
  for (var i = 0; i < orders.length; i++) {
    var o = orders[i];
    var key = o.restaurant_id || 'unknown';
    if (!stats[key]) stats[key] = { orders: 0, sales: 0, fees: 0 };
    stats[key].orders += 1;
    stats[key].sales += Number(o.grand_total) || 0;
    totalRevenue += Number(o.grand_total) || 0;
    
    // IMPORTANT: Only add the fee if it hasn't been paid yet!
    if (!o.is_fee_paid) {
      stats[key].fees += Number(o.service_fee) || 0;
    }
  }

  // Calculate Chart Data (Last 7 days)
  var chartData = buildChartData(orders);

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

  var totalFees = 0;
  var feeOrders = 0;
  for (var k in stats) {
    if (stats.hasOwnProperty(k)) {
      totalFees += stats[k].fees;
      if (stats[k].fees > 0) feeOrders += stats[k].orders;
    }
  }

  approved.sort(function (a, b) {
    var fa = stats[a.id] ? stats[a.id].fees : 0;
    var fb = stats[b.id] ? stats[b.id].fees : 0;
    if (fa !== fb) return fb - fa;
    return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
  });

  var html = '';

  // 1. Pending Approvals
  if (pending.length) {
    html += '<div style="background:#FBEEE5;border:1px solid #F3D5BE;border-radius:16px;padding:16px;margin:0 16px 18px;">';
    html += '<p style="font-size:12px;font-weight:800;color:#C66436;text-transform:uppercase;letter-spacing:.05em;margin:0 0 4px;">Pending Approval</p>';
    html += '<p style="font-size:13px;color:var(--muted);margin:0 0 14px;">' + pending.length + ' restaurant' + (pending.length === 1 ? '' : 's') + ' waiting for your review</p>';
    for (var q = 0; q < pending.length; q++) {
      html += buildPendingCard(pending[q]);
    }
    html += '</div>';
  }

  // 2. Top Stats (Revenue & Fees)
  html += '<div class="admin-stats-grid">';
  html += '  <div class="admin-stat-card">';
  html += '    <div class="label">Total Revenue</div>';
  html += '    <div class="value teal">' + money(totalRevenue) + '</div>';
  html += '  </div>';
  html += '  <div class="admin-stat-card">';
  html += '    <div class="label">Fees Owed</div>';
  html += '    <div class="value orange">' + money(totalFees) + '</div>';
  html += '  </div>';
  html += '</div>';

  // 3. Chart
  html += buildChartHTML(chartData);

  // 4. Restaurant List
  html += '<div style="padding: 0 16px;">';
  html += '<h3 style="font-size:16px;font-weight:800;color:var(--text);margin-bottom:12px;">Restaurants</h3>';
  for (var x = 0; x < approved.length; x++) {
    var r = approved[x];
    var stat = stats[r.id] || { orders: 0, sales: 0, fees: 0 };
    html += buildAdminRestaurantCard(r, stat, dishCount[r.id] || 0);
  }
  html += '</div>';

  body.innerHTML = html;

  SupaRiders.listPending().then(function (riders) {
    var el = document.getElementById('riders-pending-count');
    if (!el) return;
    el.textContent = riders.length;
    if (riders.length === 0) el.style.background = 'var(--border)';
    else el.style.background = 'var(--orange)';
  }).catch(function () {});
}

/* ============ Admin Chart Helpers ============ */
function buildChartData(orders) {
  var days = [];
  var now = new Date();
  
  // Create an array for the last 7 days
  for (var i = 6; i >= 0; i--) {
    var d = new Date(now);
    d.setDate(d.getDate() - i);
    var dateStr = d.toISOString().split('T')[0]; // YYYY-MM-DD
    var label = d.toLocaleDateString('en-NG', { weekday: 'short' }); // e.g., 'Mon'
    days.push({ date: dateStr, label: label, total: 0 });
  }

  // Populate totals
  orders.forEach(function(o) {
    if (!o.created_at) return;
    var oDate = new Date(o.created_at).toISOString().split('T')[0];
    var match = days.find(function(d) { return d.date === oDate; });
    if (match) {
      match.total += (Number(o.grand_total) || 0);
    }
  });

  return days;
}

function buildChartHTML(chartData) {
  var max = Math.max.apply(Math, chartData.map(function(d) { return d.total; }));
  if (max === 0) max = 1000; // Prevent division by zero for empty states

  var html = '<div class="chart-card">';
  html += '<h3>Sales (Last 7 Days)</h3>';
  html += '<div class="chart-container">';
  
  chartData.forEach(function(day) {
    var heightPct = (day.total / max) * 100;
    if (heightPct < 2 && day.total > 0) heightPct = 2; // Minimum visible height
    
    html += '<div class="chart-bar-wrap">';
    html += '  <div class="chart-bar" style="height: ' + heightPct + '%;" title="' + money(day.total) + '"></div>';
    html += '  <div class="chart-label">' + day.label + '</div>';
    html += '</div>';
  });
  
  html += '</div></div>';
  return html;
}

function buildPendingCard(r) {
  var phone = r.whatsapp || r.phone || '';
  var waNumber = normalizePhoneForWA(phone);
  var waMessage = 'Hi \uD83D\uDC4B I\u2019m Ola, founder of Munch Express.\n\nThank you for registering your restaurant. Before I approve your account, here\u2019s how the app works so we\u2019re on the same page:\n\nHOW MUNCH EXPRESS MAKES MONEY\n\u2022 Service fee per order, paid by the customer at checkout \u2014 added on top of their total, nothing comes out of your food price\n\u2022 Scales with order size: \u20a6150 for small orders, \u20a6300 for \u20a65k\u2013\u20a610k, \u20a6600 for \u20a610k\u2013\u20a620k, up to \u20a65,000 for \u20a6100k+ orders\n\u2022 You keep 100% of your menu prices and delivery fee\n\u2022 No signup fee. You pay nothing until you receive orders.\n\nWEEKLY COLLECTION\nEvery week I\u2019ll tally the service fees from your orders and send you the total. You transfer it to me \u2014 the fee money already landed in your bank with the food money.\n\nAPPROVAL\nI\u2019ll approve your restaurant once you confirm you agree to these terms. Reply \u201cI agree\u201d and I\u2019ll switch your account on within minutes.\n\nTake your time setting up your menu, bank details, and opening hours. If anything isn\u2019t clear, message me anytime \uD83D\uDE4F\n\n\u2014 Ola';
  var waUrl = waNumber ? ('https://wa.me/' + waNumber + '?text=' + encodeURIComponent(waMessage)) : '';

  var c = '<div style="background:#fff;border:1px solid #F3D5BE;border-radius:14px;padding:14px;margin-bottom:10px;">';
  c += '<p style="font-size:15px;font-weight:800;color:var(--text);margin:0 0 2px;">' + esc(r.name || 'Unnamed') + '</p>';
  c += '<p style="font-size:11px;color:var(--muted);margin:0 0 12px;">' + esc(r.city || '') + ' \u00b7 ' + esc(phone || 'No phone') + '</p>';
  c += '<div style="display:flex;gap:8px;">';
  if (waUrl) {
    c += '<a href="' + waUrl + '" target="_blank" rel="noopener" style="flex:1;text-align:center;text-decoration:none;background:#25D366;color:#fff;padding:10px 12px;border-radius:10px;font-size:13px;font-weight:800;">\uD83D\uDCAC Chat</a>';
  }
  c += '<button onclick="adminApproveRestaurant(\'' + esc(r.id) + '\')" style="flex:1;background:#3E8B5F;color:#fff;border:none;padding:10px 12px;border-radius:10px;font-size:13px;font-weight:800;cursor:pointer;font-family:inherit;">Approve</button>';
  c += '<button onclick="adminRejectRestaurant(\'' + esc(r.id) + '\')" style="background:#B85A5A;color:#fff;border:none;padding:10px 14px;border-radius:10px;font-size:13px;font-weight:800;cursor:pointer;font-family:inherit;">Reject</button>';
  c += '</div>';
  c += '</div>';
  return c;
}

function buildAdminRestaurantCard(r, stat, dishCount) {
  var isNew = stat.orders === 0;
  var phone = r.whatsapp || r.phone || '';
  var waNumber = normalizePhoneForWA(phone);
  var waMessage = 'Hi \uD83D\uDC4B I\u2019m Ola, founder of Munch Express. Saw you registered \u2014 thank you for trusting the platform \uD83D\uDE4F';
  var waUrl = waNumber ? ('https://wa.me/' + waNumber + '?text=' + encodeURIComponent(waMessage)) : '';

  var card = '<div style="background:#fff;border:1px solid var(--border);border-radius:14px;padding:16px;margin-bottom:10px;">';
  card += '<div style="display:flex;justify-content:space-between;align-items:flex-start;gap:10px;margin-bottom:10px;">';
  card += '<div style="min-width:0;flex:1;">';
  card += '<p style="font-size:15px;font-weight:800;color:var(--text);margin:0;">' + esc(r.name || 'Unnamed') + '</p>';
  card += '<p style="font-size:11px;color:var(--muted);margin:2px 0 0;">' + esc(r.city || 'Ijebu Ode') + ' \u00b7 ' + esc(phone || 'No phone') + '</p>';
  card += '</div>';
  if (waUrl) {
    card += '<a href="' + waUrl + '" target="_blank" rel="noopener" style="text-decoration:none;background:#25D366;color:#fff;padding:8px 14px;border-radius:10px;font-size:12px;font-weight:800;flex:none;">\uD83D\uDCAC Chat</a>';
  }
  card += '</div>';

  if (isNew) {
    card += '<div style="margin-bottom:10px;"><span style="display:inline-block;font-size:10px;font-weight:800;padding:3px 8px;border-radius:6px;background:#FBEEE5;color:#C66436;letter-spacing:.04em;">NEW \u00b7 NO ORDERS YET</span></div>';
  }
  if (dishCount === 0) {
    card += '<div style="margin-bottom:10px;"><span style="display:inline-block;font-size:10px;font-weight:800;padding:3px 8px;border-radius:6px;background:#FDECEC;color:#B85A5A;letter-spacing:.04em;">NO MENU YET</span></div>';
  }

  if (!isNew) {
    card += '<div class="row-between"><span class="rs">Orders</span><span class="rt">' + stat.orders + '</span></div>';
    card += '<div class="row-between"><span class="rs">Total Sales</span><span class="rt">' + money(stat.sales) + '</span></div>';
    card += '<div class="row-between" style="border-top:1px dashed var(--border);padding-top:8px;margin-top:4px;">';
    card += '<span class="rt" style="font-weight:800;">Fees Owed</span>';
    card += '<span class="rt" style="color:var(--orange);font-weight:900;font-size:16px;">' + money(stat.fees) + '</span>';
    card += '</div>';
    
    // Add the Mark Paid button if they owe money
    if (stat.fees > 0) {
      card += '<button onclick="markFeesPaid(\'' + esc(r.id) + '\', \'' + esc(r.name) + '\')" style="width:100%; margin-top:12px; background:var(--teal-soft); color:var(--teal); border:none; padding:10px; border-radius:10px; font-size:13px; font-weight:800; cursor:pointer; font-family:inherit;">Mark Fees Paid</button>';
    }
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

function adminApproveRestaurant(id) {
  if (!confirm('Approve this restaurant? They will become visible to customers.')) return;
  SupaAdmin.approveRestaurant(id)
    .then(function () { return SupaData.reloadRestaurants(); })
    .then(function () {
      toast('Restaurant approved');
      renderAdminScreen();
      if (typeof renderRestaurantList === 'function') renderRestaurantList();
    })
    .catch(function (err) {
      console.error('[Munch admin] Approve failed:', err);
      toast('Could not approve.');
    });
}

function adminRejectRestaurant(id) {
  if (!confirm('Reject and permanently delete this restaurant? This cannot be undone.')) return;
  SupaAdmin.rejectRestaurant(id)
    .then(function () { return SupaData.reloadRestaurants(); })
    .then(function () {
      toast('Restaurant rejected and deleted');
      renderAdminScreen();
      if (typeof renderRestaurantList === 'function') renderRestaurantList();
    })
    .catch(function (err) {
      console.error('[Munch admin] Reject failed:', err);
      toast('Could not reject.');
    });
}

function openAdminSupport() {
  var el = document.getElementById('screen-admin');
  el.innerHTML = 
    '<div class="dash-head"><button class="back-btn" onclick="renderAdminScreen()">\u2190 Back</button><h2>Support Tickets</h2></div>' +
    '<div id="admin-support-body" style="padding:0 16px 24px;"><p style="text-align:center;padding:30px;">Loading...</p></div>';
  
  sb.from('support_tickets').select('*').order('created_at', { ascending: false }).then(function(res) {
    var body = document.getElementById('admin-support-body');
    if (!body) return;
    if (res.error || !res.data.length) {
      body.innerHTML = '<p style="text-align:center;color:var(--muted);padding:30px;">No tickets yet.</p>';
      return;
    }
    
    var html = '';
    res.data.forEach(function(t) {
      var date = new Date(t.created_at).toLocaleDateString();
      var color = t.status === 'open' ? 'var(--orange)' : 'var(--green)';
      html += '<div style="background:#fff;border:1px solid var(--border);border-radius:14px;padding:16px;margin-bottom:10px;">';
      html += '<div style="display:flex;justify-content:space-between;margin-bottom:8px;">';
      html += '<strong style="color:var(--text);">' + esc(t.customer_name) + '</strong>';
      html += '<span style="font-size:11px;font-weight:800;color:' + color + ';text-transform:uppercase;">' + t.status + '</span>';
      html += '</div>';
      html += '<p style="font-size:13px;color:var(--muted);margin-bottom:8px;">' + esc(t.customer_phone) + ' · ' + date + '</p>';
      html += '<p style="font-size:14px;color:var(--text);line-height:1.5;margin-bottom:12px;">' + esc(t.message) + '</p>';
      html += '<a href="https://wa.me/234' + t.customer_phone.replace(/^0/, '') + '" target="_blank" style="display:inline-block;background:#25D366;color:#fff;text-decoration:none;padding:8px 14px;border-radius:8px;font-size:12px;font-weight:800;">Reply via WhatsApp</a>';
      html += '</div>';
    });
    body.innerHTML = html;
  });
}

/* ============ Admin Riders ============ */
function openAdminRiders() {
  if (!currentVendorUser || currentVendorUser.email !== ADMIN_EMAIL) {
    toast('Access denied.');
    return;
  }
  renderAdminRiders();
  showScreen('admin-riders');
}

function renderAdminRiders() {
  var el = document.getElementById('screen-admin-riders');
  if (!el) return;
  el.innerHTML =
    '<div class="dash-head">' +
      '<button class="back-btn" onclick="renderAdminScreen();showScreen(\'admin\')">\u2190 Back</button>' +
      '<h2>Riders</h2>' +
      '<p>Applications awaiting review</p>' +
    '</div>' +
    '<div id="admin-riders-body" style="padding:0 16px 24px;">' +
      '<p style="text-align:center;color:var(--muted);padding:30px 0;">Loading...</p>' +
    '</div>';

  Promise.all([SupaRiders.listPending(), SupaRiders.listApproved()])
    .then(function (results) {
      renderAdminRidersBody(results[0], results[1]);
    })
    .catch(function (err) {
      console.error('[Munch admin] Riders load failed:', err);
      var body = document.getElementById('admin-riders-body');
      if (body) body.innerHTML = '<p style="text-align:center;color:var(--muted);padding:30px 0;">Could not load riders.</p>';
    });
}

function renderAdminRidersBody(pending, approved) {
  var body = document.getElementById('admin-riders-body');
  if (!body) return;

  var html = '';

  if (pending.length) {
    html += '<div style="background:#FBEEE5;border:1px solid #F3D5BE;border-radius:14px;padding:16px;margin-bottom:18px;">';
    html += '<p style="font-size:12px;font-weight:800;color:#C66436;text-transform:uppercase;letter-spacing:.05em;margin:0 0 12px;">' + pending.length + ' Pending</p>';
    for (var i = 0; i < pending.length; i++) {
      html += buildRiderCard(pending[i], 'pending');
    }
    html += '</div>';
  }

  if (approved.length) {
    html += '<p style="font-size:12px;font-weight:800;color:var(--muted);text-transform:uppercase;letter-spacing:.05em;margin:6px 0 12px;">' + approved.length + ' Approved</p>';
    for (var j = 0; j < approved.length; j++) {
      html += buildRiderCard(approved[j], 'approved');
    }
  }

  if (!pending.length && !approved.length) {
    html = '<p style="text-align:center;color:var(--muted);padding:40px 0;">No riders yet.</p>';
  }

  body.innerHTML = html;

  var all = pending.concat(approved);
  for (var k = 0; k < all.length; k++) {
    (function (r) {
      if (!r.photo_url) return;
      sb.storage.from('munch-rider-docs').createSignedUrl(r.photo_url, 3600).then(function (res) {
        if (res.error || !res.data) return;
        var img = document.getElementById('rider-photo-' + r.id);
        if (img) img.src = res.data.signedUrl;
      }).catch(function () {});
    })(all[k]);
  }
}

function buildRiderCard(r, kind) {
  var waNumber = normalizePhoneForWA(r.phone);
  var waMessage = 'Hi \ud83d\udc4b I\u2019m Ola, founder of Munch Express. Thanks for applying to be a rider!';
  var waUrl = waNumber ? ('https://wa.me/' + waNumber + '?text=' + encodeURIComponent(waMessage)) : '';

  var c = '<div style="background:#fff;border:1px solid var(--border);border-radius:14px;padding:14px;margin-bottom:10px;">';
  c += '<div style="display:flex;gap:12px;margin-bottom:12px;">';
  c += '<div style="flex:none;width:64px;height:64px;border-radius:12px;overflow:hidden;background:var(--bg);border:1px solid var(--border);">';
  c += '<img id="rider-photo-' + esc(r.id) + '" src="" alt="" style="width:100%;height:100%;object-fit:cover;display:block;">';
  c += '</div>';
  c += '<div style="flex:1;min-width:0;">';
  c += '<p style="font-size:15px;font-weight:800;color:var(--text);margin:0 0 4px;">' + esc(r.name) + '</p>';
  c += '<p style="font-size:12px;color:var(--muted);margin:0;">' + esc(r.phone) + '</p>';
  c += '<p style="font-size:11px;color:var(--muted);margin:2px 0 0;">' + esc(r.email || '') + '</p>';
  c += '</div>';
  c += '</div>';

  c += '<div class="row-between"><span class="rs">Address</span><span class="rt" style="text-align:right;max-width:60%;">' + esc(r.address || '-') + '</span></div>';
  c += '<div class="row-between"><span class="rs">NIN</span><span class="rt" style="font-family:monospace;">' + esc(maskNin(r.nin)) + '</span></div>';
  c += '<div class="row-between"><span class="rs">Vehicle</span><span class="rt">' + esc(r.vehicle_type || 'bike') + '</span></div>';

  c += '<div style="display:flex;gap:8px;margin-top:14px;">';
  if (waUrl) {
    c += '<a href="' + waUrl + '" target="_blank" rel="noopener" style="flex:1;text-align:center;text-decoration:none;background:#25D366;color:#fff;padding:10px 12px;border-radius:10px;font-size:13px;font-weight:800;">\ud83d\udcac Chat</a>';
  }
  if (kind === 'pending') {
    c += '<button onclick="adminApproveRider(\'' + esc(r.id) + '\')" style="flex:1;background:#3E8B5F;color:#fff;border:none;padding:10px 12px;border-radius:10px;font-size:13px;font-weight:800;cursor:pointer;font-family:inherit;">Approve</button>';
    c += '<button onclick="adminRejectRider(\'' + esc(r.id) + '\')" style="background:#B85A5A;color:#fff;border:none;padding:10px 14px;border-radius:10px;font-size:13px;font-weight:800;cursor:pointer;font-family:inherit;">Reject</button>';
  } else {
    c += '<button onclick="adminRejectRider(\'' + esc(r.id) + '\')" style="background:#fff;color:#B85A5A;border:1px solid #F3D5BE;padding:10px 14px;border-radius:10px;font-size:13px;font-weight:800;cursor:pointer;font-family:inherit;">Remove</button>';
  }
  c += '</div>';
  c += '</div>';
  return c;
}

function maskNin(nin) {
  if (!nin) return '-';
  var s = String(nin);
  if (s.length < 6) return s;
  return s.slice(0, 3) + ' **** ' + s.slice(-3);
}

function adminApproveRider(id) {
  if (!confirm('Approve this rider?')) return;
  SupaRiders.approve(id)
    .then(function () {
      toast('Rider approved');
      renderAdminRiders();
    })
    .catch(function (err) {
      console.error('[Munch admin] Approve rider failed:', err);
      toast('Could not approve.');
    });
}

function adminRejectRider(id) {
  if (!confirm('Reject and permanently delete this rider? This cannot be undone.')) return;
  SupaRiders.reject(id)
    .then(function () {
      toast('Rider rejected');
      renderAdminRiders();
    })
    .catch(function (err) {
      console.error('[Munch admin] Reject rider failed:', err);
      toast('Could not reject.');
    });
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

async function markFeesPaid(restaurantId, restaurantName) {
  if (!confirm('Mark all outstanding fees for ' + restaurantName + ' as PAID? This will reset their fee balance to ₦0.')) return;
  
  try {
    // Find the correct Supabase variable (sb is used in app-rider.js)
    var client = window.sb || window.supabaseClient || window.supabase;
    if (!client) throw new Error("Database connection not found.");

    var { error } = await client.rpc('mark_restaurant_fees_paid', { p_restaurant_id: restaurantId });
    
    if (error) throw error;
    
    toast('Fees marked as paid for ' + restaurantName);
    renderAdminScreen(); // Refresh the admin view
    
  } catch (err) {
    console.error('Mark Fees Paid Error:', err);
    // Show the actual error message from Supabase so we know what's wrong
    toast('Error: ' + (err.message || 'Could not mark fees paid.'));
  }
}