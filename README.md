# ShopLedger – Build with Codex

A retail Point of Sale (POS), inventory management, invoicing, and customer ledger application enhanced during the **GeeksforGeeks × OpenAI Build with Codex Workshop**.

## Project Overview

ShopLedger helps retail businesses manage products, stock availability, GST invoices, customer orders, Khata accounts, settlements, and business reports.

The objective of this workshop project was to understand an existing legacy codebase, identify business logic defects, implement reliable fixes, and verify the changes through automated regression testing using Codex.

## Workshop Progress

| Ticket | Description | Status |
|---|---|---|
| Ticket 1 | Invoice & GST mismatch | Completed |
| Ticket 2 | Order history & Khata settlements | Completed |
| Ticket 3 | Stock availability & order cancellation | Completed |

## Technology Stack

- JavaScript
- Node.js
- HTML5
- CSS3
- JSON-based data storage
- Node.js built-in test runner
- Git and GitHub
- OpenAI Codex

## Getting Started

### Prerequisites

- Node.js 22 or later
- npm
- Git

### Installation

Clone the repository:

    git clone https://github.com/Sur186/GeeksforGeeks--AI.git

Navigate to the project directory:

    cd GeeksforGeeks--AI

Install dependencies:

    npm install

Start the application:

    node server.js

Open the local server URL displayed in the terminal.

## Ticket 1 – Invoice & GST Mismatch

### Problem

Invoice calculations were inconsistent with checkout totals and GST calculations.

### Solution

- Corrected GST slab calculations.
- Applied coupon discounts before GST calculation.
- Corrected capped coupon discount allocation.
- Ensured invoice totals match checkout totals.
- Added regression tests for multiple tax scenarios.

## Ticket 2 – Order History & Khata Settlements

### Problem

Order history sorting, date filtering, and customer settlement calculations contained inconsistencies.

### Solution

- Corrected chronological order sorting.
- Improved date normalization and range filtering.
- Validated customer settlement amounts.
- Prevented invalid payments from modifying customer balances.
- Improved monetary precision using whole-paise validation.

## Ticket 3 – Stock Availability & Order Cancellation

### Problem

The last sellable product unit could not be purchased, and cancelling pending orders did not correctly restore inventory.

### Solution

- Fixed exact-stock availability validation.
- Preserved wholesale stock reservations.
- Restored physical inventory when valid pending orders are cancelled.
- Reversed Khata debits exactly once.
- Prevented duplicate cancellation.
- Validated malformed product IDs and quantities.
- Prevented partial state changes when cancellation validation fails.
- Enforced stock limits across duplicate product lines.

## Project Architecture

![ShopLedger Architecture](docs/architecture.svg)

The application separates routing, business logic, data storage, and frontend presentation.

### Project Structure

- `data/` – JSON database
- `docs/` – Architecture documentation
- `lib/` – Core business logic
- `public/` – Frontend application
- `routes/` – API routes
- `test/` – Automated regression tests
- `AGENTS.md` – Codex contributor instructions
- `config.js` – Application configuration
- `server.js` – Server entry point

## Automated Testing

Run the test suite:

    node --test

### Verified Local Test Results

| Metric | Result |
|---|---|
| Total tests | 36 |
| Passed | 36 |
| Failed | 0 |
| Skipped | 0 |
| Cancelled | 0 |
| Pass rate | 100% |

The regression tests cover invoice calculations, GST, discounts, order history, customer settlements, stock validation, malformed records, and order cancellation.

## How Codex Was Used

Codex assisted with:

- Understanding the existing codebase.
- Identifying application defects and edge cases.
- Planning targeted changes.
- Implementing business logic fixes.
- Writing automated regression tests.
- Reviewing changes and identifying additional defects.
- Verifying fixes through local tests and HTTP checks.
- Updating architecture documentation and contributor instructions.
- Preparing structured Git commits.

The workflow followed an iterative approach of investigation, implementation, testing, review, and verification.

## Git Commit History

The repository preserves separate commits for each workshop ticket:

1. Complete Ticket 1 – Fix invoice and GST mismatch
2. Complete Ticket 2 – Fix order history and Khata settlements
3. Complete Ticket 3 – Fix stock availability and order cancellation
4. Add original workshop configuration, seed data and frontend UI

## Known Limitations

- Automatic restocking applies to pending orders.
- Historical inventory discrepancies and corrupted customer balances are not automatically repaired.
- JSON-based storage does not provide transaction protection across multiple server processes.
- Workshop configuration and seed data are intended for demonstration. Their redistribution authorization should be confirmed before public distribution.
- Production deployment requires secure credential management and appropriate data protection.

## Workshop Acknowledgement

This project was enhanced as part of the GeeksforGeeks × OpenAI Build with Codex Workshop.

The original application was supplied as the workshop starter codebase. The contributions in this repository focus on debugging, improving business logic, regression testing, and documentation.

## Author

**Surendra Puri**

- GitHub: https://github.com/Sur186
- LinkedIn: https://www.linkedin.com/in/surendragoswami97/

## Project Status

All three workshop tickets have been implemented and committed. All 36 automated tests passed in the local development environment.
