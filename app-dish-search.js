'use strict';
/* Munch Express — dish search on Home.
   Typing "jollof" now also lists matching dishes (with a + button) above the restaurants.
   Also makes the loading placeholders match the new two-column restaurant cards.
   No existing file is edited. */
(function () {

  var css = [
    '#dish-results{margin:4px 0 8px}',
    '.dr-head{display:flex;justify-content:space-between;align-items:center;font-size:15px;font-weight:800;color:#2F6F63;margin:10px 0;border-left:4px solid #F97316;padding-left:10px}',
    '.dr-head b{font-size:12px;background:#F97316;color:#fff;min-width:22px;height:22px;border-radius:11px;display:grid;place-items:center;padding:0 6px}',
    '.dr-row{display:flex;gap:10px;align-items:center;background:#fff;border:1px solid #EFEAE3;border-radius:16px;padding:10px;margin-bottom:10px;box-shadow:0 2px 10px rgba(0,0,0,.04)}',
    '.dr-row.closed{opacity:.6}',
    '.dr-main{display:flex;gap:12px;align-items:center;flex:1;min-width:0;cursor:pointer}',
    '.dr-img{width:64px;height:64px;flex:0 0 64px;border-radius:12px;overflow:hidden;background:#F4F1EC;display:grid;place-items:center;font-size:28px}',
    '.dr-img .rest-thumb,.dr-img img{width:100%;height:100%;object-fit:cover;border-radius:0;display:block}',
    '.dr-info{min-width:0}',
    '.dr-info h4{margin:0;font-size:15px;font-weight:800;color:#1A1A1A;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
    '.dr-rest{margin:2px 0 0;font-size:12px;color:#6B7280;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
    '.dr-price{margin:3px 0 0;font-size:14px;font-weight:800;color:#C2410C}',
    '.dr-row .mi-right{height:auto;flex:none}',
    /* loading placeholders: two columns, like the real cards */
    '#restaurant-list:has(> .skeleton-card){display:grid;grid-template-columns:1fr 1fr;gap:12px}',
    '#restaurant-list>.skeleton-card{margin:0}',
    '#restaurant-list>.skeleton-card .skel-cover{aspect-ratio:4/3}'
  ].join('');
  var st = document.createElement('style');
  st.textContent = css;
  document.head.appendChild(st);

  function box() {
    var b = document.getElementById('dish-results');
    if (b) return b;
    var ctrl = document.getElementById('restaurant-controls');
    if (!ctrl || !ctrl.parentNode) return null;
    b = document.createElement('div');
    b.id = 'dish-results';
    ctrl.parentNode.insertBefore(b, ctrl.nextSibling);
    return b;
  }

  function control(p, r) {
    var id = esc(p.id);
    if (!isRestaurantOpen(r) || p.available === false) {
      return '<span class="unavail-tag">' + (p.available === false ? 'Unavailable' : 'Closed') + '</span>';
    }
    var q = cartQty(p.id);
    if (q > 0) {
      return '<div class="stepper"><button onclick="changeQty(\'' + id + '\',-1)">\u2212</button><span class="qty">' + q +
             '</span><button onclick="addToCart(\'' + id + '\')">+</button></div>';
    }
    return '<button class="add-btn" onclick="addToCart(\'' + id + '\')">+</button>';
  }

  function rowHTML(h) {
    var p = h.p, r = h.r;
    var open = isRestaurantOpen(r);
    return '<div class="dr-row' + (open ? '' : ' closed') + '" data-product-id="' + esc(p.id) + '">' +
      '<div class="dr-main" onclick="drOpen(\'' + esc(p.id) + '\')">' +
        '<div class="dr-img">' + imageHTML(p.image, 'rest-thumb') + '</div>' +
        '<div class="dr-info"><h4>' + esc(p.name) + '</h4>' +
        '<p class="dr-rest">' + esc(r.name) + ' \u00b7 ' + esc(r.deliveryTime || '30\u201345 min') + '</p>' +
        '<p class="dr-price">' + money(p.price) + '</p></div>' +
      '</div>' +
      '<div class="mi-right">' + control(p, r) + '</div></div>';
  }

  function render() {
    var b = box();
    if (!b) return;
    var raw = (typeof state !== 'undefined' && state.search) ? String(state.search).trim() : '';
    var q = raw.toLowerCase();
    if (q.length < 2 || typeof SupaData === 'undefined' || !state.dataLoaded) {
      b.innerHTML = '';
      b.style.display = 'none';
      return;
    }

    var city = getSelectedCity();
    var rs = {};
    getVisibleRestaurants().forEach(function (r) {
      if (r.approved !== true) return;
      if (city && (r.city || 'Ijebu Ode') !== city) return;
      rs[r.id] = r;
    });

    var toks = q.split(/\s+/);
    var hits = [];
    SupaData.getProducts().forEach(function (p) {
      var r = rs[p.restaurantId];
      if (!r) return;
      var name = String(p.name || '').toLowerCase();
      var hay = name + ' ' + String(p.description || '').toLowerCase() + ' ' + String(p.category || '').toLowerCase();
      for (var t = 0; t < toks.length; t++) {
        if (hay.indexOf(toks[t]) === -1) return;
      }
      var pos = name.indexOf(toks[0]);
      hits.push({ p: p, r: r, closed: isRestaurantOpen(r) ? 0 : 1, rank: pos === 0 ? 0 : (pos > -1 ? 1 : 2) });
    });

    if (!hits.length) {
      b.innerHTML = '';
      b.style.display = 'none';
      return;
    }
    hits.sort(function (a, c) {
      return (a.closed - c.closed) || (a.rank - c.rank) || String(a.p.name).localeCompare(String(c.p.name));
    });
    hits = hits.slice(0, 12);

    var h = '<div class="dr-head"><span>Dishes for \u201c' + esc(raw) + '\u201d</span><b>' + hits.length + '</b></div>';
    for (var i = 0; i < hits.length; i++) h += rowHTML(hits[i]);
    b.innerHTML = h;
    b.style.display = '';

    /* no restaurant name matched, but dishes did: drop the "no restaurants match" message */
    var list = document.getElementById('restaurant-list');
    if (list && list.querySelector('.empty-state')) list.innerHTML = '';
    var head = document.getElementById('all-head');
    if (head && list && !list.children.length) head.style.display = 'none';
  }

  window.drOpen = function (id) {
    var p = getProduct(id);
    if (!p) return;
    if (typeof openDishSheet === 'function') openDishSheet(id);
    else openRestaurantPage(p.restaurantId);
  };

  window.drRefresh = function () {
    var rows = document.querySelectorAll('#dish-results .dr-row');
    for (var i = 0; i < rows.length; i++) {
      var p = getProduct(rows[i].getAttribute('data-product-id'));
      var r = p ? getRestaurant(p.restaurantId) : null;
      var right = rows[i].querySelector('.mi-right');
      if (p && r && right) right.innerHTML = control(p, r);
    }
  };

  /* every time the restaurant list redraws (typing, filters, city change) the dish list follows */
  var origList = window.renderRestaurantList;
  window.renderRestaurantList = function () {
    origList.apply(this, arguments);
    try { render(); } catch (e) { try { console.warn('[Munch dish search]', e); } catch (e2) {} }
  };

  /* keep the + / stepper in sync when the cart changes */
  var origBadge = window.updateCartBadge;
  window.updateCartBadge = function () {
    if (typeof origBadge === 'function') origBadge.apply(this, arguments);
    try { window.drRefresh(); } catch (e) {}
  };
})();
