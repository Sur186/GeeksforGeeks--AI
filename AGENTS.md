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
- `npm test` runs a placeholder that exits with status 1. This checkout has no automated suite, coverage threshold, or established test filename convention.

## Coding style

Follow the surrounding JavaScript style: two-space indentation, single-quoted strings, semicolons, and CommonJS modules. Use lowercase module filenames such as `pricing.js` and camelCase function names such as `computeTotals`. No formatter or linter is configured.

## Verifying changes

Use a disposable project copy for order and settlement checks because both workflows overwrite `data/db.json`. For billing changes, compare the pricing preview, saved order, printable invoice, and GST reconciliation report. Checkout uses `lib/pricing.js`, while printing recalculates figures in `lib/invoice.js`. Include a mixed-slab cart and a capped percentage coupon to exercise both paths. For Khata changes, compare the customer balance before and after the transaction.

## Commits and pull requests

This checkout has no Git history or pull request template. As a working convention, use a short imperative subject such as `Fix GST rounding on printed invoices`. In the pull request, describe the affected workflow, link the relevant issue if available, and list the checks performed. For invoice changes, include expected and observed rupee amounts. Add a screenshot when the printed layout changes.
