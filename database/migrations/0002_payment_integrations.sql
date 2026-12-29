
CREATE TABLE payhere_attempts (
  id TEXT PRIMARY KEY, order_id TEXT NOT NULL REFERENCES orders(id), amount INTEGER NOT NULL CHECK(amount>0),
  status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN('pending','paid','failed','cancelled','refunded','review')),
  created_at INTEGER NOT NULL DEFAULT(unixepoch())
);
CREATE UNIQUE INDEX payhere_order_pending ON payhere_attempts(order_id) WHERE status='pending';
CREATE TABLE payhere_events (
  id TEXT PRIMARY KEY, attempt_id TEXT NOT NULL REFERENCES payhere_attempts(id), status_code TEXT NOT NULL,
  created_at INTEGER NOT NULL DEFAULT(unixepoch())
);
