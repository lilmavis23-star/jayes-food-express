'use strict';
/* Munch Express — startup. */

async function init() {
  
  /* 1. CHECK DEEP LINKS FIRST */
  if (window.location.search.includes('rider')) {
    // Force hide all screens manually (Bulletproof method)
    var allScreens = document.querySelectorAll('.screen');
    for (var i = 0; i < allScreens.length; i++) {
      allScreens[i].classList.remove('active');
    }
    
    // Force show the login screen manually
    var loginScreen = document.getElementById('screen-rider-login');
    if (loginScreen) {
      loginScreen.classList.add('active');
    } else {
      alert("ERROR: The HTML for screen-rider-login is missing from index.html!");
    }

    // Check if they are already logged in (will auto-switch to dashboard if true)
    if (typeof openRiderAccess === 'function') {
      openRiderAccess();
    }
    return; // STOP HERE. Don't load the customer app.
  }

  if (typeof checkAdminDeepLink === 'function' && checkAdminDeepLink()) {
    return; /* Stop here if admin route was triggered */
  }
// Check if it's a specific restaurant link
  if (checkRestaurantDeepLink()) {
    return; // Stop here if a restaurant link was opened
  }
  /* 2. Initial render for normal customers */
  updateCartBadge();
  renderRestaurantList();
  showScreen('customer-app');

  /* 3. Fetch data */
  try {
    await SupaData.loadAll();
    state.dataLoaded = true;
  } catch (err) {
    console.error('[Munch] DB Error:', err);
    state.dataLoadFailed = true;
    toast('Could not load data.');
  }

  /* 4. Re-render with data */
  renderRestaurantList();

  /* 5. Restore vendor session */
  try {
    await refreshVendorContext();
  } catch (err) {}

  /* 6. Start realtime */
  try {
    SupaRealtime.start(function () {
      if (typeof scheduleRender === 'function') scheduleRender();
    });
  } catch (e) {}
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

/* ============ Footer Info ============ */
function showInfo(topic) {
  var content = {
    'Privacy': '<p><strong>Last updated: October 2026</strong></p>' +
      '<p>Munch Express connects customers with local restaurants. This policy explains what information we collect, how we use it, and who can see it.</p>' +
      '<p><strong>What we collect from customers</strong></p>' +
      '<p>When you place an order, we collect your name, phone number, delivery location, order option (delivery or pickup), any instructions you add, and the payment receipt image you upload. We do not require you to create an account, so we do not collect your email or a password.</p>' +
      '<p><strong>What we collect from restaurants</strong></p>' +
      '<p>When a restaurant registers, we collect the owner\'s name, email address, password, phone number, business address, bank account details, and information about the menu items they list.</p>' +
      '<p><strong>Where your information is stored</strong></p>' +
      '<p>All order and account information is stored in our secure database. Uploaded images (payment receipts and dish photos) are stored in our file storage. Your shopping cart is stored only on your own device and is never uploaded to us until you place an order.</p>' +
      '<p><strong>Who can see your information</strong></p>' +
      '<p>Your order details and payment receipt are visible only to the restaurant you ordered from. No other restaurant, and no other customer, can see your information. You can look up your own order status at any time using your order code and phone number.</p>' +
      '<p><strong>What we do not do</strong></p>' +
      '<p>We do not sell your information. We do not share it with advertisers. We do not track you across other websites. We do not use third-party analytics that profile you.</p>' +
      '<p><strong>Your rights</strong></p>' +
      '<p>You can ask us to delete your information at any time by contacting the restaurant you ordered from, or by reaching us at the contact details on our website. Restaurant owners can also request deletion of their account and all associated data.</p>' +
      '<p><strong>Changes to this policy</strong></p>' +
      '<p>If we update this policy, the new version will be posted here with a new date.</p>',

    'Terms': '<p><strong>Last updated: October 2026</strong></p>' +
      '<p>Welcome to Munch Express. By using this platform, you agree to these terms.</p>' +
      '<p><strong>What we are</strong></p>' +
      '<p>Munch Express is a platform that connects customers with local restaurants. We provide the software that lets restaurants publish a menu and receive orders. We are not a restaurant, we are not a payment processor, and we are not a delivery company.</p>' +
      '<p><strong>Payments</strong></p>' +
      '<p>When you place an order, you pay the restaurant directly by bank transfer to the account they have listed. Munch Express does not handle your money. Any issue with a payment must be resolved with the restaurant.</p>' +
      '<p><strong>Delivery and pickup</strong></p>' +
      '<p>Delivery is arranged by the restaurant. Delivery times, fees, and riders are the restaurant\'s responsibility. Munch Express does not deliver food.</p>' +
      '<p><strong>Your responsibilities as a customer</strong></p>' +
      '<p>Provide accurate information when ordering, including your name, phone number, and delivery address. Upload a real payment receipt. Confirm your order status before contacting the restaurant. Do not abuse the platform or attempt to interfere with its operation.</p>' +
      '<p><strong>Restaurant responsibilities</strong></p>' +
      '<p>Restaurants must keep their menu, prices, opening hours, and bank details up to date. They must accept, prepare, and deliver orders in good faith. They must handle their own taxes and comply with any local business requirements.</p>' +
      '<p><strong>Disputes</strong></p>' +
      '<p>Disputes about food quality, delivery, or payment must be resolved directly between the customer and the restaurant. Munch Express is not a party to the transaction.</p>' +
      '<p><strong>Account suspension</strong></p>' +
      '<p>We may suspend any account that abuses the platform, uploads false information, or fails to honour orders.</p>' +
      '<p><strong>Changes to these terms</strong></p>' +
      '<p>If we update these terms, the new version will be posted here with a new date. Continued use of the platform means you accept the updated terms.</p>',

    'About': '<p>Munch Express is a food ordering platform built for local communities in Nigeria.</p>' +
      '<p><strong>Our mission</strong></p>' +
      '<p>Great local restaurants should have the same tools the big chains do. Our platform gives any restaurant — from a home kitchen to a busy eatery — a proper online menu, a way to receive orders, and a dashboard to manage them. No commission, no signup fee, no tech skills required.</p>' +
      '<p><strong>How it works</strong></p>' +
      '<p>Customers browse local restaurants, add items to cart, see the restaurant\'s bank details, pay by transfer, and upload a receipt. The restaurant sees the order on their dashboard, confirms payment, and updates the order as it moves from accepted to ready to delivered. The customer can track the status live using their order code.</p>' +
      '<p><strong>What makes us different</strong></p>' +
      '<p>We do not take a cut of any order. We do not hold your money. We do not route orders through a third-party chat app. Every order is between the customer and the restaurant, and we simply provide the tools to make that transaction easier.</p>' +
      '<p><strong>Where we are</strong></p>' +
      '<p>We are starting in Ijebu Ode and growing one restaurant at a time. If you run a restaurant here and want to be listed, get in touch.</p>',

    'Founder': '<p>Coming soon.</p>'
  }[topic] || '<p>Coming soon.</p>';
  
  showModal({
    title: topic,
    body: '<div class="info-body">' + content + '</div>',
    actions: [{ label: 'Close', className: 'btn-teal' }]
  });
}
function checkRestaurantDeepLink() {
  try {
    var params = new URLSearchParams(window.location.search);
    if (!params.has('r')) return false;
    
    var slug = params.get('r');
    
    // Find the restaurant matching the slug or ID
    var allR = getVisibleRestaurants();
    var target = allR.find(function(x) { return x.slug === slug || x.id === slug; });
    
    if (target) {
      state.currentRestaurantId = target.id;
      if (typeof renderRestaurantPage === 'function') renderRestaurantPage();
      showScreen('restaurant-page');
      return true;
    }
    return false;
  } catch (e) {
    console.warn('[Munch] Restaurant deep link failed:', e);
    return false;
  }
}