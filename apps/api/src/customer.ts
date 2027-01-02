import { Hono } from "hono";
import { z } from "zod";
import {
  type Ctx,
  type Env,
  dining,
  fail,
  identifier,
  input,
  ip,
  limit,
  now,
  rows,
  sql,
  text,
} from "./core";
import { totals } from "./domain";
import { equal, random } from "./security";

export const customer = new Hono<Env>();
const stockAvailable = `NOT EXISTS (SELECT 1 FROM recipe_ingredients r JOIN inventory i ON i.ingredient_id=r.ingredient_id
  WHERE r.product_id=p.id AND i.quantity<r.quantity)`;
customer.get("/menu", async (c) => {
  const [categories, products, options, settings, reviews] = await Promise.all([
    rows(c, "SELECT * FROM categories WHERE active=1 ORDER BY rowid"),
    rows(
      c,
      `SELECT p.*, (p.available=1 AND ${stockAvailable}) AS in_stock FROM products p
      JOIN categories ct ON ct.id=p.category_id AND ct.active=1
      WHERE p.retired=0 AND (p.available=1 OR p.price>0)
      ORDER BY p.bestseller DESC,p.name`,
    ),
    rows(
      c,
      "SELECT id,product_id,name,price,option_group FROM customization_options WHERE active=1 ORDER BY name",
    ),
    sql(c, "SELECT * FROM restaurant_settings WHERE id=1").first(),
    rows(
      c,
      "SELECT stars,comment,sample FROM reviews WHERE approved=1 ORDER BY created_at DESC LIMIT 8",
    ),
  ]);
  return c.json({ categories, products, options, settings, reviews });
});
customer.get("/products/:id/suggestions", async (c) => {
  const id = c.req.param("id");
  const suggestions = await rows<{ id: string }>(
    c,
    `SELECT p.id FROM products p
    JOIN categories ct ON ct.id=p.category_id AND ct.active=1
    WHERE p.id<>? AND p.retired=0 AND p.available=1 AND ${stockAvailable}
    ORDER BY (
      SELECT count(DISTINCT x.order_id) FROM order_items x
      JOIN order_items y ON y.order_id=x.order_id AND y.product_id=p.id
      JOIN orders o ON o.id=x.order_id AND o.status='completed'
      WHERE x.product_id=? AND o.created_at>=unixepoch()-7776000
    ) DESC,
    CASE WHEN p.category_id=(SELECT category_id FROM products WHERE id=?) THEN 0
      WHEN p.category_id IN ('french-fries','soft-drinks','combo-meals') THEN 1 ELSE 2 END,
    p.bestseller DESC, p.name LIMIT 4`,
    id,
    id,
    id,
  );
  c.header("Cache-Control", "public, max-age=120");
  return c.json(suggestions.map((row) => row.id));
});
customer.get("/table", async (c) => c.json(await dining(c)));
customer.get("/table/:qr", async (c) => {
  const table = await sql(
    c,
    "SELECT number FROM restaurant_tables WHERE qr=? AND active=1",
    c.req.param("qr"),
  ).first();
  if (!table) fail(404, "This table code is inactive or invalid.");
  return c.json(table);
});
customer.post("/table/join", async (c) => {
  await limit(c, "join:" + ip(c), 15, 600);
  const form = await input(
    c,
    z.object({ qr: identifier, code: text.regex(/^\d{6}$/) }),
  );
  const session = await sql(
    c,
    `SELECT d.id,d.code FROM dining_sessions d JOIN restaurant_tables t ON t.id=d.table_id
    WHERE t.qr=? AND t.active=1 AND d.closed_at IS NULL AND d.expires_at>?`,
    form.qr,
    now(),
  ).first<{ id: string; code: string }>();
  if (!session || !equal(form.code, session.code))
    fail(403, "Ask a waiter for the current table code.");
  const guest = (await dining(c, true))!;
  await sql(
    c,
    "UPDATE diners SET dining_id=? WHERE id=?",
    session.id,
    guest.id,
  ).run();
  return c.json(await dining(c));
});

const line = z
  .object({
    productId: identifier,
    size: z.enum(["normal", "full"]).optional(),
    quantity: z.number().int().min(1).max(20),
    options: z.array(identifier).max(20),
    notes: text.max(300),
  })
  .strict();
const checkout = z
  .object({
    key: z.uuid(),
    mode: z.enum(["dine-in", "takeaway"]),
    method: z.enum(["cash", "counter"]),
    items: z.array(line).min(1).max(30),
    coupon: text.max(40),
    notes: text.max(500),
    expectedTotal: z.number().int().nonnegative().optional(),
  })
  .strict();
const whatsappCheckout = z.object({
  mode: z.enum(["dine-in", "takeaway", "delivery"]),
  item: line,
}).strict();
const homeDeliveryFee = 15000;
type Product = {
  id: string;
  name: string;
  price: number;
  sale_price: number | null;
  full_price: number | null;
  allergens: string;
  minutes: number;
};
type Option = { id: string; name: string; price: number; option_group: string };
async function quote(c: Ctx, form: Pick<z.infer<typeof checkout>, "items" | "mode" | "coupon">) {
  const items = await Promise.all(
    form.items.map(async (item) => {
      const product = await sql(
        c,
        `SELECT p.* FROM products p JOIN categories ct ON ct.id=p.category_id
      WHERE p.id=? AND p.retired=0 AND p.available=1 AND ct.active=1 AND ${stockAvailable}`,
        item.productId,
      ).first<Product>();
      if (!product) fail(409, "An item is no longer available.");
      const options = (
        await rows<Option>(
          c,
          "SELECT id,name,price,option_group FROM customization_options WHERE product_id=? AND active=1",
          product.id,
        )
      ).filter((option) => item.options.includes(option.id));
      const groups = options
        .map((option) => option.option_group)
        .filter(Boolean);
      if (
        options.length !== item.options.length ||
        new Set(groups).size !== groups.length
      )
        fail(422, "Invalid or conflicting customization.");
      const portionPrice =
        item.size === "full" ? product.full_price : product.sale_price ?? product.price;
      if (portionPrice === null)
        fail(409, "The Large portion is no longer available.");
      const price =
        portionPrice + options.reduce((sum, option) => sum + option.price, 0);
      return { ...item, product, selected: options, price };
    }),
  );
  const [settings, workload] = await Promise.all([
    sql(
      c,
      "SELECT tax_bps,service_bps FROM restaurant_settings WHERE id=1",
    ).first<{ tax_bps: number; service_bps: number }>(),
    sql(
      c,
      "SELECT count(*) AS n FROM orders WHERE status IN ('received','confirmed','preparing')",
    ).first<number>("n"),
  ]);
  const discount = form.coupon
    ? await sql(
        c,
        "SELECT discount_bps FROM coupons WHERE id=? AND active=1",
        form.coupon.toUpperCase(),
      ).first<number>("discount_bps")
    : 0;
  if (discount === null) fail(422, "Coupon is invalid or inactive.");
  return {
    items,
    estimate:
      Math.max(...items.map((item) => item.product.minutes)) +
      Math.min(30, (workload ?? 0) * 2),
    ...totals(
      items.reduce((sum, item) => sum + item.price * item.quantity, 0),
      discount,
      settings?.tax_bps ?? 0,
      form.mode === "dine-in" ? (settings?.service_bps ?? 0) : 0,
    ),
  };
}
customer.post("/checkout/quote", async (c) => {
  await limit(c, "quote:" + ip(c), 120, 60);
  const { items, ...pricing } = await quote(c, await input(c, checkout));
  await dining(c, true);
  return c.json({ ...pricing, lines: items.map((item) => item.price) });
});
customer.get("/checkout/whatsapp", (c) => c.json({ deliveryFee: homeDeliveryFee }));
customer.post("/checkout/whatsapp", async (c) => {
  await limit(c, "quote:" + ip(c), 120, 60);
  const { mode, item } = await input(c, whatsappCheckout);
  const pricing = await quote(c, {
    mode: mode === "delivery" ? "takeaway" : mode,
    items: [item],
    coupon: "",
  });
  const deliveryFee = mode === "delivery" ? homeDeliveryFee : 0;
  return c.json({ deliveryFee, total: pricing.total + deliveryFee });
});
customer.post("/orders", async (c) => {
  await limit(c, "order-ip:" + ip(c), 45, 300);
  const form = await input(c, checkout);
  const guest = (await dining(c, true))!;
  const existing = () =>
    sql(
      c,
      "SELECT id,number,total FROM orders WHERE diner_id=? AND request_key=?",
      guest.id,
      form.key,
    ).first();
  const prior = await existing();
  if (prior) return c.json(prior);
  await limit(c, "order-guest:" + guest.id, 12, 300);
  if (form.mode === "dine-in" && !guest.active)
    fail(403, "Join an active table before ordering.");
  const pricing = await quote(c, form);
  if (form.expectedTotal !== undefined && form.expectedTotal !== pricing.total)
    fail(409, "The total changed. Review the order again.");
  const id = crypto.randomUUID();
  const number = "MC-" + random(5).toUpperCase();
  const diningId = form.mode === "dine-in" ? guest.dining_id : null;
  const statements = [
    sql(
      c,
      `INSERT INTO orders(id,number,diner_id,dining_id,request_key,subtotal,discount,tax,service,total,notes,payment_method,estimate)
      VALUES (?,?,?,CASE WHEN ? IS NULL THEN NULL ELSE COALESCE((SELECT d.id FROM dining_sessions d
      JOIN restaurant_tables t ON t.id=d.table_id WHERE d.id=? AND d.closed_at IS NULL AND d.expires_at>unixepoch() AND t.active=1),'inactive') END,?,?,?,?,?,?,?,?,?)`,
      id,
      number,
      guest.id,
      diningId,
      diningId,
      form.key,
      pricing.subtotal,
      pricing.discount,
      pricing.tax,
      pricing.service,
      pricing.total,
      form.notes,
      form.method,
      pricing.estimate,
    ),
  ];
  for (const item of pricing.items) {
    const itemId = crypto.randomUUID();
    const portion = item.size === "full" ? " (Large)" : item.size === "normal" ? " (Medium)" : "";
    statements.push(
      sql(
        c,
        "INSERT INTO order_items VALUES (?,?,?,?,?,?,?,?)",
        itemId,
        id,
        item.product.id,
        item.product.name + portion,
        item.product.allergens,
        item.quantity,
        item.price,
        item.notes,
      ),
    );
    for (const option of item.selected)
      statements.push(
        sql(
          c,
          "INSERT INTO order_item_customizations VALUES (?,?,?,?)",
          itemId,
          option.id,
          option.name,
          option.price,
        ),
      );
  }
  // Reserving stock at submission lets D1 roll back the complete order if concurrent demand exceeds stock.
  statements.push(
    sql(
      c,
      `INSERT INTO stock_movements(id,ingredient_id,order_id,delta,reason)
    SELECT lower(hex(randomblob(16))),r.ingredient_id,?,-sum(r.quantity*i.quantity),'order'
    FROM order_items i JOIN recipe_ingredients r ON r.product_id=i.product_id WHERE i.order_id=? GROUP BY r.ingredient_id`,
      id,
      id,
    ),
  );
  try {
    await c.env.DB.batch(statements);
  } catch (error) {
    const retry = await existing();
    if (retry) return c.json(retry);
    if (/constraint/i.test(String(error)))
      fail(409, "Stock or table availability changed. Refresh and try again.");
    throw error;
  }
  return c.json({ id, number, total: pricing.total }, 201);
});
const orderList = `SELECT o.*, t.number AS table_number,
  COALESCE((SELECT SUM(amount) FROM payments WHERE order_id=o.id),0) AS paid
  FROM orders o LEFT JOIN dining_sessions d ON d.id=o.dining_id LEFT JOIN restaurant_tables t ON t.id=d.table_id`;
export { orderList };
export async function details(c: Ctx, id: string) {
  const [items, history, options] = await Promise.all([
    rows(c, "SELECT * FROM order_items WHERE order_id=?", id),
    rows(
      c,
      "SELECT status,created_at FROM order_status_history WHERE order_id=? ORDER BY id",
      id,
    ),
    rows(
      c,
      "SELECT x.* FROM order_item_customizations x JOIN order_items i ON i.id=x.item_id WHERE i.order_id=?",
      id,
    ),
  ]);
  return { items, history, options };
}
async function own(c: Ctx, id: string) {
  const guest = await dining(c);
  const order =
    guest &&
    (await sql(
      c,
      orderList + " WHERE o.id=? AND o.diner_id=?",
      id,
      guest.id,
    ).first());
  if (!order) fail(404, "Order not found.");
  delete order.diner_id;
  delete order.dining_id;
  delete order.request_key;
  return order;
}
customer.get("/orders", async (c) => {
  const guest = await dining(c);
  return c.json(
    guest
      ? await rows(
          c,
          "SELECT id,number,status,total,created_at FROM orders WHERE diner_id=? ORDER BY created_at DESC LIMIT 100",
          guest.id,
        )
      : [],
  );
});
customer.get("/orders/:id", async (c) => {
  const id = c.req.param("id");
  return c.json({ ...(await own(c, id)), ...(await details(c, id)) });
});
customer.post("/orders/:id/review", async (c) => {
  const id = c.req.param("id");
  const order = await own(c, id);
  if (!["served", "completed"].includes(String(order.status)))
    fail(409, "Feedback opens after service.");
  const rating = z.number().int().min(1).max(5);
  const body = await input(
    c,
    z.object({
      stars: rating,
      food: rating,
      service: rating,
      comment: text.max(1000),
    }),
  );
  const result = await sql(
    c,
    "INSERT OR IGNORE INTO reviews(order_id,stars,food,service,comment) VALUES (?,?,?,?,?)",
    id,
    body.stars,
    body.food,
    body.service,
    body.comment,
  ).run();
  if (!result.meta.changes) fail(409, "Feedback has already been submitted.");
  return c.json({ ok: true }, 201);
});
customer.post("/requests", async (c) => {
  const body = await input(
    c,
    z.object({ kind: z.enum(["assistance", "bill"]) }),
  );
  const guest = await dining(c);
  if (!guest?.active) fail(403, "Join an active table first.");
  await limit(c, "request:" + guest.dining_id, 8, 300);
  await sql(
    c,
    "INSERT OR IGNORE INTO service_requests(id,dining_id,kind) VALUES (?,?,?)",
    crypto.randomUUID(),
    guest.dining_id,
    body.kind,
  ).run();
  return c.json({ ok: true }, 201);
});
