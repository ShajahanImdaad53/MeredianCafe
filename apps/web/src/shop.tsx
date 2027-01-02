import { OnlinePayment } from "./online-payment";
import {
  isCustomerDish,
  MenuPreview,
  PreviewDish,
  previewCategories,
  previewProducts,
  sandwichPreview,
} from "./menu-preview";
import { foodCover } from "./food-cover";
import { CategoryPhoto, DishPhoto, ProductPhotos } from "./catalog-photos";
import { HomeFeature } from "./home-feature";
import { WhatsAppOrder } from "./whatsapp-order";
import { DishCard, type DishCardItem } from "./dish-card";
import { cafePhone, cafePhoneLink, whatsappLink } from "./cafe-contact";

import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type Dispatch,
  type FormEvent,
  type SetStateAction,
} from "react";
import {
  Link,
  Route,
  Routes,
  useNavigate,
  useParams,
  useSearchParams,
} from "react-router-dom";
import {
  ArrowRight,
  MessageCircle,
  Phone,
  Search,
  ShoppingBag,
} from "lucide-react";
import { motion } from "framer-motion";
import {
  api,
  currency,
  date,
  portionNames,
  saved,
  stages,
  title,
  translated,
  useData,
  type CartLine,
  type Guest,
  type InquiryLine,
  type Menu,
  type Order,
  type PortionSize,
} from "./data";
export type Shop = {
  menu: Menu | null;
  loadError: string;
  cart: CartLine[];
  setCart: Dispatch<SetStateAction<CartLine[]>>;
  inquiries: InquiryLine[];
  setInquiries: Dispatch<SetStateAction<InquiryLine[]>>;
  lang: string;
  copy: Record<string, string>;
  online: boolean;
};
export function ErrorText({ message }: { message: string }) {
  return message ? (
    <p className="error" role="alert">
      {message}
    </p>
  ) : null;
}
export function Loading() {
  return <div className="skeleton" role="status" aria-label="Loading" />;
}
function Grid({ items }: { items: DishCardItem[] }) {
  return items.length ? (
    <div className="food-grid">
      {items.map((item) => <DishCard key={item.id} item={item} />)}
    </div>
  ) : (
    <p className="empty">No matching dishes.</p>
  );
}
function restaurantDetails(menu: Menu | null) {
  let details: Record<string, string> = {};
  try {
    details = JSON.parse(menu?.settings.details || "{}");
  } catch {
    /* Invalid settings fall back to the placeholder. */
  }
  return details;
}
function Home({ shop }: { shop: Shop }) {
  const source = shop.menu;
  const details = restaurantDetails(source);
  const liveProducts = (source?.products ?? [])
    .filter(isCustomerDish)
    .map((item) => translated(item, shop.lang));
  const liveById = new Map(liveProducts.map((item) => [item.id, item]));
  const catalog = new Map<string, DishCardItem>([
    ...previewProducts.map((item) => [item.id, item] as const),
    ...liveProducts.map((item) => [item.id, item] as const),
  ]);
  const popular = [
    "crispy-chicken-burger", "chicken-kottu", "chicken-shawarma", "chocolate-brownie",
  ].flatMap((id) => {
    const dish = catalog.get(id);
    return dish ? [dish] : [];
  });
  const categories = ["kottu", "fried-rice", "fried-chicken", "desserts"];
  return (
    <>
      <section className="hero shell">
        <div className="hero-copy">
          <p className="hero-kicker">Meridien Cafe</p>
          <h1>A table for <em>good taste.</em></h1>
          <p className="hero-description">
            Kottu, crispy chicken, cafe sandwiches and desserts for dine-in or takeaway.
          </p>
          <div className="inline">
            <Link className="button" to="/menu?view=all">
              View full menu <ArrowRight size={19} aria-hidden="true" />
            </Link>
            <a className="button secondary" href={cafePhoneLink}>
              <Phone size={17} aria-hidden="true" /> {cafePhone}
            </a>
          </div>
        </div>
        <HomeFeature products={[...catalog.values()]} />
      </section>

      <section className="shell home-section" aria-labelledby="home-popular">
        <div className="section-head">
          <h2 id="home-popular">Popular picks</h2>
          <Link to="/menu?view=all">Explore the menu <ArrowRight size={17} /></Link>
        </div>
        <Grid items={popular} />
      </section>

      <section className="shell home-section" aria-labelledby="home-categories">
        <div className="section-head">
          <h2 id="home-categories">Browse by category</h2>
          <Link to="/menu">All categories <ArrowRight size={17} /></Link>
        </div>
        <div className="home-category-grid">
          {categories.map((id) => (
            <Link className="home-category" to={`/menu/${id}`} key={id}>
              <img src={foodCover(id)} alt="" loading="lazy" />
              <span>{previewCategories.find((category) => category.id === id)?.name}<ArrowRight size={17} /></span>
            </Link>
          ))}
        </div>
      </section>

      <section className="shell home-section" aria-labelledby="home-sandwiches">
        <div className="section-head">
          <h2 id="home-sandwiches">Cafe sandwiches</h2>
          <Link to="/menu/sandwiches">View sandwiches <ArrowRight size={17} /></Link>
        </div>
        <Grid items={sandwichPreview.map((item) => liveById.get(item.id) ?? item)} />
      </section>

      <section className="shell home-section home-feature-grid" aria-label="Offers and contact">
        <article className="home-feature-panel">
          <img src="/images/food/chicken-burger-combo.webp" alt="" loading="lazy" />
          <div>
            <h2>Combos and offers</h2>
            <Link className="button" to="/offers">See offers <ArrowRight size={18} /></Link>
          </div>
        </article>
        <article className="home-contact-panel">
          <h2>Visit the cafe</h2>
          {details.hours && <p>{details.hours}</p>}
          {details.address && <p>{details.address}</p>}
          <div className="inline">
            <a className="button secondary" href={cafePhoneLink}>
              <Phone size={17} aria-hidden="true" /> {cafePhone}
            </a>
            <a className="button whatsapp-buy" href={whatsappLink("Hello Meridien Cafe!")}>
              <MessageCircle size={17} aria-hidden="true" /> WhatsApp
            </a>
          </div>
          <Link to="/contact">Contact and location <ArrowRight size={17} /></Link>
        </article>
      </section>

      {source?.reviews.length ? (
        <section className="shell home-section" aria-labelledby="home-reviews">
          <h2 id="home-reviews">Customer reviews</h2>
          <div className="summary-grid">
            {source.reviews.map((review, index) => (
              <article key={index} className="panel">
                <strong>{review.stars} / 5 {review.sample ? "? Sample review" : ""}</strong>
                <p>{review.comment}</p>
              </article>
            ))}
          </div>
        </section>
      ) : null}
    </>
  );
}
function TableJoin({ online }: { online: boolean }) {
  const [query] = useSearchParams();
  const qr = query.get("table");
  const guest = useData<Guest>("/table");
  const table = useData<{ number: string }>(
    qr ? "/table/" + encodeURIComponent(qr) : "",
  );
  const [message, setMessage] = useState("");
  async function join(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setMessage("");
    try {
      await api("/table/join", "POST", {
        qr,
        code: new FormData(e.currentTarget).get("code"),
      });
      guest.reload();
    } catch (error) {
      setMessage((error as Error).message);
    }
  }
  async function request(kind: string) {
    try {
      await api("/requests", "POST", { kind });
      setMessage(
        kind === "bill" ? "Bill requested." : "A waiter has been notified.",
      );
    } catch (error) {
      setMessage((error as Error).message);
    }
  }
  if (!qr && !guest.data?.active) return null;
  return (
    <section className="panel table-join">
      <ErrorText message={table.error} />
      {guest.data?.active &&
      (!qr || guest.data.number === table.data?.number) ? (
        <>
          <strong>Dining at table {guest.data.number}</strong>
          <div className="inline">
            <button
              disabled={!online}
              onClick={() => void request("assistance")}
            >
              Call waiter
            </button>
            <button disabled={!online} onClick={() => void request("bill")}>
              Request bill
            </button>
          </div>
        </>
      ) : (
        table.data && (
          <form className="inline" onSubmit={join}>
            <strong>Join table {table.data.number}</strong>
            <label>
              Code from your waiter
              <input
                name="code"
                inputMode="numeric"
                pattern="[0-9]{6}"
                required
              />
            </label>
            <button className="button" disabled={!online}>
              Join table
            </button>
          </form>
        )
      )}
      {message && <p role="status">{message}</p>}
    </section>
  );
}
function MenuPage({ shop, offers = false }: { shop: Shop; offers?: boolean }) {
  const { category } = useParams();
  const [params] = useSearchParams();
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState("featured");
  const [available, setAvailable] = useState(false);
  const [limit, setLimit] = useState("");
  const popular = !category && !offers && params.get("view") === "popular";
  if (!shop.menu && shop.loadError) {
    return (
      <MenuPreview
        key={category ?? String(offers)}
        category={category}
        offers={offers}
        popular={popular}
      />
    );
  }
  const browseCategories =
    !category && !offers && !params.has("view") && !params.has("table");
  const categories = [
    ...new Map([
      ...previewCategories,
      ...(shop.menu?.categories ?? []).filter(({ id }) => id !== "pizza"),
    ].map((entry) => [entry.id, entry])).values(),
  ];
  const liveIds = new Set(shop.menu?.products.map(({ id }) => id));
  const unpricedProducts = !available && !limit && sort === "featured"
    ? previewProducts.filter((item) =>
        !liveIds.has(item.id) &&
        (!category || item.category_id === category) &&
        (!popular || item.popular) &&
        (!offers || ["combo-meals", "special-offers"].includes(item.category_id)) &&
        item.name.toLowerCase().includes(search.trim().toLowerCase()),
      )
    : [];
  const products = (shop.menu?.products || [])
    .filter(isCustomerDish)
    .map((p) => translated(p, shop.lang))
    .filter(
      (p) =>
        (!category || p.category_id === category) &&
        (!popular || p.bestseller) &&
        (!offers ||
          p.sale_price !== null ||
          ["combo-meals", "special-offers"].includes(p.category_id)) &&
        (!available || p.in_stock) &&
        (!limit || (p.sale_price ?? p.price) <= Number(limit) * 100) &&
        (p.name + " " + p.description)
          .toLocaleLowerCase()
          .includes(search.toLocaleLowerCase()),
    );
  if (sort === "low")
    products.sort(
      (a, b) => (a.sale_price ?? a.price) - (b.sale_price ?? b.price),
    );
  if (sort === "high")
    products.sort(
      (a, b) => (b.sale_price ?? b.price) - (a.sale_price ?? a.price),
    );
  if (sort === "fast") products.sort((a, b) => a.minutes - b.minutes);
  if (browseCategories) {
    return (
      <section className="shell section menu-catalog">
        <div className="menu-catalog-header">
          <div>
            <h1>{shop.copy.menu}</h1>
            <p>Choose a category to see dishes and prices.</p>
          </div>
          <Link className="button" to="/menu?view=all">
            View all items <ArrowRight size={18} />
          </Link>
        </div>
        <TableJoin online={shop.online} />
        <nav className="chips" aria-label="Menu collections">
          <Link to="/menu?view=popular">Popular</Link>
          <Link to="/offers">Offers and combos</Link>
        </nav>
        <ErrorText message={shop.loadError} />
        {shop.menu ? (
          <nav className="menu-category-grid" aria-label="Menu categories">
            {categories.map((cat) => (
              <Link
                className="menu-category"
                to={"/menu/" + cat.id}
                key={cat.id}
              >
                <div className="menu-category-photo">
                  <img src={foodCover(cat.id)} alt="" loading="lazy" />
                </div>
                <span>
                  {cat.name}
                  <ArrowRight aria-hidden="true" size={17} />
                </span>
              </Link>
            ))}
          </nav>
        ) : (
          !shop.loadError && <Loading />
        )}
      </section>
    );
  }
  return (
    <section className="shell section">
      <h1>
        {popular
          ? "Popular dishes"
          : offers
            ? "Offers and combos"
            : categories.find((c) => c.id === category)?.name ||
              shop.copy.menu}
      </h1>
      <CategoryPhoto category={category} />
      <TableJoin online={shop.online} />
      <ErrorText message={shop.loadError} />
      {shop.menu ? (
        <>
          <div className="chips">
            <Link to="/menu">Categories</Link>
            <Link
              className={!category && !popular && !offers ? "selected" : ""}
              to="/menu?view=all"
            >
              All dishes
            </Link>
            {categories.map((cat) => (
              <Link
                className={category === cat.id ? "selected" : ""}
                key={cat.id}
                to={"/menu/" + cat.id}
              >
                {cat.name}
              </Link>
            ))}
          </div>
          <div className="filter-bar">
            <label>
              <Search size={18} />
              <input
                aria-label={shop.copy.search}
                placeholder={shop.copy.search}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </label>
            <select
              aria-label="Sort dishes"
              value={sort}
              onChange={(e) => setSort(e.target.value)}
            >
              <option value="featured">Featured</option>
              <option value="low">Lowest price</option>
              <option value="high">Highest price</option>
              <option value="fast">Quickest preparation</option>
            </select>
            <input
              aria-label="Maximum price in LKR"
              placeholder="Max LKR"
              type="number"
              min="0"
              value={limit}
              onChange={(e) => setLimit(e.target.value)}
            />
            <label>
              <input
                type="checkbox"
                checked={available}
                onChange={(e) => setAvailable(e.target.checked)}
              />{" "}
              Available only
            </label>
          </div>
          {(products.length > 0 || unpricedProducts.length === 0) && (
            <Grid items={products} />
          )}
          {unpricedProducts.length > 0 && (
            <section aria-labelledby="menu-preview-heading">
              <h2 id="menu-preview-heading">More dishes to browse</h2>
              <p>Ask the cafe for current prices and availability.</p>
              <Grid items={unpricedProducts} />
            </section>
          )}
        </>
      ) : (
        !shop.loadError && <Loading />
      )}
    </section>
  );
}
export function moneyLine(menu: Menu | null, item: CartLine) {
  const p = menu?.products.find((x) => x.id === item.productId);
  return (
    ((item.size === "full" ? p?.full_price ?? 0 : p?.sale_price ?? p?.price ?? 0) +
      (menu?.options
        .filter((x) => item.options.includes(x.id))
        .reduce((sum, x) => sum + x.price, 0) ?? 0)) *
    item.quantity
  );
}
function ProductPage({ shop }: { shop: Shop }) {
  const { productId } = useParams();
  const suggested = useData<string[]>(
    productId
      ? "/products/" + encodeURIComponent(productId) + "/suggestions"
      : "",
  );

  const [query] = useSearchParams();
  const action = query.get("action");
  const edit = query.has("edit") ? Number(query.get("edit")) : -1;
  const current = shop.cart[edit]?.productId === productId ? shop.cart[edit] : undefined;
  const navigate = useNavigate();
  const [size, setSize] = useState<PortionSize>(current?.size ?? "normal");
  const [options, setOptions] = useState<string[]>(current?.options ?? []);
  const [quantity, setQuantity] = useState(current?.quantity ?? 1);
  const [notes, setNotes] = useState(current?.notes ?? "");
  const availabilityDialog = useRef<HTMLDialogElement>(null);
  const orderDialog = useRef<HTMLDialogElement>(null);
  const product = shop.menu?.products.find((x) => x.id === productId && isCustomerDish(x));
  const menuReady = Boolean(shop.menu || shop.loadError);
  useEffect(() => {
    if (!action || !menuReady) return;
    const frame = requestAnimationFrame(() => document.getElementById("dish-order")?.scrollIntoView({ block: "start" }));
    return () => cancelAnimationFrame(frame);
  }, [action, menuReady]);
  if (productId && ((!shop.menu && shop.loadError) || (shop.menu && !product && previewProducts.some(({ id }) => id === productId))))
    return <PreviewDish id={productId} addToCart={(line) => {
      shop.setInquiries((items) => {
        const current = items.find((item) => item.productId === line.productId && item.size === line.size);
        return current
          ? items.map((item) => item === current ? { ...item, quantity: Math.min(20, item.quantity + 1) } : item)
          : [...items, line];
      });
      navigate("/cart");
    }} />;
  if (!product)
    return (
      <section className="shell section">
        {shop.menu ? (
          <p>Dish not found.</p>
        ) : shop.loadError ? (
          <ErrorText message={shop.loadError} />
        ) : (
          <Loading />
        )}
      </section>
    );
  const p = translated(product, shop.lang);
  const line = {
    productId: p.id,
    size: Object.hasOwn(p, "full_price") ? size : undefined,
    quantity,
    options,
    notes,
  };
  const normalPrice = p.sale_price ?? p.price;
  const portionPrice = size === "full" ? p.full_price : normalPrice;
  const canOrder = Boolean(p.in_stock) && portionPrice != null;
  const available =
    shop.menu?.options.filter((x) => x.product_id === p.id) || [];
  function toggle(id: string, group: string) {
    setOptions((old) =>
      old.includes(id)
        ? old.filter((x) => x !== id)
        : [
            ...old.filter(
              (x) =>
                !group ||
                available.find((o) => o.id === x)?.option_group !== group,
            ),
            id,
          ],
    );
  }
  return (
    <section className="shell section">
      <Link to="/menu?view=all">← Back to menu</Link>
      <div className="product-layout">
        <div>
          <DishPhoto
            className="product-image"
            dish={p}
            alt={p.name}
          />
          <ProductPhotos id={p.id} />
        </div>
        <div>
          <h1 className="product-title">{p.name}</h1>
          <div className="product-summary">
            <strong className="product-price">
              {portionPrice == null ? "Unavailable" : currency(portionPrice)}
            </strong>
            <button
              type="button"
              className="availability-pill"
              data-available={Boolean(p.in_stock)}
              onClick={() => availabilityDialog.current?.showModal()}
            >
              {p.in_stock ? "Available" : "Unavailable"}
            </button>
          </div>
          {p.description && <p>{p.description}</p>}
          <p className="meta">
            {p.minutes} min · {p.vegetarian ? "Vegetarian" : "Non-vegetarian"}{" "}
            {p.portion && "· " + p.portion} {p.spice && "· " + p.spice}
          </p>
          {p.ingredients && <p>Ingredients · {p.ingredients}</p>}
          {p.allergens && <p>Allergens · {p.allergens}</p>}
          <form
            id="dish-order"
            className="form"
            onSubmit={(e) => {
              e.preventDefault();
              if (!canOrder) return;
              shop.setCart((old) =>
                current?.productId === p.id
                  ? old.map((x, i) => (i === edit ? line : x))
                  : [...old, line],
              );
              navigate("/cart");
            }}
          >
            <fieldset>
              <legend>Portion size</legend>
              <div className="inline">
                {([
                  ["normal", normalPrice],
                  ["full", p.full_price],
                ] as const).map(([value, price]) => (
                  <button
                    key={value}
                    type="button"
                    className={size === value ? "button" : "button secondary"}
                    aria-pressed={size === value}
                    disabled={price == null}
                    onClick={() => setSize(value)}
                  >
                    {portionNames[value]} · {price == null ? "Unavailable" : currency(price)}
                  </button>
                ))}
              </div>
            </fieldset>
            {available.length > 0 && (
              <fieldset>
                <legend>Customize your dish</legend>
                {available.map((x) => (
                  <label className="check" key={x.id}>
                    <input
                      type="checkbox"
                      checked={options.includes(x.id)}
                      onChange={() => toggle(x.id, x.option_group)}
                    />
                    {x.name} {x.price > 0 && "+ " + currency(x.price)}
                  </label>
                ))}
              </fieldset>
            )}
            <label>
              Quantity
              <input
                type="number"
                min="1"
                max="20"
                value={quantity}
                onChange={(e) => setQuantity(Number(e.target.value))}
                required
              />
            </label>
            <label>
              Special instructions
              <textarea
                maxLength={300}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />
            </label>
            <div className="inline product-actions" data-action={action}>
              <button className="button" disabled={!canOrder}>
                {canOrder
                  ? (edit >= 0 ? "Save changes" : "Add to cart") +
                    " · " +
                    currency(moneyLine(shop.menu, line))
                  : "Add to cart"}
              </button>
              <button
                type="button"
                className="button whatsapp-buy"
                disabled={!canOrder || !shop.online}
                onClick={(event) => {
                  if (event.currentTarget.form?.reportValidity())
                    orderDialog.current?.showModal();
                }}
              >
                Buy now
              </button>
            </div>
            <p className="meta">Questions? <a href={cafePhoneLink}>{cafePhone}</a></p>
          </form>
        </div>
      </div>
      <dialog
        ref={availabilityDialog}
        className="product-dialog"
        aria-labelledby="availability-title"
      >
        <h2 id="availability-title">
          {p.in_stock ? "Available to order" : "Currently unavailable"}
        </h2>
        <p>
          {p.in_stock
            ? `${p.name} is on the menu now.`
            : `${p.name} is unavailable right now. Browse the menu for another dish.`}
        </p>
        <form method="dialog">
          <button className="button">Back to dish</button>
        </form>
      </dialog>
      <WhatsAppOrder
        dialog={orderDialog}
        item={line}
        name={p.name + " (" + portionNames[size] + ")"}
        options={available}
        available={canOrder && shop.online}
      />
      {suggested.data?.length ? (
        <>
          <h2>Pairs well with</h2>
          <Grid
            items={suggested.data.flatMap((id) => {
              const item = shop.menu?.products.find((x) => x.id === id);
              return item && isCustomerDish(item) ? [translated(item, shop.lang)] : [];
            })}
          />
        </>
      ) : null}
    </section>
  );
}
function Cart({ shop }: { shop: Shop }) {
  if (!shop.cart.length && !shop.inquiries.length)
    return (
      <section className="shell section">
        <h1>{shop.copy.cart}</h1>
        <motion.div
          initial={{ scale: 0.98, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          className="empty"
        >
          <ShoppingBag size={44} />
          <h2>Your cart is empty</h2>
          <Link className="button" to="/menu">
            Browse menu
          </Link>
        </motion.div>
      </section>
    );
  const hasUnavailablePortion = shop.cart.some(
    (line) => line.size === "full" && shop.menu?.products.find(
      (product) => product.id === line.productId,
    )?.full_price == null,
  );
  return (
    <section className="shell section narrow">
      <h1>{shop.copy.cart}</h1>
      {shop.cart.map((x, i) => {
        const product = shop.menu?.products.find((p) => p.id === x.productId);
        return (
          <article key={i} className="panel cart-line">
            <div>
              <h3>
                {product ? translated(product, shop.lang).name : x.productId}
                {" (" + portionNames[x.size ?? "normal"] + ")"}
              </h3>
              <p>
                {shop.menu?.options
                  .filter((o) => x.options.includes(o.id))
                  .map((o) => o.name)
                  .join(", ")}
              </p>
              <Link to={"/product/" + x.productId + "?edit=" + i}>
                Edit customization
              </Link>
            </div>
            <div>
              <strong>
                {x.size === "full" && product?.full_price == null
                  ? "Full portion unavailable"
                  : currency(moneyLine(shop.menu, x))}
              </strong>
              <label>
                Quantity
                <input
                  aria-label={"Quantity for " + x.productId}
                  type="number"
                  min="1"
                  max="20"
                  value={x.quantity}
                  onChange={(e) => {
                    const quantity = Math.max(
                      1,
                      Math.min(20, Number(e.target.value)),
                    );
                    shop.setCart((old) =>
                      old.map((line, index) =>
                        index === i ? { ...line, quantity } : line,
                      ),
                    );
                  }}
                />
              </label>
              <button
                onClick={() =>
                  shop.setCart((old) => old.filter((_, index) => index !== i))
                }
              >
                Remove
              </button>
            </div>
          </article>
        );
      })}
      {shop.cart.length > 0 && <div className="panel">
        {hasUnavailablePortion ? (
          <p role="status">Edit or remove unavailable Full portions to continue.</p>
        ) : (
          <>
            <h3>
              Subtotal{" "}
              {currency(
                shop.cart.reduce((sum, x) => sum + moneyLine(shop.menu, x), 0),
              )}
            </h3>
            <Link className="button" to="/checkout">
              Go to checkout
            </Link>
          </>
        )}
      </div>}
      {shop.inquiries.length > 0 && <section className="panel inquiry-cart" aria-labelledby="inquiry-title">
        <h2 id="inquiry-title">WhatsApp order request</h2>
        <p>The cafe will confirm prices and availability for these dishes.</p>
        {shop.inquiries.map((line, index) => {
          const dish = previewProducts.find((product) => product.id === line.productId);
          const name = dish?.name ?? line.productId;
          return (
            <div className="inquiry-line" key={line.productId + ":" + line.size}>
              {dish && <DishPhoto dish={dish} alt="" loading="lazy" />}
              <div>
                <Link to={"/product/" + line.productId}>{name}</Link>
                <p>{portionNames[line.size]} · Quantity {line.quantity}</p>
              </div>
              <button type="button" className="button secondary small" onClick={() =>
                shop.setInquiries((items) => items.filter((_, itemIndex) => itemIndex !== index))
              }>Remove</button>
            </div>
          );
        })}
        <a className="button whatsapp-buy" href={whatsappLink([
          "Hello Meridien Cafe, I'd like to request these dishes for takeaway:",
          ...shop.inquiries.map((line) => {
            const dish = previewProducts.find((item) => item.id === line.productId);
            return `${line.quantity} × ${dish?.name ?? line.productId} (${portionNames[line.size]})`;
          }),
          "Please confirm prices and availability.",
        ].join("\n"))}>Send request on WhatsApp</a>
      </section>}
    </section>
  );
}
type Quote = {
  subtotal: number;
  discount: number;
  tax: number;
  service: number;
  total: number;
  estimate: number;
};
function Checkout({ shop }: { shop: Shop }) {
  const guest = useData<Guest>("/table");
  const [mode, setMode] = useState("dine-in");
  const [method, setMethod] = useState("counter");
  const [coupon, setCoupon] = useState("");
  const [notes, setNotes] = useState("");
  const [quote, setQuote] = useState<(Quote & { fingerprint: string }) | null>(
    null,
  );
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const navigate = useNavigate();
  const form = useMemo(
    () => ({
      mode, method, coupon, notes,
      items: shop.cart.map((line) => {
        const product = shop.menu?.products.find((item) => item.id === line.productId);
        return line.size === "normal" && product && !Object.hasOwn(product, "full_price")
          ? { ...line, size: undefined }
          : line;
      }),
    }),
    [mode, method, coupon, notes, shop.cart, shop.menu],
  );
  const fingerprint = JSON.stringify(form);
  const reviewed = quote?.fingerprint === fingerprint ? quote : null;
  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    const prior = saved<{ fingerprint: string; key: string } | null>(
      "mc-checkout",
      null,
    );
    const key =
      prior?.fingerprint === fingerprint ? prior.key : crypto.randomUUID();
    try {
      if (!reviewed)
        setQuote({
          ...(await api<Quote>("/checkout/quote", "POST", { ...form, key })),
          fingerprint,
        });
      else {
        localStorage.setItem(
          "mc-checkout",
          JSON.stringify({ fingerprint, key }),
        );
        const order = await api<{ id: string }>("/orders", "POST", {
          ...form,
          key,
          expectedTotal: reviewed.total,
        });
        shop.setCart([]);
        localStorage.removeItem("mc-checkout");
        navigate("/order/" + order.id);
      }
    } catch (error) {
      setError((error as Error).message);
      setQuote(null);
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="shell section narrow">
      <h1>Checkout</h1>
      {!shop.cart.length ? (
        <Link to="/menu">Add dishes from the menu</Link>
      ) : (
        <form className="form panel" onSubmit={submit}>
          <label>
            Order type
            <select value={mode} onChange={(e) => setMode(e.target.value)}>
              <option value="dine-in">Dine-in</option>
              <option value="takeaway">Takeaway</option>
            </select>
          </label>
          {mode === "dine-in" && (
            <p>
              {guest.data?.active
                ? "Table " + guest.data.number
                : "Scan your table QR and enter the code from your waiter."}
            </p>
          )}
          <label>
            Payment method
            <select value={method} onChange={(e) => setMethod(e.target.value)}>
              <option value="counter">Pay at counter</option>
              <option value="cash">Cash</option>
            </select>
          </label>
          <label>
            Coupon code
            <input
              maxLength={40}
              value={coupon}
              onChange={(e) => setCoupon(e.target.value)}
            />
          </label>
          <label>
            Order instructions
            <textarea
              value={notes}
              maxLength={500}
              onChange={(e) => setNotes(e.target.value)}
            />
          </label>
          {reviewed && (
            <dl className="pricing">
              {(
                ["subtotal", "discount", "tax", "service", "total"] as const
              ).map((key) => (
                <div key={key}>
                  <dt>{title(key)}</dt>
                  <dd>{currency(reviewed[key])}</dd>
                </div>
              ))}
              <div>
                <dt>Preparation estimate</dt>
                <dd>{reviewed.estimate} min</dd>
              </div>
            </dl>
          )}
          <ErrorText message={error} />
          <button
            className="button"
            disabled={
              busy ||
              !shop.online ||
              (mode === "dine-in" && !guest.data?.active)
            }
          >
            {busy
              ? "Please wait…"
              : reviewed
                ? "Confirm order"
                : "Review order"}
          </button>
        </form>
      )}
    </section>
  );
}
export function OrderItems({ order }: { order: Order }) {
  return (
    <ul className="order-items">
      {order.items.map((item) => (
        <li key={item.id}>
          <strong>
            {item.quantity} × {item.name}
          </strong>{" "}
          <span>{currency(item.price * item.quantity)}</span>
          <div>
            {order.options
              .filter((o) => o.item_id === item.id)
              .map((o) => o.name)
              .join(", ")}
          </div>
          {item.notes && <div>{item.notes}</div>}
          {item.allergens && <div>Allergens · {item.allergens}</div>}
        </li>
      ))}
    </ul>
  );
}
function Tracking() {
  const { orderId } = useParams();
  const { data: order, error } = useData<Order>("/orders/" + orderId, 8000);
  const step = order ? stages.indexOf(order.status) : -1;
  return (
    <section className="shell section narrow">
      <h1>{order ? "Order " + order.number : "Track order"}</h1>
      <ErrorText message={error} />
      {order ? (
        <article className="panel printable">
          <div className="inline">
            <strong>
              {order.table_number ? "Table " + order.table_number : "Takeaway"}
            </strong>
            <span>{date(order.created_at)}</span>
          </div>
          {order.status === "cancelled" ? (
            <h2>Cancelled</h2>
          ) : (
            <ol className="timeline">
              {stages.map((x, i) => (
                <li
                  className={i <= step ? "done" : ""}
                  key={x}
                  aria-current={i === step ? "step" : undefined}
                >
                  {title(x)}
                </li>
              ))}
            </ol>
          )}
          {step >= 0 && step < 3 && (
            <p>
              Estimated preparation time remaining ·{" "}
              {Math.max(
                0,
                order.estimate -
                  Math.floor((Date.now() / 1000 - order.updated_at) / 60),
              )}{" "}
              min
            </p>
          )}
          <OrderItems order={order} />
          <p>{order.notes}</p>
          <h3>Total {currency(order.total)}</h3>
          <p>
            {order.paid >= order.total
              ? "Paid"
              : "Balance due " + currency(order.total - order.paid)}
          </p>
          {order.paid < order.total && order.status !== "cancelled" && (
            <OnlinePayment order={order.id} />
          )}
          <div className="inline no-print">
            <Link className="button secondary" to="/my-orders">
              My orders
            </Link>
            {order.paid >= order.total && (
              <button onClick={() => window.print()}>
                Print / save receipt
              </button>
            )}
            {["served", "completed"].includes(order.status) && (
              <Link to={"/feedback/" + order.id}>Leave feedback</Link>
            )}
          </div>
        </article>
      ) : (
        !error && <Loading />
      )}
    </section>
  );
}
function Orders() {
  const { data, error } = useData<Order[]>("/orders");
  return (
    <section className="shell section narrow">
      <h1>My orders</h1>
      <ErrorText message={error} />
      {data ? (
        data.length ? (
          data.map((x) => (
            <Link className="panel order-link" to={"/order/" + x.id} key={x.id}>
              <strong>{x.number}</strong>
              <span>
                {title(x.status)} · {currency(x.total)}
              </span>
            </Link>
          ))
        ) : (
          <p className="empty">No orders on this device yet.</p>
        )
      ) : (
        !error && <Loading />
      )}
    </section>
  );
}
function Feedback() {
  const { orderId } = useParams();
  const [message, setMessage] = useState("");
  const [complete, setComplete] = useState(false);
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    try {
      await api("/orders/" + orderId + "/review", "POST", {
        stars: Number(form.get("stars")),
        food: Number(form.get("food")),
        service: Number(form.get("service")),
        comment: form.get("comment"),
      });
      setComplete(true);
      setMessage("Thank you for your feedback.");
    } catch (error) {
      setMessage((error as Error).message);
    }
  }
  return (
    <section className="shell section narrow">
      <h1>Restaurant feedback</h1>
      {!complete && (
        <form className="panel form" onSubmit={submit}>
          {[
            ["stars", "Overall experience"],
            ["food", "Food quality"],
            ["service", "Service"],
          ].map(([name, label]) => (
            <label key={name}>
              {label}
              <select name={name}>
                {[5, 4, 3, 2, 1].map((x) => (
                  <option key={x} value={x}>
                    {x} / 5
                  </option>
                ))}
              </select>
            </label>
          ))}
          <label>
            Comments
            <textarea name="comment" maxLength={1000} />
          </label>
          <button className="button">Submit feedback</button>
        </form>
      )}
      <p role="status">{message}</p>
    </section>
  );
}
function Information({ shop, page }: { shop: Shop; page: string }) {
  const details = restaurantDetails(shop.menu);
  return (
    <section className="shell section narrow">
      <h1>{title(page)}</h1>
      <div className="panel">
        {page === "contact" ? (
          <>
            <p><a className="button" href={cafePhoneLink}><Phone size={17} /> {cafePhone}</a></p>
            <a className="button whatsapp-buy" href={whatsappLink("Hello Meridien Cafe!")}>
              <MessageCircle size={17} /> WhatsApp
            </a>
            {["hours", "address", "social"].filter((key) => details[key]).map((key) => (
              <p key={key}>
                <strong>{title(key)} · </strong>
                {details[key] || "To be confirmed"}
              </p>
            ))}
          </>
        ) : (
          <p>
            {details[page] ||
              (page === "about"
                ? "Meredian Cafe serves burgers, kottu, shawarma and more for dine-in and takeaway."
                : "This policy will be published by the restaurant before launch.")}
          </p>
        )}
      </div>
    </section>
  );
}
function ProductRoute({ shop }: { shop: Shop }) {
  const { productId } = useParams();
  return <ProductPage key={productId} shop={shop} />;
}
export function Customer({ shop }: { shop: Shop }) {
  return (
    <Routes>
      <Route index element={<Home shop={shop} />} />
      <Route path="menu" element={<MenuPage shop={shop} />} />
      <Route path="menu/:category" element={<MenuPage shop={shop} />} />
      <Route path="offers" element={<MenuPage offers shop={shop} />} />
      <Route path="product/:productId" element={<ProductRoute shop={shop} />} />
      <Route path="cart" element={<Cart shop={shop} />} />
      <Route path="checkout" element={<Checkout shop={shop} />} />
      <Route path="order/:orderId" element={<Tracking />} />
      <Route path="my-orders" element={<Orders />} />
      <Route path="feedback/:orderId" element={<Feedback />} />
      {["about", "contact", "privacy", "terms"].map((page) => (
        <Route
          key={page}
          path={page}
          element={<Information shop={shop} page={page} />}
        />
      ))}
      <Route
        path="*"
        element={
          <section className="shell section">
            <h1>Page not found</h1>
            <Link to="/menu">Browse menu</Link>
          </section>
        }
      />
    </Routes>
  );
}
