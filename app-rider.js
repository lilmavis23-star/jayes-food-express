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

  var photoBlob = _riderPhotoBlob;
  var userId = null;

  SupaAuth.signUp(email, pass, {
    role: 'rider',
    rider_name: name,
    phone: phone
  })
    .then(function (data) {
      if (!data.session) {
        /* Email confirmation on — sign in immediately to get a session for upload */
        return SupaAuth.signIn(email, pass);
      }
      return data;
    })
    .then(function (data) {
      userId = data && data.user ? data.user.id :
                (data && data.session && data.session.user ? data.session.user.id : null);
      if (!userId) throw new Error('Could not establish session.');

      /* Upload photo to private bucket */
      var path = 'rider_' + userId + '_' + Date.now() + '.jpg';
      return sb.storage.from('munch-rider-docs').upload(path, photoBlob, {
        cacheControl: '3600',
        upsert: false,
        contentType: photoBlob.type || 'image/jpeg'
      }).then(function (res) {
        if (res.error) throw res.error;
        return path;
      });
    })
    .then(function (photoPath) {
      return sb.from('riders').insert({
        user_id: userId,
        name: name,
        phone: phone,
        address: address,
        email: email,
        nin: nin,
        bvn: '',
        photo_url: photoPath,
        vehicle_type: vehicle,
        status: 'pending'
      });
    })
    .then(function (res) {
      if (res.error) throw res.error;
      _riderPhotoBlob = null;
      showScreen('rider-pending');
    })
    .catch(function (err) {
      console.error('[Munch rider] Signup failed:', err);
      var msg = err.message || 'Could not submit application.';
      if (/user already registered/i.test(msg)) {
        msg = 'An account with this email already exists. Try logging in with it.';
      } else if (/email not confirmed/i.test(msg)) {
        msg = 'Please confirm your email first, then log in.';
      }
      toast(msg);
      if (btn) { btn.disabled = false; btn.textContent = 'Submit Application'; }
    });

  return false;
}

/* Returns true if the URL has ?rider and we routed to rider signup */
function checkRiderDeepLink() {
  try {
    var params = new URLSearchParams(window.location.search);
    if (!params.has('rider')) return false;
    openRiderSignup();
    return true;
  } catch (e) {
    console.warn('[Munch rider] URL check failed:', e);
    return false;
  }
}

/* Wire form listener once DOM is ready */
document.addEventListener('DOMContentLoaded', function () {
  var form = document.getElementById('riderForm');
  if (form) form.addEventListener('submit', handleRiderSubmit);
});