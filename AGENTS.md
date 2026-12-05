# Repository Guidelines

## Project structure

ShopLedger is a Node.js and Express point-of-sale app with inventory, Khata credit accounts, and GST invoices. Start with `docs/architecture.svg` to trace an order from the browser to storage.

- `server.js` serves static assets, mounts the four routers under `/api`, and handles `GET /orders/:id/invoice`.
- `routes/` handles HTTP requests for products, orders, customers, and reports. Keep reusable business rules in `lib/`.
- `public/` contains the browser UI in `index.html`, `js/app.js`, and `css/style.css`.
- `config.js` defines shop settings, GST slabs, and coupons. `lib/store.js` reads and writes the entire database in `data/db.json`.

## Local development

- `npm install` installs Express and body-parser.
- `npm start` runs `node server.js`. Open `http://localhost:3000`, or set `PORT` before starting. Express serves the frontend directly, so there is no build step.
- `node --test` runs the tests, including `test/invoice.test.js`. The `npm test` script is a placeholder that exits with status 1. No coverage threshold is configured.

## Coding style

Follow the surrounding JavaScript style: two-space indentation, single-quoted strings, semicolons, and CommonJS modules. Use lowercase module filenames such as `pricing.js` and camelCase function names such as `computeTotals`. No formatter or linter is configured.

## Verifying changes

Use in-memory fixtures for automated tests. Never modify the original `data/db.json`. Run end-to-end order and settlement checks in a temporary project copy because both workflows write to the database.

For billing changes, compare the pricing preview, saved order, printable invoice, and GST reconciliation report. Checkout and the printable invoice share `pricing.computeTotals()`. Include a mixed-slab cart and a capped percentage coupon to exercise both paths. For Khata changes, compare the customer balance before and after the transaction.

## Ticket 2 — Order History & Khata

- Limit production changes to `list()` in `lib/orders.js`, plus `lib/dates.js`, `lib/ledger.js`, and `routes/customers.js`. Preserve the completed Ticket 1 fixes and all existing tests. Do not add dependencies.
- Keep dates stored as `DD/MM/YYYY`. Compare calendar dates chronologically for newest-first order sorting and inclusive date-range filtering. Test a range that crosses a month or year boundary.
- Convert the settlement amount from the form to a number and validate that it is finite and positive before updating the customer. Use that numeric amount for both the ledger arithmetic and the settlement entry. Test a numeric string against a nonzero prior settled total to catch string concatenation.
- After implementing the fixes, run `node --test` from the project root and confirm both the Ticket 1 and Ticket 2 tests pass.

## Ticket 3 — Stock & Cancellation

- Limit production changes to `lib/inventory.js` and `cancel()` in `lib/orders.js`, with one approved exception: validate purchase quantities in `routes/orders.js` before checkout. Preserve the Ticket 2 implementation of `orders.list()`.
- Before implementing a fix, check how checkout builds each order item and how it updates the product. Verify the lookup field (`item.id` matches `product.id`), quantity (`item.qty`), physical stock (`product.stock`), and wholesale reservations (`product.reserved`).
- Allow a sale for exactly the sellable quantity and reject a sale above it. Preserve the existing reserved-stock semantics.
- When cancelling an eligible pending order, restore the physical stock deducted at checkout exactly once. Verify that a repeated cancellation leaves stock unchanged. Preserve the existing Khata debit reversal.
- Use `node:test` and `node:assert` with in-memory fixtures. Preserve all 20 Ticket 1 and Ticket 2 tests and run them alongside the new tests with `node --test`. Do not add dependencies.
- Reproduce runtime bugs in a temporary project copy. Never modify the original `data/db.json`. Preserve `package.json` and the original state of `package-lock.json`, including its absence.
- Keep `config.js`, `data/db.json`, and `public/index.html` untracked. Do not expose credentials or customer information. Stage, commit, or push only with explicit approval.

## Commits and pull requests

This checkout has no pull request template. As a working convention, use a short imperative subject such as `Fix GST rounding on printed invoices`. In the pull request, describe the affected workflow, link the relevant issue if available, and list the checks performed. For invoice changes, include expected and observed rupee amounts. Add a screenshot when the printed layout changes.
