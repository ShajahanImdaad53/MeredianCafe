
# Restaurant guide

## Owner and administration

Create staff accounts and assign their operational roles under Employees. Use category and product IDs made from letters, numbers, underscores or hyphens. Set active or available to false to remove data from the public menu while retaining orders. Enter prices and ingredient costs in cents of one LKR, so LKR 1,190 is 119000. Tax, service and coupon percentages use basis points, so 5% is 500. The tax and service defaults are zero.

Use the Modifiers screen for priced options. Set the same non-empty group on mutually exclusive options such as spice levels. Product translations use JSON such as `{"ta":{"name":"தமிழ் பெயர்"},"si":{"name":"සිංහල නම"}}`. The language selector translates the main customer navigation and configured product content. The other interface strings are currently English.

Use QR Codes to download a PNG/PDF or print a sign. Rotation replaces the permanent identifier. Generate new signs whenever the published base URL changes. See [sample image assets](IMAGE_ASSETS.md) for the bundled food photos. Upload restaurant photos as curated local static files and update product image paths, or provision approved R2 objects. Products without a photo use a generic plate icon.

## Kitchen

Accept incoming tickets, start preparation and mark food ready. Review notes and allergens before preparing a dish. Staff may revise the preparation estimate, request manager assistance, and opt in to a new-order alert. Managers see new requests in Administration ? Kitchen Support. Past served and completed tickets are in the kitchen history.

## Waiters

Open a clean table, give guests its six-digit code and keep the code within the dining party. Resolve bill and assistance requests, then mark ready food served. Close the session and mark the table clean before the next party. A session is open for three hours.

## Cashiers

Select a table, record one payment for the amount due on each order, or use a combined total. Enter a smaller partial amount to split payment. Use a unique reference per transaction. Open Invoice to print or save it through the browser. Finish a served order after the ledger balance reaches zero. Managers use the invoice view to record refunds, and the daily transaction list records refunds as negative entries.

## Inventory and maintenance

Define ingredients in whole base units such as grams, millilitres or each. Replenish stock with positive changes and use negative changes for waste. Define recipe quantities after initializing inventory. Stock is reserved when an order is submitted, and a qualifying cancellation restores it. A recipe item is unavailable if stock cannot cover one serving. Review movements, cash reports, data backups, dependency updates and staff access monthly.
