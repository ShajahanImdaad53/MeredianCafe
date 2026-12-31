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

const cafeCategoryCovers: Record<string, string> = {
  "fried-chicken": "/images/covers/crispy-wings-cafe.webp",
  "fried-rice": "/images/covers/special-naasi.webp",
};

export function foodCover(category: string, image = "") {
  return (
    image ||
    cafeCategoryCovers[category] ||
    `/images/covers/${categories.has(category) ? category : "combo-meals"}.webp`
  );
}
