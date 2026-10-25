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
        
        // Success state
        document.getElementById('support-overlay').querySelector('.overlay-body').innerHTML = 
          '<div style="text-align:center;padding:40px 0;">' +
            '<div style="width:64px;height:64px;border-radius:50%;background:var(--green-bg);display:grid;place-items:center;margin:0 auto 16px;color:#3E8B5F;">' +
              '<svg viewBox="0 0 16 16" width="32" height="32"><path d="M4 8.5l3 3 5-6" stroke="currentColor" stroke-width="2.5" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>' +
            '</div>' +
            '<h2 style="font-size:20px;margin-bottom:8px;">Message Sent</h2>' +
            '<p style="font-size:14px;color:var(--muted);margin-bottom:24px;">We\' changell get back to you shortly via WhatsApp or phone call.</p>' +
            '<button class="btn btn-outline btn-block" onclick="closeSupport(); location.reload();">Close</button>' +
          '</div>';
      }).catch(function(err) {
        console.error(err);
        toast('Could not send message. Please try again.');
        btn.disabled = false;
        btn.textContent = originalText;
      });
    });
  }
});
/* ============ Make Support Button Draggable ============ */
document.addEventListener('DOMContentLoaded', function() {
  var btn = document.getElementById('floating-support-btn');
  if (!btn) return;

  var isDragging = false;
  var hasMoved = false;
  var startX, startY, initialX, initialY;

  btn.addEventListener('touchstart', dragStart, { passive: false });
  btn.addEventListener('touchend', dragEnd);
  btn.addEventListener('mousedown', dragStart);
  document.addEventListener('mousemove', drag);
  document.addEventListener('mouseup', dragEnd);

  function dragStart(e) {
    if (e.type === 'mousedown' && e.button !== 0) return;
    isDragging = true;
    hasMoved = false;
    
    var clientX = e.type === 'touchstart' ? e.touches[0].clientX : e.clientX;
    var clientY = e.type === 'touchstart' ? e.touches[0].clientY : e.clientY;

    startX = clientX;
    startY = clientY;
    initialX = btn.getBoundingClientRect().left;
    initialY = btn.getBoundingClientRect().top;

    btn.style.animation = 'none'; // Pause bounce while interacting
    btn.style.transition = 'none';
  }

  function drag(e) {
    if (!isDragging) return;
    e.preventDefault(); // Prevent scrolling

    var clientX = e.type === 'touchmove' ? e.touches[0].clientX : e.clientX;
    var clientY = e.type === 'touchmove' ? e.touches[0].clientY : e.clientY;

    var dx = clientX - startX;
    var dy = clientY - startY;

    if (Math.abs(dx) > 5 || Math.abs(dy) > 5) hasMoved = true;

    var newX = initialX + dx;
    var newY = initialY + dy;

    // Keep inside screen bounds
    var maxX = window.innerWidth - btn.offsetWidth - 10;
    var maxY = window.innerHeight - btn.offsetHeight - 10;
    
    newX = Math.max(10, Math.min(newX, maxX));
    newY = Math.max(10, Math.min(newY, maxY));

    btn.style.left = newX + 'px';
    btn.style.top = newY + 'px';
    btn.style.right = 'auto';
    btn.style.bottom = 'auto';
  }

  function dragEnd(e) {
    if (!isDragging) return;
    isDragging = false;
    
    // Resume bounce animation
    btn.style.animation = 'float-bounce 2.5s infinite ease-in-out';
    btn.style.transition = 'all 0.3s cubic-bezier(0.25, 0.8, 0.25, 1)'; // Smooth snap

    // Snap to nearest side (left or right)
    var rect = btn.getBoundingClientRect();
    var screenWidth = window.innerWidth;
    
    if (rect.left < screenWidth / 2) {
      btn.style.left = '16px';
    } else {
      btn.style.left = (screenWidth - btn.offsetWidth - 16) + 'px';
    }
    
    // Keep vertical position but snap slightly away from bottom nav
    if (rect.top > window.innerHeight - 100) {
      btn.style.top = (window.innerHeight - btn.offsetHeight - 100) + 'px';
    }

    // If it was a tap (not a drag), open the modal
    if (!hasMoved) {
      if (typeof openSupport === 'function') openSupport();
    }
  }
});