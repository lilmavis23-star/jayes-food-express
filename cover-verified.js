'use strict';

/* Munch Express — Cover Photos + Verified Badge
   Load BEFORE app-init.js and AFTER customer scripts.

   Features:
   - Reads restaurants.cover_url and restaurants.verified
   - Cover photos on restaurant cards and Featured cards
   - Blue verified badge
   - Cover banner on restaurant menu page
   - Vendor cover upload in Restaurant Settings
   - Verification remains admin-controlled
*/

/* =========================
   STYLES
========================= */

var CV_CSS = [
  '.cv-tick{display:inline-block;vertical-align:-3px;margin-left:4px;flex:none}',
  '.gc-cover{position:absolute;top:0;left:0;width:100%;height:100%;object-fit:cover}',
  '.gc-logo{position:absolute;left:8px;bottom:8px;z-index:2;width:36px;height:36px;border-radius:50%;border:2px solid #fff;overflow:hidden;background:#fff;box-shadow:0 2px 8px rgba(0,0,0,.25)}',
  '.gc-logo img{width:100%;height:100%;object-fit:cover;display:block}',
  '#featured-row .fx-cov{position:absolute;top:0;left:0;width:100%;height:100%;object-fit:cover}',
  '#screen-restaurant-page .mx-title{display:flex;align-items:center;gap:6px}',
  '#screen-restaurant-page .mx-title .cv-t{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
  '#screen-restaurant-page .mx-title .cv-tick{margin-left:0}',
  '.cv-banner{position:relative;height:150px;margin-top:12px;border-radius:20px;overflow:hidden;background:linear-gradient(135deg,#12302B,#2F6F63);box-shadow:0 6px 18px rgba(43,47,51,.14)}',
  '.cv-banner img{width:100%;height:100%;object-fit:cover;display:block}',
  '.cv-banner:after{content:"";position:absolute;top:0;left:0;right:0;bottom:0;background:linear-gradient(180deg,rgba(0,0,0,0) 40%,rgba(0,0,0,.4));pointer-events:none}',
  '#screen-restaurant-page .mx-card.has-cover{position:relative;z-index:2;margin:-34px 10px 0}',
  '.cv-card{background:#fff;border:1px solid #ECE8E2;border-radius:18px;padding:14px;margin:0 16px 14px;box-shadow:0 4px 16px rgba(43,47,51,.06)}',
  '.cv-card h3{font-size:15px;font-weight:800;color:#2F6B62;margin-bottom:10px}',
  '.cv-prev{height:130px;border-radius:14px;overflow:hidden;background:linear-gradient(135deg,#12302B,#2F6F63);display:grid;place-items:center;color:#fff;font-size:12px;font-weight:700;margin-bottom:10px}',
  '.cv-prev img{width:100%;height:100%;object-fit:cover;display:block}',
  '.cv-btn{display:flex;align-items:center;justify-content:center;width:100%;padding:12px;border-radius:12px;background:#F97316;color:#fff;font-weight:800;font-size:14px}',
  '.cv-hint{font-size:12px;color:#6B7280;margin-top:8px;line-height:1.4}',
  '.cv-ver{display:flex;align-items:center;gap:8px;margin-top:12px;padding:10px 12px;border-radius:12px;background:#F4F1EC;font-size:12.5px;color:#4B5563;line-height:1.4}',
  '.cv-ver.on{background:#E8F2FE;color:#1B4F9C;font-weight:700}',
  '.adm-cover{height:76px;margin:-12px -12px 10px;border-radius:18px 18px 0 0;overflow:hidden;background:linear-gradient(135deg,#12302B,#2F6F63)}',
  '.adm-cover img{width:100%;height:100%;object-fit:cover;display:block}',
  '.adm-perf{display:flex;flex-wrap:wrap;gap:6px;margin-top:10px}',
  '.adm-perf span{font-size:11px;font-weight:800;padding:4px 9px;border-radius:999px;background:#F4F1EC;color:#4B5563}',
  '.adm-vrow{display:flex;gap:8px;margin-top:10px}',
  '.adm-vbtn{flex:1;display:flex;align-items:center;justify-content:center;gap:6px;padding:10px;border-radius:12px;background:#E8F2FE;color:#1B4F9C;font-size:12.5px;font-weight:800}',
  '.adm-vbtn.off{background:#FDECEC;color:#B85A5A}',
  '.adm-vbtn.cam{background:#F4F1EC;color:#4B5563}'
].join('\n');

(function () {
  if (document.getElementById('cv-style')) return;

  var s = document.createElement('style');
  s.id = 'cv-style';
  s.textContent = CV_CSS;
  document.head.appendChild(s);
})();

/* =========================
   DATABASE MAPPING
========================= */

if (typeof rFromDB === 'function') {
  var _cvFrom = rFromDB;

  rFromDB = function (row) {
    var r = _cvFrom(row);
    r.verified = row.verified === true;
    r.coverUrl = row.cover_url || '';
    return r;
  };
}

if (typeof rToDB === 'function') {
  var _cvTo = rToDB;

  rToDB = function (r) {
    var out = _cvTo(r);

    if (r.coverUrl !== undefined) {
      out.cover_url = r.coverUrl;
    }

    /* verified is intentionally NOT written here */
    return out;
  };
}

/* =========================
   VERIFIED BADGE
========================= */

var CV_SEAL = (function () {
  var pts = [];
  var N = 72;
  var i;

  for (i = 0; i < N; i++) {
    var t = (i / N) * Math.PI * 2;
    var r = 10.3 * (1 + 0.075 * Math.cos(8 * t));

    pts.push(
      (12 + r * Math.cos(t)).toFixed(2) +
      ' ' +
      (12 + r * Math.sin(t)).toFixed(2)
    );
  }

  return 'M' + pts.join('L') + 'Z';
})();

function cvTick(size) {
  size = size || 16;

  return '<svg class="cv-tick" onclick="cvTickInfo(event)" viewBox="0 0 24 24" width="' +
    size +
    '" height="' +
    size +
    '" role="img" aria-label="Verified">' +
    '<path d="' + CV_SEAL + '" fill="#1877F2"/>' +
    '<path d="M7.4 12.3l3 3 6-6.4" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>' +
    '</svg>';
}

function cvTickInfo(e) {
  if (e) {
    e.stopPropagation();
    e.preventDefault();
  }

  toast('Verified by Munch Express');
}

function cvNameHTML(r, size) {
  return esc(r.name) + (r.verified ? cvTick(size || 15) : '');
}

/* =========================
   COVER PHOTO UPLOAD
========================= */

function cvResize(file, maxW) {
  return new Promise(function (resolve, reject) {
    var url = URL.createObjectURL(file);
    var img = new Image();

    img.onload = function () {
      var w = img.naturalWidth;
      var h = img.naturalHeight;
      var scale = Math.min(1, maxW / w);

      var c = document.createElement('canvas');
      c.width = Math.round(w * scale);
      c.height = Math.round(h * scale);

      c.getContext('2d').drawImage(
        img,
        0,
        0,
        c.width,
        c.height
      );

      URL.revokeObjectURL(url);

      c.toBlob(function (blob) {
        if (blob) {
          resolve(blob);
        } else {
          reject(new Error('Could not process that photo'));
        }
      }, 'image/jpeg', 0.82);
    };

    img.onerror = function () {
      URL.revokeObjectURL(url);
      reject(new Error('Could not read that photo'));
    };

    img.src = url;
  });
}

function cvUploadCover(file, rid, oldUrl) {
  return cvResize(file, 1280)
    .then(function (blob) {
      return SupaImages.upload(blob, 'cover');
    })
    .then(function (url) {
      return sb.from('restaurants')
        .update({ cover_url: url })
        .eq('id', rid)
        .select()
        .single()
        .then(function (res) {
          if (res.error) throw res.error;
          return url;
        });
    })
    .then(function (url) {
      if (oldUrl && oldUrl !== url) {
        try {
          SupaImages.remove(oldUrl);
        } catch (e) {}
      }

      var p =
        (typeof SupaData !== 'undefined' &&
         SupaData.reloadRestaurants)
          ? SupaData.reloadRestaurants()
          : Promise.resolve();

      return p.then(
        function () { return url; },
        function () { return url; }
      );
    });
}

function cvPickCover(rid, oldUrl, done) {
  var inp = document.createElement('input');

  inp.type = 'file';
  inp.accept = 'image/*';

  inp.onchange = function () {
    var f = inp.files && inp.files[0];

    if (!f) return;

    if (!f.type || f.type.indexOf('image/') !== 0) {
      toast('Please select an image.');
      return;
    }

    toast('Uploading cover photo...');

    cvUploadCover(f, rid, oldUrl)
      .then(function (url) {
        toast('Cover photo updated');

        if (done) done(url);

        if (typeof renderRestaurantList === 'function') {
          try {
            renderRestaurantList();
          } catch (e) {}
        }
      })
      .catch(function (e) {
        console.error('[Munch] Cover upload failed:', e);

        toast(
          'Upload failed. ' +
          ((e && e.message) || 'Try again.')
        );
      });
  };

  inp.click();
}

/* =========================
   HOME RESTAURANT CARD
========================= */

function buildRestaurantCard(r) {
  var open = isRestaurantOpen(r);
  var dFee = toNum(r.deliveryFee);
  var fee = dFee > 0 ? money(dFee) + ' delivery' : 'Free delivery';

  var hasCover = isImageSrc(r.coverUrl);
  var hasImg = isImageSrc(r.image);
  var media;

  if (hasCover) {
    media =
      '<img class="gc-cover" src="' +
      esc(r.coverUrl) +
      '" alt="" loading="lazy">' +
      (hasImg
        ? '<span class="gc-logo"><img src="' +
          esc(r.image) +
          '" alt="" loading="lazy"></span>'
        : '');
  } else if (hasImg) {
    media =
      '<img class="gc-bg" src="' +
      esc(r.image) +
      '" alt="" loading="lazy">' +
      '<img class="gc-fg" src="' +
      esc(r.image) +
      '" alt="" loading="lazy">';
  } else {
    media =
      '<span class="gc-emoji">' +
      esc(r.image || '\ud83c\udf7d\ufe0f') +
      '</span>';
  }

  var s =
    '<article class="gc' +
    (open ? '' : ' closed') +
    '" onclick="openRestaurantPage(\'' +
    esc(r.id) +
    '\')">';

  s +=
    '<div class="gc-img">' +
    media +
    statusTag(open) +
    '<button class="heart' +
    (isLiked(r.id) ? ' on' : '') +
    '" data-id="' +
    esc(r.id) +
    '" onclick="toggleLike(event,\'' +
    esc(r.id) +
    '\)" aria-label="Like">' +
    HEART_SVG +
    '</button></div>';

  s +=
    '<div class="gc-body"><h3>' +
    cvNameHTML(r, 15) +
    '</h3><p>' +
    esc(r.category || 'Food') +
    ' · ' +
    esc(r.deliveryTime || '30–45 min') +
    '</p>';

  s +=
    '<div class="gc-foot">' +
    ratingBit(r) +
    '<span>' +
    fee +
    '</span></div></div></article>';

  return s;
}

/* =========================
   FEATURED CARD
========================= */

function buildFeaturedCard(r) {
  var open = isRestaurantOpen(r);
  var hasImg = isImageSrc(r.image);
  var hasCover = isImageSrc(r.coverUrl);

  var bg = hasCover
    ? '<img class="fx-cov" src="' +
      esc(r.coverUrl) +
      '" alt="" loading="lazy">'
    : (hasImg
        ? '<img class="fx-bg" src="' +
          esc(r.image) +
          '" alt="" loading="lazy">'
        : '');

  var logo = hasImg
    ? '<img src="' +
      esc(r.image) +
      '" alt="" loading="lazy">'
    : esc(r.image || '\ud83c\udf7d\ufe0f');

  var s =
    '<article class="fx' +
    (open ? '' : ' closed') +
    '" onclick="openRestaurantPage(\'' +
    esc(r.id) +
    '\')">';

  s +=
    '<div class="fx-cover">' +
    bg +
    '<span class="fx-open ' +
    (open ? 'on' : 'off') +
    '"><i></i>' +
    (open ? 'Open Now' : 'Closed') +
    '</span>' +
    '<button class="heart' +
    (isLiked(r.id) ? ' on' : '') +
    '" data-id="' +
    esc(r.id) +
    '" onclick="toggleLike(event,\'' +
    esc(r.id) +
    '\)" aria-label="Like">' +
    HEART_SVG +
    '</button></div>';

  s +=
    '<div class="fx-body"><div class="fx-logo">' +
    logo +
    '</div><div class="fx-info"><h3 class="fx-name">' +
    cvNameHTML(r, 15) +
    '</h3><p class="fx-meta">' +
    ratingBit(r) +
    ' · ' +
    esc(r.deliveryTime || '30–45 min') +
    '</p></div><span class="fx-go">›</span></div>';

  s += '</article>';

  return s;
}

/* =========================
   MENU PAGE COVER
========================= */

function cvDecorateMenu() {
  var scr = document.getElementById('screen-restaurant-page');

  if (
    !scr ||
    typeof getRestaurant !== 'function' ||
    typeof state === 'undefined'
  ) return;

  var r = getRestaurant(state.currentRestaurantId);
  if (!r) return;

  var title = scr.querySelector('.mx-title');

  if (title && r.verified) {
    title.innerHTML =
      '<span class="cv-t">' +
      esc(r.name) +
      '</span>' +
      cvTick(20);
  }

  var card = scr.querySelector('.mx-card');

  if (
    card &&
    isImageSrc(r.coverUrl) &&
    !scr.querySelector('.cv-banner')
  ) {
    var b = document.createElement('div');

    b.className = 'cv-banner';
    b.innerHTML =
      '<img src="' +
      esc(r.coverUrl) +
      '" alt="">';

    card.parentNode.insertBefore(b, card);
    card.classList.add('has-cover');
  }
}

if (typeof renderRestaurantPage === 'function') {
  var _cvRenderMenu = renderRestaurantPage;

  renderRestaurantPage = function () {
    _cvRenderMenu.apply(this, arguments);

    try {
      cvDecorateMenu();
    } catch (e) {
      console.warn('[Munch] Cover decorate failed', e);
    }
  };
}

/* =========================
   VENDOR COVER SETTINGS
========================= */

function cvMine() {
  return (
    typeof currentVendorRestaurant !== 'undefined' &&
    currentVendorRestaurant &&
    currentVendorRestaurant.id
  )
    ? currentVendorRestaurant
    : null;
}

function cvFresh(r) {
  try {
    return (
      typeof SupaData !== 'undefined' &&
      SupaData.getRestaurant(r.id)
    ) || r;
  } catch (e) {
    return r;
  }
}

function cvVendorCardHTML(r) {
  var f = cvFresh(r);
  var cover = f.coverUrl || '';

  var prev = isImageSrc(cover)
    ? '<img src="' + esc(cover) + '" alt="">'
    : 'No cover photo yet';

  var ver = f.verified
    ? '<div class="cv-ver on">' +
      cvTick(20) +
      '<span>Your restaurant is verified by Munch Express.</span></div>'
    : '<div class="cv-ver">' +
      '<span>Not verified yet. Munch Express gives the blue tick to restaurants with great performance.</span></div>';

  return (
    '<h3>Cover photo</h3>' +
    '<div class="cv-prev">' +
    prev +
    '</div>' +
    '<button class="cv-btn" onclick="cvVendorPick()">' +
    (cover ? 'Change cover photo' : 'Upload cover photo') +
    '</button>' +
    '<p class="cv-hint">Use a wide photo of your best dish or shop front. It shows on your restaurant card and menu page.</p>' +
    ver
  );
}

function cvVendorPick() {
  var r = cvMine();

  if (!r) {
    toast('Restaurant not found.');
    return;
  }

  var f = cvFresh(r);

  cvPickCover(r.id, f.coverUrl || '', function () {
    var c = document.getElementById('cv-card');

    if (c) {
      c.innerHTML = cvVendorCardHTML(r);
    }
  });
}

function cvInjectVendorCard() {
  var scr = document.getElementById('screen-restaurant-settings');

  if (
    !scr ||
    !scr.classList.contains('active') ||
    document.getElementById('cv-card')
  ) return;

  var r = cvMine();
  if (!r) return;

  var d = document.createElement('div');

  d.id = 'cv-card';
  d.className = 'cv-card';
  d.innerHTML = cvVendorCardHTML(r);

  var first = scr.querySelector('.form-card');

  if (first) {
    first.parentNode.insertBefore(d, first);
  } else {
    scr.appendChild(d);
  }
}

/* =========================
   SETTINGS SCREEN HOOK
========================= */

(function () {
  var sec = document.getElementById('screen-restaurant-settings');

  if (sec && window.MutationObserver) {
    new MutationObserver(function () {
      cvInjectVendorCard();
    }).observe(sec, {
      childList: true
    });
  }

  var orig = window.showScreen;

  if (typeof orig !== 'function') return;

  window.showScreen = function (name) {
    var res = orig.apply(this, arguments);

    if (name === 'restaurant-settings') {
      setTimeout(cvInjectVendorCard, 80);
      setTimeout(cvInjectVendorCard, 500);
    }

    return res;
  };
})();