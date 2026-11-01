'use strict';
/* Munch Express — Vendor PIN Security */

var currentPinAttempt = "";
var pinMode = "verify"; 
var isVendorUnlocked = false; 

function promptVendorPin() {
  var lockUntil = localStorage.getItem('munch_pin_lock_until');
  var keypad = document.getElementById('pin-keypad');
  var titleEl = document.getElementById('pin-title');
  var subEl = document.getElementById('pin-sub');
  var errEl = document.getElementById('pin-error');
  var pinScreen = document.getElementById('screen-vendor-pin');

  if (!titleEl || !keypad || !pinScreen) {
    alert('CRITICAL ERROR: PIN screen HTML is missing from index.html');
    return;
  }

  // 1. SAFELY SWITCH SCREENS
  if (typeof showScreen === 'function') {
    showScreen('vendor-pin');
  } else {
    var allScreens = document.querySelectorAll('.screen');
    for (var i = 0; i < allScreens.length; i++) {
      allScreens[i].classList.remove('active');
      allScreens[i].style.display = ''; // Clear any old inline styles
    }
    pinScreen.classList.add('active');
  }
  window.scrollTo(0, 0);

  // 2. SETUP PIN STATE
  if (lockUntil && Date.now() < parseInt(lockUntil)) {
    var minsLeft = Math.ceil((parseInt(lockUntil) - Date.now()) / 60000);
    titleEl.textContent = 'Profile Locked';
    subEl.textContent = 'Too many failed attempts.';
    errEl.textContent = 'Try again in ' + minsLeft + ' minute' + (minsLeft > 1 ? 's' : '') + '.';
    keypad.style.display = 'none';
    return;
  }

  localStorage.removeItem('munch_pin_lock_until');
  localStorage.removeItem('munch_pin_fails');
  keypad.style.display = 'grid';

  var savedPin = localStorage.getItem('munch_vendor_pin');
  
  if (!savedPin) {
    pinMode = "setup";
    titleEl.textContent = 'Create a PIN';
    subEl.textContent = 'Set a 4-digit PIN to secure your dashboard.';
  } else {
    pinMode = "verify";
    titleEl.textContent = 'Enter PIN';
    subEl.textContent = 'Enter your 4-digit security PIN.';
  }

  currentPinAttempt = "";
  updatePinDots();
  errEl.textContent = "";
}

function pressPin(num) {
  if (currentPinAttempt.length >= 4) return;
  currentPinAttempt += num;
  updatePinDots();
  if (currentPinAttempt.length === 4) setTimeout(processPin, 200); 
}

function deletePin() {
  if (currentPinAttempt.length === 0) return;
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
  var savedPin = localStorage.getItem('munch_vendor_pin');
  var errEl = document.getElementById('pin-error');

  if (pinMode === "setup") {
    localStorage.setItem('munch_vendor_pin', currentPinAttempt);
    toast('PIN created successfully');
    isVendorUnlocked = true; 
    showVendorDashboard(); 
    return;
  }

  if (currentPinAttempt === savedPin) {
    localStorage.removeItem('munch_pin_fails'); 
    currentPinAttempt = "";
    updatePinDots();
    isVendorUnlocked = true; 
    showVendorDashboard();
  } else {
    var fails = parseInt(localStorage.getItem('munch_pin_fails') || '0') + 1;
    localStorage.setItem('munch_pin_fails', fails);
    currentPinAttempt = "";
    updatePinDots();
    
    if (fails >= 3) {
      var lockTime = Date.now() + (25 * 60 * 1000);
      localStorage.setItem('munch_pin_lock_until', lockTime);
      promptVendorPin(); 
    } else {
      errEl.textContent = 'Incorrect PIN. ' + (3 - fails) + ' attempt' + ((3 - fails) > 1 ? 's' : '') + ' remaining.';
      var card = document.querySelector('#screen-vendor-pin .auth-card');
      if (card) {
        card.style.transform = 'translateX(-5px)';
        setTimeout(function() { card.style.transform = 'translateX(5px)'; }, 100);
        setTimeout(function() { card.style.transform = 'translateX(0)'; }, 200);
      }
    }
  }
}