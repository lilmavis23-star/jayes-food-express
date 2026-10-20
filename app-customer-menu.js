'use strict';
/* Munch Express — customer UI part 2: restaurant page, menu, map, overlays. */

/* ============ Restaurant Menu Page ============ */
function openRestaurantPage(id) {
  var r = getRestaurant(id);
  if (!r) { toast('Restaurant not found.'); return; }
  if (!isRestaurantOpen(r)) { toast(r.name + ' is currently closed.'); return; }
  state.currentRestaurantId = id;
  _menuCategory = 'All';
  renderRestaurantPage();
  showScreen('restaurant-page');
  try {
    var url = new URL(window.location.href);
    url.searchParams.set('r', r.slug || id);
    window.history.replaceState({}, '', url.toString());
  } catch (e) {}
}

function toggleRestaurantInfo() {
  var panel = document.getElementById('restaurant-info-panel');
  if (!panel) return;
  var isHidden = panel.style.display === 'none';
  panel.style.display = isHidden ? 'block' : 'none';
  
  if (isHidden && _miniMap) {
    setTimeout(function() { _miniMap.invalidateSize(); }, 150);
  }
}

function initRestaurantMiniMap(lat, lng) {
  var el = document.getElementById('rest-mini-map');
  if (!el) return;
  try {
    if (_miniMap) { _miniMap.remove(); _miniMap = null; }
    _miniMap = L.map(el, {
      center: [lat, lng],
      zoom: 15,
      zoomControl: false,
      dragging: false,
      scrollWheelZoom: false,
      doubleClickZoom: false,
      touchZoom: false,
      keyboard: false,
      attributionControl: false,
      tap: false
    });
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19 }).addTo(_miniMap);
    L.marker([lat, lng]).addTo(_miniMap);
    setTimeout(function () { if(_miniMap) _miniMap.invalidateSize(); }, 200);
  } catch (e) {
    console.warn('[Munch] Mini map failed:', e);
  }
}

function renderRestaurantPage() {
  var el = document.getElementById('screen-restaurant-page');
  if (!el) return;
  var r = getRestaurant(state.currentRestaurantId);
  if (!r) { showScreen('customer-app'); return; }
  var open = isRestaurantOpen(r);
  var prods = getProductsFor(r.id);

  var groups = [], map = {};
  prods.forEach(function (p) {
    var cat = p.category || 'Menu';
    if (!map[cat]) { map[cat] = []; groups.push(cat); }
    map[cat].push(p);
  });

  var menuHTML = groups.length ? groups.map(function (cat) {
    return '<div class="menu-group" data-category="' + esc(cat) + '"><h3>' + esc(cat) + '</h3>' + map[cat].map(function (p) {
      var canOrder = open && p.available !== false;
      var qty = cartQty(p.id);
      var control;
      if (!canOrder) {
        control = '<span class="unavail-tag">Unavailable</span>';
      } else if (qty > 0) {
        control = '<div class="stepper"><button onclick="changeQty(\'' + esc(p.id) + '\',-1)">\u2212</button><span class="qty">' + qty + '</span><button onclick="addToCart(\'' + esc(p.id) + '\')">+</button></div>';
      } else {
        control = '<button class="add-btn" onclick="addToCart(\'' + esc(p.id) + '\')">+</button>';
      }
      var blob = ((p.name || '') + ' ' + (p.description || '') + ' ' + (p.category || '')).toLowerCase();
      return '<div class="menu-item' + (p.available === false ? ' unavailable' : '') + '" data-product-id="' + esc(p.id) + '" data-search="' + esc(blob) + '">' +
        imageHTML(p.image, 'rest-thumb') +
        '<div class="mi-info"><h4>' + esc(p.name) + '</h4>' +
          (p.description ? '<p class="desc">' + esc(p.description) + '</p>' : '') +
          '<p class="price">' + money(p.price) + '</p></div>' +
        '<div class="mi-right">' + control + '</div>' +
      '</div>';
    }).join('') + '</div>';
  }).join('') : '<div class="empty-state"><div class="big">\ud83c\udf7d\ufe0f</div><p>Menu coming soon.</p></div>';

  var chatHTML = '';
  var waNum = normalizeWhatsApp(r.whatsapp);
  if (waNum) {
    var waMsg = 'Hi ' + r.name + ' \ud83d\udc4b I saw your restaurant on Munch Express. I have a question before I order:';
    chatHTML = '<div style="padding:12px 16px 0;">' +
      '<a href="https://wa.me/' + waNum + '?text=' + encodeURIComponent(waMsg) + '" target="_blank" rel="noopener" ' +
      'style="display:flex;align-items:center;justify-content:center;gap:10px;background:#25D366;color:#fff;' +
      'text-decoration:none;padding:13px 18px;border-radius:12px;font-weight:700;font-size:14px;font-family:inherit;">' +
        '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
          '<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>' +
        '</svg>' +
        'Chat with ' + esc(r.name) +
      '</a>' +
    '</div>';
  }

  var locationHTML = '';
  if (r.address || (r.lat && r.lng)) {
    locationHTML = '<div style="padding:12px 16px 0;">';
    locationHTML += '<div style="background:#fff;border:1px solid var(--border);border-radius:14px;padding:14px;">';
    locationHTML += '<p style="font-size:11px;font-weight:800;color:var(--muted);text-transform:uppercase;letter-spacing:.05em;margin:0 0 10px;">Location</p>';
    if (r.address) {
      locationHTML += '<div style="display:flex;gap:8px;margin-bottom:10px;">';
      locationHTML += '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="var(--teal)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="flex:none;margin-top:2px;">' +
        '<path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/>' +
        '<circle cx="12" cy="10" r="3"/></svg>';
      locationHTML += '<p style="font-size:14px;color:var(--text);margin:0;line-height:1.4;font-weight:600;">' +
        esc(r.address) + (r.city ? ', ' + esc(r.city) : '') + '</p>';
      locationHTML += '</div>';
    }
    if (r.lat && r.lng) {
      locationHTML += '<div id="rest-mini-map" style="width:100%;height:160px;border-radius:10px;overflow:hidden;border:1px solid var(--border);margin-bottom:10px;background:#EFEDEA;"></div>';
      var gmapUrl = 'https://maps.google.com/maps?q=' + r.lat + ',' + r.lng;
      locationHTML += '<a href="' + gmapUrl + '" target="_blank" rel="noopener" style="display:block;text-align:center;background:var(--teal-soft);color:var(--teal);text-decoration:none;padding:11px;border-radius:10px;font-size:13px;font-weight:800;font-family:inherit;">Open in Google Maps</a>';
    }
    locationHTML += '</div>';
    locationHTML += '</div>';
  }

  var searchHTML = '';
  if (prods.length) {
    var chipsHTML = '';
    if (groups.length > 1) {
      var allCats = ['All'].concat(groups);
      chipsHTML = '<div class="filter-chips" id="menu-category-chips" style="margin:0 -16px 8px;padding:0 16px;">';
      for (var ci = 0; ci < allCats.length; ci++) {
        var cc = allCats[ci];
        var act = (_menuCategory === cc) ? ' active' : '';
        chipsHTML += '<button class="chip' + act + '" data-cat="' + esc(cc) + '" onclick="setMenuCategory(this.dataset.cat)">' + categoryIcon(cc) + '<span>' + esc(cc) + '</span></button>';
      }
      chipsHTML += '</div>';
    }
    searchHTML =
      '<div class="menu-search">' +
        chipsHTML +
        '<input type="search" id="menu-search-input" placeholder="Search this menu\u2026" oninput="filterRestaurantMenu(this.value)">' +
      '</div>';
  }

  el.innerHTML =
    '<div class="rest-hero">' +
      '<button class="back-btn" onclick="openHome()">\u2190 Restaurants</button>' +
      '<div class="rest-hero-main">' + imageHTML(r.image, 'rest-thumb') +
        '<div style="flex:1;min-width:0;"><h2>' + esc(r.name) + '</h2>' +
          '<p class="muted"><span class="star">\u2605</span> ' + toNum(r.rating).toFixed(1) + ' \u00b7 ' + esc(r.category) + '</p>' +
          '<p class="muted">\ud83d\udd52 ' + esc(r.deliveryTime || '30\u201345 min') + ' \u00b7 Delivery ' + money(r.deliveryFee) + '</p>' +
          statusPill(open) +
        '</div>' +
        '<button onclick="toggleRestaurantInfo()" style="flex:none; width:38px; height:38px; border-radius:12px; background:var(--orange-soft); border:none; display:flex; align-items:center; justify-content:center; color:var(--orange-dark); cursor:pointer; margin-left:8px;">' +
          '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><path d="M12 16v-4"/><path d="M12 8h.01"/></svg>' +
        '</button>' +
      '</div>' +
      (r.description ? '<p class="desc">"' + esc(r.description) + '"</p>' : '') +
      (open ? '' : '<div class="closed-banner">This restaurant is closed and cannot take orders right now.</div>') +
    '</div>' +
    '<div id="restaurant-info-panel" style="display:none; border-bottom:1px solid var(--border);">' + chatHTML + locationHTML + '</div>' +
    searchHTML +
    menuHTML +
    '<div id="menu-no-results" class="empty-state" style="display:none;margin:12px 16px;">' +
      '<div class="big">\ud83d\udd0d</div>' +
      '<p>No dishes match your search.</p>' +
    '</div>' +
    '<div style="padding:10px 16px">' +
      '<button class="btn btn-teal btn-block" onclick="openCart()">View Cart \ud83d\uded2</button>' +
    '</div>';

  if (r.lat && r.lng && typeof L !== 'undefined') {
    setTimeout(function () { initRestaurantMiniMap(r.lat, r.lng); }, 120);
  }
}

function setMenuCategory(cat) {
  _menuCategory = cat || 'All';
  var chips = document.querySelectorAll('#menu-category-chips .chip');
  for (var i = 0; i < chips.length; i++) {
    var c = chips[i];
    c.classList.toggle('active', c.getAttribute('data-cat') === _menuCategory);
  }
  applyMenuFilters();
}

function filterRestaurantMenu(value) {
  applyMenuFilters();
}

function applyMenuFilters() {
  var q = '';
  var si = document.getElementById('menu-search-input');
  if (si) q = String(si.value || '').trim().toLowerCase();

  var groups = document.querySelectorAll('#screen-restaurant-page .menu-group');
  var totalVisible = 0;

  for (var i = 0; i < groups.length; i++) {
    var g = groups[i];
    var gcat = g.getAttribute('data-category') || '';
    var matchCat = (_menuCategory === 'All' || gcat === _menuCategory);

    var items = g.querySelectorAll('.menu-item');
    var visibleInGroup = 0;
    for (var j = 0; j < items.length; j++) {
      var it = items[j];
      var hay = it.getAttribute('data-search') || '';
      var matchSearch = !q || hay.indexOf(q) !== -1;
      var visible = matchCat && matchSearch;
      it.classList.toggle('filtered-out', !visible);
      if (visible) visibleInGroup++;
    }
    g.classList.toggle('filtered-out', visibleInGroup === 0);
    totalVisible += visibleInGroup;
  }

  var noRes = document.getElementById('menu-no-results');
  if (noRes) noRes.style.display = (totalVisible === 0) ? 'block' : 'none';
}

/* ============ Cart Overlay ============ */
function openCart() {
  renderCart();
  document.getElementById('cart-overlay').classList.add('open');
  document.body.style.overflow = 'hidden';
}

function closeCart() {
  document.getElementById('cart-overlay').classList.remove('open');
  document.body.style.overflow = '';
}

function renderCart() {
  var el = document.getElementById('cart-body');
  if (!el) return;
  var data = cartLines();
  if (!data.cart || !data.lines.length) {
    el.innerHTML = '<div class="empty-state"><div class="big">\ud83d\uded2</div><p>Your cart is empty.</p><p class="mt8"><button class="btn btn-orange" onclick="closeCart();openRestaurantList()">Browse Restaurants</button></p></div>';
    return;
  }
  var r = data.restaurant;
  var linesHTML = data.lines.map(function (l) {
    return '<div class="cart-line">' +
      '<div class="cl-info"><h4>' + esc(l.product.name) + '</h4><p class="unit">' + money(l.price) + ' each</p></div>' +
      '<div class="stepper"><button onclick="changeQty(\'' + esc(l.product.id) + '\',-1)">\u2212</button><span class="qty">' + l.qty + '</span><button onclick="changeQty(\'' + esc(l.product.id) + '\',1)">+</button></div>' +
      '<div class="cl-side"><span class="lt">' + money(l.line) + '</span><button class="remove-btn" onclick="removeFromCart(\'' + esc(l.product.id) + '\')">Remove</button></div>' +
    '</div>';
  }).join('');
  var grand = data.foodTotal + data.deliveryFee + data.disposableFee + (data.serviceFee || 0);
  el.innerHTML =
    '<p class="cart-rest">Ordering from <strong>' + esc(r ? r.name : 'Restaurant') + '</strong></p>' +
    linesHTML +
    '<div class="totals">' +
      '<div class="row"><span>Food Total</span><span>' + money(data.foodTotal) + '</span></div>' +
      '<div class="row"><span>Delivery Fee</span><span>' + money(data.deliveryFee) + '</span></div>' +
      (data.disposableFee > 0 ? '<div class="row"><span>Disposable Pack</span><span>' + money(data.disposableFee) + '</span></div>' : '') +
      (data.serviceFee > 0 ? '<div class="row"><span>Service Fee</span><span>' + money(data.serviceFee) + '</span></div>' : '') +
      '<div class="row grand"><span>Grand Total</span><span>' + money(grand) + '</span></div>' +
    '</div>' +
    '<div class="btn-row">' +
      '<button class="btn btn-outline" onclick="clearCartWithConfirm()">Clear</button>' +
      '<button class="btn btn-orange" onclick="softTap(this, 220, openCheckout)">Checkout \u2192</button>' +
    '</div>' +
    '<p class="mt14" style="text-align:center"><button class="btn-ghost" onclick="closeCart()">Continue shopping</button></p>';
}

/* ============ Modal & Helpers ============ */
function showModal(opts) {
  var mb = document.getElementById('modal');
  if (!mb) return;
  mb.innerHTML = '<div class="modal-card"><h3>' + esc(opts.title || '') + '</h3>' +
    (opts.body ? '<div class="modal-body">' + opts.body + '</div>' : '') +
    '<div class="modal-actions"></div></div>';
  var acts = mb.querySelector('.modal-actions');
  (opts.actions || []).forEach(function (a) {
    var b = document.createElement('button');
    b.className = 'btn ' + (a.className || 'btn-outline');
    b.textContent = a.label;
    b.onclick = function () {
      if (a.onClick) a.onClick();
      if (a.keepOpen !== true) closeModal();
    };
    acts.appendChild(b);
  });
  mb.classList.add('open');
}

function closeModal() {
  var mb = document.getElementById('modal');
  if (mb) mb.classList.remove('open');
}

function overlayBackdropClick(e, overlayId) {
  if (e.target === document.getElementById(overlayId)) {
    if (overlayId === 'cart-overlay') closeCart();
    else if (overlayId === 'checkout-overlay') closeCheckout();
  }
}

function updateProductControl(productId) {
  var itemEl = document.querySelector('[data-product-id="' + productId + '"]');
  if (!itemEl) return;
  var p = getProduct(productId);
  if (!p) return;
  var r = getRestaurant(p.restaurantId);
  if (!r) return;
  var open = isRestaurantOpen(r);
  var canOrder = open && p.available !== false;
  var qty = cartQty(productId);
  var control;
  if (!canOrder) {
    control = '<span class="unavail-tag">Unavailable</span>';
  } else if (qty > 0) {
    control = '<div class="stepper"><button onclick="changeQty(\'' + esc(p.id) + '\',-1)">\u2212</button><span class="qty">' + qty + '</span><button onclick="addToCart(\'' + esc(p.id) + '\')">+</button></div>';
  } else {
    control = '<button class="add-btn" onclick="addToCart(\'' + esc(p.id) + '\')">+</button>';
  }
  var rightEl = itemEl.querySelector('.mi-right');
  if (rightEl) rightEl.innerHTML = control;
}