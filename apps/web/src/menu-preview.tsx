import { useState } from "react";
import { Utensils } from "lucide-react";
import { Link } from "react-router-dom";
import catalog from "./menu-preview.json";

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
      items: group.items.filter(
        (item) =>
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
            {items.map((item) => (
              <article className="food-card" key={item.name}>
                {item.image ? (
                  <img src={item.image} alt="" loading="lazy" />
                ) : (
                  <div className="food-placeholder" aria-hidden="true">
                    <Utensils size={26} />
                  </div>
                )}
                <div className="food-info">
                  <h3>{item.name}</h3>
                  {item.description && <p>{item.description}</p>}
                </div>
              </article>
            ))}
          </div>
        </section>
      ))}
    </section>
  );
}
