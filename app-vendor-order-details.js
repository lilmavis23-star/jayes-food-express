'use strict';
/* Munch Express — vendor order detail view. */

function openOrderDetail(orderId) {
  currentOrderId = orderId;
  renderVendorOrdersScreen();
  showScreen('vendor-orders');
}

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
    .then(function (o) { renderOrderDetailBody(o); })
    .catch(function (err) {
      console.error('[Munch] Order load failed:', err);
      var body = document.getElementById('order-detail-body');
      if (body) body.innerHTML = '<p style="text-align:center;padding:30px 0;color:var(--red);font-weight:600;">Could not load order.</p>';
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
    { key: 'searching_rider', label: 'Finding Rider' },
    { key: 'rider_assigned', label: 'Rider Assigned' },
    { key: 'picked_up', label: 'Picked Up' },
    { key: 'delivered', label: 'Delivered' }
  ];
  
  // If it's pickup, we skip the rider steps
  if (!isDel) {
    steps = [
      { key: 'awaiting', label: 'Placed' },
      { key: 'accepted', label: 'Accepted' },
      { key: 'ready', label: 'Ready' },
      { key: 'delivered', label: 'Picked Up' }
    ];
  }

  var currentIndex = steps.findIndex(function(s) { return s.key === status; });
  if (currentIndex === -1) currentIndex = 0;

  var stepperHTML = '<div class="status-stepper" style="overflow-x:auto; padding-bottom:8px;">';
  steps.forEach(function(step, i) {
    var dotClass = i < currentIndex ? 'done' : (i === currentIndex ? 'active' : '');
    var icon = i < currentIndex ? '\u2713' : (i === currentIndex ? '\u2022' : '');
    stepperHTML += '<div style="flex:1;min-width:60px;display:flex;flex-direction:column;align-items:center;z-index:2;">' +
      '<div class="step-dot ' + dotClass + '">' + icon + '</div>' +
      '<div class="step-label" style="font-size:10px;' + (i === currentIndex ? 'color:var(--orange);font-weight:800;' : '') + '">' + step.label + '</div>' +
    '</div>';
  });
  stepperHTML += '</div>';

  /* --- 2. Header & Customer Info --- */
  var html = '<div class="form-card">' +
    '<div style="display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:16px;">' +
      '<div><p style="font-size:11px;color:var(--muted);font-weight:700;text-transform:uppercase;margin-bottom:2px;">Order Code</p>' +
        '<p style="font-family:monospace;font-size:22px;font-weight:900;color:var(--teal);margin:0;">' + esc(o.order_code || '----') + '</p>' +
      '</div>' +
      '<div style="text-align:right;"><p style="font-size:11px;color:var(--muted);font-weight:700;text-transform:uppercase;margin-bottom:2px;">Time</p>' +
        '<p style="font-size:13px;font-weight:700;color:var(--text);margin:0;">' + new Date(o.created_at).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'}) + '</p>' +
      '</div>' +
    '</div>' +
    stepperHTML +
  '</div>';

  html += '<div class="form-card">' +
    '<h3>Customer Details</h3>' +
    '<div class="row-between"><span class="rs">Name</span><span class="rt">' + esc(o.customer_name || '-') + '</span></div>' +
    '<div class="row-between"><span class="rs">Phone</span><span class="rt"><a href="tel:' + esc(o.customer_phone || '') + '" style="color:var(--teal);text-decoration:none;">' + esc(o.customer_phone || '-') + '</a></span></div>' +
    (isDel ? '<div class="row-between"><span class="rs">Location</span><span class="rt" style="text-align:right;max-width:60%;">' + esc(o.delivery_location || '-') + '</span></div>' : '') +
  '</div>';

  /* --- 3. Receipt --- */
  html += '<div class="form-card">' +
    '<h3>Payment Receipt</h3>';
  if (o.receipt_url) {
    html += '<p style="font-size:12px;color:var(--muted);margin-bottom:10px;">Tap the image to view full size. Confirm the amount matches before accepting.</p>';
    html += '<div id="receipt-slot-' + esc(o.id) + '" style="border:1px solid var(--border);border-radius:12px;overflow:hidden;height:200px;background:var(--bg);display:flex;align-items:center;justify-content:center;cursor:zoom-in;">' +
      '<p style="font-size:12px;color:var(--muted);">Loading receipt...</p></div>';
  } else {
    html += '<p style="font-size:13px;color:var(--muted);background:var(--red-bg);padding:10px;border-radius:8px;">No receipt uploaded. Contact customer before proceeding.</p>';
  }
  html += '</div>';

  /* --- 4. Items --- */
  html += '<div class="form-card"><h3>Order Items</h3>';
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
  html += '<div class="row-between" style="border-top:1px dashed var(--border);padding-top:12px;margin-top:8px;">' +
    '<span class="rt" style="font-weight:900;font-size:16px;">Total</span>' +
    '<span class="rt" style="color:var(--teal);font-weight:900;font-size:18px;">' + money(gTot) + '</span></div>';
  html += '</div>';

  body.innerHTML = html;

  /* --- 5. Sticky Footer Actions (Logic flow) --- */
  var actionHTML = '';
  
  if (status === 'awaiting') {
    actionHTML = '<button class="btn btn-teal btn-block" onclick="updateOrderStatus(\'' + esc(o.id) + '\',\'accepted\')" style="height:52px;font-size:16px;">Accept Order</button>';
  } 
  else if (status === 'accepted') {
    actionHTML = '<button class="btn btn-orange btn-block" onclick="updateOrderStatus(\'' + esc(o.id) + '\',\'ready\')" style="height:52px;font-size:16px;">Mark as Ready</button>';
  } 
  else if (status === 'ready') {
    if (isDel) {
      // DELIVERY: Needs a rider
      actionHTML = '<button class="btn btn-orange btn-block" onclick="updateOrderStatus(\'' + esc(o.id) + '\',\'searching_rider\')" style="height:52px;font-size:16px;background:#3B82F6;">Send to Riders</button>';
    } else {
      // PICKUP: Customer is coming to get it
      actionHTML = '<button class="btn btn-block" onclick="updateOrderStatus(\'' + o.id + '\',\'delivered\')" style="height:52px;font-size:16px;background:#3E8B5F;color:#fff;">Mark as Picked Up</button>';
    }
  } 
  else if (status === 'searching_rider') {
    actionHTML = '<div style="text-align:center;padding:14px;background:var(--orange-soft);border-radius:12px;color:var(--orange-dark);font-weight:800;font-size:16px;display:flex;align-items:center;justify-content:center;gap:8px;animation:pulse 2s infinite;">' +
      'Looking for a rider...' +
      '</div>';
  }
  else if (status === 'rider_assigned') {
    actionHTML = '<div style="text-align:center;padding:14px;background:#E5F0ED;border-radius:12px;color:var(--teal);font-weight:800;font-size:16px;">Rider is on the way to pick up</div>';
  }
  else if (status === 'picked_up') {
    actionHTML = '<div style="text-align:center;padding:14px;background:#E5F0ED;border-radius:12px;color:var(--teal);font-weight:800;font-size:16px;">Rider has picked up the food</div>';
  }
  else if (status === 'delivered') {
    actionHTML = '<div style="text-align:center;padding:14px;background:var(--green-bg);border-radius:12px;color:#3E8B5F;font-weight:800;font-size:16px;display:flex;align-items:center;justify-content:center;gap:8px;">' +
      '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6L9 17l-5-5"/></svg>' +
      'Order Completed</div>';
  }

  footer.innerHTML = actionHTML;
  footer.style.display = actionHTML ? 'block' : 'none';

  /* --- 6. Load Receipt Image --- */
  if (o.receipt_url) {
    SupaImages.getReceiptUrl(o.receipt_url).then(function (url) {
      var slot = document.getElementById('receipt-slot-' + o.id);
      if (!slot) return;
      if (!url) {
        slot.innerHTML = '<p style="font-size:13px;color:var(--red);">Could not load receipt.</p>';
        slot.style.cursor = 'default';
        return;
      }
      
      // Make the receipt clickable to open the full-screen lightbox
      slot.onclick = function() { 
        if (typeof openImageLightbox === 'function') {
          openImageLightbox(url); 
        } else {
          window.open(url, '_blank');
        }
      };
      slot.innerHTML = '<img src="' + url + '" style="width:100%;height:100%;object-fit:contain;" alt="Receipt">';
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
  if (btn) { 
    btn.disabled = true; 
    btn.innerHTML = 'Updating...'; 
  }

  SupaOrders.updateStatus(orderId, status)
    .then(function () {
      var msg = 'Updated';
      if (status === 'searching_rider') msg = 'Order sent to riders!';
      if (status === 'delivered') msg = 'Order completed';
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