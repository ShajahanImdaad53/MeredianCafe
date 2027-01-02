import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { CategoryPhoto, DishPhoto, ProductPhotos } from "./catalog-photos";
import { portionNames, type InquiryLine, type PortionSize } from "./data";
import { cafePhone, cafePhoneLink, whatsappLink } from "./cafe-contact";
import { DishCard } from "./dish-card";
import previewCatalog from "./menu-preview.json";

const catalog: {
  id: string;
  name: string;
  items: {
    id?: string;
    name: string;
    image?: string;
    description?: string;
    popular?: boolean;
    featured?: boolean;
  }[];
}[] = previewCatalog;
export const previewCategories = catalog.map(({ id, name }) => ({ id, name }));

const dishId = (name: string) => name.toLowerCase().replace(/[^a-z0-9]+/g, "-");

const retiredDishes = new Set([
  "weekend-pizza-deal", "double-cheese-burger", "spicy-chicken-burger",
  "veggie-burger", "spicy-shawarma", "falafel-shawarma", "fried-chicken",
  "hot-chicken-wings", "grilled-chicken-sandwich", "cheese-toastie",
  "tuna-sandwich", "chicken-alfredo", "tomato-basil-pasta", "loaded-cheese-fries",
  "chicken-samosas", "onion-rings", "garlic-bread", "vanilla-sundae",
  "caramel-pudding",
]);

export function isCustomerDish(dish: { category_id: string; id: string; name: string }) {
  return dish.category_id !== "pizza" &&
    !dish.name.toLowerCase().includes("pizza") &&
    !retiredDishes.has(dish.id);
}

export const previewProducts = catalog
  .flatMap(({ id, items }) =>
    items.map((item) => ({ ...item, id: item.id ?? dishId(item.name), category_id: id })),
  );

export const sandwichPreview =
  previewProducts.filter((item) => item.category_id === "sandwiches" && item.featured);

export function PreviewDish({
  id,
  addToCart,
}: {
  id: string;
  addToCart: (line: InquiryLine) => void;
}) {
  const [size, setSize] = useState<PortionSize>("normal");
  const [query] = useSearchParams();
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
          <div className="product-copy">
            <h1 className="product-title">{item.name}</h1>
            {item.description && <p>{item.description}</p>}
            <fieldset id="dish-order">
              <legend>Portion size</legend>
              <div className="inline">
                {(["normal", "full"] as const).map((portion) => (
                  <button
                    key={portion}
                    type="button"
                    className={size === portion ? "button" : "button secondary"}
                    aria-pressed={size === portion}
                    onClick={() => setSize(portion)}
                  >
                    {portionNames[portion]}
                  </button>
                ))}
              </div>
            </fieldset>
            <p role="status">
              The cafe confirms prices and availability on WhatsApp.
            </p>
            <div className="inline product-actions" data-action={query.get("action")}>
              <button type="button" className="button" onClick={() => addToCart({ productId: id, size, quantity: 1 })}>
                Add to cart
              </button>
              <a
                className="button whatsapp-buy"
                aria-describedby="preview-order-channel"
                href={whatsappLink(`Hello Meridien Cafe, what is the price and takeaway availability for ${item.name} (${portionNames[size]})?`)}
              >
                Buy now
              </a>
            </div>
            <p id="preview-order-channel" className="meta">
              WhatsApp or call <a href={cafePhoneLink}>{cafePhone}</a>
            </p>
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
          {catalog.map(({ id, name }) => (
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
        <div className="food-grid">
          {items.map((item) => <DishCard key={item.id} item={item} />)}
        </div>
        </section>
      ))}
    </section>
  );
}
