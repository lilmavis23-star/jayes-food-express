'use strict';
/* Munch Express — customer order tracking (v2: animated map, bike tracer, live updates).
   Same function names as before (openTrackOrder, renderTrackScreen, lookupOrder,
   renderTrackResult, formatTrackTime) so anything else that calls them keeps working.
   All styles live inside this file, so there is nothing else to add. */

var TK_KEY = 'munch_last_order';
var TK_PATH = 'M50 150 C105 150 110 85 170 95 S255 150 310 55';
var _tkTimer = null, _tkQuery = null, _tkStatus = null, _tkBusy = false;

var TK_ICONS = {
  utensils: '<path d="M3 2v7c0 1.1.9 2 2 2h4a2 2 0 0 0 2-2V2"/><path d="M7 2v20"/><path d="M21 15V2a5 5 0 0 0-5 5v6c0 1.1.9 2 2 2h3zm0 0v7"/>',
  home: '<path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/>',
  bike: '<circle cx="18.5" cy="17.5" r="3.5"/><circle cx="5.5" cy="17.5" r="3.5"/><circle cx="15" cy="5" r="1"/><path d="M12 17.5V14l-3-3 4-3 2 3h2"/>',
  check: '<polyline points="20 6 9 17 4 12"/>'
};

var TK_TEXT = {
  delivery: [
    ['Order received', 'Waiting for the restaurant to confirm your payment'],
    ['Preparing your food', 'Payment confirmed. The kitchen is cooking your order'],
    ['On its way to you', 'Your food is packed and heading your way'],
    ['Delivered', 'Enjoy your meal! Thanks for ordering with Munch Express']
  ],
  pickup: [
    ['Order received', 'Waiting for the restaurant to confirm your payment'],
    ['Preparing your food', 'Payment confirmed. The kitchen is cooking your order'],
    ['Ready for pickup', 'Your food is cooked and packed. Come and get it'],
    ['Picked up', 'Enjoy your meal! Thanks for ordering with Munch Express']
  ]
};
var TK_EMOJI = ['\uD83E\uDDFE', '\uD83D\uDC68\u200D\uD83C\uDF73', '\uD83D\uDEF5', '\uD83C\uDF89'];

/* ---------- styles (injected once) ---------- */
var TK_CSS = [
  '.tk{padding:0 16px 28px}',
  '.tk-head{display:flex;align-items:center;gap:10px;padding:14px 0 4px}',
  '.tk-back{width:40px;height:40px;border-radius:50%;background:#fff;border:1px solid #ECE8E2;color:#2F6B62;font-size:18px;font-weight:800;flex:none;box-shadow:0 2px 8px rgba(43,47,51,.06)}',
  '.tk-head h2{font-size:22px;font-weight:900;color:#1F2933;letter-spacing:-.02em}',
  '.tk-sub{font-size:13px;color:#6B7280;margin:2px 0 14px}',
  '.tk-card{background:#fff;border:1px solid #ECE8E2;border-radius:20px;padding:16px;box-shadow:0 4px 16px rgba(43,47,51,.06)}',
  '#tk-wrap.tk-found #tk-form,#tk-wrap.tk-found .tk-sub{display:none}',
  '.tk-again{display:none;align-items:center;justify-content:center;width:100%;margin-top:14px;padding:13px;border-radius:14px;background:#F4F1EC;color:#2F6B62;font-weight:800;font-size:14px}',
  '#tk-wrap.tk-found .tk-again{display:flex}',
  '.tk-hero{border-radius:22px;overflow:hidden;background:#fff;border:1px solid #ECE8E2;box-shadow:0 8px 24px rgba(43,47,51,.09);animation:tkUp .5s cubic-bezier(.2,.8,.2,1) both}',
  '.tk-map{position:relative;aspect-ratio:360/210;background:#EAF3F0}',
  '.tk-map svg{width:100%;height:100%;display:block}',
  '.tk-chip{position:absolute;top:10px;left:10px;display:flex;align-items:center;gap:6px;background:rgba(255,255,255,.96);padding:6px 11px;border-radius:999px;font-size:11px;font-weight:800;color:#245449;box-shadow:0 2px 8px rgba(0,0,0,.12);max-width:calc(100% - 92px)}',
  '.tk-chip b{font-family:monospace;font-size:12px;color:#1F2933;flex:none}',
  '.tk-chip span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
  '.tk-live{position:absolute;top:10px;right:10px;display:flex;align-items:center;gap:5px;background:rgba(17,24,39,.8);color:#fff;font-size:10.5px;font-weight:800;padding:6px 10px;border-radius:999px;letter-spacing:.05em}',
  '.tk-live i{width:7px;height:7px;border-radius:50%;background:#22C55E;animation:tkBlink 1.2s infinite}',
  '.tk-status{display:flex;gap:12px;align-items:center;padding:14px 16px 16px}',
  '.tk-status-ic{width:48px;height:48px;border-radius:16px;flex:none;display:grid;place-items:center;font-size:25px;background:#FDEBDD;animation:tkPop .5s .2s both}',
  '.tk-hero.done .tk-status-ic{background:#E5F3EB}',
  '.tk-status h3{font-size:18px;font-weight:900;color:#1F2933;line-height:1.2}',
  '.tk-status p{font-size:13px;color:#6B7280;margin-top:3px;line-height:1.4}',
  '.tk-steps{display:flex;margin-top:14px;padding:16px 4px 12px;background:#fff;border:1px solid #ECE8E2;border-radius:20px;box-shadow:0 4px 16px rgba(43,47,51,.06);animation:tkUp .5s .08s both}',
  '.tk-step{flex:1;min-width:0;position:relative;text-align:center}',
  '.tk-dot{width:34px;height:34px;margin:0 auto 6px;border-radius:50%;background:#EEF0F2;color:#9CA3AF;font-weight:800;font-size:13px;display:grid;place-items:center;position:relative;z-index:2;border:3px solid #fff}',
  '.tk-dot svg{width:16px;height:16px}',
  '.tk-step b{display:block;font-size:11.5px;font-weight:800;color:#9CA3AF;line-height:1.2;padding:0 2px}',
  '.tk-step small{display:block;font-size:10px;color:#9CA3AF;margin-top:2px;min-height:12px}',
  '.tk-step:not(:last-child):before{content:"";position:absolute;top:16px;left:calc(50% + 17px);width:calc(100% - 34px);height:3px;border-radius:3px;background:#E5E7EB;z-index:1}',
  '.tk-step:not(:last-child):after{content:"";position:absolute;top:16px;left:calc(50% + 17px);width:calc(100% - 34px);height:3px;border-radius:3px;background:#2F6B62;z-index:1;transform:scaleX(0);transform-origin:left}',
  '.tk-step.done:not(:last-child):after{transform:scaleX(1);animation:tkFill .6s var(--d,0s) both}',
  '.tk-step.done .tk-dot{background:#2F6B62;color:#fff;animation:tkPop .45s var(--d,0s) both}',
  '.tk-step.done b{color:#245449}',
  '.tk-step.cur .tk-dot{background:#F97316;color:#fff;animation:tkPulse 1.6s infinite}',
  '.tk-step.cur b{color:#D95D00}',
  '.tk-items{margin-top:14px;animation:tkUp .5s .16s both}',
  '.tk-items h4{font-size:14px;font-weight:800;color:#2F6B62;margin-bottom:8px}',
  '.tk-line{display:flex;justify-content:space-between;gap:12px;padding:7px 0;font-size:14px;color:#1F2933;animation:tkUp .4s calc(.25s + var(--i,0)*.05s) both}',
  '.tk-line span:last-child{font-weight:700;white-space:nowrap}',
  '.tk-total{display:flex;justify-content:space-between;border-top:1px dashed #ECE8E2;margin-top:6px;padding-top:10px;font-weight:900;color:#2F6B62;font-size:15px}',
  '.tk-help{display:block;width:100%;margin-top:12px;padding:12px;border-radius:14px;background:transparent;color:#6B7280;font-weight:700;font-size:13px;text-align:center}',
  '.tk-skel{height:90px;border-radius:20px;margin-top:14px;background:linear-gradient(90deg,#EFEDEA 25%,#F7F5F2 50%,#EFEDEA 75%);background-size:200% 100%;animation:shimmer 1.4s infinite}',
  '.tk-skel.hero{height:250px;margin-top:20px}',
  '.tk-nf{margin-top:18px;background:#FDECEC;border-radius:16px;padding:18px;text-align:center;animation:tkShake .45s}',
  '.tk-nf b{display:block;font-size:15px;color:#B85A5A}',
  '.tk-nf p{font-size:12.5px;color:#6B7280;margin-top:6px}',
  '@keyframes tkUp{from{opacity:0;transform:translateY(14px)}to{opacity:1;transform:none}}',
  '@keyframes tkBlink{50%{opacity:.25}}',
  '@keyframes tkPop{0%{transform:scale(.4);opacity:0}60%{transform:scale(1.15);opacity:1}100%{transform:scale(1);opacity:1}}',
  '@keyframes tkFill{from{transform:scaleX(0)}to{transform:scaleX(1)}}',
  '@keyframes tkPulse{0%{box-shadow:0 0 0 0 rgba(249,115,22,.5)}70%{box-shadow:0 0 0 12px rgba(249,115,22,0)}100%{box-shadow:0 0 0 0 rgba(249,115,22,0)}}',
  '@keyframes tkShake{0%,100%{transform:translateX(0)}20%{transform:translateX(-8px)}40%{transform:translateX(8px)}60%{transform:translateX(-5px)}80%{transform:translateX(5px)}}',
  '@media (prefers-reduced-motion:reduce){.tk *{animation:none !important}}'
].join('\n');

function tkEnsureStyles() {
  if (document.getElementById('tk-style')) return;
  var s = document.createElement('style');
  s.id = 'tk-style';
  s.textContent = TK_CSS;
  document.head.appendChild(s);
}

/* ---------- helpers ---------- */
function tkIcon(name) {
  return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">' + TK_ICONS[name] + '</svg>';
}

function tkTime(d) {
  try { return new Date(d).toLocaleTimeString('en-NG', { hour: '2-digit', minute: '2-digit' }); } catch (e) { return ''; }
}

/* maps whatever status the order has onto 4 phases (-1 = cancelled) */
function tkPhase(status) {
  var s = String(status || 'awaiting').toLowerCase();
  if (/cancel|reject|declin/.test(s)) return -1;
  if (s === 'delivered' || s === 'completed' || s === 'done') return 3;
  if (s === 'ready' || s === 'searching_rider' || s === 'rider_assigned' || s === 'picked_up' || s === 'out_for_delivery' || s === 'on_the_way' || s === 'in_transit') return 2;
  if (s === 'accepted' || s === 'preparing' || s === 'confirmed') return 1;
  return 0;
}

function tkSave(code, phone) {
  try { localStorage.setItem(TK_KEY, JSON.stringify({ code: code, phone: phone, t: Date.now() })); } catch (e) {}
}
function tkLoad() {
  try {
    var o = JSON.parse(localStorage.getItem(TK_KEY) || 'null');
    if (o && o.code && o.phone && (Date.now() - o.t) < 12 * 3600 * 1000) return o;
  } catch (e) {}
  return null;
}

/* ---------- the map scene (illustrative route, not live GPS) ---------- */
function tkPin(x, y, bg, icon, sc) {
  return '<g transform="translate(' + x + ' ' + y + ') scale(' + sc + ')">' +
    '<ellipse cy="21" rx="12" ry="3.5" fill="rgba(0,0,0,.16)"/>' +
    '<circle r="17" fill="' + bg + '" stroke="#fff" stroke-width="3"/>' +
    '<g transform="translate(-9 -9) scale(.75)" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">' + TK_ICONS[icon] + '</g></g>';
}

function tkRing(x, y, from, to, color, dur) {
  return '<circle cx="' + x + '" cy="' + y + '" r="' + from + '" fill="none" stroke="' + color + '" stroke-width="2.5" opacity=".6">' +
    '<animate attributeName="r" values="' + from + ';' + to + '" dur="' + dur + '" repeatCount="indefinite"/>' +
    '<animate attributeName="opacity" values=".6;0" dur="' + dur + '" repeatCount="indefinite"/></circle>';
}

function tkBikeBadge() {
  return '<circle r="19" fill="#F97316" stroke="#fff" stroke-width="3"/>' +
    '<g transform="translate(-10 -10) scale(.84)" fill="none" stroke="#fff" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round">' + TK_ICONS.bike + '</g>';
}

function tkConfetti(cx, cy) {
  var cols = ['#F97316', '#2F6B62', '#FBBF24', '#EF4444', '#3B82F6'], out = '';
  for (var i = 0; i < 14; i++) {
    var a = (i / 14) * Math.PI * 2, d = 26 + (i % 3) * 12;
    var dx = Math.round(Math.cos(a) * d), dy = Math.round(Math.sin(a) * d) - 6;
    out += '<circle r="' + (2.5 + (i % 2)) + '" cx="' + cx + '" cy="' + cy + '" fill="' + cols[i % cols.length] + '" opacity="0">' +
      '<animate attributeName="cx" from="' + cx + '" to="' + (cx + dx) + '" dur="1.1s" begin=".15s" fill="freeze"/>' +
      '<animate attributeName="cy" from="' + cy + '" to="' + (cy + dy) + '" dur="1.1s" begin=".15s" fill="freeze"/>' +
      '<animate attributeName="opacity" values="0;1;1;0" keyTimes="0;.1;.7;1" dur="1.1s" begin=".15s" fill="freeze"/></circle>';
  }
  return out;
}

function tkSteam(x, y) {
  var one = function (dx, begin) {
    return '<path d="M' + dx + ' 0 q-4 -5 0 -10 q4 -5 0 -10" begin="' + begin + '">' +
      '<animateTransform attributeName="transform" type="translate" values="0 8;0 -10" dur="1.6s" begin="' + begin + '" repeatCount="indefinite"/>' +
      '<animate attributeName="opacity" values="0;.85;0" dur="1.6s" begin="' + begin + '" repeatCount="indefinite"/></path>';
  };
  return '<g transform="translate(' + x + ' ' + y + ')" stroke="#2F6B62" stroke-width="2.6" fill="none" stroke-linecap="round">' +
    one(-9, '0s') + one(0, '-.55s') + one(9, '-1.1s') + '</g>';
}

function tkScene(phase, pickup) {
  var R = pickup ? [180, 114] : [50, 150], H = [310, 55], sc = pickup ? 1.5 : 1;
  var g = '<rect width="360" height="210" fill="#EAF3F0"/>';

  /* city blocks + roads */
  var cols = [[6, 78], [97, 96], [207, 66], [287, 67]], rows = [[6, 46], [64, 52], [128, 76]], r, c;
  for (r = 0; r < rows.length; r++) {
    for (c = 0; c < cols.length; c++) {
      var fill = (r === 2 && c === 3) ? '#CFE6D6' : ((r + c) % 2 ? '#E1EEE9' : '#D7E8E1');
      g += '<rect x="' + cols[c][0] + '" y="' + rows[r][0] + '" width="' + cols[c][1] + '" height="' + rows[r][1] + '" rx="9" fill="' + fill + '"/>';
    }
  }
  g += '<g stroke="#fff" stroke-width="9" fill="none" stroke-linecap="round">' +
    '<path d="M0 58H360"/><path d="M0 122H360"/><path d="M91 0V210"/><path d="M201 0V210"/><path d="M281 0V210"/></g>';
  g += '<g fill="#BFDDC8"><circle cx="300" cy="172" r="6"/><circle cx="322" cy="184" r="5"/><circle cx="312" cy="156" r="4"/></g>';

  if (!pickup) {
    /* road under the route, dotted guide line */
    g += '<path d="' + TK_PATH + '" fill="none" stroke="#fff" stroke-width="13" stroke-linecap="round"/>';
    g += '<path d="' + TK_PATH + '" fill="none" stroke="#B9C9C4" stroke-width="3.5" stroke-linecap="round" stroke-dasharray="1 8"/>';
    /* the orange tracer */
    if (phase === 2) {
      g += '<path d="' + TK_PATH + '" pathLength="1" fill="none" stroke="#F97316" stroke-width="5" stroke-linecap="round" stroke-dasharray="1 2" stroke-dashoffset="1">' +
        '<animate attributeName="stroke-dashoffset" values="1;0.1;0.1" keyTimes="0;.85;1" dur="8s" repeatCount="indefinite"/></path>';
    } else if (phase === 3) {
      g += '<path d="' + TK_PATH + '" pathLength="1" fill="none" stroke="#F97316" stroke-width="5" stroke-linecap="round" stroke-dasharray="1 2" stroke-dashoffset="0"/>';
    }
  }

  /* markers */
  g += tkPin(R[0], R[1], '#2F6B62', 'utensils', sc);
  if (!pickup) g += tkPin(H[0], H[1], '#1F2933', 'home', 1);

  /* phase animations */
  if (phase === 0) {
    g += tkRing(R[0], R[1], 17 * sc, 44 * sc, '#2F6B62', '1.8s');
  } else if (phase === 1) {
    g += tkRing(R[0], R[1], 17 * sc, 36 * sc, '#2F6B62', '2.4s');
    g += tkSteam(R[0], R[1] - 26 * sc);
  } else if (phase === 2) {
    if (pickup) {
      g += tkRing(R[0], R[1], 17 * sc, 44 * sc, '#3E8B5F', '1.4s');
      g += '<text x="' + R[0] + '" y="' + (R[1] - 38) + '" font-size="28" text-anchor="middle">\uD83D\uDECD\uFE0F' +
        '<animateTransform attributeName="transform" type="translate" values="0 0;0 -8;0 0" dur=".9s" repeatCount="indefinite"/></text>';
    } else {
      g += tkRing(H[0], H[1], 17, 34, '#F97316', '1.6s');
      g += '<g><circle r="19" fill="#F97316" opacity=".35"><animate attributeName="r" values="19;36" dur="1.4s" repeatCount="indefinite"/>' +
        '<animate attributeName="opacity" values=".35;0" dur="1.4s" repeatCount="indefinite"/></circle>' + tkBikeBadge() +
        '<animateMotion path="' + TK_PATH + '" dur="8s" repeatCount="indefinite" keyPoints="0;.9;.9" keyTimes="0;.85;1" calcMode="linear"/></g>';
    }
  } else if (phase === 3) {
    var cx = pickup ? R[0] : H[0], cy = pickup ? R[1] : H[1];
    g += '<g transform="translate(' + (cx + 16 * sc) + ' ' + (cy - 16 * sc) + ')"><circle r="10" fill="#3E8B5F" stroke="#fff" stroke-width="2.5">' +
      '<animate attributeName="r" values="0;12;10" dur=".5s" fill="freeze"/></circle>' +
      '<g transform="translate(-6 -6) scale(.5)" fill="none" stroke="#fff" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round">' + TK_ICONS.check + '</g></g>';
    g += tkConfetti(cx, cy);
    if (!pickup) g += '<g transform="translate(282 96)">' + tkBikeBadge() + '</g>';
  }

  return '<svg viewBox="0 0 360 210" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">' + g + '</svg>';
}

/* ---------- screens ---------- */
function openTrackOrder() {
  renderTrackScreen();
  showScreen('track-order');
}

function renderTrackScreen() {
  var el = document.getElementById('screen-track-order');
  if (!el) return;
  tkEnsureStyles();
  tkStopPoll();
  _tkQuery = null;
  _tkStatus = null;

  el.innerHTML =
    '<div class="tk" id="tk-wrap">' +
      '<div class="tk-head"><button class="tk-back" onclick="openHome()" aria-label="Back">\u2190</button><h2>Track Order</h2></div>' +
      '<p class="tk-sub">Follow your food from the kitchen to your door.</p>' +
      '<div class="tk-card" id="tk-form">' +
        '<div class="field"><label for="tr-code">Order Code</label>' +
        '<input id="tr-code" placeholder="e.g. MUNCH-193D" autocapitalize="characters" style="text-transform:uppercase;"></div>' +
        '<div class="field"><label for="tr-phone">Phone Number</label>' +
        '<input id="tr-phone" type="tel" placeholder="080XXXXXXXX"></div>' +
        '<button class="btn btn-orange btn-block" id="tr-submit" onclick="lookupOrder()">Find My Order</button>' +
      '</div>' +
      '<div id="tr-result"></div>' +
      '<button class="tk-again" onclick="tkAgain()">Track another order</button>' +
    '</div>';

  /* reopen straight onto the order they just placed (within 12 hours) */
  var saved = tkLoad();
  if (saved) {
    var ci = document.getElementById('tr-code'), pi = document.getElementById('tr-phone');
    if (ci) ci.value = saved.code;
    if (pi) pi.value = saved.phone;
    setTimeout(function () {
      var c2 = document.getElementById('tr-code'), p2 = document.getElementById('tr-phone');
      if (!_tkBusy && c2 && p2 && c2.value === saved.code && p2.value === saved.phone) lookupOrder();
    }, 120);
  }
}

function tkAgain() {
  tkStopPoll();
  _tkQuery = null;
  _tkStatus = null;
  var w = document.getElementById('tk-wrap');
  if (w) w.classList.remove('tk-found');
  var r = document.getElementById('tr-result');
  if (r) r.innerHTML = '';
  var ci = document.getElementById('tr-code');
  if (ci) { ci.value = ''; ci.focus(); }
  var pi = document.getElementById('tr-phone');
  if (pi) pi.value = '';
}

function lookupOrder() {
  var code = fieldVal('tr-code').toUpperCase();
  var phone = fieldVal('tr-phone');

  if (!code) { toast('Please enter your order code.'); return; }
  if (!phone || phone.replace(/\D/g, '').length < 7) { toast('Please enter your phone number.'); return; }

  tkEnsureStyles();
  var btn = document.getElementById('tr-submit');
  var result = document.getElementById('tr-result');
  var wrap = document.getElementById('tk-wrap');
  _tkBusy = true;
  if (btn) { btn.disabled = true; btn.textContent = 'Searching...'; }
  if (result) result.innerHTML = '<div class="tk-skel hero"></div><div class="tk-skel"></div>';

  SupaOrders.track(code, phone)
    .then(function (order) {
      if (!order) {
        _tkQuery = null;
        if (wrap) wrap.classList.remove('tk-found');
        if (result) {
          result.innerHTML = '<div class="tk-nf"><b>No order found</b>' +
            '<p>Check that your code and phone number are correct.</p></div>';
        }
        return;
      }
      _tkQuery = { code: code, phone: phone };
      tkSave(code, phone);
      renderTrackResult(order);
    })
    .catch(function (err) {
      console.error('[Munch] Track failed:', err);
      if (result) result.innerHTML = '';
      toast('Could not look up order.');
    })
    .then(function () {
      _tkBusy = false;
      if (btn) { btn.disabled = false; btn.textContent = 'Find My Order'; }
    });
}

function renderTrackResult(order) {
  var result = document.getElementById('tr-result');
  if (!result) return;
  tkEnsureStyles();

  var phase = tkPhase(order.status);
  var pickup = /pick/i.test(String(order.order_option || order.orderOption || ''));
  _tkStatus = String(order.status || '');
  var wrap = document.getElementById('tk-wrap');
  if (wrap) wrap.classList.add('tk-found');

  if (phase < 0) {
    tkStopPoll();
    result.innerHTML = '<div class="tk-nf"><b>This order was cancelled</b>' +
      '<p>Order ' + esc(order.order_code) + ' from ' + esc(order.restaurant_name) + '. Contact support if you need help.</p></div>';
    return;
  }

  var T = (pickup ? TK_TEXT.pickup : TK_TEXT.delivery)[phase];
  var emoji = (pickup && phase === 2) ? '\uD83D\uDECD\uFE0F' : TK_EMOJI[phase];

  var html = '<div class="tk-hero' + (phase === 3 ? ' done' : '') + '">' +
    '<div class="tk-map">' + tkScene(phase, pickup) +
      '<div class="tk-chip"><b>' + esc(order.order_code) + '</b><span>' + esc(order.restaurant_name) + '</span></div>' +
      (phase < 3 ? '<div class="tk-live"><i></i>LIVE</div>' : '') +
    '</div>' +
    '<div class="tk-status"><div class="tk-status-ic">' + emoji + '</div><div><h3>' + T[0] + '</h3><p>' + T[1] + '</p></div></div>' +
  '</div>';

  /* progress stepper */
  var labels = pickup ? ['Received', 'Preparing', 'Ready', 'Picked up'] : ['Received', 'Preparing', 'On the way', 'Delivered'];
  var times = [order.created_at, order.accepted_at, order.ready_at, order.delivered_at];
  html += '<div class="tk-steps">';
  for (var i = 0; i < 4; i++) {
    var cls = (phase === 3 || i < phase) ? 'done' : (i === phase ? 'cur' : '');
    html += '<div class="tk-step ' + cls + '" style="--d:' + (i * 0.15) + 's">' +
      '<div class="tk-dot">' + (cls === 'done' ? tkIcon('check') : (i + 1)) + '</div>' +
      '<b>' + labels[i] + '</b><small>' + (times[i] ? tkTime(times[i]) : '') + '</small></div>';
  }
  html += '</div>';

  /* order summary */
  var items = Array.isArray(order.items) ? order.items : [];
  html += '<div class="tk-card tk-items"><h4>Your order</h4>';
  for (var j = 0; j < items.length; j++) {
    html += '<div class="tk-line" style="--i:' + j + '"><span>' + esc(items[j].name) + ' \u00d7 ' + (items[j].qty || 1) + '</span><span>' + money(items[j].line || 0) + '</span></div>';
  }
  html += '<div class="tk-total"><span>Total</span><span>' + money(order.grand_total) + '</span></div></div>';

  if (typeof openSupport === 'function') {
    html += '<button class="tk-help" onclick="openSupport()">Need help with this order?</button>';
  }

  result.innerHTML = html;

  if (phase < 3 && _tkQuery) tkStartPoll(); else tkStopPoll();
}

/* ---------- live updates (checks every 12s while this screen is open) ---------- */
function tkStopPoll() {
  if (_tkTimer) { clearInterval(_tkTimer); _tkTimer = null; }
}

function tkStartPoll() {
  tkStopPoll();
  _tkTimer = setInterval(function () {
    var scr = document.getElementById('screen-track-order');
    if (!scr || !scr.classList.contains('active')) { tkStopPoll(); return; }
    if (document.hidden || !_tkQuery) return;
    SupaOrders.track(_tkQuery.code, _tkQuery.phone).then(function (o) {
      if (!o || String(o.status || '') === _tkStatus) return;
      renderTrackResult(o);
      var p = tkPhase(o.status);
      if (p >= 0) toast((/pick/i.test(String(o.order_option || '')) ? TK_TEXT.pickup : TK_TEXT.delivery)[p][0]);
    }, function () {});
  }, 12000);
}

function formatTrackTime(date) {
  try {
    return date.toLocaleString('en-NG', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  } catch (e) {
    return date.toString();
  }
}
