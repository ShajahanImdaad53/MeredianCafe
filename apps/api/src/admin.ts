import { Hono } from "hono";
import { z } from "zod";
import {
  type Env,
  audit,
  bit,
  fail,
  identifier,
  input,
  managers,
  money,
  rows,
  sql,
  staff,
  staffPasswordHash,
  text,
} from "./core";
import { csvCell } from "./domain";
import { hex, random } from "./security";

export const admin = new Hono<Env>();
admin.use("*", async (c, next) => {
  await staff(c, managers);
  await next();
});
const label = text.min(1).max(120);
const short = text.max(500);
const units = z.number().int().min(0).max(100000000);
const imagePath = z
  .string()
  .regex(
    /^(?:\/images\/[\w/.-]+|\/api\/images\/[a-f0-9]+\.(?:jpg|png|webp))?$/,
  );
const translation = z.object({ name: label, description: short }).partial();
const productPricing = z.object({
  price: money,
  sale_price: money.nullable(),
  full_price: money.nullable().optional(),
})
  .refine((p) => p.sale_price === null || p.sale_price <= p.price, {
    message: "The Medium sale price must be at most the Medium price.",
  })
  .refine((p) => p.full_price !== (p.sale_price ?? p.price), {
    message: "Medium and Large prices must be different.",
  });
const collections = {
  categories: {
    table: "categories",
    schema: z.object({ name: label, active: bit }),
  },
  products: {
    table: "products",
    schema: productPricing.safeExtend({
        category_id: identifier,
        sku: label,
        name: label,
        description: short,
        image: imagePath,
        minutes: z.number().int().min(1).max(180),
        available: bit,
        bestseller: bit,
        ingredients: short,
        allergens: short,
        vegetarian: bit,
        spice: short,
        portion: short,
        translations: z
          .string()
          .max(3000)
          .refine((value) => {
            try {
              return z
                .object({ si: translation, ta: translation })
                .partial()
                .strict()
                .safeParse(JSON.parse(value)).success;
            } catch {
              return false;
            }
          }),
      }),
  },
  modifiers: {
    table: "customization_options",
    schema: z.object({
      product_id: identifier,
      name: label,
      price: money,
      option_group: short,
      active: bit,
    }),
  },
  tables: {
    table: "restaurant_tables",
    schema: z.object({
      number: text.min(1).max(12),
      capacity: z.number().int().min(1).max(50),
      active: bit,
      cleaning: bit,
      waiter_id: identifier.nullable(),
    }),
  },
  suppliers: {
    table: "suppliers",
    schema: z.object({ name: label, contact: short, active: bit }),
  },
  ingredients: {
    table: "ingredients",
    schema: z.object({
      name: label,
      unit: label,
      cost: money,
      supplier_id: identifier.nullable(),
    }),
  },
  promotions: {
    table: "coupons",
    schema: z.object({
      label,
      discount_bps: z.number().int().min(1).max(10000),
      active: bit,
    }),
  },
};
admin.patch("/products/:id/prices", async (c) => {
  const id = identifier.safeParse(c.req.param("id"));
  if (!id.success) fail(422, "Invalid product ID.");
  const prices = await input(c, productPricing.safeExtend({ full_price: money.nullable() }).strict());
  const [result] = await c.env.DB.batch([
    sql(c, "UPDATE products SET price=?,sale_price=?,full_price=? WHERE id=? AND retired=0",
      prices.price, prices.sale_price, prices.full_price, id.data),
    sql(c, "INSERT INTO audit_logs(actor,action,target) SELECT ?,?,? WHERE changes()=1",
      c.get("staff").id, "products.prices.save", id.data),
  ]);
  if (!result.meta.changes) fail(404, "Product not found.");
  return c.json({ ok: true });
});
for (const [path, config] of Object.entries(collections)) {
  admin.get("/" + path, async (c) =>
    c.json(
      await rows(
        c,
        "SELECT * FROM " + config.table +
          (path === "products" ? " WHERE retired=0" : "") + " ORDER BY rowid DESC" +
          (path === "products" ? "" : " LIMIT 500"),
      ),
    ),
  );
  admin.put("/" + path + "/:id", async (c) => {
    const id = identifier.safeParse(c.req.param("id"));
    if (
      !id.success ||
      (path === "promotions" && id.data !== id.data.toUpperCase())
    )
      fail(422, "Invalid record ID.");
    const data: Record<string, unknown> = await input(c, config.schema);
    const columns = Object.keys(data);
    const values = Object.values(data);
    const insertColumns = path === "tables" ? [...columns, "qr"] : columns;
    if (path === "tables") values.push(random(18));
    const upsert = sql(
      c,
      `INSERT INTO ${config.table}(id,${insertColumns.join(",")})
      VALUES (?,${insertColumns.map(() => "?").join(",")}) ON CONFLICT(id) DO UPDATE SET ${columns.map((k) => k + "=excluded." + k).join(",")}`,
      id.data,
      ...values,
    );
    try {
      await c.env.DB.batch([upsert, audit(c, path + ".save", id.data)]);
    } catch (error) {
      if (/constraint/i.test(String(error)))
        fail(409, "A unique value or referenced record is invalid.");
      throw error;
    }
    return c.json({ ok: true });
  });
}
admin.post("/tables/:id/rotate", async (c) => {
  const id = c.req.param("id");
  const [result] = await c.env.DB.batch([
    sql(c, "UPDATE restaurant_tables SET qr=? WHERE id=?", random(18), id),
    audit(c, "table.qr.rotate", id),
  ]);
  if (!result.meta.changes) fail(404, "Table not found.");
  return c.json({ ok: true });
});
admin.post("/images", async (c) => {
  const bucket = c.env.IMAGES;
  const maxSize = bucket ? 2097152 : 1900000;
  const source = c.req.raw.body?.getReader();
  if (!source) fail(400, "An image is required.");
  const parts: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await source.read();
    if (done) break;
    size += value.byteLength;
    if (size > maxSize) {
      await source.cancel();
      fail(413, `Image exceeds ${maxSize.toLocaleString("en-US")} bytes.`);
    }
    parts.push(value);
  }
  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const part of parts) {
    bytes.set(part, offset);
    offset += part.byteLength;
  }
  const header = Array.from(bytes.slice(0, 12));
  const mime = c.req.header("Content-Type");
  const png =
    header.slice(0, 8).join(",") === "137,80,78,71,13,10,26,10" &&
    mime === "image/png";
  const jpeg =
    header.slice(0, 3).join(",") === "255,216,255" && mime === "image/jpeg";
  const webp =
    String.fromCharCode(...header.slice(0, 4)) === "RIFF" &&
    String.fromCharCode(...header.slice(8, 12)) === "WEBP" &&
    mime === "image/webp";
  if (!png && !jpeg && !webp) fail(422, "Use a PNG, JPEG or WebP image.");
  const contentType = png ? "image/png" : jpeg ? "image/jpeg" : "image/webp";
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  const key = hex(digest) + "." + (png ? "png" : jpeg ? "jpg" : "webp");
  if (bucket) {
    await bucket.put(key, bytes, { httpMetadata: { contentType } });
    await audit(c, "image.upload", key).run();
  } else {
    await c.env.DB.batch([
      sql(c, "INSERT INTO product_images(key,content_type,body) VALUES (?,?,?) ON CONFLICT(key) DO NOTHING", key, contentType, bytes.buffer),
      audit(c, "image.upload", key),
    ]);
  }
  return c.json({ path: "/api/images/" + key }, 201);
});
admin.get("/config", (c) => c.json({ base: c.env.PUBLIC_BASE_URL }));
admin.get("/inventory", async (c) =>
  c.json(
    await rows(
      c,
      `SELECT a.*,COALESCE(i.quantity,0) AS quantity,COALESCE(i.threshold,0) AS threshold
  FROM ingredients a LEFT JOIN inventory i ON i.ingredient_id=a.id ORDER BY a.name`,
    ),
  ),
);
admin.get("/inventory/movements", async (c) =>
  c.json(
    await rows(
      c,
      `SELECT m.*,a.name FROM stock_movements m JOIN ingredients a ON a.id=m.ingredient_id ORDER BY m.created_at DESC LIMIT 200`,
    ),
  ),
);
admin.post("/inventory/:id", async (c) => {
  const { delta, threshold, reason } = await input(
    c,
    z.object({
      delta: z.number().int().min(-100000000).max(100000000),
      threshold: units,
      reason: label,
    }),
  );
  const id = c.req.param("id");
  try {
    await c.env.DB.batch([
      sql(
        c,
        "INSERT INTO inventory VALUES (?,0,?) ON CONFLICT(ingredient_id) DO UPDATE SET threshold=excluded.threshold",
        id,
        threshold,
      ),
      ...(delta
        ? [
            sql(
              c,
              "INSERT INTO stock_movements(id,ingredient_id,delta,reason,actor) VALUES (?,?,?,?,?)",
              crypto.randomUUID(),
              id,
              delta,
              reason,
              c.get("staff").id,
            ),
          ]
        : []),
      audit(c, "inventory.adjust", id),
    ]);
  } catch (error) {
    if (/constraint/i.test(String(error)))
      fail(409, "Unknown ingredient or insufficient stock.");
    throw error;
  }
  return c.json({ ok: true });
});
admin.get("/recipes", async (c) =>
  c.json(await rows(c, "SELECT * FROM recipe_ingredients LIMIT 500")),
);
admin.put("/recipes/:id", async (c) => {
  const { product_id, ingredient_id, quantity } = await input(
    c,
    z.object({
      product_id: identifier,
      ingredient_id: identifier,
      quantity: units,
    }),
  );
  const stmt = quantity
    ? sql(
        c,
        "INSERT INTO recipe_ingredients VALUES (?,?,?) ON CONFLICT(product_id,ingredient_id) DO UPDATE SET quantity=excluded.quantity",
        product_id,
        ingredient_id,
        quantity,
      )
    : sql(
        c,
        "DELETE FROM recipe_ingredients WHERE product_id=? AND ingredient_id=?",
        product_id,
        ingredient_id,
      );
  await c.env.DB.batch([stmt, audit(c, "recipe.save", product_id)]);
  return c.json({ ok: true });
});
admin.get("/employees", async (c) =>
  c.json(
    await rows(
      c,
      "SELECT id,username,role,active,created_at FROM users ORDER BY username",
    ),
  ),
);
admin.put("/employees/:id", async (c) => {
  const actor = c.get("staff");
  if (actor.role === "manager")
    fail(403, "Employee management requires owner or administrator access.");
  const id = c.req.param("id");
  const { username, role, active, password } = await input(
    c,
    z.object({
      username: text
        .min(3)
        .max(64)
        .regex(/^[\w.-]+$/),
      role: z.enum(["admin", "manager", "kitchen", "waiter", "cashier"]),
      active: bit,
      password: z.string().min(12).max(128).optional(),
    }),
  );
  const user = await sql(
    c,
    "SELECT role FROM users WHERE id=?",
    id,
  ).first<string>("role");
  if (
    id === actor.id ||
    user === "owner" ||
    (actor.role !== "owner" && (role === "admin" || user === "admin"))
  )
    fail(403, "This account is protected.");
  if (!user && !password) fail(422, "A new account requires a password.");
  const hash = password ? await staffPasswordHash(c, password) : null;
  await c.env.DB.batch([
    user
      ? sql(
          c,
          "UPDATE users SET username=?,role=?,active=?,password=COALESCE(?,password) WHERE id=?",
          username,
          role,
          active,
          hash,
          id,
        )
      : sql(
          c,
          "INSERT INTO users(id,username,role,active,password) VALUES (?,?,?,?,?)",
          id,
          username,
          role,
          active,
          hash,
        ),
    sql(c, "DELETE FROM sessions WHERE user_id=?", id),
    audit(c, "employee.save", id),
  ]);
  return c.json({ ok: true });
});
admin.get("/roles", async (c) => c.json(await rows(c, "SELECT id FROM roles")));
admin.get("/reviews", async (c) =>
  c.json(
    await rows(c, "SELECT * FROM reviews ORDER BY created_at DESC LIMIT 200"),
  ),
);
admin.put("/reviews/:id", async (c) => {
  const { approved } = await input(c, z.object({ approved: bit }));
  const id = c.req.param("id");
  await c.env.DB.batch([
    sql(c, "UPDATE reviews SET approved=? WHERE order_id=?", approved, id),
    audit(c, "review.moderate", id),
  ]);
  return c.json({ ok: true });
});
admin.get("/settings", async (c) =>
  c.json(await sql(c, "SELECT * FROM restaurant_settings WHERE id=1").first()),
);
admin.put("/settings/1", async (c) => {
  const form = await input(
    c,
    z.object({
      tax_bps: z.number().int().min(0).max(10000),
      service_bps: z.number().int().min(0).max(10000),
      details: z.object({
        hours: short,
        address: short,
        phone: short,
        about: short,
        social: short,
        privacy: short,
        terms: short,
      }),
    }),
  );
  await c.env.DB.batch([
    sql(
      c,
      "UPDATE restaurant_settings SET tax_bps=?,service_bps=?,details=? WHERE id=1",
      form.tax_bps,
      form.service_bps,
      JSON.stringify(form.details),
    ),
    audit(c, "settings.save", "1"),
  ]);
  return c.json({ ok: true });
});
admin.get("/audit-logs", async (c) =>
  c.json(
    await rows(
      c,
      "SELECT a.*,u.username FROM audit_logs a JOIN users u ON u.id=a.actor ORDER BY a.id DESC LIMIT 300",
    ),
  ),
);
admin.get("/reports", async (c) => {
  const requested = c.req.query("days");
  const days = requested === "1" ? 1 : requested === "7" ? 7 : 30;
  const start =
    Math.floor(Date.now() / 1000 / 86400 + 330 / 1440) * 86400 -
    19800 -
    (days - 1) * 86400;
  const [
    sales,
    orders,
    popular,
    occupancy,
    satisfaction,
    alerts,
    methods,
    prep,
    costs,
  ] = await Promise.all([
    rows(
      c,
      `SELECT date(created_at,'unixepoch','+330 minutes') AS day,SUM(amount) AS revenue FROM payments WHERE created_at>=? GROUP BY day ORDER BY day`,
      start,
    ),
    rows(
      c,
      "SELECT status,COUNT(*) AS count,SUM(total) AS value FROM orders WHERE created_at>=? GROUP BY status",
      start,
    ),
    rows(
      c,
      `SELECT i.name,SUM(i.quantity) AS quantity FROM order_items i JOIN orders o ON o.id=i.order_id
      WHERE o.created_at>=? AND o.status<>'cancelled' GROUP BY i.product_id,i.name ORDER BY quantity DESC LIMIT 10`,
      start,
    ),
    sql(
      c,
      "SELECT count(*) AS tables,(SELECT count(*) FROM dining_sessions WHERE closed_at IS NULL AND expires_at>unixepoch()) AS occupied FROM restaurant_tables WHERE active=1",
    ).first(),
    sql(
      c,
      "SELECT avg(stars) AS average,count(*) AS reviews FROM reviews WHERE sample=0 AND created_at>=?",
      start,
    ).first(),
    rows(
      c,
      "SELECT a.name,a.unit,i.quantity,i.threshold FROM inventory i JOIN ingredients a ON a.id=i.ingredient_id WHERE i.quantity<=i.threshold",
    ),
    rows(
      c,
      "SELECT method,sum(amount) AS revenue FROM payments WHERE created_at>=? GROUP BY method",
      start,
    ),
    sql(
      c,
      `SELECT round(avg((r.created_at-p.created_at)/60.0),1) AS minutes FROM order_status_history r
      JOIN order_status_history p ON r.order_id=p.order_id AND p.status='preparing' WHERE r.status='ready' AND r.created_at>=?`,
      start,
    ).first(),
    sql(
      c,
      `WITH recipes AS (
      SELECT r.product_id,SUM(r.quantity*a.cost) AS cost FROM recipe_ingredients r
      JOIN ingredients a ON a.id=r.ingredient_id GROUP BY r.product_id
    )
    SELECT SUM(CASE WHEN r.cost IS NOT NULL THEN i.quantity*r.cost ELSE 0 END) AS food_cost,
      SUM(CASE WHEN r.cost IS NOT NULL THEN
        max(0,i.quantity*i.price-CASE WHEN o.subtotal>0 THEN round(o.discount*i.quantity*i.price*1.0/o.subtotal) ELSE 0 END)
        -i.quantity*r.cost ELSE 0 END) AS gross_profit,
      count(r.product_id) AS covered, count(*) AS lines
    FROM order_items i JOIN orders o ON o.id=i.order_id LEFT JOIN recipes r ON r.product_id=i.product_id
    WHERE o.status='completed' AND o.created_at>=?`,
      start,
    ).first(),
  ]);
  if (c.req.query("format") === "csv") {
    c.header("Content-Type", "text/csv; charset=utf-8");
    c.header(
      "Content-Disposition",
      'attachment; filename="meredian-sales.csv"',
    );
    return c.body(
      [
        "Date,Net revenue (LKR minor units)",
        ...sales.map((row) => [row.day, row.revenue].map(csvCell).join(",")),
      ].join("\r\n"),
    );
  }
  return c.json({
    sales,
    orders,
    popular,
    occupancy,
    satisfaction,
    alerts,
    methods,
    prep,
    costs,
    sample: c.env.APP_ENV === "development",
  });
});
