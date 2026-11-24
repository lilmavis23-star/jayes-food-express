'use strict';
/* Munch Express — vendor bottom navigation.
   Put this script just before app-init.js (after vendor-app.js, app-vendor-orders.js,
   app-vendor-order-details.js and vendor-settings.js).
   On vendor screens it hides the customer tabs (Home / Restaurants / Cart / Vendor)
   and shows Dashboard / Orders / Menu / Settings instead.
   To roll back: remove the <script> line for this file. */

/* nav tab for each vendor screen (the food form has no tab, the nav hides there) */
var VN_TABS = {
  'screen-vendor-dashboard': 'dash',
  'screen-vendor-orders': 'orders',
  'screen-menu-manager': 'menu',
  'screen-restaurant-settings': 'set',
  'screen-opening-hours': 'set',
  'screen-whatsapp-settings': 'set'
};
var VN_ALL = { 'screen-food-form': true };
for (var _vnK in VN_TABS) { if (VN_TABS.hasOwnProperty(_vnK)) VN_ALL[_vnK] = true; }

var VN_ICONS = {
  dash: '<rect x="3" y="3" width="7" height="9" rx="1"/><rect x="14" y="3" width="7" height="5" rx="1"/><rect x="14" y="12" width="7" height="9" rx="1"/><rect x="3" y="16" width="7" height="5" rx="1"/>',
  orders: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/>',
  menu: '<path d="M3 2v7c0 1.1.9 2 2 2h4a2 2 0 0 0 2-2V2"/><path d="M7 2v20"/><path d="M21 15V2a5 5 0 0 0-5 5v6c0 1.1.9 2 2 2h3zm0 0v7"/>',
  set: '<line x1="21" y1="4" x2="14" y2="4"/><line x1="10" y1="4" x2="3" y2="4"/><line x1="21" y1="12" x2="12" y2="12"/><line x1="8" y1="12" x2="3" y2="12"/><line x1="21" y1="20" x2="16" y2="20"/><line x1="12" y1="20" x2="3" y2="20"/><line x1="14" y1="2" x2="14" y2="6"/><line x1="8" y1="10" x2="8" y2="14"/><line x1="16" y1="18" x2="16" y2="22"/>'
};

var VN_CSS = [
  'body.vendor-mode #bottom-nav,body.vendor-mode #floating-support-btn,body.vendor-mode footer{display:none !important}',
  'body.vendor-mode .screen.active{padding-bottom:calc(92px + env(safe-area-inset-bottom))}',
  'body.vendor-mode #screen-food-form.active{padding-bottom:24px}',
  'body.vendor-mode .sticky-vendor-footer{bottom:0 !important}',
  '#vn-nav{display:none;position:fixed;left:0;right:0;bottom:0;z-index:50;background:#fff;border-top:1px solid #ECE8E2;box-shadow:0 -6px 20px rgba(43,47,51,.07);padding-bottom:env(safe-area-inset-bottom)}',
  '#vn-nav .vn-in{max-width:560px;margin:0 auto;display:flex}',
  '#vn-nav button{flex:1;position:relative;display:flex;flex-direction:column;align-items:center;gap:3px;padding:9px 4px 8px;font-size:11px;font-weight:700;color:#6B7280}',
  '#vn-nav button.on{color:#D95D00}',
  '#vn-nav button.on:before{content:"";position:absolute;top:0;left:30%;right:30%;height:3px;border-radius:0 0 4px 4px;background:#F97316}',
  '#vn-nav svg{display:block}',
  '.vn-badge{position:absolute;top:3px;left:calc(50% + 6px);min-width:18px;height:18px;padding:0 5px;border-radius:999px;background:#EF4444;color:#fff;font-size:11px;font-weight:800;display:grid;place-items:center;border:2px solid #fff}'
].join('\n');

(function () {
  if (document.getElementById('vn-style')) return;
  var s = document.createElement('style');
  s.id = 'vn-style';
  s.textContent = VN_CSS;
  document.head.appendChild(s);
})();

function vnIcon(key) {
  return '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + VN_ICONS[key] + '</svg>';
}

function vnEnsure() {
  var nav = document.getElementById('vn-nav');
  if (nav) return nav;
  var items = [
    ['dash', 'Dashboard', 'vnDash()'],
    ['orders', 'Orders', 'vnOrders()'],
    ['menu', 'Menu', 'vnMenu()'],
    ['set', 'Settings', 'vnSettings()']
  ];
  var h = '<div class="vn-in">';
  for (var i = 0; i < items.length; i++) {
    h += '<button data-k="' + items[i][0] + '" onclick="' + items[i][2] + '">' + vnIcon(items[i][0]) + '<span>' + items[i][1] + '</span>' +
      (items[i][0] === 'orders' ? '<span class="vn-badge" id="vn-badge" style="display:none">0</span>' : '') + '</button>';
  }
  nav = document.createElement('nav');
  nav.id = 'vn-nav';
  nav.innerHTML = h + '</div>';
  document.body.appendChild(nav);
  return nav;
}

function vnActiveId() {
  var s = document.querySelector('.screen.active');
  return s ? s.id : '';
}

function vnSetActive(key) {
  var nav = document.getElementById('vn-nav');
  if (!nav) return;
  var bs = nav.querySelectorAll('button');
  for (var i = 0; i < bs.length; i++) bs[i].classList.toggle('on', bs[i].getAttribute('data-k') === key);
}

/* orders waiting to be accepted */
function vnBadge() {
  var b = document.getElementById('vn-badge');
  if (!b) return;
  var n = 0;
  if (typeof cachedOrders !== 'undefined' && cachedOrders && cachedOrders.length) {
    for (var i = 0; i < cachedOrders.length; i++) {
      if ((cachedOrders[i].status || 'awaiting') === 'awaiting') n++;
    }
  }
  b.textContent = n > 9 ? '9+' : String(n);
  b.style.display = n ? '' : 'none';
}

function vnSync() {
  var id = vnActiveId();
  var inVendor = !!VN_ALL[id];
  var key = VN_TABS[id];
  var orderOpen = (id === 'screen-vendor-orders' && typeof currentOrderId !== 'undefined' && currentOrderId);
  var showNav = !!key && !orderOpen;
  document.body.classList.toggle('vendor-mode', inVendor);
  if (showNav) {
    var nav = vnEnsure();
    nav.style.display = 'block';
    vnSetActive(key);
    vnBadge();
  } else {
    var n = document.getElementById('vn-nav');
    if (n) n.style.display = 'none';
  }
}

function vnDash() {
  if (vnActiveId() === 'screen-vendor-dashboard') { window.scrollTo({ top: 0, behavior: 'smooth' }); return; }
  showVendorDashboard();
}
function vnOrders() { openVendorOrders(); }
function vnMenu() { openMenuManager(); }
function vnSettings() { openRestaurantSettings(); }

/* keep the nav in step with every screen change */
(function () {
  var a = window.showScreen;
  if (typeof a === 'function') {
    window.showScreen = function () { var r = a.apply(this, arguments); vnSync(); return r; };
  }
  var b = window.showVendorDashboard;
  if (typeof b === 'function') {
    window.showVendorDashboard = function () { var r = b.apply(this, arguments); vnSync(); return r; };
  }
  var c = window.renderVendorOrdersScreen;
  if (typeof c === 'function') {
    window.renderVendorOrdersScreen = function () { var r = c.apply(this, arguments); vnSync(); return r; };
  }
  setInterval(function () { if (document.body.classList.contains('vendor-mode')) vnBadge(); }, 2500);
})();
