
# Cloudflare deployment

## Netlify frontend with Cloudflare Worker and D1

1. In Netlify, import this GitHub repository and choose `main`. Keep the base directory at the repository root. The included `netlify.toml` builds with `npm run build:netlify` and publishes `apps/web/dist`.
2. Choose your production site hostname, for example `https://your-site.netlify.app`. Set the production Worker's `PUBLIC_BASE_URL` to that exact HTTPS origin. The Worker uses it for QR links and to check the origin of browser updates.
3. Follow the Cloudflare steps below to create the production D1 database, apply migrations, configure the Worker secrets, and deploy the Worker. Give the Worker a separate HTTPS endpoint. For a `workers.dev` endpoint, enable `workers_dev` for that Worker environment in `wrangler.jsonc` before deploying.
4. In Netlify, set the build environment variable `MEREDIAN_WORKER_URL` to the Worker origin, for example `https://your-worker.your-account.workers.dev`. Use the origin alone, without an `/api` suffix. Deploy the site after the Worker is healthy. Netlify proxies `/api/*` to the Worker so customer and staff session cookies stay on the site hostname. Use the configured production hostname for staff sign-in and checkout.
5. On the production Netlify hostname, check `/api/health`, `/menu`, and `/staff/login`. Sign in with a provisioned staff account, verify product availability updates in a second browser session, then place a test order against staging before accepting live orders.

Check `/api/health` and `/api/menu` on both the Worker origin and the Netlify hostname. Both endpoints should return JSON on both hosts. If the Worker responds correctly and Netlify returns HTML, confirm the published deploy ran `npm run build:netlify` with `MEREDIAN_WORKER_URL` set and included the generated `_redirects` file. For menu details to appear, create and activate the restaurant's real categories and products in staff administration. The D1 migrations initialize the schema and settings. Sample catalog data is available through the local seed only.

Cloudflare holds `SESSION_SECRET` and the optional `FIREBASE_WEB_API_KEY`. The Netlify build needs the public Worker URL. For staff username/password sign-in on the Netlify-hosted site, set the same independently generated `STAFF_HASH_SECRET` in production Wrangler secrets and the Netlify function runtime environment. Keep this value out of build output and source control. The Worker delegates PBKDF2 computation to the authenticated Netlify function and manages credential checks, sessions and roles. Verify staff sign-in after any change to the secret. See [Netlify rewrites and proxies](https://docs.netlify.com/manage/routing/redirects/rewrites-proxies/).

If `MEREDIAN_WORKER_URL` is unset, Netlify can publish a browse-only storefront. Menu and Offers display the labeled sample catalog with the restaurant's bundled images. Set the Worker URL and trigger a new build to enable live prices, orders, and staff access.

Create a Cloudflare account and authenticate with `npx.cmd wrangler login`. Confirm your account plan and expected D1, Worker and optional R2 usage before provisioning. Use separate staging and production databases. These instructions require an authorized account and a reachable domain before public testing.

1. Create both D1 databases using `npx.cmd wrangler d1 create meredian-staging` and `npx.cmd wrangler d1 create meredian-production`. Replace the corresponding placeholder UUIDs in `wrangler.jsonc`.
2. For each environment, set `PUBLIC_BASE_URL` to its HTTPS origin without a trailing slash. For optional image storage, enable R2 after account approval, create a separate staging or production bucket, and add an `r2_buckets` entry with binding `IMAGES` and the matching `bucket_name` in each environment. Local photos are part of the static build. Product paths can refer to curated files or pre-provisioned R2 image keys.
3. Apply migrations with `npx.cmd wrangler d1 migrations apply DB --remote --env staging`. Repeat with `--env production` only after staging verification. Never run the local seed on a hosted database.
4. Store an independent random secret of at least 32 characters for each environment with `npx.cmd wrangler secret put SESSION_SECRET --env staging` and the equivalent production command. Use the local owner bootstrap design to derive a unique PBKDF2 hash offline. Have an authorized Cloudflare operator insert the owner UUID, username, hash and role through D1. Keep the plaintext password outside SQL, shell history and source control.
5. Run `npm.cmd run build` and the verification commands in the README. When authorized, run `npm.cmd run deploy:staging`. Run the complete workflow with real staff accounts and review logs and billing behavior.
6. In Workers & Pages open your Worker, then **Settings → Domains & Routes → Add → Custom Domain**. Use a hostname in a Cloudflare-managed DNS zone. Keep the production domain (for example `merediancafe.lk`) configurable and confirm you own it. Verify the DNS record and HTTPS certificate for the exact hostname.
7. After launch approval, deploy using `npm.cmd run deploy:production` and attach the verified production domain. Check `/api/health`, then generate QR signs using the production base URL. Scan a sample on mobile and replace outdated printouts. QR rotation also invalidates the previous printed identifier.

References: [Cloudflare D1 migrations](https://developers.cloudflare.com/d1/reference/migrations/) · [Workers static assets](https://developers.cloudflare.com/workers/static-assets/routing/single-page-application/) · [Worker custom domains](https://developers.cloudflare.com/workers/configuration/routing/custom-domains/)

## PayHere sandbox

Use an approved sandbox account and an externally reachable HTTPS staging URL for server notifications. Set `PAYHERE_MODE=sandbox` and `ENABLE_ONLINE_PAYMENTS=true` in staging. Store `PAYHERE_MERCHANT_ID` and `PAYHERE_MERCHANT_SECRET` using Wrangler secrets. Exercise authorization, pending, success, cancellation, duplicate callbacks, chargebacks and reconciliation before rollout. PayHere production processing is disabled in code. Counter cash and card entries are recorded by authorized staff.

[PayHere Checkout API](https://support.payhere.lk/api-%26-mobile-sdk/checkout-api) · [PayHere Sandbox and Testing](https://support.payhere.lk/sandbox-and-testing)

## Launch checklist

- Publish verified menu descriptions, photos, allergens, hours, contact details and customer policies.
- Have the restaurant confirm tax and service settings and validate receipts with its accountant.
- Review roles, employee deactivation, session lifetime, restaurant tablet access, test results and npm audit results.
- Verify staging on desktop and physical mobile devices, then scan each table sign.
- Check cash, card, partial payments, refunds, inventory movements and closing reports with restaurant staff.
- Verify the D1 backup, restoration and Worker rollback procedures.
- Obtain explicit publication approval and verify HTTPS and the health check after attaching the custom domain.

## Backup and rollback

Export D1 to a protected location before schema changes with `npx.cmd wrangler d1 export DB --remote --env production --output <protected-file>`. Verify restoration in an isolated database. Review the available D1 Time Travel recovery window and capture a bookmark before a risky operation. Roll back a Worker deployment with Wrangler or the dashboard and coordinate database compatibility. Exports can include private transaction records and password hashes. Limit access and apply the restaurant's retention policy.

[Cloudflare D1 Time Travel](https://developers.cloudflare.com/d1/reference/time-travel/) · [Workers rollbacks](https://developers.cloudflare.com/workers/configuration/versions-and-deployments/rollbacks/)
