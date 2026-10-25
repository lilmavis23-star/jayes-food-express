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

  /* ============ Draggable Support Button Logic ============ */
  setTimeout(function() {
    var btn = document.getElementById('floating-support-btn');
    if (!btn) return;

    var isDragging = false;
    var hasMoved = false;
    var startX, startY, initialLeft, initialTop;

    // Prevent the browser's default click from firing immediately
    btn.addEventListener('click', function(e) {
      if (hasMoved) {
        e.preventDefault();
        e.stopPropagation();
        hasMoved = false; // Reset for next tap
      } else if (!isDragging) {
        // It's a genuine tap
        e.preventDefault();
        openSupport();
      }
    });

    btn.addEventListener('touchstart', function(e) {
      isDragging = true;
      hasMoved = false;
      var touch = e.touches[0];
      startX = touch.clientX;
      startY = touch.clientY;
      
      var rect = btn.getBoundingClientRect();
      initialLeft = rect.left;
      initialTop = rect.top;
      
      btn.style.animation = 'none';
      btn.style.transition = 'none';
    }, { passive: true });

    btn.addEventListener('touchmove', function(e) {
      if (!isDragging) return;
      e.preventDefault(); // Stop scrolling
      
      var touch = e.touches[0];
      var dx = touch.clientX - startX;
      var dy = touch.clientY - startY;

      if (Math.abs(dx) > 5 || Math.abs(dy) > 5) hasMoved = true;

      var newX = initialLeft + dx;
      var newY = initialTop + dy;

      var maxX = window.innerWidth - btn.offsetWidth - 10;
      var maxY = window.innerHeight - btn.offsetHeight - 10;
      newX = Math.max(10, Math.min(newX, maxX));
      newY = Math.max(10, Math.min(newY, maxY));

      btn.style.left = newX + 'px';
      btn.style.top = newY + 'px';
      btn.style.right = 'auto';
      btn.style.bottom = 'auto';
    }, { passive: false });

    btn.addEventListener('touchend', function() {
      isDragging = false;
      btn.style.animation = 'float-bounce 2.5s infinite ease-in-out';
      btn.style.transition = 'all 0.3s cubic-bezier(0.25, 0.8, 0.25, 1)';
      
      // Snap to closest side
      var rect = btn.getBoundingClientRect();
      if (rect.left < window.innerWidth / 2) {
        btn.style.left = '16px';
      } else {
        btn.style.left = (window.innerWidth - btn.offsetWidth - 16) + 'px';
      }
      if (rect.top > window.innerHeight - 100) {
        btn.style.top = (window.innerHeight - btn.offsetHeight - 100) + 'px';
      }
    });
  }, 1000); // Wait 1s for the button to be created by app-core.js
});