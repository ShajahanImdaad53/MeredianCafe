
# Security and operations

Staff authenticate with PBKDF2-SHA-256 using 600,000 iterations and a unique salt. The Worker stores session token digests and checks staff role and account activation on protected actions. Staff and guest cookies are HttpOnly and SameSite Strict, with Secure enabled outside local development. Browser mutations require the configured origin. The sandbox payment callback has its own protocol validation.

The printed QR identifies the table. A waiter supplies a separate short-lived session code to patrons. The code is rate-limited and staff can close its session. Orders are scoped to the browser's guest session. D1 queries use bound parameters, checkout prices come from the database, and D1 batch writes keep items, orders and stock reservations together. Counter payments and refunds are immutable ledger entries. Review disputed sandbox callbacks and asynchronous counter payments before live payment rollout.

Never commit secrets, expose password hashes, or reuse staff passwords between environments. Store data exports in a controlled location. Review stock, transactions and audit logs monthly. Run npm audit and upgrade affected components before launch. Follow the backup and deployment guidance in DEPLOYMENT.md.
