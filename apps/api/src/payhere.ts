import { Hono } from "hono";
import { createHash } from "node:crypto";
import { z } from "zod";
import {
  type Ctx,
  type Env,
  dining,
  fail,
  input,
  ip,
  limit,
  sql,
  text,
} from "./core";
import { equal } from "./security";

export const payhere = new Hono<Env>();
const md5 = (value: string) =>
  createHash("md5").update(value, "utf8").digest("hex").toUpperCase();
const decimal = (minor: number) => (minor / 100).toFixed(2);
function config(c: Ctx) {
  const {
    PAYHERE_MERCHANT_ID: id,
    PAYHERE_MERCHANT_SECRET: secret,
    PAYHERE_MODE: mode,
    ENABLE_ONLINE_PAYMENTS: enabled,
    APP_ENV: env,
    PUBLIC_BASE_URL: base,
  } = c.env;
  if (
    env === "production" ||
    enabled !== "true" ||
    mode !== "sandbox" ||
    !id ||
    !secret ||
    !base.startsWith("https://")
  )
    fail(503, "PayHere sandbox is disabled.");
  return { id, secret: md5(secret), base };
}
payhere.get("/payhere/status", (c) => {
  const e = c.env;
  return c.json({
    enabled:
      e.APP_ENV !== "production" &&
      e.ENABLE_ONLINE_PAYMENTS === "true" &&
      e.PAYHERE_MODE === "sandbox" &&
      !!e.PAYHERE_MERCHANT_ID &&
      !!e.PAYHERE_MERCHANT_SECRET &&
      e.PUBLIC_BASE_URL.startsWith("https://"),
  });
});
payhere.post("/payhere/init", async (c) => {
  const cfg = config(c);
  const guest = await dining(c);
  if (!guest) fail(401, "Order access is required.");
  await limit(c, "payhere-init:" + guest.id, 15, 300);
  const required = text.min(1).max(100);
  const body = await input(
    c,
    z.object({
      order: z.uuid(),
      first_name: required,
      last_name: required,
      email: z.email().max(150),
      phone: required,
      address: required,
      city: required,
    }),
  );
  const order = await sql(
    c,
    `SELECT o.id,o.number,o.total,COALESCE((SELECT SUM(amount) FROM payments WHERE order_id=o.id),0) AS paid
    FROM orders o WHERE id=? AND diner_id=? AND status<>'cancelled'`,
    body.order,
    guest.id,
  ).first<{ id: string; number: string; total: number; paid: number }>();
  if (!order || order.total <= order.paid)
    fail(409, "There is no eligible balance due.");
  const created = crypto.randomUUID();
  await sql(
    c,
    "INSERT OR IGNORE INTO payhere_attempts(id,order_id,amount) VALUES (?,?,?)",
    created,
    order.id,
    order.total - order.paid,
  ).run();
  const attempt = await sql(
    c,
    "SELECT id,amount FROM payhere_attempts WHERE order_id=? AND status='pending'",
    order.id,
  ).first<{ id: string; amount: number }>();
  if (!attempt || attempt.amount !== order.total - order.paid)
    fail(409, "An existing payment attempt needs cashier review.");
  const amount = decimal(attempt.amount);
  const { first_name, last_name, email, phone, address, city } = body;
  const contact = { first_name, last_name, email, phone, address, city };
  return c.json({
    action: "https://sandbox.payhere.lk/pay/checkout",
    fields: {
      ...contact,
      merchant_id: cfg.id,
      order_id: attempt.id,
      items: order.number,
      currency: "LKR",
      amount,
      country: "Sri Lanka",
      return_url: cfg.base + "/order/" + order.id,
      cancel_url: cfg.base + "/order/" + order.id,
      notify_url: cfg.base + "/api/payhere/notify",
      hash: md5(cfg.id + attempt.id + amount + "LKR" + cfg.secret),
    },
  });
});
payhere.post("/payhere/notify", async (c) => {
  const cfg = config(c);
  await limit(c, "payhere-notify:" + ip(c), 180, 60);
  if (
    !c.req
      .header("Content-Type")
      ?.startsWith("application/x-www-form-urlencoded")
  )
    fail(400, "Invalid callback format.");
  const reader = c.req.raw.body?.getReader();
  const decoder = new TextDecoder();
  let raw = "";
  let length = 0;
  if (reader)
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      length += value.byteLength;
      if (length > 8192) {
        await reader.cancel();
        fail(413, "Callback too large.");
      }
      raw += decoder.decode(value, { stream: true });
    }
  const params = new URLSearchParams(raw + decoder.decode());
  const merchant = params.get("merchant_id") || "";
  const id = params.get("order_id") || "";
  const amount = params.get("payhere_amount") || "";
  const currency = params.get("payhere_currency") || "";
  const status = params.get("status_code") || "";
  const signature = params.get("md5sig") || "";
  if (
    merchant !== cfg.id ||
    currency !== "LKR" ||
    !["0", "2", "-1", "-2", "-3"].includes(status) ||
    !equal(
      signature,
      md5(merchant + id + amount + currency + status + cfg.secret),
    )
  )
    fail(403, "Callback signature is invalid.");
  const attempt = await sql(
    c,
    "SELECT order_id,amount FROM payhere_attempts WHERE id=?",
    id,
  ).first<{ order_id: string; amount: number }>();
  if (!attempt || amount !== decimal(attempt.amount))
    fail(409, "Payment reference or amount is invalid.");
  const event = id + ":" + status;
  const statements = [
    sql(
      c,
      "INSERT OR IGNORE INTO payhere_events VALUES (?,?,?,unixepoch())",
      event,
      id,
      status,
    ),
  ];
  if (status === "2" || status === "-3") {
    const credit = status === "2";
    statements.push(
      sql(
        c,
        `INSERT OR IGNORE INTO payments(id,order_id,method,amount,reference)
      SELECT ?,o.id,'payhere',?,? FROM orders o WHERE o.id=? AND o.status<>'cancelled' AND changes()=1
      AND (?=1 OR EXISTS(SELECT 1 FROM payments WHERE id=?))
      AND COALESCE((SELECT SUM(amount) FROM payments WHERE order_id=o.id),0)+? BETWEEN 0 AND o.total`,
        event,
        credit ? attempt.amount : -attempt.amount,
        event,
        attempt.order_id,
        Number(credit),
        id + ":2",
        credit ? attempt.amount : -attempt.amount,
      ),
    );
    statements.push(
      sql(
        c,
        `UPDATE payhere_attempts SET status=CASE WHEN EXISTS(SELECT 1 FROM payments WHERE id=?)
      THEN ? ELSE 'review' END WHERE id=? AND status<>'refunded'`,
        event,
        credit ? "paid" : "refunded",
        id,
      ),
    );
  } else if (status !== "0") {
    statements.push(
      sql(
        c,
        "UPDATE payhere_attempts SET status=? WHERE id=? AND status='pending' AND changes()=1",
        status === "-1" ? "cancelled" : "failed",
        id,
      ),
    );
  }
  await c.env.DB.batch(statements);
  return c.text("OK");
});
