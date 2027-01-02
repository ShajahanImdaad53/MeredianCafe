-- Publish the cafe catalog with editable starter prices in LKR minor units.
-- Existing prices, sale prices, and availability settings are preserved.
INSERT INTO categories(id,name) VALUES
  ('burgers', 'Burgers'),
  ('shawarma', 'Shawarma'),
  ('fried-chicken', 'Fried Chicken'),
  ('kottu', 'Kottu'),
  ('fried-rice', 'Fried Rice'),
  ('sandwiches', 'Sandwiches'),
  ('pasta', 'Pasta'),
  ('noodles', 'Noodles'),
  ('french-fries', 'French Fries'),
  ('desserts', 'Desserts'),
  ('milkshakes', 'Milkshakes'),
  ('juices', 'Juices'),
  ('soft-drinks', 'Soft Drinks'),
  ('combo-meals', 'Combo Meals'),
  ('special-offers', 'Special Offers')
ON CONFLICT(id) DO NOTHING;

INSERT INTO products(id,category_id,sku,name,description,image,price,minutes,bestseller,vegetarian,allergens) VALUES
  ('crispy-chicken-burger', 'burgers', 'MENU-crispy-chicken-burger', 'Crispy Chicken Burger', 'Golden fried chicken, crisp slaw and a toasted brioche bun.', '/images/food/crispy-burger.webp', 119000, 12, 1, 0, 'Wheat, egg, milk'),
  ('chicken-shawarma', 'shawarma', 'MENU-chicken-shawarma', 'Chicken Shawarma', 'Warm flatbread with spiced chicken, salad and garlic sauce.', '/images/food/chicken-shawarma.webp', 109000, 12, 1, 0, ''),
  ('crispy-chicken-bucket', 'fried-chicken', 'MENU-crispy-chicken-bucket', 'Crispy Chicken Bucket', '', '/images/food/crispy-chicken-bucket.webp', 299000, 12, 0, 0, ''),
  ('crispy-chicken-small', 'fried-chicken', 'MENU-crispy-chicken-small', 'Crispy Chicken Small', '', '/images/food/crispy-chicken-small.webp', 30000, 12, 0, 0, ''),
  ('crispy-chicken-medium', 'fried-chicken', 'MENU-crispy-chicken-medium', 'Crispy Chicken Medium', '', '/images/food/crispy-chicken-medium.webp', 40000, 12, 0, 0, ''),
  ('crispy-chicken-large', 'fried-chicken', 'MENU-crispy-chicken-large', 'Crispy Chicken Large', '', '/images/food/fried-chicken-cafe.webp', 50000, 12, 0, 0, ''),
  ('crispy-wings', 'fried-chicken', 'MENU-crispy-wings', 'Crispy Wings', '', '/images/covers/crispy-wings-cafe.webp', 20000, 12, 0, 0, ''),
  ('bbq-quarter', 'fried-chicken', 'MENU-bbq-quarter', 'BBQ Quarter', '', '/images/food/bbq-quarter.webp', 115000, 20, 0, 0, ''),
  ('chicken-kottu', 'kottu', 'MENU-chicken-kottu', 'Chicken Kottu', 'Chopped roti tossed with vegetables, spices and chicken.', '/images/food/chicken-kottu.webp', 139000, 12, 1, 0, ''),
  ('cheese-kottu', 'kottu', 'MENU-cheese-kottu', 'Cheese Kottu', '', '/images/food/cheese-kottu.webp', 159000, 12, 0, 0, ''),
  ('vegetable-kottu', 'kottu', 'MENU-vegetable-kottu', 'Vegetable Kottu', '', '/images/food/vegetable-kottu.webp', 109000, 12, 0, 1, ''),
  ('special-nasi-goreng', 'fried-rice', 'MENU-special-nasi-goreng', 'Special Nasi Goreng', '', '/images/covers/special-naasi.webp', 149000, 12, 0, 0, ''),
  ('chicken-fried-rice', 'fried-rice', 'MENU-chicken-fried-rice', 'Chicken Fried Rice', '', '/images/food/chicken-fried-rice-cafe.webp', 129000, 12, 0, 0, ''),
  ('egg-fried-rice', 'fried-rice', 'MENU-egg-fried-rice', 'Egg Fried Rice', '', '/images/food/egg-fried-rice.webp', 99000, 12, 0, 0, ''),
  ('vegetable-fried-rice', 'fried-rice', 'MENU-vegetable-fried-rice', 'Vegetable Fried Rice', '', '/images/food/vegetable-fried-rice.webp', 109000, 12, 0, 1, ''),
  ('arabian-sandwich', 'sandwiches', 'MENU-arabian-sandwich', 'Arabian Sandwich', '', '/images/food/arabian-sandwich.webp', 30000, 12, 0, 0, ''),
  ('bread-chicken', 'sandwiches', 'MENU-bread-chicken', 'Bread Chicken', '', '/images/food/bread-chicken.webp', 40000, 12, 0, 0, ''),
  ('chicken-layer', 'sandwiches', 'MENU-chicken-layer', 'Chicken Layer', '', '/images/food/chicken-layer.webp', 30000, 12, 0, 0, ''),
  ('french-chicken', 'sandwiches', 'MENU-french-chicken', 'French Chicken', '', '/images/food/french-chicken.webp', 50000, 12, 0, 0, ''),
  ('naan-chicken', 'sandwiches', 'MENU-naan-chicken', 'Naan Chicken', '', '/images/food/naan-chicken.webp', 40000, 12, 0, 0, ''),
  ('chicken-pasta', 'pasta', 'MENU-chicken-pasta', 'Chicken Pasta', '', '/images/food/chicken-pasta.webp', 139000, 12, 0, 0, ''),
  ('spicy-chicken-pasta', 'pasta', 'MENU-spicy-chicken-pasta', 'Spicy Chicken Pasta', '', '/images/food/spicy-chicken-pasta.webp', 169000, 12, 0, 0, ''),
  ('chicken-noodles', 'noodles', 'MENU-chicken-noodles', 'Chicken Noodles', '', '/images/food/chicken-noodles.webp', 119000, 12, 0, 0, ''),
  ('french-fries', 'french-fries', 'MENU-french-fries', 'French Fries', '', '/images/food/french-fries-cafe.webp', 50000, 12, 0, 1, ''),
  ('chili-garlic-fries', 'french-fries', 'MENU-chili-garlic-fries', 'Chili Garlic Fries', '', '/images/food/chili-garlic-fries.webp', 72000, 12, 0, 1, ''),
  ('chocolate-brownie', 'desserts', 'MENU-chocolate-brownie', 'Brownie', '', '/images/food/chocolate-brownie.webp', 69000, 5, 0, 1, ''),
  ('dream-cake', 'desserts', 'MENU-dream-cake', 'Dream Cake', '', '/images/food/dream-cake.webp', 85000, 5, 0, 1, ''),
  ('brownie-bites', 'desserts', 'MENU-brownie-bites', 'Brownie Bites', '', '/images/food/brownie-bites.webp', 45000, 5, 0, 1, ''),
  ('red-velvet-cake', 'desserts', 'MENU-red-velvet-cake', 'Red Velvet Cake', '', '/images/food/red-velvet-cake.webp', 79000, 5, 0, 1, ''),
  ('wattilappam', 'desserts', 'MENU-wattilappam', 'Wattilappam', '', '/images/food/wattilappam.webp', 49000, 5, 0, 1, ''),
  ('chocolate-milkshake', 'milkshakes', 'MENU-chocolate-milkshake', 'Chocolate Milkshake', 'Chocolate blended with chilled milk and ice cream.', '/images/food/chocolate-milkshake.webp', 79000, 5, 1, 1, ''),
  ('vanilla-milkshake', 'milkshakes', 'MENU-vanilla-milkshake', 'Vanilla Milkshake', '', '/images/food/vanilla-milkshake.webp', 75000, 5, 0, 1, ''),
  ('strawberry-milkshake', 'milkshakes', 'MENU-strawberry-milkshake', 'Strawberry Milkshake', '', '/images/food/strawberry-milkshake.webp', 78000, 5, 0, 1, ''),
  ('mango-juice', 'juices', 'MENU-mango-juice', 'Mango Juice', '', '/images/food/mango-juice.webp', 58000, 5, 0, 1, ''),
  ('lime-juice', 'juices', 'MENU-lime-juice', 'Lime Juice', '', '/images/food/lime-juice.webp', 45000, 5, 0, 1, ''),
  ('pineapple-juice', 'juices', 'MENU-pineapple-juice', 'Pineapple Juice', '', '/images/food/pineapple-juice.webp', 55000, 5, 0, 1, ''),
  ('cola', 'soft-drinks', 'MENU-cola', 'Cola', '', '/images/food/cola.webp', 32000, 5, 0, 1, ''),
  ('ginger-beer', 'soft-drinks', 'MENU-ginger-beer', 'Ginger Beer', '', '/images/food/ginger-beer.webp', 36000, 5, 0, 0, ''),
  ('sparkling-water', 'soft-drinks', 'MENU-sparkling-water', 'Sparkling Water', '', '/images/food/sparkling-water.webp', 39000, 5, 0, 0, ''),
  ('chicken-burger-combo', 'combo-meals', 'MENU-chicken-burger-combo', 'Chicken Burger Combo', '', '/images/food/chicken-burger-combo.webp', 179000, 12, 0, 0, ''),
  ('shawarma-and-fries', 'combo-meals', 'MENU-shawarma-and-fries', 'Shawarma and Fries', '', '/images/food/shawarma-and-fries.webp', 159000, 12, 0, 0, ''),
  ('kottu-lunch-combo', 'combo-meals', 'MENU-kottu-lunch-combo', 'Kottu Lunch Combo', '', '/images/food/kottu-lunch-combo.webp', 169000, 12, 0, 0, ''),
  ('chicken-and-fries-deal', 'special-offers', 'MENU-chicken-and-fries-deal', 'Chicken and Fries Deal', '', '/images/food/chicken-and-fries-deal.webp', 149000, 12, 0, 0, ''),
  ('double-burger-deal', 'special-offers', 'MENU-double-burger-deal', 'Double Burger Deal', '', '/images/food/double-burger-deal.webp', 249000, 12, 0, 0, '')
ON CONFLICT(id) DO UPDATE SET
  price=CASE WHEN products.full_price=excluded.price THEN excluded.price-5000 ELSE excluded.price END,
  image=CASE WHEN products.image='' THEN excluded.image ELSE products.image END,
  available=1
WHERE products.retired=0 AND products.available=0 AND products.price=0 AND products.sale_price IS NULL;

UPDATE products SET full_price=
  CASE WHEN coalesce(sale_price, price)=100000000 THEN 99995000
       ELSE min(100000000, max(price + 5000, ((price * 3 + 5000) / 10000) * 5000))
  END
WHERE retired=0 AND price>0 AND full_price IS NULL;
