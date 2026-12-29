import { Hono } from "hono";
import { randomInt } from "node:crypto";
import { z } from "zod";
import {
  type Env,
  audit,
  bit,
  fail,
  input,
  managers,
  money,
  now,
  rows,
  sql,
  staff,
  text,
} from "./core";
import { canTransition, statuses, type Status } from "./domain";
import { orderList, details } from "./customer";

export const operations = new Hono<Env>();
const floor = [...managers, "waiter"] as const;
const billing = [...managers, "cashier"] as const;
operations.get("/orders", async (c) => {
  const { role } = await staff(c);
  const filters = {
    kitchen:
      "o.status IN ('received','confirmed','preparing','ready','served','completed')",
    waiter: "o.status IN ('ready','served')",
    cashier: "o.status NOT IN ('cancelled')",
  };
  const clause = filters[role as keyof typeof filters] || "1=1";
  const list = await rows<{ id: string; status: Status }>(
    c,
    orderList +
      " WHERE " +
      clause +
      " ORDER BY (o.status='completed'),o.created_at DESC LIMIT 50",
  );
  return c.json(
    await Promise.all(
      list.map(async (order) => ({
        ...order,
        ...(await details(c, order.id)),
        next_statuses: statuses.filter((status) =>
          canTransition(order.status, status, role),
        ),
      })),
    ),
  );
});
operations.patch("/orders/:id/notes", async (c) => {
  const user = await staff(c, managers);
  const id = c.req.param("id");
  const note = text.max(500);
  const { notes, previous } = await input(
    c,
    z.object({ notes: note, previous: note }),
  );
  const [result] = await c.env.DB.batch([
    sql(
      c,
      `UPDATE orders SET notes=? WHERE id=? AND notes=?
       AND status IN ('received','confirmed','preparing','ready')`,
      notes,
      id,
      previous,
    ),
    sql(
      c,
      "INSERT INTO audit_logs(actor,action,target) SELECT ?,'order.notes',? WHERE changes()=1",
      user.id,
      id,
    ),
  ]);
  if (!result.meta.changes)
    fail(409, "Order changed or notes can no longer be edited.");
  return c.json({ ok: true });
});
operations.post("/orders/:id/status", async (c) => {
  const user = await staff(c);
  const id = c.req.param("id");
  const { status } = await input(c, z.object({ status: z.enum(statuses) }));
  const order = await sql(
    c,
    "SELECT status,total FROM orders WHERE id=?",
    id,
  ).first<{ status: Status; total: number }>();
  if (!order) fail(404, "Order not found.");
  if (status === order.status) return c.json({ ok: true });
  if (!canTransition(order.status, status, user.role))
    fail(403, "This status change is not allowed.");
  const update = sql(
    c,
    `UPDATE orders SET status=?,updated_at=unixepoch() WHERE id=? AND status=?
    AND (? NOT IN ('completed','cancelled') OR COALESCE((SELECT SUM(amount) FROM payments WHERE order_id=?),0)=?)`,
    status,
    id,
    order.status,
    status,
    id,
    status === "completed" ? order.total : 0,
  );
  const history = sql(
    c,
    "INSERT INTO order_status_history(order_id,status,actor) SELECT ?,?,? WHERE changes()=1",
    id,
    status,
    user.id,
  );
  const statements = [update, history];
  if (status === "cancelled")
    statements.push(
      sql(
        c,
        `INSERT INTO stock_movements(id,ingredient_id,delta,reason,actor)
    SELECT 'cancel-'||id,ingredient_id,-delta,'cancelled order',? FROM stock_movements WHERE order_id=? AND changes()=1`,
        user.id,
        id,
      ),
    );
  if (status === "completed")
    statements.push(
      sql(
        c,
        "INSERT OR IGNORE INTO invoices(order_id) SELECT ? WHERE changes()=1",
        id,
      ),
    );
  const [result] = await c.env.DB.batch(statements);
  if (!result.meta.changes)
    fail(409, "Order status or payment balance changed.");
  return c.json({ ok: true });
});
operations.post("/orders/:id/estimate", async (c) => {
  await staff(c, [...managers, "kitchen"]);
  const id = c.req.param("id");
  const { minutes } = await input(
    c,
    z.object({ minutes: z.number().int().min(1).max(240) }),
  );
  const [result] = await c.env.DB.batch([
    sql(
      c,
      "UPDATE orders SET estimate=?,updated_at=unixepoch() WHERE id=? AND status IN ('received','confirmed','preparing')",
      minutes,
      id,
    ),
    audit(c, "order.estimate", id),
  ]);
  if (!result.meta.changes)
    fail(409, "Estimate cannot be changed at this stage.");
  return c.json({ ok: true });
});
operations.get("/tables", async (c) => {
  await staff(c, [...floor]);
  return c.json(
    await rows(
      c,
      `SELECT t.id,t.number,t.capacity,t.active,t.cleaning,d.expires_at,d.code
    FROM restaurant_tables t LEFT JOIN dining_sessions d ON d.table_id=t.id AND d.closed_at IS NULL AND d.expires_at>unixepoch() ORDER BY t.number`,
    ),
  );
});
operations.post("/tables/:id/session", async (c) => {
  await staff(c, [...floor]);
  const id = c.req.param("id");
  const { action } = await input(
    c,
    z.object({ action: z.enum(["open", "close"]) }),
  );
  if (action === "close") {
    await c.env.DB.batch([
      sql(
        c,
        "UPDATE dining_sessions SET closed_at=unixepoch() WHERE table_id=? AND closed_at IS NULL",
        id,
      ),
      sql(
        c,
        "UPDATE restaurant_tables SET cleaning=1 WHERE id=? AND changes()>0",
        id,
      ),
      audit(c, "table.close", id),
    ]);
    return c.json({ ok: true });
  }
  const code = String(randomInt(0, 1000000)).padStart(6, "0");
  try {
    const [, result] = await c.env.DB.batch([
      sql(
        c,
        "UPDATE dining_sessions SET closed_at=unixepoch() WHERE table_id=? AND closed_at IS NULL AND expires_at<=unixepoch()",
        id,
      ),
      sql(
        c,
        "INSERT INTO dining_sessions(id,table_id,code,expires_at) SELECT ?,id,?,? FROM restaurant_tables WHERE id=? AND active=1 AND cleaning=0",
        crypto.randomUUID(),
        code,
        now() + 10800,
        id,
      ),
      audit(c, "table.open", id),
    ]);
    if (!result.meta.changes) fail(409, "The table must be clean and active.");
  } catch (error) {
    if (/UNIQUE constraint/i.test(String(error)))
      fail(409, "A dining session is already active.");
    throw error;
  }
  return c.json({ code });
});
operations.post("/tables/:id/cleaning", async (c) => {
  await staff(c, [...floor]);
  const { cleaning } = await input(c, z.object({ cleaning: bit }));
  await sql(
    c,
    "UPDATE restaurant_tables SET cleaning=? WHERE id=?",
    cleaning,
    c.req.param("id"),
  ).run();
  return c.json({ ok: true });
});
operations.get("/requests", async (c) => {
  await staff(c, [...floor]);
  return c.json(
    await rows(
      c,
      `SELECT s.id,s.kind,s.created_at,t.number FROM service_requests s
    JOIN dining_sessions d ON s.dining_id=d.id JOIN restaurant_tables t ON t.id=d.table_id
    WHERE s.resolved_at IS NULL AND d.closed_at IS NULL AND d.expires_at>unixepoch() ORDER BY s.created_at LIMIT 100`,
    ),
  );
});
operations.post("/requests/:id/resolve", async (c) => {
  await staff(c, [...floor]);
  await sql(
    c,
    "UPDATE service_requests SET resolved_at=unixepoch() WHERE id=?",
    c.req.param("id"),
  ).run();
  return c.json({ ok: true });
});
operations.post("/payments", async (c) => {
  const user = await staff(c, [...billing]);
  const entry = z.object({ orderId: z.uuid(), amount: money.positive() });
  const form = await input(
    c,
    z.object({
      entries: z.array(entry).min(1).max(30),
      method: z.enum(["cash", "card"]),
      reference: text.min(1).max(100),
      refund: z.boolean().default(false),
    }),
  );
  if (form.refund && !managers.includes(user.role))
    fail(403, "A manager must record refunds.");
  if (new Set(form.entries.map((x) => x.orderId)).size !== form.entries.length)
    fail(422, "Each order may appear once.");
  const statements: D1PreparedStatement[] = [];
  for (const entry of form.entries) {
    const order = await sql(
      c,
      "SELECT status FROM orders WHERE id=?",
      entry.orderId,
    ).first<string>("status");
    if (!order || order === "cancelled")
      fail(409, "Order cannot be paid or refunded.");
    const amount = form.refund ? -entry.amount : entry.amount;
    const existing = await sql(
      c,
      "SELECT amount,method FROM payments WHERE order_id=? AND reference=?",
      entry.orderId,
      form.reference,
    ).first<{ amount: number; method: string }>();
    if (existing) {
      if (existing.amount !== amount || existing.method !== form.method)
        fail(409, "Payment reference already used.");
      continue;
    }
    statements.push(
      sql(
        c,
        `INSERT INTO payments(id,order_id,method,amount,reference,actor)
      SELECT ?,COALESCE((SELECT id FROM orders WHERE id=? AND status<>'cancelled'),'invalid'),?,?,?,?
      WHERE NOT EXISTS (SELECT 1 FROM payments WHERE order_id=? AND reference=? AND amount=? AND method=?)`,
        crypto.randomUUID(),
        entry.orderId,
        form.method,
        amount,
        form.reference,
        user.id,
        entry.orderId,
        form.reference,
        amount,
        form.method,
      ),
    );
    statements.push(
      audit(
        c,
        form.refund ? "payment.refund" : "payment.record",
        entry.orderId,
      ),
    );
  }
  try {
    if (statements.length) await c.env.DB.batch(statements);
  } catch (error) {
    if (/constraint|Payment balance exceeded/i.test(String(error)))
      fail(409, "Payment conflicts with the current balance or reference.");
    throw error;
  }
  return c.json({ ok: true });
});
operations.get("/payments", async (c) => {
  await staff(c, [...billing]);
  return c.json(
    await rows(
      c,
      `SELECT p.*,o.number FROM payments p JOIN orders o ON o.id=p.order_id
    WHERE date(p.created_at,'unixepoch','+330 minutes')=date('now','+330 minutes') ORDER BY p.created_at DESC LIMIT 300`,
    ),
  );
});

operations.get("/kitchen-support", async (c) => {
  await staff(c, managers);
  return c.json(
    await rows(
      c,
      `SELECT s.id,s.message,s.created_at,o.number,u.username FROM kitchen_support s
    JOIN orders o ON o.id=s.order_id JOIN users u ON u.id=s.requested_by
    WHERE s.resolved_at IS NULL ORDER BY s.created_at LIMIT 100`,
    ),
  );
});
operations.post("/orders/:id/support", async (c) => {
  const user = await staff(c, [...managers, "kitchen"]);
  const { message } = await input(
    c,
    z.object({ message: text.min(1).max(300) }),
  );
  const order = c.req.param("id");
  const result = await sql(
    c,
    `INSERT OR IGNORE INTO kitchen_support(id,order_id,requested_by,message)
    SELECT ?,id,?,? FROM orders WHERE id=? AND status IN ('received','confirmed','preparing','ready')`,
    crypto.randomUUID(),
    user.id,
    message,
    order,
  ).run();
  if (!result.meta.changes)
    fail(409, "This order is closed or already has an open request.");
  return c.json({ ok: true }, 201);
});
operations.post("/kitchen-support/:id/resolve", async (c) => {
  const user = await staff(c, managers);
  const id = c.req.param("id");
  await c.env.DB.batch([
    sql(
      c,
      "UPDATE kitchen_support SET resolved_at=unixepoch(),resolved_by=? WHERE id=? AND resolved_at IS NULL",
      user.id,
      id,
    ),
    audit(c, "kitchen.support.resolve", id),
  ]);
  return c.json({ ok: true });
});
