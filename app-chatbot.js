'use strict';
/* Munch Express - support chatbot (no APIs, plain JavaScript, keyword matching).
Turns the existing Help & Support modal into a chat. If the bot can’t help (or the customer asks
for a person) it opens the ORIGINAL support form, so tickets + admin ntfy alerts work exactly as before.
Load this AFTER app-support.js, e.g. right before app-init.js.
Roll back: remove its <script> line from index.html.

To teach the bot something new: add an object to CB_INTENTS below (keywords + reply). */

var CB_WA = 'https://wa.me/2349037126496';
var CB_BOT = { msgs: [], fails: 0, last: '', greeted: false, busy: false };

/* ––––– small helpers ––––– */
function cbEsc(s) {
return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}
function cbFmt(s) {
return cbEsc(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/\n/g, '<br>');
}
function cbMoney(n) {
if (typeof money === 'function') return money(n);
return '\u20a6' + Number(n || 0).toLocaleString('en-NG');
}
function cbNorm(s) {
return ' ' + String(s || '').toLowerCase().replace(/[\u2019']/g, '').replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim() + ' ';
}
function cbStem(w) {
if (w.length > 5 && /ing$/.test(w)) return w.slice(0, -3);
if (w.length > 4 && /ies$/.test(w)) return w.slice(0, -3) + 'y';
if (w.length > 4 && /ed$/.test(w)) return w.slice(0, -2);
if (w.length > 3 && /s$/.test(w) && !/ss$/.test(w)) return w.slice(0, -1);
return w;
}
function cbLev(a, b, max) {
if (Math.abs(a.length - b.length) > max) return max + 1;
var prev = [], cur = [], i, j;
for (j = 0; j <= b.length; j++) prev[j] = j;
for (i = 1; i <= a.length; i++) {
cur = [i];
var rowMin = i;
for (j = 1; j <= b.length; j++) {
var c = a.charAt(i - 1) === b.charAt(j - 1) ? 0 : 1;
cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + c);
if (cur[j] < rowMin) rowMin = cur[j];
}
if (rowMin > max) return max + 1;
prev = cur;
}
return prev[b.length];
}
/* how well does one typed word match one keyword word? 0..1 */
function cbWord(tok, kw) {
if (tok === kw) return 1;
if (cbStem(tok) === cbStem(kw)) return 0.95;
if (kw.length >= 5 && tok.length >= 4) {
var max = kw.length >= 9 ? 2 : 1;
if (cbLev(tok, kw, max) <= max) return 0.7;
}
return 0;
}
function cbTime(hhmm) {
var m = /^(\d{1,2}):(\d{2})/.exec(String(hhmm || ''));
if (!m) return String(hhmm || '');
var h = parseInt(m[1], 10), ap = h >= 12 ? 'PM' : 'AM';
h = h % 12; if (h === 0) h = 12;
return h + ':' + m[2] + ' ' + ap;
}
function cbFirstName() {
try {
var c = window._cust;
if (c && c.kind === 'customer' && c.profile && c.profile.full_name) {
return String(c.profile.full_name).trim().split(/\s+/)[0];
}
} catch (e) {}
return '';
}
function cbPick(a) { return a[Math.floor(Math.random() * a.length)]; }

/* ––––– live data the bot can look at (all optional) ––––– */
function cbRestaurants() {
try {
var list = (typeof getVisibleRestaurants === 'function') ? getVisibleRestaurants() : [];
var city = (typeof getSelectedCity === 'function') ? getSelectedCity() : '';
return list.filter(function (r) {
return r.approved === true && (!city || (r.city || 'Ijebu Ode') === city);
});
} catch (e) { return []; }
}
function cbIsOpen(r) {
try { return typeof isRestaurantOpen === 'function' ? !!isRestaurantOpen(r) : true; } catch (e) { return true; }
}
function cbProducts() {
try { return (typeof SupaData !== 'undefined' && SupaData.getProducts) ? SupaData.getProducts() : []; } catch (e) { return []; }
}
var CB_GENERIC = { kitchen: 1, restaurant: 1, food: 1, foods: 1, house: 1, cuisine: 1, treat: 1, treats: 1, bites: 1, bite: 1, chops: 1, place: 1, spot: 1, express: 1, the: 1, and: 1, by: 1, of: 1 };

/* find a restaurant the customer mentioned */
function cbFindRestaurant(norm, toks) {
var best = null, bestScore = 0, list = cbRestaurants();
list.forEach(function (r) {
var nn = cbNorm(r.name);
var s = 0;
if (nn.trim().length > 2 && norm.indexOf(nn) !== -1) s = 10;
else {
var words = nn.trim().split(' ').filter(function (w) { return w.length >= 3; });
var hit = 0, strongHit = 0;
words.forEach(function (w) {
var ok = false;
toks.forEach(function (t) { if (!ok && cbWord(t, w) >= 0.7) ok = true; });
if (ok) { hit++; if (!CB_GENERIC[w] && w.length >= 4) strongHit++; }
});
if (words.length && hit === words.length && strongHit) s = 8;
else if (words.length >= 2 && hit >= 2 && strongHit) s = 6;
else if (strongHit && words.filter(function (w) { return !CB_GENERIC[w]; }).length === 1) s = 5;
}
if (s > bestScore) { bestScore = s; best = r; }
});
return bestScore >= 5 ? best : null;
}

var CB_STOP = {};
('do you have i want a an the for is are there any price prices of how much cost costs find looking searching order get buy me some ' +
'available can please pls abeg wan dey sell selling food eat hungry to and or with at in on it my your what where who when which ' +
'give show tell need like love much many cheap cheapest best good nice small big plate pack portion delivery deliver restaurant ' +
'restaurants open closed now today tonight').split(' ').forEach(function (w) { CB_STOP[w] = 1; });

function cbFoodSearch(toks) {
var sig = toks.filter(function (t) { return t.length >= 3 && !CB_STOP[t] && !CB_STOP[cbStem(t)]; });
for (var q = 0; q < toks.length - 1; q++) {
if (toks[q].length >= 3 && toks[q + 1].length >= 3 && !CB_STOP[toks[q]] && !CB_STOP[toks[q + 1]]) sig.push(toks[q] + toks[q + 1]);
}
if (!sig.length) return null;
var prods = cbProducts(), hits = [];
if (!prods.length) return null;
prods.forEach(function (p) {
var name = cbNorm(p.name).trim().split(' ');
var nameLen = name.length;
for (var k = 0; k < nameLen - 1; k++) name.push(name[k] + name[k + 1]);
var n = 0;
sig.forEach(function (t) {
var ok = false;
name.forEach(function (w) { if (!ok && w.length >= 3 && cbWord(t, w) >= 0.7) ok = true; });
if (ok) n++;
});
if (n > 0) hits.push({ p: p, n: n });
});
if (!hits.length) return null;
var top = 0;
hits.forEach(function (h) { if (h.n > top) top = h.n; });
hits = hits.filter(function (h) { return h.n === top; });
return { score: 3 * top, hits: hits };
}

/* ––––– replies that use live data ––––– */
function cbOpenListReply(prefix) {
var rs = cbRestaurants(), open = rs.filter(cbIsOpen);
if (!rs.length) {
return { text: (prefix || '') + 'I can\'t see the restaurant list right now. Please open the Home screen and pull to refresh.', btns: [['Go to Home', 'home']] };
}
if (!open.length) {
return { text: (prefix || '') + 'No restaurant is open at the moment. Each restaurant sets its own hours, so please check again a little later. \ud83d\ude4f', btns: [['See all restaurants', 'home']] };
}
var shown = open.slice(0, 6);
var lines = shown.map(function (r) { return '\u2022 ' + r.name + ' (' + (r.category || 'Food') + ')'; }).join('\n');
var btns = shown.slice(0, 4).map(function (r) { return ['Open ' + (r.name.length > 18 ? r.name.slice(0, 17) + '\u2026' : r.name), 'restaurant', r.id]; });
btns.push(['See all', 'home']);
return { text: (prefix || '') + open.length + ' restaurant' + (open.length > 1 ? 's are' : ' is') + ' open now:\n' + lines, btns: btns };
}

function cbRestaurantCard(r) {
var open = cbIsOpen(r);
var t = '**' + r.name + '** \u2014 ' + (open ? 'open now \u2705' : 'closed right now \u274c') + '\n' +
(r.category ? r.category + ' \u00b7 ' : '') + 'about ' + (r.deliveryTime || '30\u201345 min') + '\n' +
'Hours: ' + cbTime(r.openingTime) + ' \u2013 ' + cbTime(r.closingTime) + '\n' +
'You\'ll see the delivery fee at checkout.';
var btns = [];
if (open) btns.push(['Open ' + (r.name.length > 20 ? r.name.slice(0, 19) + '\u2026' : r.name), 'restaurant', r.id]);
else btns.push(['Which are open?', 'say', 'which restaurants are open']);
return { text: t, btns: btns };
}

function cbFoodReply(found) {
var rows = found.hits.map(function (h) {
var r = (typeof getRestaurant === 'function') ? getRestaurant(h.p.restaurantId) : null;
return { p: h.p, r: r, open: r ? cbIsOpen(r) : false, avail: h.p.available !== false };
}).filter(function (x) { return x.r; });
rows.sort(function (a, b) {
var ao = (a.open && a.avail) ? 0 : 1, bo = (b.open && b.avail) ? 0 : 1;
return ao - bo || (Number(a.p.price) || 0) - (Number(b.p.price) || 0);
});
if (!rows.length) return null;
var shown = rows.slice(0, 5);
var lines = shown.map(function (x) {
return '\u2022 ' + x.p.name + ' \u2014 ' + cbMoney(x.p.price) + ' at ' + x.r.name +
(x.open && x.avail ? '' : (x.open ? ' (unavailable)' : ' (closed now)'));
}).join('\n');
var seen = {}, btns = [];
shown.forEach(function (x) {
if (x.open && !seen[x.r.id] && btns.length < 3) {
seen[x.r.id] = 1;
btns.push(['Open ' + (x.r.name.length > 18 ? x.r.name.slice(0, 17) + '\u2026' : x.r.name), 'restaurant', x.r.id]);
}
});
return { text: 'Yes! Here\'s what I found:\n' + lines, btns: btns };
}

function cbCartReply() {
try {
var d = (typeof cartLines === 'function') ? cartLines() : null;
if (!d || !d.cart || !d.lines || !d.lines.length) {
return { text: 'Your cart is empty right now. Add something tasty from a restaurant and it will show up there. \ud83d\uded2', btns: [['Browse restaurants', 'home']] };
}
var count = 0;
d.lines.forEach(function (l) { count += l.qty; });
return {
text: 'You have **' + count + ' item' + (count > 1 ? 's' : '') + '** in your cart from **' + (d.restaurant ? d.restaurant.name : 'a restaurant') +
'**. Food total: ' + cbMoney(d.foodTotal) + ' (delivery and fees are added at checkout).',
btns: [['Open my cart', 'cart']]
};
} catch (e) {
return { text: 'You can see your cart by tapping **Cart** at the bottom of the screen.', btns: [['Open my cart', 'cart']] };
}
}

function cbCityReply() {
var cities = (typeof CITIES !== 'undefined' && CITIES.length) ? CITIES : ['Ijebu Ode', 'Sagamu', 'Ago Iwoye'];
var cur = (typeof getSelectedCity === 'function') ? getSelectedCity() : '';
return {
text: 'We deliver in **' + cities.join(', ') + '**.' + (cur ? ' You\'re browsing **' + cur + '** right now.' : '') +
'\nPick your city to see the restaurants near you. For the exact delivery fee, pin your location at checkout.',
btns: [['Change city', 'city']]
};
}

function cbOfferPct() { return (typeof WELCOME !== 'undefined' && WELCOME.pct) ? Math.round(WELCOME.pct * 100) : 15; }
function cbOfferCap() { return (typeof WELCOME !== 'undefined' && WELCOME.cap) ? WELCOME.cap : 30000; }
function cbIsMember() { try { return !!(window._cust && window._cust.kind === 'customer'); } catch (e) { return false; } }

function cbDeliveryFeeReply() {
var t = 'Your delivery fee is shown at **checkout**, after you pin your delivery location. That way it\'s exact for where you are.';
var btns = [['How do I pin my location?', 'say', 'how do i pin my location']];
if (!cbIsMember()) {
t += '\n\n\ud83c\udf81 New here? Sign up and your first order gets **free delivery + ' + cbOfferPct() + '% off**.';
btns.unshift(['Claim my offer', 'signup']);
}
return { text: t, btns: btns };
}

function cbGreeting() {
var h = new Date().getHours();
var part = h < 12 ? 'Good morning' : (h < 17 ? 'Good afternoon' : 'Good evening');
var n = cbFirstName();
return part + (n ? ', ' + n : '') + '! \ud83d\udc4b';
}

/* ––––– the knowledge base: add or edit intents here ––––– */
/* kw  = keywords / phrases (lowercase). text = reply. btns = [label, action, arg]. quick = suggestion chips.
esc = also offer "Talk to a human". p = tie-break priority. exact = only when the whole message is one of kw. */
var CB_Q = ['How do I order?', 'Delivery fee', 'Track my order', 'Payment help', 'Which restaurants are open?', 'Talk to a human'];

var CB_INTENTS = [
{ id: 'greet', p: 1, kw: ['hi', 'hello', 'hey', 'hiya', 'howdy', 'good morning', 'good afternoon', 'good evening', 'good day', 'how far', 'wassup', 'whatsup', 'yo', 'hola'],
fn: function () { return { text: cbGreeting() + ' How can I help you today?', quick: CB_Q }; } },
{ id: 'thanks', p: 1, kw: ['thanks', 'thank you', 'thank', 'thanx', 'tnx', 'thx', 'appreciate', 'nice one', 'god bless', 'well done'],
text: ['You\'re welcome! \ud83d\ude0a Anything else I can help with?', 'Happy to help! Let me know if you need anything else. \ud83d\ude4c'] },
{ id: 'bye', p: 1, kw: ['bye', 'goodbye', 'see you', 'good night', 'cya', 'take care', 'ciao', 'later'],
text: ['Goodbye! Enjoy your meal \ud83c\udf7d\ufe0f', 'Take care! We\'re here whenever you\'re hungry. \ud83d\ude0b'] },
{ id: 'ack', p: 1, exact: true, kw: ['ok', 'okay', 'oky', 'alright', 'cool', 'fine', 'noted', 'great', 'sure', 'nice', 'good', 'i see', 'got it'],
text: ['Great! Let me know if you need anything else. \ud83d\udc4d'] },
{ id: 'how_are_you', p: 1, kw: ['how are you', 'how are u', 'hows it going', 'how is it going', 'you good', 'how do you do', 'how you doing', 'how u doing'],
text: ['I\'m doing great, thanks for asking! \ud83d\ude0a How can I help you today?'], quick: CB_Q },
{ id: 'who_bot', p: 2, kw: ['who are you', 'are you a bot', 'are you human', 'are you real', 'are you a robot', 'robot', 'chatbot', 'your name', 'what is your name', 'whats your name', 'are you a person', 'am i talking to a human', 'am i talking to a person'],
text: ['I\'m the Munch Express assistant, an automated helper (not a person). \ud83e\udd16 I can answer common questions instantly, and if I can\'t help, I\'ll connect you to our team.'],
btns: [['Talk to a human', 'human']] },
{ id: 'help', p: 1, kw: ['help', 'what can you do', 'how can you help', 'options', 'what do you do', 'commands', 'assist', 'i need help', 'need help', 'can you help', 'menu of help'],
text: ['I can help with:\n\u2022 Ordering, payment and delivery fees\n\u2022 Tracking an order\n\u2022 Finding food and open restaurants\n\u2022 Your account, saved locations and reorders\n\u2022 Selling on Munch Express or becoming a rider\n\nTap a suggestion or just type your question.'], quick: CB_Q },
{ id: 'how_order', p: 2, kw: ['how to order', 'how do i order', 'how can i order', 'place an order', 'place order', 'make an order', 'make order', 'order food', 'start order', 'how does it work', 'how does this work', 'how it works', 'how this work', 'how e dey work', 'i wan order', 'want to order', 'ordering process', 'how to buy', 'add to cart', 'how do i use', 'how to use'],
text: ['Ordering is easy:\n1. Choose your city, then pick a restaurant.\n2. Tap **+** on the dishes you want.\n3. Open your cart and tap **Checkout**.\n4. Enter your details and pin your delivery location.\n5. Transfer the total to the restaurant\'s account and upload your receipt.\n\nThe restaurant confirms and your food is on its way! \ud83d\udef5'],
btns: [['Browse restaurants', 'home'], ['Open my cart', 'cart']], quick: ['Payment help', 'Delivery fee'] },
{ id: 'payment', p: 2, kw: ['how to pay', 'how do i pay', 'payment', 'pay', 'transfer', 'bank details', 'account number', 'receipt', 'upload receipt', 'payment details', 'pay for', 'account details', 'how to make payment'],
text: ['We currently accept **bank transfer**. On the payment step of checkout you\'ll see the restaurant\'s account details and the exact total. Transfer that amount, then upload a screenshot of your receipt and tap **Place Order**.\n\nThe restaurant confirms your payment before preparing your food.'],
quick: ['I paid but nothing happened', 'Can I pay with card?'] },
{ id: 'pay_methods', p: 2, kw: ['card', 'debit card', 'pos', 'cash', 'cash on delivery', 'pay on delivery', 'pay on arrival', 'pay later', 'ussd', 'paystack', 'flutterwave', 'online payment', 'payment methods', 'payment options', 'what payment', 'pay with card'],
text: ['Right now we only accept **bank transfer** (from any bank or banking app). Card payment and pay-on-delivery aren\'t available yet.'] },
{ id: 'payment_problem', p: 3, esc: true, w: 2, kw: ['paid but', 'i paid', 'have paid', 'money deducted', 'debited', 'payment not confirmed', 'payment failed', 'payment not showing', 'payment pending', 'sent money', 'wrong account', 'transferred but', 'made payment', 'not confirmed', 'didnt confirm', 'payment issue', 'payment problem', 'transfer pending', 'i transferred', 'i sent'],
text: ['Don\'t worry, we\'ll sort it out. \ud83d\ude4f Tap **Talk to a human** and send your order code, the amount, the bank you used and a screenshot of your receipt. We\'ll check it and get back to you quickly.'] },
{ id: 'delivery_fee', p: 2, kw: ['delivery fee', 'delivery cost', 'delivery price', 'delivery charge', 'how much is delivery', 'how much for delivery', 'shipping', 'dispatch fee', 'delivery money', 'how much delivery', 'cost of delivery', 'price of delivery'],
fn: cbDeliveryFeeReply },
{ id: 'service_fee', p: 2, kw: ['service fee', 'service charge', 'extra charge', 'extra fee', 'why am i paying', 'packaging', 'pack fee', 'disposable', 'what is this fee', 'total higher', 'why more', 'charges', 'additional charge', 'hidden charge'],
text: ['Your total = **food + delivery fee + packaging** (if the restaurant charges it) **+ a small service fee** that helps us run Munch Express. Everything is shown clearly before you pay.'] },
{ id: 'delivery_time', p: 2, kw: ['how long', 'delivery time', 'how soon', 'when will it arrive', 'when will my food', 'eta', 'estimated time', 'how many minutes', 'how fast', 'arrive', 'time of delivery', 'waiting time', 'how long does it take', 'minutes', 'speed'],
text: ['Most restaurants deliver in about **30\u201345 minutes**. You can see each restaurant\'s estimate on its card. It depends on how busy the kitchen is and how far you are. Follow your order any time from the **Orders** tab.'],
btns: [['Open Orders', 'orders']] },
{ id: 'track', p: 2, kw: ['where is my order', 'where my order', 'where is my food', 'where my food', 'wheres my order', 'order status', 'track', 'tracking', 'track order', 'trace', 'order code', 'my order status', 'status of my order', 'follow my order', 'find my order', 'check order', 'check my order', 'track my order', 'wheres my food', 'order tracking'],
text: ['To track an order, open the **Orders** tab. Logged-in customers see all their orders there. Guests can tap **Track by code** and enter the order code and the phone number used at checkout. You get the code on the "Order Placed" screen.'],
btns: [['Open Orders', 'orders'], ['Track by code', 'track']] },
{ id: 'late_order', p: 3, esc: true, w: 1.5, kw: ['late', 'delay', 'delayed', 'still waiting', 'not arrived', 'never arrived', 'never came', 'never come', 'no come', 'not come', 'hasnt come', 'not yet', 'taking too long', 'too long', 'long time', 'waiting for long', 'forever', 'where is the rider', 'where is rider'],
text: ['Sorry about the wait! \ud83d\ude4f Please check the **Orders** tab for the latest status. If it\'s well past the estimated time, tap **Talk to a human** with your order code and we\'ll chase it up for you.'],
btns: [['Open Orders', 'orders']] },
{ id: 'cancel', p: 3, esc: true, kw: ['cancel', 'cancel order', 'cancel my order', 'change order', 'edit order', 'change my order', 'modify order', 'add item', 'remove item', 'change address', 'change delivery', 'mistake in my order', 'i ordered wrong', 'ordered by mistake'],
text: ['You can cancel or change an order only **before the restaurant accepts it**. Contact the restaurant quickly using the **info (i)** button on its page, or tap **Talk to a human** with your order code and we\'ll help.'] },
{ id: 'refund', p: 3, esc: true, w: 2, kw: ['refund', 'money back', 'return my money', 'get my money', 'reimburse', 'refunded', 'chargeback', 'give me my money', 'i want my money'],
text: ['I\'m sorry about that. Our team handles refunds case by case. Please tap **Talk to a human** and share your order code, what went wrong and your receipt.'] },
{ id: 'complaint', p: 3, esc: true, w: 2, kw: ['complain', 'complaint', 'missing', 'wrong order', 'wrong item', 'cold', 'spoilt', 'spoiled', 'rotten', 'bad food', 'tasteless', 'rude', 'dirty', 'not satisfied', 'unhappy', 'disappointed', 'poor service', 'bad service', 'incomplete', 'not complete', 'stale', 'poison', 'sick', 'vomit', 'food poisoning', 'rider rude', 'not what i ordered', 'damaged', 'spilled'],
text: ['I\'m really sorry about that. \ud83d\ude14 Please tap **Talk to a human** and tell us your order code and what went wrong, and our team will make it right.'] },
{ id: 'tech', p: 3, esc: true, kw: ['not working', 'doesnt work', 'does not work', 'error', 'bug', 'glitch', 'cant checkout', 'cannot checkout', 'checkout not working', 'stuck', 'failed', 'crash', 'blank', 'not loading', 'wont load', 'slow', 'freeze', 'frozen', 'website down', 'app not working'],
text: ['Sorry about that! Please try: \n1. Refresh the page (or close and reopen the app)\n2. Check your internet connection\n3. Try again\n\nStill stuck? Tap **Talk to a human** and describe what you see (a screenshot helps).'] },
{ id: 'restaurants_open', p: 2, kw: ['open now', 'which restaurants', 'what restaurants', 'restaurants open', 'who is open', 'whos open', 'restaurants near me', 'restaurants available', 'available restaurants', 'list restaurants', 'show restaurants', 'all restaurants', 'restaurant list', 'places to eat', 'where can i eat', 'what is open', 'anywhere open', 'any restaurant', 'which one is open', 'best restaurant', ' restaurant', 'myrecommend', 'suggest', 'what should i eat', 'hungry', 'what can i eat', 'food near me'],
fn: function () { return cbOpenListReply(''); } },
{ id: 'restaurant_closed', p: 2, kw: ['why is it closed', 'why closed', 'restaurant closed', 'restaurant is closed', 'its closed', 'cant order', 'cannot order', 'unavailable', 'not available', 'no restaurants', 'nothing open', 'all closed'],
fn: function () { return cbOpenListReply('Closed restaurants can\'t take orders. Each restaurant sets its own opening hours. \n\n'); } },
{ id: 'city', p: 2, kw: ['city', 'cities', 'which city', 'what city', 'where do you deliver', 'do you deliver', 'delivery areas', 'areas', 'locations', 'ijebu', 'ijebu ode', 'sagamu', 'ago iwoye', 'ogun', 'lagos', 'abeokuta', 'ibadan', 'deliver to', 'cities you cover', 'coverage'],
fn: cbCityReply },
{ id: 'saved_locations', p: 2, kw: ['save address', 'saved address', 'saved location', 'save location', 'add location', 'add address', 'pin', 'pin location', 'pin my location', 'drop pin', 'gps', 'map', 'my location', 'delivery location', 'set location', 'default address', 'how to pin', 'how do i pin'],
text: ['At checkout, tap **Pin** next to the location box and drag the pin to your exact spot, or use your current GPS location. That also gives you the most accurate delivery fee.\n\nLogged in? Go to **Account \u2192 Saved locations \u2192 + Add location** to save places like Home or Hostel. Your default location fills in automatically at checkout.'],
btns: [['Open Account', 'account']] },
{ id: 'likes', p: 2, kw: ['like restaurant', 'liked', 'favourite', 'favorite', 'favourites', 'favorites', 'heart', 'save restaurant', 'love icon', 'saved restaurants'],
text: ['Tap the \u2764\ufe0f on any restaurant to like it. You can see all your liked restaurants with the **Liked** filter at the top of the Home screen.'],
btns: [['Go to Home', 'home']] },
{ id: 'reorder', p: 2, kw: ['reorder', 're order', 'order again', 'repeat order', 'same order', 'past orders', 'previous orders', 'order history', 'my orders', 'old orders', 'my order history'],
text: ['Open the **Orders** tab (log in to see your history). Each past order has a **Reorder** button that adds the same items to your cart using today\'s menu prices.'],
btns: [['Open Orders', 'orders']] },
{ id: 'account_create', p: 2, kw: ['create account', 'sign up', 'signup', 'register', 'make account', 'open account', 'new account', 'join', 'registration', 'do i need an account', 'need an account', 'account benefits', 'why account', 'create an account'],
text: ['Create a free account from the **Account** tab and your first order gets **free delivery + 15% off**. You also get saved delivery locations, liked restaurants and your past orders with a **Reorder** button. You can still order as a guest anytime.'],
btns: [['Create account', 'signup'], ['Log in', 'login']] },
{ id: 'login_problem', p: 2, kw: ['login', 'log in', 'sign in', 'signin', 'cant login', 'cannot login', 'cant log in', 'forgot password', 'forgotten password', 'reset password', 'change password', 'password', 'wrong password', 'email not confirmed', 'confirm email', 'verification email', 'didnt get email', 'no email', 'confirmation email', 'incorrect password'],
text: ['Use the same email you signed up with. **Forgot your password?** Tap **Forgot password** on the login screen and we\'ll email you a reset link. New account? Check your inbox (and spam folder) for the confirmation email first.'],
btns: [['Log in', 'login'], ['Reset password', 'forgot']] },
{ id: 'vendor_help', p: 3, kw: ['vendor login', 'vendor dashboard', 'add food', 'add dish', 'add menu', 'upload menu', 'update menu', 'edit menu', 'hide dish', 'vendor pin', 'vendor password', 'set opening hours', 'bank details for restaurant', 'my menu', 'orders not showing', 'not receiving orders', 'vendor notifications', 'ntfy'],
text: ['Vendors manage everything from the vendor dashboard: log in via **Account \u2192 Sell on Munch Express**. You can add or hide dishes, set opening hours and bank details, and accept orders. Stuck? Tap **Talk to a human**.'],
btns: [['Vendor login', 'vendorlogin'], ['Talk to a human', 'human']] },
{ id: 'vendor_signup', p: 2, kw: ['become a vendor', 'become vendor', 'sell on', 'sell food', 'register my restaurant', 'register restaurant', 'add my restaurant', 'list my restaurant', 'join as restaurant', 'i own a restaurant', 'vendor', 'restaurant owner', 'open a shop', 'partner', 'partnership', 'be a vendor', 'vendor account', 'i have a restaurant'],
text: ['Want to sell on Munch Express? Go to **Account \u2192 Sell on Munch Express** and create a vendor account. Our team reviews new restaurants, then you can add your menu and start receiving orders.'],
btns: [['Become a vendor', 'vendor']] },
{ id: 'rider_signup', p: 2, kw: ['rider', 'become a rider', 'be a rider', 'dispatch rider', 'delivery job', 'delivery rider', 'bike job', 'work with you', 'work for you', 'job', 'earn money', 'join as rider', 'rider application', 'ride for', 'deliver for you', 'keke', 'motorcycle', 'okada', 'hiring', 'vacancy'],
text: ['To deliver with us, apply as a rider from **Account \u2192 Become a rider**. You\'ll need your details, NIN and a clear selfie. We review applications and reach out on WhatsApp within 24 hours.'],
btns: [['Become a rider', 'rider']] },
{ id: 'pickup', p: 2, kw: ['pickup', 'pick up', 'pick it up', 'collect', 'self pickup', 'come and take', 'i will come', 'come get', 'carry myself', 'no delivery', 'without delivery'],
text: ['Choose **Pickup** at checkout to collect your order from the restaurant yourself. There\'s no delivery fee. Find the restaurant\'s address with the **info (i)** button on its page.'] },
{ id: 'opening_hours', p: 2, kw: ['opening hours', 'opening time', 'closing time', 'what time do you open', 'when do you open', 'when do you close', 'close at', 'open at', 'working hours', 'business hours', 'open on sunday', 'open on weekends', 'hours', 'what time'],
text: ['Each restaurant sets its own opening hours, and closed restaurants can\'t take orders. Ask me "which restaurants are open", or type a restaurant\'s name to see its hours.'],
quick: ['Which restaurants are open?'] },
{ id: 'contact', p: 2, kw: ['contact', 'contact us', 'phone number', 'whatsapp', 'email address', 'your email', 'office address', 'your office', 'where are you located', 'reach you', 'how can i reach', 'customer care line'],
text: ['You can reach our team right here: tap **Talk to a human** and leave a message. Prefer WhatsApp? Chat with us there too.'],
btns: [['Talk to a human', 'human'], ['Chat on WhatsApp', 'wa']] },
{ id: 'human', p: 3, go: 'human', kw: ['human', 'agent', 'real person', 'real human', 'talk to someone', 'talk to a person', 'speak to someone', 'speak to a person', 'speak to agent', 'customer care', 'customer service', 'representative', 'support team', 'call me', 'call back', 'live chat', 'live agent', 'talk to you', 'talk to human', 'talk to an agent', 'ticket', 'raise a ticket', 'chat with someone', 'i need a person', 'operator', 'somebody', 'talk to a human'],
text: ['Sure! I\'ll hand you over to our team. Fill in the short form and we\'ll get back to you. \ud83d\ude4c'] },
{ id: 'about', p: 2, kw: ['what is munch', 'what is this app', 'about munch', 'about this app', 'tell me about munch', 'who owns', 'founder', 'who made', 'who built', 'who is the founder', 'munch express', 'about us'],
text: ['Munch Express is an online food ordering service for **Ijebu Ode, Sagamu and Ago Iwoye**. Order from local restaurants, pay by transfer and get your food delivered.'],
btns: [['About us', 'info', 'About'], ['Meet the founder', 'info', 'Founder']] },
{ id: 'app_install', p: 2, kw: ['install', 'add to home screen', 'home screen', 'download the app', 'download', 'app store', 'play store', 'is there an app', 'mobile app', 'android app', 'ios app', 'iphone app', 'apk', 'pwa'],
text: ['You can install Munch Express like an app:\n\u2022 **iPhone:** open it in Safari, tap **Share \u2192 Add to Home Screen**\n\u2022 **Android:** tap the browser menu **\u22ee \u2192 Install app / Add to Home screen**'] },
{ id: 'promo', p: 2, kw: ['discount', 'promo', 'promo code', 'coupon', 'voucher', 'free delivery', 'offer', 'offers', 'deal', 'deals', 'cashback', 'sale', 'gift card', 'referral', 'bonus', 'welcome offer', 'first order', 'sign up offer', '15 percent', '15%'],
fn: function () {
var cap = '\u20a6' + String(cbOfferCap()).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
if (cbIsMember()) {
return { text: 'Your welcome offer (**free delivery + ' + cbOfferPct() + '% off** your first order, on up to ' + cap + ' of food) is applied automatically at checkout while it\'s unused. \ud83c\udf81', btns: [['Browse restaurants', 'home']] };
}
return { text: '\ud83c\udf81 **Sign up and get free delivery + ' + cbOfferPct() + '% off your first order.** The ' + cbOfferPct() + '% applies to up to ' + cap + ' of food. It\'s applied automatically at checkout once you have an account.',
btns: [['Claim my offer', 'signup'], ['Log in', 'login']] };
} },
{ id: 'privacy', p: 2, esc: true, kw: ['privacy', 'terms', 'terms and conditions', 'policy', 'my data', 'personal data', 'data protection', 'delete my account', 'delete account', 'gdpr'],
text: ['You can read how we handle your information in our Terms and Privacy Policy. To delete your account or data, tap **Talk to a human**.'],
btns: [['Terms', 'info', 'Terms'], ['Privacy', 'info', 'Privacy']] },
{ id: 'cart', p: 2, kw: ['my cart', 'cart', 'whats in my cart', 'basket', 'view cart', 'open cart', 'items in cart', 'clear cart', 'empty cart', 'checkout'],
fn: cbCartReply },
{ id: 'abuse', p: 1, kw: ['stupid', 'idiot', 'useless', 'fool', 'nonsense', 'rubbish', 'shut up', 'dumb', 'trash'],
text: ['I\'m here to help, so let\'s keep it friendly. \ud83d\ude42 Tell me what you need, or tap **Talk to a human** if you\'d like to speak to our team.'],
btns: [['Talk to a human', 'human']] }
];

var CB_FALLBACK = [
'Hmm, I didn\'t quite get that. \ud83e\udd14 Try asking in a different way, or pick one of these:',
'Sorry, I\'m not sure about that one. Here are things I can help with:'
];

/* build the keyword index once */
var CB_INDEX = null;
function cbBuild() {
CB_INDEX = CB_INTENTS.map(function (it) {
return {
it: it,
kws: it.kw.map(function (k) {
var words = cbNorm(k).trim().split(' ');
return { phrase: words.length > 1, words: words, norm: ' ' + words.join(' ') + ' ' };
})
};
});
}

function cbScoreIntent(entry, norm, toks) {
var total = 0, it = entry.it;
if (it.exact) {
var whole = norm.trim();
for (var e = 0; e < entry.kws.length; e++) { if (entry.kws[e].norm.trim() === whole) return 3; }
return 0;
}
entry.kws.forEach(function (k) {
var best = 0, i, j;
if (!k.phrase) {
for (i = 0; i < toks.length; i++) { var m = cbWord(toks[i], k.words[0]); if (m > best) best = m; }
total += 2 * best;
} else if (norm.indexOf(k.norm) !== -1) {
total += 2 + k.words.length;
} else {
var all = true, minM = 1, long = false;
for (j = 0; j < k.words.length; j++) {
var bw = 0;
for (i = 0; i < toks.length; i++) { var mm = cbWord(toks[i], k.words[j]); if (mm > bw) bw = mm; }
if (bw < 0.7) { all = false; break; }
if (bw < minM) minM = bw;
if (k.words[j].length >= 5) long = true;
}
if (all && long && k.words.length >= 2) total += (2 + k.words.length) * 0.8 * minM;
}
});
return total * (it.w || 1);
}

/* the brain: text in -> { text, btns, quick, go, intent } out */
function cbRespond(input) {
if (!CB_INDEX) cbBuild();
var norm = cbNorm(input);
var toks = norm.trim().split(' ').filter(Boolean);
if (!toks.length) return { text: 'Type your question and I\'ll do my best to help. \ud83d\ude0a', quick: CB_Q, intent: 'empty' };

var rest = cbFindRestaurant(norm, toks);
var best = null, bestScore = 0;
CB_INDEX.forEach(function (entry) {
var s = cbScoreIntent(entry, norm, toks);
if (s > bestScore + 0.25 || (Math.abs(s - bestScore) <= 0.25 && best && (entry.it.p || 1) > (best.it.p || 1))) {
if (s >= bestScore - 0.25) { best = entry; bestScore = Math.max(s, bestScore); }
}
});
var food = cbFoodSearch(toks);
if (food && food.score > bestScore && !rest) { best = { it: { id: 'food', p: 2 } }; bestScore = food.score; }

/* a restaurant name in the message: show its card for these topics, or when nothing else matched */
var restTopics = { delivery_fee: 1, delivery_time: 1, opening_hours: 1, restaurants_open: 1, restaurant_closed: 1, food: 1 };
if (rest && (!best || bestScore < 2 || restTopics[best.it.id])) {
var card = cbRestaurantCard(rest);
card.intent = 'restaurant';
card.quick = ['Delivery fee', 'How do I order?'];
return card;
}

if (!best || bestScore < 2) {
CB_BOT.fails++;
var r = { text: cbPick(CB_FALLBACK), quick: CB_Q, intent: 'fallback', btns: [] };
if (CB_BOT.fails >= 2) {
r.text = 'I\'m still not sure what you need. \ud83d\ude4f Let me connect you with our team, they can help properly.';
r.btns = [['Talk to a human', 'human']];
r.quick = [];
}
return r;
}
CB_BOT.fails = 0;

var it = best.it, out;
if (it.id === 'food') {
out = cbFoodReply(food) || { text: 'I couldn\'t find that on the menus right now. Try another dish name, or browse the restaurants.', btns: [['Browse restaurants', 'home']] };
} else if (it.fn) {
out = it.fn();
} else {
out = { text: Array.isArray(it.text) ? cbPick(it.text) : it.text, btns: (it.btns || []).slice(), quick: it.quick };
}
out.btns = out.btns || [];
if (it.esc) out.btns.push(['Talk to a human', 'human']);
if (it.go) out.go = it.go;
out.intent = it.id;
return out;
}

/* ––––– the chat window (lives inside the existing support modal) ––––– */
var CB_CSS = [
'.cb-hide{display:none !important}',
'#cb-wrap{display:flex;flex-direction:column;gap:10px}',
'.cb-msgs{max-height:44vh;min-height:170px;overflow-y:auto;padding:4px 2px;display:flex;flex-direction:column;gap:8px;-webkit-overflow-scrolling:touch}',
'.cb-m{max-width:88%;padding:10px 13px;border-radius:16px;font-size:14px;line-height:1.45;word-wrap:break-word;animation:cbIn .25s both}',
'.cb-m.bot{background:#fff;border:1px solid #ECE8E2;color:#1F2933;border-bottom-left-radius:5px;align-self:flex-start;box-shadow:0 2px 8px rgba(43,47,51,.05)}',
'.cb-m.me{background:#F97316;color:#fff;border-bottom-right-radius:5px;align-self:flex-end}',
'.cb-btns{display:flex;flex-wrap:wrap;gap:6px;margin-top:9px}',
'.cb-btn{padding:8px 12px;border-radius:999px;background:#E5F0ED;color:#2F6B62;font-weight:800;font-size:12.5px;border:1px solid #CFE3DE}',
'.cb-btn.hum{background:#FFF1E6;color:#C2410C;border-color:#F8D3B5}',
'.cb-quick{display:flex;gap:6px;overflow-x:auto;padding:2px 0 4px;scrollbar-width:none}',
'.cb-quick::-webkit-scrollbar{display:none}',
'.cb-chip{flex:none;padding:8px 13px;border-radius:999px;background:#fff;border:1.5px solid #ECE8E2;font-weight:700;font-size:13px;color:#2F6B62;white-space:nowrap}',
'.cb-row{display:flex;gap:8px}',
'.cb-row input{flex:1;min-width:0;padding:12px 14px;border:1.5px solid #ECE8E2;border-radius:999px;font-size:16px;background:#fff;color:#1F2933}',
'.cb-row input:focus{outline:none;border-color:#2F6B62;box-shadow:0 0 0 3px rgba(47,107,98,.12)}',
'.cb-send{width:46px;height:46px;flex:none;border-radius:50%;background:#F97316;color:#fff;font-size:18px;font-weight:900;display:grid;place-items:center}',
'.cb-dots{display:inline-flex;gap:4px;padding:2px 0}',
'.cb-dots i{width:7px;height:7px;border-radius:50%;background:#9CA3AF;animation:cbDot 1s infinite}',
'.cb-dots i:nth-child(2){animation-delay:.15s}.cb-dots i:nth-child(3){animation-delay:.3s}',
'.cb-back{display:inline-block;margin-bottom:12px;padding:8px 14px;border-radius:999px;background:#fff;border:1.5px solid #ECE8E2;color:#2F6B62;font-weight:800;font-size:13px}',
'.cb-note{font-size:12.5px;color:#6B7280;margin:0 0 12px}',
'@keyframes cbIn{from{opacity:0;transform:translateY(6px)}to{opacity:1;transform:none}}',
'@keyframes cbDot{0%,60%,100%{transform:translateY(0);opacity:.5}30%{transform:translateY(-4px);opacity:1}}'
].join('\n');

function cbStyles() {
if (document.getElementById('cb-style')) return;
var s = document.createElement('style');
s.id = 'cb-style';
s.textContent = CB_CSS;
document.head.appendChild(s);
}

function cbEls() {
var ov = document.getElementById('support-overlay');
if (!ov) return null;
return { ov: ov, body: ov.querySelector('.overlay-body'), form: document.getElementById('support-form'), wrap: document.getElementById('cb-wrap') };
}

function cbMount() {
var E = cbEls();
if (!E || !E.body || !E.form) return false;
cbStyles();
if (!E.wrap) {
var w = document.createElement('div');
w.id = 'cb-wrap';
w.innerHTML =
'<div class="cb-msgs" id="cb-msgs" aria-live="polite"></div>' +
'<div class="cb-quick" id="cb-quick"></div>' +
'<div class="cb-row"><input id="cb-input" type="text" placeholder="Type your question\u2026" autocomplete="off" enterkeyhint="send" maxlength="300">' +
'<button type="button" class="cb-send" id="cb-send" aria-label="Send">\u27a4</button></div>';
E.body.insertBefore(w, E.body.firstChild);
w.addEventListener('click', function (ev) {
var t = ev.target;
while (t && t !== w && !(t.getAttribute && (t.getAttribute('data-act') || t.getAttribute('data-q') || t.id === 'cb-send'))) t = t.parentNode;
if (!t || t === w) return;
if (t.id === 'cb-send') { cbSendFromInput(); return; }
if (t.getAttribute('data-q')) { cbUserSays(t.getAttribute('data-q')); return; }
cbAct(t.getAttribute('data-act'), t.getAttribute('data-arg'));
});
w.querySelector('#cb-input').addEventListener('keydown', function (ev) {
if (ev.key === 'Enter' || ev.keyCode === 13) { ev.preventDefault(); cbSendFromInput(); }
});
E.wrap = w;
}
if (!document.getElementById('cb-back')) {
var b = document.createElement('button');
b.type = 'button';
b.id = 'cb-back';
b.className = 'cb-back cb-hide';
b.textContent = '\u2190 Back to chat';
b.onclick = cbShowChat;
var note = document.createElement('p');
note.id = 'cb-note';
note.className = 'cb-note cb-hide';
note.textContent = 'Tell us what happened and we\'ll reply as soon as we can. Include your order code if you have one.';
E.body.insertBefore(note, E.form);
E.body.insertBefore(b, note);
}
return true;
}

function cbShowChat() {
var E = cbEls();
if (!E || !E.body) return;
Array.prototype.forEach.call(E.body.children, function (c) {
if (c.tagName === 'P' && c.id !== 'cb-note') c.classList.add('cb-hide');
});
if (E.form) E.form.classList.add('cb-hide');
if (E.wrap) E.wrap.classList.remove('cb-hide');
var b = document.getElementById('cb-back'), n = document.getElementById('cb-note');
if (b) b.classList.add('cb-hide');
if (n) n.classList.add('cb-hide');
var h = E.ov.querySelector('.panel-head h2');
if (h) h.textContent = 'Munch Assistant';
}

function cbHuman() {
var E = cbEls();
if (!E || !E.form) return;
if (E.wrap) E.wrap.classList.add('cb-hide');
E.form.classList.remove('cb-hide');
var b = document.getElementById('cb-back'), n = document.getElementById('cb-note');
if (b) b.classList.remove('cb-hide');
if (n) n.classList.remove('cb-hide');
var h = E.ov.querySelector('.panel-head h2');
if (h) h.textContent = 'Talk to our team';

var name = document.getElementById('sup-name'), phone = document.getElementById('sup-phone'), msg = document.getElementById('sup-msg');
try {
var c = window._cust;
if (c && c.kind === 'customer' && c.profile) {
if (name && !name.value) name.value = c.profile.full_name || '';
if (phone && !phone.value) phone.value = c.profile.phone || '';
}
} catch (e) {}
if (msg && !msg.value) {
var said = CB_BOT.msgs.filter(function (m) { return m.who === 'me'; }).slice(-3).map(function (m) { return m.text; });
if (said.length) msg.value = ('[Sent from chat] ' + said.join(' | ')).slice(0, 400) + '\n\n';
}
if (msg) { try { msg.focus(); } catch (e2) {} }
}

function cbClose() { if (typeof closeSupport === 'function') closeSupport(); }

var CB_ACT = {
human: function () { cbHuman(); },
cart: function () { cbClose(); if (typeof openCart === 'function') openCart(); },
orders: function () { cbClose(); if (typeof openOrdersTab === 'function') openOrdersTab(); else if (typeof openTrackOrder === 'function') openTrackOrder(); },
track: function () { cbClose(); if (typeof openTrackOrder === 'function') openTrackOrder(); },
home: function () { cbClose(); if (typeof openHome === 'function') openHome(); },
restaurant: function (id) { cbClose(); if (typeof openRestaurantPage === 'function') openRestaurantPage(id); },
city: function () { cbClose(); if (typeof openCityPicker === 'function') openCityPicker(); },
account: function () { cbClose(); if (typeof openAccount === 'function') openAccount(); else if (typeof openHome === 'function') openHome(); },
signup: function () { cbClose(); if (typeof openCustAuth === 'function') openCustAuth('signup'); },
login: function () { cbClose(); if (typeof openCustAuth === 'function') openCustAuth('login'); },
forgot: function () { cbClose(); if (typeof openForgotPassword === 'function') openForgotPassword(); },
vendor: function () { cbClose(); if (typeof openVendorRegister === 'function') openVendorRegister(); },
vendorlogin: function () { cbClose(); if (typeof openVendorLogin === 'function') openVendorLogin(); },
rider: function () { cbClose(); if (typeof showScreen === 'function') showScreen('rider-signup'); },
wa: function () { window.open(CB_WA, '_blank'); },
info: function (what) { cbClose(); if (typeof showInfo === 'function') showInfo(what); },
say: function (q) { cbUserSays(q); }
};
function cbAct(act, arg) {
try { if (CB_ACT[act]) CB_ACT[act](arg); } catch (e) { console.warn('[chatbot] action failed', act, e); }
}

function cbScroll() {
var m = document.getElementById('cb-msgs');
if (m) m.scrollTop = m.scrollHeight;
}

function cbBubble(m) {
var d = document.createElement('div');
d.className = 'cb-m ' + m.who;
d.innerHTML = cbFmt(m.text);
if (m.btns && m.btns.length) {
var row = document.createElement('div');
row.className = 'cb-btns';
m.btns.forEach(function (b) {
var x = document.createElement('button');
x.type = 'button';
x.className = 'cb-btn' + (b[1] === 'human' ? ' hum' : '');
x.setAttribute('data-act', b[1]);
if (b[2] != null) x.setAttribute('data-arg', b[2]);
x.textContent = b[0];
row.appendChild(x);
});
d.appendChild(row);
}
return d;
}

function cbRender(quick) {
var box = document.getElementById('cb-msgs');
if (!box) return;
box.innerHTML = '';
CB_BOT.msgs.forEach(function (m) { box.appendChild(cbBubble(m)); });
var q = document.getElementById('cb-quick');
if (q) {
q.innerHTML = '';
(quick || CB_BOT.quick || []).forEach(function (t) {
var c = document.createElement('button');
c.type = 'button';
c.className = 'cb-chip';
c.setAttribute('data-q', t);
c.textContent = t;
q.appendChild(c);
});
}
cbScroll();
}

function cbBotSays(r) {
var box = document.getElementById('cb-msgs');
CB_BOT.busy = true;
var typing = null;
if (box) {
typing = document.createElement('div');
typing.className = 'cb-m bot';
typing.innerHTML = '<span class="cb-dots"><i></i><i></i><i></i></span>';
box.appendChild(typing);
cbScroll();
}
var delay = Math.min(900, 380 + String(r.text || '').length * 3);
setTimeout(function () {
CB_BOT.msgs.push({ who: 'bot', text: r.text, btns: r.btns || [] });
CB_BOT.quick = r.quick || [];
CB_BOT.busy = false;
cbRender(CB_BOT.quick);
if (r.go === 'human') setTimeout(cbHuman, 700);
}, delay);
}

function cbUserSays(text) {
text = String(text || '').trim();
if (!text || CB_BOT.busy) return;
CB_BOT.msgs.push({ who: 'me', text: text });
CB_BOT.quick = [];
cbRender([]);
var reply;
try { reply = cbRespond(text); }
catch (e) { reply = { text: 'Something went wrong on my side. Please tap **Talk to a human** and our team will help.', btns: [['Talk to a human', 'human']] }; }
cbBotSays(reply);
}

function cbSendFromInput() {
var i = document.getElementById('cb-input');
if (!i) return;
var v = i.value;
i.value = '';
cbUserSays(v);
}

function cbOpenSupportChat() {
if (!cbMount()) return;
cbShowChat();
if (!CB_BOT.greeted) {
CB_BOT.greeted = true;
CB_BOT.msgs.push({ who: 'bot', text: cbGreeting() + ' I\'m the Munch Express assistant. I can help with ordering, delivery, payments, tracking and more. What do you need?', btns: [] });
CB_BOT.quick = CB_Q;
}
cbRender(CB_BOT.quick);
var i = document.getElementById('cb-input');
if (i) setTimeout(function () { try { i.focus(); } catch (e) {} }, 350);
}

/* take over openSupport() without touching app-support.js */
function cbInstall() {
var orig = window.openSupport;
window.openSupport = function () {
if (typeof orig === 'function') orig.apply(this, arguments);
else {
var ov = document.getElementById('support-overlay');
if (ov) ov.classList.add('open');
document.body.style.overflow = 'hidden';
}
cbOpenSupportChat();
};
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', cbInstall);
else cbInstall();