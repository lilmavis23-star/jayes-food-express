'use strict';
/* Munch Express — customer home and city picker. */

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
  // Clear the ?r=restaurant-link from the URL
  try {
    var url = new URL(window.location.href);
    url.searchParams.delete('r');
    window.history.replaceState({}, '', url.toString());
  } catch (e) {}

  // Wipe out any forced inline styles from the PIN screen
  var allScreens = document.querySelectorAll('.screen');
  for (var i = 0; i < allScreens.length; i++) {
    allScreens[i].style.display = ''; 
  }

  renderRestaurantList();
  showScreen('customer-app');
  updateCartBadge();
}

function openRestaurantList() {
  openHome();
  var sec = document.getElementById('restaurant-section');
  if (sec) sec.scrollIntoView({ behavior: 'smooth' });
}

function scrollToRestaurants() { openRestaurantList(); }

  

function renderFilterChipsOld(allRestaurants) {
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
  showScreen('city-picker');
  renderCityPicker();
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
/* ===== Promo banner ===== */
var PROMO_SLIDES = [
  { title: 'Cravings? We\u2019ve got you!', sub: 'Delicious meals. Fast delivery.', btn: 'Order Now', emoji: '\ud83c\udf54' },
  { title: 'Hungry?', sub: 'Pay by transfer. Track your order live.', btn: 'See restaurants', emoji: '\ud83d\udef5' }
];
var promoTimer = null;

function promoGo(i) {
  var s = PROMO_SLIDES[i];
    if (s && s.action === 'vendor') { openVendorRegister(); return; }
  if (s && s.action === 'rider') { showScreen('rider-signup'); return; }
  if (s && s.action === 'signup') { openCustAuth('signup'); return; }
  if (s && s.url) { window.open(s.url, '_blank'); return; }
  var h = document.getElementById('all-head');
  var f = document.getElementById('featured-section');
  var t = (f && f.style.display !== 'none') ? f : h;
  if (t) t.scrollIntoView({ behavior: 'smooth' });
}

function renderPromoBanner() {
  var el = document.getElementById('promo-banner');
  if (!el || el.getAttribute('data-ready') === '1') return;
  el.setAttribute('data-ready', '1');
  var h = '<div class="promo-track" id="promo-track">';
  PROMO_SLIDES.forEach(function (s, i) {
   h += '<div class="promo-slide ' + (s.cls || '') + '"><div class="promo-text"><h2>' + esc(s.title) + '</h2><p>' + esc(s.sub) +
         '</p><button class="promo-btn" onclick="promoGo(' + i + ')">' + esc(s.btn) + ' \u2192</button></div>' +
         '<div class="promo-emoji">' + s.emoji + '</div></div>';
  });
  h += '</div><div class="promo-dots" id="promo-dots">';
  PROMO_SLIDES.forEach(function (s, i) { h += '<span' + (i === 0 ? ' class="on"' : '') + '></span>'; });
  h += '</div>';
  el.innerHTML = h;

  var track = document.getElementById('promo-track');
  var dots = document.getElementById('promo-dots').children;
  track.addEventListener('scroll', function () {
    var idx = Math.round(track.scrollLeft / track.clientWidth);
    for (var d = 0; d < dots.length; d++) dots[d].className = d === idx ? 'on' : '';
  });
  if (promoTimer) clearInterval(promoTimer);
  promoTimer = setInterval(function () {
    var home = document.getElementById('screen-customer-app');
    if (!home || !home.classList.contains('active')) return;
    var n = Math.round(track.scrollLeft / track.clientWidth) + 1;
    if (n >= PROMO_SLIDES.length) n = 0;
    track.scrollTo({ left: n * track.clientWidth, behavior: 'smooth' });
  }, 4500);
}

/* ===== Restaurant list ===== */
function hideFeatured() {
  var s = document.getElementById('featured-section');
  if (s) s.style.display = 'none';
  var h = document.getElementById('all-head');
  if (h) h.style.display = 'none';
}

function restThumb(r) {
  if (isImageSrc(r.image)) return '<img src="' + esc(r.image) + '" alt="" loading="lazy">';
  return esc(r.image || '\ud83c\udf7d\ufe0f');
}

function statusTag(open) {
  return '<span class="rc-status ' + (open ? 'open' : 'shut') + '">' + (open ? 'Open' : 'Closed') + '</span>';
}

function ratingBit(r) {
  var rating = toNum(r.rating).toFixed(1);
  if (rating === '5.0') return '<span class="rc-new">NEW</span>';
  return '<span class="rc-rating"><span class="star">\u2605</span> ' + rating + '</span>';
}
function isFeatured(r) {
  if (r.featured !== true) return false;
  if (!r.featuredUntil) return true;
  return new Date(r.featuredUntil).getTime() > Date.now();
}

function renderRestaurantList() {
  renderPromoBanner();
  var el = document.getElementById('restaurant-list');
  if (!el) return;

  if (!state.dataLoaded) {
    hideFeatured();
    if (state.dataLoadFailed) {
      el.innerHTML = '<div class="empty-state"><div class="big">\ud83d\udce1</div><p>Could not load restaurants.</p><p class="mt8" style="font-size:.82rem;">Check your connection and refresh.</p></div>';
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
    cityCurrent.textContent = city ? ('Showing: ' + city) : 'Showing all cities';
  }

  var controls = document.getElementById('restaurant-controls');
  if (controls) controls.style.display = allRestaurants.length ? '' : 'none';

  if (!allRestaurants.length) {
    hideFeatured();
    el.innerHTML = '<div class="empty-state"><div class="big">\ud83c\udfea</div><p>No restaurants ' + (city ? 'in ' + esc(city) : '') + ' yet.</p><p class="mt8" style="font-size:.82rem;">Try another city, or check back soon.</p></div>';
    renderFilterChips([]);
    return;
  }

  var showFeatured = (state.filter === 'All' && !state.search);
  var featuredList = showFeatured
        ? allRestaurants.filter(isFeatured)

    : [];

  var list = allRestaurants.filter(function (r) {
      if (state.filter === LIKED) {
      if (!isLiked(r.id)) return false;
    } else if (state.filter !== 'All') {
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
  if (featuredList.length) {
      list = list.filter(function (r) { return !isFeatured(r); });
 }

  var openList = [];
  var closedList = [];
  list.forEach(function (r) {
    if (isRestaurantOpen(r)) openList.push(r);
    else closedList.push(r);
  });
  function shuffleArray(array) {
    for (var i = array.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var temp = array[i];
      array[i] = array[j];
      array[j] = temp;
    }
    return array;
  }
  shuffleArray(openList);
  shuffleArray(closedList);
  list = openList.concat(closedList);
  renderFilterChips(allRestaurants);

  var fSec = document.getElementById('featured-section');
  var fRow = document.getElementById('featured-row');
  if (fSec && fRow) {
    if (featuredList.length) {
      fRow.innerHTML = featuredList.map(function (r) { return buildFeaturedCard(r); }).join('');
      fSec.style.display = '';
    } else {
      fRow.innerHTML = '';
      fSec.style.display = 'none';
    }
  }
  var head = document.getElementById('all-head');
  if (head) head.style.display = list.length ? '' : 'none';

  if (!list.length) {
    if (featuredList.length) { el.innerHTML = ''; return; }
    el.innerHTML = '<div class="empty-state"><div class="big">\ud83d\udd0d</div><p>No restaurants match your search.</p><p class="mt8" style="font-size:.82rem;">Try a different category or clear the search.</p></div>';
    return;
  }

   renderRestList(el, list);
}

function buildFeaturedCard(r) {
  var open = isRestaurantOpen(r);
  var hasImg = isImageSrc(r.image);
  var bg = hasImg ? '<img class="fx-bg" src="' + esc(r.image) + '" alt="" loading="lazy">' : '';
  var logo = hasImg
    ? '<img src="' + esc(r.image) + '" alt="" loading="lazy">'
    : esc(r.image || '\ud83c\udf7d\ufe0f');
  var s = '<article class="fx' + (open ? '' : ' closed') + '" onclick="openRestaurantPage(\'' + esc(r.id) + '\')">';
  s += '<div class="fx-cover">' + bg +
       '<span class="fx-open ' + (open ? 'on' : 'off') + '"><i></i>' + (open ? 'Open Now' : 'Closed') + '</span></div>';
  s += '<div class="fx-body"><div class="fx-logo">' + logo + '</div>' +
       '<div class="fx-info"><h3 class="fx-name">' + esc(r.name) + '</h3>' +
       '<p class="fx-meta">' + ratingBit(r) + ' \u00b7 ' + esc(r.deliveryTime || '30\u201345 min') + '</p></div>' +
       '<span class="fx-go">\u203a</span></div>';
  s += '</article>';
  return s;
}



function buildRestaurantCardOld(r) {
  var open = isRestaurantOpen(r);
  var dFee = toNum(r.deliveryFee);
  var deliveryText = dFee > 0 ? 'Delivery ' + money(dFee) : 'Free delivery';
  var s = '<article class="rc' + (open ? '' : ' closed') + '" onclick="openRestaurantPage(\'' + esc(r.id) + '\')">';
  s += '<div class="rc-img">' + restThumb(r) + '</div>';
  s += '<div class="rc-info"><h3>' + esc(r.name) + '</h3>';
  s += '<p class="rc-line">' + esc(r.category || 'Food') + ' \u00b7 ' + esc(r.deliveryTime || '30\u201345 min') + '</p>';
  s += '<p class="rc-line">' + deliveryText + '</p></div>';
  s += '<div class="rc-side">' + ratingBit(r) + statusTag(open) + '</div>';
  s += '</article>';
  return s;
}

/* ===== Likes (saved on this device) ===== */
var LIKED = '__liked';
var HEART_SVG = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8l1 1.1L12 21l7.8-7.5 1-1.1a5.5 5.5 0 0 0 0-7.8z"/></svg>';

function getLikes() {
  try { return JSON.parse(localStorage.getItem('munch_likes') || '[]'); } catch (e) { return []; }
}
function isLiked(id) { return getLikes().indexOf(id) !== -1; }

function toggleLike(ev, id) {
  if (ev) { ev.stopPropagation(); ev.preventDefault(); }
  var likes = getLikes(), i = likes.indexOf(id), on = i === -1;
  if (on) likes.push(id); else likes.splice(i, 1);
  try { localStorage.setItem('munch_likes', JSON.stringify(likes)); } catch (e) {}
  var hs = document.querySelectorAll('.heart[data-id="' + id + '"]');
  for (var k = 0; k < hs.length; k++) {
    hs[k].classList.remove('pop');
    hs[k].classList.toggle('on', on);
    if (on) { void hs[k].offsetWidth; hs[k].classList.add('pop'); }
  }
  toast(on ? 'Added to Liked' : 'Removed from Liked');
}

/* ===== Restaurant grid + show more ===== */
var restListCache = [], restShown = 8, restKey = '';

function renderRestList(el, list) {
  var key = state.filter + '|' + state.search + '|' + getSelectedCity();
  if (key !== restKey) { restKey = key; restShown = 8; }
  restListCache = list;
  paintRestList(el);
}

function paintRestList(el) {
  el = el || document.getElementById('restaurant-list');
  if (!el) return;
  var shown = restListCache.slice(0, restShown);
  var h = '<div class="gc-grid">' + shown.map(function (r) { return buildRestaurantCard(r); }).join('') + '</div>';
  var left = restListCache.length - shown.length;
  if (left > 0) h += '<button class="gc-more" onclick="showMoreRestaurants()">Show more (' + left + ')</button>';
  el.innerHTML = h;
}

function showMoreRestaurants() { restShown += 8; paintRestList(); }

function buildRestaurantCard(r) {
  var open = isRestaurantOpen(r);
  var dFee = toNum(r.deliveryFee);
  var fee = dFee > 0 ? money(dFee) + ' delivery' : 'Free delivery';
  var img;
  if (isImageSrc(r.image)) {
    img = '<img class="gc-bg" src="' + esc(r.image) + '" alt="" loading="lazy"><img class="gc-fg" src="' + esc(r.image) + '" alt="" loading="lazy">';
  } else {
    img = '<span class="gc-emoji">' + esc(r.image || '\ud83c\udf7d\ufe0f') + '</span>';
  }
  var s = '<article class="gc' + (open ? '' : ' closed') + '" onclick="openRestaurantPage(\'' + esc(r.id) + '\')">';
  s += '<div class="gc-img">' + img + statusTag(open) +
       '<button class="heart' + (isLiked(r.id) ? ' on' : '') + '" data-id="' + esc(r.id) + '" onclick="toggleLike(event,\'' + esc(r.id) + '\')" aria-label="Like">' + HEART_SVG + '</button></div>';
  s += '<div class="gc-body"><h3>' + esc(r.name) + '</h3><p>' + esc(r.category || 'Food') + ' \u00b7 ' + esc(r.deliveryTime || '30\u201345 min') + '</p>';
  s += '<div class="gc-foot">' + ratingBit(r) + '<span>' + fee + '</span></div></div></article>';
  return s;
}

function renderFilterChips(allRestaurants) {
  var wrap = document.getElementById('filter-chips');
  if (!wrap) return;
  var seen = { 'All': true };
  allRestaurants.forEach(function (r) { seen[r.category || 'Other'] = true; });
  var cats = Object.keys(seen);
  cats.splice(1, 0, LIKED);
  if (cats.indexOf(state.filter) === -1) state.filter = 'All';
  wrap.innerHTML = cats.map(function (c) {
    var active = state.filter === c ? ' active' : '';
    var ico = c === LIKED ? HEART_SVG.replace('<svg ', '<svg class="chip-ico" ') : categoryIcon(c);
    var label = c === LIKED ? 'Liked' : c;
    return '<button class="chip' + active + '" data-cat="' + esc(c) + '" onclick="setFilter(this.dataset.cat)">' + ico + '<span>' + esc(label) + '</span></button>';
  }).join('');
}
var PROMO_SLIDES = [
  { title: 'Cravings? We\u2019ve got you!', sub: 'Delicious meals. Fast delivery.', btn: 'Order Now', emoji: '\ud83c\udf54' },
  { title: 'Hungry?', sub: 'Pay by transfer. Track your order live.', btn: 'See restaurants', emoji: '\ud83c\udf5b' },
  { title: 'Own a restaurant?', sub: 'Sell on Munch Express and reach more customers.', btn: 'Become a vendor', emoji: '\ud83c\udfea', action: 'vendor', cls: 'vendor' },
  { title: 'Got a bike?', sub: 'Deliver food and earn per trip.', btn: 'Become a rider', emoji: '\ud83d\udef5', action: 'rider', cls: 'rider' }
];

function buildFeaturedCard(r) {
  var open = isRestaurantOpen(r);
  var hasImg = isImageSrc(r.image);
  var bg = hasImg ? '<img class="fx-bg" src="' + esc(r.image) + '" alt="" loading="lazy">' : '';
  var logo = hasImg
    ? '<img src="' + esc(r.image) + '" alt="" loading="lazy">'
    : esc(r.image || '\ud83c\udf7d\ufe0f');
  var s = '<article class="fx' + (open ? '' : ' closed') + '" onclick="openRestaurantPage(\'' + esc(r.id) + '\')">';
  s += '<div class="fx-cover">' + bg +
       '<span class="fx-open ' + (open ? 'on' : 'off') + '"><i></i>' + (open ? 'Open Now' : 'Closed') + '</span>' +
       '<button class="heart' + (isLiked(r.id) ? ' on' : '') + '" data-id="' + esc(r.id) + '" onclick="toggleLike(event,\'' + esc(r.id) + '\')" aria-label="Like">' + HEART_SVG + '</button></div>';
  s += '<div class="fx-body"><div class="fx-logo">' + logo + '</div>' +
       '<div class="fx-info"><h3 class="fx-name">' + esc(r.name) + '</h3>' +
       '<p class="fx-meta">' + ratingBit(r) + ' \u00b7 ' + esc(r.deliveryTime || '30\u201345 min') + '</p></div>' +
       '<span class="fx-go">\u203a</span></div>';
  s += '</article>';
  return s;
}

