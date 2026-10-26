'use strict';
/* Munch Express — customer UI part 1: cart, home, city picker. */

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

/* ============ Home Page & Restaurant List ============ */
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

function openRestaurantList() {
  openHome();
  var sec = document.getElementById('restaurant-section');
  if (sec) sec.scrollIntoView({ behavior: 'smooth' });
}

function scrollToRestaurants() { openRestaurantList(); }

function renderRestaurantList() {
  var el = document.getElementById('restaurant-list');
  if (!el) return;

if (!state.dataLoaded) {
    if (state.dataLoadFailed) {
      el.innerHTML = '<div class="empty-state"><div class="big">\ud83d\udce1</div><p>Could not load restaurants.</p><p class="mt8" style="font-size:.82rem;">Check your connection and refresh.</p></div>';
    } else {
      var sk = '<div class="skeleton-card"><div class="skel-cover"></div><div class="skel-body"><div class="skel-line skel-title"></div><div class="skel-line skel-meta"></div><div class="skel-line skel-meta short"></div></div></div>';
      el.innerHTML = sk + sk + sk;
      /* Try again in 300ms */
      setTimeout(renderRestaurantList, 300);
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
  /* If no city is selected, `allRestaurants` still contains everything — 
     the customer will see all restaurants until they pick a city. */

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

  /* If data hasn't loaded, show skeletons and try again */
  if (!state.dataLoaded) {
    el.innerHTML = 
      '<div class="city-skeleton"></div>' +
      '<div class="city-skeleton"></div>' +
      '<div class="city-skeleton"></div>';
    setTimeout(renderCityPicker, 200);
    return;
  }

  /* Draw the actual city buttons */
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