
CREATE INDEX items_product_order ON order_items(product_id,order_id);
CREATE TABLE kitchen_support (
  id TEXT PRIMARY KEY,
  order_id TEXT NOT NULL REFERENCES orders(id),
  requested_by TEXT NOT NULL REFERENCES users(id),
  message TEXT NOT NULL CHECK(length(message) BETWEEN 1 AND 300),
  created_at INTEGER NOT NULL DEFAULT(unixepoch()),
  resolved_at INTEGER,
  resolved_by TEXT REFERENCES users(id)
);
CREATE UNIQUE INDEX kitchen_support_open ON kitchen_support(order_id) WHERE resolved_at IS NULL;
