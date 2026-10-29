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
        _riderPhotoBlob = null;
        showScreen('rider-pending');
        return;
      }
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

document.addEventListener('DOMContentLoaded', function () {
  var form = document.getElementById('riderForm');
  if (form) form.addEventListener('submit', handleRiderSubmit);
});