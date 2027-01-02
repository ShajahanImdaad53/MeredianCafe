-- Add concise descriptions without replacing copy already saved by staff.
WITH menu_descriptions(id, description) AS (
  VALUES
    ('crispy-chicken-burger', 'Golden fried chicken, crisp slaw and a toasted brioche bun.'),
    ('chicken-shawarma', 'Warm flatbread with spiced chicken, salad and garlic sauce.'),
    ('crispy-chicken-bucket', 'A bucket of golden fried chicken to share.'),
    ('crispy-chicken-small', 'A small serving of golden, crunchy fried chicken.'),
    ('crispy-chicken-medium', 'A medium serving of crispy fried chicken.'),
    ('crispy-chicken-large', 'A large serving of crispy fried chicken.'),
    ('crispy-wings', 'Chicken wings fried until golden and crisp.'),
    ('bbq-quarter', 'A quarter chicken grilled with a smoky barbecue glaze.'),
    ('chicken-kottu', 'Chopped roti tossed with vegetables, spices and chicken.'),
    ('cheese-kottu', 'Chopped roti tossed with vegetables and melted cheese.'),
    ('vegetable-kottu', 'Chopped roti stir-fried with vegetables and spices.'),
    ('special-nasi-goreng', 'Indonesian-style fried rice with a savory blend of spices.'),
    ('chicken-fried-rice', 'Wok-fried rice tossed with chicken and vegetables.'),
    ('egg-fried-rice', 'Fried rice tossed with egg and vegetables.'),
    ('vegetable-fried-rice', 'Wok-fried rice with a mix of vegetables.'),
    ('arabian-sandwich', 'An Arabian-style sandwich with a seasoned filling.'),
    ('bread-chicken', 'Soft bread filled with seasoned chicken.'),
    ('chicken-layer', 'Seasoned chicken layered between toasted bread.'),
    ('french-chicken', 'A toasted French-style sandwich with chicken filling.'),
    ('naan-chicken', 'Soft naan wrapped around a seasoned chicken filling.'),
    ('chicken-pasta', 'Pasta tossed with chicken in a savory sauce.'),
    ('spicy-chicken-pasta', 'Pasta and chicken tossed in a spicy sauce.'),
    ('chicken-noodles', 'Stir-fried noodles tossed with chicken and vegetables.'),
    ('french-fries', 'Golden potato fries with a crisp bite.'),
    ('chili-garlic-fries', 'Crispy fries tossed with chili and garlic.'),
    ('chocolate-brownie', 'A rich chocolate brownie with a fudgy center.'),
    ('dream-cake', 'Layers of rich chocolate cake and smooth chocolate filling.'),
    ('brownie-bites', 'Bite-sized pieces of fudgy chocolate brownie.'),
    ('red-velvet-cake', 'Soft red velvet sponge layered with creamy frosting.'),
    ('wattilappam', 'A Sri Lankan coconut custard sweetened with jaggery.'),
    ('chocolate-milkshake', 'Chocolate blended with chilled milk and ice cream.'),
    ('vanilla-milkshake', 'A cold, creamy vanilla milkshake.'),
    ('strawberry-milkshake', 'A creamy milkshake with a sweet strawberry flavor.'),
    ('mango-juice', 'A chilled mango drink with a sweet tropical flavor.'),
    ('lime-juice', 'A chilled lime drink with a bright citrus taste.'),
    ('pineapple-juice', 'A chilled pineapple drink with a sweet, tangy taste.'),
    ('cola', 'A chilled, fizzy cola.'),
    ('ginger-beer', 'A fizzy soft drink with a warming ginger kick.'),
    ('sparkling-water', 'Chilled water with refreshing bubbles.'),
    ('chicken-burger-combo', 'A chicken burger served with fries.'),
    ('shawarma-and-fries', 'Chicken shawarma served with crispy fries.'),
    ('kottu-lunch-combo', 'A lunch combo with kottu as the main dish.'),
    ('chicken-and-fries-deal', 'Crispy fried chicken served with golden fries.'),
    ('double-burger-deal', 'Two burgers in one meal deal.')
)
UPDATE products
SET description = menu_descriptions.description
FROM menu_descriptions
WHERE products.id = menu_descriptions.id
  AND products.retired=0
  AND trim(products.description, char(9) || char(10) || char(13) || ' ') IN (
    '', 'Prepared to order. Ask our team about ingredients.'
  );
