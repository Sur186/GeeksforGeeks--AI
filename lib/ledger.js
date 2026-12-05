var dates = require('./dates');

function round2(n) {
  return Math.round((Number(n) + 1e-9) * 100) / 100;
}

function findCustomer(db, id) {
  if (!id || !db.customers) return null;
  for (var i = 0; i < db.customers.length; i++) {
    if (db.customers[i].id == id) return db.customers[i];
  }
  return null;
}

exports.findCustomer = findCustomer;

exports.listCustomers = function (db) {
  return (db.customers || []).map(function (c) {
    return {
      id: c.id,
      name: c.name,
      phone: c.phone,
      type: c.type || 'Retail',
      gstin: c.gstin || '',
      creditLimit: c.creditLimit || 5000,
      openingBalance: c.openingBalance || 0,
      totalBilled: c.totalBilled || 0,
      totalSettled: c.totalSettled || 0,
      balance: round2((c.openingBalance || 0) + (c.totalBilled || 0) - (c.totalSettled || 0))
    };
  });
};

// Called when an order is placed with paymentMode === 'khata'
exports.chargeOrderToKhata = function (db, customerId, orderTotal) {
  var c = findCustomer(db, customerId);
  if (!c) return { ok: false, error: 'Customer account not found for Khata billing' };

  var currentBalance = round2((c.openingBalance || 0) + (c.totalBilled || 0) - (c.totalSettled || 0));
  var projected = round2(currentBalance + Number(orderTotal));

  if (c.creditLimit && projected > c.creditLimit) {
    return {
      ok: false,
      error: 'Khata credit limit exceeded for ' + c.name + ' (Limit: ₹' + c.creditLimit + ', Projected: ₹' + projected.toFixed(2) + ')'
    };
  }

  c.totalBilled = round2((c.totalBilled || 0) + Number(orderTotal));
  c.balance = round2((c.openingBalance || 0) + c.totalBilled - (c.totalSettled || 0));
  return { ok: true, customer: c };
};

exports.reverseOrderDebit = function (db, customerId, orderTotal) {
  var c = findCustomer(db, customerId);
  if (!c) return;
  c.totalBilled = Math.max(0, round2((c.totalBilled || 0) - Number(orderTotal)));
  c.balance = round2((c.openingBalance || 0) + c.totalBilled - (c.totalSettled || 0));
};

// Records a customer payment settling their outstanding Khata balance
exports.recordSettlement = function (db, customerId, amount, mode, note) {
  var c = findCustomer(db, customerId);
  if (!c) return { ok: false, error: 'Customer not found' };

  function toPaise(value) {
    if (typeof value !== 'number' && typeof value !== 'string') return NaN;
    var parts = /^([+-]?)(\d*)(?:\.(\d*))?(?:e([+-]?\d+))?$/i.exec(String(value).trim());
    if (!parts || (!parts[2] && !parts[3])) return NaN;

    // Shift the decimal point before converting to Number so text cannot hide sub-paise digits.
    var fraction = parts[3] || '';
    var digits = parts[2] + fraction;
    var significant = digits.replace(/0+$/, '');
    if (!significant) return 0;
    var shift = Number(parts[4] || 0) + 2 - fraction.length + (digits.length - significant.length);
    if (shift < 0) return NaN;
    var paise = Number(parts[1] + significant + 'e' + shift);
    return Number.isSafeInteger(paise) ? paise : NaN;
  }

  function canStore(paise) {
    return Number.isSafeInteger(paise) && toPaise(paise / 100) === paise;
  }

  var payment = toPaise(amount);
  if (!canStore(payment) || payment <= 0) {
    return { ok: false, error: 'Settlement amount must be positive and representable in whole paise' };
  }

  var settled = toPaise(c.totalSettled ?? 0) + payment;
  var billed = toPaise(c.openingBalance ?? 0) + toPaise(c.totalBilled ?? 0);
  var balance = billed - settled;
  if (!Number.isSafeInteger(billed) || !canStore(settled) || !canStore(balance)) {
    return { ok: false, error: 'Customer totals cannot be represented safely in paise' };
  }

  c.totalSettled = settled / 100;
  c.balance = balance / 100;

  var entry = {
    id: db.nextSettlementId++,
    customerId: c.id,
    customerName: c.name,
    date: dates.today(),
    amount: payment / 100,
    mode: mode || 'upi',
    note: note || 'Khata settlement'
  };

  if (!db.settlements) db.settlements = [];
  db.settlements.unshift(entry);

  return {
    ok: true,
    settlement: entry,
    customer: c
  };
};
