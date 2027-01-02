ALTER TABLE products ADD COLUMN full_price INTEGER
  CHECK(full_price BETWEEN 0 AND 100000000 AND full_price <> coalesce(sale_price, price));
