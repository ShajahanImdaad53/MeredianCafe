
# Meredian Cafe

A restaurant ordering and operations platform built with React, TypeScript, Vite, Tailwind, Hono, Cloudflare Workers and D1. Customers can browse the menu, customize dishes, join a waiter-activated table session, place a takeaway or dine-in order, track progress, request service and submit feedback.

## Windows setup

Use Node.js 24 LTS and Git. Run these commands from the project folder in PowerShell.

```powershell
npm.cmd ci
npm.cmd run db:migrate:local
npm.cmd run db:seed:local
$mcCredential = Get-Credential -UserName owner -Message 'Set a unique local staff password of at least 12 characters'
try {
  $env:MEREDIAN_OWNER_USERNAME = $mcCredential.UserName
  $env:MEREDIAN_OWNER_PASSWORD = $mcCredential.GetNetworkCredential().Password
  npm.cmd run owner:local
} finally {
  Remove-Item Env:MEREDIAN_OWNER_PASSWORD, Env:MEREDIAN_OWNER_USERNAME -ErrorAction SilentlyContinue
}
npm.cmd run dev
```

- Local website <http://localhost:5173>
- API health <http://localhost:8787/api/health>
- Staff sign-in <http://localhost:5173/staff/login>

The bootstrap creates the first local owner only. The demo seed adds sample products, twenty tables, inventory, a coupon and a sample historical transaction. Re-running it preserves existing records and table QR identifiers. The coupon is `DEMO10`.

## Menu and order administration

Open `/menu` for customer ordering. Sign in at `/staff/login` and open **Administration → Products** to change menu prices or availability. Enter product prices in rupees, for example `1250.00` for LKR 1,250. The Worker receives and stores amounts in LKR minor units. An enabled product can still sell out when its tracked ingredients run low. Open **Administration → Orders** to update status or edit order notes during service. Existing order lines retain their checkout prices.

## Optional Firebase staff sign-in

Enable Email/Password in your existing Firebase project and create a Firebase Authentication user for each staff member you want to link. Add `FIREBASE_WEB_API_KEY=<your Firebase Web API Key>` to the local `.dev.vars` file, then run the local migrations. Create the staff account in Meredian first so it has the correct role. Use the Firebase user's UID to link it to the Meredian username in local D1:

```sql
UPDATE users SET firebase_uid = 'FIREBASE_USER_UID' WHERE username = 'STAFF_USERNAME';
DELETE FROM sessions WHERE user_id = (SELECT id FROM users WHERE username = 'STAFF_USERNAME');
```

Run those statements against `DB` with Wrangler's `d1 execute --local` command. Restart the dev server and select **Sign in with Firebase** on the staff sign-in page. Linked accounts use Firebase email and password. The Worker checks the linked staff account and role, and D1 stores the menu, orders, and staff permissions. Keep an unlinked local owner account for recovery. See the [Firebase Authentication REST API](https://firebase.google.com/docs/reference/rest/auth#section-sign-in-email-password).

Use the owner account to create operational test users under **Administration → Employees**. To test a table, open it in the waiter dashboard. Then open its QR URL from **Administration → QR codes**, enter the waiter code and submit the order. A phone must be able to reach the configured QR hostname. On a phone, `localhost` refers to the phone itself.

## Source layout

- `apps/web` contains the customer and staff React application, translations and local images.
- `apps/api` contains the Hono Worker, D1 access, authentication, staff workflows and payment adapter.
- `database/migrations` contains versioned D1 schema changes.
- `scripts` contains local setup tools.
- `tests` contains unit, Hono/SQLite integration and Playwright coverage.
- `docs` contains operating guides, architecture and launch requirements.

## Checks

```powershell
npm.cmd run typecheck
npm.cmd run lint
npm.cmd test
npm.cmd run build
npx.cmd playwright install chromium
npm.cmd run test:e2e
```

The browser test runner seeds a separate temporary test database under `.wrangler/e2e` and starts each server on a dedicated test port. Close any process using ports 5173 or 8787 if the dev servers fail to start. Use `npm.cmd` in PowerShell if the npm PowerShell shim is blocked. When the menu is unavailable, visit the API health endpoint and confirm the migrations ran.

See [Progress](PROGRESS.md), [Staff and owner guide](docs/OPERATIONS.md), [Architecture](docs/ARCHITECTURE.md), [Security](SECURITY.md), and [Deployment](DEPLOYMENT.md).
