'use strict';
/* Munch Express — Supabase services: auth, images, realtime, orders, admin, riders. */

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

var SupaImages = {
  upload: function (blob, pathHint) {
    var ext = (blob.type && blob.type.indexOf('png') !== -1) ? 'png' : 'jpg';
    var path = (pathHint || 'img') + '_' + Date.now() + '_' +
               Math.random().toString(36).slice(2, 7) + '.' + ext;
    return sb.storage.from('jayes-images').upload(path, blob, {
      cacheControl: '3600', upsert: false,
      contentType: blob.type || 'image/jpeg'
    }).then(function (res) {
      if (res.error) throw res.error;
      var pub = sb.storage.from('jayes-images').getPublicUrl(path);
      return pub.data.publicUrl;
    });
  },
  uploadReceipt: function (blob) {
    var path = 'receipt_' + Date.now() + '_' + Math.random().toString(36).slice(2, 7) + '.jpg';
    return sb.storage.from('munch-receipts').upload(path, blob, {
      cacheControl: '3600', upsert: false,
      contentType: blob.type || 'image/jpeg'
    }).then(function (res) {
      if (res.error) throw res.error;
      return path;
    });
  },
  getReceiptUrl: function (path) {
    if (!path) return Promise.resolve(null);
    var clean = path;
    var marker = '/munch-receipts/';
    var idx = path.indexOf(marker);
    if (idx !== -1) clean = path.slice(idx + marker.length).split('?')[0];
    return sb.storage.from('munch-receipts').createSignedUrl(clean, 3600)
      .then(function (res) {
        if (res.error) throw res.error;
        return res.data ? res.data.signedUrl : null;
      })
      .catch(function (err) {
        console.warn('[Munch] Signed URL failed:', err);
        return null;
      });
  },
  remove: function (publicUrl) {
    if (!publicUrl || typeof publicUrl !== 'string') return Promise.resolve();
    var marker = '/jayes-images/';
    var idx = publicUrl.indexOf(marker);
    if (idx === -1) return Promise.resolve();
    var path = publicUrl.slice(idx + marker.length).split('?')[0];
    return sb.storage.from('jayes-images').remove([path]).catch(function () {});
  }
};

var SupaRealtime = {
  channel: null,
  ordersChannel: null,
  start: function (onChange) {
    if (SupaRealtime.channel) return;
    SupaRealtime.channel = sb.channel('munch-public-changes')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'restaurants' }, function () {
        SupaData.reloadRestaurants().then(onChange).catch(console.warn);
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'products' }, function () {
        SupaData.reloadProducts().then(onChange).catch(console.warn);
      })
      .subscribe(function (status) { console.log('[Munch realtime]', status); });
  },
  startOrders: function (restaurantId, onNewOrder) {
    if (SupaRealtime.ordersChannel) return;
    SupaRealtime.ordersChannel = sb.channel('munch-orders-' + restaurantId)
      .on('postgres_changes',
          { event: 'INSERT', schema: 'public', table: 'orders', filter: 'restaurant_id=eq.' + restaurantId },
          function (payload) {
            if (onNewOrder && payload && payload.new) onNewOrder(payload.new);
          })
      .subscribe(function (status) { console.log('[Munch orders realtime]', status); });
  },
  stopOrders: function () {
    if (SupaRealtime.ordersChannel) {
      sb.removeChannel(SupaRealtime.ordersChannel);
      SupaRealtime.ordersChannel = null;
    }
  },
  stop: function () {
    if (SupaRealtime.channel) { sb.removeChannel(SupaRealtime.channel); SupaRealtime.channel = null; }
    SupaRealtime.stopOrders();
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

var SupaAdmin = {
  listAllOrders: function () {
    return sb.from('orders').select('*').order('created_at', { ascending: false })
      .then(function (res) {
        if (res.error) throw res.error;
        return res.data || [];
      });
  },
  listAllRestaurants: function () {
    return sb.from('restaurants').select('*').order('created_at', { ascending: false })
      .then(function (res) {
        if (res.error) throw res.error;
        return res.data || [];
      });
  },
  listAllProducts: function () {
    return sb.from('products').select('restaurant_id')
      .then(function (res) {
        if (res.error) throw res.error;
        return res.data || [];
      });
  },
  approveRestaurant: function (id) {
    return sb.from('restaurants').update({ approved: true }).eq('id', id)
      .then(function (res) {
        if (res.error) throw res.error;
        return true;
      });
  },
  rejectRestaurant: function (id) {
    return sb.from('restaurants').delete().eq('id', id)
      .then(function (res) {
        if (res.error) throw res.error;
        return true;
      });
  }
};

var SupaRiders = {
  getMine: function () {
    return SupaAuth.getUser().then(function (user) {
      if (!user) return null;
      return sb.from('riders').select('*').eq('user_id', user.id).maybeSingle()
        .then(function (res) {
          if (res.error) throw res.error;
          return res.data || null;
        });
    });
  },
  listPending: function () {
    return sb.from('riders').select('*').eq('status', 'pending').order('created_at', { ascending: false })
      .then(function (res) {
        if (res.error) throw res.error;
        return res.data || [];
      });
  },
  listApproved: function () {
    return sb.from('riders').select('*').eq('status', 'approved').order('created_at', { ascending: false })
      .then(function (res) {
        if (res.error) throw res.error;
        return res.data || [];
      });
  },
  approve: function (id) {
    return sb.from('riders').update({
      status: 'approved',
      approved_at: new Date().toISOString()
    }).eq('id', id).select().single()
      .then(function (res) {
        if (res.error) throw res.error;
        return res.data;
      });
  },
  reject: function (id) {
    return sb.from('riders').delete().eq('id', id)
      .then(function (res) {
        if (res.error) throw res.error;
        return true;
      });
  }
};