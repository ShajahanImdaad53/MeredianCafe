import { useState } from "react";
import { Link } from "react-router-dom";
import { CategoryPhoto, DishPhoto, ProductPhotos } from "./catalog-photos";
import previewCatalog from "./menu-preview.json";

const catalog: {
  id: string;
  name: string;
  items: {
    name: string;
    image?: string;
    description?: string;
    popular?: boolean;
    featured?: boolean;
  }[];
}[] = previewCatalog;

const dishId = (name: string) => name.toLowerCase().replace(/[^a-z0-9]+/g, "-");

export function isCustomerDish(dish: { category_id: string; id: string }) {
  return dish.category_id !== "pizza" && dish.id !== "weekend-pizza-deal";
}

export const previewProducts = catalog
  .flatMap(({ id, items }) =>
    items.map((item) => ({ ...item, id: dishId(item.name), category_id: id })),
  )
  .filter(isCustomerDish);

export function PreviewProductGrid({ items }: { items: typeof previewProducts }) {
  return (
    <div className="food-grid">
      {items.map((item) => (
        <Link className="food-card" key={item.id} to={`/product/${item.id}?preview=1`}>
          <DishPhoto dish={item} alt="" loading="lazy" />
          <div className="food-info">
            <h3>{item.name}</h3>
            {item.description && <p>{item.description}</p>}
          </div>
        </Link>
      ))}
    </div>
  );
}

export const sandwichPreview =
  catalog.find(({ id }) => id === "sandwiches")?.items.flatMap((item) =>
    item.featured ? [{ ...item, id: dishId(item.name) }] : [],
  ) ?? [];

export function PreviewDish({ id }: { id: string }) {
  const item = previewProducts.find((product) => product.id === id);
  return (
    <section className="shell section">
      <Link to="/menu?view=all">Back to menu</Link>
      {item ? (
        <div className="product-layout">
          <div>
            <DishPhoto
              className="product-image"
              dish={item}
              alt={item.name}
            />
            <ProductPhotos id={id} />
          </div>
          <div>
            <h1 className="product-title">{item.name}</h1>
            {item.description && <p>{item.description}</p>}
            <p role="status">
              Sample menu. Live price and availability are unknown.
            </p>
            <a
              className="button whatsapp-buy"
              href={`https://wa.me/94779119797?text=${encodeURIComponent(`Hello Meridien Cafe, is ${item.name} available for takeaway?`)}`}
            >
              Ask on WhatsApp
            </a>
          </div>
        </div>
      ) : (
        <p>Dish not found.</p>
      )}
    </section>
  );
}

export function MenuPreview({
  category,
  offers,
  popular,
}: {
  category?: string;
  offers: boolean;
  popular: boolean;
}) {
  const [search, setSearch] = useState("");
  const query = search.trim().toLowerCase();
  const groups = catalog
    .filter(({ id }) => id !== "pizza")
    .filter(({ id }) =>
      offers
        ? ["combo-meals", "special-offers"].includes(id)
        : !category || id === category,
    )
    .map((group) => ({
      ...group,
      items: previewProducts.filter(
        (item) =>
          item.category_id === group.id &&
          (!popular || item.popular) && item.name.toLowerCase().includes(query),
      ),
    }))
    .filter(({ items }) => items.length > 0);

  return (
    <section className="shell section">
      <header className="menu-catalog-header">
        <div>
          <h1>
            {offers ? "Offers and combos" : popular ? "Popular dishes" : "Menu"}
          </h1>
          <p role="status">
            Sample menu. Live prices and ordering are currently unavailable.
          </p>
        </div>
        <label>
          Search dishes
          <input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </label>
      </header>
      <CategoryPhoto category={category} />
      <nav className="chips" aria-label="Menu collections">
        <Link to="/menu">All dishes</Link>
        <Link to="/menu?view=popular">Popular</Link>
        <Link to="/offers">Offers and combos</Link>
      </nav>
      {!offers && !popular && (
        <nav className="chips" aria-label="Menu categories">
          {catalog.filter(({ id }) => id !== "pizza").map(({ id, name }) => (
            <Link
              key={id}
              to={`/menu/${id}`}
              aria-current={id === category ? "page" : undefined}
            >
              {name}
            </Link>
          ))}
        </nav>
      )}
      {groups.length === 0 && <p>No dishes found.</p>}
      {groups.map(({ id, name, items }) => (
        <section key={id} aria-labelledby={`preview-${id}`}>
          <h2 id={`preview-${id}`}>{name}</h2>
          <PreviewProductGrid items={items} />
        </section>
      ))}
    </section>
  );
}
