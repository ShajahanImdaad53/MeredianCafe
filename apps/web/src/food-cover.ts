const categories = new Set([
  "burgers",
  "pizza",
  "shawarma",
  "fried-chicken",
  "kottu",
  "fried-rice",
  "sandwiches",
  "pasta",
  "french-fries",
  "snacks",
  "desserts",
  "milkshakes",
  "juices",
  "soft-drinks",
  "combo-meals",
  "special-offers",
]);

export function foodCover(category: string, image = "") {
  return (
    image ||
    `/images/covers/${categories.has(category) ? category : "combo-meals"}.webp`
  );
}
