'use strict';
/* Munch Express — Rider Dashboard & Live Jobs */

var riderCurrentUser = null;
var riderRealtimeChannel = null;

function openRiderAccess() {
  // 1. Check if the rider has an active session
  var sb = window.supabaseClient || window.supabase || window.sb; 
  
  if (!sb || !sb.auth) {
    console.warn("Supabase client not found. Cannot check session.");
    return;
  }

  sb.auth.getSession().then(function(res) {
    if (res.data && res.data.session) {
      riderCurrentUser = res.data.session.user;
      
      // Manually switch screens to dashboard
      var allScreens = document.querySelectorAll('.screen');
      for (var i = 0; i < allScreens.length; i++) allScreens[i].classList.remove('active');
      
      var dash = document.getElementById('screen-rider-dashboard');
      if (dash) {
        dash.classList.add('active');
        renderRiderDashboard();
      }
    }
  }).catch(function(err) {
    console.log("No active session, keeping login screen.");
  });
}

async function handleRiderLogin(e) {
  e.preventDefault();
  
  var email = document.getElementById('rl-email').value;
  var pass = document.getElementById('rl-pass').value;
  var btn = e.target.querySelector('button[type="submit"]');
  
  btn.textContent = 'Logging in...';
  btn.disabled = true;

  try {
    // 1. Find the Supabase client (checks all possible variable names)
    var sb = window.supabaseClient || window.supabase || window.sb || (typeof supabaseClient !== 'undefined' ? supabaseClient : null);
    
    if (!sb) {
      throw new Error("Could not find Supabase client. Check script tags.");
    }

    // 2. Create a timeout promise (15 seconds) so it doesn't hang forever
    var timeoutPromise = new Promise(function(_, reject) {
      setTimeout(function() { reject(new Error("Network timeout. Please check your internet.")); }, 15000);
    });

    // 3. Race the login request against the timeout
    var loginPromise = sb.auth.signInWithPassword({ email: email, password: pass });
    
    var result = await Promise.race([loginPromise, timeoutPromise]);

    if (result.error) {
      throw result.error;
    }

    // 4. Success!
    riderCurrentUser = result.data.user;
    toast('Welcome back!');
    showScreen('rider-dashboard');
    renderRiderDashboard();

  } catch (err) {
    console.error("Login Error:", err);
    toast(err.message || "Login failed. Check your details.");
    btn.textContent = 'Login to Dashboard';
    btn.disabled = false;
  }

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
  
  var sb = window.supabaseClient || window.supabase || window.sb;

  var { data: available, error: err1 } = await sb.from('orders').select('*').eq('status', 'searching_rider').order('created_at', { ascending: true });
  var { data: mine, error: err2 } = await sb.from('orders').select('*').eq('rider_id', riderCurrentUser.id).in('status', ['rider_assigned', 'picked_up']).order('created_at', { ascending: true });

  if (err1 || err2) {
    list.innerHTML = '<p style="text-align:center;color:var(--red);">Error loading jobs.</p>';
    return;
  }

  var html = '';

  if (mine && mine.length > 0) {
    html += '<h3 style="font-size:14px;color:var(--teal);margin-bottom:10px;text-transform:uppercase;">Your Active Deliveries</h3>';
    mine.forEach(function(o) {
      var isPicked = o.status === 'picked_up';
      html += '<div class="vendor-order-card" style="border-color:var(--teal);">' +
        '<div class="vendor-order-top"><span class="vendor-order-code">#' + esc(o.order_code) + '</span><span class="order-status-badge accepted">' + (isPicked ? 'Picked Up' : 'Assigned') + '</span></div>' +
        '<div class="vendor-order-name" style="margin-bottom:4px;">' + esc(o.customer_name) + '</div>' +
        '<div style="font-size:13px;color:var(--muted);margin-bottom:12px;">📍 ' + esc(o.delivery_location || 'No address') + '</div>' +
        (isPicked 
          ? '<button class="btn btn-orange btn-block" onclick="completeDelivery(\'' + o.id + '\')">Mark as Delivered</button>'
          : '<button class="btn btn-teal btn-block" onclick="markPickedUp(\'' + o.id + '\')">Mark as Picked Up</button>') +
      '</div>';
    });
  }

  html += '<h3 style="font-size:14px;color:var(--muted);margin-top:20px;margin-bottom:10px;text-transform:uppercase;">Available Jobs</h3>';
  if (!available || available.length === 0) {
    html += '<p style="text-align:center;color:var(--muted);font-size:13px;padding:20px 0;background:var(--bg);border-radius:12px;border:1px dashed var(--border);">No orders available right now.<br>Waiting for restaurants to send jobs...</p>';
  } else {
    available.forEach(function(o) {
      html += '<div class="vendor-order-card">' +
        '<div class="vendor-order-top"><span class="vendor-order-code">#' + esc(o.order_code) + '</span><span class="vendor-order-total">' + money(o.delivery_fee) + '</span></div>' +
        '<div class="vendor-order-name" style="margin-bottom:4px;">' + esc(o.restaurant_name) + '</div>' +
        '<div style="font-size:13px;color:var(--muted);margin-bottom:12px;">📍 Drop-off: ' + esc(o.delivery_location || 'No address') + '</div>' +
        '<button class="btn btn-orange btn-block" onclick="acceptJob(\'' + o.id + '\')">Accept Job</button>' +
      '</div>';
    });
  }

  list.innerHTML = html;
}

async function acceptJob(orderId) {
  var sb = window.supabaseClient || window.supabase || window.sb;
  var { data, error } = await sb.rpc('claim_order', { p_order_id: orderId, p_rider_id: riderCurrentUser.id });

  if (error || !data.success) {
    toast(data ? data.message : 'Error claiming order.');
    loadAvailableJobs(); 
    return;
  }
  toast('Job accepted! Head to the restaurant.');
  loadAvailableJobs();
}

async function markPickedUp(orderId) {
  var sb = window.supabaseClient || window.supabase || window.sb;
  var { error } = await sb.from('orders').update({ status: 'picked_up' }).eq('id', orderId);
  if (error) { toast('Error updating order.'); return; }
  toast('Order picked up. Deliver it!');
  loadAvailableJobs();
}

async function completeDelivery(orderId) {
  var sb = window.supabaseClient || window.supabase || window.sb;
  var { error } = await sb.from('orders').update({ status: 'delivered' }).eq('id', orderId);
  if (error) { toast('Error completing order.'); return; }
  toast('Delivery completed! 🎉');
  loadAvailableJobs();
}

function startRiderRealtime() {
  var sb = window.supabaseClient || window.supabase || window.sb;
  if (riderRealtimeChannel) sb.removeChannel(riderRealtimeChannel);
  riderRealtimeChannel = sb.channel('rider_jobs').on('postgres_changes', { event: '*', schema: 'public', table: 'orders' }, function() { loadAvailableJobs(); }).subscribe();
}

function logoutRider() {
  var sb = window.supabaseClient || window.supabase || window.sb;
  sb.auth.signOut().then(function() {
    riderCurrentUser = null;
    if (riderRealtimeChannel) sb.removeChannel(riderRealtimeChannel);
    openHome();
  });
}