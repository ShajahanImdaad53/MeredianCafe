
# Architecture and data dictionary

React uses same-origin REST requests. Vite proxies `/api` to Wrangler locally. A Worker serves production static assets and uses D1 for the menu, identity, table sessions, orders and operational data. Staff dashboards and tracking poll periodically while visible. The service worker caches public menu reads and static assets. The cashier uses payment ledger entries as the source of truth.

```mermaid
erDiagram
  ROLES ||--o{ USERS : assigns
  USERS ||--o{ SESSIONS : authenticates
  RESTAURANT_TABLES ||--o{ DINING_SESSIONS : hosts
  DINING_SESSIONS ||--o{ DINERS : admits
  DINING_SESSIONS ||--o{ SERVICE_REQUESTS : receives
  DINERS ||--o{ ORDERS : owns
  CATEGORIES ||--o{ PRODUCTS : organizes
  PRODUCTS ||--o{ CUSTOMIZATION_OPTIONS : offers
  ORDERS ||--o{ ORDER_ITEMS : contains
  ORDER_ITEMS ||--o{ ORDER_ITEM_CUSTOMIZATIONS : snapshots
  ORDERS ||--o{ ORDER_STATUS_HISTORY : tracks
  ORDERS ||--o{ PAYMENTS : settles
  ORDERS ||--o| REVIEWS : verifies
  PRODUCTS ||--o{ RECIPE_INGREDIENTS : requires
  INVENTORY ||--o{ RECIPE_INGREDIENTS : supplies
  INVENTORY ||--o{ STOCK_MOVEMENTS : records
```

- **Users, roles, sessions, rate limits** hold identity, role and request controls. Password and session values are digests.
- **Restaurant settings, categories, products, customization options, coupons** hold menu and checkout configuration.
- **Tables, dining sessions, diners, service requests** hold QR identifiers, temporary table access, independent guest identity and waiter/bill requests.
- **Orders, items, item customizations, status history, payments, invoices, PayHere attempts/events** preserve the sales and payment history. Line-item names, prices and modifiers are copied at checkout.
- **Suppliers, ingredients, inventory, recipe ingredients, stock movements** hold supplier details, stock quantities, recipes and ledger entries.
- **Reviews, audit logs** hold review moderation and staff operations.
- Currency fields are integer LKR minor units. Timestamps are UTC epoch seconds. Reporting days follow Asia/Colombo. Active/available flags preserve references to historical records.

Public endpoints include `GET /api/menu`, `GET /api/table/:qr`, `POST /api/table/join`, `POST /api/checkout/quote`, `POST /api/orders`, `GET /api/orders/:id`, `POST /api/requests` and `POST /api/orders/:id/review`. Staff auth is under `/api/auth`. Operations and management are under `/api/staff` and `/api/admin`.

## Analytics roadmap

Use order history, ordered quantities, preparation transitions, payment methods and recipe stock movements as inputs. Compare naive weekday and rolling averages before adding forecasting. Validate on time-separated restaurant data and evaluate forecast errors for ordering and staffing decisions. Track data drift and missing stock events. Related dishes prioritize pairs purchased together in completed orders from the previous 90 days, then use same-category items, sides and combos. Estimated gross profit uses current recipe costs and reports its coverage across completed order lines. Kitchen estimates use preparation time plus current item queue size. No ML models have been trained.
