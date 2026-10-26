'use strict';
/* =====================================================================
   Munch Express — core helpers, cart storage, screen manager.
   Loaded FIRST. All other app-*.js files depend on this.
===================================================================== */

var CART_KEY = 'jayes_cart';

/* ============ Cities ============ */
var CITIES = ['Ijebu Ode', 'Sagamu', 'Ago Iwoye'];
var CITY_KEY = 'munch_city';

function getSelectedCity() {
  try {
    var c = localStorage.getItem(CITY_KEY);
    if (c && CITIES.indexOf(c) !== -1) return c;
  } catch (e) {}
  return null;
}

function setSelectedCity(city) {
  if (CITIES.indexOf(city) === -1) return;
  try { localStorage.setItem(CITY_KEY, city); } catch (e) {}
}

/* Tiered service fee based on food total */
function calculateServiceFee(foodTotal) {
  var t = Number(foodTotal) || 0;
  if (t >= 100000) return 5000;
  if (t >= 50000)  return 3000;
  if (t >= 40000)  return 2000;
  if (t >= 30000)  return 1500;
  if (t >= 20000)  return 1000;
  if (t >= 10000)  return 600;
  if (t >= 5000)   return 300;
  return 150;
}

/* ============ Categories ============ */
var STORE_CATEGORIES = [
  'Nigerian Food',
  'Fast Food',
  'Pastries & Cakes',
  'Drinks',
  'Groceries & Foodstuffs',
  'Other'
];

var FOOD_CATEGORIES = [
  'Rice & Meals',
  'Chicken',
  'Beef',
  'Turkey',
  'Noodles',
  'Pastries',
  'Cakes',
  'Snacks',
  'Sides',
  'Drinks',
  'Groceries',
  'Other'
];

function categorySelect(id, current, list, placeholder) {
  var opts = '';
  var found = false;
  list.forEach(function (c) {
    var sel = (c === current) ? ' selected' : '';
    if (c === current) found = true;
    opts += '<option value="' + esc(c) + '"' + sel + '>' + esc(c) + '</option>';
  });
  if (current && !found) {
    opts = '<option value="' + esc(current) + '" selected>' + esc(current) + ' (current)</option>' + opts;
  }
  return '<select id="' + id + '">' +
    '<option value="">' + esc(placeholder || '— Select —') + '</option>' +
    opts +
    '</select>';
}

var IMG_TARGETS = {
  restaurant: { maxDim: 1000, quality: 0.82 },
  food:       { maxDim: 900,  quality: 0.80 }
};

var state = {
  currentRestaurantId: null,
  checkoutOption: 'Delivery',
  filter: 'All',
  search: '',
  dataLoaded: false,
  dataLoadFailed: false
};

var currentVendorUser = null;
var currentVendorRestaurant = null;

/* ============ General helpers ============ */
function esc(s) {
  return String(s === null || s === undefined ? '' : s).replace(/[&<>"']/g, function (c) {
    return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
  });
}
function money(n) {
  n = Number(n);
  if (!isFinite(n) || n < 0) n = 0;
  return '\u20a6' + Math.round(n).toLocaleString('en-NG');
}
function toNum(n, dflt) {
  n = Number(n);
  return isFinite(n) ? n : (dflt || 0);
}
function uid(p) { return p + '_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }
function isImageSrc(v) {
  return /^(https?:|data:|blob:|\/|\.\/|\.\.\/)/i.test(String(v || '')) ||
         /\.(png|jpe?g|webp|gif|svg)(\?|#|$)/i.test(String(v || ''));
}
function imageHTML(img, cls) {
  cls = cls || '';
  if (!img) img = '\ud83c\udf7d\ufe0f';
  if (isImageSrc(img)) {
    return '<span class="imgwrap ' + cls + '"><img src="' + esc(img) + '" alt="" loading="lazy" ' +
      'onerror="this.style.display=\'none\';this.parentNode.classList.add(\'emoji-thumb\');this.parentNode.textContent=\'\ud83c\udf7d\ufe0f\';">' +
      '</span>';
  }
  return '<span class="emoji-thumb ' + cls + '">' + esc(img) + '</span>';
}
function toast(msg) {
  var t = document.getElementById('toast');
  if (!t) return;
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(toast._timer);
  toast._timer = setTimeout(function () { t.classList.remove('show'); }, 2600);
}
function normalizeWhatsApp(num) {
  var d = String(num || '').replace(/\D/g, '');
  if (d.indexOf('00') === 0) d = d.slice(2);
  if (d.charAt(0) === '0') d = '234' + d.slice(1);
  return d;
}
function fieldVal(id) {
  var el = document.getElementById(id);
  return el ? el.value.trim() : '';
}
function markInvalid(id, bad) {
  var el = document.getElementById(id);
  if (el) el.classList.toggle('field-err', !!bad);
  return !bad;
}

/* ============ Cart storage ============ */
function cartLoad() {
  try {
    var raw = localStorage.getItem(CART_KEY);
    if (!raw) return null;
    var c = JSON.parse(raw);
    if (!c || !c.restaurantId || !Array.isArray(c.items)) return null;
    c.items = c.items.filter(function (it) { return it && it.productId && toNum(it.qty) > 0; });
    if (!c.items.length) return null;
    return c;
  } catch (e) { return null; }
}
function cartSave(c) {
  try {
    if (!c || !c.items || !c.items.length) localStorage.removeItem(CART_KEY);
    else localStorage.setItem(CART_KEY, JSON.stringify(c));
  } catch (e) { toast('Could not save cart.'); }
  updateCartBadge();
}
function getCart() { return cartLoad(); }
function setCart(c) { cartSave(c); }
function cartQty(productId) {
  var c = getCart();
  if (!c) return 0;
  for (var i = 0; i < c.items.length; i++) {
    if (c.items[i].productId === productId) return toNum(c.items[i].qty);
  }
  return 0;
}
function cartCount() {
  var c = getCart(), n = 0;
  if (!c) return 0;
  c.items.forEach(function (it) { n += toNum(it.qty); });
  return n;
}
function updateCartBadge() {
  var n = cartCount();
  ['cart-badge', 'nav-cart-badge'].forEach(function (id) {
    var el = document.getElementById(id);
    if (el) { el.textContent = n; el.style.display = n ? 'grid' : 'none'; }
  });
}

/* ============ Data access ============ */
function getRestaurants()   { return SupaData.getRestaurants(); }
function getProducts()      { return SupaData.getProducts(); }
function getProductsFor(id) { return SupaData.getProductsFor(id); }
function getRestaurant(id)  { return SupaData.getRestaurant(id); }
function getProduct(id)     { return SupaData.getProduct(id); }

/* ============ Opening hours ============ */
function toMin(t) {
  var m = /^(\d{1,2}):(\d{2})/.exec(String(t || ''));
  if (!m) return null;
  return (parseInt(m[1], 10) * 60) + parseInt(m[2], 10);
}
function isRestaurantOpen(r) {
  if (!r || r.active === false) return false;
  
  var open = toMin(r.openingTime), close = toMin(r.closingTime);
  if (open === null || close === null) return true;
  
  /* Force calculation to Lagos, Nigeria time (WAT = UTC+1) 
     regardless of where the customer's device is located. */
  var now = new Date();
  var utcHours = now.getUTCHours();
  var utcMins = now.getUTCMinutes();
  
  // Add 1 hour to UTC to get Nigeria time
  var nigeriaHours = (utcHours + 1) % 24; 
  var nowM = (nigeriaHours * 60) + utcMins;
  
  if (close <= open) return nowM >= open || nowM < close;
  return nowM >= open && nowM < close;
}

/* ============ Status pill / icons ============ */
function statusPill(open) {
  var iconOpen = '<svg class="pill-ico" viewBox="0 0 16 16" xmlns="http://www.w3.org/2000/svg"><circle cx="8" cy="8" r="8" fill="currentColor" opacity="0.18"/><path d="M4.75 8.25l2 2 4.5-4.5" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" fill="none"/></svg>';
  var iconClosed = '<svg class="pill-ico" viewBox="0 0 16 16" xmlns="http://www.w3.org/2000/svg"><circle cx="8" cy="8" r="8" fill="currentColor" opacity="0.15"/><path d="M5.5 5.5l5 5m0-5l-5 5" stroke="currentColor" stroke-width="2" stroke-linecap="round" fill="none"/></svg>';
  return '<span class="pill ' + (open ? 'pill-open' : 'pill-closed') + '">' +
    (open ? iconOpen : iconClosed) +
    (open ? 'Open' : 'Closed') +
    '</span>';
}

function statusIconLarge(open) {
  return open
    ? '<svg viewBox="0 0 16 16" xmlns="http://www.w3.org/2000/svg"><circle cx="8" cy="8" r="8" fill="#3E8B5F"/><path d="M4.75 8.25l2 2 4.5-4.5" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" fill="none"/></svg>'
    : '<svg viewBox="0 0 16 16" xmlns="http://www.w3.org/2000/svg"><circle cx="8" cy="8" r="8" fill="#B85A5A"/><path d="M5.5 5.5l5 5m0-5l-5 5" stroke="#fff" stroke-width="2" stroke-linecap="round" fill="none"/></svg>';
}

/* ============ Image compression ============ */
function compressImageToBlob(file, maxDim, quality) {
  return new Promise(function (resolve, reject) {
    if (!file || !/^image\//i.test(file.type)) { reject(new Error('Not an image')); return; }
    var reader = new FileReader();
    reader.onerror = function () { reject(new Error('Could not read file')); };
    reader.onload = function (ev) {
      var img = new Image();
      img.onerror = function () { reject(new Error('Could not load image')); };
      img.onload = function () {
        try {
          var w = img.naturalWidth || img.width;
          var h = img.naturalHeight || img.height;
          if (!w || !h) { reject(new Error('Bad dimensions')); return; }
          if (w > maxDim || h > maxDim) {
            if (w >= h) { h = Math.round(h * (maxDim / w)); w = maxDim; }
            else        { w = Math.round(w * (maxDim / h)); h = maxDim; }
          }
          var canvas = document.createElement('canvas');
          canvas.width = w; canvas.height = h;
          var ctx = canvas.getContext('2d');
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, w, h);
          ctx.drawImage(img, 0, 0, w, h);
          if (canvas.toBlob) {
            canvas.toBlob(function (blob) {
              if (blob) resolve(blob);
              else reject(new Error('Encoding failed'));
            }, 'image/jpeg', quality);
          } else {
            var dataUrl = canvas.toDataURL('image/jpeg', quality);
            var bin = atob(dataUrl.split(',')[1]);
            var arr = new Uint8Array(bin.length);
            for (var i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
            resolve(new Blob([arr], { type: 'image/jpeg' }));
          }
        } catch (err) { reject(err); }
      };
      img.src = ev.target.result;
    };
    reader.readAsDataURL(file);
  });
}

/* ============ Screen manager ============ */
var SCREENS = ['customer-app', 'restaurant-page', 'track-order', 'city-picker', 'vendor-login', 'vendor-register', 'vendor-dashboard',
  'menu-manager', 'food-form', 'restaurant-settings', 'opening-hours', 'whatsapp-settings', 'vendor-orders',
  'admin-login', 'admin', 'admin-riders', 'rider-signup', 'rider-pending', 'reset-password'];
function showScreen(name) {
  SCREENS.forEach(function (s) {
    var el = document.getElementById('screen-' + s);
    if (el) el.classList.toggle('active', s === name);
  });
  var showNav = (name === 'customer-app' || name === 'restaurant-page');
  
  // Admin screens have their own layout, so hide the customer nav
  if (name === 'admin' || name === 'admin-login' || name === 'admin-riders') {
    showNav = false;
  }
  var nav = document.getElementById('bottom-nav');
  if (nav) nav.style.display = showNav ? 'flex' : 'none';
  ['nav-home', 'nav-rest', 'nav-cart', 'nav-vendor'].forEach(function (id) {
    var el = document.getElementById(id);
    if (el) el.classList.remove('active');
  });
  var activeNav = { 'customer-app': 'nav-home', 'restaurant-page': 'nav-rest' }[name];
  if (activeNav) { var el = document.getElementById(activeNav); if (el) el.classList.add('active'); }

  /* Hide footer + bottom nav on city picker */
  var footer = document.querySelector('footer');
  if (footer) footer.style.display = (name === 'city-picker') ? 'none' : '';


  /* ============ Support Button Logic ============ */
  // We now show support in the header instead of a floating button.
  // The header button is hardcoded in index.html and only shows on customer screens.
  var headerSupport = document.getElementById('header-support-btn');
  if (headerSupport) {
    if (name === 'customer-app' || name === 'restaurant-page') {
      headerSupport.style.display = 'flex';
    } else {
      headerSupport.style.display = 'none';
    }
  }
  
  /* 3. Set the Headset with Mic icon */
  supportBtn.innerHTML = '<svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">' +
    '<path d="M3 11a9 9 0 0 1 18 0" />' +
    '<path d="M3 11v5a2 2 0 0 0 2 2h1a1 1 0 0 0 1-1v-4a1 1 0 0 0-1-1H3z" />' +
    '<path d="M21 11v5a2 2 0 0 1-2 2h-1a1 1 0 0 1-1-1v-4a1 1 0 0 1 1-1h3z" />' +
    '<path d="M21 16v2a4 4 0 0 1-4 4h-5" />' +
  '</svg>';
  
  /* 4. Append to the page */
  document.body.appendChild(supportBtn);
  /* Make the newly created button draggable */
  makeSupportBtnDraggable(supportBtn);

  /* 5. Show only on customer screens */
  if (name === 'customer-app' || name === 'restaurant-page') {
    supportBtn.style.display = 'flex';
  } else {
    supportBtn.style.display = 'none';
  }
  
var cartBtn = document.querySelector('.cart-btn');
  var headerSupport = document.getElementById('header-support-btn');
  var isAdmin = (name === 'admin' || name === 'admin-login' || name === 'admin-riders');
  var isCustomer = (name === 'customer-app' || name === 'restaurant-page');

  if (cartBtn) cartBtn.style.display = isAdmin ? 'none' : 'flex';
  if (headerSupport) headerSupport.style.display = isCustomer ? 'flex' : 'none';
  window.scrollTo(0, 0);
}

/* ============ Restaurant visibility & ordering ============ */
function getVisibleRestaurants() {
  var all = getRestaurants();
  var out = [];
  for (var i = 0; i < all.length; i++) {
    var r = all[i];
    var prods = getProductsFor(r.id);
    var hasDish = false;
    for (var j = 0; j < prods.length; j++) {
      if (prods[j].available !== false) { hasDish = true; break; }
    }
    if (hasDish) out.push(r);
  }
  return out;
}

function hashString(s) {
  var h = 0;
  s = String(s || '');
  for (var i = 0; i < s.length; i++) {
    h = ((h << 5) - h) + s.charCodeAt(i);
    h = h & h;
  }
  return Math.abs(h);
}

function getShuffleSeed() {
  try {
    var s = sessionStorage.getItem('munch_seed');
    if (!s) {
      s = String(Math.floor(Math.random() * 1000000));
      sessionStorage.setItem('munch_seed', s);
    }
    return s;
  } catch (e) {
    return '0';
  }
}

function isFeaturedNow(r) {
  if (!r || !r.featured) return false;
  if (!r.featuredUntil) return true;
  return new Date(r.featuredUntil).getTime() > Date.now();
}

function sortRestaurantsForDisplay(list) {
  var featured = [];
  var regular = [];
  for (var i = 0; i < list.length; i++) {
    if (isFeaturedNow(list[i])) featured.push(list[i]);
    else regular.push(list[i]);
  }

  /* Featured: latest paid end date first */
  featured.sort(function (a, b) {
    var ta = a.featuredUntil ? new Date(a.featuredUntil).getTime() : Infinity;
    var tb = b.featuredUntil ? new Date(b.featuredUntil).getTime() : Infinity;
    return tb - ta;
  });

  /* Regular: deterministic shuffle per session */
  var seed = getShuffleSeed();
  regular.sort(function (a, b) {
    return hashString(a.id + seed) - hashString(b.id + seed);
  });

  return featured.concat(regular);
}

/* ============ Category icons ============ */
function categoryIcon(name) {
  var n = String(name || '').toLowerCase();
  var s = '<svg class="chip-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">';
  var e = '</svg>';

  if (n === 'all') {
    return s + '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>' + e;
  }

  /* Nigerian food / local / African — cooking pot with steam */
  if (n.indexOf('nigerian') !== -1 || n.indexOf('local') !== -1 || n.indexOf('african') !== -1 || n.indexOf('traditional') !== -1) {
    return s + '<path d="M3 12h18"/><path d="M5 12v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6"/><path d="M10 8c0-1 1-2 1-3"/><path d="M14 8c0-1-1-2-1-3"/>' + e;
  }

  /* Swallow */
  if (n.indexOf('swallow') !== -1 || n.indexOf('fufu') !== -1 || n.indexOf('eba') !== -1 || n.indexOf('amala') !== -1 || n.indexOf('semo') !== -1 || n.indexOf('pounded') !== -1 || n.indexOf('wheat') !== -1) {
    // Unique Swallow Icon (a rounded mound)
    return s + '<circle cx="12" cy="15" r="6"/><path d="M7 12c0-3 2-6 5-6s5 3 5 6"/>' + e;
  }

  /* Soups & stews */
  if (n.indexOf('soup') !== -1 || n.indexOf('stew') !== -1 || n.indexOf('pepper') !== -1 || n.indexOf('ogbono') !== -1 || n.indexOf('egusi') !== -1 || n.indexOf('efo') !== -1) {
    return s + '<path d="M4 11h16v5a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4z"/><path d="M6 11V8"/><path d="M10 11V6"/><path d="M14 11V7"/><path d="M18 11V9"/>' + e;
  }

  /* Rice & Meals — rice mound in a bowl with grain dots */
  if (n.indexOf('rice') !== -1 || n.indexOf('meal') !== -1) {
    return s + '<path d="M3 13h18"/><path d="M5 13c0 4 3 7 7 7s7-3 7-7"/><path d="M7 13c0-3 2-5 5-5s5 2 5 5"/><circle cx="11" cy="11" r="0.6"/><circle cx="13" cy="11" r="0.6"/><circle cx="12" cy="9.5" r="0.6"/>' + e;
  }

  /* Protein / Fish / Seafood — fish */
  if (n.indexOf('protein') !== -1 || n.indexOf('fish') !== -1 || n.indexOf('sea') !== -1 || n.indexOf('prawn') !== -1 || n.indexOf('shrimp') !== -1 || n.indexOf('catfish') !== -1 || n.indexOf('tilapia') !== -1) {
    return s + '<path d="M3 12s4-6 10-6c4 0 7 3 8 6-1 3-4 6-8 6-6 0-10-6-10-6z"/><circle cx="8" cy="12" r="0.9"/><path d="M17 9l4-3v12l-4-3"/>' + e;
  }

  /* Chicken / Turkey / Wings — drumstick */
  if (n.indexOf('chicken') !== -1 || n.indexOf('turkey') !== -1 || n.indexOf('wing') !== -1 || n.indexOf('drumstick') !== -1) {
    return s + '<path d="M15 3c3 0 5 2 5 5 0 2-1 3-2 4l-4 4c-1 1-2 2-4 2s-3-2-3-4c0-2 1-3 2-4l4-4c1-1 2-2 2-3z"/><circle cx="17" cy="8" r="1"/>' + e;
  }

  /* Beef / Goat / Meat */
  if (n.indexOf('beef') !== -1 || n.indexOf('meat') !== -1 || n.indexOf('goat') !== -1 || n.indexOf('steak') !== -1 || n.indexOf('assorted') !== -1 || n.indexOf('shaki') !== -1) {
    return s + '<path d="M4 9c0-2 2-4 5-4h6c3 0 5 2 5 4v6c0 2-2 4-5 4H9c-3 0-5-2-5-4z"/><circle cx="10" cy="12" r="1.8"/>' + e;
  }

  /* Shawarma / Wraps */
  if (n.indexOf('shawarma') !== -1 || n.indexOf('wrap') !== -1 || n.indexOf('roll') !== -1) {
    return s + '<path d="M5 6c0-1 1-2 2-2h10c1 0 2 1 2 2v12c0 1-1 2-2 2H7c-1 0-2-1-2-2z"/><path d="M8 8h8"/><path d="M8 12h8"/><path d="M8 16h8"/>' + e;
  }

  /* Suya / Grill / BBQ */
  if (n.indexOf('suya') !== -1 || n.indexOf('grill') !== -1 || n.indexOf('bbq') !== -1 || n.indexOf('barbecue') !== -1 || n.indexOf('kebab') !== -1 || n.indexOf('roast') !== -1) {
    return s + '<path d="M12 3v18"/><circle cx="12" cy="7" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="12" cy="17" r="2"/>' + e;
  }

  /* Pizza */
  if (n.indexOf('pizza') !== -1) {
    return s + '<path d="M12 3 3 20l18-8z"/><circle cx="9" cy="14" r="1"/><circle cx="14" cy="13" r="1"/><circle cx="12" cy="17" r="1"/>' + e;
  }

  /* Fast food / Burgers */
  if (n.indexOf('fast') !== -1 || n.indexOf('burger') !== -1 || n.indexOf('sandwich') !== -1) {
    return s + '<path d="M4 11h16"/><path d="M5 11a7 7 0 0 1 14 0"/><path d="M4 15h16"/><path d="M4 19h16"/>' + e;
  }

  /* Noodles */
  if (n.indexOf('noodle') !== -1 || n.indexOf('pasta') !== -1 || n.indexOf('spaghetti') !== -1 || n.indexOf('indomie') !== -1) {
    return s + '<path d="M7 5v14"/><path d="M10 5v14"/><path d="M13 5v14"/><path d="M16 5v14"/><path d="M5 8h14"/>' + e;
  }

  /* Sides / Fries / Plantain */
  if (n.indexOf('side') !== -1 || n.indexOf('fries') !== -1 || n.indexOf('chips') !== -1 || n.indexOf('plantain') !== -1 || n.indexOf('dodo') !== -1) {
    return s + '<path d="M5 11h14l-1 9H6z"/><path d="M8 11V6"/><path d="M12 11V5"/><path d="M16 11V6"/>' + e;
  }

  /* Snacks */
  if (n.indexOf('snack') !== -1 || n.indexOf('small') !== -1 || n.indexOf('bite') !== -1) {
    return s + '<circle cx="7" cy="9" r="2.8"/><circle cx="17" cy="9" r="2.8"/><circle cx="12" cy="16" r="2.8"/>' + e;
  }

  /* Ice cream / Parfait */
  if (n.indexOf('ice') !== -1 || n.indexOf('cream') !== -1 || n.indexOf('parfait') !== -1) {
    return s + '<path d="M8 9a4 4 0 0 1 8 0"/><path d="M8 9h8l-4 11z"/>' + e;
  }

  /* Pastries / Cakes / Bakery */
  if (n.indexOf('pastr') !== -1 || n.indexOf('cake') !== -1 || n.indexOf('bakery') !== -1 || n.indexOf('dessert') !== -1 || n.indexOf('bake') !== -1) {
    return s + '<path d="M5 12h14l-1.5 7h-11z"/><path d="M8 12V9a4 4 0 0 1 8 0v3"/><circle cx="12" cy="4.5" r="1.2"/>' + e;
  }

  /* Coffee / Tea */
  if (n.indexOf('coffee') !== -1 || n.indexOf('tea') !== -1) {
    return s + '<path d="M4 9h14v6a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4z"/><path d="M18 11h2a2 2 0 0 1 0 4h-2"/>' + e;
  }

  /* Beer / Wine / Bar */
  if (n.indexOf('beer') !== -1 || n.indexOf('wine') !== -1 || n.indexOf('spirit') !== -1 || n.indexOf('alcohol') !== -1 || n.indexOf('bar') !== -1 || n.indexOf('cocktail') !== -1) {
    return s + '<path d="M8 3h8l-1 6a3 3 0 0 1-3 3 3 3 0 0 1-3-3z"/><path d="M12 12v6"/><path d="M8 21h8"/>' + e;
  }

  /* Drinks / Juice / Yoghurt */
  if (n.indexOf('drink') !== -1 || n.indexOf('bever') !== -1 || n.indexOf('juice') !== -1 || n.indexOf('water') !== -1 || n.indexOf('smoothie') !== -1 || n.indexOf('yoghurt') !== -1) {
    return s + '<path d="M6 5h12l-1.5 14h-9z"/><path d="M5 9h14"/>' + e;
  }

  /* Groceries */
  if (n.indexOf('groc') !== -1 || n.indexOf('foodstuff') !== -1 || n.indexOf('essent') !== -1 || n.indexOf('market') !== -1) {
    return s + '<path d="M4 8h16l-1.5 12h-13z"/><path d="M9 8V6a3 3 0 0 1 6 0v2"/>' + e;
  }

  /* Breakfast */
  if (n.indexOf('breakfast') !== -1 || n.indexOf('morning') !== -1) {
    return s + '<circle cx="12" cy="12" r="7"/><path d="M12 9a3 3 0 0 1 3 3"/>' + e;
  }

  /* Salad / Veg / Fruit */
  if (n.indexOf('salad') !== -1 || n.indexOf('veg') !== -1 || n.indexOf('fruit') !== -1) {
    return s + '<path d="M11 20s-6-2-6-8c0-4 4-8 7-8s6 4 6 8c0 6-7 8-7 8z"/><path d="M11 20V8"/>' + e;
  }

  /* Combo / Pack */
  if (n.indexOf('combo') !== -1 || n.indexOf('pack') !== -1) {
    return s + '<rect x="3" y="4" width="8" height="8" rx="1.5"/><rect x="13" y="4" width="8" height="8" rx="1.5"/><rect x="3" y="14" width="8" height="8" rx="1.5"/><rect x="13" y="14" width="8" height="8" rx="1.5"/>' + e;
  }

  /* Extra / Add-ons */
  if (n.indexOf('extra') !== -1 || n.indexOf('add') !== -1) {
    return s + '<circle cx="12" cy="12" r="9"/><path d="M12 8v8"/><path d="M8 12h8"/>' + e;
  }

  /* Fallback — plate with cutlery */
  return s + '<path d="M4 3v7"/><path d="M7 3v7"/><path d="M5.5 10v11"/><circle cx="14" cy="12" r="5"/><path d="M21 3v18"/>' + e;
}
/* ============ Soft tap feedback ============ */
function softTap(element, ms, callback) {
  if (!element || element._tapping) return;
  if (typeof callback !== 'function') return;
  element._tapping = true;
  var prevOpacity = element.style.opacity || '';
  element.style.transition = 'opacity .15s ease';
  element.style.opacity = '0.55';
  element.style.pointerEvents = 'none';
  setTimeout(function () {
    element._tapping = false;
    element.style.opacity = prevOpacity;
    element.style.pointerEvents = '';
    callback();
  }, ms || 200);
}
/* Toggle floating support button */
  var supportBtn = document.getElementById('floating-support-btn');
  if (supportBtn) {
    if (name === 'customer-app' || name === 'restaurant-page') {
      supportBtn.style.display = 'flex';
    } else {
      supportBtn.style.display = 'none';
    }
  }
  
function initTapFeedback() {
  document.addEventListener('click', function (e) {
    var el = e.target.closest('button, a');
    if (!el) return;
    if (el.disabled) return;
    if (el.classList.contains('chip')) return;
    if (el.closest('#bottom-nav')) return;
    if (el.closest('#floating-support-btn')) return; // Handled by app-support.js

    // Visual feedback only, don't block the click
    el.style.transition = 'transform 0.1s ease, opacity 0.1s ease';
    el.style.opacity = '0.6';
    el.style.transform = 'scale(0.96)';

    setTimeout(function () {
      el.style.opacity = '';
      el.style.transform = '';
    }, 150);
  }, true);
}
/* ============ Draggable Support Button Logic ============ */
function makeSupportBtnDraggable(btn) {
  var isDragging = false;
  var hasMoved = false;
  var startX, startY, initialLeft, initialTop;

  btn.addEventListener('click', function(e) {
    if (hasMoved) {
      e.preventDefault();
      e.stopPropagation();
      hasMoved = false;
    } else if (!isDragging) {
      e.preventDefault();
      if (typeof openSupport === 'function') openSupport();
    }
  });

  btn.addEventListener('touchstart', function(e) {
    isDragging = true;
    hasMoved = false;
    var touch = e.touches[0];
    startX = touch.clientX;
    startY = touch.clientY;
    
    var rect = btn.getBoundingClientRect();
    initialLeft = rect.left;
    initialTop = rect.top;
    
    btn.style.animation = 'none';
    btn.style.transition = 'none';
  }, { passive: true });

  btn.addEventListener('touchmove', function(e) {
    if (!isDragging) return;
    e.preventDefault(); // Stops page scroll
    
    var touch = e.touches[0];
    var dx = touch.clientX - startX;
    var dy = touch.clientY - startY;

    if (Math.abs(dx) > 5 || Math.abs(dy) > 5) hasMoved = true;

    var newX = initialLeft + dx;
    var newY = initialTop + dy;

    var maxX = window.innerWidth - btn.offsetWidth - 10;
    var maxY = window.innerHeight - btn.offsetHeight - 10;
    newX = Math.max(10, Math.min(newX, maxX));
    newY = Math.max(10, Math.min(newY, maxY));

    btn.style.left = newX + 'px';
    btn.style.top = newY + 'px';
    btn.style.right = 'auto';
    btn.style.bottom = 'auto';
  }, { passive: false });

  btn.addEventListener('touchend', function() {
    isDragging = false;
    btn.style.animation = 'float-bounce 2.5s infinite ease-in-out';
    btn.style.transition = 'all 0.3s cubic-bezier(0.25, 0.8, 0.25, 1)';
    
    var rect = btn.getBoundingClientRect();
    if (rect.left < window.innerWidth / 2) {
      btn.style.left = '16px';
    } else {
      btn.style.left = (window.innerWidth - btn.offsetWidth - 16) + 'px';
    }
    if (rect.top > window.innerHeight - 100) {
      btn.style.top = (window.innerHeight - btn.offsetHeight - 100) + 'px';
    }
  });
}