import { randomBytes } from "node:crypto";
import { executeLocal, literal } from "./local-db.mjs";
import previewCatalog from "../apps/web/src/menu-preview.json" with { type: "json" };
const catalog = [
  [
    "Burgers",
    ["Crispy Chicken Burger", 1190],
  ],
  [
    "Shawarma",
    ["Chicken Shawarma", 1090],
  ],
  [
    "Fried Chicken",
    ["Crispy Chicken Bucket", 2990],
  ],
  [
    "Kottu",
    ["Chicken Kottu", 1390],
    ["Cheese Kottu", 1590],
    ["Vegetable Kottu", 1090],
  ],
  [
    "Fried Rice",
    ["Chicken Fried Rice", 1290],
    ["Egg Fried Rice", 990],
    ["Vegetable Fried Rice", 1090],
  ],
  [
    "Sandwiches",
  ],
  [
    "Pasta",
    ["Spicy Chicken Pasta", 1690],
  ],
  [
    "French Fries",
    ["French Fries", 590],
    ["Chili Garlic Fries", 720],
  ],
  [
    "Milkshakes",
    ["Chocolate Milkshake", 790],
    ["Vanilla Milkshake", 750],
    ["Strawberry Milkshake", 780],
  ],
  [
    "Juices",
    ["Mango Juice", 580],
    ["Lime Juice", 450],
    ["Pineapple Juice", 550],
  ],
  [
    "Soft Drinks",
    ["Cola", 320],
    ["Ginger Beer", 360],
    ["Sparkling Water", 390],
  ],
  [
    "Combo Meals",
    ["Chicken Burger Combo", 1790],
    ["Shawarma and Fries", 1590],
    ["Kottu Lunch Combo", 1690],
  ],
  [
    "Special Offers",
    ["Chicken and Fries Deal", 1490],
    ["Double Burger Deal", 2490],
  ],
];
const slug = (value) =>
  value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/-$/, "");
const descriptions = {
  "crispy-chicken-burger":
    "Golden fried chicken, crisp slaw and a toasted brioche bun.",
  "chicken-shawarma":
    "Warm flatbread with spiced chicken, salad and garlic sauce.",
  "chicken-kottu": "Chopped roti tossed with vegetables, spices and chicken.",
  "chocolate-milkshake": "Chocolate blended with chilled milk and ice cream.",
};
const veggie =
  /veggie|vegetable|margherita|falafel|toastie|tomato basil|fries|onion rings|garlic bread|brownie|sundae|pudding|shake|juice|cola|ginger beer|sparkling water/i;
const popular = new Set([
  "crispy-chicken-burger",
  "chicken-shawarma",
  "chicken-kottu",
  "chocolate-milkshake",
]);
const photos = new Map(
  previewCatalog.flatMap(({ items }) =>
    items
      .filter(({ image }) => image)
      .map(({ id, name, image }) => [id ?? slug(name), image]),
  ),
);
const photoPath = (id) => photos.get(id) ?? "";
const food = [];
function insert(table, columns, values) {
  return (
    "INSERT OR IGNORE INTO " +
    table +
    "(" +
    columns.join(",") +
    ") VALUES (" +
    values
      .map((x) =>
        x === null ? "NULL" : typeof x === "number" ? x : literal(x),
      )
      .join(",") +
    ");"
  );
}
for (const [name, ...items] of catalog) {
  const cat = slug(name);
  food.push(insert("categories", ["id", "name"], [cat, name]));
  for (const [item, price] of items) {
    const id = slug(item);
    food.push(
      insert(
        "products",
        [
          "id",
          "category_id",
          "sku",
          "name",
          "description",
          "image",
          "price",
          "sale_price",
          "minutes",
          "bestseller",
          "vegetarian",
          "allergens",
        ],
        [
          id,
          cat,
          "DEMO-" + id,
          item,
          descriptions[id] ||
            "Prepared to order. Ask our team about ingredients.",
          photoPath(id),
          price * 100,
          cat === "special-offers" ? (price - 200) * 100 : null,
          ["soft-drinks", "juices", "milkshakes"].includes(cat) ? 5 : 12,
          Number(popular.has(id)),
          Number(veggie.test(item)),
          id === "crispy-chicken-burger" ? "Wheat, egg, milk" : "",
        ],
      ),
    );
  }
}
for (let i = 1; i <= 20; i++) {
  const number = String(i).padStart(2, "0");
  food.push(
    insert(
      "restaurant_tables",
      ["id", "number", "capacity", "qr"],
      [
        "table-" + number,
        number,
        i % 4 === 0 ? 6 : 4,
        randomBytes(18).toString("hex"),
      ],
    ),
  );
}
for (const [id, name, price, group] of [
  ["cheese", "Extra cheese", 15000, ""],
  ["chicken", "Extra chicken", 28000, ""],
  ["mild", "Mild spice", 0, "spice"],
  ["medium", "Medium spice", 0, "spice"],
  ["hot", "Hot spice", 0, "spice"],
  ["garlic", "Garlic sauce", 5000, "sauce"],
  ["chili", "Chili sauce", 5000, "sauce"],
  ["no-slaw", "Remove slaw", 0, ""],
]) {
  food.push(
    insert(
      "customization_options",
      ["id", "product_id", "name", "price", "option_group"],
      [id, "crispy-chicken-burger", name, price, group],
    ),
  );
}
food.push(
  insert(
    "suppliers",
    ["id", "name"],
    ["demo-supplier", "Demo Produce Supplier"],
  ),
  insert(
    "ingredients",
    ["id", "name", "unit", "cost", "supplier_id"],
    ["demo-bun", "Burger bun", "each", 8500, "demo-supplier"],
  ),
  insert(
    "ingredients",
    ["id", "name", "unit", "cost", "supplier_id"],
    ["demo-chicken", "Chicken", "gram", 180, "demo-supplier"],
  ),
  insert(
    "inventory",
    ["ingredient_id", "quantity", "threshold"],
    ["demo-bun", 200, 15],
  ),
  insert(
    "inventory",
    ["ingredient_id", "quantity", "threshold"],
    ["demo-chicken", 24000, 2000],
  ),
  insert(
    "recipe_ingredients",
    ["product_id", "ingredient_id", "quantity"],
    ["crispy-chicken-burger", "demo-bun", 1],
  ),
  insert(
    "recipe_ingredients",
    ["product_id", "ingredient_id", "quantity"],
    ["crispy-chicken-burger", "demo-chicken", 150],
  ),
  insert(
    "coupons",
    ["id", "label", "discount_bps"],
    ["DEMO10", "Development sample discount", 1000],
  ),
  insert(
    "orders",
    ["id", "number", "request_key", "status", "subtotal", "total", "estimate"],
    ["demo-order", "MC-DEMO", "demo-order", "completed", 119000, 119000, 12],
  ),
  insert(
    "order_items",
    ["id", "order_id", "product_id", "name", "allergens", "quantity", "price"],
    [
      "demo-item",
      "demo-order",
      "crispy-chicken-burger",
      "Crispy Chicken Burger",
      "Wheat, egg, milk",
      1,
      119000,
    ],
  ),
  `INSERT INTO payments(id,order_id,method,amount,reference)
    SELECT 'demo-payment','demo-order','cash',119000,'DEMO-TRANSACTION'
    WHERE NOT EXISTS (SELECT 1 FROM payments WHERE id='demo-payment');`,
  insert(
    "reviews",
    ["order_id", "stars", "food", "service", "comment", "approved", "sample"],
    [
      "demo-order",
      5,
      5,
      5,
      "Sample feedback for the development storefront.",
      1,
      1,
    ],
  ),
);
for (const id of photos.keys()) {
  food.push(
    "UPDATE products SET image=" +
      literal(photoPath(id)) +
      " WHERE id=" +
      literal(id) +
      " AND sku LIKE 'DEMO-%' AND image='';",
  );
}
// Sample prices for local ordering. Preserve any Full prices entered by staff.
food.push(`UPDATE products SET full_price=min(100000000, price + max(1, price / 2))
  WHERE retired=0 AND price>0 AND full_price IS NULL AND coalesce(sale_price, price)<100000000;`);
executeLocal(food.join("\n"));
