'use strict';
/* Munch Express — Supabase: auth and orders. Small standalone file. */

var SupaAuth = {
  signUp: function (email, password, meta) {
    return sb.auth.signUp({
      email: email,
      password: password,
      options: { data: meta || {}, emailRedirectTo: 'https://munchxpress.com.ng' }
    }).then(function (res) {
      if (res.error) throw res.error;
      return res.data;
    });
  },
  signIn: function (email, password) {
    return sb.auth.signInWithPassword({ email: email, password: password })
      .then(function (res) {
        if (res.error) throw res.error;
        return res.data;
      });
  },
  signOut: function () { return sb.auth.signOut(); },
  getUser: function () {
    return sb.auth.getUser().then(function (res) {
      if (res.error || !res.data) return null;
      return res.data.user || null;
    });
  },
  onAuthChange: function (cb) {
    sb.auth.onAuthStateChange(function (event, session) { cb(event, session); });
  }
};

var SupaOrders = {
  create: function (order) {
    return sb.rpc('create_order', {
      p_restaurant_id: order.restaurantId,
      p_restaurant_name: order.restaurantName,
      p_customer_name: order.customerName,
      p_customer_phone: order.customerPhone,
      p_delivery_location: order.deliveryLocation || '',
      p_order_option: order.orderOption || 'Delivery',
      p_instructions: order.instructions || '',
      p_items: order.items,
      p_food_total: order.foodTotal,
      p_delivery_fee: order.deliveryFee,
      p_grand_total: order.grandTotal,
      p_receipt_url: order.receiptUrl || '',
      p_delivery_lat: order.deliveryLat || null,
      p_delivery_lng: order.deliveryLng || null,
      p_service_fee: order.serviceFee || 150
    }).then(function (res) {
      if (res.error) throw res.error;
      var row = res.data && res.data[0];
      if (!row) throw new Error('Could not create order');
      return row;
    });
  },
  listForRestaurant: function (restaurantId, limit) {
    var q = sb.from('orders').select('*').eq('restaurant_id', restaurantId)
      .order('created_at', { ascending: false });
    if (limit) q = q.limit(limit);
    return q.then(function (res) {
      if (res.error) throw res.error;
      return res.data || [];
    });
  },
  getById: function (id) {
    return sb.from('orders').select('*').eq('id', id).maybeSingle()
      .then(function (res) {
        if (res.error) throw res.error;
        return res.data || null;
      });
  },
  updateStatus: function (id, status) {
    var patch = { status: status };
    var now = new Date().toISOString();
    if (status === 'accepted')  patch.accepted_at  = now;
    if (status === 'ready')     patch.ready_at     = now;
    if (status === 'delivered') patch.delivered_at = now;
    return sb.from('orders').update(patch).eq('id', id).select().single()
      .then(function (res) {
        if (res.error) throw res.error;
        return res.data;
      });
  },
  track: function (code, phone) {
    return sb.rpc('track_order', { p_code: code, p_phone: phone })
      .then(function (res) {
        if (res.error) throw res.error;
        return res.data && res.data[0] ? res.data[0] : null;
      });
  }
};