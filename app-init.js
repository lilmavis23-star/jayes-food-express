'use strict';
/* Munch Express — startup. */

async function init() {
  updateCartBadge();
  renderRestaurantList();
  showScreen('customer-app');

  try {
    await SupaData.loadAll();
    state.dataLoaded = true;
  } catch (err) {
    console.error('[Munch] DB Error:', err);
    state.dataLoadFailed = true;
    toast('Could not load data.');
  }

  renderRestaurantList();

  try {
    await refreshVendorContext();
  } catch (err) {}

  try {
    SupaRealtime.start(function () {
      if (typeof scheduleRender === 'function') scheduleRender();
    });
  } catch (e) {}
  
  if (typeof initTapFeedback === 'function') initTapFeedback();
}

window.scheduleRender = function() {
  updateCartBadge();
  renderRestaurantList();
  if (state.currentRestaurantId) {
    var page = document.getElementById('screen-restaurant-page');
    if (page && page.classList.contains('active')) renderRestaurantPage();
  }
  if (currentVendorRestaurant && document.getElementById('screen-vendor-dashboard') && document.getElementById('screen-vendor-dashboard').classList.contains('active')) {
    showVendorDashboard();
  }
};

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init);
} else {
  init();
}