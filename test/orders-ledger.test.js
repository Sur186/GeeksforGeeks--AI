var test = require('node:test');
var assert = require('node:assert/strict');
var orders = require('../lib/orders');
var dates = require('../lib/dates');
var ledger = require('../lib/ledger');

var march = '15/03/2022';
var january = '30/01/2022';
var december = '28/12/2021';

function history(filters) {
  var db = { orders: [march, january, december].map(date => ({ date })) };
  return orders.list(db, filters).map(order => order.date);
}

function account() {
  return {
    customers: [{ id: 1, openingBalance: 0, totalBilled: 2432.01,
      totalSettled: 1200, balance: 1232.01 }],
    settlements: [],
    nextSettlementId: 501
  };
}

test('newest first orders dates across months and years', () => {
  assert.deepEqual(history(), [march, january, december]);
});

test('date-picker bounds include only dates within the requested range', () => {
  assert.deepEqual(history({ from: '2022-01-30' }), [march, january]);
  assert.deepEqual(history({ to: '2022-01-30' }), [january, december]);
  assert.deepEqual(history({ from: '2021-12-28', to: '2022-03-15' }), [march, january, december]);
});

test('normalizeDateKey returns trimmed day-first dates', () => {
  assert.equal(dates.normalizeDateKey(' 2022-03-15 '), march);
  assert.equal(dates.normalizeDateKey(march), march);
  assert.equal(dates.normalizeDateKey(''), '');
});

test('numeric settlement reduces the balance to 732.01', () => {
  var db = account();
  var result = ledger.recordSettlement(db, 1, 500);
  assert.equal(result.ok, true);
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.customer.balance, 732.01);
  assert.equal(db.settlements[0].amount, 500);
});

test('string settlement records the same payment as a number', () => {
  var db = account();
  var result = ledger.recordSettlement(db, 1, '500');
  assert.equal(result.ok, true);
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.customer.balance, 732.01);
  assert.equal(db.settlements[0].amount, 500);
});

test('zero and negative amounts leave the account unchanged', () => {
  for (var amount of [0, -500]) {
    var db = account();
    assert.equal(ledger.recordSettlement(db, 1, amount).ok, false);
    assert.deepEqual(db, account());
  }
});

test('nonnumeric text leaves the account unchanged', () => {
  var db = account();
  var result = ledger.recordSettlement(db, 1, 'invalid');
  assert.equal(result.ok, false);
  assert.deepEqual(db, account());
});

test('history includes both endpoints in chronological order', () => {
  assert.deepEqual(history({ from: '2022-01-30', to: '2022-03-15' }), [march, january]);
});

test('form payment keeps cumulative payments numeric', () => {
  var db = account();
  var result = ledger.recordSettlement(db, 1, '500');
  assert.equal(result.customer.balance, 732.01);
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.settlement.amount, 500);
});

test('invalid payment types and nonfinite amounts cannot change the ledger', () => {
  for (var amount of [true, [500], {}, null, ' ', '500x', 'Infinity', Infinity, NaN]) {
    var db = account();
    assert.equal(ledger.recordSettlement(db, 1, amount).ok, false);
    assert.deepEqual(db, account());
  }
});

function expectUnchanged(db, amount) {
  db.settlements.push({ id: 500, customerId: 1, amount: 10 });
  var before = structuredClone(db);
  var result = ledger.recordSettlement(db, 1, amount);
  assert.equal(result.ok, false);
  assert.equal(typeof result.error, 'string');
  assert.deepEqual(db, before);
}

test('large finite payments are rejected before any ledger mutation', () => {
  for (var amount of [1e308, Number.MAX_SAFE_INTEGER, '90071992547409.92']) {
    expectUnchanged(account(), amount);
  }
});

test('sub-paise amounts are rejected even when Number would hide the fraction', () => {
  for (var amount of [0.001, '0.001', '500.00000000000000001']) {
    expectUnchanged(account(), amount);
  }
});

test('unsafe cumulative totals and balances leave existing records intact', () => {
  var large = 90071992547409;
  var db = account();
  db.customers[0].totalSettled = large;
  expectUnchanged(db, 1);
  db = account();
  db.customers[0].openingBalance = -large;
  db.customers[0].totalBilled = 0;
  expectUnchanged(db, 1);
});

test('a paise lost when storing a rupee number is rejected', () => {
  var db = account();
  db.customers[0].totalSettled = 80000000000000;
  expectUnchanged(db, 0.01);
});

test('ten and twenty paise accumulate to exactly thirty paise', () => {
  var db = account();
  Object.assign(db.customers[0], { totalSettled: 0, totalBilled: 1, balance: 1 });
  assert.equal(ledger.recordSettlement(db, 1, '0.10').ok, true);
  var result = ledger.recordSettlement(db, 1, 0.20);
  assert.equal(result.ok, true);
  assert.equal(result.customer.totalSettled, 0.30);
  assert.equal(result.customer.balance, 0.70);
  assert.deepEqual(db.settlements.map(entry => entry.amount), [0.20, 0.10]);
});
