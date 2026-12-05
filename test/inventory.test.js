var test = require('node:test');
var assert = require('node:assert/strict');
var inventory = require('../lib/inventory');
var orders = require('../lib/orders');

function product(stock = 4, reserved = 3) {
  return { id: 1, sku: 'TEST-1', name: 'Fixture', hsn: '0904', price: 10, stock, reserved };
}

function line(p, qty) {
  return { id: p.id, sku: p.sku, name: p.name, hsn: p.hsn, price: p.price, qty };
}

function pending() {
  var p = product(5, 2);
  return {
    products: [p],
    orders: [{ id: 10, status: 'pending', items: [line(p, 2)], paymentMode: 'khata',
      customerId: 1, total: 20 }],
    customers: [{ id: 1, openingBalance: 5, totalBilled: 30, totalSettled: 0, balance: 35 }]
  };
}

function stock(p) {
  return [p.stock, p.reserved];
}

test('exact sellable quantity is accepted', () => {
  for (var p of [product(1, 0), product(4, 3)]) {
    assert.equal(inventory.getSellableStock(p), 1);
    assert.equal(inventory.check([p], [line(p, 1)]).ok, true);
  }
});

test('CURRENT BEHAVIOUR: two units exceed one sellable unit', () => {
  var p = product();
  assert.equal(inventory.check([p], [line(p, 2)]).ok, false);
  assert.deepEqual(stock(p), [4, 3]);
});

test('zero quantity fails the stock check', () => {
  var p = product();
  assert.equal(inventory.check([p], [line(p, 0)]).ok, false);
  assert.deepEqual(stock(p), [4, 3]);
});

test('pending cancellation returns purchased units to physical stock', () => {
  var db = pending();
  var p = db.products[0];
  assert.deepEqual(stock(p), [5, 2]);
  inventory.reserve(db.products, db.orders[0].items);
  assert.deepEqual(stock(p), [3, 2]);
  assert.equal(orders.cancel(db, 10).ok, true);
  assert.deepEqual(stock(p), [5, 2]);
  assert.equal(db.customers[0].balance, 15);
});

test('CURRENT BEHAVIOUR: a second cancellation changes nothing', () => {
  var db = pending();
  inventory.reserve(db.products, db.orders[0].items);
  assert.equal(orders.cancel(db, 10).ok, true);
  var afterFirst = structuredClone(db);
  assert.equal(orders.cancel(db, 10).ok, false);
  assert.deepEqual(db, afterFirst);
});

test('exact purchase consumes only sellable units', () => {
  var p = product();
  var items = [line(p, 1)];
  assert.equal(inventory.check([p], items).ok, true);
  inventory.reserve([p], items);
  assert.deepEqual(stock(p), [3, 3]);
  assert.equal(inventory.check([p], items).ok, false);
});

test('invalid or overdrawn carts cannot partially deduct stock', () => {
  for (var qty of [0, -1, 1.5, NaN, Infinity, 3]) {
    var p = product(4, 1);
    var items = [line(p, 1), line(p, qty)];
    assert.equal(inventory.check([p], items).ok, false);
    inventory.reserve([p], items);
    assert.deepEqual(stock(p), [4, 1]);
  }
});

test('cancelling a pending Khata sale restores stock and reverses the debit once', () => {
  var db = pending();
  inventory.reserve(db.products, db.orders[0].items);
  assert.equal(orders.cancel(db, 10).ok, true);
  assert.deepEqual(stock(db.products[0]), [5, 2]);
  assert.equal(db.customers[0].totalBilled, 10);
  assert.equal(db.customers[0].balance, 15);
  var afterFirst = structuredClone(db);
  assert.equal(orders.cancel(db, 10).ok, false);
  assert.deepEqual(db, afterFirst);
});

test('a malformed pending order cannot be partially restocked or reversed', () => {
  var db = pending();
  db.orders[0].items.push(line(db.products[0], -1));
  var before = structuredClone(db);
  assert.equal(orders.cancel(db, 10).ok, false);
  assert.deepEqual(db, before);
});

test('completed sale cancellation preserves its existing Khata reversal without pending restock', () => {
  var db = pending();
  db.orders[0].status = 'completed';
  inventory.reserve(db.products, db.orders[0].items);
  assert.equal(orders.cancel(db, 10).ok, true);
  assert.deepEqual(stock(db.products[0]), [3, 2]);
  assert.equal(db.customers[0].balance, 15);
});

function expectCancellationRejected(db) {
  var before = structuredClone(db);
  var result = orders.cancel(db, 10);
  assert.equal(result.ok, false);
  assert.equal(typeof result.error, 'string');
  assert.deepEqual(db, before);
}

test('Khata cancellation requires the original customer account', () => {
  for (var id of [999, null, true, [1]]) {
    var db = pending();
    db.orders[0].customerId = id;
    expectCancellationRejected(db);
  }
});

test('invalid order totals leave stock, order and Khata untouched', () => {
  for (var total of ['bad', undefined, null, -1, Infinity, NaN, 0.001, '20.00000000000000001', 31]) {
    var db = pending();
    db.orders[0].total = total;
    expectCancellationRejected(db);
  }
});

test('unrepresentable Khata inputs and results cannot partially cancel an order', () => {
  for (var fields of [
    { totalBilled: Infinity }, { totalSettled: NaN }, { openingBalance: 1e308 },
    { openingBalance: 90071992547409, totalBilled: 50 },
    { openingBalance: 80000000000000, totalBilled: 20.01 }
  ]) {
    var db = pending();
    Object.assign(db.customers[0], fields);
    expectCancellationRejected(db);
  }
});

test('fractional rupee debits reverse exactly once in whole paise', () => {
  var db = pending();
  db.orders[0].total = 0.10;
  Object.assign(db.customers[0], { totalBilled: 0.30, totalSettled: 0.05, balance: 5.25 });
  inventory.reserve(db.products, db.orders[0].items);
  assert.equal(orders.cancel(db, 10).ok, true);
  assert.equal(db.customers[0].totalBilled, 0.20);
  assert.equal(db.customers[0].balance, 5.15);
  assert.deepEqual(stock(db.products[0]), [5, 2]);
  expectCancellationRejected(db);
});

test('malformed product IDs cannot resolve or mutate any line of a cart or cancellation', () => {
  for (var id of [true, false, [1], [], {}, null, '', '  ']) {
    var db = pending();
    db.products.push({ ...db.products[0], id: 0 });
    db.orders[0].items.push({ ...line(db.products[0], 1), id });
    var before = structuredClone(db);
    assert.equal(inventory.find(db.products, id), null);
    assert.equal(inventory.check(db.products, db.orders[0].items).ok, false);
    assert.equal(inventory.reserve(db.products, db.orders[0].items).ok, false);
    assert.deepEqual(db, before);
    expectCancellationRejected(db);
  }
});

test('numeric and string product IDs keep their stock limits across duplicate lines', () => {
  for (var id of [1, '1', 'SKU-A']) {
    var p = { ...product(), id };
    var item = { ...line(p, 1), id: String(id) };
    assert.equal(inventory.find([p], item.id), p);
    assert.equal(inventory.reserve([p], [line(p, 1), item]).ok, false);
    assert.deepEqual(stock(p), [4, 3]);
    assert.equal(inventory.reserve([p], [item]).ok, true);
    assert.deepEqual(stock(p), [3, 3]);
  }
});
