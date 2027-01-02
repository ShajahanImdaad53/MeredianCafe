import { useState, type ComponentProps } from "react";
import { foodCover } from "./food-cover";
import previewCatalog from "./menu-preview.json";

const catalog: { items: { id?: string; name: string; image?: string }[] }[] =
  previewCatalog;
const bundledPhotos = new Map(
  catalog.flatMap(({ items }) =>
    items.map(({ id, name, image }) =>
      [id ?? name.toLowerCase().replace(/[^a-z0-9]+/g, "-"), image] as const,
    ),
  ),
);

type PhotoProps = Omit<ComponentProps<"img">, "src" | "onError"> & {
  dish: { id: string; category_id: string; image?: string };
};

export function DishPhoto({ dish, ...props }: PhotoProps) {
  const sources = [...new Set(
    [dish.image, bundledPhotos.get(dish.id), foodCover(dish.category_id)].filter(
      (source): source is string => Boolean(source?.trim()),
    ),
  )];
  return <FallbackPhoto key={JSON.stringify(sources)} sources={sources} {...props} />;
}

function FallbackPhoto({
  sources,
  ...props
}: Omit<PhotoProps, "dish"> & { sources: string[] }) {
  const [index, setIndex] = useState(0);
  return (
    <img
      {...props}
      src={sources[index]}
      onError={() => setIndex(Math.min(index + 1, sources.length - 1))}
    />
  );
}

export function CategoryPhoto({ category }: { category?: string }) {
  if (category !== "fried-rice") return null;
  return (
    <img
      className="category-feature-photo"
      src="/images/covers/fried-rice-cafe.webp"
      alt="Fried rice served with lime and coriander"
      width="1000"
      height="561"
    />
  );
}

export function ProductPhotos({ id }: { id: string }) {
  if (id !== "fried-chicken") return null;
  return (
    <div className="product-photo-gallery" role="group" aria-label="More fried chicken photos">
      <img src="/images/food/crispy-chicken-medium.webp" alt="A golden piece of crispy fried chicken" loading="lazy" />
      <img src="/images/food/crispy-chicken-small.webp" alt="Crispy fried chicken pieces served with sauce" loading="lazy" />
    </div>
  );
}
