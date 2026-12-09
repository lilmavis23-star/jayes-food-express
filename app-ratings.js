'use strict';
/* Munch Express — real customer ratings.
   1) After an order is delivered, the Track page shows a "Rate your order" card.
   2) Restaurant cards show the real average (and how many ratings) instead of a fixed 5.0;
      restaurants with no ratings yet keep the NEW tag.
   Needs ratings.sql to be run once in Supabase. No existing file is edited. */
(function () {
  var RATED_KEY = 'munch_rated';
  var last = null;      /* { code, phone, at } of the delivered order just tracked */
  var stars = 0;
  var sending = false;
  var paintT = null;

  var css = [
    '#rate-card{margin:16px;background:#fff;border:1px solid #EFEAE3;border-radius:18px;padding:18px 16px;box-shadow:0 2px 12px rgba(0,0,0,.06);text-align:center}',
    '#rate-card h3{margin:0 0 4px;font-size:17px;font-weight:800;color:#2F6F63}',
    '#rate-card p{margin:0 0 12px;font-size:13px;color:#6B7280}',
    '#rate-card .rate-stars{display:flex;justify-content:center;gap:6px;margin-bottom:12px}',
    '#rate-card .rate-stars button{font-size:36px;line-height:1;color:#D6D3CD;padding:2px 4px;transition:transform .12s,color .12s}',
    '#rate-card .rate-stars button.on{color:#F59E0B;transform:scale(1.08)}',
    '#rate-card textarea{width:100%;min-height:70px;border:1.5px solid #ECE8E2;border-radius:12px;padding:10px 12px;font-size:16px;font-family:inherit;resize:vertical;margin-bottom:12px;box-sizing:border-box}',
    '#rate-card .rate-send{width:100%;background:#F97316;color:#fff;border:none;border-radius:14px;padding:14px;font-weight:800;font-size:15px;font-family:inherit;cursor:pointer;box-shadow:0 6px 16px rgba(249,115,22,.3)}',
    '#rate-card .rate-send:disabled{opacity:.55}'
  ].join('');
  var st = document.createElement('style');
  st.textContent = css;
  document.head.appendChild(st);

  function getRated() {
    try { return JSON.parse(localStorage.getItem(RATED_KEY) || '{}'); } catch (e) { return {}; }
  }
  function saveRated(code) {
    var m = getRated();
    m[code] = 1;
    try { localStorage.setItem(RATED_KEY, JSON.stringify(m)); } catch (e) {}
  }

  /* ---------- 1. show the real rating on restaurant cards ---------- */
  var origMap = window.rFromDB;
  if (typeof origMap === 'function') {
    window.rFromDB = function (row) {
      var r = origMap(row);
      r.ratingCount = (row && row.rating_count != null) ? Number(row.rating_count) : 0;
      return r;
    };
  }
  window.ratingBit = function (r) {
    var n = (r && r.ratingCount) ? r.ratingCount : 0;
    if (n < 1) return '<span class="rc-new">NEW</span>';
    return '<span class="rc-rating"><span class="star">\u2605</span> ' + toNum(r.rating).toFixed(1) +
           ' <small style="font-weight:700;opacity:.7">(' + n + ')</small></span>';
  };

  /* ---------- 2. remember which delivered order was just tracked ---------- */
  if (typeof SupaOrders !== 'undefined' && SupaOrders && typeof SupaOrders.track === 'function') {
    var origTrack = SupaOrders.track;
    SupaOrders.track = function (code, phone) {
      return origTrack.apply(this, arguments).then(function (row) {
        var stt = row ? String(row.status || '').toLowerCase() : '';
        var delivered = (stt === 'delivered' || stt === 'completed' || stt === 'done');
        last = delivered ? { code: String(code), phone: String(phone), at: Date.now() } : null;
        stars = 0;
        schedulePaint();
        return row;
      });
    };
  }

  /* ---------- 3. the rating card on the Track screen ---------- */
  function cardHTML() {
    var s = '';
    for (var i = 1; i <= 5; i++) s += '<button type="button" data-n="' + i + '" onclick="rateStar(' + i + ')" aria-label="' + i + ' star">\u2605</button>';
    return '<h3>How was your order?</h3><p>Your rating helps other customers choose.</p>' +
           '<div class="rate-stars" id="rate-stars">' + s + '</div>' +
           '<textarea id="rate-comment" maxlength="300" placeholder="Tell us more (optional)"></textarea>' +
           '<button type="button" class="rate-send" id="rate-send" onclick="rateSubmit()">Send rating</button>';
  }

  function paint() {
    var scr = document.getElementById('screen-track-order');
    var card = document.getElementById('rate-card');
    if (!scr) return;
    var ok = last && !getRated()[last.code] && (Date.now() - last.at < 15 * 60 * 1000) &&
             scr.classList.contains('active') && /delivered/i.test(scr.textContent || '');
    if (!ok) {
      if (card && card.parentNode && !card.getAttribute('data-done')) card.parentNode.removeChild(card);
      return;
    }
    if (card) return;
    card = document.createElement('div');
    card.id = 'rate-card';
    card.innerHTML = cardHTML();
    scr.appendChild(card);
  }

  function schedulePaint() {
    clearTimeout(paintT);
    paintT = setTimeout(paint, 150);
  }

  var scrEl = document.getElementById('screen-track-order');
  if (scrEl && typeof MutationObserver !== 'undefined') {
    new MutationObserver(schedulePaint).observe(scrEl, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] });
  }

  window.rateStar = function (n) {
    stars = n;
    var btns = document.querySelectorAll('#rate-stars button');
    for (var i = 0; i < btns.length; i++) btns[i].classList.toggle('on', i < n);
  };

  window.rateSubmit = function () {
    if (sending || !last) return;
    if (!stars) { toast('Tap a star first'); return; }
    sending = true;
    var btn = document.getElementById('rate-send');
    if (btn) btn.disabled = true;
    var cm = document.getElementById('rate-comment');
    sb.rpc('rate_order', {
      p_code: last.code,
      p_phone: last.phone,
      p_stars: stars,
      p_comment: cm ? cm.value : ''
    }).then(function (res) {
      sending = false;
      if (res.error) {
        if (btn) btn.disabled = false;
        toast('Could not send your rating. Try again.');
        return;
      }
      saveRated(last.code);
      var card = document.getElementById('rate-card');
      if (card) {
        card.setAttribute('data-done', '1');
        card.innerHTML = '<h3>Thank you! \ud83d\udc9b</h3><p style="margin:0">Your rating was sent.</p>';
      }
      toast('Thanks for rating!');
      if (typeof SupaData !== 'undefined' && SupaData.reloadRestaurants) {
        SupaData.reloadRestaurants().then(function () {
          if (typeof renderRestaurantList === 'function') renderRestaurantList();
        }).catch(function () {});
      }
    }, function () {
      sending = false;
      if (btn) btn.disabled = false;
      toast('Could not send your rating. Try again.');
    });
  };
})();
