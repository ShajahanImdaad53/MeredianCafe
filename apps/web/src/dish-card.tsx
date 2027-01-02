import { Clock3 } from "lucide-react";
import { Link } from "react-router-dom";
import { DishPhoto } from "./catalog-photos";
import { currency, portionNames } from "./data";
import { takeawayInquiry } from "./cafe-contact";
import { WhatsAppOrder } from "./whatsapp-order";

export type DishCardItem = {
  id: string;
  name: string;
  category_id: string;
  image?: string;
  description?: string;
  price?: number;
  sale_price?: number | null;
  full_price?: number | null;
  in_stock?: number;
  minutes?: number;
};

export function DishCard({ item }: { item: DishCardItem }) {
  const path = `/product/${item.id}`;
  const price = item.sale_price ?? item.price;
  const available = item.in_stock !== 0;
  return (
    <article className="food-card">
      <Link className="dish-card-photo" to={path}>
        <DishPhoto dish={item} alt="" loading="lazy" />
        <h3>{item.name}</h3>
      </Link>
      <div className="food-info">
        {item.description && <p>{item.description}</p>}
        <div className="dish-card-details">
          {price != null ? <strong>{currency(price)}</strong> : <span>Price on request</span>}
          {item.minutes != null && (
            <span className="meta"><Clock3 size={14} /> {item.minutes} min</span>
          )}
        </div>
        {available ? (
          <div className="dish-card-actions">
            <Link className="button small secondary" to={path + "?action=cart"}>Add to cart</Link>
            {price == null ? (
              <a className="button small" href={takeawayInquiry(item.name, portionNames.normal)}>Buy now</a>
            ) : (
              <WhatsAppOrder
                compact
                available
                item={{ productId: item.id, size: Object.hasOwn(item, "full_price") ? "normal" : undefined, quantity: 1, notes: "", options: [] }}
                name={`${item.name} (${portionNames.normal})`}
              />
            )}
          </div>
        ) : (
          <>
            <span className="meta">Currently unavailable</span>
            <div className="dish-card-actions">
              <button type="button" className="button small secondary" disabled>Add to cart</button>
              <button type="button" className="button small" disabled>Buy now</button>
            </div>
          </>
        )}
      </div>
    </article>
  );
}
