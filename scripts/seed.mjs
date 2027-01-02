import { randomBytes } from "node:crypto";
import { executeLocal, literal } from "./local-db.mjs";
import previewCatalog from "../apps/web/src/menu-preview.json" with { type: "json" };
const slug = (value) =>
  value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/-$/, "");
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
executeLocal(food.join("\n"));
