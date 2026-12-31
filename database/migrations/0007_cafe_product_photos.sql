WITH photos(id, previous_image, image) AS (VALUES
  ('fried-chicken', '/images/food/fried-chicken.webp', '/images/food/fried-chicken-cafe.webp'),
  ('french-fries', '/images/food/french-fries.webp', '/images/food/french-fries-cafe.webp'),
  ('chicken-fried-rice', '/images/food/chicken-fried-rice.webp', '/images/food/chicken-fried-rice-cafe.webp')
)
UPDATE products
SET image = photos.image
FROM photos
WHERE products.id = photos.id
  AND (products.image = '' OR products.image = photos.previous_image);
