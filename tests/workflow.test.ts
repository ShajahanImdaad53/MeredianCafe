import { createHash } from "node:crypto";

import { readdirSync, readFileSync } from "node:fs";
import { DatabaseSync, type SQLInputValue } from "node:sqlite";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import worker from "../apps/api/src/index";
import { passwordHash } from "../apps/api/src/security";

let db: DatabaseSync;
const origin = "http://localhost:5173";
const qr = "d888863c1e6fa71e1ee6fb41983c983ffec7";
const password = "test workflow credential";
type Statement = {
  all: () => Promise<{ results: Record<string, unknown>[] }>;
  first: (key?: string) => Promise<unknown>;
  run: () => Promise<{ meta: { changes: number } }>;
};
const binding = {
  prepare(query: string) {
    return {
      bind(...values: (SQLInputValue | ArrayBuffer)[]): Statement {
        const statement = db.prepare(query);
        const params = values.map((value) =>
          value instanceof ArrayBuffer ? new Uint8Array(value) : value,
        );
        return {
          async all() {
            return { results: statement.all(...params) };
          },
          async first(key) {
            const result = statement.get(...params);
            return result ? (key ? (result[key] ?? null) : result) : null;
          },
          async run() {
            return {
              meta: { changes: Number(statement.run(...params).changes) },
            };
          },
        };
      },
    };
  },
  async batch(statements: Statement[]) {
    db.exec("BEGIN");
    try {
      const result = [];
      for (const statement of statements) result.push(await statement.run());
      db.exec("COMMIT");
      return result;
    } catch (error) {
      db.exec("ROLLBACK");
      throw error;
    }
  },
};
function browser(firebaseKey?: string) {
  const cookies = new Map<string, string>();
  return async (
    path: string,
    body?: unknown,
    options: { method?: string; origin?: string; image?: boolean; raw?: boolean } = {},
  ) => {
    const response = await worker.fetch(
      new Request(origin + "/api" + path, {
        method: options.method || (body === undefined ? "GET" : "POST"),
        headers: {
          Origin: options.origin ?? origin,
          "Content-Type": options.image ? "image/webp" : "application/json",
          Cookie: [...cookies.values()].join("; "),
        },
        body: options.image ? (body as Blob) : body === undefined ? undefined : JSON.stringify(body),
      }),
      {
        DB: binding as unknown as D1Database,
        APP_ENV: "development",
        PUBLIC_BASE_URL: origin,
        FIREBASE_WEB_API_KEY: firebaseKey,
      },
    );
    for (const item of response.headers.getSetCookie()) {
      const cookie = item.split(";")[0];
      cookies.set(cookie.split("=")[0], cookie);
    }
    return {
      status: response.status,
      data: options.raw ? await response.blob() : JSON.parse(await response.text()),
    };
  };
}
beforeEach(async () => {
  db = new DatabaseSync(":memory:");
  db.exec("PRAGMA foreign_keys=ON;");
  for (const migration of readdirSync("database/migrations")
    .filter((name) => name.endsWith(".sql"))
    .sort()) {
    db.exec(readFileSync("database/migrations/" + migration, "utf8"));
  }
  const hash = await passwordHash(password);
  for (const role of ["owner", "waiter", "cashier", "kitchen"])
    db.prepare(
      "INSERT INTO users(id,username,password,role) VALUES (?,?,?,?)",
    ).run(role, role, hash, role);
  db.prepare(
    "INSERT INTO restaurant_tables(id,number,capacity,qr) VALUES ('t1','01',4,?)",
  ).run(qr);
  db.exec(`INSERT OR IGNORE INTO categories VALUES ('burgers','Burgers',1);
    INSERT INTO products(id,category_id,sku,name,price,minutes) VALUES ('burger','burgers','SKU','Chicken Burger',100000,15);
    INSERT INTO customization_options(id,product_id,name,price) VALUES ('cheese','burger','Cheese',10000);
    INSERT INTO ingredients(id,name,unit,cost) VALUES ('bun','Bun','each',3000);
    INSERT INTO inventory VALUES ('bun',3,1);
    INSERT INTO recipe_ingredients VALUES ('burger','bun',1);`);
});
afterEach(() => {
  vi.unstubAllGlobals();
  db.close();
});

it("publishes an admin's replacement photo, prices and availability to the live menu", async () => {
  const owner = browser();
  const guest = browser();
  await owner("/auth/login", { username: "owner", password });
  const bytes = readFileSync("apps/web/public/images/food/crispy-burger.webp");
  const file = new Blob([new Uint8Array(bytes)], { type: "image/webp" });
  expect((await guest("/admin/images", file, { image: true })).status).toBe(401);
  const uploaded = await owner("/admin/images", file, { image: true });
  expect(uploaded.status).toBe(201);
  const { path } = uploaded.data;
  const saved = await guest(path.slice(4), undefined, { raw: true });
  expect(saved.status).toBe(200);
  expect(saved.data.type).toBe("image/webp");
  expect(Buffer.from(await saved.data.arrayBuffer())).toEqual(bytes);

  const { data: products } = await owner("/admin/products");
  const burger = products.find((product: { id: string }) => product.id === "burger");
  const changes = { image: path, price: 115050, sale_price: 110000, full_price: 165000, available: 0 };
  expect((await owner("/admin/products/burger", { ...burger, ...changes }, { method: "PUT" })).status).toBe(200);
  expect((await guest("/menu")).data.products).toContainEqual(
    expect.objectContaining({ id: "burger", ...changes, in_stock: 0 }),
  );
});

it("prices each portion on the Worker and snapshots the chosen size", async () => {
  const guest = browser();
  const normal = { productId: "burger", size: "normal", quantity: 1, options: [], notes: "" };
  const full = { ...normal, size: "full", quantity: 2, options: ["cheese"] };
  const payload = {
    key: crypto.randomUUID(),
    mode: "takeaway",
    method: "counter",
    coupon: "",
    notes: "",
    items: [normal, full],
  };
  expect((await guest("/checkout/quote", payload)).status).toBe(409);
  db.exec("UPDATE products SET sale_price=90000, full_price=150000 WHERE id='burger'");
  const quote = await guest("/checkout/quote", payload);
  expect(quote.data.lines).toEqual([90000, 160000]);
  expect(quote.data.subtotal).toBe(410000);
  expect((await guest("/orders", payload)).status).toBe(201);
  expect(db.prepare("SELECT name, price FROM order_items ORDER BY price").all()).toEqual([
    { name: "Chicken Burger (Medium)", price: 90000 },
    { name: "Chicken Burger (Large)", price: 160000 },
  ]);
});

it("quotes WhatsApp delivery with a fixed fee per request and no dine-in service charge", async () => {
  const guest = browser();
  db.exec("UPDATE restaurant_settings SET tax_bps=1000, service_bps=500 WHERE id=1");
  const item = { productId: "burger", quantity: 2, options: ["cheese"], notes: "" };
  const path = "/checkout/whatsapp";
  expect((await guest(path)).data).toEqual({ deliveryFee: 15000 });
  expect((await guest(path, { mode: "dine-in", item })).data)
    .toEqual({ total: 253000, deliveryFee: 0 });
  expect((await guest(path, { mode: "takeaway", item })).data)
    .toEqual({ total: 242000, deliveryFee: 0 });
  expect((await guest(path, { mode: "delivery", item })).data)
    .toEqual({ total: 257000, deliveryFee: 15000 });
  expect((await guest(path, { mode: "delivery", item, deliveryFee: 0 })).status).toBe(422);
  expect(db.prepare("SELECT count(*) AS count FROM orders").get()).toEqual({ count: 0 });
});

it("publishes editable Medium and Large prices for every catalog dish", async () => {
  const owner = browser();
  const guest = browser();
  await owner("/auth/login", { username: "owner", password });
  const catalog = JSON.parse(readFileSync("apps/web/src/menu-preview.json", "utf8"));
  const menu = (await guest("/menu")).data;
  for (const category of catalog) {
    for (const dish of category.items) {
      const id = dish.id ?? dish.name.toLowerCase().replace(/[^a-z0-9]+/g, "-");
      const product = menu.products.find((item: { id: string }) => item.id === id);
      expect(product, id).toBeDefined();
      expect(product.price, id).toBeGreaterThan(0);
      expect(product.full_price, id).toBeGreaterThan(product.price);
      expect(product.description, id).toBe(dish.description);
      expect(product.description.trim(), id).not.toBe("");
    }
  }
  const fries = menu.products.find((product: { id: string }) => product.id === "french-fries");
  expect(fries.price).toBe(50000);

  const path = "/admin/products/chicken-noodles/prices";
  const payload = { price: 120050, sale_price: 115000, full_price: 170050 };
  expect((await guest(path, payload, { method: "PATCH" })).status).toBe(401);
  expect((await owner(path, { ...payload, full_price: payload.sale_price }, { method: "PATCH" })).status).toBe(422);
  expect((await owner(path, payload, { method: "PATCH" })).status).toBe(200);
  expect((await guest("/menu")).data.products).toContainEqual(
    expect.objectContaining({ id: "chicken-noodles", name: "Chicken Noodles", ...payload }),
  );
});

it("fills blank menu descriptions and preserves existing wording and prices", () => {
  db.exec(`UPDATE products SET description='Cafe house recipe.' WHERE id='chicken-kottu';
    UPDATE products SET description=char(9) || ' ' WHERE id='chicken-noodles';`);
  db.exec(readFileSync("database/migrations/0013_catalog_descriptions.sql", "utf8"));
  expect(db.prepare("SELECT description, price FROM products WHERE id='chicken-kottu'").get())
    .toEqual({ description: "Cafe house recipe.", price: 139000 });
  expect(db.prepare("SELECT description, price FROM products WHERE id='chicken-noodles'").get())
    .toEqual({ description: "Stir-fried noodles tossed with chicken and vegetables.", price: 119000 });
});

it("reports the Worker unavailable when restaurant settings are missing", async () => {
  const client = browser();
  expect(await client("/health")).toEqual({
    status: 200,
    data: { status: "ok", environment: "development" },
  });
  db.exec("DELETE FROM restaurant_settings WHERE id=1");
  expect(await client("/health")).toEqual({
    status: 503,
    data: { status: "unavailable" },
  });
});

it("hides retired products and rejects orders for retired or unpriced dishes", async () => {
  const guest = browser();
  db.exec(`UPDATE products SET retired=1 WHERE id='burger';
    UPDATE products SET available=0, price=0, full_price=NULL WHERE id='chicken-noodles';`);
  const { data: menu } = await guest("/menu");
  expect(menu.products.map((product: { id: string }) => product.id))
    .not.toEqual(expect.arrayContaining(["burger"]));
  for (const productId of ["burger", "chicken-noodles"]) {
    const quote = await guest("/checkout/quote", {
      key: crypto.randomUUID(),
      mode: "takeaway",
      method: "counter",
      coupon: "",
      notes: "",
      items: [{ productId, quantity: 1, options: [], notes: "" }],
    });
    expect(quote.status).toBe(409);
  }
  expect(db.prepare("SELECT name, available FROM products WHERE id='chicken-noodles'").get())
    .toEqual({ name: "Chicken Noodles", available: 0 });
});

it("creates staff sessions only for Firebase UIDs linked to active staff", async () => {
  const client = browser("test-key");
  const credentials = { email: "staff@example.com", password };
  const signIn = vi.fn(async () =>
    Response.json({ localId: "firebase-owner", expiresIn: "3600" }),
  );
  vi.stubGlobal("fetch", signIn);
  expect((await browser()("/auth/firebase", credentials)).status).toBe(503);
  expect((await client("/auth/firebase", credentials)).status).toBe(403);
  expect(signIn).toHaveBeenCalledTimes(1);
  db.exec("UPDATE users SET firebase_uid='firebase-owner' WHERE id='owner'");
  expect(
    (await client("/auth/login", { username: "owner", password })).status,
  ).toBe(401);
  expect((await client("/auth/firebase", credentials)).status).toBe(200);
  expect((await client("/auth/me")).data.role).toBe("owner");
  db.exec("UPDATE users SET active=0 WHERE id='owner'");
  expect((await client("/auth/me")).status).toBe(401);
});

it("allows managers to update live order notes and rejects stale edits", async () => {
  const owner = browser(),
    kitchen = browser(),
    guest = browser();
  await owner("/auth/login", { username: "owner", password });
  await kitchen("/auth/login", { username: "kitchen", password });
  const created = await guest("/orders", {
    key: crypto.randomUUID(),
    mode: "takeaway",
    method: "counter",
    coupon: "",
    notes: "",
    items: [{ productId: "burger", quantity: 1, options: [], notes: "" }],
  });
  expect(created.status).toBe(201);
  const path = "/staff/orders/" + created.data.id;
  const update = { previous: "", notes: "Pack separately" };
  expect(
    (await kitchen(path + "/notes", update, { method: "PATCH" })).status,
  ).toBe(403);
  expect(
    (await owner(path + "/notes", update, { method: "PATCH" })).status,
  ).toBe(200);
  expect(
    (await owner(path + "/notes", update, { method: "PATCH" })).status,
  ).toBe(409);
  expect((await kitchen("/staff/orders")).data[0].notes).toBe(update.notes);
  expect((await owner("/staff/orders")).data[0].next_statuses).toEqual([
    "confirmed",
    "cancelled",
  ]);
  expect((await owner(path + "/status", { status: "cancelled" })).status).toBe(
    200,
  );
  expect(
    (
      await owner(
        path + "/notes",
        { previous: update.notes, notes: "" },
        { method: "PATCH" },
      )
    ).status,
  ).toBe(409);
});

it("takes a QR order through kitchen, floor, cashier and private receipt", async () => {
  const waiter = browser(),
    kitchen = browser(),
    cashier = browser(),
    guest = browser(),
    outsider = browser();
  expect((await outsider("/staff/orders")).status).toBe(401);
  for (const [role, client] of [
    ["waiter", waiter],
    ["cashier", cashier],
    ["kitchen", kitchen],
  ] as const) {
    expect(
      (await client("/auth/login", { username: role, password })).status,
    ).toBe(200);
  }
  expect((await kitchen("/staff/tables")).status).toBe(403);
  expect((await guest("/table/01")).status).toBe(404);
  expect((await guest("/table/" + qr)).data.number).toBe("01");
  const session = await waiter("/staff/tables/t1/session", { action: "open" });
  expect(session.status).toBe(200);
  expect(
    (
      await guest(
        "/table/join",
        { qr, code: session.data.code },
        { origin: "https://external.invalid" },
      )
    ).status,
  ).toBe(403);
  expect(
    (await guest("/table/join", { qr, code: session.data.code })).status,
  ).toBe(200);
  expect((await guest("/menu")).data.products).toContainEqual(
    expect.objectContaining({ id: "burger", price: 100000 }),
  );
  expect((await guest("/products/burger/suggestions")).status).toBe(200);
  const order = {
    key: crypto.randomUUID(),
    mode: "dine-in",
    method: "counter",
    coupon: "",
    notes: "",
    items: [
      { productId: "burger", quantity: 2, options: ["cheese"], notes: "" },
    ],
  };
  expect((await guest("/orders", { ...order, total: 1 })).status).toBe(422);
  expect((await guest("/orders", { ...order, expectedTotal: 1 })).status).toBe(
    409,
  );
  expect(
    (
      await guest("/orders", {
        ...order,
        items: [{ ...order.items[0], options: ["invalid"] }],
      })
    ).status,
  ).toBe(422);
  const created = await guest("/orders", order);
  expect(created.status).toBe(201);
  expect(created.data.total).toBe(220000);
  const id = created.data.id;
  const owner = browser();
  expect(
    (await owner("/auth/login", { username: "owner", password })).status,
  ).toBe(200);
  expect(
    (
      await kitchen("/staff/orders/" + id + "/support", {
        message: "Check ingredient substitution",
      })
    ).status,
  ).toBe(201);
  expect((await kitchen("/staff/kitchen-support")).status).toBe(403);
  const help = await owner("/staff/kitchen-support");
  expect(help.data).toHaveLength(1);
  expect(
    (await owner("/staff/kitchen-support/" + help.data[0].id + "/resolve", {}))
      .status,
  ).toBe(200);
  expect((await owner("/staff/kitchen-support")).data).toHaveLength(0);

  expect((await guest("/orders", order)).data.id).toBe(id);
  expect(
    (await guest("/orders", { ...order, key: crypto.randomUUID() })).status,
  ).toBe(409);
  expect(db.prepare("SELECT COUNT(*) AS n FROM orders").get()?.n).toBe(1);
  expect(db.prepare("SELECT quantity FROM inventory").get()?.quantity).toBe(1);
  expect((await outsider("/orders/" + id)).status).toBe(404);
  expect((await guest("/requests", { kind: "bill" })).status).toBe(201);
  const requests = await waiter("/staff/requests");
  expect(requests.data).toHaveLength(1);
  expect(
    (await waiter("/staff/requests/" + requests.data[0].id + "/resolve", {}))
      .status,
  ).toBe(200);
  expect((await waiter("/staff/requests")).data).toHaveLength(0);
  for (const status of ["confirmed", "preparing", "ready"])
    expect(
      (await kitchen("/staff/orders/" + id + "/status", { status })).status,
    ).toBe(200);
  expect(
    (await waiter("/staff/orders/" + id + "/status", { status: "served" }))
      .status,
  ).toBe(200);
  expect(
    (await cashier("/staff/orders/" + id + "/status", { status: "completed" }))
      .status,
  ).toBe(409);
  for (const [amount, reference] of [
    [100000, "split-a"],
    [120000, "split-b"],
  ] as const) {
    const payment = {
      entries: [{ orderId: id, amount }],
      reference,
      method: "cash",
    };
    expect((await cashier("/staff/payments", payment)).status).toBe(200);
    expect((await cashier("/staff/payments", payment)).status).toBe(200);
  }
  expect(
    (await cashier("/staff/orders/" + id + "/status", { status: "completed" }))
      .status,
  ).toBe(200);
  expect((await guest("/orders/" + id)).data).toMatchObject({
    status: "completed",
    paid: 220000,
    table_number: "01",
  });
  expect(
    (
      await guest("/orders/" + id + "/review", {
        stars: 5,
        food: 5,
        service: 5,
        comment: "Sample test",
      })
    ).status,
  ).toBe(201);
  const reports = await owner("/admin/reports?days=1");
  expect(reports.status).toBe(200);
  expect(reports.data.costs).toMatchObject({
    food_cost: 6000,
    gross_profit: 214000,
    covered: 1,
    lines: 1,
  });
  db.exec("UPDATE dining_sessions SET expires_at=unixepoch()-1");
  expect(
    (await guest("/orders", { ...order, key: crypto.randomUUID() })).status,
  ).toBe(403);
});

it("preserves stock and records history when a cashier cancels once", async () => {
  const guest = browser(),
    cashier = browser();
  await cashier("/auth/login", { username: "cashier", password });
  const created = await guest("/orders", {
    key: crypto.randomUUID(),
    mode: "takeaway",
    method: "cash",
    coupon: "",
    notes: "",
    items: [{ productId: "burger", quantity: 3, options: [], notes: "" }],
  });
  expect(created.status).toBe(201);
  expect((await guest("/menu")).data.products).toContainEqual(
    expect.objectContaining({ id: "burger", in_stock: 0 }),
  );
  const path = "/staff/orders/" + created.data.id + "/status";
  expect((await cashier(path, { status: "cancelled" })).status).toBe(200);
  expect((await cashier(path, { status: "cancelled" })).status).toBe(200);
  expect(db.prepare("SELECT quantity FROM inventory").get()?.quantity).toBe(3);
  expect(
    db.prepare("SELECT count(*) AS n FROM order_status_history").get()?.n,
  ).toBe(2);
});

it("allows admin management while protecting owner records and guest access", async () => {
  const owner = browser(),
    guest = browser();
  await owner("/auth/login", { username: "owner", password });
  expect((await guest("/admin/categories")).status).toBe(401);
  const category = { name: "Desserts", active: 1 };
  expect(
    (await owner("/admin/categories/desserts", category, { method: "PUT" }))
      .status,
  ).toBe(200);
  expect(
    (
      await owner(
        "/admin/categories/desserts",
        { ...category, active: 0 },
        { method: "PUT" },
      )
    ).status,
  ).toBe(200);
  expect(
    (await guest("/menu")).data.categories.map((x: { id: string }) => x.id),
  ).not.toContain("desserts");
  expect(
    (
      await owner(
        "/admin/employees/owner",
        { username: "owner", role: "admin", active: 0 },
        { method: "PUT" },
      )
    ).status,
  ).toBe(403);
});

it("verifies sandbox notifications, rejects wrong amounts and records each payment once", async () => {
  const origin = "https://staging.example.test";
  const merchant = "test-merchant";
  const secret = "sandbox-test-fixture";
  const md5 = (value: string) =>
    createHash("md5").update(value).digest("hex").toUpperCase();
  const env = {
    DB: binding as unknown as D1Database,
    APP_ENV: "staging",
    PUBLIC_BASE_URL: origin,
    SESSION_SECRET: "test-session-secret-".repeat(3),
    PAYHERE_MODE: "sandbox",
    PAYHERE_MERCHANT_ID: merchant,
    PAYHERE_MERCHANT_SECRET: secret,
    ENABLE_ONLINE_PAYMENTS: "true",
  };
  const cookieJar = new Map<string, string>();
  async function call(route: string, body: unknown, form = false) {
    const response = await worker.fetch(
      new Request(origin + "/api" + route, {
        method: "POST",
        headers: {
          Origin: origin,
          "Content-Type": form
            ? "application/x-www-form-urlencoded"
            : "application/json",
          Cookie: [...cookieJar.values()].join("; "),
        },
        body: form ? String(body) : JSON.stringify(body),
      }),
      env,
    );
    for (const value of response.headers.getSetCookie()) {
      const pair = value.split(";")[0];
      cookieJar.set(pair.split("=")[0], pair);
    }
    return response;
  }
  const orderResponse = await call("/orders", {
    key: crypto.randomUUID(),
    mode: "takeaway",
    method: "counter",
    notes: "",
    coupon: "",
    items: [{ productId: "burger", quantity: 1, options: [], notes: "" }],
  });
  expect(orderResponse.status).toBe(201);
  const order = (await orderResponse.json()) as { id: string };
  const started = await call("/payhere/init", {
    order: order.id,
    first_name: "Sample",
    last_name: "Guest",
    email: "guest@example.test",
    phone: "0700000000",
    address: "Test address",
    city: "Colombo",
  });
  expect(started.status).toBe(200);
  const { fields } = (await started.json()) as {
    fields: { order_id: string; hash: string };
  };
  expect(fields.hash).toBe(
    md5(merchant + fields.order_id + "1000.00LKR" + md5(secret)),
  );
  function notify(amount: string, status: string, valid = true) {
    const signature = valid
      ? md5(merchant + fields.order_id + amount + "LKR" + status + md5(secret))
      : "invalid";
    return call(
      "/payhere/notify",
      new URLSearchParams({
        merchant_id: merchant,
        order_id: fields.order_id,
        payhere_amount: amount,
        payhere_currency: "LKR",
        status_code: status,
        md5sig: signature,
      }),
      true,
    );
  }
  expect((await notify("1000.00", "2", false)).status).toBe(403);
  expect((await notify("100.00", "2")).status).toBe(409);
  expect((await notify("1000.00", "0")).status).toBe(200);
  expect((await notify("1000.00", "2")).status).toBe(200);
  expect((await notify("1000.00", "2")).status).toBe(200);
  expect(
    db.prepare("SELECT count(*) AS n,SUM(amount) AS total FROM payments").get(),
  ).toMatchObject({ n: 1, total: 100000 });
  expect((await notify("1000.00", "-3")).status).toBe(200);
  expect(db.prepare("SELECT status FROM payhere_attempts").get()).toMatchObject(
    { status: "refunded" },
  );
  expect(
    db.prepare("SELECT SUM(amount) AS total FROM payments").get(),
  ).toMatchObject({ total: 0 });
});
