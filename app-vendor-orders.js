'use strict';
/* Munch Express — vendor orders list and realtime. */

var currentOrderId = null;
var cachedOrders = [];

function openVendorOrders() {
  var ctx = requireVendorScreen();
  if (!ctx) return;
  currentOrderId = null;
  renderVendorOrdersScreen();
  showScreen('vendor-orders');
}

function renderVendorOrdersScreen() {
  var el = document.getElementById('screen-vendor-orders');
  if (!el) return;
  if (currentOrderId) {
    renderOrderDetail(el, currentOrderId); /* From app-vendor-order-detail.js */
  } else {
    renderOrdersList(el);
  }
}

function renderOrdersList(el) {
  var ctx = requireVendorScreen();
  if (!ctx) return;
  var r = ctx.restaurant;

  var h = '<div class="dash-head">';
  h += '<button class="back-btn" onclick="showVendorDashboard()">← Dashboard</button>';
  h += '<h2>Orders</h2>';
  h += '<p>' + esc(r.name) + '</p></div>';
  h += '<div id="orders-list-body" style="padding:0 16px 24px;">';
  h += '<p style="text-align:center;color:var(--muted);padding:30px 0;">Loading orders...</p></div>';
  el.innerHTML = h;

  loadOrdersForDashboard(r.id);
}

function loadOrdersForDashboard(restaurantId) {
  SupaOrders.listForRestaurant(restaurantId, 100).then(function (orders) {
    cachedOrders = orders;
    /* If we are currently looking at the list, re-render it */
    if (document.getElementById('orders-list-body')) {
      renderOrdersListBody();
    }
  }).catch(function (err) {
    console.error('[Munch] Orders load failed:', err);
    var body = document.getElementById('orders-list-body');
    if (body) body.innerHTML = '<p style="text-align:center;padding:30px 0;color:var(--red);font-weight:600;">Could not load orders.<br><span style="font-size:12px;font-weight:400;color:var(--muted);">Please check your internet connection.</span></p>';
  });
}

function renderOrdersListBody() {
  var body = document.getElementById('orders-list-body');
  if (!body) return;

  if (!cachedOrders.length) {
    body.innerHTML = 
      '<div class="empty-state" style="padding:40px 20px; background:#fff; border:1px dashed var(--border); border-radius:16px;">' +
        '<div class="big">📋</div>' +
        '<p style="font-weight:700;color:var(--text);margin-bottom:4px;">No orders yet</p>' +
        '<p style="font-size:13px;color:var(--muted);margin:0;">When customers place an order, it will appear here.</p>' +
      '</div>';
    return;
  }

  var html = '';
  cachedOrders.forEach(function (o) {
    var items = Array.isArray(o.items) ? o.items : [];
    var itemCount = 0;
    for (var i = 0; i < items.length; i++) itemCount += Number(items[i].qty) || 0;
    
    // Format time nicely (e.g., "14:30")
    var date = new Date(o.created_at);
    var timeStr = date.toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'});
    
    // Status Badge Logic
    var statusClass = o.status || 'awaiting';
    var badgeText = statusClass === 'awaiting' ? 'New Order' : 
                   (statusClass === 'accepted' ? 'Accepted' : 
                   (statusClass === 'ready' ? 'Ready' : 'Delivered'));

    // Delivery/Pickup formatting
    var isPickup = (o.order_option || 'Delivery').toLowerCase() === 'pickup';
    var optionColor = isPickup ? 'var(--orange-dark)' : 'var(--teal)';
    var optionBg = isPickup ? 'var(--orange-soft)' : 'var(--teal-soft)';

    html += '<div class="vendor-order-card" onclick="openOrderDetail(\'' + esc(o.id) + '\')">' +
      '<div class="vendor-order-top">' +
        '<span class="vendor-order-code">#' + esc(o.order_code || '----') + '</span>' +
        '<span class="vendor-order-time">' + timeStr + '</span>' +
      '</div>' +
      '<div style="margin-bottom:8px; display:flex; justify-content:space-between; align-items:center; gap:10px;">' +
        '<span class="vendor-order-name u-truncate">' + esc(o.customer_name || 'Customer') + '</span>' +
      '</div>' +
      '<div style="display:flex; align-items:center; gap:8px; margin-bottom:12px;">' +
        '<span style="font-size:12px; font-weight:600; color:var(--muted); background:var(--surface-2); padding:4px 8px; border-radius:6px;">' +
          itemCount + ' item' + (itemCount === 1 ? '' : 's') +
        '</span>' +
        '<span style="font-size:11px; font-weight:700; color:' + optionColor + '; background:' + optionBg + '; padding:4px 8px; border-radius:6px; text-transform:uppercase; letter-spacing:0.5px;">' +
          esc(o.order_option || 'Delivery') +
        '</span>' +
      '</div>' +
      '<div class="vendor-order-bottom">' +
        '<span class="vendor-order-total">' + money(o.grand_total) + '</span>' +
        '<span class="order-status-badge ' + statusClass + '">' + badgeText + '</span>' +
      '</div>' +
    '</div>';
  });
  
  body.innerHTML = html;
}

/* ============ Realtime Notifications ============ */
function ensureOrdersRealtime() {
  if (!currentVendorRestaurant) return;
  if (!SupaRealtime || typeof SupaRealtime.startOrders !== 'function') return;
  
  SupaRealtime.startOrders(currentVendorRestaurant.id, function (newOrder) {
    if (typeof playOrderChime === 'function') playOrderChime();
    if (typeof showNewOrderBanner === 'function') showNewOrderBanner(newOrder);
    
    /* Refresh the cached orders and the UI instantly */
    loadOrdersForDashboard(currentVendorRestaurant.id);
  });
}