ALTER TABLE products ADD COLUMN retired INTEGER NOT NULL DEFAULT 0 CHECK(retired IN (0, 1));

UPDATE products
SET retired=1, available=0
WHERE category_id='pizza' OR lower(name) LIKE '%pizza%' OR id IN (
  'weekend-pizza-deal', 'double-cheese-burger', 'spicy-chicken-burger',
  'veggie-burger', 'spicy-shawarma', 'falafel-shawarma', 'fried-chicken',
  'hot-chicken-wings', 'grilled-chicken-sandwich', 'cheese-toastie',
  'tuna-sandwich', 'chicken-alfredo', 'tomato-basil-pasta',
  'loaded-cheese-fries', 'chicken-samosas', 'onion-rings', 'garlic-bread',
  'vanilla-sundae', 'caramel-pudding'
);

UPDATE categories SET active=0 WHERE id='pizza'
  OR (id='snacks' AND NOT EXISTS (
    SELECT 1 FROM products WHERE category_id='snacks' AND retired=0
  ));

INSERT OR IGNORE INTO categories(id,name) VALUES
  ('pasta','Pasta'),
  ('noodles','Noodles'),
  ('desserts','Desserts'),
  ('fried-chicken','Fried Chicken');

UPDATE products SET name='Brownie' WHERE id='chocolate-brownie';

-- New dishes remain browse-only until staff enter prices and enable ordering.
INSERT OR IGNORE INTO products(id,category_id,sku,name,image,price,minutes,available) VALUES
  ('chicken-pasta','pasta','CAFE-CHICKEN-PASTA','Chicken Pasta','',0,15,0),
  ('chicken-noodles','noodles','CAFE-CHICKEN-NOODLES','Chicken Noodles','',0,15,0),
  ('chocolate-brownie','desserts','CAFE-BROWNIE','Brownie','/images/food/chocolate-brownie.webp',0,5,0),
  ('dream-cake','desserts','CAFE-DREAM-CAKE','Dream Cake','',0,5,0),
  ('brownie-bites','desserts','CAFE-BROWNIE-BITES','Brownie Bites','',0,5,0),
  ('red-velvet-cake','desserts','CAFE-RED-VELVET-CAKE','Red Velvet Cake','',0,5,0),
  ('wattilappam','desserts','CAFE-WATTILAPPAM','Wattilappam','',0,5,0),
  ('bbq-quarter','fried-chicken','CAFE-BBQ-QUARTER','BBQ Quarter','',0,20,0);
