'use strict';
/* Munch Express — prompt users to add the app to their home screen. */

(function () {
  var DISMISS_KEY = 'munch_pwa_hint_dismissed_at';
  var DISMISS_DAYS = 14;         /* re-show after 2 weeks */
  var SHOW_DELAY_MS = 12000;     /* wait 12s before showing */
  var deferredPrompt = null;

  function isStandalone() {
    try {
      if (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) return true;
      if (window.navigator.standalone === true) return true;
    } catch (e) {}
    return false;
  }

  function isIOS() {
    var ua = navigator.userAgent || '';
    if (/iPad|iPhone|iPod/.test(ua)) return true;
    if (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1) return true;
    return false;
  }

  function wasDismissedRecently() {
    try {
      var raw = localStorage.getItem(DISMISS_KEY);
      if (!raw) return false;
      var ts = parseInt(raw, 10);
      if (!ts) return false;
      return (Date.now() - ts) < (DISMISS_DAYS * 24 * 60 * 60 * 1000);
    } catch (e) { return false; }
  }

  function markDismissed() {
    try { localStorage.setItem(DISMISS_KEY, String(Date.now())); } catch (e) {}
    var el = document.getElementById('pwa-hint');
    if (el) el.remove();
  }

  window.addEventListener('beforeinstallprompt', function (e) {
    e.preventDefault();
    deferredPrompt = e;
  });

  function showBar() {
    if (document.getElementById('pwa-hint')) return;

    var bar = document.createElement('div');
    bar.id = 'pwa-hint';
    bar.style.cssText =
      'position:fixed;bottom:96px;left:14px;right:14px;z-index:180;' +
      'background:#fff;border:1px solid var(--border);border-radius:16px;' +
      'padding:14px 16px;box-shadow:0 10px 34px rgba(43,47,51,.18);' +
      'display:flex;align-items:center;gap:12px;font-family:inherit;';

    var inner = '<div style="flex:1;min-width:0;">';
    inner += '<p style="font-size:13px;font-weight:800;color:var(--text);margin:0 0 2px;">Save Munch Express</p>';
    inner += '<p style="font-size:11px;color:var(--muted);margin:0;">One tap to order food anytime</p>';
    inner += '</div>';
    inner += '<button id="pwa-hint-btn" style="background:var(--orange);color:#fff;border:none;' +
      'padding:10px 14px;border-radius:10px;font-size:13px;font-weight:800;cursor:pointer;font-family:inherit;">Add</button>';
    inner += '<button id="pwa-hint-close" aria-label="Close" style="background:none;border:none;' +
      'color:var(--muted);font-size:22px;cursor:pointer;padding:0 4px;line-height:1;">\u00d7</button>';

    bar.innerHTML = inner;
    document.body.appendChild(bar);

    document.getElementById('pwa-hint-close').addEventListener('click', markDismissed);
    document.getElementById('pwa-hint-btn').addEventListener('click', onAddTap);
  }

  function onAddTap() {
    if (deferredPrompt) {
      deferredPrompt.prompt();
      deferredPrompt.userChoice.then(function () {
        deferredPrompt = null;
        markDismissed();
      });
      return;
    }
    if (isIOS()) { showIosInstructions(); return; }
    markDismissed();
  }

  function showIosInstructions() {
    var overlay = document.createElement('div');
    overlay.id = 'pwa-ios-modal';
    overlay.style.cssText =
      'position:fixed;inset:0;background:rgba(31,41,51,.6);z-index:300;' +
      'display:flex;align-items:flex-end;justify-content:center;';

    var card = '<div style="background:#fff;border-radius:22px 22px 0 0;' +
      'padding:22px 20px calc(28px + env(safe-area-inset-bottom));max-width:520px;width:100%;">';
    card += '<div style="width:44px;height:5px;background:#D6D3D1;border-radius:999px;margin:0 auto 18px;"></div>';
    card += '<p style="font-size:18px;font-weight:800;color:var(--teal);margin:0 0 4px;">Add to Home Screen</p>';
    card += '<p style="font-size:13px;color:var(--muted);margin:0 0 18px;">Takes 3 seconds. One tap after that.</p>';
    card += '<div style="display:flex;gap:12px;margin-bottom:14px;">';
    card += '<div style="flex:none;width:28px;height:28px;border-radius:50%;background:var(--orange);color:#fff;display:grid;place-items:center;font-weight:800;font-size:13px;">1</div>';
    card += '<p style="flex:1;font-size:14px;color:var(--text);line-height:1.4;margin:4px 0 0;">Tap the <strong>Share</strong> button at the bottom of Safari \u2b06\ufe0f</p>';
    card += '</div>';
    card += '<div style="display:flex;gap:12px;margin-bottom:14px;">';
    card += '<div style="flex:none;width:28px;height:28px;border-radius:50%;background:var(--orange);color:#fff;display:grid;place-items:center;font-weight:800;font-size:13px;">2</div>';
    card += '<p style="flex:1;font-size:14px;color:var(--text);line-height:1.4;margin:4px 0 0;">Scroll down and tap <strong>Add to Home Screen</strong></p>';
    card += '</div>';
    card += '<div style="display:flex;gap:12px;margin-bottom:22px;">';
    card += '<div style="flex:none;width:28px;height:28px;border-radius:50%;background:var(--orange);color:#fff;display:grid;place-items:center;font-weight:800;font-size:13px;">3</div>';
    card += '<p style="flex:1;font-size:14px;color:var(--text);line-height:1.4;margin:4px 0 0;">Tap <strong>Add</strong> \u2014 that\u2019s it</p>';
    card += '</div>';
    card += '<button id="pwa-ios-close" style="width:100%;background:var(--orange);color:#fff;border:none;' +
      'padding:14px;border-radius:12px;font-size:15px;font-weight:800;cursor:pointer;font-family:inherit;">Got it</button>';
    card += '</div>';

    overlay.innerHTML = card;
    document.body.appendChild(overlay);

    document.getElementById('pwa-ios-close').addEventListener('click', function () {
      overlay.remove();
      markDismissed();
    });
    overlay.addEventListener('click', function (e) {
      if (e.target === overlay) overlay.remove();
    });
  }

  function maybeShow() {
    if (isStandalone()) return;
    if (wasDismissedRecently()) return;
    if (document.getElementById('pwa-hint')) return;
    /* Don't overlap with cart / checkout / map overlays */
    if (document.querySelector('.overlay.active')) return;
    /* Only show on customer or vendor screens */
    var active = document.querySelector('.screen.active');
    if (!active) return;
    var id = active.id || '';
    if (id === 'screen-customer-app' || id === 'screen-restaurant-page' || id === 'screen-vendor-dashboard') {
      showBar();
    }
  }

  function boot() {
    setTimeout(maybeShow, SHOW_DELAY_MS);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();