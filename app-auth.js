'use strict';
/* =====================================================================
   Jaye's Food Express — vendor authentication via Supabase Auth.
===================================================================== */

function vendorRestaurant() { return currentVendorRestaurant; }
function currentVendor()    { return currentVendorUser; }

function refreshVendorContext() {
  return SupaAuth.getUser().then(function (user) {
    currentVendorUser = user;
    if (!user) { currentVendorRestaurant = null; return null; }
    return sb.from('restaurants').select('*').eq('owner_id', user.id).maybeSingle()
      .then(function (res) {
        if (res.error) throw res.error;
        currentVendorRestaurant = res.data ? rFromDB(res.data) : null;
        if (currentVendorRestaurant) {
          var list = getRestaurants();
          var found = false;
          for (var i = 0; i < list.length; i++) {
            if (list[i].id === currentVendorRestaurant.id) {
              SupaCache.restaurants[i] = currentVendorRestaurant;
              found = true;
              break;
            }
          }
          if (!found) SupaCache.restaurants.push(currentVendorRestaurant);
        }
        return currentVendorRestaurant;
      });
  });
}

function requireVendorScreen() {
  if (!currentVendorUser || !currentVendorRestaurant) {
    openVendorLogin();
    return null;
  }
  return { user: currentVendorUser, restaurant: currentVendorRestaurant };
}

function openVendorAccess() {
  refreshVendorContext().then(function (restaurant) {
    if (restaurant) showVendorDashboard();
    else openVendorLogin();
  }).catch(function (err) {
    console.warn('[Jaye] vendor context failed:', err);
    openVendorLogin();
  });
}
function openVendorLogin()    { showScreen('vendor-login'); }
function openVendorRegister() { showScreen('vendor-register'); }

function handleVendorRegister(e) {
  if (e && e.preventDefault) e.preventDefault();
  var rname = fieldVal('vr-rname'), oname = fieldVal('vr-oname'),
      email = fieldVal('vr-email').toLowerCase(),
      phone = fieldVal('vr-phone'),
      passEl = document.getElementById('vr-pass'),
      pass = passEl ? passEl.value : '';
  var ok = true;
  var cityVal = (document.getElementById('vr-city') || {}).value || 'Ijebu Ode';
  ok = markInvalid('vr-rname', !rname) && ok;
  ok = markInvalid('vr-city', !cityVal) && ok;
  ok = markInvalid('vr-oname', !oname) && ok;
  ok = markInvalid('vr-email', !/^\S+@\S+\.\S+$/.test(email)) && ok;
  ok = markInvalid('vr-phone', phone.replace(/\D/g, '').length < 7) && ok;
  ok = markInvalid('vr-pass', pass.length < 8) && ok;
  if (!ok) { toast('Please complete all fields correctly.'); return false; }

  var btn = e.target.querySelector('button[type=submit]');
  if (btn) { btn.disabled = true; btn.textContent = 'Creating…'; }

  var signupCity = 'Ijebu Ode';
  var cityEl = document.getElementById('vr-city');
  if (cityEl && cityEl.value) signupCity = cityEl.value;

  SupaAuth.signUp(email, pass, {
    owner_name: oname,
    restaurant_name: rname,
    phone: phone,
    city: signupCity
  })
    .then(function (data) {
      if (!data.session) {
        /* Email confirmation is ON */
        showModal({
          title: 'Check your inbox',
          body:
            '<p style="font-size:.9rem;color:var(--text);margin-bottom:10px;">' +
              'We sent a confirmation link to <strong>' + esc(email) + '</strong>. ' +
              'Tap the link in that email to activate your vendor account.' +
            '</p>' +
            '<p style="font-size:.82rem;color:var(--muted);margin:0;">' +
              'Can\'t find it? Check your spam folder, or tap Resend below.' +
            '</p>',
          actions: [
            { label: 'Resend Email', className: 'btn-teal', keepOpen: true, onClick: function () {
                sb.auth.resend({ type: 'signup', email: email })
                  .then(function (res) {
                    if (res.error) throw res.error;
                    toast('Confirmation email sent.');
                  })
                  .catch(function (err) {
                    toast(err.message || 'Could not resend.');
                  });
              } },
            { label: 'Go to Login', className: 'btn-orange', onClick: function () {
                openVendorLogin();
              } }
          ]
        });
        return null;
      }
      return refreshVendorContext().then(function () {
        toast('Welcome, ' + oname + '!');
        showVendorDashboard();
      });
    })
    .catch(function (err) {
      console.error('[Munch] Signup failed:', err);
      var msg = err.message || 'Could not create account.';
      if (/email not confirmed/i.test(msg)) {
        msg = 'Please confirm your email first — check your inbox.';
      } else if (/user already registered/i.test(msg)) {
        msg = 'An account with this email already exists. Try logging in.';
      }
      toast(msg);
    })
    .then(function () {
      if (btn) { btn.disabled = false; btn.textContent = 'Create Account'; }
    });

  return false;
}

function handleVendorLogin(e) {
  if (e && e.preventDefault) e.preventDefault();
  var email = fieldVal('vl-email').toLowerCase();
  var passEl = document.getElementById('vl-pass');
  var pass = passEl ? passEl.value : '';
  if (!email || !pass) { toast('Please enter email and password.'); return false; }

  var btn = e.target.querySelector('button[type=submit]');
  if (btn) { btn.disabled = true; btn.textContent = 'Signing in…'; }

  SupaAuth.signIn(email, pass)
    .then(function () { return refreshVendorContext(); })
    .then(function (restaurant) {
      if (!restaurant) {
        toast('Signed in, but no restaurant is linked to this account.');
        openVendorLogin();
        return;
      }
      toast('Welcome back!');
      
      alert('Login successful! Loading PIN screen...'); // <-- TEST
      
      if (typeof promptVendorPin === 'function') {
        promptVendorPin();
      } else {
        alert('ERROR: promptVendorPin function is missing!'); // <-- TEST
        showVendorDashboard(); 
      }
      
    })
    .catch(function (err) {
      console.error('[Munch] Login failed:', err);
      var raw = err.message || 'Invalid email or password.';
     if (/email not confirmed/i.test(raw)) {
        showModal({
          title: 'Waiting for approval',
          body:
            '<p style="font-size:.9rem;color:var(--text);margin-bottom:12px;">' +
              'Thanks for signing up to Munch Express. Two things need to happen before you can log in:' +
            '</p>' +
            '<p style="font-size:.85rem;color:var(--text);margin-bottom:8px;line-height:1.5;">' +
              '<strong>1. Confirm your email</strong><br>' +
              'Check your inbox (and spam folder) for the confirmation link from Munch Express. Tap it.' +
            '</p>' +
            '<p style="font-size:.85rem;color:var(--text);margin-bottom:12px;line-height:1.5;">' +
              '<strong>2. Wait for approval</strong><br>' +
              'I personally review every restaurant before it goes live. Once you confirm your email and agree to the terms on WhatsApp, I\u2019ll approve your account.' +
            '</p>' +
            '<p style="font-size:.82rem;color:#8A4520;background:#FBEEE5;border:1px solid #F3D5BE;border-radius:10px;padding:10px 12px;margin:0;">' +
              '\u26a0\ufe0f Don\u2019t create a new account. This one will work as soon as you\u2019re approved.' +
            '</p>',
          actions: [
            { label: 'Resend Email', className: 'btn-teal', keepOpen: true, onClick: function () {
                sb.auth.resend({ type: 'signup', email: email })
                  .then(function (res) {
                    if (res.error) throw res.error;
                    toast('Confirmation email sent.');
                  })
                  .catch(function (e2) { toast(e2.message || 'Could not resend.'); });
              } },
            { label: 'Got it', className: 'btn-outline' }
          ]
        });
      } else if (/invalid login credentials/i.test(raw)) {
        toast('Incorrect email or password.');
      } else {
        toast(raw);
      }
    })
    .then(function () {
      if (btn) { btn.disabled = false; btn.textContent = 'Login'; }
    });

  return false;
}

function logoutVendor() {
  SupaAuth.signOut().then(function () {
    currentVendorUser = null;
    currentVendorRestaurant = null;
    toast('Logged out.');
    openVendorLogin();
  }).catch(function (err) {
    console.warn('[Munch] Logout error:', err);
    currentVendorUser = null;
    currentVendorRestaurant = null;
    openVendorLogin();
  });
}
/* ============ Resend confirmation email ============ */
function openResendConfirm() {
  showModal({
    title: 'Resend confirmation email',
    body:
      '<div class="field"><label for="resend-email">Email address</label>' +
        '<input id="resend-email" type="email" placeholder="you@example.com">' +
      '</div>' +
      '<p style="font-size:.8rem;color:var(--muted);margin:0;">' +
        'We’ll send a fresh confirmation link to this address.' +
      '</p>',
    actions: [
      { label: 'Cancel', className: 'btn-outline' },
      { label: 'Send Link', className: 'btn-orange', keepOpen: true, onClick: function () {
          var email = fieldVal('resend-email');
          if (!email || !/^\S+@\S+\.\S+$/.test(email)) {
            toast('Please enter a valid email address.');
            return;
          }
          sb.auth.resend({ type: 'signup', email: email })
            .then(function (res) {
              if (res.error) throw res.error;
              closeModal();
              toast('Confirmation email sent — check your inbox.');
            })
            .catch(function (err) {
              console.warn('[Munch] Resend failed:', err);
              toast(err.message || 'Could not resend.');
            });
        } }
    ]
  });
}
/* ============ Forgot & Reset Password ============ */
function openForgotPassword() {
  showModal({
    title: 'Reset Password',
    body: '<p style="margin-bottom:14px;font-size:14px;">Enter the email you signed up with. We will send you a link to reset your password.</p>' +
          '<div class="field"><label>Email</label><input id="reset-email" type="email" placeholder="you@example.com"></div>',
    actions: [
      { label: 'Cancel', className: 'btn-outline' },
      { label: 'Send Link', className: 'btn-orange', keepOpen: true, onClick: function() {
        var email = document.getElementById('reset-email').value.trim();
        if (!email) { toast('Please enter your email.'); return; }
        
        sb.auth.resetPasswordForEmail(email, {
          redirectTo: 'https://munchxpress.com.ng/?type=recovery'
        }).then(function(res) {
          if (res.error) throw res.error;
          closeModal();
          toast('Check your email for the reset link.');
        }).catch(function(err) {
          toast(err.message || 'Could not send reset link.');
        });
      }}
    ]
  });
}

function handlePasswordReset(e) {
  e.preventDefault();
  var newPass = document.getElementById('reset-pass').value;
  if (newPass.length < 6) { toast('Password must be at least 6 characters.'); return false; }
  
  var btn = e.target.querySelector('button[type="submit"]');
  if (btn) { btn.disabled = true; btn.textContent = 'Updating...'; }

  sb.auth.updateUser({ password: newPass }).then(function(res) {
    if (res.error) throw res.error;
    toast('Password updated successfully!');
    setTimeout(function() { openVendorLogin(); }, 1500);
  }).catch(function(err) {
    toast(err.message || 'Error updating password.');
    if (btn) { btn.disabled = false; btn.textContent = 'Update Password'; }
  });
  return false;
}

