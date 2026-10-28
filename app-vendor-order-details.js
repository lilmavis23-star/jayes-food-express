'use strict';
/* Munch Express — vendor order detail view. */

function renderOrderDetail(el, orderId) {
  el.innerHTML =
    '<div class="dash-head">' +
      '<button class="back-btn" onclick="backToOrdersList()">\u2190 Orders</button>' +
      '<h2>Order Detail</h2>' +
    '</div>' +
    '<div id="order-detail-body" class="vendor-order-screen" style="padding:0 16px;">' +
      '<p style="text-align:center;padding:30px 0;color:var(--muted);">Loading...</p>' +
    '</div>' +
    '<div id="order-detail-footer" class="sticky-vendor-footer" style="display:none;"></div>';

  SupaOrders.getById(orderId)
    .then(function (o) {
      renderOrderDetailBody(o);
    })
    .catch(function (err) {
      console.error('[Munch] Order load failed:', err);
      var body = document.getElementById('order-detail-body');
      if (body) body.innerHTML = '<p style="text-align:center;padding:30px 0;color:var(--muted);">Could not load order.</p>';
    });
}

function renderOrderDetailBody(o) {
  var body = document.getElementById('order-detail-body');
  var footer = document.getElementById('order-detail-footer');
  if (!body || !footer) return;

  if (!o) {
    body.innerHTML = '<p style="text-align:center;padding:30px 0;color:var(--muted);">Order not found.</p>';
    footer.style.display = 'none';
    return;
  }

  var status = o.status || 'awaiting';
  var items = Array.isArray(o.items) ? o.items : [];
  var isDel = o.order_option === 'Delivery';

  /* --- 1. Status Stepper --- */
  var steps = [
    { key: 'awaiting', label: 'Placed' },
    { key: 'accepted', label: 'Accepted' },
    { key: 'ready', label: 'Ready' },
    { key: 'delivered', label: 'Delivered' }
  ];
  var currentIndex = steps.findIndex(function(s) { return s.key === status; });
  if (currentIndex === -1) currentIndex = 0;

  var stepperHTML = '<div class="status-stepper">';
  steps.forEach(function(step, i) {
    var dotClass = i < currentIndex ? 'done' : (i === currentIndex ? 'active' : '');
    var icon = i < currentIndex ? '\u2713' : (i === currentIndex ? '\u2022' : '');
    stepperHTML += '<div style="flex:1;display:flex;flex-direction:column;align-items:center;">' +
      '<div class="step-dot ' + dotClass + '">' + icon + '</div>' +
      '<div class="step-label">' + step.label + '</div>' +
    '</div>';
  });
  stepperHTML += '</div>';

  /* --- 2. Order Summary Card --- */
  var html = '<div class="form-card">' +
    '<div style="display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:10px;">' +
      '<div><p style="font-size:11px;color:var(--muted);font-weight:700;text-transform:uppercase;margin-bottom:2px;">Order Code</p>' +
        '<p style="font-family:monospace;font-size:20px;font-weight:900;color:var(--teal);margin:0;">' + esc(o.order_code || '----') + '</p>' +
      '</div>' +
      '<div style="text-align:right;"><p style="font-size:11px;color:var(--muted);font-weight:700;text-transform:uppercase;margin-bottom:2px;">Time</p>' +
        '<p style="font-size:13px;font-weight:700;color:var(--text);margin:0;">' + new Date(o.created_at).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'}) + '</p>' +
      '</div>' +
    '</div>' +
    stepperHTML +
  '</div>';

  /* --- 3. Customer Details --- */
  html += '<div class="form-card">' +
    '<h3>Customer</h3>' +
    '<div class="row-between"><span class="rs">Name</span><span class="rt">' + esc(o.customer_name || '-') + '</span></div>' +
    '<div class="row-between"><span class="rs">Phone</span><span class="rt"><a href="tel:' + esc(o.customer_phone || '') + '" style="color:var(--teal);text-decoration:none;">' + esc(o.customer_phone || '-') + '</a></span></div>' +
    '<div class="row-between"><span class="rs">Option</span><span class="rt">' + esc(o.order_option || 'Delivery') + '</span></div>' +
    (isDel ? '<div class="row-between"><span class="rs">Location</span><span class="rt" style="text-align:right;max-width:60%;">' + esc(o.delivery_location || '-') + '</span></div>' : '') +
    (o.instructions ? '<div class="row-between"><span class="rs">Note</span><span class="rt" style="text-align:right;max-width:60%;font-style:italic;">"' + esc(o.instructions) + '"</span></div>' : '') +
  '</div>';

  /* --- 4. Receipt --- */
  html += '<div class="form-card">' +
    '<h3>Payment Receipt</h3>';
  if (o.receipt_url) {
    html += '<p style="font-size:12px;color:var(--muted);margin-bottom:10px;">Tap to view full size. Confirm the amount matches before accepting.</p>';
    html += '<div id="receipt-slot-' + esc(o.id) + '" style="border:1px solid var(--border);border-radius:10px;overflow:hidden;height:200px;background:var(--bg);display:flex;align-items:center;justify-content:center;">' +
      '<p style="font-size:12px;color:var(--muted);">Loading receipt...</p></div>';
  } else {
    html += '<p style="font-size:13px;color:var(--muted);">No receipt uploaded.</p>';
  }
  html += '</div>';

  /* --- 5. Items --- */
  html += '<div class="form-card">' +
    '<h3>Items</h3>';
  items.forEach(function (i) {
    html += '<div class="row-between"><span class="rt">' + esc(i.name || 'Item') + ' × ' + (i.qty || 1) + '</span>' +
      '<span class="rt">' + money(i.line || 0) + '</span></div>';
  });
  
  var dFee = Number(o.delivery_fee) || 0;
  var fTot = Number(o.food_total) || 0;
  var gTot = Number(o.grand_total) || 0;
  var pack = gTot - fTot - dFee;

  html += '<div class="row-between mt8"><span class="rs">Food Total</span><span class="rt">' + money(fTot) + '</span></div>';
  html += '<div class="row-between"><span class="rs">Delivery</span><span class="rt">' + money(dFee) + '</span></div>';
  if (pack > 0) html += '<div class="row-between"><span class="rs">Disposable Pack</span><span class="rt">' + money(pack) + '</span></div>';
  html += '<div class="row-between" style="border-top:1px dashed var(--border);padding-top:10px;margin-top:6px;">' +
    '<span class="rt" style="font-weight:800;font-size:16px;">Total</span>' +
    '<span class="rt" style="color:var(--teal);font-weight:900;font-size:18px;">' + money(gTot) + '</span></div>';
  html += '</div>';

  body.innerHTML = html;

  /* --- 6. Sticky Footer Actions --- */
  var actionHTML = '';
  if (status === 'awaiting') {
    actionHTML = '<button class="btn btn-orange btn-block" onclick="updateOrderStatus(\'' + esc(o.id) + '\',\'accepted\')" style="height:50px;font-size:16px;">Accept Order</button>';
  } else if (status === 'accepted') {
    actionHTML = '<button class="btn btn-teal btn-block" onclick="updateOrderStatus(\'' + esc(o.id) + '\',\'ready\')" style="height:50px;font-size:16px;">Mark as Ready for Pickup</button>';
  } else if (status === 'ready') {
    actionHTML = '<button class="btn btn-orange btn-block" onclick="updateOrderStatus(\'' + o.id + '\',\'delivered\')" style="height:50px;font-size:16px;background:#3E8B5F;">Mark as Delivered</button>';
  } else if (status === 'delivered') {
    actionHTML = '<div style="text-align:center;padding:10px;background:var(--green-bg);border-radius:12px;color:#3E8B5F;font-weight:800;">Order Delivered \u2713</div>';
  }

  footer.innerHTML = actionHTML;
  footer.style.display = actionHTML ? 'block' : 'none';

  /* --- 7. Load Receipt Image --- */
  if (o.receipt_url) {
    SupaImages.getReceiptUrl(o.receipt_url).then(function (url) {
      var slot = document.getElementById('receipt-slot-' + o.id);
      if (!slot) return;
      if (!url) {
        slot.innerHTML = '<p style="font-size:13px;color:var(--muted);">Could not load receipt.</p>';
        return;
      }
      slot.innerHTML = '<a href="' + url + '" target="_blank" rel="noopener" style="width:100%;height:100%;display:block;">' +
        '<img src="' + url + '" style="width:100%;height:100%;object-fit:contain;" alt="Receipt"></a>';
    });
  }
}

function backToOrdersList() {
  currentOrderId = null;
  var footer = document.getElementById('order-detail-footer');
  if (footer) footer.style.display = 'none';
  renderVendorOrdersScreen();
}

function updateOrderStatus(orderId, status) {
  var btn = document.querySelector('.sticky-vendor-footer .btn');
  if (btn) { btn.disabled = true; btn.textContent = 'Updating...'; }

  SupaOrders.updateStatus(orderId, status)
    .then(function () {
      var msg = 'Updated';
      if (status === 'accepted')  msg = 'Order accepted';
      if (status === 'ready')     msg = 'Marked as ready';
      if (status === 'delivered') msg = 'Marked as delivered';
      toast(msg);
      cachedOrders = cachedOrders.map(function (x) {
        if (x.id === orderId) return Object.assign({}, x, { status: status });
        return x;
      });
      return SupaOrders.getById(orderId);
    })
    .then(function (o) { renderOrderDetailBody(o); })
    .catch(function (err) {
      console.error('[Munch] Status update failed:', err);
      toast(err.message || 'Could not update order.');
      if (btn) { btn.disabled = false; btn.textContent = 'Retry'; }
    });
}