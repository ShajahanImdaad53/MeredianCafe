
# Progress

| Phase | Status |
| --- | --- |
| 01 · Workspace | Initialized Git, npm, local tooling configuration and project guides. |
| 02 · Data and auth | Created D1 migrations, authentication, CSRF checks, session cookies, role checks and rate limits. |
| 03 · Customer menu | Implemented database-driven storefront, filters, mobile navigation and bundled sample photography. |
| 04 · QR and checkout | Implemented table/session QR access, cart and modifiers, server quoting, idempotency and stock reservation. |
| 05 · Operations | Implemented kitchen transitions, waiter requests, checkout tracking, partial and combined cashier billing and print views. |
| 06 · Administration | Implemented editors for catalog, modifiers, inventory, recipes, staff, tables, settings and reviews, plus database reports and QR exports. |
| 07 · Integrations | Added sandbox PayHere code and feedback. Translation coverage is partial. Gateway verification requires staging credentials. |
| 08 · Verification | Added unit, workflow integration and Playwright tests. Execution is recorded below. |
| 09 · Deployment | Prepared Worker, D1 and static hosting configuration and deployment guides. No public deployment was attempted. |

## Verified locally

- Local Wrangler applied all three D1 migrations. The development seed ran twice after the repeat-seed fix, preserving sample payments and QR identifiers. The running menu returned 49 products in 16 categories with four sample photos.
- TypeScript, ESLint, eight Vitest unit/integration tests, and the production Vite build passed. Integration tests covered role checks, table expiry, guest order privacy, server pricing, stock, kitchen requests, cashier payments, estimated food costs, feedback, and signed sandbox callback processing.
- All eight desktop and mobile Playwright tests passed. They verified menu search/customization, protected staff access, delayed menu loading, QR exports and the full order-to-paid-receipt flow.
- Both exported PNG signs decoded as table URLs. The browser suites also downloaded PDF signs.
- The owner bootstrap created a hashed owner account in a separate local test database. The main database is ready for the restaurant owner to create their account with a private password.
- npm audit reported zero known vulnerabilities. The staging Worker and static asset bundle passed a Wrangler dry-run.

## Remaining scope

Dedicated customer and loyalty resources, configurable permissions, purchase management, advanced personalized combo analytics, full Tamil and Sinhala interface coverage, and real gateway validation remain open. Most data editors use activation flags to preserve history. Rich standalone promotions, delivery and trained ML are outside the implemented local workflows.
