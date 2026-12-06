'use strict';
/* Munch Express - WELCOME OFFER + "delivery fee is only shown at checkout".

- New account holders: free delivery + 15% off the food on their first order
  (the 15% applies to up to N30,000 of food). The database enforces this; this file only SHOWS it.
- Guests stay guests: nothing about them is saved on the phone.
- The delivery fee is removed from every customer page except checkout.

Load order in index.html: … app-customer-menu.js, app-checkout.js, app-customer-account.js,
app-chatbot.js, then THIS file, then app-init.js.
Roll back: remove this script line. */

var WELCOME = { eligible: false, pct: 0.15, cap: 30000, loaded: false };

function welcomeIsCustomer() {
try { return !!(window._cust && window._cust.kind === 'customer'); } catch (e) { return false; }
}
function welcomeEligible() { return !!(WELCOME.eligible && welcomeIsCustomer()); }
function welcomePct() { return Math.round(WELCOME.pct * 100); }
function welcomeDiscount(food) {
return Math.round(Math.min(Number(food) || 0, WELCOME.cap) * WELCOME.pct);
}

/* ask the database (the real source of truth) */
function welcomeLoad() {
if (!welcomeIsCustomer()) { WELCOME.eligible = false; WELCOME.loaded = true; return Promise.resolve(WELCOME); }
return sb.rpc('welcome_offer_status').then(function (res) {
var d = res && res.data;
if (res && !res.error && d && typeof d === 'object') {
WELCOME.eligible = d.eligible === true;
if (Number(d.pct) > 0) WELCOME.pct = Number(d.pct);
if (Number(d.cap) > 0) WELCOME.cap = Number(d.cap);
} else {
WELCOME.eligible = false;
}
WELCOME.loaded = true;
return WELCOME;
}, function () { WELCOME.eligible = false; WELCOME.loaded = true; return WELCOME; });
}

/* ––––– styles (injected once) ––––– */
var WO_CSS = [
'.wo-nudge{display:flex;align-items:center;gap:12px;background:linear-gradient(135deg,#12302B,#2F6B62);color:#fff;border-radius:16px;padding:14px 14px 14px 16px;margin:12px 0}',
'.wo-nudge .wo-ico{font-size:26px;line-height:1;flex:none}',
'.wo-nudge div{flex:1;min-width:0}',
'.wo-nudge b{display:block;font-size:14px;font-weight:800;line-height:1.25}',
'.wo-nudge small{display:block;font-size:12px;color:#CFE9E3;margin-top:3px;line-height:1.35}',
'.wo-nudge button{flex:none;background:#F97316;color:#fff;font-weight:800;font-size:13px;padding:10px 14px;border-radius:12px}',
'.wo-ok{display:flex;align-items:center;gap:10px;background:#E5F3EB;color:#2E7D52;border-radius:14px;padding:12px 14px;margin:0 0 14px;font-size:13.5px;font-weight:700}',
'.wo-card{background:linear-gradient(135deg,#0B0B0D,#12302B 60%,#2F6B62 150%);color:#fff;border-radius:20px;padding:16px 18px;margin-bottom:14px;display:flex;gap:12px;align-items:center}',
'.wo-card .wo-ico{font-size:30px}',
'.wo-card b{display:block;font-size:15px;font-weight:800}',
'.wo-card small{display:block;font-size:12.5px;color:#CFE9E3;margin-top:3px;line-height:1.35}',
'.totals .row.wo-row{color:#2E7D52;font-weight:700}',
'.wo-note{font-size:12.5px;color:#6B7280;margin:10px 0 0}',
'.row-between .wo-free{color:#2E7D52;font-weight:800}',
'.row-between .wo-old{color:#9CA3AF;text-decoration:line-through;margin-right:6px;font-weight:600}'
].join('\n');
(function () {
var s = document.createElement('style');
s.id = 'wo-style';
s.textContent = WO_CSS;
document.head.appendChild(s);
})();

/* ––––– pieces other files use ––––– */
function welcomeSignup() {
try { if (typeof closeCart === 'function') closeCart(); } catch (e) {}
try { if (typeof closeCheckout === 'function') closeCheckout(); } catch (e2) {}
if (typeof openCustAuth === 'function') openCustAuth('signup');
}

/* guests see the offer; eligible customers see a confirmation; everyone else sees nothing */
function welcomeNudgeHTML(where) {
if (welcomeEligible()) {
if (where !== 'checkout') return '';
return '<div class="wo-ok"><span>\ud83c\udf81</span><span>Welcome offer applied: free delivery + ' + welcomePct() + '% off your food</span></div>';
}
if (welcomeIsCustomer()) return '';   // logged in, offer already used
return '<div class="wo-nudge"><span class="wo-ico">\ud83c\udf81</span><div><b>New here? Get free delivery + ' + welcomePct() + '% off</b>' +
'<small>Create a free account and your first order gets both (the ' + welcomePct() + '% applies to up to ' + woNaira(WELCOME.cap) + ' of food).</small></div>' +
'<button type="button" onclick="welcomeSignup()">Sign up</button></div>';
}
function woNaira(n) {
return '\u20a6' + String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}
function welcomeAccountCard() {
if (!welcomeEligible()) return '';
return '<div class="wo-card"><span class="wo-ico">\ud83c\udf81</span><div><b>Your welcome offer is ready</b>' +
'<small>Free delivery + ' + welcomePct() + '% off the food on your first order (on up to ' + woNaira(WELCOME.cap) + ' of food).</small></div></div>';
}

/* ––––– the cart: NO delivery fee here (it is shown at checkout) ––––– */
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

var elig = welcomeEligible();
var disc = elig ? welcomeDiscount(data.foodTotal) : 0;
var sub = data.foodTotal - disc + (data.disposableFee || 0) + (data.serviceFee || 0);

el.innerHTML =
'<p class="cart-rest">Ordering from <strong>' + esc(r ? r.name : 'Restaurant') + '</strong></p>' +
linesHTML +
welcomeNudgeHTML('cart') +
'<div class="totals">' +
'<div class="row"><span>Food Total</span><span>' + money(data.foodTotal) + '</span></div>' +
(disc > 0 ? '<div class="row wo-row"><span>Welcome offer \u00b7 ' + welcomePct() + '% off</span><span>\u2212' + money(disc) + '</span></div>' : '') +
(data.disposableFee > 0 ? '<div class="row"><span>Disposable Pack</span><span>' + money(data.disposableFee) + '</span></div>' : '') +
(data.serviceFee > 0 ? '<div class="row"><span>Service Fee</span><span>' + money(data.serviceFee) + '</span></div>' : '') +
'<div class="row grand"><span>' + (elig ? 'Total' : 'Subtotal') + '</span><span>' + money(sub) + '</span></div>' +
'<p class="wo-note">' + (elig ? '\ud83c\udf81 Free delivery is included with your welcome offer.' : 'Delivery is calculated at checkout.') + '</p>' +
'</div>' +
'<div class="btn-row">' +
'<button class="btn btn-outline" onclick="clearCartWithConfirm()">Clear</button>' +
'<button class="btn btn-orange" onclick="openCheckout()">Checkout \u2192</button>' +
'</div>' +
'<p class="mt14" style="text-align:center"><button class="btn-ghost" onclick="closeCart()">Continue shopping</button></p>';
}

/* ––––– restaurant cards on Home: no delivery fee ––––– */
function buildRestaurantCard(r) {
var open = isRestaurantOpen(r);
var img;
if (isImageSrc(r.image)) {
img = '<img class="gc-bg" src="' + esc(r.image) + '" alt="" loading="lazy"><img class="gc-fg" src="' + esc(r.image) + '" alt="" loading="lazy">';
} else {
img = '<span class="gc-emoji">' + esc(r.image || '\ud83c\udf7d\ufe0f') + '</span>';
}
var heart = (typeof HEART_SVG !== 'undefined') ? HEART_SVG : '';
var liked = (typeof isLiked === 'function') && isLiked(r.id);
var s = '<article class="gc' + (open ? '' : ' closed') + '" onclick="openRestaurantPage(\'' + esc(r.id) + '\')">';
s += '<div class="gc-img">' + img + statusTag(open) +
'<button class="heart' + (liked ? ' on' : '') + '" data-id="' + esc(r.id) + '" onclick="toggleLike(event,\'' + esc(r.id) + '\')" aria-label="Like">' + heart + '</button></div>';
s += '<div class="gc-body"><h3>' + esc(r.name) + '</h3><p>' + esc(r.category || 'Food') + ' \u00b7 ' + esc(r.deliveryTime || '30\u201345 min') + '</p>';
s += '<div class="gc-foot">' + ratingBit(r) + '</div></div></article>';
return s;
}

/* ––––– remove the delivery fee from the restaurant page and the dish sheet ––––– */
function welcomeStripFees(root) {
if (!root) return;
var nodes = root.querySelectorAll('.mx-pill, .ds-chips span');
for (var i = 0; i < nodes.length; i++) {
var t = nodes[i].textContent || '';
if (t.indexOf('\ud83d\udef5') !== -1) nodes[i].parentNode.removeChild(nodes[i]);
}
}
(function () {
var rp = window.renderRestaurantPage;
if (typeof rp === 'function') {
window.renderRestaurantPage = function () {
var out = rp.apply(this, arguments);
welcomeStripFees(document.getElementById('screen-restaurant-page'));
return out;
};
}
var ds = window.openDishSheet;
if (typeof ds === 'function') {
window.openDishSheet = function () {
var out = ds.apply(this, arguments);
welcomeStripFees(document.getElementById('dish-sheet'));
return out;
};
}
})();

/* ––––– keep the offer in step with who is logged in ––––– */
function welcomeRefreshUi() {
try {
var ov = document.getElementById('cart-overlay');
if (ov && ov.classList.contains('open') && typeof renderCart === 'function') renderCart();
var acc = document.getElementById('screen-account');
if (acc && acc.classList.contains('active') && typeof custRenderAccount === 'function') custRenderAccount();
if (typeof caSyncPromo === 'function') caSyncPromo();
} catch (e) {}
}
(function () {
var orig = window.custLoad;
if (typeof orig !== 'function') return;
window.custLoad = function () {
return orig.apply(this, arguments).then(function (c) {
return welcomeLoad().then(function () { welcomeRefreshUi(); return c; });
});
};
})();