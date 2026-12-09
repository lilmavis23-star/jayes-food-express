'use strict';
/* Munch Express — polish pack.
   1) Cart: dish photos, cleaner line cards, sticky Checkout bar, delivery note.
   2) Checkout (all 3 steps): cleaner cards, calmer summary, bigger bank details, clearer receipt box,
      main button stays visible at the bottom.
   3) Menu page: Share button (WhatsApp / any app) and the real rating in the header.
   No existing file is edited. */
(function () {

  var css = [
    /* ---------- cart ---------- */
    '#cart-body .cart-line{display:grid;grid-template-columns:auto 1fr auto;grid-template-areas:"thumb info side" "thumb step side";gap:8px 12px;align-items:center;padding:12px;border:1px solid #EFEAE3;border-radius:16px;box-shadow:0 2px 10px rgba(0,0,0,.04)}',
    '#cart-body .cl-thumb{grid-area:thumb;width:60px;height:60px;border-radius:12px;overflow:hidden;background:#F4F1EC;display:grid;place-items:center;font-size:26px}',
    '#cart-body .cl-thumb .rest-thumb,#cart-body .cl-thumb img{width:100%;height:100%;object-fit:cover;border-radius:0;display:block}',
    '#cart-body .cl-info{grid-area:info;min-width:0}',
    '#cart-body .cl-info h4{font-size:15px;font-weight:800;color:#1A1A1A;word-break:break-word}',
    '#cart-body .cart-line .stepper{grid-area:step;justify-self:start;height:36px}',
    '#cart-body .cart-line .stepper button{width:30px;height:30px}',
    '#cart-body .cl-side{grid-area:side;align-self:stretch;justify-content:space-between}',
    '#cart-body .cart-line .lt{font-size:15px;color:#1A1A1A}',
    '#cart-body .totals{border:1px solid #EFEAE3;border-radius:16px;box-shadow:0 2px 10px rgba(0,0,0,.04);padding:14px 16px}',
    '#cart-body .totals .row{color:#4B5563;padding:5px 0}',
    '#cart-body .totals .grand{font-size:20px;color:#2F6F63}',
    '#cart-body .cart-note{margin:10px 4px 0;font-size:12px;color:#6B7280;text-align:center}',
    '#cart-body .btn-row{position:sticky;bottom:0;z-index:5;background:linear-gradient(0deg,#FAFAF7 70%,rgba(250,250,247,0));padding:14px 0 6px}',
    '#cart-body .btn-row .btn{height:52px;font-size:16px;border-radius:14px}',

    /* ---------- checkout ---------- */
    '#checkout-body .form-card{border:1px solid #EFEAE3 !important;border-radius:18px !important;box-shadow:0 2px 10px rgba(0,0,0,.04)}',
    '#checkout-body .form-card h3{display:flex;align-items:center;gap:8px;font-size:13px !important;letter-spacing:.08em;color:#2F6F63}',
    '#checkout-body .form-card h3:before{content:"";width:4px;height:16px;border-radius:2px;background:#F97316;flex:none}',
    '#checkout-body .field input,#checkout-body .field textarea{border-radius:14px;padding:14px}',
    '#checkout-body .radio-card{border-radius:14px;padding:14px}',
    '#checkout-body .row-between{border-bottom:none !important;padding:7px 0 !important}',
    '#checkout-body .form-card div[style*="border-radius:12px"] .row-between{border-bottom:1px dashed #E7E2DA !important}',
    '#checkout-body .form-card div[style*="border-radius:12px"] .row-between:last-child{border-bottom:none !important}',
    '#checkout-body .form-card div[style*="border-radius:12px"] .row-between:last-child .rt{font-size:21px !important;color:#1A1A1A;letter-spacing:2px !important}',
    '#checkout-body .form-card>p strong{color:#C2410C;font-size:18px}',
    '#checkout-body .btn-teal{border-radius:14px;height:48px}',
    '#checkout-body>.btn-block{position:sticky;bottom:calc(8px + env(safe-area-inset-bottom));z-index:5;border-radius:16px !important;box-shadow:0 8px 20px rgba(217,93,0,.35)}',
    '#receipt-preview{border:2px dashed #F5B48A !important;background:#FFF8F3 !important;border-radius:16px !important;padding:28px 16px !important}',
    '#receipt-preview:before{content:"\\1F4F8";display:block;font-size:34px;margin-bottom:6px}',

    /* ---------- menu page: share button ---------- */
    '#screen-restaurant-page .mx-share{width:38px;height:38px;border-radius:12px;background:#E5F0ED;border:none;color:#2F6F63;display:grid;place-items:center;cursor:pointer;flex:none}'
  ].join('');
  var st = document.createElement('style');
  st.textContent = css;
  document.head.appendChild(st);

  /* ---------- cart: photos + delivery note ---------- */
  function decorateCart() {
    var body = document.getElementById('cart-body');
    if (!body) return;
    var lines = body.querySelectorAll('.cart-line');
    for (var i = 0; i < lines.length; i++) {
      var line = lines[i];
      if (line.querySelector('.cl-thumb')) continue;
      var btn = line.querySelector('.stepper button');
      var m = btn ? /'([^']+)'/.exec(btn.getAttribute('onclick') || '') : null;
      var p = m ? getProduct(m[1]) : null;
      if (!p) continue;
      var t = document.createElement('div');
      t.className = 'cl-thumb';
      t.innerHTML = imageHTML(p.image, 'rest-thumb');
      line.insertBefore(t, line.firstChild);
    }
    var totals = body.querySelector('.totals');
    if (totals && !body.querySelector('.cart-note') && !/delivery/i.test(totals.textContent || '')) {
      var n = document.createElement('p');
      n.className = 'cart-note';
      n.textContent = 'Delivery fee (if any) is added at checkout.';
      totals.parentNode.insertBefore(n, totals.nextSibling);
    }
  }
  var origCart = window.renderCart;
  if (typeof origCart === 'function') {
    window.renderCart = function () {
      origCart.apply(this, arguments);
      try { decorateCart(); } catch (e) { try { console.warn('[Munch polish]', e); } catch (e2) {} }
    };
  }

  /* ---------- menu page: share + real rating ---------- */
  var SHARE_SVG = '<svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12v7a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-7"/><polyline points="16 6 12 2 8 6"/><line x1="12" y1="2" x2="12" y2="15"/></svg>';

  window.shareRestaurant = function () {
    var r = getRestaurant(state.currentRestaurantId);
    if (!r) return;
    var url = 'https://munchxpress.com.ng/?r=' + encodeURIComponent(r.slug || r.id);
    var text = 'Order from ' + r.name + ' on Munch Express \ud83c\udf7d\ufe0f';
    if (navigator.share) {
      navigator.share({ title: r.name, text: text, url: url }).catch(function () {});
      return;
    }
    window.open('https://wa.me/?text=' + encodeURIComponent(text + '\n' + url), '_blank');
  };

  function decorateMenu() {
    var top = document.querySelector('#screen-restaurant-page .mx-top');
    if (top && !top.querySelector('.mx-share')) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'mx-share';
      b.setAttribute('aria-label', 'Share this restaurant');
      b.innerHTML = SHARE_SVG;
      b.onclick = window.shareRestaurant;
      var info = top.querySelector('.mx-infobtn');
      if (info) top.insertBefore(b, info); else top.appendChild(b);
    }
    var rate = document.querySelector('#screen-restaurant-page .mx-rate');
    if (rate && !rate.getAttribute('data-real')) {
      var r = getRestaurant(state.currentRestaurantId);
      if (r) {
        rate.setAttribute('data-real', '1');
        var n = r.ratingCount || 0;
        var cat = esc(r.category || '');
        rate.innerHTML = (n > 0
          ? '<span class="star">\u2605</span> ' + toNum(r.rating).toFixed(1) + ' <small style="font-weight:700;opacity:.65">(' + n + ')</small>'
          : '<span class="rc-new">NEW</span>') + (cat ? ' \u00b7 ' + cat : '');
      }
    }
  }

  var t = null;
  var scr = document.getElementById('screen-restaurant-page');
  if (scr && typeof MutationObserver !== 'undefined') {
    new MutationObserver(function () {
      clearTimeout(t);
      t = setTimeout(function () {
        try { decorateMenu(); } catch (e) { try { console.warn('[Munch polish]', e); } catch (e2) {} }
      }, 80);
    }).observe(scr, { childList: true, subtree: true });
  }
})();
