
'use strict';

/* =========================================================
   MUNCHXPRESS — CENTRAL SUPABASE VENDOR PIN SECURITY
   PINs are stored as hashes in Supabase, never localStorage.
========================================================= */

var currentPinAttempt = '';
var pinMode = 'verify';
var pinProcessing = false;
window.isVendorUnlocked = false;

function promptVendorPin() {
  var keypad = document.getElementById('pin-keypad');
  var titleEl = document.getElementById('pin-title');
  var subEl = document.getElementById('pin-sub');
  var errEl = document.getElementById('pin-error');
  var pinScreen = document.getElementById('screen-vendor-pin');

  if (!titleEl || !keypad || !pinScreen) {
    alert('PIN screen HTML is missing.');
    return;
  }

  var screens = document.querySelectorAll('.screen');
  for (var i = 0; i < screens.length; i++) {
    screens[i].classList.remove('active');
    screens[i].style.display = 'none';
  }

  pinScreen.classList.add('active');
  pinScreen.style.display = 'block';
  window.scrollTo(0, 0);

  window.isVendorUnlocked = false;
  currentPinAttempt = '';
  pinProcessing = false;
  updatePinDots();

  titleEl.textContent = 'Checking security...';
  subEl.textContent = 'Please wait while we verify your account.';
  errEl.textContent = '';
  keypad.style.display = 'none';

  sb.rpc('vendor_pin_status')
    .then(function (res) {
      if (res.error) throw res.error;

      var status = res.data || {};

      if (status.locked) {
        var mins = Math.max(
          1,
          Math.ceil((new Date(status.locked_until).getTime() - Date.now()) / 60000)
        );

        titleEl.textContent = 'Profile Locked';
        subEl.textContent = 'Too many failed attempts.';
        errEl.textContent = 'Try again in ' + mins + ' minute' + (mins === 1 ? '' : 's') + '.';
        keypad.style.display = 'none';
        return;
      }

      keypad.style.display = 'grid';

      if (!status.has_pin) {
        pinMode = 'setup';
        titleEl.textContent = 'Create a PIN';
        subEl.textContent = 'Set a 4-digit PIN to secure your dashboard.';
      } else {
        pinMode = 'verify';
        titleEl.textContent = 'Enter PIN';
        subEl.textContent = 'Enter your 4-digit security PIN.';
      }

      currentPinAttempt = '';
      updatePinDots();
    })
    .catch(function (err) {
      console.error('[Munch] PIN status error:', err);
      titleEl.textContent = 'Security unavailable';
      subEl.textContent = 'We could not connect to your security settings.';
      errEl.textContent = err.message || 'Please check your connection and try again.';
      keypad.style.display = 'none';
    });
}


function pressPin(num) {
  if (pinProcessing || currentPinAttempt.length >= 4) return;

  currentPinAttempt += String(num);
  updatePinDots();

  if (currentPinAttempt.length === 4) {
    setTimeout(processPin, 200);
  }
}


function deletePin() {
  if (pinProcessing || currentPinAttempt.length === 0) return;

  currentPinAttempt = currentPinAttempt.slice(0, -1);
  updatePinDots();
}


function updatePinDots() {
  var dots = document.querySelectorAll('.pin-dot');

  for (var i = 0; i < dots.length; i++) {
    if (i < currentPinAttempt.length) {
      dots[i].style.background = 'var(--teal)';
      dots[i].style.borderColor = 'var(--teal)';
    } else {
      dots[i].style.background = 'transparent';
      dots[i].style.borderColor = 'var(--border)';
    }
  }
}


function processPin() {
  if (pinProcessing || currentPinAttempt.length !== 4) return;

  pinProcessing = true;

  var enteredPin = currentPinAttempt;
  var errEl = document.getElementById('pin-error');
  var titleEl = document.getElementById('pin-title');
  var keypad = document.getElementById('pin-keypad');

  if (errEl) errEl.textContent = 'Verifying...';

  var rpcName = pinMode === 'setup'
    ? 'setup_vendor_pin'
    : 'verify_vendor_pin';

  var rpcArgs = { p_pin: enteredPin };

  sb.rpc(rpcName, rpcArgs)
    .then(function (res) {
      if (res.error) throw res.error;

      var result = res.data || {};

      currentPinAttempt = '';
      updatePinDots();

      if (result.success) {
        pinProcessing = false;
        window.isVendorUnlocked = true;

        if (pinMode === 'setup') {
          toast('Your security PIN has been created.');
        }

        showVendorDashboard();
        return;
      }

      if (result.locked) {
        pinProcessing = false;

        if (titleEl) titleEl.textContent = 'Profile Locked';
        if (errEl) {
          errEl.textContent =
            'Too many failed attempts. Try again in ' +
            (result.minutes_remaining || 25) + ' minutes.';
        }

        if (keypad) keypad.style.display = 'none';
        return;
      }

      if (result.needs_setup) {
        pinProcessing = false;
        promptVendorPin();
        return;
      }

      pinProcessing = false;

      if (errEl) {
        if (result.attempts_remaining !== undefined) {
          errEl.textContent =
            'Incorrect PIN. ' + result.attempts_remaining +
            ' attempt' + (result.attempts_remaining === 1 ? '' : 's') +
            ' remaining.';
        } else {
          errEl.textContent = 'PIN verification failed. Please try again.';
        }
      }

      var card = document.querySelector('#screen-vendor-pin .auth-card');

      if (card) {
        card.style.transform = 'translateX(-5px)';
        setTimeout(function () {
          card.style.transform = 'translateX(5px)';
        }, 100);
        setTimeout(function () {
          card.style.transform = 'translateX(0)';
        }, 200);
      }
    })
    .catch(function (err) {
      console.error('[Munch] PIN operation failed:', err);

      currentPinAttempt = '';
      updatePinDots();
      pinProcessing = false;

      if (errEl) {
        errEl.textContent =
          err.message || 'Could not complete PIN verification. Try again.';
      }
    });
}
