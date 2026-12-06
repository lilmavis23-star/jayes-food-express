'use strict';
/* Munch Express — multi-step checkout, distance-based delivery fee & receipt upload. */

var pendingReceiptBlob = null;
var pendingDeliveryLat = null;
var pendingDeliveryLng = null;
var checkoutStep = 1;
var tempCheckoutData = {};

// — DELIVERY PRICING CONFIG —
var DELIVERY_RATE_PER_KM = 250;
var MINIMUM_DELIVERY_FEE = 500;

function openCheckout() {
  try {
    var data = cartLines();

    if (!data || !data.cart || !data.lines || !data.lines.length) {
      toast('Your cart is empty.');
      return;
    }

    closeCart();

    state.checkoutOption = 'Delivery';
    pendingReceiptBlob = null;
    pendingDeliveryLat = null;
    pendingDeliveryLng = null;
    checkoutStep = 1;
    tempCheckoutData = {};

    /* logged-in customers: prefill name, phone, default location and its map pin */
    try {
      if (typeof caCheckoutPrefill === 'function') {
        tempCheckoutData = caCheckoutPrefill() || {};
      }
    } catch (e) {
      tempCheckoutData = {};
    }

    renderCheckout();

    // Open the overlay safely
    var overlay = document.getElementById('checkout-overlay');
    if (overlay) overlay.classList.add('open');

    document.body.style.overflow = 'hidden';

  } catch (err) {
    console.error('Checkout Error:', err);
    alert('Error opening checkout: ' + err.message);
  }
}

function closeCheckout() {
  var overlay = document.getElementById('checkout-overlay');
  if (overlay) overlay.classList.remove('open');
  document.body.style.overflow = '';
}

function setCheckoutOption(opt) {
  state.checkoutOption = opt;
  renderCheckout();
}

function updateCheckoutStepper(step) {
  var nav = document.getElementById('checkoutStepper');
  if (!nav) return;

  var CHECK_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 6L9 17l-5-5"/></svg>';

  var items = nav.querySelectorAll('[data-step-num]');

  for (var i = 0; i < items.length; i++) {
    var item = items[i];
    var n = parseInt(item.getAttribute('data-step-num'), 10);
    var dot = item.querySelector('.stepper__dot');

    item.classList.remove('is-done', 'is-active');

    if (n < step) {
      item.classList.add('is-done');
      if (dot) dot.innerHTML = CHECK_SVG;
    } else if (n === step) {
      item.classList.add('is-active');
      if (dot) dot.textContent = String(n);
    } else {
      if (dot) dot.textContent = String(n);
    }
  }
}

// — MATH: Calculate Distance in Kilometers —
function getDistanceInKm(lat1, lon1, lat2, lon2) {
  var R = 6371;
  var dLat = (lat2 - lat1) * (Math.PI / 180);
  var dLon = (lon2 - lon1) * (Math.PI / 180);

  var a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1 * (Math.PI / 180)) * Math.cos(lat2 * (Math.PI / 180)) *
    Math.sin(dLon / 2) * Math.sin(dLon / 2);

  var c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

function renderCheckout() {
  var el = document.getElementById('checkout-body');
  if (!el) return;

  var data = cartLines();

  if (!data || !data.cart || !data.lines.length) {
    closeCheckout();
    openCart();
    return;
  }

  var r = data.restaurant;

  if (!r) {
    closeCheckout();
    openCart();
    return;
  }

  var isDel = state.checkoutOption === 'Delivery';
  var hasBank = r.bankName && r.accountNumber;

  updateCheckoutStepper(checkoutStep);

  // ==========================================
  // STEP 1: YOUR DETAILS
  // ==========================================
  if (checkoutStep === 1) {
    var loc = tempCheckoutData.loc || '';
    var name = tempCheckoutData.name || '';
    var phone = tempCheckoutData.phone || '';

    var formHTML =
      '<div class="form-card"><h3>STEP 1 — YOUR DETAILS</h3>' +
        '<div class="field"><label for="co-name">Your name *</label><input id="co-name" placeholder="e.g. John Ade" value="' + esc(name) + '"></div>' +
        '<div class="field"><label for="co-phone">Phone number *</label><input id="co-phone" type="tel" placeholder="080XXXXXXXX" value="' + esc(phone) + '"></div>' +
        '<div class="field"><label>Order option</label>' +
          '<div class="radio-row">' +
            '<label class="radio-card' + (isDel ? ' sel' : '') + '"><input type="radio" name="co-opt" ' + (isDel ? 'checked' : '') + ' onchange="setCheckoutOption(\'Delivery\')">Delivery</label>' +
            '<label class="radio-card' + (!isDel ? ' sel' : '') + '"><input type="radio" name="co-opt" ' + (!isDel ? 'checked' : '') + ' onchange="setCheckoutOption(\'Pickup\')">Pickup</label>' +
          '</div></div>' +
        '<div class="field">' +
          '<label for="co-loc">Delivery location' + (isDel ? ' *' : '') + '</label>' +
          '<div class="location-row">' +
            '<input id="co-loc" placeholder="Street, area..." value="' + esc(loc) + '">' +
            '<button type="button" class="location-pin-btn" id="co-pin-btn" onclick="pickLocationOnMap()">' +
              '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/></svg> Pin' +
            '</button>' +
          '</div>' +
          '<div id="co-pin-status"></div>' +
        '</div>' +
        '<div class="field"><label for="co-note">Order note / instructions</label><textarea id="co-note" rows="2" placeholder="Optional">' + esc(tempCheckoutData.note || '') + '</textarea></div>' +
      '</div>';

    var offerHTML = (typeof welcomeNudgeHTML === 'function') ? welcomeNudgeHTML('checkout') : '';

    el.innerHTML = offerHTML + formHTML +
      '<button class="btn btn-orange btn-block" onclick="saveStep1AndContinue()" style="height:52px;font-size:16px;">Continue to Payment →</button>' +
      '<p class="mt8" style="text-align:center"><button class="btn-ghost" onclick="closeCheckout();openCart()">← Back to cart</button></p>';

    updatePinStatus();

    /* logged-in customers: show their saved-location chips */
    try {
      if (typeof caCheckoutAddrChips === 'function') {
        caCheckoutAddrChips();
      }
    } catch (e) {}
  }

  // ==========================================
  // STEP 2: ORDER SUMMARY & PAYMENT
  // ==========================================
  else if (checkoutStep === 2) {
    var distanceKm = 0;
    var deliveryFeeToUse = 0;
    var isDistanceCalculated = false;

    if (isDel) {
      if (
        pendingDeliveryLat != null &&
        pendingDeliveryLng != null &&
        r.lat != null &&
        r.lng != null
      ) {
        distanceKm = getDistanceInKm(
          r.lat,
          r.lng,
          pendingDeliveryLat,
          pendingDeliveryLng
        );

        var rawFee = distanceKm * DELIVERY_RATE_PER_KM;

        deliveryFeeToUse = Math.max(
          MINIMUM_DELIVERY_FEE,
          Math.round(rawFee / 50) * 50
        );

        isDistanceCalculated = true;
      } else {
        deliveryFeeToUse = data.deliveryFee || 0;
      }
    } else {
      deliveryFeeToUse = 0;
    }

    tempCheckoutData.calculatedDeliveryFee = deliveryFeeToUse;

    var elig = (typeof welcomeEligible === 'function') && welcomeEligible();
    var disc = elig ? welcomeDiscount(data.foodTotal) : 0;
    var feeCharged = elig ? 0 : deliveryFeeToUse;

    var grand =
      data.foodTotal -
      disc +
      feeCharged +
      (data.disposableFee || 0) +
      (data.serviceFee || 0);

    tempCheckoutData.discount = disc;
    tempCheckoutData.grandTotal = grand;
    tempCheckoutData.welcome = elig;

    var summaryHTML =
      '<div class="form-card"><h3>ORDER SUMMARY — ' + esc(r.name) + '</h3>' +

        data.lines.map(function (l) {
          return '<div class="row-between"><span class="rt">' +
            esc(l.product.name) + ' × ' + l.qty +
            '</span><span class="rt">' + money(l.line) + '</span></div>';
        }).join('') +

        '<div class="row-between mt8"><span class="rs">Food Total</span><span class="rt">' + money(data.foodTotal) + '</span></div>' +

        (disc > 0
          ? '<div class="row-between"><span class="rs wo-free">Welcome offer (' +
            (typeof welcomePct === 'function' ? welcomePct() : 15) +
            '% off)</span><span class="rt wo-free">−' + money(disc) + '</span></div>'
          : '') +

        (isDel
          ? '<div class="row-between"><span class="rs">Delivery ' +
            (isDistanceCalculated ? '(' + distanceKm.toFixed(1) + ' km)' : '') +
            '</span><span class="rt">' +
            (elig
              ? '<span class="wo-old">' + money(deliveryFeeToUse) + '</span><span class="wo-free">FREE</span>'
              : money(deliveryFeeToUse)) +
            '</span></div>'
          : '') +

        (data.disposableFee > 0
          ? '<div class="row-between"><span class="rs">Pack</span><span class="rt">' + money(data.disposableFee) + '</span></div>'
          : '') +

        (data.serviceFee > 0
          ? '<div class="row-between"><span class="rs">Service Fee</span><span class="rt">' + money(data.serviceFee) + '</span></div>'
          : '') +

        '<div class="row-between" style="border-top:1px dashed var(--border);margin-top:8px;padding-top:10px;">' +
          '<span class="rt" style="font-weight:900;">Total</span>' +
          '<span class="rt" style="color:var(--teal);font-weight:900;font-size:18px;">' + money(grand) + '</span>' +
        '</div>' +
      '</div>';

    var bankHTML = '';

    if (hasBank) {
      bankHTML =
        '<div class="form-card">' +
          '<h3>STEP 2 — PAY</h3>' +
          '<p style="font-size:13px;color:var(--muted);margin-bottom:12px;">Transfer <strong>' + money(grand) + '</strong> to the account below.</p>' +
          '<div style="background:var(--bg);border:1px solid var(--border);border-radius:12px;padding:14px;">' +
            '<div class="row-between"><span class="rs">Bank</span><span class="rt">' + esc(r.bankName) + '</span></div>' +
            '<div class="row-between"><span class="rs">Account Name</span><span class="rt">' + esc(r.accountName || r.name) + '</span></div>' +
            '<div class="row-between"><span class="rs">Account Number</span><span class="rt" style="font-family:monospace;font-size:16px;letter-spacing:1px;">' + esc(r.accountNumber) + '</span></div>' +
          '</div>' +
          '<button type="button" class="btn btn-teal btn-block" style="margin-top:12px;" onclick="copyBankDetails()">Copy Account Details</button>' +
        '</div>';
    } else {
      bankHTML =
        '<div class="form-card"><div style="background:#FBEEE5;padding:14px;border-radius:12px;color:#8A4520;font-size:13px;">This restaurant hasn\'t set up bank details yet.</div></div>';
    }

    var nextBtn = hasBank
      ? '<button class="btn btn-orange btn-block" onclick="goToCheckoutStep(3)" style="height:52px;font-size:16px;margin-top:16px;">I have made this transfer →</button>'
      : '';

    el.innerHTML = summaryHTML + bankHTML + nextBtn +
      '<p class="mt8" style="text-align:center"><button class="btn-ghost" onclick="goToCheckoutStep(1)">← Back to Details</button></p>';
  }

  // ==========================================
  // STEP 3: UPLOAD RECEIPT
  // ==========================================
  else if (checkoutStep === 3) {
    var receiptHTML =
      '<div class="form-card"><h3>STEP 3 — UPLOAD RECEIPT</h3>' +
        '<p style="font-size:13px;color:var(--muted);margin-bottom:12px;">Take a screenshot of your transfer confirmation and upload it here.</p>' +
        '<input type="file" id="receipt-file" accept="image/*" onchange="handleReceiptUpload(this)" style="display:none;">' +
        '<div id="receipt-preview" onclick="document.getElementById(\'receipt-file\').click()" ' +
          'style="border:2px dashed var(--border);border-radius:12px;padding:24px 16px;text-align:center;cursor:pointer;background:var(--bg);">' +

          (pendingReceiptBlob
            ? '<p style="font-size:13px;color:var(--teal);margin:0;">Receipt attached ✓ (Tap to change)</p>'
            : '<p style="font-size:14px;color:var(--muted);margin:0;">Tap to upload receipt</p>') +

        '</div>' +
      '</div>';

    el.innerHTML = receiptHTML +
      '<button class="btn btn-orange btn-block" id="checkout-submit-btn" onclick="submitCheckout()" style="height:52px;font-size:16px;">Place Order</button>' +
      '<p class="mt8" style="text-align:center"><button class="btn-ghost" onclick="goToCheckoutStep(2)">← Back to Payment</button></p>';
  }
}

function goToCheckoutStep(step) {
  checkoutStep = step;
  renderCheckout();

  var body = document.getElementById('checkout-body');
  if (body) body.scrollTop = 0;
}

function saveStep1AndContinue() {
  var name = fieldVal('co-name');
  var phone = fieldVal('co-phone');
  var loc = fieldVal('co-loc');
  var note = fieldVal('co-note');

  var ok = true;

  ok = markInvalid('co-name', !name) && ok;
  ok = markInvalid('co-phone', phone.replace(/\D/g, '').length < 7) && ok;

  if (state.checkoutOption === 'Delivery') {
    ok = markInvalid('co-loc', !loc) && ok;
  }

  if (!ok) {
    toast('Please fill in the required fields.');
    return;
  }

  tempCheckoutData = {
    name: name,
    phone: phone,
    loc: loc,
    note: note
  };

  if (
    typeof welcomeLoad === 'function' &&
    typeof welcomeIsCustomer === 'function' &&
    welcomeIsCustomer()
  ) {
    welcomeLoad().then(
      function () { goToCheckoutStep(2); },
      function () { goToCheckoutStep(2); }
    );
  } else {
    goToCheckoutStep(2);
  }
}

function copyBankDetails() {
  var data = cartLines();
  var r = data.restaurant;

  if (!r) return;

  var text =
    r.bankName + '\n' +
    (r.accountName || r.name) + '\n' +
    r.accountNumber;

  if (navigator.clipboard) {
    navigator.clipboard.writeText(text).then(function () {
      toast('Account details copied');
    });
  } else {
    toast('Copy manually');
  }
}

async function handleReceiptUpload(input) {
  var f = input.files && input.files[0];
  if (!f) return;

  if (!/^image\//i.test(f.type)) {
    toast('Please choose an image file.');
    input.value = '';
    return;
  }

  var prev = document.getElementById('receipt-preview');

  if (prev) {
    prev.innerHTML = '<p style="font-size:13px;color:var(--muted);margin:0;">Processing…</p>';
  }

  try {
    var blob = await compressImageToBlob(f, 1000, 0.75);
    pendingReceiptBlob = blob;

    if (prev) {
      var url = URL.createObjectURL(blob);

      prev.innerHTML =
        '<img src="' + url + '" style="max-width:100%;max-height:160px;border-radius:10px;display:block;margin:0 auto;">' +
        '<p style="font-size:11px;color:var(--muted);margin-top:8px;">' +
        Math.round(blob.size / 1024) + ' KB — tap to change</p>';
    }

  } catch (err) {
    toast('Could not process image.');
    pendingReceiptBlob = null;

    if (prev) {
      prev.innerHTML = '<p style="font-size:14px;color:var(--muted);margin:0;">Tap to upload receipt</p>';
    }
  }
}

function pickLocationOnMap() {
  openMapPicker(pendingDeliveryLat, pendingDeliveryLng).then(function (result) {
    if (!result) return;

    pendingDeliveryLat = result.lat;
    pendingDeliveryLng = result.lng;

    updatePinStatus();

    if (checkoutStep === 2) renderCheckout();
  });
}

function updatePinStatus() {
  var el = document.getElementById('co-pin-status');
  var btn = document.getElementById('co-pin-btn');

  if (!el) return;

  if (pendingDeliveryLat != null && pendingDeliveryLng != null) {
    el.innerHTML =
      '<div class="location-status" style="font-size:12px;color:var(--green);font-weight:700;margin-top:6px;">✓ Exact location pinned</div>';

    if (btn) btn.classList.add('active');

  } else {
    el.innerHTML = '';
    if (btn) btn.classList.remove('active');
  }
}

function submitCheckout() {
  if (!pendingReceiptBlob) {
    toast('Please upload your payment receipt.');
    return;
  }

  var data = cartLines();
  var r = data.restaurant;
  var isDel = state.checkoutOption === 'Delivery';

  var btn = document.getElementById('checkout-submit-btn');

  if (btn) {
    btn.disabled = true;
    btn.classList.add('btn-loading');
    btn.textContent = 'Placing…';
  }

  var finalDeliveryFee = tempCheckoutData.calculatedDeliveryFee || 0;

  var grand = (typeof tempCheckoutData.grandTotal === 'number')
    ? tempCheckoutData.grandTotal
    : data.foodTotal + finalDeliveryFee + (data.disposableFee || 0) + (data.serviceFee || 0);

  SupaImages.uploadReceipt(pendingReceiptBlob)
    .then(function (receiptUrl) {
      return SupaOrders.create({
        restaurantId: r.id,
        restaurantName: r.name,
        customerName: tempCheckoutData.name,
        customerPhone: tempCheckoutData.phone,
        deliveryLocation: tempCheckoutData.loc,
        orderOption: state.checkoutOption,
        instructions: tempCheckoutData.note,

        items: data.lines.map(function (l) {
          return {
            name: l.product.name,
            qty: l.qty,
            price: l.price,
            line: l.line
          };
        }),

        foodTotal: data.foodTotal,
        deliveryFee: finalDeliveryFee,
        grandTotal: grand,
        receiptUrl: receiptUrl,
        deliveryLat: pendingDeliveryLat,
        deliveryLng: pendingDeliveryLng,
        serviceFee: data.serviceFee
      });
    })
    .then(function (row) {
      pendingReceiptBlob = null;
      setCart(null);

      try {
        if (typeof welcomeLoad === 'function') {
          setTimeout(welcomeLoad, 400);
        }
      } catch (e) {}

      /* remember the order so a logged-in customer’s account can claim it */
      try {
        if (typeof caOrderPlaced === 'function') {
          caOrderPlaced(row.order_code, tempCheckoutData);
        }
      } catch (e) {}

      showOrderConfirmation(row.order_code, r.name, grand);
    })
    .catch(function (err) {
      toast(err.message || 'Could not place order.');

      if (btn) {
        btn.disabled = false;
        btn.classList.remove('btn-loading');
        btn.textContent = 'Place Order';
      }
    });
}

function showOrderConfirmation(code, restaurantName, total) {
  checkoutStep = 4;
  updateCheckoutStepper(4);

  var el = document.getElementById('checkout-body');

  el.innerHTML =
    '<div style="text-align:center;padding:20px 8px;">' +
      '<div style="width:72px;height:72px;border-radius:50%;background:var(--green-bg);display:grid;place-items:center;margin:0 auto 16px;">' +
        '<svg viewBox="0 0 16 16" style="width:38px;height:38px;"><path d="M4 8.5l3 3 5-6" stroke="#3E8B5F" stroke-width="2.4" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>' +
      '</div>' +
      '<h2 style="font-size:22px;color:var(--text);margin-bottom:6px;">Order Placed!</h2>' +
      '<p style="font-size:14px;color:var(--muted);margin-bottom:24px;">We\'ve sent your order to <strong>' + esc(restaurantName) + '</strong>.</p>' +

      (tempCheckoutData && tempCheckoutData.welcome
        ? '<p style="font-size:13px;color:#2E7D52;font-weight:700;margin:-12px 0 18px;">🎁 Welcome offer applied: free delivery + 15% off</p>'
        : '') +

    '</div>' +

    '<div style="background:var(--bg);border:1px solid var(--border);border-radius:14px;padding:18px;text-align:center;margin-bottom:16px;">' +
      '<p style="font-size:12px;color:var(--muted);margin-bottom:6px;text-transform:uppercase;font-weight:700;">Your Order Code</p>' +
      '<p style="font-size:26px;font-weight:900;color:var(--teal);font-family:monospace;letter-spacing:.05em;margin:0;">' + esc(code) + '</p>' +
    '</div>' +

    '<p style="font-size:13px;color:var(--muted);text-align:center;margin-bottom:20px;">Save this code. You can use it to track your order.</p>' +

    '<button class="btn btn-outline btn-block" onclick="copyOrderCode(\'' + esc(code) + '\')" style="margin-bottom:10px;">Copy Order Code</button>' +
    '<button class="btn btn-orange btn-block" onclick="closeCheckout();openHome()">Done</button>';

  /* guests: offer a free account (safe if the account file is missing) */
  try {
    if (typeof caAfterOrder === 'function') {
      caAfterOrder(code);
    }
  } catch (e) {}
}

function copyOrderCode(code) {
  if (navigator.clipboard) {
    navigator.clipboard.writeText(code).then(function () {
      toast('Code copied');
    });
  } else {
    toast('Copy manually: ' + code);
  }
}