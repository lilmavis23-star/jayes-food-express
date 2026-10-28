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
    if (body) body.innerHTML = '<p style="text-align:center;padding:30px 0;color:var(--muted);">Could not load orders. Pull down to refresh.</p>';
  });
}

function renderOrdersListBody() {
  var body = document.getElementById('orders-list-body');
  if (!body) return;

  if (!cachedOrders.length) {
    body.innerHTML = '<div class="empty-state" style="padding:40px 20px; background:#fff; border:1px dashed var(--border); border-radius:16px;"><div class="big">📋</div><p>No orders yet.</p><p class="mt8" style="font-size:.82rem;color:var(--muted);">When customers order, they will appear here.</p></div>';
    return;
  }

  var html = '';
  cachedOrders.forEach(function (o) {
    var items = Array.isArray(o.items) ? o.items : [];
    var itemCount = 0;
    for (var i = 0; i < items.length; i++) itemCount += Number(items[i].qty) || 0;
    
    var date = new Date(o.created_at);
    var timeStr = date.toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'});
    
    var statusClass = o.status || 'awaiting';
    var badgeText = statusClass === 'awaiting' ? 'Awaiting Payment' : 
                   (statusClass === 'accepted' ? 'Accepted' : 
                   (statusClass === 'ready' ? 'Ready' : 'Delivered'));

    html += '<div class="vendor-order-card" onclick="openOrderDetail(\'' + esc(o.id) + '\')">' +
      '<div class="vendor-order-top">' +
        '<span class="vendor-order-code">' + esc(o.order_code || '----') + '</span>' +
        '<span class="vendor-order-time">' + timeStr + '</span>' +
      '</div>' +
      '<div style="margin-bottom:6px;">' +
        '<span class="vendor-order-name">' + esc(o.customer_name || 'Customer') + '</span>' +
      '</div>' +
      '<div style="font-size:12px; color:var(--muted);">' +
        itemCount + ' item' + (itemCount === 1 ? '' : 's') + ' · ' + esc(o.order_option || 'Delivery') +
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