'use strict';
/* Munch Express — nicer category icons + no delivery fee on Home restaurant cards.
   Icons are colourful food emoji matched to the category name (works for any category a vendor types).
   No existing file is edited. */
(function () {

  /* first match wins; add or change words here any time */
  var RULES = [
    [/fast|burger|fries|sandwich/, '\ud83c\udf54'],
    [/pizza/, '\ud83c\udf55'],
    [/shawarma|wrap/, '\ud83c\udf2f'],
    [/chicken|grill|bbq|barbecue|suya|protein|meat/, '\ud83c\udf57'],
    [/pastr|bak|bread|doughnut|donut/, '\ud83e\udd50'],
    [/cake|dessert|sweet|ice cream|parfait|treat/, '\ud83c\udf70'],
    [/snack|small chop|chops|\bpie/, '\ud83e\udd5f'],
    [/drink|juice|smoothie|beverage|shake|cocktail|water/, '\ud83e\udd64'],
    [/coffee|\btea\b|cafe/, '\u2615'],
    [/swallow|soup|amala|pounded|\beba\b|fufu|stew/, '\ud83c\udf72'],
    [/rice|jollof|meal/, '\ud83c\udf5a'],
    [/noodle|pasta|spaghetti/, '\ud83c\udf5d'],
    [/salad|health|vegetarian|vegan|fruit/, '\ud83e\udd57'],
    [/fish|seafood|prawn|crab/, '\ud83d\udc1f'],
    [/breakfast|egg/, '\ud83c\udf73'],
    [/grocer|market|provision|supermarket|store/, '\ud83d\uded2'],
    [/nigerian|local|traditional|african/, '\ud83c\udf5b']
  ];
  var FALLBACK = '\ud83c\udf7d\ufe0f';

  function emojiFor(name) {
    var n = String(name || '').toLowerCase();
    for (var i = 0; i < RULES.length; i++) {
      if (RULES[i][0].test(n)) return RULES[i][1];
    }
    return FALLBACK;
  }
  window.categoryEmoji = emojiFor;

  var css = [
    '.chip-ico.chip-emo{width:24px;height:24px;padding:4px;box-sizing:content-box;display:block;text-align:center;font-size:17px;line-height:24px;font-style:normal;background:var(--orange-soft);border-radius:10px}',
    /* Home restaurant cards: hide the delivery fee (the rating stays) */
    '.gc-foot>span:last-child:not(:first-child){display:none !important}'
  ].join('');
  var st = document.createElement('style');
  st.textContent = css;
  document.head.appendChild(st);

  var original = window.categoryIcon;
  window.categoryIcon = function (name) {
    if (/^all$/i.test(String(name || '')) && typeof original === 'function') return original(name);
    return '<span class="chip-ico chip-emo" aria-hidden="true">' + emojiFor(name) + '</span>';
  };
})();
