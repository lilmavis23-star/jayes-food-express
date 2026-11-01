'use strict';
/* Munch Express — Vendor PIN Security */

var currentPinAttempt = "";
var pinMode = "verify"; 
var isVendorUnlocked = false; 

function promptVendorPin() {
  try {
    var pinScreen = document.getElementById('screen-vendor-pin');
    var titleEl = document.getElementById('pin-title');
    var keypad = document.getElementById('pin-keypad');
    var subEl = document.getElementById('pin-sub');
    var errEl = document.getElementById('pin-error');

    if (!pinScreen || !titleEl || !keypad) {
      alert("CRITICAL ERROR: PIN screen HTML is missing or broken in index.html!");
      return;
    }

    // Force hide all screens and show the PIN screen
    var allScreens = document.querySelectorAll('.screen');
    for (var i = 0; i < allScreens.length; i++) {
      allScreens[i].classList.remove('active');
    }
    pinScreen.classList.add('active');

    var lockUntil = localStorage.getItem('munch_pin_lock_until');
    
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

  } catch (error) {
    alert("PIN Screen Error: " + error.message);
  }
}

function processPin() {
  var savedPin = localStorage.getItem('munch_vendor_pin');
  var errEl = document.getElementById('pin-error');

  if (pinMode === "setup") {
    localStorage.setItem('munch_vendor_pin', currentPinAttempt);
    toast('PIN created successfully');
    isVendorUnlocked = true; 
    
    // SAFE TRANSITION
    try {
      if (typeof showVendorDashboard === 'function') {
        showVendorDashboard(); 
      } else {
        alert('ERROR: showVendorDashboard is missing! You must fix vendor-app.js.');
        window.location.reload();
      }
    } catch (e) {
      alert('Dashboard Error: ' + e.message);
    }
    return;
  }

  // Verify Mode
  if (currentPinAttempt === savedPin) {
    localStorage.removeItem('munch_pin_fails'); 
    currentPinAttempt = "";
    updatePinDots();
    isVendorUnlocked = true; 
    
    // SAFE TRANSITION
    try {
      if (typeof showVendorDashboard === 'function') {
        showVendorDashboard();
      } else {
        alert('ERROR: showVendorDashboard is missing! You must fix vendor-app.js.');
        window.location.reload();
      }
    } catch (e) {
      alert('Dashboard Error: ' + e.message);
    }
    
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