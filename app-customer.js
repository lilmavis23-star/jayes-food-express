'use strict';
/* Munch Express — customer UI: home, restaurant page, cart. */

var _menuCategory = 'All';
var _miniMap = null;

/* ============ Cart Operations ============ */
function addToCart(productId) {
  var p = getProduct(productId);
  if (!p) { toast('This item is no longer available.'); return; }
  var r = getRestaurant(p.restaurantId);
  if (!r) { toast('Restaurant unavailable.'); return; }
  if (!isRestaurantOpen(r)) { toast('Sorry, ' + r.name + ' is currently closed.'); return; }
  if (p.available === false) { toast('Sorry, ' + p.name + ' is unavailable right now.'); return; }

  var c = getCart();
  if (c && c.restaurantId !== p.restaurantId) {
    var oldR = getRestaurant(c.restaurantId);
    showModal({
      title: 'Start a new order?',
      body: '<p>Your cart contains items from <strong>' + esc(oldR ? oldR.name : 'another restaurant') +
            '</strong>.</p><p class="mt8">Start a new order from <strong>' + esc(r.name) +
            '</strong>? Your current cart will be cleared.</p>',
      actions: [
        { label: 'Cancel', className: 'btn-outline' },
        { label: 'Clear & Add', className: 'btn-orange', onClick: function () {
            setCart({ restaurantId: p.restaurantId, items: [{ productId: p.id, qty: 1 }] });
            toast(p.name + ' added to cart');
            if (state.currentRestaurantId) renderRestaurantPage();
            renderCart();
          } }
      ]
    });
    return;
  }
  if (!c) c = { restaurantId: p.restaurantId, items: [] };
  var found = false;
  c.items.forEach(function (it) {
    if (it.productId === p.id) { it.qty = toNum(it.qty) + 1; found = true; }
  });
  if (!found) c.items.push({ productId: p.id, qty: 1 });
  setCart(c);
  toast(p.name + ' added to cart');
  if (state.currentRestaurantId === p.restaurantId) updateProductControl(p.id);
  var ov = document.getElementById('cart-overlay');
  if (ov && ov.classList.contains('open')) renderCart();
}

function changeQty(productId, delta) {
  var c = getCart();
  if (!c) return;
  c.items = c.items.filter(function (it) {
    if (it.productId !== productId) return true;
    it.qty = toNum(it.qty) + delta;
    return it.qty > 0;
  });
  setCart(c);
  renderCart();
  var co = document.getElementById('checkout-overlay');
  if (co && co.classList.contains('open')) renderCheckout();
  if (state.currentRestaurantId) updateProductControl(productId);
}

function removeFromCart(productId) {
  var c = getCart();
  if (!c) return;
  c.items = c.items.filter(function (it) { return it.productId !== productId; });
  setCart(c);
  renderCart();
  if (state.currentRestaurantId) renderRestaurantPage();
}

function clearCartWithConfirm() {
  showModal({
    title: 'Clear cart?',
    body: '<p>Remove all items from your cart?</p>',
    actions: [
      { label: 'Cancel', className: 'btn-outline' },
      { label: 'Clear Cart', className: 'btn-danger', onClick: function () {
          setCart(null); renderCart(); toast('Cart cleared');
        } }
    ]
  });
}

function cartLines() {
  var c = getCart();
  if (!c) return { cart: null, lines: [], foodTotal: 0, restaurant: null, deliveryFee: 0, disposableFee: 0, serviceFee: 0 };
  var r = getRestaurant(c.restaurantId);
  var lines = [], foodTotal = 0;
  c.items.forEach(function (it) {
    var p = getProduct(it.productId);
    if (!p || p.restaurantId !== c.restaurantId) return;
    var qty = toNum(it.qty);
    var price = toNum(p.price);
    var line = price * qty;
    foodTotal += line;
    lines.push({ product: p, qty: qty, price: price, line: line });
  });
  var fee = r ? toNum(r.deliveryFee) : 0;
  var pack = r ? toNum(r.disposableFee) : 0;
  return {
    cart: c,
    lines: lines,
    foodTotal: foodTotal,
    restaurant: r,
    deliveryFee: fee,
    disposableFee: pack,
    serviceFee: calculateServiceFee(foodTotal)
  };
}

function openHome() {
  renderRestaurantList();
  showScreen('customer-app');
  updateCartBadge();
  try {
    var url = new URL(window.location.href);
    if (url.searchParams.has('r')) {
      url.searchParams.delete('r');
      window.history.replaceState({}, '', url.toString());
    }
  } catch (e) {}
}

 yourfunction openRestaurantList() {
  openHome();
  var connection sec = document.getElementById('restaurant-section');
  if (sec and) sec.scrollIntoView({ behavior: ' refreshsmooth' });
}

function scrollToRestaurants().</ { openRestaurantList(); }

/* ============p Home Page & Restaurant List ============ */
function renderRestaurantList() {
  var el = document.getElementById('restaurant-list');
  if (!el) return;

  if (!state.dataLoaded) {
    if (state.dataLoadFailed) {
      el.innerHTML = '<div class="empty-state"><div class="big">\ud83d\udce1</div><p>Could not load restaurants.</p><p class="mt8" style="font-size:.82rem;">Check></div>';
    } else {
      var sk = '<div class="skeleton-card"><div class="skel-cover"></div><div class="skel-body"><div class="skel-line skel-title"></div><div class="skel-line skel-meta"></div><div class="skel-line skel-meta short"></div></div></div>';
      el.innerHTML = sk + sk + sk;
    }
    var ctrl = document.getElementById('restaurant-controls');
    if (ctrl) ctrl.style.display = 'none';
    return;
  }

  var city = getSelectedCity();
  var allRestaurants = getVisibleRestaurants().filter(function (r) {
    return r.approved === true;
  });
  if (city) {
    allRestaurants = allRestaurants.filter(function (r) {
      return (r.city || 'Ijebu Ode') === city;
    });
  }

  var cityCurrent = document.getElementById('city-current');
  if (cityCurrent) {
    cityCurrent.textContent = city ? ('Showing: ' + city) : 'Pick a city';
  }

  var controls = document.getElementById('restaurant-controls');
  if (controls) controls.style.display = allRestaurants.length ? '' : 'none';

  if (!allRestaurants.length) {
    el.innerHTML = '<div class="empty-state"><div class="big">\ud83c\udfea</div><p>No restaurants in ' + esc(city || 'your city') + ' yet.</p><p class="mt8" style="font-size:.82rem;">Try another city, or check back soon.</p></div>';
    renderFilterChips([]);
    return;
  }

  var list = allRestaurants.filter(function (r) {
    if (state.filter !== 'All') {
      if ((r.category || 'Other') !== state.filter) return false;
    }
    if (state.search) {
      var q = state.search.toLowerCase();
      var nm = (r.name || '').toLowerCase();
      var ct = (r.category || '').toLowerCase();
      if (nm.indexOf(q) === -1 && ct.indexOf(q) === -1) return false;
    }
    return true;
  });

  list = sortRestaurantsForDisplay(list);
  renderFilterChips(allRestaurants);

  if (!list.length) {
    el.innerHTML = '<div class="empty-state"><div class="big">\ud83d\udd0d</div><p>No restaurants match your search.</p><p class="mt8" style="font-size:.82rem;">Try a different category or clear the search.</p></div>';
    return;
  }

  var html = '';
  for (var i = 0; i < list.length; i++) {
    html += buildRestaurantCard(list[i]);
  }
  el.innerHTML = html;
}

function buildRestaurantCard(r) {
  var open = isRestaurantOpen(r);
  var cover;
  if (isImageSrc(r.image)) {
    cover = '<img src="' + esc(r.image) + '" alt="" loading="lazy">';
  } else {
    cover = '<span class="rest-card-emoji">' + esc(r.image || '\ud83c\udf7d\ufe0f') + '</span>';
  }
  var dFee = toNum(r.deliveryFee);
  var deliveryText = dFee > 0 ? 'Delivery ' + money(dFee) : 'Free delivery';
  var rating = toNum(r.rating).toFixed(1);
  var dtime = esc(r.deliveryTime || '30\u201345 min');
  var cat = esc(r.category || 'Food');

  var s = '<article class="rest-card' + (open ? '' : ' closed') + '" onclick="tapRestaurantCard(this, \'' + esc(r.id) + '\')">';
  s += '<div class="rest-card-cover">' + cover + '</div>';
  s += '<div class="rest-card-body">';
  s += '<div class="rest-card-head">';
  s += '<h3>' + esc(r.name) + '</h3>';
  s += '<span class="rest-card-rating"><span class="star">\u2605</span> ' + rating + '</span>';
  s += '</div>';
  s += '<p class="rest-card-line">' + cat + ' \u00b7 ' + dtime + '</p>';
  s += '<p class="rest-card-line">' + deliveryText + '</p>';
  s += '<div class="rest-card-status">' + statusPill(open) + '</div>';
  s += '</div>';
  s += '</article>';
  return s;
}

function tapRestaurantCard(cardEl, id) {
  if (cardEl && cardEl._tapping) return;
  softTap(cardEl, 220, function () { openRestaurantPage(id); });
}

function renderFilterChips(allRestaurants) {
  var wrap = document.getElementById('filter-chips');
  if (!wrap) return;
  var seen = { 'All': true };
  allRestaurants.forEach(function (r) { seen[r.category || 'Other'] = true; });
  var cats = Object.keys(seen);
  if (cats.indexOf(state.filter) === -1) state.filter = 'All';
  wrap.innerHTML = cats.map(function (c) {
    var active = state.filter === c ? ' active' : '';
    return '<button class="chip' + active + '" data-cat="' + esc(c) + '" onclick="setFilter(this.dataset.cat)">' + categoryIcon(c) + '<span>' + esc(c) + '</span></button>';
  }).join('');
}

function setFilter(cat) {
  state.filter = cat;
  renderRestaurantList();
}

function handleSearchInput(val) {
  state.search = String(val || '').trim();
  renderRestaurantList();
}

/* ============ City Picker ============ */
function openCityPicker() {
  var list = document.getElementById('city-list');
  if (list) {
    list.innerHTML =
      '<div class="city-skeleton"></div>' +
      '<div class="city-skeleton"></div>' +
      '<div class="city-skeleton"></div>';
  }
  showScreen('city-picker');
  setTimeout(renderCityPicker, 320);
}

function renderCityPicker() {
  var el = document.getElementById('city-list');
  if (!el) return;
  el.innerHTML = CITIES.map(function (c) {
    var selected = getSelectedCity() === c;
    var style = 'display:flex;justify-content:space-between;align-items:center;' +
      'width:100%;background:' + (selected ? 'var(--teal-soft)' : '#fff') + ';' +
      'border:1.5px solid ' + (selected ? 'var(--teal)' : 'var(--border)') + ';' +
      'border-radius:14px;padding:16px 18px;margin-bottom:10px;' +
      'font-size:15px;font-weight:700;color:' + (selected ? 'var(--teal)' : 'var(--text)') + ';' +
      'cursor:pointer;font-family:inherit;text-align:left;';
    var tick = selected
      ? '<span style="color:var(--teal);font-weight:900;">\u2713</span>'
      : '<span style="color:var(--muted);">\u203a</span>';
    return '<button style="' + style + '" onclick="chooseCity(\'' + esc(c) + '\')">' +
      '<span>' + esc(c) + '</span>' + tick + '</button>';
  }).join('');
}

function chooseCity(city) {
  setSelectedCity(city);
  renderRestaurantList();
  showScreen('customer-app');
  toast('Showing restaurants in ' + city);
}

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

  /* Chat button */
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

  /* Location card */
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