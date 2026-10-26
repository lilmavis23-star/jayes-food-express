'use strict';
/* Munch Express — in-app support tickets. */

function openSupport() {
  document.getElementById('support-form').reset();
  document.getElementById('support-overlay').classList.add('open');
  document.body.style.overflow = 'hidden';
}

function closeSupport() {
  document.getElementById('support-overlay').classList.remove('open');
  document.body.style.overflow = '';
}

document.addEventListener('DOMContentLoaded', function() {
  var form = document.getElementById('support-form');
  if (form) {
    form.addEventListener('submit', function(e) {
      e.preventDefault();
      var btn = form.querySelector('button[type="submit"]');
      var originalText = btn.textContent;
      btn.disabled = true;
      btn.classList.add('btn-loading');
      btn.textContent = 'Sending...';

      var name = document.getElementById('sup-name').value.trim();
      var phone = document.getElementById('sup-phone').value.trim();
      var msg = document.getElementById('sup-msg').value.trim();

      sb.from('support_tickets').insert({
        customer_name: name,
        customer_phone: phone,
        message: msg
      }).then(function(res) {
        if (res.error) throw res.error;
        
        document.getElementById('support-overlay').querySelector('.overlay-body').innerHTML = 
          '<div style="text-align:center;padding:40px 0;">' +
            '<div style="width:64px;height:64px;border-radius:50%;background:var(--green-bg);display:grid;place-items:center;margin:0 auto 16px;color:#3E8B5F;">' +
              '<svg viewBox="0 0 16 16" width="32" height="32"><path d="M4 8.5l3 3 5-6" stroke="currentColor" stroke-width="2.5" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>' +
            '</div>' +
            '<h2 style="font-size:20px;margin-bottom:8px;">Message Sent</h2>' +
            '<p style="font-size:14px;color:var(--muted);margin-bottom:24px;">We\'ll get back to you shortly via WhatsApp or phone call.</p>' +
            '<button class="btn btn-outline btn-block" onclick="closeSupport(); location.reload();">Close</button>' +
          '</div>';
      }).catch(function(err) {
        console.error(err);
        toast('Could not send message. Please try again.');
        btn.disabled = false;
        btn.classList.remove('btn-loading');
        btn.textContent = originalText;
      });
    });
  }
