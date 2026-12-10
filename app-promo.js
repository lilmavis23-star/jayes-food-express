'use strict';
/* Munch Express — premium promo banner.
   Draws your existing PROMO_SLIDES (so every card keeps its current text and button action,
   including the guest-only account card) in a new image-led design.
   Add the photos in the IMAGES list below. No existing file is edited.
   To go back to the old banner, remove the <script src="app-promo.js"> line from index.html. */
(function () {

  /* ============ YOUR PHOTOS: same order as the cards swipe on Home ============
     img : public image URL ('' keeps the gradient + emoji version for that card)
     pos : which part of the photo to keep when cropped, e.g. 'right center'      */
  var IMAGES = [
    { img: 'https://wdbwjloupkucxpdmounh.supabase.co/storage/v1/object/public/jayes-images/C6CBD9D0-9D62-47F8-B284-AFDCBF3CF3C9.png', pos: 'right center' },   /* card 1 */
    { img: 'https://wdbwjloupkucxpdmounh.supabase.co/storage/v1/object/public/jayes-images/7FBC9A72-8103-486A-A56E-44503180E5A5.png', pos: 'right center' },   /* card 2 */
    { img: 'https://wdbwjloupkucxpdmounh.supabase.co/storage/v1/object/public/jayes-images/74D7614E-132F-4FB3-B8D2-3AF2283879D7.png', pos: 'right center' },   /* card 3 */
    { img: 'https://wdbwjloupkucxpdmounh.supabase.co/storage/v1/object/public/jayes-images/FCC78CB7-D09D-405B-A491-48D58498CEDC.png', pos: 'right center' },   /* card 4 */
    { img: 'https://wdbwjloupkucxpdmounh.supabase.co/storage/v1/object/public/jayes-images/3DFECD1A-0268-442D-BBE5-E79B2AECA05A.png', pos: 'right center' }    /* card 5 */
  ];
  var SECONDS = 5;
  /* ============================================================================= */

  var EYEBROW = { vendor: 'For restaurants', rider: 'Earn with us', account: 'Free account', signup: 'Free account' };
  var original = window.renderPromoBanner;
  var slides = [], track = null, timer = null, deb = null, cur = 0;

  /* ---------- styles (injected, so styless.css needs no edit) ---------- */
  var css = [
    '#promo-banner{margin:0 0 16px}',
    '.pr-wrap{position:relative;border-radius:24px;box-shadow:0 10px 26px rgba(0,0,0,.18)}',
    '.pr-track{display:flex;overflow-x:auto;scroll-snap-type:x mandatory;border-radius:24px;scrollbar-width:none;-webkit-overflow-scrolling:touch}',
    '.pr-track::-webkit-scrollbar{display:none}',
    '.pr-slide{flex:0 0 100%;scroll-snap-align:start;position:relative;height:220px;overflow:hidden;border-radius:24px;background:#0B0B0D}',
    '.pr-slide.noimg{background:radial-gradient(circle at 100% 0%,rgba(249,115,22,.5),transparent 55%),linear-gradient(120deg,#0B0B0D 0%,#12302B 60%,#2F6F63 150%)}',
    '.pr-slide.noimg.vendor{background:linear-gradient(120deg,#9A3412 0%,#F97316 140%)}',
    '.pr-slide.noimg.rider{background:linear-gradient(120deg,#0B0B0D 0%,#2F6F63 140%)}',
    '.pr-img{position:absolute;top:0;left:0;width:100%;height:100%;object-fit:cover;transform-origin:70% 50%}',
    '.pr-slide.active .pr-img{animation:prkb 7s ease-out both}',
    '@keyframes prkb{from{transform:scale(1.08)}to{transform:scale(1)}}',
    '.pr-scrim{position:absolute;top:0;left:0;right:0;bottom:0;background:linear-gradient(90deg,rgba(7,11,11,.9) 0%,rgba(7,11,11,.7) 42%,rgba(7,11,11,.15) 78%,rgba(7,11,11,0) 100%),linear-gradient(0deg,rgba(0,0,0,.35),rgba(0,0,0,0) 40%)}',
    '.pr-slide.noimg .pr-scrim{display:none}',
    '.pr-emoji{position:absolute;right:16px;top:50%;transform:translateY(-50%) rotate(-8deg);font-size:92px;line-height:1;filter:drop-shadow(0 10px 14px rgba(0,0,0,.45))}',
    '.pr-text{position:relative;z-index:2;height:100%;box-sizing:border-box;display:flex;flex-direction:column;justify-content:center;padding:0 18px 12px 20px;max-width:70%}',
    '.pr-eyebrow{align-self:flex-start;display:inline-flex;align-items:center;gap:6px;font-size:10px;font-weight:800;letter-spacing:.12em;text-transform:uppercase;color:#fff;background:rgba(255,255,255,.14);border:1px solid rgba(255,255,255,.25);padding:4px 9px;border-radius:999px;-webkit-backdrop-filter:blur(6px);backdrop-filter:blur(6px)}',
    '.pr-eyebrow i{width:6px;height:6px;border-radius:50%;background:#F97316;display:block}',
    '.pr-text h2{margin:8px 0 4px;font-size:25px;line-height:1.05;font-weight:900;letter-spacing:-.4px;color:#fff}',
    '.pr-text h2 em{display:block;color:#FBBF24;font-style:normal}',
    '.pr-text p{margin:0 0 12px;font-size:12.5px;line-height:1.35;color:rgba(255,255,255,.82);display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}',
    '.pr-btn{align-self:flex-start;display:inline-flex;align-items:center;gap:8px;background:#F97316;color:#fff;border:none;border-radius:999px;padding:9px 9px 9px 16px;font-weight:800;font-size:14px;font-family:inherit;cursor:pointer;box-shadow:0 6px 16px rgba(249,115,22,.4)}',
    '.pr-btn b{width:24px;height:24px;border-radius:50%;background:#fff;color:#F97316;display:grid;place-items:center;font-size:14px}',
    '.pr-dots{position:absolute;left:20px;bottom:12px;display:flex;gap:6px;z-index:3}',
    '.pr-dots span{position:relative;width:16px;height:4px;border-radius:2px;background:rgba(255,255,255,.35);overflow:hidden;transition:width .25s}',
    '.pr-dots span.on{width:34px}',
    '.pr-dots i{position:absolute;top:0;left:0;bottom:0;width:0;background:#fff}',
    '.pr-dots span.on i{animation:prfill ' + SECONDS + 's linear forwards}',
    '@keyframes prfill{to{width:100%}}',
    '@media (prefers-reduced-motion:reduce){.pr-slide.active .pr-img{animation:none}.pr-dots span.on i{animation:none;width:100%}}'
  ].join('');
  var st = document.createElement('style');
  st.textContent = css;
  document.head.appendChild(st);

  /* ---------- helpers ---------- */
  function splitTitle(t) {
    var m = /^(.*?[?!.])\s+(.+)$/.exec(String(t || ''));
    return m ? [m[1], m[2]] : [String(t || ''), ''];
  }

  function currentSlides() {
    var src = (typeof PROMO_SLIDES !== 'undefined' && PROMO_SLIDES && PROMO_SLIDES.length) ? PROMO_SLIDES : [];
    var out = [];
    for (var i = 0; i < src.length; i++) {
      var s = src[i];
      var art = IMAGES[i] || {};
      var parts = (s.accent !== undefined) ? [s.title, s.accent] : splitTitle(s.title);
      out.push({
        title: parts[0], accent: parts[1],
        sub: s.sub || '', btn: s.btn || 'Open',
        eyebrow: s.eyebrow || EYEBROW[s.action] || 'Munch Express',
        emoji: s.emoji || '', cls: s.cls || '',
        img: s.img || art.img || '', pos: s.pos || art.pos || 'right center'
      });
    }
    return out;
  }

  function homeActive() {
    var h = document.getElementById('screen-customer-app');
    return !!(h && h.classList.contains('active')) && !document.hidden;
  }

  function schedule() {
    clearTimeout(timer);
    if (!track || slides.length < 2) return;
    timer = setTimeout(function () {
      if (!homeActive()) { schedule(); return; }
      var n = cur + 1 >= slides.length ? 0 : cur + 1;
      track.scrollTo({ left: n * track.clientWidth, behavior: 'smooth' });
    }, SECONDS * 1000);
  }

  function setActive(idx) {
    cur = idx;
    var els = track.children;
    var dots = document.getElementById('pr-dots').children;
    for (var k = 0; k < els.length; k++) {
      els[k].classList.toggle('active', k === idx);
      dots[k].className = (k === idx) ? 'on' : '';
    }
    schedule();
  }

  window.proGo = function (i) {
    if (typeof promoGo === 'function') promoGo(i);
  };

  function build() {
    var el = document.getElementById('promo-banner');
    if (!el) return;
    slides = currentSlides();
    if (!slides.length) return;
    var sig = slides.map(function (s) { return s.title + '/' + s.accent; }).join('|');
    if (el.getAttribute('data-ready') === '1' && el.getAttribute('data-pro-sig') === sig) return;

    clearTimeout(timer);
    clearTimeout(deb);
    if (typeof promoTimer !== 'undefined' && promoTimer) clearInterval(promoTimer);
    el.setAttribute('data-ready', '1');
    el.setAttribute('data-pro-sig', sig);

    var h = '<div class="pr-wrap"><div class="pr-track" id="pr-track">';
    for (var i = 0; i < slides.length; i++) {
      var p = slides[i];
      var media;
      if (p.img) {
        media = '<img class="pr-img" alt="" decoding="async" ' +
          (i === 0 ? 'src="' + esc(p.img) + '"' : 'data-src="' + esc(p.img) + '"') +
          ' style="object-position:' + esc(p.pos) + '">';
      } else {
        media = '<span class="pr-emoji">' + p.emoji + '</span>';
      }
      h += '<div class="pr-slide ' + esc(p.cls) + (i === 0 ? ' active' : '') + (p.img ? '' : ' noimg') + '">' + media +
        '<div class="pr-scrim"></div>' +
        '<div class="pr-text"><span class="pr-eyebrow"><i></i>' + esc(p.eyebrow) + '</span>' +
        '<h2>' + esc(p.title) + (p.accent ? '<em>' + esc(p.accent) + '</em>' : '') + '</h2>' +
        '<p>' + esc(p.sub) + '</p>' +
        '<button class="pr-btn" onclick="proGo(' + i + ')">' + esc(p.btn) + '<b>\u2192</b></button></div></div>';
    }
    h += '</div><div class="pr-dots" id="pr-dots">';
    for (var d = 0; d < slides.length; d++) h += '<span' + (d === 0 ? ' class="on"' : '') + '><i></i></span>';
    h += '</div></div>';
    el.innerHTML = h;

    track = document.getElementById('pr-track');
    cur = 0;
    track.addEventListener('scroll', function () {
      clearTimeout(deb);
      deb = setTimeout(function () {
        var w = track.clientWidth || 1;
        var idx = Math.round(track.scrollLeft / w);
        if (idx !== cur && idx >= 0 && idx < slides.length) setActive(idx);
      }, 90);
    });
    track.addEventListener('touchstart', function () { clearTimeout(timer); }, { passive: true });
    track.addEventListener('touchend', function () { schedule(); }, { passive: true });

    /* photos for cards 2+ load a moment later so Home opens fast on mobile data */
    setTimeout(function () {
      var imgs = track ? track.querySelectorAll('img[data-src]') : [];
      for (var k = 0; k < imgs.length; k++) {
        imgs[k].src = imgs[k].getAttribute('data-src');
        imgs[k].removeAttribute('data-src');
      }
    }, 1200);

    schedule();
  }

  /* If anything goes wrong, fall back to the old banner so Home never breaks. */
  window.renderPromoBanner = function () {
    try {
      build();
    } catch (err) {
      try { console.warn('[Munch promo]', err); } catch (e) {}
      var el = document.getElementById('promo-banner');
      if (el) { el.removeAttribute('data-pro-sig'); el.removeAttribute('data-ready'); el.innerHTML = ''; }
      try { if (typeof original === 'function') original(); } catch (e2) {}
    }
  };
})();
