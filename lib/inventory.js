var config = require('../config');

function validId(id) {
  return Number.isFinite(id) || (typeof id === 'string' && id.trim() !== '');
}

function find(products, id) {
  if (!validId(id)) return null;
  for (var i = 0; i < products.length; i++) {
    var key = products[i].id;
    // Preserve numeric/string ID compatibility after ruling out coercible objects and booleans.
    if (validId(key) && key == id) {
      return products[i];
    }
  }
  return null;
}

exports.find = find;

// Vikram (2021-06): sellable stock excludes units held for wholesale quotes
function getSellableStock(product) {
  if (!product) return 0;
  var reserved = Number(product.reserved || 0);
  return Math.max(0, Number(product.stock || 0) - reserved);
}

exports.getSellableStock = getSellableStock;

// Validate the whole cart before changing physical stock, including repeated products.
function moveStock(products, items, action) {
  if (!Array.isArray(items) || !items.length) return { ok: false, msg: 'No stock items' };
  var nextStock = new Map();
  for (var i = 0; i < items.length; i++) {
    var item = items[i];
    if (!item || !Number.isSafeInteger(item.qty) || item.qty <= 0) {
      return { ok: false, msg: 'Quantity must be a positive whole number' };
    }
    var p = find(products, item.id);
    if (!p) return { ok: false, msg: 'Invalid or unknown product ID' };

    var physical = nextStock.has(p) ? nextStock.get(p) : Number(p.stock);
    var remaining = action === 'release' ? physical + item.qty : physical - item.qty;
    if (!Number.isSafeInteger(physical) || !Number.isSafeInteger(remaining)) {
      return { ok: false, msg: 'Invalid stock level for ' + p.name };
    }
    if (action !== 'release' && !(remaining >= Number(p.reserved || 0) && remaining >= 0)) {
      return { ok: false, msg: p.name + ' is out of stock (' + getSellableStock(p) + ' sellable available)' };
    }
    nextStock.set(p, remaining);
  }
  if (action !== 'check') {
    nextStock.forEach(function (quantity, product) { product.stock = quantity; });
  }
  return { ok: true };
}

exports.check = function (products, items) {
  return moveStock(products, items, 'check');
};

// Deducts committed order quantities from physical stock
exports.reserve = function (products, items) {
  return moveStock(products, items, 'reserve');
};

// Undo the physical deduction without changing wholesale reservations.
exports.release = function (products, items) {
  return moveStock(products, items, 'release');
};

exports.summarize = function (products) {
  var totalSkus = products.length;
  var outOfStockCount = 0;
  var lowStockCount = 0;
  var totalValuation = 0;

  for (var i = 0; i < products.length; i++) {
    var p = products[i];
    var sellable = getSellableStock(p);
    var reorder = p.reorderLevel || config.inventory.defaultReorderLevel;

    totalValuation += Number(p.stock || 0) * Number(p.price || 0);
    if (sellable === 0) {
      outOfStockCount++;
    } else if (sellable <= reorder) {
      lowStockCount++;
    }
  }

  return {
    totalSkus: totalSkus,
    outOfStockCount: outOfStockCount,
    lowStockCount: lowStockCount,
    totalValuation: Math.round(totalValuation * 100) / 100
  };
};
