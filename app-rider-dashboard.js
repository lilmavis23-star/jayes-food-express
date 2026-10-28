'use strict';
/* Munch Express — Rider Dashboard & Live Jobs */

var riderCurrentUser = null;
var riderRealtimeChannel = null;

function openRiderAccess() {
  // 1. Instantly show the login screen (prevent blank screen)
  showScreen('rider-login');
  
  // 2. Check if a session exists in the background
  supabaseClient.auth.getSession().then(function(res) {
    var session = res.data.session;
    if (session && session.user) {
      // They are already logged in, take them to the dashboard
      riderCurrentUser = session.user;
      showScreen('rider-dashboard');
      renderRiderDashboard();
    }
  }).catch(function(err) {
    console.error("Auth check failed:", err);
  });
}
async function handleRiderLogin(e) {
  e.preventDefault();
  var email = document.getElementById('rl-email').value;
  var pass = document.getElementById('rl-pass').value;
  var btn = e.target.querySelector('button[type="submit"]');
  
  btn.textContent = 'Logging in...';
  btn.disabled = true;

  var { data, error } = await supabaseClient.auth.signInWithPassword({ email: email, password: pass });

  if (error) {
    toast(error.message);
    btn.textContent = 'Login to Dashboard';
    btn.disabled = false;
    return false;
  }

  riderCurrentUser = data.user;
  toast('Welcome back!');
  openRiderAccess();
  return false;
}

function renderRiderDashboard() {
  var el = document.getElementById('screen-rider-dashboard');
  if (!el) return;

  el.innerHTML =
    '<div class="dash-head">' +
      '<h2>Rider Jobs</h2>' +
      '<p>Live orders near you</p>' +
    '</div>' +
    '<div style="padding: 0 16px 20px;">' +
      '<button class="btn btn-outline btn-block" onclick="logoutRider()" style="margin-bottom:16px;">Log Out</button>' +
    '</div>' +
    '<div id="rider-jobs-list" style="padding:0 16px 24px;">' +
      '<p style="text-align:center;color:var(--muted);padding:20px 0;">Scanning for orders...</p>' +
    '</div>';

  loadAvailableJobs();
  startRiderRealtime();
}

async function loadAvailableJobs() {
  var list = document.getElementById('rider-jobs-list');
  if (!list) return;

  // 1. Fetch orders looking for a rider
  var { data: available, error: err1 } = await supabaseClient
    .from('orders')
    .select('*')
    .eq('status', 'searching_rider')
    .order('created_at', { ascending: true });

  // 2. Fetch orders assigned to this rider that are not delivered yet
  var { data: mine, error: err2 } = await supabaseClient
    .from('orders')
    .select('*')
    .eq('rider_id', riderCurrentUser.id)
    .in('status', ['rider_assigned', 'picked_up'])
    .order('created_at', { ascending: true });

  if (err1 || err2) {
    list.innerHTML = '<p style="text-align:center;color:var(--red);">Error loading jobs.</p>';
    return;
  }

  var html = '';

  // --- SECTION: MY ACTIVE DELIVERIES ---
  if (mine && mine.length > 0) {
    html += '<h3 style="font-size:14px;color:var(--teal);margin-bottom:10px;text-transform:uppercase;">Your Active Deliveries</h3>';
    mine.forEach(function(o) {
      var isPicked = o.status === 'picked_up';
      html += '<div class="vendor-order-card" style="border-color:var(--teal);">' +
        '<div class="vendor-order-top">' +
          '<span class="vendor-order-code">#' + esc(o.order_code) + '</span>' +
          '<span class="order-status-badge accepted">' + (isPicked ? 'Picked Up' : 'Assigned') + '</span>' +
        '</div>' +
        '<div class="vendor-order-name" style="margin-bottom:4px;">' + esc(o.customer_name) + '</div>' +
        '<div style="font-size:13px;color:var(--muted);margin-bottom:12px;">📍 ' + esc(o.delivery_location || 'No address') + '</div>' +
        (isPicked 
          ? '<button class="btn btn-orange btn-block" onclick="completeDelivery(\'' + o.id + '\')">Mark as Delivered</button>'
          : '<button class="btn btn-teal btn-block" onclick="markPickedUp(\'' + o.id + '\')">Mark as Picked Up</button>') +
      '</div>';
    });
  }

  // --- SECTION: AVAILABLE JOBS ---
  html += '<h3 style="font-size:14px;color:var(--muted);margin-top:20px;margin-bottom:10px;text-transform:uppercase;">Available Jobs</h3>';
  
  if (!available || available.length === 0) {
    html += '<p style="text-align:center;color:var(--muted);font-size:13px;padding:20px 0;background:var(--bg);border-radius:12px;border:1px dashed var(--border);">No orders available right now.<br>Waiting for restaurants to send jobs...</p>';
  } else {
    available.forEach(function(o) {
      html += '<div class="vendor-order-card">' +
        '<div class="vendor-order-top">' +
          '<span class="vendor-order-code">#' + esc(o.order_code) + '</span>' +
          '<span class="vendor-order-total">' + money(o.delivery_fee) + '</span>' +
        '</div>' +
        '<div class="vendor-order-name" style="margin-bottom:4px;">' + esc(o.restaurant_name) + '</div>' +
        '<div style="font-size:13px;color:var(--muted);margin-bottom:12px;">📍 Drop-off: ' + esc(o.delivery_location || 'No address') + '</div>' +
        '<button class="btn btn-orange btn-block" onclick="acceptJob(\'' + o.id + '\')">Accept Job</button>' +
      '</div>';
    });
  }

  list.innerHTML = html;
}

async function acceptJob(orderId) {
  // Calls the secure SQL function we created to prevent double-booking
  var { data, error } = await supabaseClient.rpc('claim_order', {
    p_order_id: orderId,
    p_rider_id: riderCurrentUser.id
  });

  if (error || !data.success) {
    toast(data ? data.message : 'Error claiming order.');
    loadAvailableJobs(); // Refresh (someone else might have taken it)
    return;
  }

  toast('Job accepted! Head to the restaurant.');
  loadAvailableJobs();
}

async function markPickedUp(orderId) {
  var { error } = await supabaseClient.from('orders').update({ status: 'picked_up' }).eq('id', orderId);
  if (error) { toast('Error updating order.'); return; }
  toast('Order picked up. Deliver it!');
  loadAvailableJobs();
}

async function completeDelivery(orderId) {
  var { error } = await supabaseClient.from('orders').update({ status: 'delivered' }).eq('id', orderId);
  if (error) { toast('Error completing order.'); return; }
  toast('Delivery completed! 🎉');
  loadAvailableJobs();
}

function startRiderRealtime() {
  if (riderRealtimeChannel) supabaseClient.removeChannel(riderRealtimeChannel);

  riderRealtimeChannel = supabaseClient.channel('rider_jobs')
    .on('postgres_changes', { event: '*', schema: 'public', table: 'orders' }, function(payload) {
      // If an order is added or updated, refresh the list
      loadAvailableJobs();
    })
    .subscribe();
}

function logoutRider() {
  supabaseClient.auth.signOut().then(function() {
    riderCurrentUser = null;
    if (riderRealtimeChannel) supabaseClient.removeChannel(riderRealtimeChannel);
    openHome();
  });
}