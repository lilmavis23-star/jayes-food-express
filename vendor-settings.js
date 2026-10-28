'use strict';
/* Munch Express — vendor settings, hours, whatsapp, share. */

function openRestaurantSettings() {
  var ctx = requireVendorScreen();
  if (!ctx) return;
  var r = ctx.restaurant;
  var el = document.getElementById('screen-restaurant-settings');
  if (!el) return;
  el.innerHTML =
    '<div class="dash-head">' +
      '<button class="back-btn" onclick="showVendorDashboard()">← Dashboard</button>' +
      '<h2>Restaurant Settings</h2>' +
    '</div>' +
    '<div style="padding:0 16px">' +
      '<input type="hidden" id="rs-image" value="' + esc(r.image) + '">' +
      '<div class="form-card">' +
        '<div class="form-preview" id="rs-preview">' + imageHTML(r.image, 'rest-thumb') + '</div>' +
        '<div class="upload-row">' +
          '<input id="rs-file" type="file" accept="image/*" onchange="handleImageUpload(this,\'rs-image\',\'rs-preview\',\'restaurant\')">' +
          '<input id="rs-emoji" type="text" placeholder="Or type an emoji (e.g. 🍲) — optional" value="' + (isImageSrc(r.image) ? '' : esc(r.image)) + '" oninput="setSettingsImageEmoji(this.value)">' +
        '</div>' +
        '<p class="hint">Upload a photo of your restaurant, logo or signature dish.</p>' +
        '<div class="field mt14"><label for="rs-name">Restaurant name *</label>' +
          '<input id="rs-name" value="' + esc(r.name) + '"></div>' +
        '<div class="field"><label for="rs-phone">Phone</label>' +
          '<input id="rs-phone" type="tel" value="' + esc(r.phone) + '"></div>' +
        '<div class="field"><label for="rs-addr">Address</label>' +
          '<input id="rs-addr" value="' + esc(r.address) + '"></div>' +
        '<div class="field"><label for="rs-cat">Category</label>' +
          categorySelect('rs-cat', r.category, STORE_CATEGORIES) + '</div>' +
        '<div class="field"><label for="rs-fee">Delivery fee (₦)</label>' +
          '<input id="rs-fee" type="number" min="0" inputmode="numeric" value="' + esc(r.deliveryFee) + '"></div>' +
        '<div class="field"><label for="rs-time">Estimated delivery time</label>' +
          '<input id="rs-time" value="' + esc(r.deliveryTime) + '"></div>' +
        '<div class="field"><label for="rs-desc">Description</label>' +
          '<textarea id="rs-desc" rows="2">' + esc(r.description) + '</textarea></div>' +
        '<div class="row-between">' +
          '<div><div class="rt">Restaurant active</div><div class="rs">Inactive restaurants never appear as open</div></div>' +
          '<label class="switch"><input id="rs-active" type="checkbox" ' + (r.active !== false ? 'checked' : '') + '><span class="slider"></span></label>' +
        '</div>' +
      '</div>' +
      '<div class="btn-row">' +
        '<button class="btn btn-outline" onclick="showVendorDashboard()">Cancel</button>' +
        '<button class="btn btn-orange" onclick="saveRestaurantSettings()">Save Settings</button>' +
      '</div>' +
    '</div>';
  showScreen('restaurant-settings');
}

function setSettingsImageEmoji(val) {
  var trimmed = String(val || '').trim();
  var hidden = document.getElementById('rs-image');
  var prev = document.getElementById('rs-preview');
  var current = hidden ? hidden.value : '';
  if (trimmed) {
    if (hidden) hidden.value = trimmed;
    if (prev) prev.innerHTML = imageHTML(trimmed, 'rest-thumb');
  } else if (!isImageSrc(current)) {
    if (hidden) hidden.value = '🍽️';
    if (prev) prev.innerHTML = imageHTML('🍽️', 'rest-thumb');
  }
}

function saveRestaurantSettings() {
  var ctx = requireVendorScreen();
  if (!ctx) return;
  var r = ctx.restaurant;
  var name = fieldVal('rs-name');
  if (!name) { markInvalid('rs-name', true); toast('Restaurant name is required.'); return; }
  var imgEl = document.getElementById('rs-image');
  var patch = {
    name: name,
    phone: fieldVal('rs-phone'),
    address: fieldVal('rs-addr'),
    category: fieldVal('rs-cat') || 'General',
    deliveryFee: Math.max(0, toNum(fieldVal('rs-fee'))),
    deliveryTime: fieldVal('rs-time') || '30–45 min',
    description: fieldVal('rs-desc'),
    image: imgEl ? imgEl.value.trim() : '',
    active: (document.getElementById('rs-active') || {}).checked !== false
  };
  SupaData.updateRestaurant(r.id, patch)
    .then(function () { return refreshVendorContext(); })
    .then(function () {
      toast('Settings saved');
      showVendorDashboard();
    })
    .catch(function (err) {
      console.error('[Munch] Settings save failed:', err);
      toast(err.message || 'Could not save.');
    });
}

function openOpeningHours() {
  var ctx = requireVendorScreen();
  if (!ctx) return;
  var r = ctx.restaurant;
  var el = document.getElementById('screen-opening-hours');
  if (!el) return;
  var open = isRestaurantOpen(r);
  el.innerHTML =
    '<div class="dash-head">' +
      '<button class="back-btn" onclick="showVendorDashboard()">← Dashboard</button>' +
      '<h2>Opening Hours</h2>' +
      '<p>Customers see your restaurant as <strong>' + (open ? 'Open' : 'Closed') + '</strong> right now.</p>' +
    '</div>' +
    '<div style="padding:0 16px">' +
      '<div class="form-card">' +
        '<div class="field"><label for="oh-open">Opening time</label>' +
          '<input id="oh-open" type="time" value="' + esc(r.openingTime || '08:00') + '"></div>' +
        '<div class="field"><label for="oh-close">Closing time</label>' +
          '<input id="oh-close" type="time" value="' + esc(r.closingTime || '20:00') + '"></div>' +
        '<p class="hint">If closing time is earlier than opening time, hours are treated as overnight.</p>' +
        '<div class="row-between">' +
          '<div><div class="rt">Restaurant active</div><div class="rs">Inactive stays closed regardless of hours</div></div>' +
          '<label class="switch"><input id="oh-active" type="checkbox" ' + (r.active !== false ? 'checked' : '') + '><span class="slider"></span></label>' +
        '</div>' +
      '</div>' +
      '<div class="btn-row">' +
        '<button class="btn btn-outline" onclick="showVendorDashboard()">Cancel</button>' +
        '<button class="btn btn-orange" onclick="saveOpeningHours()">Save Hours</button>' +
      '</div>' +
    '</div>';
  showScreen('opening-hours');
}

function saveOpeningHours() {
  var ctx = requireVendorScreen();
  if (!ctx) return;
  var r = ctx.restaurant;
  var o = fieldVal('oh-open'), c = fieldVal('oh-close');
  if (!o || !c) { toast('Please set both opening and closing time.'); return; }
  var patch = {
    openingTime: o, closingTime: c,
    active: (document.getElementById('oh-active') || {}).checked !== false
  };
  SupaData.updateRestaurant(r.id, patch)
    .then(function () { return refreshVendorContext(); })
    .then(function () {
      toast('Opening hours saved');
      showVendorDashboard();
    })
    .catch(function (err) { toast(err.message || 'Could not save.'); });
}

function openWhatsAppSettings() {
  var ctx = requireVendorScreen();
  if (!ctx) return;
  var r = ctx.restaurant;
  var el = document.getElementById('screen-whatsapp-settings');
  if (!el) return;
  el.innerHTML =
    '<div class="dash-head">' +
      '<button class="back-btn" onclick="showVendorDashboard()">← Dashboard</button>' +
      '<h2>WhatsApp Settings</h2>' +
      '<p>Orders for ' + esc(r.name) + ' are sent to your WhatsApp.</p>' +
    '</div>' +
    '<div style="padding:0 16px">' +
      '<div class="form-card">' +
        '<div class="field"><label for="ws-num">WhatsApp number *</label>' +
          '<input id="ws-num" type="tel" placeholder="080XXXXXXXX or 2348012345678" value="' + esc(r.whatsapp) + '">' +
          '<p class="hint">Include country code if outside Nigeria. Nigerian numbers starting with 0 are converted automatically.</p></div>' +
        '<div class="row-between">' +
          '<div><div class="rt">Number preview</div><div class="rs" id="ws-preview">' + esc(normalizeWhatsApp(r.whatsapp) || '—') + '</div></div>' +
        '</div>' +
      '</div>' +
      '<div class="btn-row">' +
        '<button class="btn btn-outline" onclick="showVendorDashboard()">Cancel</button>' +
        '<button class="btn btn-orange" onclick="saveWhatsAppSettings()">Save Number</button>' +
      '</div>' +
    '</div>';
  var inp = document.getElementById('ws-num');
  if (inp) inp.addEventListener('input', function () {
    var pv = document.getElementById('ws-preview');
    if (pv) pv.textContent = normalizeWhatsApp(inp.value) || '—';
  });
  showScreen('whatsapp-settings');
}

function saveWhatsAppSettings() {
  var ctx = requireVendorScreen();
  if (!ctx) return;
  var r = ctx.restaurant;
  var num = fieldVal('ws-num');
  if (normalizeWhatsApp(num).length < 10) { markInvalid('ws-num', true); toast('Enter a valid WhatsApp number.'); return; }
  SupaData.updateRestaurant(r.id, { whatsapp: num })
    .then(function () { return refreshVendorContext(); })
    .then(function () {
      toast('WhatsApp number saved');
      showVendorDashboard();
    })
    .catch(function (err) { toast(err.message || 'Could not save.'); });
}

function openShareModal() {
  var ctx = requireVendorScreen();
  if (!ctx) return;
  var r = ctx.restaurant;

  var slug = r.slug || 'restaurant';
  var shareUrl = 'https://munchxpress.com.ng/?r=' + encodeURIComponent(slug);
  var qrUrl = 'https://api.qrserver.com/v1/create-qr-code/?size=300x300&margin=10&data=' + encodeURIComponent(shareUrl);

  var body =
    '<p style="font-size:.85rem;color:var(--muted);margin-bottom:14px;">' +
      'Print this QR code or share the link. When a customer scans or taps it, ' +
      'your menu opens directly.' +
    '</p>' +
    '<div style="text-align:center;padding:8px 0 14px;">' +
      '<img src="' + qrUrl + '" alt="QR code" ' +
        'style="width:220px;height:220px;background:#fff;padding:8px;' +
        'border-radius:12px;border:1px solid var(--border);display:inline-block;">' +
    '</div>' +
    '<div style="background:var(--bg);border:1px solid var(--border);border-radius:10px;' +
      'padding:10px 12px;font-size:.78rem;word-break:break-all;margin-bottom:14px;' +
      'font-family:monospace;color:var(--text);text-align:center;">' +
      esc(shareUrl) +
    '</div>';

  showModal({
    title: 'Share ' + r.name,
    body: body,
    actions: [
      { label: 'Copy Link', className: 'btn-teal', keepOpen: true, onClick: function () {
          if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(shareUrl).then(function () {
              toast('Link copied');
            }).catch(function () {
              toast('Copy the link from the box above');
            });
          } else {
            toast('Copy the link from the box above');
          }
        } },
      { label: 'Close', className: 'btn-outline' }
    ]
  });
}