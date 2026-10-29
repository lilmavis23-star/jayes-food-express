'use strict';
/* Munch Express — rider signup. */

var _riderPhotoBlob = null;

function openRiderSignup() {
  _riderPhotoBlob = null;
  var form = document.getElementById('riderForm');
  if (form) form.reset();
  var prev = document.getElementById('rd-photo-preview');
  if (prev) prev.innerHTML = '<p style="font-size:14px;color:var(--muted);margin:0;">Tap to upload a clear selfie</p>';
  showScreen('rider-signup');
}

async function handleRiderPhoto(input) {
  var f = input.files && input.files[0];
  if (!f) return;
  if (!/^image\//i.test(f.type)) { toast('Please choose an image file.'); input.value = ''; return; }

  var prev = document.getElementById('rd-photo-preview');
  if (prev) prev.innerHTML = '<p style="font-size:13px;color:var(--muted);margin:0;">Processing...</p>';

  try {
    var blob = await compressImageToBlob(f, 800, 0.8);
    _riderPhotoBlob = blob;
    /* Persist as data URL so we can upload it after email confirmation */
    var reader = new FileReader();
    reader.onload = function (ev) {
      try { localStorage.setItem('munch_pending_rider_photo', ev.target.result); } catch (e) {}
    };
    reader.readAsDataURL(blob);

    if (prev) {
      var url = URL.createObjectURL(blob);
      prev.innerHTML =
        '<img src="' + url + '" style="max-width:140px;max-height:140px;border-radius:12px;display:block;margin:0 auto;">' +
        '<p style="font-size:11px;color:var(--muted);margin-top:8px;">' + Math.round(blob.size / 1024) + ' KB · tap to change</p>';
    }
  } catch (err) {
    console.error('[Munch rider] Photo error:', err);
    toast('Could not process that image.');
    _riderPhotoBlob = null;
    if (prev) prev.innerHTML = '<p style="font-size:14px;color:var(--muted);margin:0;">Tap to upload a clear selfie</p>';
  }
}

function handleRiderSubmit(e) {
  if (e && e.preventDefault) e.preventDefault();

  var name = fieldVal('rd-name');
  var phone = fieldVal('rd-phone');
  var email = fieldVal('rd-email').toLowerCase();
  var address = fieldVal('rd-address');
  var nin = fieldVal('rd-nin');
  var vehicle = (document.getElementById('rd-vehicle') || {}).value || 'bike';
  var passEl = document.getElementById('rd-pass');
  var pass = passEl ? passEl.value : '';

  var ok = true;
  ok = markInvalid('rd-name', !name) && ok;
  ok = markInvalid('rd-phone', phone.replace(/\D/g, '').length < 7) && ok;
  ok = markInvalid('rd-email', !/^\S+@\S+\.\S+$/.test(email)) && ok;
  ok = markInvalid('rd-address', !address) && ok;
  ok = markInvalid('rd-nin', nin.replace(/\D/g, '').length < 10) && ok;
  ok = markInvalid('rd-pass', pass.length < 6) && ok;
  if (!ok) { toast('Please fill in all required fields.'); return false; }
  if (!_riderPhotoBlob) { toast('Please upload your photo.'); return false; }

  var btn = e.target.querySelector('button[type=submit]');
  if (btn) { btn.disabled = true; btn.textContent = 'Submitting...'; }

  /* Save rider info so we can complete the signup after email confirmation */
  try {
    localStorage.setItem('munch_pending_rider', JSON.stringify({
      name: name,
      phone: phone,
      email: email,
      address: address,
      nin: nin,
      vehicle: vehicle
    }));
  } catch (e2) {}

  SupaAuth.signUp(email, pass, {
    role: 'rider',
    rider_name: name,
    phone: phone,
    address: address,
    nin: nin,
    vehicle: vehicle
  })
    .then(function (data) {
      if (!data.session) {
        /* Email confirmation required. Row is created by the SQL trigger.
           Show the pending screen. */
        _riderPhotoBlob = null;
        showScreen('rider-pending');
        return;
      }
      /* Session exists (email confirm off) — upload photo immediately */
      return completeRiderSignup();
    })
    .catch(function (err) {
      console.error('[Munch rider] Signup failed:', err);
      var msg = err.message || 'Could not submit application.';
      if (/user already registered/i.test(msg)) {
        msg = 'An account with this email already exists.';
      } else if (/email not confirmed/i.test(msg)) {
        msg = 'Please check your email for the confirmation link.';
      }
      toast(msg);
      if (btn) { btn.disabled = false; btn.textContent = 'Submit Application'; }
    });

  return false;
}

/* Complete the signup: upload photo, update rider row. Called after login or immediately. */
function completeRiderSignup() {
  return SupaAuth.getUser().then(function (user) {
    if (!user) throw new Error('Not signed in.');

    var photoDataUrl = null;
    try { photoDataUrl = localStorage.getItem('munch_pending_rider_photo'); } catch (e) {}
    var pendingInfo = null;
    try { pendingInfo = JSON.parse(localStorage.getItem('munch_pending_rider') || 'null'); } catch (e) {}

    var uploadPromise = Promise.resolve('');
    if (photoDataUrl) {
      uploadPromise = fetch(photoDataUrl)
        .then(function (r) { return r.blob(); })
        .then(function (blob) {
          var path = 'rider_' + user.id + '_' + Date.now() + '.jpg';
          return sb.storage.from('munch-rider-docs').upload(path, blob, {
            cacheControl: '3600',
            upsert: false,
            contentType: 'image/jpeg'
          }).then(function (res) {
            if (res.error) throw res.error;
            return path;
          });
        });
    }

    return uploadPromise.then(function (photoPath) {
      var patch = {};
      if (photoPath) patch.photo_url = photoPath;
      if (pendingInfo) {
        patch.name = pendingInfo.name;
        patch.phone = pendingInfo.phone;
        patch.address = pendingInfo.address;
        patch.nin = pendingInfo.nin;
        patch.vehicle_type = pendingInfo.vehicle;
      }
      return sb.from('riders').update(patch).eq('user_id', user.id).then(function (res) {
        if (res.error) throw res.error;
        try {
          localStorage.removeItem('munch_pending_rider');
          localStorage.removeItem('munch_pending_rider_photo');
        } catch (e) {}
        return true;
      });
    });
  });
}

function routeRiderIfApplicable() {
  return SupaAuth.getUser().then(function (user) {
    if (!user) return false;
    return SupaRiders.getMine().then(function (rider) {
      if (!rider) return false;
      /* Complete photo upload if there's pending data */
      var pendingPhoto = null;
      try { pendingPhoto = localStorage.getItem('munch_pending_rider_photo'); } catch (e) {}
      if (pendingPhoto) {
        return completeRiderSignup().then(function () {
          return SupaRiders.getMine();
        }).then(function (fresh) {
          if (fresh && fresh.status === 'approved') renderRiderApproved(fresh);
          else renderRiderPending();
          return true;
        });
      }
      if (rider.status === 'approved') renderRiderApproved(rider);
      else renderRiderPending();
      return true;
    });
  }).catch(function (err) {
    console.warn('[Munch rider] Route check failed:', err);
    return false;
  });
}

function renderRiderPending() {
  var el = document.getElementById('screen-rider-pending');
  if (!el) return;
  el.innerHTML =
    '<div style="padding:60px 24px;text-align:center;">' +
      '<div style="width:80px;height:80px;border-radius:50%;background:var(--orange-soft);display:grid;place-items:center;margin:0 auto 20px;">' +
        '<svg viewBox="0 0 24 24" width="38" height="38" fill="none" stroke="#E07845" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' +
          '<circle cx="12" cy="12" r="10"/>' +
          '<polyline points="12 6 12 12 16 14"/>' +
        '</svg>' +
      '</div>' +
      '<h2 style="font-size:22px;font-weight:800;color:var(--teal);margin-bottom:8px;">Waiting for approval</h2>' +
      '<p style="font-size:14px;color:var(--muted);line-height:1.6;margin-bottom:6px;">' +
        'Your application has been received and is being reviewed.' +
      '</p>' +
      '<p style="font-size:13px;color:var(--muted);line-height:1.5;">' +
        'I will message you on WhatsApp within 24 hours.' +
      '</p>' +
      '<button class="btn btn-outline btn-block" style="margin-top:24px;" onclick="openHome()">Browse as customer</button>' +
    '</div>';
  showScreen('rider-pending');
}

function renderRiderApproved(rider) {
  var el = document.getElementById('screen-rider-pending');
  if (!el) return;
  el.innerHTML =
    '<div style="padding:60px 24px;text-align:center;">' +
      '<div style="width:80px;height:80px;border-radius:50%;background:var(--green-bg);display:grid;place-items:center;margin:0 auto 20px;">' +
        '<svg viewBox="0 0 16 16" width="40" height="40"><path d="M4 8.5l3 3 5-6" stroke="#3E8B5F" stroke-width="2.2" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>' +
      '</div>' +
      '<h2 style="font-size:22px;font-weight:800;color:var(--teal);margin-bottom:8px;">You are approved</h2>' +
      '<p style="font-size:14px;color:var(--muted);line-height:1.6;margin-bottom:16px;">' +
        'Welcome aboard, ' + esc(String(rider.name || '').split(' ')[0]) + '. Your rider dashboard is coming soon. I will notify you on WhatsApp when the first orders are ready.' +
      '</p>' +
      '<div style="background:var(--bg);border:1px solid var(--border);border-radius:12px;padding:14px;margin-bottom:20px;text-align:left;">' +
        '<div class="row-between"><span class="rs">Status</span><span class="rt" style="color:#3E8B5F;font-weight:800;">Approved</span></div>' +
        '<div class="row-between"><span class="rs">Vehicle</span><span class="rt">' + esc(rider.vehicle_type || 'bike') + '</span></div>' +
        '<div class="row-between"><span class="rs">Phone</span><span class="rt">' + esc(rider.phone || '') + '</span></div>' +
      '</div>' +
      '<button class="btn btn-outline btn-block" onclick="openHome()">Browse as customer</button>' +
    '</div>';
  showScreen('rider-pending');
}

function checkRiderDeepLink() {
  try {
    var params = new URLSearchParams(window.location.search);
    if (!params.has('rider')) return false;
    
    // 1. Check if they are already logged in
    SupaAuth.getUser().then(function(user) {
      if (user) {
        // They are logged in, take them to the dashboard
        if (typeof openRiderAccess === 'function') openRiderAccess();
        else showScreen('rider-dashboard');
      } else {
        // Not logged in, show the login screen
        showScreen('rider-login');
      }
    });
    return true;
  } catch (e) {
    console.warn('[Munch rider] URL check failed:', e);
    return false;
  }
}