INSERT INTO categories (id, name) VALUES ('sandwiches', 'Sandwiches')
ON CONFLICT(id) DO NOTHING;

INSERT INTO products (id, category_id, sku, name, image, price, minutes) VALUES
  ('arabian-sandwich', 'sandwiches', 'CAFE-ARABIAN-SANDWICH', 'Arabian Sandwich', '/images/food/arabian-sandwich.webp', 30000, 12),
  ('bread-chicken', 'sandwiches', 'CAFE-BREAD-CHICKEN', 'Bread Chicken', '/images/food/bread-chicken.webp', 40000, 12),
  ('chicken-layer', 'sandwiches', 'CAFE-CHICKEN-LAYER', 'Chicken Layer', '/images/food/chicken-layer.webp', 30000, 12),
  ('french-chicken', 'sandwiches', 'CAFE-FRENCH-CHICKEN', 'French Chicken', '/images/food/french-chicken.webp', 50000, 12),
  ('naan-chicken', 'sandwiches', 'CAFE-NAAN-CHICKEN', 'Naan Chicken', '/images/food/naan-chicken.webp', 40000, 12)
ON CONFLICT(id) DO NOTHING;
