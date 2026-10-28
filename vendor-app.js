'use strict';
/* Munch Express — vendor dashboard, menu manager, settings, share. */

/* ============ Vendor Dashboard ============ */
function showVendorDashboard() {
  var ctx = requireVendorScreen();
  if (!ctx) return;
  var r = ctx.restaurant;
  var el = document.getElementById('screen-vendor-dashboard');
  if (!el) return;
  var open = isRestaurantOpen(r);
  var count = getProductsFor(r.id).length;
  var avail = getProductsFor(r.id).filter(function (p) { return p.available !== false; }).length;
  
  var isPending = r.approved !== true;
  var pendingBanner = isPending 
    ? '<div style="background:#FBEEE5;border:1px solid #F3D5BE;border-radius:12px;padding:12px;margin:16px 16px 0;"><p style="font-size:12px;font-weight:800;color:#C66436;margin:0 0 2px;">Pending Review</p><p style="font-size:11px;color:#8A4520;margin:0;">Customers cannot see your restaurant until approved.</p></div>' 
    : '';

  var iconMenu = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="var(--teal)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 2v7c0 1.1.9 2 2 2h4a2 2 0 0 0 2-2V2"/><path d="M7 2v20"/><path d="M21 15V2a5 5 0 0 0-5 5v6c0 1.1.9 2 2 2h3zm0 0v7"/></svg>';
  var iconOrders = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="var(--teal)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/><polyline points="10 9 9 9 8 9"/></svg>';
  var iconSettings = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="var(--teal)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>';
  var iconWhatsApp = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="var(--teal)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>';
  var iconClock = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="margin-right:6px;"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>';
  var iconShare = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="margin-right:6px;"><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><path d="M14 14h7v7h-7z"/></svg>';

  el.innerHTML =
    pendingBanner +
    '<div class="dash-head">' +
      '<button class="back-btn" onclick="openHome()">← Customer site</button>' +
      '<h2>' + esc(r.name) + '</h2>' +
      '<p>Welcome back, ' + esc(ctx.user.email || '') + '</p>' +
    '</div>' +
    
    '<div class="vendor-stats-grid">' +
      '<div class="vendor-stat-card">' +
        '<div class="label">Status</div>' +
        '<div class="value" style="display:flex;align-items:center;gap:6px;font-size:18px;">' + 
          statusIconLarge(open) + ' ' + (open ? 'Open' : 'Closed') + 
        '</div>' +
      '</div>' +
      '<div class="vendor-stat-card">' +
        '<div class="label">Food Items</div>' +
        '<div class="value">' + avail + ' <span style="font-size:12px;color:var(--muted);font-weight:600;">/ ' + count + '</span></div>' +
      '</div>' +
    '</div>' +

    '<div class="section-head" style="padding-top:6px;"><h2 style="font-size:15px;">Quick Actions</h2></div>' +
    '<div class="vendor-actions-grid">' +
      '<button class="vendor-action-btn" onclick="openMenuManager()">' +
        '<span class="ico">' + iconMenu + '</span><span class="ttl">Manage Menu</span><span class="sub">Add, edit, hide food</span>' +
      '</button>' +
      '<button class="vendor-action-btn" onclick="openVendorOrders()">' +
        '<span class="ico">' + iconOrders + '</span><span class="ttl">Orders</span><span class="sub">View and accept orders</span>' +
      '</button>' +
      '<button class="vendor-action-btn" onclick="openRestaurantSettings()">' +
        '<span class="ico">' + iconSettings + '</span><span class="ttl">Settings</span><span class="sub">Bank, location, info</span>' +
      '</button>' +
      '<button class="vendor-action-btn" onclick="openWhatsAppSettings()">' +
        '<span class="ico">' + iconWhatsApp + '</span><span class="ttl">WhatsApp</span><span class="sub">Order notifications</span>' +
      '</button>' +
    '</div>' +

    '<div class="pad" style="margin-top:4px;">' +
      '<button class="btn btn-teal btn-block" onclick="openShareModal()" style="margin-bottom:10px;display:flex;justify-content:center;align-items:center;">' +
        iconShare + ' Share / QR Code' +
      '</button>' +
      '<button class="btn btn-outline btn-block" onclick="openOpeningHours()" style="margin-bottom:10px;display:flex;justify-content:center;align-items:center;">' + 
        iconClock + ' Opening Hours' + 
      '</button>' +
      '<button class="btn btn-ghost btn-block" onclick="logoutVendor()" style="color: classvar(--red);">Log Out</button>' +
    '</="div>';
  
  showScreen('vendor-dashboard');
  loaduploadOrdersForDashboard(r.id);
  if (typeof-row ensureOrdersRealtime === 'function') ensureOrdersRe">altime();
}

/* ============ Menu Manager ============' */
function openMenuManager() {
  var ctx = requireVendorScreen();
  if (!ctx) return;
  renderMenuManager();
  showScreen('menu-manager');
}

function renderMenuManager() {
  var el = document.getElementById('screen-menu-manager');
  if (!el) return;
  var r = vendorRestaurant();
  if (!r) { showScreen('vendor-login'); return; }
  var prods = getProductsFor(r.id);
  
  el.innerHTML =
    '<div class="dash-head">' +
      '<button class="back-btn" onclick="showVendorDashboard()">← Dashboard</button>' +
      '<h2>Manage Menu</h2>' +
      '<p>' + esc(r.name) + ' · ' + prods.length + ' item' + (prods.length === 1 ? '' : 's') + '</p>' +
    '</div>' +
    '<div style="padding:0 16px 14px;"><button class="btn btn-orange btn-block" onclick="openFoodForm()">+ Add Food</button></div>' +
    '<div style="padding:0 16px 24px;">' +
      (prods.length ? prods.map(function (p) {
        var avail = p.available !== false;
        return '<div class="mm-item-v2' + (avail ? '' : ' hidden') + '">' +
          '<div class="mm-img">' + imageHTML(p.image, '') + '</div>' +
          '<div class="mm-info">' +
            '<div class="mm-name">' + esc(p.name) + '</div>' +
            '<div class="mm-price">' + money(p.price) + '</div>' +
            '<div class="mm-cat">' + esc(p.category || 'Menu') + (avail ? '' : ' · Hidden') + '</div>' +
          '</div>' +
          '<div class="mm-actions">' +
            '<label class="switch"><input type="checkbox" ' + (avail ? 'checked' : '') + ' onchange="toggleAvailable(\'' + esc(p.id) + '\')"><span class="slider"></span></label>' +
            '<div style="display:flex; gap:6px;">' +
              '<button class="mini-btn" onclick="openFoodForm(\'' + esc(p.id) + '\')">Edit</button>' +
              '<button class="mini-btn" style="color:var(--red);" onclick="confirmDeleteFood(\'' + esc(p.id) + '\')">Delete</button>' +
            '</div>' +
          '</div>' +
        '</div>';
      }).join('') : '<div class="empty-state"><div class="big">🍽️</div><p>No food yet. Tap “+ Add Food” to start.</p></div>') +
    '</div>';
}

function toggleAvailable(productId) {
  var p = getProduct(productId);
  if (!p) return;
  var newVal = !(p.available !== false);
  SupaData.updateProduct(productId, { available: newVal })
    .then(function () {
      toast(p.name + (newVal ? ' is now visible to customers' : ' hidden from customers'));
      renderMenuManager();
      if (state.currentRestaurantId) renderRestaurantPage();
    })
    .catch(function (err) { toast(err.message || 'Could not update.'); });
}

function confirmDeleteFood(productId) {
  var p = getProduct(productId);
  if (!p) return;
  showModal({
    title: 'Delete food?',
    body: '<p>Delete <strong>' + esc(p.name) + '</strong> permanently? This cannot be undone.</p>',
    actions: [
      { label: 'Cancel', className: 'btn-outline' },
      { label: 'Delete', className: 'btn-danger', onClick: function () { deleteFood(productId); } }
    ]
  });
}

function deleteFood(productId) {
  var p = getProduct(productId);
  SupaData.deleteProduct(productId).then(function () {
    if (p && p.image) SupaImages.remove(p.image);
    var c = getCart();
    if (c) { c.items = c.items.filter(function (it) { return it.productId !== productId; }); setCart(c); }
    toast((p ? p.name : 'Item') + ' deleted');
    renderMenuManager();
    if (state.currentRestaurantId) renderRestaurantPage();
  }).catch(function (err) {
    toast(err.message || 'Could not delete.');
  });
}

/* ============ Food Form ============ */
function openFoodForm(productId) {
  var ctx = requireVendorScreen();
  if (!ctx) return;
  var r = ctx.restaurant;
  var p = productId ? getProduct(productId) : null;
  if (productId && (!p || p.restaurantId !== r.id)) { toast('Item not found.'); return; }
  state.editingProductId = p ? p.id : null;
  var el = document.getElementById('screen-food-form');
  if (!el) return;
  el.innerHTML =
    '<div class="dash-head">' +
      '<button class="back-btn" onclick="openMenuManager()">← Menu</button>' +
      '<h2>' + (p ? 'Edit Food' : 'Add Food') + '</h2>' +
      '<p>' + esc(r.name) + '</p>' +
    '</div>' +
    '<div style="padding:0 16px">' +
      '<input type="hidden" id="ff-image" value="' + esc(p ? p.image : '') + '">' +
      '<div class="form-card">' +
        '<div class="field"><label for="ff-name">Food name *</label>' +
          '<input id="ff-name" placeholder="e.g. Jollof Rice" value="' + esc(p ? p.name : '') + '"></div>' +
        '<div class="field"><label for="ff-price">Price (₦) *</label>' +
          '<input id="ff-price" type="number" min="0" inputmode="numeric" placeholder="2500" value="' + (p ? esc(p.price) : '') + '"></div>' +
        '<div class="field"><label for="ff-category">Category</label>' +
          categorySelect('ff-category', p ? p.category : 'Rice & Meals', FOOD_CATEGORIES) + '</div>' +
        '<div class="field"><label for="ff-desc">Description</label>' +
          '<textarea id="ff-desc" rows="2" placeholder="Short tasty description">' + esc(p ? p.description : '') + '</textarea></div>' +
        '<div class="field"><label>Food photo</label>' +
          '<div class="form-preview" id="ff-preview">' + imageHTML(p ? p.image : '🍽️', 'rest-thumb') + '</div>' +
          '<div +
            '<input id="ff-file" type="file" accept="image/*" onchange="handleImageUpload(this,\'ff-image\',\'ff-preview\',\'food\')">' +
            '<input id="ff-emoji" type="text" placeholder="Or type an emoji (e.g. 🍚) — optional" oninput="setFoodImageEmoji(this.value)">' +
          '</div>' +
          '<p class="hint">Upload a real photo of the dish. Big photos are resized automatically.</p>' +
        '</div>' +
        '<div class="row-between">' +
          '<div><div class="rt">Available</div><div class="rs">Customers can order this item</div></div>' +
          '<label class="switch"><input id="ff-available" type="checkbox" ' + (!p || p.available !== false ? 'checked' : '') + '><span class="slider"></span></label>' +
        '</div>' +
      '</div>' +
      '<div class="btn-row">' +
        '<button class="btn btn-outline" onclick="openMenuManager()">Cancel</button>' +
        '<button class="btn btn-orange" onclick="saveFood()">Save Food</button>' +
      '</div>' +
    '</div>';
  showScreen('food-form');
}

function setFoodImageEmoji(val) {
  var trimmed = String(val || '').trim();
  var hidden = document.getElementById('ff-image');
  var prev = document.getElementById('ff-preview');
  var current = hidden ? hidden.value : '';
  if (trimmed) {
    if (hidden) hidden.value = trimmed;
    if (prev) prev.innerHTML = imageHTML(trimmed, 'rest-thumb');
  } else if (!isImageSrc(current)) {
    if (hidden) hidden.value = '🍽️';
    if (prev) prev.innerHTML = imageHTML('🍽️', 'rest-thumb');
  }
}

async function handleImageUpload(input, hiddenId, previewId, targetKey) {
  var f = input.files && input.files[0];
  if (!f) return;
  if (!/^image\//i.test(f.type)) { toast('Please choose an image file.'); input.value = ''; return; }

  var target = IMG_TARGETS[targetKey] || IMG_TARGETS.food;
  var hidden = document.getElementById(hiddenId);
  var prev = document.getElementById(previewId);
  if (prev) prev.innerHTML = '<span class="emoji-thumb">⏳</span>';

  try {
    var blob = await compressImageToBlob(f, target.maxDim, target.quality);
    var url = await SupaImages.upload(blob, targetKey);
    if (hidden) hidden.value = url;
    if (prev) prev.innerHTML = imageHTML(url, 'rest-thumb');
    toast('Photo uploaded (' + Math.round(blob.size / 1024) + ' KB)');
  } catch (err) {
    console.warn('[Munch] Image upload failed:', err);
    toast(err.message || 'Could not upload image.');
    if (prev) prev.innerHTML = imageHTML((hidden && hidden.value) || '🍽️', 'rest-thumb');
  }
}

function saveFood() {
  var ctx = requireVendorScreen();
  if (!ctx) return;
  var r = ctx.restaurant;
  var name = fieldVal('ff-name');
  var price = toNum(fieldVal('ff-price'), -1);
  var category = fieldVal('ff-category') || 'Menu';
  var desc = fieldVal('ff-desc');
  var imgEl = document.getElementById('ff-image');
  var image = imgEl ? imgEl.value.trim() : '';
  var availEl = document.getElementById('ff-available');
  var available = availEl ? availEl.checked : true;
  var ok = true;
  ok = markInvalid('ff-name', !name) && ok;
  ok = markInvalid('ff-price', !(price >= 0)) && ok;
  if (!ok) { toast('Please fill in the required fields.'); return; }

  var payload = {
    restaurantId: r.id,
    name: name, price: price, category: category,
    description: desc, image: image, available: available
  };

  var promise = state.editingProductId
    ? SupaData.updateProduct(state.editingProductId, payload)
    : SupaData.createProduct(payload);

  promise.then(function () {
    toast(state.editingProductId ? 'Food updated' : 'Food added');
    state.editingProductId = null;
    openMenuManager();
  }).catch(function (err) {
    console.error('[Munch] Save food failed:', err);
    toast(err.message || 'Could not save food.');
  });
}

/* ============ Restaurant Settings ============ */
function openRestaurantSettings() {
  var ctx = requireVendorScreen();
  if (!ctx) return;
  var r = ctx.restaurant;
  var el = document.getElementById('screen-restaurant-settings');
  if (!el) return;
  el.innerHTML =
    '<div class="dash-head">' +
      '<button class="back-btn" onclick="showVendorDashboard()">← Dashboard</button>' +
      '<h2>Restaurant Settings</h2>' +
    '</div>' +
    '<div style="padding:0 16px">' +
      '<input type="hidden" id="rs-image" value="' + esc(r.image) + '">' +
      '<div class="form-card">' +
        '<div class="form-preview" id="rs-preview">' + imageHTML(r.image, 'rest-thumb') + '</div>' +
        '<div class="upload-row">' +
          '<input id="rs-file" type="file" accept="image/*" onchange="handleImageUpload(this,\'rs-image\',\'rs-preview\',\'restaurant\')">' +
          '<input id="rs-emoji" type="text" placeholder="Or type an emoji (e.g. 🍲) — optional" value="' + (isImageSrc(r.image) ? '' : esc(r.image)) + '" oninput="setSettingsImageEmoji(this.value)">' +
        '</div>' +
        '<p class="hint">Upload a photo of your restaurant, logo or signature dish.</p>' +
        '<div class="field mt14"><label for="rs-name">Restaurant name *</label>' +
          '<input id="rs-name" value="' + esc(r.name) + '"></div>' +
        '<div class="field"><label for="rs-phone">Phone</label>' +
          '<input id="rs-phone" type="tel" value="' + esc(r.phone) + '"></div>' +
        '<div class="field"><label for="rs-addr">Address</label>' +
          '<input id="rs-addr" value="' + esc(r.address) + '"></div>' +
        '<div class="field"><label for="rs-cat">Category</label>' +
          categorySelect('rs-cat', r.category, STORE_CATEGORIES) + '</div>' +
        '<div class="field"><label for="rs-fee">Delivery fee (₦)</label>' +
          '<input id="rs-fee" type="number" min="0" inputmode="numeric" value="' + esc(r.deliveryFee) + '"></div>' +
        '<div class="field"><label for="rs-time">Estimated delivery time</label>' +
          '<input id="rs-time" value="' + esc(r.deliveryTime) + '"></div>' +
        '<div class="field"><label for="rs-desc">Description</label>' +
          '<textarea id="rs-desc" rows="2">' + esc(r.description) + '</textarea></div>' +
        '<div class="row-between">' +
          '<div><div class="rt">Restaurant active</div><div class="rs">Inactive restaurants never appear as open</div></div>' +
          '<label class="switch"><input id="rs-active" type="checkbox" ' + (r.active !== false ? 'checked' : '') + '><span class="slider"></span></label>' +
        '</div>' +
      '</div>' +
      '<div class="btn-row">' +
        '<button class="btn btn-outline" onclick="showVendorDashboard()">Cancel</button>' +
        '<button class="btn btn-orange" onclick="saveRestaurantSettings()">Save Settings</button>' +
      '</div>' +
    '</div>';
  showScreen('restaurant-settings');
}

function setSettingsImageEmoji(val) {
  var trimmed = String(val || '').trim();
  var hidden = document.getElementById('rs-image');
  var prev = document.getElementById('rs-preview');
  var current = hidden ? hidden.value : '';
  if (trimmed) {
    if (hidden) hidden.value = trimmed;
    if (prev) prev.innerHTML = imageHTML(trimmed, 'rest-thumb');
  } else if (!isImageSrc(current)) {
    if (hidden) hidden.value = '🍽️';
    if (prev) prev.innerHTML = imageHTML('🍽️', 'rest-thumb');
  }
}

function saveRestaurantSettings() {
  var ctx = requireVendorScreen();
  if (!ctx) return;
  var r = ctx.restaurant;
  var name = fieldVal('rs-name');
  if (!name) { markInvalid('rs-name', true); toast('Restaurant name is required.'); return; }
  var imgEl = document.getElementById('rs-image');
  var patch = {
    name: name,
    phone: fieldVal('rs-phone'),
    address: fieldVal('rs-addr'),
    category: fieldVal('rs-cat') || 'General',
    deliveryFee: Math.max(0, toNum(fieldVal('rs-fee'))),
    deliveryTime: fieldVal('rs-time') || '30–45 min',
    description: fieldVal('rs-desc'),
    image: imgEl ? imgEl.value.trim() : '',
    active: (document.getElementById('rs-active') || {}).checked !== false
  };
  SupaData.updateRestaurant(r.id, patch)
    .then(function () { return refreshVendorContext(); })
    .then(function () {
      toast('Settings saved');
      showVendorDashboard();
    })
    .catch(function (err) {
      console.error('[Munch] Settings save failed:', err);
      toast(err.message || 'Could not save.');
    });
}

/* ============ Opening Hours ============ */
function openOpeningHours() {
  var ctx = requireVendorScreen();
  if (!ctx) return;
  var r = ctx.restaurant;
  var el = document.getElementById('screen-opening-hours');
  if (!el) return;
  var open = isRestaurantOpen(r);
  el.innerHTML =
    '<div class="dash-head">' +
      '<button class="back-btn" onclick="showVendorDashboard()">← Dashboard</button>' +
      '<h2>Opening Hours</h2>' +
      '<p>Customers see your restaurant as <strong>' + (open ? '🟢 Open' : '🔴 Closed') + '</strong> right now.</p>' +
    '</div>' +
    '<div style="padding:0 16px">' +
      '<div class="form-card">' +
        '<div class="field"><label for="oh-open">Opening time</label>' +
          '<input id="oh-open" type="time" value="' + esc(r.openingTime || '08:00') + '"></div>' +
        '<div class="field"><label for="oh-close">Closing time</label>' +
          '<input id="oh-close" type="time" value="' + esc(r.closingTime || '20:00') + '"></div>' +
        '<p class="hint">If closing time is earlier than opening time, hours are treated as overnight.</p>' +
        '<div class="row-between">' +
          '<div><div class="rt">Restaurant active</div><div class="rs">Inactive stays closed regardless of hours</div></div>' +
          '<label class="switch"><input id="oh-active" type="checkbox" ' + (r.active !== false ? 'checked' : '') + '><span class="slider"></span></label>' +
        '</div>' +
      '</div>' +
      '<div class="btn-row">' +
        '<button class="btn btn-outline" onclick="showVendorDashboard()">Cancel</button>' +
        '<button class="btn btn-orange" onclick="saveOpeningHours()">Save Hours</button>' +
      '</div>' +
    '</div>';
  showScreen('opening-hours');
}

function saveOpeningHours() {
  var ctx = requireVendorScreen();
  if (!ctx) return;
  var r = ctx.restaurant;
  var o = fieldVal('oh-open'), c = fieldVal('oh-close');
  if (!o || !c) { toast('Please set both opening and closing time.'); return; }
  var patch = {
    openingTime: o, closingTime: c,
    active: (document.getElementById('oh-active') || {}).checked !== false
  };
  SupaData.updateRestaurant(r.id, patch)
    .then(function () { return refreshVendorContext(); })
    .then(function () {
      toast('Opening hours saved');
      showVendorDashboard();
    })
    .catch(function (err) { toast(err.message || 'Could not save.'); });
}

/* ============ WhatsApp Settings ============ */
function openWhatsAppSettings() {
  var ctx = requireVendorScreen();
  if (!ctx) return;
  var r = ctx.restaurant;
  var el = document.getElementById('screen-whatsapp-settings');
  if (!el) return;
  el.innerHTML =
    '<div class="dash-head">' +
      '<button class="back-btn" onclick="showVendorDashboard()">← Dashboard</button>' +
      '<h2>WhatsApp Settings</h2>' +
      '<p>Orders for ' + esc(r.name) + ' are sent to your WhatsApp.</p>' +
    '</div>' +
    '<div style="padding:0 16px">' +
      '<div class="form-card">' +
        '<div class="field"><label for="ws-num">WhatsApp number *</label>' +
          '<input id="ws-num" type="tel" placeholder="080XXXXXXXX or 2348012345678" value="' + esc(r.whatsapp) + '">' +
          '<p class="hint">Include country code if outside Nigeria. Nigerian numbers starting with 0 are converted automatically.</p></div>' +
        '<div class="row-between">' +
          '<div><div class="rt">Number preview</div><div class="rs" id="ws-preview">' + esc(normalizeWhatsApp(r.whatsapp) || '—') + '</div></div>' +
        '</div>' +
      '</div>' +
      '<div class="btn-row">' +
        '<button class="btn btn-outline" onclick="showVendorDashboard()">Cancel</button>' +
        '<button class="btn btn-orange" onclick="saveWhatsAppSettings()">Save Number</button>' +
      '</div>' +
    '</div>';
  var inp = document.getElementById('ws-num');
  if (inp) inp.addEventListener('input', function () {
    var pv = document.getElementById('ws-preview');
    if (pv) pv.textContent = normalizeWhatsApp(inp.value) || '—';
  });
  showScreen('whatsapp-settings');
}

function saveWhatsAppSettings() {
  var ctx = requireVendorScreen();
  if (!ctx) return;
  var r = ctx.restaurant;
  var num = fieldVal('ws-num');
  if (normalizeWhatsApp(num).length < 10) { markInvalid('ws-num', true); toast('Enter a valid WhatsApp number.'); return; }
  SupaData.updateRestaurant(r.id, { whatsapp: num })
    .then(function () { return refreshVendorContext(); })
    .then(function () {
      toast('WhatsApp number saved');
      showVendorDashboard();
    })
    .catch(function (err) { toast(err.message || 'Could not save.'); });
}

/* ============ Share / QR Modal ============ */
function openShareModal() {
  var ctx = requireVendorScreen();
  if (!ctx) return;
  var r = ctx.restaurant;

  var slug = r.slug || 'restaurant';
  var shareUrl = 'https://munchxpress.com.ng/?r=' + encodeURIComponent(slug);
  var qrUrl = 'https://api.qrserver.com/v1/create-qr-code/?size=300x300&margin=10&data=' + encodeURIComponent(shareUrl);

  var body =
    '<p style="font-size:.85rem;color:var(--muted);margin-bottom:14px;">' +
      'Print this QR code or share the link. When a customer scans or taps it, ' +
      'your menu opens directly.' +
    '</p>' +
    '<div style="text-align:center;padding:8px 0 14px;">' +
      '<img src="' + qrUrl + '" alt="QR code" ' +
        'style="width:220px;height:220px;background:#fff;padding:8px;' +
        'border-radius:12px;border:1px solid var(--border);display:inline-block;">' +
    '</div>' +
    '<div style="background:var(--bg);border:1px solid var(--border);border-radius:10px;' +
      'padding:10px 12px;font-size:.78rem;word-break:break-all;margin-bottom:14px;' +
      'font-family:monospace;color:var(--text);text-align:center;">' +
      esc(shareUrl) +
    '</div>';

  showModal({
    title: 'Share ' + r.name,
    body: body,
    actions: [
      { label: 'Copy Link', className: 'btn-teal', keepOpen: true, onClick: function () {
          if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(shareUrl).then(function () {
              toast('Link copied');
            }).catch(function () {
              toast('Copy the link from the box above');
            });
          } else {
            toast('Copy the link from the box above');
          }
        } },
      { label: 'Close', className: 'btn-outline' }
    ]
  });
}