var dates = require('./dates');
var inventory = require('./inventory');
var ledger = require('./ledger');

exports.add = function (db, orderData) {
  var order = {
    id: db.nextOrderId++,
    date: orderData.date || dates.today(),
    customer: orderData.customer || 'Walk-in',
    customerId: orderData.customerId || null,
    paymentMode: orderData.paymentMode || 'cash',
    status: orderData.status || 'completed',
    items: orderData.items || [],
    coupon: orderData.coupon || '',
    subtotal: orderData.subtotal,
    discount: orderData.discount,
    tax: orderData.tax,
    total: orderData.total
  };

  db.orders.push(order);
  return order;
};

exports.get = function (db, id) {
  for (var i = 0; i < db.orders.length; i++) {
    if (db.orders[i].id == id) return db.orders[i];
  }
  return null;
};

// Added Aug 2021 (Rohit): cancel an order and release its inventory
exports.cancel = function (db, id, reason) {
  var order = exports.get(db, id);
  if (!order) return { ok: false, error: 'Order not found' };
  if (order.status === 'cancelled') {
    return { ok: false, error: 'Order #' + order.id + ' is already cancelled' };
  }

  // Parse persisted decimal amounts before arithmetic so sub-paise text cannot round up.
  function toPaise(value) {
    if (typeof value !== 'number' && typeof value !== 'string') return NaN;
    var match = /^([+-]?)(\d+)(?:\.(\d{0,2})0*)?$/.exec(String(value).trim());
    if (!match) return NaN;
    var paise = Number(match[1] + match[2] + (match[3] || '').padEnd(2, '0'));
    return Number.isSafeInteger(paise) ? paise : NaN;
  }

  function canStore(paise) {
    return Number.isSafeInteger(paise) && toPaise(paise / 100) === paise;
  }

  var customer, billedAfter, balanceAfter;
  if (order.paymentMode === 'khata') {
    var customerId = order.customerId;
    if (Number.isFinite(customerId) || (typeof customerId === 'string' && customerId.trim())) {
      customer = ledger.findCustomer(db, customerId);
    }
    if (!customer) return { ok: false, error: 'Khata customer not found' };

    var debit = toPaise(order.total);
    var billed = toPaise(customer.totalBilled);
    var opening = toPaise(customer.openingBalance === undefined ? 0 : customer.openingBalance);
    var settled = toPaise(customer.totalSettled === undefined ? 0 : customer.totalSettled);
    billedAfter = billed - debit;
    var grossAfter = opening + billedAfter;
    balanceAfter = grossAfter - settled;
    if (!canStore(debit) || debit < 0 || !canStore(opening) || !canStore(billed) ||
        !canStore(settled) || settled < 0 || billedAfter < 0 ||
        !canStore(billedAfter) || !Number.isSafeInteger(grossAfter) || !canStore(balanceAfter)) {
      return { ok: false, error: 'Khata debit cannot be reversed safely' };
    }
  }

  if (order.status === 'pending') {
    var released = inventory.release(db.products, order.items);
    if (!released.ok) return { ok: false, error: released.msg };
  }
  order.status = 'cancelled';
  order.cancelledAt = dates.today();
  order.cancelReason = reason || 'Cancelled by operator';

  if (customer) {
    customer.totalBilled = billedAfter / 100;
    customer.balance = balanceAfter / 100;
  }

  return { ok: true, order: order };
};

// Lists orders with optional search, status, and date range filters (newest first)
exports.list = function (db, filters) {
  var opts = filters || {};
  var list = db.orders.slice();

  function chronologicalKey(date) {
    return dates.normalizeDateKey(date).split('/').reverse().join('-');
  }

  if (opts.status && opts.status !== 'all') {
    list = list.filter(function (o) {
      return (o.status || 'completed') === opts.status;
    });
  }

  if (opts.search) {
    var q = String(opts.search).toLowerCase().trim();
    list = list.filter(function (o) {
      var idMatch = String(o.id).indexOf(q) !== -1;
      var custMatch = String(o.customer || 'Walk-in').toLowerCase().indexOf(q) !== -1;
      var couponMatch = String(o.coupon || '').toLowerCase().indexOf(q) !== -1;
      return idMatch || custMatch || couponMatch;
    });
  }

  if (opts.from) {
    var fromKey = chronologicalKey(opts.from);
    list = list.filter(function (o) {
      return chronologicalKey(o.date) >= fromKey;
    });
  }

  if (opts.to) {
    var toKey = chronologicalKey(opts.to);
    list = list.filter(function (o) {
      return chronologicalKey(o.date) <= toKey;
    });
  }

  // newest first
  return list.sort(function (a, b) {
    return chronologicalKey(b.date).localeCompare(chronologicalKey(a.date));
  });
};
