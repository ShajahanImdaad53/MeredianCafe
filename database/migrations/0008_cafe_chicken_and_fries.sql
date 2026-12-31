INSERT INTO categories (id, name) VALUES
  ('fried-chicken', 'Fried Chicken'),
  ('french-fries', 'French Fries')
ON CONFLICT(id) DO NOTHING;

INSERT INTO products (id, category_id, sku, name, image, price, minutes) VALUES
  ('crispy-chicken-small', 'fried-chicken', 'CAFE-CRISPY-CHICKEN-SMALL', 'Crispy Chicken Small', '/images/food/crispy-chicken-small.webp', 30000, 12),
  ('crispy-chicken-medium', 'fried-chicken', 'CAFE-CRISPY-CHICKEN-MEDIUM', 'Crispy Chicken Medium', '/images/food/crispy-chicken-medium.webp', 40000, 12),
  ('crispy-chicken-large', 'fried-chicken', 'CAFE-CRISPY-CHICKEN-LARGE', 'Crispy Chicken Large', '/images/food/fried-chicken-cafe.webp', 50000, 12),
  ('crispy-wings', 'fried-chicken', 'CAFE-CRISPY-WINGS', 'Crispy Wings', '/images/covers/crispy-wings-cafe.webp', 20000, 12),
  ('french-fries', 'french-fries', 'CAFE-FRENCH-FRIES', 'French Fries', '/images/food/french-fries-cafe.webp', 50000, 12)
ON CONFLICT(id) DO NOTHING;

UPDATE products
SET price = 50000
WHERE id = 'french-fries' AND sku LIKE 'DEMO-%' AND price = 59000 AND sale_price IS NULL;

UPDATE products
SET image = '/images/food/fried-chicken.webp'
WHERE id = 'fried-chicken' AND sku LIKE 'DEMO-%' AND image = '/images/food/fried-chicken-cafe.webp';
