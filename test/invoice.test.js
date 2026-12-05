var test = require('node:test');
var assert = require('node:assert').strict;
var invoice = require('../lib/invoice');
var pricing = require('../lib/pricing');

// Synthetic catalog lines. Saved checkout lines normally omit the optional gstRate.
var rice = { name: 'Rice', hsn: '1006', price: 640, qty: 1 };
var ghee = { name: 'Ghee', hsn: '0405', price: 320, qty: 1 };
var tea = { name: 'Tea', hsn: '0902', gstRate: 18, price: 100, qty: 2 };
var mixed = { id: 1001, items: [rice, ghee], coupon: '' };
var discounted = { id: 1002, items: [rice], coupon: 'SAVE10' };
var capped = { id: 1004, items: [{ ...rice, qty: 3 }, ghee], coupon: 'SAVE10' };
var standard = { id: 1008, items: [tea], coupon: '' };

function check(order, expected, billedTotal) {
  var checkout = pricing.computeTotals(order.items, order.coupon);
  var figures = invoice.computeInvoiceFigures(order);
  assert.equal(checkout.total, billedTotal);
  assert.deepEqual({
    subtotal: figures.subtotal, discount: figures.discount, tax: figures.tax,
    total: figures.total, cgst: figures.cgst, sgst: figures.sgst,
    rates: figures.rows.map(row => row.gstPercent),
    taxes: figures.rows.map(row => row.lineTax)
  }, expected);
}

test('#1001 uses the 5% and 12% HSN slabs', () => {
  check(mixed, { subtotal: 960, discount: 0, tax: 70.4, total: 1030.4,
    cgst: 35.2, sgst: 35.2, rates: [5, 12], taxes: [32, 38.4] }, 1030.4);
});

test('#1002 discounts the subtotal before GST', () => {
  check(discounted, { subtotal: 640, discount: 64, tax: 28.8, total: 604.8,
    cgst: 14.4, sgst: 14.4, rates: [5], taxes: [28.8] }, 604.8);
});

test('#1004 caps SAVE10 at 150 before allocating GST', () => {
  check(capped, { subtotal: 2240, discount: 150, tax: 125.4, total: 2215.4,
    cgst: 62.7, sgst: 62.7, rates: [5, 12], taxes: [89.57, 35.83] }, 2215.4);
});

test('#1008 matches checkout for 18% GST without a coupon', () => {
  check(standard, { subtotal: 200, discount: 0, tax: 36, total: 236,
    cgst: 18, sgst: 18, rates: [18], taxes: [36] }, 236);
});

test('invoice rows and totals match checkout across slabs with a capped coupon', () => {
  var checkout = pricing.computeTotals(capped.items, capped.coupon);
  var figures = invoice.computeInvoiceFigures(capped);
  for (var key of ['subtotal', 'discount', 'tax', 'cgst', 'sgst', 'total']) {
    assert.equal(figures[key], checkout[key], key);
  }
  assert.deepEqual(figures.rows, capped.items.map((item, i) => ({
    name: item.name, sku: item.sku || '-', hsn: item.hsn, qty: item.qty,
    price: item.price, gstPercent: checkout.lines[i].gstPercent,
    line: checkout.lines[i].gross, lineTax: checkout.lines[i].tax
  })));
});
