CREATE TABLE product_images (
  key TEXT PRIMARY KEY NOT NULL,
  content_type TEXT NOT NULL CHECK (content_type IN ('image/png', 'image/jpeg', 'image/webp')),
  body BLOB NOT NULL CHECK (length(body) BETWEEN 1 AND 1900000)
);
