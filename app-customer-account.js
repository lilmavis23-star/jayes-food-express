'use strict';
/* Munch Express - customer accounts.
Adds: customer signup + login, an Account tab (profile, saved locations with map pin, shortcuts),
a 5-tab bottom nav (Home / Restaurants / Cart / Orders / Account), checkout prefill,
order linking and the guest promo slide.
Load this AFTER app-core.js and app-customer-menu.js, e.g. right before app-init.js.
Roll back: remove its <script> line from index.html. */

var _cust = null;          /* { kind: 'guest' | 'customer' | 'other', user, profile } */
var _custAddr = [];
var _custAuthMode = 'login';
var _caSignupReferralCode = '';
var _caMunchcash = null;
var _caMunchcashLoading = false;
var _caMunchcashError = false;
function caGetReferralCode() {
  var code = '';

  try {
    var params = new URLSearchParams(window.location.search);
    code = params.get('ref') || params.get('referral') || '';
  } catch (e) {}

  if (!code && window.location.hash) {
    try {
      var hash = window.location.hash.replace(/^#/, '');
      var hp = new URLSearchParams(hash);
      code = hp.get('ref') || hp.get('referral') || '';
    } catch (e) {}
  }

  return String(code || '').trim().toUpperCase();
}
var CA_ICONS = {
home: '<path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/>',
utensils: '<path d="M3 2v7c0 1.1.9 2 2 2h4a2 2 0 0 0 2-2V2"/><path d="M7 2v20"/><path d="M21 15V2a5 5 0 0 0-5 5v6c0 1.1.9 2 2 2h3zm0 0v7"/>',
cart: '<circle cx="9" cy="21" r="1"/><circle cx="20" cy="21" r="1"/><path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6"/>',
receipt: '<path d="M4 2v20l3-2 3 2 3-2 3 2 3-2V2l-3 2-3-2-3 2-3-2z"/><path d="M8 8h8"/><path d="M8 12h8"/>',
user: '<path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
heart: '<path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8l1 1.1L12 21l7.8-7.5 1-1.1a5.5 5.5 0 0 0 0-7.8z"/>',
pin: '<path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/>',
headset: '<path d="M3 11h3a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-5Zm0 0a9 9 0 1 1 18 0m0 0v5a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3Z"/><path d="M21 16v2a4 4 0 0 1-4 4h-5"/>',
store: '<path d="M3 9l1-6h16l1 6"/><path d="M3 9v11a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V9"/><path d="M3 9h18"/><path d="M9 22V12h6v10"/>',
bike: '<circle cx="18.5" cy="17.5" r="3.5"/><circle cx="5.5" cy="17.5" r="3.5"/><circle cx="15" cy="5" r="1"/><path d="M12 17.5V14l-3-3 4-3 2 3h2"/>',
file: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/>',
logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/>',
chev: '<polyline points="9 18 15 12 9 6"/>',
plus: '<line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>',
trash: '<polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/>',
check: '<polyline points="20 6 9 17 4 12"/>',
info: '<circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/>'
};

function caIcon(name, size) {
size = size || 20;
return '<svg viewBox="0 0 24 24" width="' + size + '" height="' + size + '" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (CA_ICONS[name] || '') + '</svg>';
}

/* —– styles (injected once) —– */
var CA_CSS = [
'.ca-mc{background:linear-gradient(135deg,#171A19,#263D35);color:#fff;border-radius:20px;padding:18px;margin-bottom:14px;box-shadow:0 5px 16px rgba(0,0,0,.12)}',
'.ca-mc-top{display:flex;justify-content:space-between;align-items:center;gap:10px}',
'.ca-mc-label{font-size:12px;color:#D1D5DB;font-weight:700}',
'.ca-mc-balance{font-size:30px;font-weight:900;letter-spacing:-.04em;margin:5px 0 14px}',
'.ca-mc-codebox{background:rgba(255,255,255,.09);border:1px dashed rgba(255,255,255,.35);border-radius:13px;padding:12px;margin-top:10px}',
'.ca-mc-code{font-size:23px;font-weight:900;letter-spacing:.16em;color:#FDBA74}',
'.ca-mc-actions{display:flex;gap:8px;margin-top:10px}',
'.ca-mc-actions button{flex:1;padding:11px 8px;border-radius:10px;font-size:12px;font-weight:800;background:#F97316;color:#fff}',
'.ca-mc-actions button.alt{background:rgba(255,255,255,.13);border:1px solid rgba(255,255,255,.2)}',
'.ca-mc-stats{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:9px;margin-top:12px}',
'.ca-mc-stat{background:rgba(255,255,255,.08);padding:11px;border-radius:12px;min-width:0}',
'.ca-mc-stat b{display:block;font-size:17px;font-weight:900;margin-top:4px;overflow-wrap:anywhere}',
'.ca-mc-stat small{font-size:11px;color:#D1D5DB}',
'.ca-mc-history{margin-top:14px;background:#fff;border:1px solid #ECE8E2;border-radius:18px;padding:15px;margin-bottom:14px}',
'.ca-mc-history h4{font-size:15px;color:#2F6B62;font-weight:900;margin-bottom:8px}',
'.ca-mc-entry{display:flex;justify-content:space-between;align-items:center;gap:10px;padding:10px 0;border-top:1px solid #F1EDE7}',
'.ca-mc-entry b{font-size:13px;color:#1F2933;display:block}',
'.ca-mc-entry small{font-size:11px;color:#9CA3AF;display:block;margin-top:3px}',
'.ca-mc-entry strong{font-size:13px;color:#16834A;white-space:nowrap}',
'.ca-mc-apply{margin-top:12px;padding-top:12px;border-top:1px solid rgba(255,255,255,.15)}',
'.ca-mc-apply input{width:100%;padding:12px;border-radius:10px;border:1px solid #D1D5DB;background:#fff;color:#1F2933;font-size:14px;margin:8px 0}',
'.ca-mc-apply button{width:100%;padding:11px;border-radius:10px;background:#F97316;color:#fff;font-weight:800;font-size:13px}',
'.ca-mc-muted{font-size:12px;color:#D1D5DB;line-height:1.5;margin-top:7px}',
'.ca{padding:0 16px 28px}',
'.ca-head{display:flex;align-items:center;gap:10px;padding:14px 0 6px}',
'.ca-back{width:40px;height:40px;border-radius:50%;background:#fff;border:1px solid #ECE8E2;color:#2F6B62;font-size:18px;font-weight:800;flex:none;box-shadow:0 2px 8px rgba(43,47,51,.06)}',
'.ca-head h2{font-size:22px;font-weight:900;color:#1F2933;letter-spacing:-.02em}',
'.ca-card{background:#fff;border:1px solid #ECE8E2;border-radius:20px;padding:14px 16px;margin-bottom:14px;box-shadow:0 4px 16px rgba(43,47,51,.06);animation:caUp .4s both}',
'.ca-hero{background:linear-gradient(135deg,#0B0B0D,#12302B 60%,#2F6B62 150%);color:#fff;border-radius:22px;padding:20px 18px;margin:14px 0;animation:caUp .4s both}',
'.ca-hero h3{font-size:22px;font-weight:900;line-height:1.15}',
'.ca-hero p{font-size:13px;color:#D4D4D8;margin:6px 0 12px}',
'.ca-perks{list-style:none;margin:0 0 16px;padding:0}',
'.ca-perks li{display:flex;align-items:center;gap:8px;font-size:13px;color:#E4E4E7;padding:3px 0}',
'.ca-perks svg{color:#FBBF24;flex:none}',
'.ca-btns{display:flex;gap:10px}',
'.ca-btn{flex:1;padding:13px;border-radius:14px;font-weight:800;font-size:14px;font-family:inherit}',
'.ca-btn.pri{background:#F97316;color:#fff;box-shadow:0 6px 16px rgba(249,115,22,.35)}',
'.ca-btn.sec{background:rgba(255,255,255,.14);color:#fff;border:1px solid rgba(255,255,255,.3)}',
'.ca-me{display:flex;align-items:center;gap:12px}',
'.ca-av{width:56px;height:56px;min-width:56px;flex:none;border-radius:50%;background:linear-gradient(135deg,#FB923C,#EA580C);color:#fff;font-weight:900;font-size:20px;display:grid;place-items:center;flex:none;box-shadow:0 4px 12px rgba(234,88,12,.3)}',
'.ca-me>div:not(.ca-av){min-width:0;flex:1}',
'.ca-me b{display:block;font-size:17px;font-weight:900;color:#1F2933;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
'.ca-me small{display:block;font-size:12.5px;color:#6B7280;margin-top:2px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
'.ca-edit{padding:8px 14px;border-radius:999px;background:#F4F1EC;color:#2F6B62;font-weight:800;font-size:12.5px;flex:none}',
'.ca-sec-title{display:flex;justify-content:space-between;align-items:center;margin-bottom:6px}',
'.ca-sec-title h4{font-size:15px;font-weight:800;color:#2F6B62}',
'.ca-link{font-size:13px;font-weight:800;color:#D95D00}',
'.ca-addr{display:flex;gap:10px;align-items:flex-start;padding:10px 0;border-top:1px solid #F1EDE7}',
'.ca-addr .ic{width:34px;height:34px;border-radius:11px;background:#E5F0ED;color:#2F6B62;display:grid;place-items:center;flex:none}',
'.ca-addr .tx{flex:1;min-width:0}',
'.ca-addr b{display:flex;align-items:center;gap:6px;font-size:14px;font-weight:800;color:#1F2933}',
'.ca-addr small{display:block;font-size:12.5px;color:#6B7280;margin-top:2px;line-height:1.35}',
'.ca-tag{font-size:10px;font-weight:800;background:#FDEBDD;color:#C2410C;padding:2px 7px;border-radius:6px;letter-spacing:.04em}',
'.ca-mini{display:flex;gap:6px;margin-top:6px;flex-wrap:wrap}',
'.ca-mini button{font-size:11.5px;font-weight:800;padding:5px 10px;border-radius:8px;background:#F4F1EC;color:#2F6B62}',
'.ca-mini button.del{background:#FDECEC;color:#B85A5A}',
'.ca-empty{font-size:13px;color:#6B7280;padding:8px 0 4px}',
'.ca-row{display:flex;align-items:center;gap:12px;width:100%;padding:12px 2px;border-top:1px solid #F1EDE7;text-align:left}',
'.ca-row:first-child{border-top:none}',
'.ca-row .ic{width:36px;height:36px;border-radius:11px;background:#E5F0ED;color:#2F6B62;display:grid;place-items:center;flex:none}',
'.ca-row.or .ic{background:#FDEBDD;color:#EA580C}',
'.ca-row .tx{flex:1;min-width:0}',
'.ca-row b{display:block;font-size:14px;font-weight:700;color:#1F2933}',
'.ca-row small{display:block;font-size:12px;font-weight:500;color:#6B7280;margin-top:1px}',
'.ca-row .chev{color:#9CA3AF;flex:none}',
'.ca-logout{width:100%;padding:14px;border-radius:14px;background:#FDECEC;color:#B85A5A;font-weight:800;font-size:14px;display:flex;align-items:center;justify-content:center;gap:8px}',
'.ca-legal{text-align:center;font-size:12px;color:#9CA3AF;margin:16px 0 4px}',
'.ca-legal button{color:#6B7280;font-weight:700;margin:0 8px;font-size:12px}',
'.ca-tabs{display:flex;background:#F4F1EC;border-radius:999px;padding:4px;margin:10px 0 16px}',
'.ca-tabs button{flex:1;padding:10px;border-radius:999px;font-weight:800;font-size:14px;color:#6B7280}',
'.ca-tabs button.on{background:#fff;color:#D95D00;box-shadow:0 1px 5px rgba(0,0,0,.1)}',
'.ca-form{display:none}',
'.ca-form.on{display:block;animation:caUp .3s both}',
'.ca-sub{font-size:13px;color:#6B7280;margin:0 0 14px}',
'.ca-pw{position:relative}',
'.ca-pw button{position:absolute;right:10px;top:50%;transform:translateY(-50%);font-size:12px;font-weight:800;color:#2F6B62;padding:6px}',
'.ca-note{font-size:12px;color:#6B7280;text-align:center;margin-top:12px;line-height:1.5}',
'.ca-note button{color:#D95D00;font-weight:800;font-size:12px}',
'.ca-fgt{display:block;text-align:right;margin:-4px 0 12px;font-size:13px;font-weight:800;color:#2F6B62}',
'.ca-skel{height:92px;border-radius:20px;margin-top:14px;background:linear-gradient(90deg,#EFEDEA 25%,#F7F5F2 50%,#EFEDEA 75%);background-size:200% 100%;animation:shimmer 1.4s infinite}',
'.ca-head h2{flex:1}',
'.oh-track{margin-left:auto}',
'.oh-sec{font-size:13px;font-weight:800;color:#6B7280;text-transform:uppercase;letter-spacing:.06em;margin:14px 2px 8px}',
'.oh-card{background:#fff;border:1px solid #ECE8E2;border-radius:18px;padding:14px;margin-bottom:12px;box-shadow:0 3px 12px rgba(43,47,51,.05);animation:caUp .35s both}',
'.oh-top{display:flex;justify-content:space-between;align-items:center;gap:8px}',
'.oh-top b{font-size:15px;font-weight:800;color:#1F2933;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
'.oh-badge{font-size:11px;font-weight:800;padding:4px 10px;border-radius:999px;flex:none;letter-spacing:.02em}',
'.oh-badge.wait{background:#F7EEDE;color:#B8843F}',
'.oh-badge.acc{background:#E5F0ED;color:#2F6B62}',
'.oh-badge.ready{background:#E5F3EB;color:#3E8B5F}',
'.oh-badge.done{background:#EFEDEA;color:#6E747A}',
'.oh-badge.bad{background:#FDECEC;color:#B85A5A}',
'.oh-meta{font-size:12px;color:#9CA3AF;margin:3px 0 8px}',
'.oh-meta i{font-style:normal;font-family:monospace;color:#6B7280}',
'.oh-items{font-size:13px;color:#4B5563;line-height:1.4;margin:0}',
'.oh-bot{display:flex;justify-content:space-between;align-items:center;margin-top:12px;padding-top:12px;border-top:1px dashed #ECE8E2}',
'.oh-total{font-size:16px;font-weight:900;color:#C2410C}',
'.oh-btn{padding:10px 18px;border-radius:12px;background:#F97316;color:#fff;font-weight:800;font-size:13.5px;box-shadow:0 4px 10px rgba(249,115,22,.3)}',
'.oh-btn.alt{background:#E5F0ED;color:#2F6B62;box-shadow:none}',
'@keyframes caUp{from{opacity:0;transform:translateY(12px)}to{opacity:1;transform:none}}'
].join('\n');

function caEnsureStyles() {
if (document.getElementById('ca-style')) return;
var s = document.createElement('style');
s.id = 'ca-style';
s.textContent = CA_CSS;
document.head.appendChild(s);
}

/* —– screens + nav are created from here, so index.html only needs one script line —– */
function caEnsureScreens() {
caEnsureStyles();
var host = document.querySelector('main');
if (!host) return;
['account', 'cust-auth', 'orders'].forEach(function (n) {
if (!document.getElementById('screen-' + n)) {
var sec = document.createElement('section');
sec.id = 'screen-' + n;
sec.className = 'screen';
host.appendChild(sec);
}
});
if (typeof SCREENS !== 'undefined' && SCREENS.indexOf('account') === -1) {
SCREENS.push('account');
SCREENS.push('cust-auth');
SCREENS.push('orders');
}
}

function caBuildNav() {
var nav = document.getElementById('bottom-nav');
if (!nav) return;
var inner = nav.querySelector('.nav-inner');
if (!inner) return;
var items = [
['nav-home', 'home', 'Home', 'openHome()'],
['nav-rest', 'utensils', 'Restaurants', 'openRestaurantList()'],
['nav-cart', 'cart', 'Cart', 'openCart()'],
['nav-orders', 'receipt', 'Orders', 'openOrdersTab()'],
['nav-account', 'user', 'Account', 'openAccount()']
];
var h = '';
for (var i = 0; i < items.length; i++) {
h += '<button class="nav-item" id="' + items[i][0] + '" onclick="' + items[i][3] + '">' +
'<svg class="nav-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + CA_ICONS[items[i][1]] + '</svg>' +
'<span>' + items[i][2] + '</span>' +
(items[i][0] === 'nav-cart' ? '<span class="nav-badge" id="nav-cart-badge" style="display:none">0</span>' : '') +
'</button>';
}
/* hidden, so older code that looks for #nav-vendor never breaks */
h += '<button id="nav-vendor" style="display:none" onclick="openVendorAccess()" aria-hidden="true"></button>';
inner.innerHTML = h;
if (typeof updateCartBadge === 'function') updateCartBadge();
}

var CA_NAV_ON = {
'customer-app': 'nav-home',
'restaurant-page': 'nav-rest',
'track-order': 'nav-orders',
'orders': 'nav-orders',
'account': 'nav-account',
'cust-auth': 'nav-account'
};

function caSyncHeader(name) {
var b = document.getElementById('header-city'), t = document.getElementById('header-city-name');
if (!b) return;
b.style.display = CA_NAV_ON[name] ? 'inline-flex' : 'none';
if (t) {
var c = (typeof getSelectedCity === 'function') ? getSelectedCity() : '';
t.textContent = c || 'All cities';
}
}

function caAfterScreen(name) {
caSyncHeader(name);
var nav = document.getElementById('bottom-nav');
var on = CA_NAV_ON[name];
if (nav) nav.style.display = on ? 'flex' : 'none';
['nav-home', 'nav-rest', 'nav-cart', 'nav-orders', 'nav-account'].forEach(function (id) {
var el = document.getElementById(id);
if (el) el.classList.toggle('active', id === on);
});
}

/* run after every screen change (keeps whatever else already hooks showScreen) */
(function () {
var orig = window.showScreen;
if (typeof orig !== 'function') return;
window.showScreen = function (name) {
var res = orig.apply(this, arguments);
caAfterScreen(name);
return res;
};
})();

function openOrdersTab() {
if (!_cust) { custLoad().then(openOrdersTab); return; }
if (_cust.kind === 'customer') custOpenOrders();
else openTrackOrder();
}

/* —– who is signed in? —– */
function custLoad() {
return SupaAuth.getUser().then(function (user) {
if (!user) { _cust = { kind: 'guest' }; return _cust; }
return sb.from('customers').select('*').eq('id', user.id).maybeSingle().then(function (res) {
if (res.error) throw res.error;
if (res.data) { _cust = { kind: 'customer', user: user, profile: res.data }; return _cust; }
var meta = user.user_metadata || {};
if (meta.role === 'customer') {
/* safety net in case the signup trigger was slow */
return sb.from('customers').upsert(
{ id: user.id, full_name: meta.full_name || '', phone: meta.phone || '', email: user.email },
{ onConflict: 'id', ignoreDuplicates: true }
).then(function () {
return sb.from('customers').select('*').eq('id', user.id).maybeSingle();
}).then(function (r2) {
if (r2.data) { _cust = { kind: 'customer', user: user, profile: r2.data }; return _cust; }
_cust = { kind: 'other', user: user };
return _cust;
});
}
_cust = { kind: 'other', user: user };
return _cust;
});
}).then(function (c) {
return c;
}).catch(function (err) {
console.warn('[Munch] custLoad failed:', err);
if (!_cust) _cust = { kind: 'guest' };
return _cust;
});
}

function custLoadAddresses() {
if (!_cust || _cust.kind !== 'customer') { _custAddr = []; return Promise.resolve([]); }
return sb.from('customer_addresses').select('*').eq('user_id', _cust.user.id)
.order('is_default', { ascending: false }).order('created_at', { ascending: false })
.then(function (res) {
_custAddr = (res && !res.error && res.data) ? res.data : [];
return _custAddr;
}, function () { _custAddr = []; return _custAddr; });
}

function caFirst(name) {
var n = String(name || '').trim().split(/\s+/)[0];
return n || 'there';
}
function caInitials(name, email) {
var parts = String(name || '').trim().split(/\s+/).filter(Boolean);
if (parts.length > 1) return (parts[0].charAt(0) + parts[1].charAt(0)).toUpperCase();
if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
return String(email || '?').slice(0, 2).toUpperCase();
}


/* ===== MunchCash and referrals ===== */

function caLoadMunchcashSummary() {
  if (!_cust || _cust.kind !== 'customer') {
    _caMunchcash = null;
    return Promise.resolve(null);
  }

  _caMunchcashLoading = true;
  _caMunchcashError = false;

  return sb.rpc('munchcash_summary')
    .then(function (res) {
      if (res.error) throw res.error;

      _caMunchcash = res.data || null;
      _caMunchcashError = !_caMunchcash || _caMunchcash.customer !== true;

      return _caMunchcash;
    })
    .catch(function (err) {
      console.warn('[Munch] MunchCash summary failed:', err);
      _caMunchcash = null;
      _caMunchcashError = true;
      return null;
    })
    .then(function (data) {
      _caMunchcashLoading = false;
      return data;
    });
}

function caCashAmount(value) {
  var amount = toNum(value);
  return typeof money === 'function'
    ? money(amount)
    : '₦' + amount.toLocaleString('en-NG', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
      });
}

function caMunchcashHTML() {
  if (_caMunchcashLoading) {
    return '<div class="ca-card"><p class="ca-empty">Loading your MunchCash account...</p></div>';
  }

  if (_caMunchcashError || !_caMunchcash) {
    return '<div class="ca-card"><p class="ca-empty">Your MunchCash information could not load. Please reopen Account to try again.</p>' +
      '<button class="ca-link" onclick="caRefreshMunchcash()">Try again</button></div>';
  }

  var m = _caMunchcash;
  var code = String(m.code || '').trim();

  var h = '<div class="ca-mc">' +
    '<div class="ca-mc-top"><span class="ca-mc-label">MUNCHCASH WALLET</span>' +
    '<span class="ca-mc-label">Munchxpress rewards</span></div>' +
    '<div class="ca-mc-balance">' + esc(caCashAmount(m.balance || 0)) + '</div>' +
    '<div class="ca-mc-label">Available balance</div>';

  if (code) {
    h += '<div class="ca-mc-codebox">' +
      '<div class="ca-mc-label">YOUR REFERRAL CODE</div>' +
      '<div class="ca-mc-code">' + esc(code) + '</div>' +
      '<div class="ca-mc-actions">' +
      '<button type="button" onclick="caCopyReferralCode()">Copy code</button>' +
      '<button type="button" class="alt" onclick="caShareReferral()">Share invite</button>' +
      '</div></div>';
  }

  h += '<div class="ca-mc-stats">' +
    '<div class="ca-mc-stat"><small>Friends referred</small><b>' +
    esc(String(m.friends || 0)) + '</b></div>' +
    '<div class="ca-mc-stat"><small>Referral rewards earned</small><b>' +
    esc(caCashAmount(m.referral_earned || 0)) + '</b></div>' +
    '<div class="ca-mc-stat"><small>Cashback earned</small><b>' +
    esc(caCashAmount(m.cashback_earned || 0)) + '</b></div>' +
    '<div class="ca-mc-stat"><small>Wallet balance</small><b>' +
    esc(caCashAmount(m.balance || 0)) + '</b></div>' +
    '</div>';

  if (!m.joined_with_code) {
    h += '<div class="ca-mc-apply">' +
      '<div class="ca-mc-label">HAVE A FRIEND\'S REFERRAL CODE?</div>' +
      '<p class="ca-mc-muted">Enter their code to connect your account. Referral codes can only be applied to eligible new accounts before placing an order.</p>' +
      '<input id="ca-apply-referral" type="text" maxlength="20" autocapitalize="characters" placeholder="Enter referral code">' +
      '<button type="button" onclick="caApplyReferral()">Apply referral code</button>' +
      '</div>';
  } else {
    h += '<p class="ca-mc-muted">Your account is linked to a referral.</p>';
  }

  h += '</div>';

  var recent = Array.isArray(m.recent) ? m.recent : [];

  h += '<div class="ca-mc-history"><h4>Recent MunchCash activity</h4>';

  if (!recent.length) {
    h += '<p class="ca-empty">Your rewards and cashback transactions will appear here.</p>';
  } else {
    recent.forEach(function (entry) {
      var kind = String(entry.kind || '').toUpperCase();
      var label = kind === 'REFERRAL_BONUS'
        ? 'Referral reward'
        : kind === 'CASHBACK'
          ? 'Order cashback'
          : kind.replace(/_/g, ' ');

      var date = entry.created_at ? caDate(entry.created_at) : '';

      h += '<div class="ca-mc-entry"><div><b>' + esc(label) + '</b>' +
        '<small>' + esc(entry.note || date) + '</small>' +
        (entry.note && date ? '<small>' + esc(date) + '</small>' : '') +
        '</div><strong>+' + esc(caCashAmount(entry.amount || 0)) + '</strong></div>';
    });
  }

  h += '</div>';

  return h;
}

function caRefreshMunchcash() {
  caLoadMunchcashSummary().then(function () {
    custRenderAccount();
  });
}

function caReferralLink() {
  var code = _caMunchcash && _caMunchcash.code;
  if (!code) return '';

  var url = new URL(window.location.href);
  url.searchParams.set('ref', code);

  return url.toString();
}

function caCopyText(value, successMessage) {
  if (!value) {
    toast('Nothing to copy.');
    return;
  }

  function fallbackCopy() {
    var input = document.createElement('textarea');
    input.value = value;
    input.style.position = 'fixed';
    input.style.opacity = '0';
    document.body.appendChild(input);
    input.select();

    try {
      var copied = document.execCommand('copy');
      toast(copied ? successMessage : 'Could not copy. Please try again.');
    } catch (e) {
      toast('Could not copy. Please try again.');
    }

    input.remove();
  }

  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(value)
      .then(function () {
        toast(successMessage);
      })
      .catch(fallbackCopy);
  } else {
    fallbackCopy();
  }
}

function caCopyReferralCode() {
  var code = _caMunchcash && _caMunchcash.code;
  caCopyText(code, 'Referral code copied.');
}

function caShareReferral() {
  var code = _caMunchcash && _caMunchcash.code;
  var link = caReferralLink();

  if (!code || !link) {
    toast('Your referral link is not available.');
    return;
  }

  var message = 'Join me on Munchxpress! Use my referral code ' +
    code + ' when creating your account: ' + link;

  if (navigator.share) {
    navigator.share({
      title: 'Join Munchxpress',
      text: message,
      url: link
    }).catch(function (err) {
      if (err && err.name !== 'AbortError') {
        caCopyText(message, 'Referral invitation copied.');
      }
    });
  } else {
    caCopyText(message, 'Referral invitation copied.');
  }
}

function caApplyReferral() {
  var input = document.getElementById('ca-apply-referral');
  var code = input ? String(input.value || '').trim().toUpperCase() : '';

  if (!code) {
    toast('Enter your friend\'s referral code.');
    return;
  }

  var btn = document.querySelector('.ca-mc-apply button');

  if (btn) {
    btn.disabled = true;
    btn.textContent = 'Applying...';
  }

  sb.rpc('apply_referral_code', { p_code: code })
    .then(function (res) {
      if (res.error) throw res.error;

      var result = res.data || {};

      if (result.ok) {
        if (result.reason === 'already_applied') {
          toast('A referral code has already been applied to your account.');
        } else {
          toast('Referral code applied successfully.');
        }

        return custLoad().then(function () {
          return caLoadMunchcashSummary();
        }).then(function () {
          custRenderAccount();
        });
      }

      var messages = {
        login_required: 'Please log in to apply a referral code.',
        not_a_customer: 'Customer account not found.',
        empty: 'Enter a referral code.',
        invalid_code: 'That referral code is not valid.',
        own_code: 'You cannot use your own referral code.',
        not_allowed: 'This referral code cannot be used with your account.',
        too_late: 'Referral codes can only be applied to eligible new accounts before their first order.'
      };

      toast(messages[result.reason] || 'Could not apply this referral code.');
    })
    .catch(function (err) {
      console.warn('[Munch] Referral application failed:', err);
      toast('Could not apply the referral code. Please try again.');
    })
    .then(function () {
      if (btn && document.body.contains(btn)) {
        btn.disabled = false;
        btn.textContent = 'Apply referral code';
      }
    });
}


/* —– Account tab —– */
function openAccount() {
  caEnsureScreens();
  showScreen('account');
  custRenderAccount();

  custLoad()
    .then(function () {
      if (!_cust || _cust.kind !== 'customer') {
        _caMunchcash = null;
        return Promise.resolve();
      }

      return Promise.all([
        custLoadAddresses(),
        caLoadMunchcashSummary()
      ]);
    })
    .then(function () {
      custRenderAccount();
    });
}

function caRow(icon, title, sub, act, cls) {
return '<button class="ca-row ' + (cls || '') + '" onclick="' + act + '"><span class="ic">' + caIcon(icon, 18) + '</span>' +
'<span class="tx"><b>' + title + '</b>' + (sub ? '<small>' + sub + '</small>' : '') + '</span>' +
'<span class="chev">' + caIcon('chev', 18) + '</span></button>';
}

function caLegalHTML() {
return '<div class="ca-legal"><button onclick="showInfo(\'Terms\')">Terms</button>\u00b7' +
'<button onclick="showInfo(\'Privacy\')">Privacy</button>\u00b7' +
'<button onclick="showInfo(\'About\')">About</button></div>';
}

function caBusinessCard() {
return '<div class="ca-card">' +
caRow('store', 'Sell on Munch Express', 'Vendor login or create a vendor account', 'custOpenVendor()', 'or') +
caRow('bike', 'Become a rider', 'Deliver food and earn per trip', "showScreen('rider-signup')", 'or') +
'</div>';
}

function caHelpRow() {
return caRow('headset', 'Help & support', 'Send us a message', 'custHelp()');
}

function custRenderAccount() {
var el = document.getElementById('screen-account');
if (!el) return;
var h = '<div class="ca"><div class="ca-head"><h2>Account</h2></div>';

if (!_cust) {
el.innerHTML = h + '<div class="ca-skel"></div><div class="ca-skel"></div></div>';
return;
}

if (_cust.kind === 'customer') {
var p = _cust.profile || {}, email = _cust.user.email || p.email || '';
h += '<div class="ca-card"><div class="ca-me"><div class="ca-av">' + esc(caInitials(p.full_name, email)) + '</div>' +
'<div><b>' + esc(p.full_name || 'Munch customer') + '</b><small>' + esc(email) + '</small><small>' + esc(p.phone || 'No phone added') + '</small></div>' +
'<button class="ca-edit" onclick="custEditProfile()">Edit</button></div></div>';
h += (typeof welcomeAccountCard === 'function') ? welcomeAccountCard() : '';
h += caMunchcashHTML();
h += '<div class="ca-card"><div class="ca-sec-title"><h4>Saved locations</h4><button class="ca-link" onclick="custAddAddress()">+ Add location</button></div>';
if (!_custAddr.length) {
  h += '<p class="ca-empty">No saved locations yet. Add one and pin it on the map to check out faster.</p>';
} else {
  for (var i = 0; i < _custAddr.length; i++) {
    var a = _custAddr[i];
    var pinned = !!(a.lat && a.lng);
    h += '<div class="ca-addr"><span class="ic">' + caIcon('pin', 17) + '</span><div class="tx"><b>' + esc(a.label || 'Address') +
      (a.is_default ? '<span class="ca-tag">DEFAULT</span>' : '') +
      (pinned ? '<span class="ca-tag pin">PINNED</span>' : '') + '</b><small>' + esc(a.address) + '</small>' +
      '<div class="ca-mini">' +
      '<button data-id="' + esc(a.id) + '" onclick="custPinAddr(this)">' + (pinned ? 'Update pin' : 'Pin on map') + '</button>' +
      (a.is_default ? '' : '<button data-id="' + esc(a.id) + '" onclick="custDefaultAddr(this)">Make default</button>') +
      '<button class="del" data-id="' + esc(a.id) + '" onclick="custDelAddr(this)">Delete</button></div></div></div>';
  }
}
h += '</div>';

var likeN = (typeof getLikes === 'function') ? getLikes().length : 0;
h += '<div class="ca-card">' +
  caRow('receipt', 'Track an order', 'Follow your food live', 'openOrdersTab()') +
  caRow('heart', 'Liked restaurants', likeN + ' saved', 'custOpenLiked()') +
  caHelpRow() + '</div>';
h += caBusinessCard();
h += '<button class="ca-logout" onclick="custLogout()">' + caIcon('logout', 18) + ' Log out</button>';
h += caLegalHTML();

} else if (_cust.kind === 'other') {
h += '<div class="ca-card"><div class="ca-me"><div class="ca-av">' + esc(caInitials('', _cust.user.email)) + '</div>' +
'<div><b>Business account</b><small>' + esc(_cust.user.email || '') + '</small></div></div>' +
'<p class="ca-empty" style="margin-top:10px">You are signed in with a vendor, rider or admin account. Log out to use or create a customer account.</p></div>';
h += '<div class="ca-card">' + caRow('store', 'Open vendor dashboard', '', 'openVendorAccess()', 'or') + caHelpRow() + '</div>';
h += '<button class="ca-logout" onclick="custLogout()">' + caIcon('logout', 18) + ' Log out</button>';
h += caLegalHTML();

} else {
h += '<div class="ca-hero">' +
'<h3>Your food. Your account. Your convenience.</h3>' +
'<p>Create an account to make ordering and tracking easier.</p>' +
'<ul class="ca-perks">' +
'<li>' + caIcon('check', 16) + ' Save your name and phone number</li>' +
'<li>' + caIcon('check', 16) + ' Save delivery addresses</li>' +
'<li>' + caIcon('check', 16) + ' Track your order history</li>' +
'<li>' + caIcon('check', 16) + ' Access future MunchCash rewards</li>' +
'</ul>' +
'<div class="ca-btns">' +
'<button class="ca-btn pri" onclick="openCustAuth(\'signup\')">Create account</button>' +
'<button class="ca-btn sec" onclick="openCustAuth(\'login\')">Log in</button>' +
'</div></div>';

h += '<div class="ca-card">' +
caRow('receipt', 'Track an order', 'Use your order code and phone number', 'openOrdersTab()') +
caHelpRow() + '</div>';

h += caBusinessCard();
h += caLegalHTML();
}

el.innerHTML = h + '</div>';
}

function custOpenVendor() {
/* a customer session must not be mistaken for a vendor, so customers see the login screen */
if (_cust && _cust.kind === 'customer') openVendorLogin();
else openVendorAccess();
}

function custHelp() {
if (typeof openSupport === 'function') openSupport();
else toast('Support is unavailable right now.');
}

function custOpenLiked() {
if (typeof LIKED !== 'undefined') state.filter = LIKED;
openHome();
}

function custLogout() {
SupaAuth.signOut().then(function () {
_cust = { kind: 'guest' };
_custAddr = [];
currentVendorUser = null;
currentVendorRestaurant = null;
_lastGuestOrder = null;
toast('Logged out.');
custRenderAccount();
}).catch(function (err) {
console.warn('[Munch] Logout failed:', err);
toast('Could not log out. Try again.');
});
}

/* —– profile —– */
function custEditProfile() {
if (!_cust || _cust.kind !== 'customer') return;
var p = _cust.profile || {};
showModal({
title: 'Edit profile',
body: '<div class="field"><label for="ca-e-name">Full name</label><input id="ca-e-name" value="' + esc(p.full_name || '') + '"></div>' +
'<div class="field"><label for="ca-e-phone">Phone number</label><input id="ca-e-phone" type="tel" value="' + esc(p.phone || '') + '"></div>',
actions: [
{ label: 'Cancel', className: 'btn-outline' },
{ label: 'Save', className: 'btn-orange', keepOpen: true, onClick: function () {
var name = fieldVal('ca-e-name'), phone = fieldVal('ca-e-phone');
if (!name) { toast('Please enter your name.'); return; }
if (phone.replace(/\D/g, '').length < 7) { toast('Please enter a valid phone number.'); return; }
sb.from('customers').update({ full_name: name, phone: phone, updated_at: new Date().toISOString() })
.eq('id', _cust.user.id).select().single().then(function (res) {
if (res.error) { toast('Could not save. Try again.'); return; }
_cust.profile = res.data;
closeModal();
toast('Profile updated.');
custRenderAccount();
}, function () { toast('Could not save. Try again.'); });
} }
]
});
}

/* —– add location (with map pin) —– */
var _caPin = null;

function caPickPin() {
if (typeof openMapPicker !== 'function') { toast('Map is unavailable.'); return; }
openMapPicker(_caPin ? _caPin.lat : null, _caPin ? _caPin.lng : null).then(function (r) {
if (!r) return;
_caPin = { lat: r.lat, lng: r.lng };
var b = document.getElementById('ca-pin-btn'), t = document.getElementById('ca-pin-txt');
if (b) b.classList.add('on');
if (t) t.textContent = 'Location pinned \u2713 (tap to change)';
});
}

function custAddAddress() {
if (!_cust || _cust.kind !== 'customer') return;
_caPin = null;
showModal({
title: 'Add location',
body: '<div class="field"><label for="ca-a-label">Label</label><input id="ca-a-label" placeholder="Home, Hostel, Work..."></div>' +
'<div class="field"><label for="ca-a-addr">Address</label><textarea id="ca-a-addr" rows="2" placeholder="Street, area, landmark"></textarea></div>' +
'<button type="button" class="ca-pinbtn" id="ca-pin-btn" onclick="caPickPin()">' + caIcon('pin', 16) + ' <span id="ca-pin-txt">Pin on map</span></button>',
actions: [
{ label: 'Cancel', className: 'btn-outline' },
{ label: 'Save', className: 'btn-orange', keepOpen: true, onClick: function () {
var label = fieldVal('ca-a-label'), addr = fieldVal('ca-a-addr');
if (addr.length < 5) { toast('Please enter the address.'); return; }
sb.from('customer_addresses').insert({
user_id: _cust.user.id, label: label || 'Address', address: addr,
lat: _caPin ? _caPin.lat : null, lng: _caPin ? _caPin.lng : null,
is_default: _custAddr.length === 0
}).then(function (res) {
if (res.error) { toast('Could not save location.'); return; }
closeModal();
toast('Location saved.');
custLoadAddresses().then(custRenderAccount);
}, function () { toast('Could not save location.'); });
} }
]
});
}

function custPinAddr(btn) {
var id = btn.getAttribute('data-id'), a = null;
for (var i = 0; i < _custAddr.length; i++) { if (_custAddr[i].id === id) a = _custAddr[i]; }
openMapPicker(a ? a.lat : null, a ? a.lng : null).then(function (r) {
if (!r) return;
sb.from('customer_addresses').update({ lat: r.lat, lng: r.lng }).eq('id', id).then(function (res) {
if (res.error) { toast('Could not save pin.'); return; }
toast('Pin saved.');
custLoadAddresses().then(custRenderAccount);
}, function () { toast('Could not save pin.'); });
});
}

function custDefaultAddr(btn) {
var id = btn.getAttribute('data-id');
sb.from('customer_addresses').update({ is_default: false }).eq('user_id', _cust.user.id).then(function () {
return sb.from('customer_addresses').update({ is_default: true }).eq('id', id);
}).then(function () {
custLoadAddresses().then(custRenderAccount);
}, function () { toast('Could not update.'); });
}

function custDelAddr(btn) {
var id = btn.getAttribute('data-id');
if (!confirm('Delete this location?')) return;
sb.from('customer_addresses').delete().eq('id', id).then(function () {
toast('Location deleted.');
custLoadAddresses().then(custRenderAccount);
}, function () { toast('Could not delete.'); });
}

/* —– signup + login —– */
function openCustAuth(mode) {
  caEnsureScreens();

  _custAuthMode = mode === 'signup' ? 'signup' : 'login';

  var el = document.getElementById('screen-cust-auth');
  if (!el) return;

  var urlReferral = caGetReferralCode();

  if (urlReferral) {
    _caSignupReferralCode = urlReferral;
  }

  el.innerHTML =
    '<div class="ca">' +
    '<div class="ca-head"><button class="ca-back" onclick="openAccount()" aria-label="Back">\u2190</button><h2 id="ca-title"></h2></div>' +

    '<div class="ca-tabs"><button id="ca-tab-login" onclick="custAuthMode(\'login\')">Log in</button>' +
    '<button id="ca-tab-signup" onclick="custAuthMode(\'signup\')">Sign up</button></div>' +

    '<form class="ca-form" id="ca-login" onsubmit="return custLogin(event)" novalidate>' +
    '<p class="ca-sub">Welcome back. Log in to see your saved details.</p>' +

    '<div class="field"><label for="ca-l-email">Email</label><input id="ca-l-email" type="email" autocomplete="email" placeholder="you@example.com"></div>' +

    '<div class="field"><label for="ca-l-pass">Password</label><div class="ca-pw"><input id="ca-l-pass" type="password" autocomplete="current-password" placeholder="Your password">' +
    '<button type="button" onclick="caTogglePw(\'ca-l-pass\',this)">Show</button></div></div>' +

    '<button type="button" class="ca-fgt" onclick="openForgotPassword()">Forgot password?</button>' +
    '<button class="btn btn-orange btn-block" type="submit">Log in</button>' +

    '<p class="ca-note">New here? <button type="button" onclick="custAuthMode(\'signup\')">Create an account</button></p>' +
    '</form>' +

    '<form class="ca-form" id="ca-signup" onsubmit="return custSignup(event)" novalidate>' +

    '<p class="ca-sub">Create your account to save your details and manage your orders. Guests can still order without an account.</p>' +

    '<div class="field"><label for="ca-s-name">Full name</label><input id="ca-s-name" autocomplete="name" placeholder="e.g. Ola Adeyemi"></div>' +

    '<div class="field"><label for="ca-s-phone">Phone number</label><input id="ca-s-phone" type="tel" autocomplete="tel" placeholder="080XXXXXXXX"></div>' +

    '<div class="field"><label for="ca-s-email">Email</label><input id="ca-s-email" type="email" autocomplete="email" placeholder="you@example.com"></div>' +

    '<div class="field"><label for="ca-s-referral">Referral code (optional)</label>' +
    '<input id="ca-s-referral" type="text" autocomplete="off" autocapitalize="characters" maxlength="20" placeholder="Enter your friend\'s code" value="' + esc(_caSignupReferralCode) + '">' +
    '<small style="display:block;color:#6B7280;font-size:11px;margin-top:5px">Have a friend on Munchxpress? Enter their referral code.</small></div>' +

    '<div class="field"><label for="ca-s-pass">Password</label><div class="ca-pw"><input id="ca-s-pass" type="password" autocomplete="new-password" placeholder="Minimum 8 characters">' +
    '<button type="button" onclick="caTogglePw(\'ca-s-pass\',this)">Show</button></div></div>' +

    '<button class="btn btn-orange btn-block" type="submit">Create account</button>' +

    '<p class="ca-note">By signing up you agree to our <button type="button" onclick="showInfo(\'Terms\')">Terms</button> and <button type="button" onclick="showInfo(\'Privacy\')">Privacy Policy</button>.</p>' +

    '</form>' +
    '</div>';

  showScreen('cust-auth');
  custAuthMode(_custAuthMode);
}

function custAuthMode(mode) {
_custAuthMode = mode;
var l = document.getElementById('ca-login'), s = document.getElementById('ca-signup');
var tl = document.getElementById('ca-tab-login'), ts = document.getElementById('ca-tab-signup');
var t = document.getElementById('ca-title');
if (l) l.classList.toggle('on', mode === 'login');
if (s) s.classList.toggle('on', mode === 'signup');
if (tl) tl.classList.toggle('on', mode === 'login');
if (ts) ts.classList.toggle('on', mode === 'signup');
if (t) t.textContent = mode === 'signup' ? 'Create account' : 'Log in';
}

function caTogglePw(id, btn) {
var i = document.getElementById(id);
if (!i) return;
i.type = i.type === 'password' ? 'text' : 'password';
btn.textContent = i.type === 'password' ? 'Show' : 'Hide';
}

function custSignup(e) {
  if (e && e.preventDefault) e.preventDefault();

  var name = fieldVal('ca-s-name');
  var phone = fieldVal('ca-s-phone');
  var email = fieldVal('ca-s-email').toLowerCase();

  var referralInput = document.getElementById('ca-s-referral');
  var referralCode = referralInput
    ? String(referralInput.value || '').trim().toUpperCase()
    : '';

  var pe = document.getElementById('ca-s-pass');
  var pass = pe ? pe.value : '';

  var ok = true;

  ok = markInvalid('ca-s-name', name.length < 2) && ok;
  ok = markInvalid('ca-s-phone', phone.replace(/\D/g, '').length < 7) && ok;
  ok = markInvalid('ca-s-email', !/^\S+@\S+\.\S+$/.test(email)) && ok;
  ok = markInvalid('ca-s-pass', pass.length < 8) && ok;

  if (!ok) {
    toast('Please complete all fields correctly.');
    return false;
  }

  var btn = e.target.querySelector('button[type=submit]');

  if (btn) {
    btn.disabled = true;
    btn.textContent = 'Creating\u2026';
  }

  var metadata = {
    role: 'customer',
    full_name: name,
    phone: phone
  };

  if (referralCode) {
    metadata.referral_code = referralCode;
  }

  SupaAuth.signUp(email, pass, metadata)

    .then(function (data) {
      var already = data && data.user &&
        data.user.identities &&
        data.user.identities.length === 0;

      if (already) {
        toast('An account with this email already exists. Try logging in.');
        custAuthMode('login');
        return;
      }

      if (!data.session) {
        showModal({
          title: 'Check your inbox',

          body:
            '<p style="font-size:.9rem;color:var(--text);margin-bottom:10px;">We sent a confirmation link to <strong>' +
            esc(email) +
            '</strong>. Tap it to activate your account.</p>' +

            '<p style="font-size:.82rem;color:var(--muted);margin:0;">Can\'t find it? Check your spam folder, or tap Resend.</p>',

          actions: [
            {
              label: 'Resend Email',
              className: 'btn-teal',
              keepOpen: true,

              onClick: function () {
                sb.auth.resend({
                  type: 'signup',
                  email: email
                }).then(function (res) {
                  if (res.error) throw res.error;
                  toast('Confirmation email sent.');
                }).catch(function (err) {
                  toast(err.message || 'Could not resend.');
                });
              }
            },

            {
              label: 'Go to Log in',
              className: 'btn-orange',
              onClick: function () {
                custAuthMode('login');
              }
            }
          ]
        });

        return;
      }

      return custLoad().then(openAccount);
    })

    .catch(function (err) {
      console.error('[Munch] Customer signup failed:', err);

      var msg = err.message || 'Could not create account.';

      if (/already registered/i.test(msg)) {
        msg = 'An account with this email already exists. Try logging in.';
      }

      toast(msg);
    })

    .then(function () {
      if (btn) {
        btn.disabled = false;
        btn.textContent = 'Create account';
      }
    });

  return false;
}

function custLogin(e) {
if (e && e.preventDefault) e.preventDefault();
var email = fieldVal('ca-l-email').toLowerCase();
var pe = document.getElementById('ca-l-pass'), pass = pe ? pe.value : '';
if (!email || !pass) { toast('Please enter your email and password.'); return false; }

var btn = e.target.querySelector('button[type=submit]');
if (btn) { btn.disabled = true; btn.textContent = 'Signing in\u2026'; }

SupaAuth.signIn(email, pass)
.then(function () { return custLoad(); })
.then(function (c) {
if (c.kind !== 'customer') {
return sb.auth.signOut().then(function () {
_cust = { kind: 'guest' };
currentVendorUser = null;
currentVendorRestaurant = null;
toast('That is not a customer account. Vendors and riders log in from their own screens.');
});
}
currentVendorUser = null;
currentVendorRestaurant = null;
window.isVendorUnlocked = false;
toast('Welcome back, ' + caFirst(c.profile.full_name) + '!');
openAccount();
})
.catch(function (err) {
var raw = err.message || 'Could not log in.';
if (/invalid login credentials/i.test(raw)) raw = 'Incorrect email or password.';
else if (/email not confirmed/i.test(raw)) raw = 'Please confirm your email first. Check your inbox.';
toast(raw);
})
.then(function () { if (btn) { btn.disabled = false; btn.textContent = 'Log in'; } });
return false;
}

/* ===== Checkout prefill, order linking, guest promo ===== */
var PROMO_BASE = (typeof PROMO_SLIDES !== 'undefined')
? PROMO_SLIDES.filter(function (slide) {
var content = [
slide.title, slide.sub, slide.btn, slide.action
].join(' ').toLowerCase();

return !/free delivery|15%\s*off|welcome offer|welcome15/.test(content);
})
: [];

function caCheckoutPrefill() {
if (!_cust || _cust.kind !== 'customer') return {};
var p = _cust.profile || {};
var def = null;
for (var i = 0; i < _custAddr.length; i++) { if (_custAddr[i].is_default) { def = _custAddr[i]; break; } }
if (!def && _custAddr.length) def = _custAddr[0];
pendingDeliveryLat = (def && def.lat) ? def.lat : null;
pendingDeliveryLng = (def && def.lng) ? def.lng : null;
return { name: p.full_name || '', phone: p.phone || '', loc: def ? def.address : '', note: '' };
}

function caCheckoutAddrChips() {
if (!_cust || _cust.kind !== 'customer' || !_custAddr.length) return;
var row = document.querySelector('#checkout-body .location-row');
if (!row) return;
var old = document.getElementById('co-addr-chips');
if (old) old.remove();
var d = document.createElement('div');
d.id = 'co-addr-chips';
d.className = 'co-chips';
d.innerHTML = _custAddr.map(function (a, i) {
return '<button type="button" data-i="' + i + '" onclick="caPickAddr(this)">' + (a.lat && a.lng ? '\ud83d\udccd ' : '') + esc(a.label || 'Address') + '</button>';
}).join('');
row.parentNode.insertBefore(d, row);
}

function caPickAddr(btn) {
var a = _custAddr[parseInt(btn.getAttribute('data-i'), 10)];
var inp = document.getElementById('co-loc');
if (a && inp) inp.value = a.address;
if (a) {
pendingDeliveryLat = a.lat || null;
pendingDeliveryLng = a.lng || null;
if (typeof updatePinStatus === 'function') updatePinStatus();
}
}

var _lastGuestOrder = null;   /* kept in memory for this visit only. Never written to the phone. */

function caOrderPlaced(code, d) {
if (_cust && _cust.kind === 'customer') { _lastGuestOrder = null; return; }   /* already tied to the account when it was placed */
_lastGuestOrder = { code: code, phone: d.phone, name: d.name, ts: Date.now() };
}

function caLinkPending() {
var o = _lastGuestOrder;
if (!o || !o.code || Date.now() - o.ts > 3 * 3600 * 1000) return Promise.resolve();
return sb.rpc('link_order_to_customer', { p_code: o.code, p_phone: o.phone }).then(function (res) {
if (!res.error && res.data === true) _lastGuestOrder = null;
}, function () {});
}

function caAfterOrder(code, d) {
return;
}

function caAfterSignup() {
  var o = _lastGuestOrder;

  closeCheckout();
  openCustAuth('signup');

  if (o) {
    var n = document.getElementById('ca-s-name');
    var p = document.getElementById('ca-s-phone');

    if (n && o.name) n.value = o.name;
    if (p && o.phone) p.value = o.phone;
  }
}

function caSyncPromo() {
if (typeof PROMO_SLIDES === 'undefined') return;

var current = PROMO_SLIDES;
var filtered = current.filter(function (slide) {
var content = [
slide.title, slide.sub, slide.btn, slide.action
].join(' ').toLowerCase();

return !/free delivery|15%\s*off|welcome offer|welcome15/.test(content);
});

var changed = filtered.length !== current.length;

if (!changed) return;

PROMO_SLIDES = filtered;

var b = document.getElementById('promo-banner');

if (b && typeof renderPromoBanner === 'function') {
b.removeAttribute('data-ready');
renderPromoBanner();
}
}

(function () {
var orig = window.custLoad;
window.custLoad = function () {
return orig.apply(this, arguments).then(function (c) {
if (c && c.kind === 'customer') { caLinkPending(); custLoadAddresses(); }
caSyncPromo();
return c;
});
};
})();

/* ===== Orders: history, live status, reorder ===== */
var _custOrders = [];
var _custOrdersLoaded = false;
var _custOrdersErr = false;
var _custOrdTimer = null;

var CA_STATUS = {
awaiting: ['Awaiting confirmation', 'wait'], pending: ['Awaiting confirmation', 'wait'],
accepted: ['Preparing', 'acc'], preparing: ['Preparing', 'acc'],
ready: ['Ready', 'ready'], delivered: ['Delivered', 'done'], completed: ['Delivered', 'done'],
cancelled: ['Cancelled', 'bad'], canceled: ['Cancelled', 'bad'], rejected: ['Declined', 'bad'], declined: ['Declined', 'bad']
};

function caIsOngoing(o) {
var s = String(o.status || '').toLowerCase();
return ['delivered', 'completed', 'cancelled', 'canceled', 'rejected', 'declined', 'refunded'].indexOf(s) === -1;
}

function caOrderItems(o) {
var it = o.items;
if (typeof it === 'string') { try { it = JSON.parse(it); } catch (e) { it = []; } }
return Array.isArray(it) ? it : [];
}

function caStatus(o) {
var s = String(o.status || 'awaiting').toLowerCase();
return CA_STATUS[s] || [s.charAt(0).toUpperCase() + s.slice(1), 'wait'];
}

function caDate(v) {
try {
var d = new Date(v);
return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) + ', ' +
d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
} catch (e) { return ''; }
}

function custLoadOrders() {
if (!_cust || _cust.kind !== 'customer') { _custOrders = []; _custOrdersLoaded = true; return Promise.resolve([]); }
return sb.from('orders').select('*').eq('customer_id', _cust.user.id)
.order('created_at', { ascending: false }).limit(60)
.then(function (res) {
_custOrdersErr = !!(res && res.error);
_custOrders = (res && !res.error && res.data) ? res.data : [];
_custOrdersLoaded = true;
return _custOrders;
}, function () { _custOrdersErr = true; _custOrdersLoaded = true; return _custOrders; });
}

function custOpenOrders() {
caEnsureScreens();
_custOrdersLoaded = false;
showScreen('orders');
custRenderOrders();
caLinkPending().then(custLoadOrders).then(custRenderOrders);
if (_custOrdTimer) clearInterval(_custOrdTimer);
_custOrdTimer = setInterval(function () {
var s = document.getElementById('screen-orders');
if (!s || !s.classList.contains('active')) return;
if (!_custOrders.some(caIsOngoing)) return;
custLoadOrders().then(custRenderOrders);
}, 20000);
}

function custOrderCard(o) {
var st = caStatus(o), ongoing = caIsOngoing(o);
var items = caOrderItems(o);
var names = items.slice(0, 3).map(function (it) { return (toNum(it.qty) || 1) + '\u00d7 ' + esc(it.name || 'Item'); }).join(', ');
if (items.length > 3) names += ' +' + (items.length - 3) + ' more';
var r = (typeof getRestaurant === 'function') ? getRestaurant(o.restaurant_id) : null;
var rname = o.restaurant_name || (r ? r.name : 'Restaurant');
var total = o.grand_total != null ? o.grand_total : (o.total != null ? o.total : o.food_total);
return '<div class="oh-card"><div class="oh-top"><b>' + esc(rname) + '</b><span class="oh-badge ' + st[1] + '">' + esc(st[0]) + '</span></div>' +
'<div class="oh-meta">' + esc(caDate(o.created_at)) + (o.order_code ? ' \u00b7 <i>#' + esc(o.order_code) + '</i>' : '') + '</div>' +
'<p class="oh-items">' + (names || 'Order details unavailable') + '</p>' +
'<div class="oh-bot"><span class="oh-total">' + money(toNum(total)) + '</span>' +
(ongoing
? '<button class="oh-btn alt" onclick="openTrackOrder()">Track order</button>'
: '<button class="oh-btn" data-id="' + esc(o.id) + '" onclick="custReorder(this)">Reorder</button>') +
'</div></div>';
}

function custRenderOrders() {
var el = document.getElementById('screen-orders');
if (!el) return;
var h = '<div class="ca"><div class="ca-head"><h2>Orders</h2><button class="ca-edit oh-track" onclick="openTrackOrder()">Track by code</button></div>';
if (!_custOrdersLoaded) {
el.innerHTML = h + '<div class="ca-skel"></div><div class="ca-skel"></div></div>';
return;
}
if (_custOrdersErr) {
h += '<div class="ca-card"><p class="ca-empty">Could not load your orders right now. Check your connection and try again.</p>' +
'<button class="oh-btn" onclick="custOpenOrders()">Try again</button></div>';
} else if (!_custOrders.length) {
h += '<div class="ca-card" style="text-align:center;padding:26px 16px"><div style="font-size:42px;margin-bottom:6px">\ud83e\uddfe</div>' +
'<b style="font-size:16px;color:#1F2933">No orders yet</b>' +
'<p class="ca-empty">Orders you place while logged in will show up here, with a Reorder button.</p>' +
'<button class="oh-btn" onclick="openHome()">Browse restaurants</button></div>';
} else {
var on = _custOrders.filter(caIsOngoing), past = _custOrders.filter(function (o) { return !caIsOngoing(o); });
if (on.length) h += '<div class="oh-sec">Ongoing</div>' + on.map(custOrderCard).join('');
if (past.length) h += '<div class="oh-sec">Past orders</div>' + past.map(custOrderCard).join('');
}
el.innerHTML = h + '</div>';
}

function custReorder(btn) {
var id = btn.getAttribute('data-id'), o = null;
for (var i = 0; i < _custOrders.length; i++) { if (String(_custOrders[i].id) === String(id)) o = _custOrders[i]; }
if (!o) return;
var r = getRestaurant(o.restaurant_id);
if (!r) { toast('This restaurant is no longer available.'); return; }
if (!isRestaurantOpen(r)) { toast(r.name + ' is currently closed.'); return; }

var prods = getProductsFor(r.id), lines = [], missing = 0;
caOrderItems(o).forEach(function (it) {
var nm = String(it.name || '').trim().toLowerCase(), found = null;
for (var k = 0; k < prods.length; k++) {
if (String(prods[k].name || '').trim().toLowerCase() === nm) { found = prods[k]; break; }
}
if (found && found.available !== false) lines.push({ productId: found.id, qty: toNum(it.qty) || 1 });
else missing++;
});
if (!lines.length) { toast('Those items are no longer on the menu.'); return; }

function apply() {
var c = getCart();
var items = (c && c.restaurantId === r.id && c.items) ? c.items.slice() : [];
lines.forEach(function (ln) {
var hit = null;
for (var j = 0; j < items.length; j++) { if (items[j].productId === ln.productId) hit = items[j]; }
if (hit) hit.qty = toNum(hit.qty) + ln.qty; else items.push({ productId: ln.productId, qty: ln.qty });
});
setCart({ restaurantId: r.id, items: items });
toast(missing ? ('Added. ' + missing + ' item(s) are no longer available.') : 'Items added to your cart.');
openCart();
}

var cur = getCart();
if (cur && cur.restaurantId !== r.id && cur.items && cur.items.length) {
showModal({
title: 'Start a new order?',
body: '<p>Your cart has items from another restaurant. Replace it with this order from <strong>' + esc(r.name) + '</strong>?</p>',
actions: [
{ label: 'Cancel', className: 'btn-outline' },
{ label: 'Replace cart', className: 'btn-orange', onClick: function () { setCart(null); apply(); } }
]
});
return;
}
apply();
}

/* —– startup —– */
function caStart() {
caEnsureScreens();
caBuildNav();
var act = document.querySelector('.screen.active');
if (act) caSyncHeader(act.id.replace('screen-', ''));
custLoad();
try {
SupaAuth.onAuthChange(function (ev) {
if (ev === 'SIGNED_OUT') { _cust = { kind: 'guest' }; return; }
if (ev === 'SIGNED_IN') setTimeout(function () { custLoad(); }, 0);
});
} catch (e) {}
}

caBuildNav();
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', caStart);
else caStart();