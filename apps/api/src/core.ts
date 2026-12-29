import type { Context } from "hono";
import { getCookie, setCookie } from "hono/cookie";
import { HTTPException } from "hono/http-exception";
import { z } from "zod";
import { digest, random } from "./security";
export type Role =
  "owner" | "admin" | "manager" | "kitchen" | "waiter" | "cashier";
export type Staff = { id: string; username: string; role: Role };
export type Env = {
  Bindings: {
    DB: D1Database;
    ASSETS?: Fetcher;
    APP_ENV: string;
    PUBLIC_BASE_URL: string;
    SESSION_SECRET?: string;
    FIREBASE_WEB_API_KEY?: string;
    PAYHERE_MERCHANT_ID?: string;
    PAYHERE_MERCHANT_SECRET?: string;
    PAYHERE_MODE?: string;
    ENABLE_ONLINE_PAYMENTS?: string;
    IMAGES?: R2Bucket;
  };
  Variables: { staff: Staff };
};
export type Ctx = Context<Env>;
export const managers: Role[] = ["owner", "admin", "manager"];
export const now = () => Math.floor(Date.now() / 1000);
export function fail(
  status: 400 | 401 | 403 | 404 | 409 | 413 | 422 | 429 | 503,
  message: string,
): never {
  throw new HTTPException(status, { message });
}
export function sql(c: Ctx, query: string, ...args: unknown[]) {
  return c.env.DB.prepare(query).bind(...args);
}
export async function rows<T = Record<string, unknown>>(
  c: Ctx,
  query: string,
  ...args: unknown[]
) {
  return (await sql(c, query, ...args).all<T>()).results;
}
export async function input<T extends z.ZodType>(
  c: Ctx,
  schema: T,
): Promise<z.output<T>> {
  if (
    !c.req.header("Content-Type")?.toLowerCase().startsWith("application/json")
  )
    fail(400, "Expected JSON.");
  const reader = c.req.raw.body?.getReader();
  const decoder = new TextDecoder();
  let body = "";
  let size = 0;
  if (reader) {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > 32768) {
        await reader.cancel();
        fail(413, "Request is too large.");
      }
      body += decoder.decode(value, { stream: true });
    }
  }
  let payload: unknown;
  try {
    payload = JSON.parse(body + decoder.decode());
  } catch {
    fail(400, "Invalid JSON.");
  }
  const parsed = schema.safeParse(payload);
  if (!parsed.success)
    fail(
      422,
      parsed.error.issues
        .map((issue) => issue.path.join(".") + " " + issue.message)
        .join("; "),
    );
  return parsed.data;
}
export function cookie(c: Ctx, name: string, value: string, maxAge: number) {
  setCookie(c, name, value, {
    httpOnly: true,
    sameSite: "Strict",
    secure: c.env.APP_ENV !== "development",
    path: "/",
    maxAge,
  });
}
export const tokenKey = (c: Ctx, token: string) =>
  digest((c.env.SESSION_SECRET || "") + ":" + token);
export async function staff(c: Ctx, roles?: Role[]) {
  const key = await tokenKey(c, getCookie(c, "mc_staff") || "");
  const user = await sql(
    c,
    "SELECT users.id,username,role FROM sessions JOIN users ON users.id=user_id WHERE token=? AND expires_at>? AND active=1",
    key,
    now(),
  ).first<Staff>();
  if (!user) fail(401, "Staff sign-in required.");
  if (roles && !roles.includes(user.role)) fail(403, "Permission denied.");
  c.set("staff", user);
  return user;
}
export type Diner = {
  id: string;
  dining_id: string | null;
  number: string | null;
  active: number;
};
export async function dining(c: Ctx, create = false): Promise<Diner | null> {
  const key = getCookie(c, "mc_guest");
  const user =
    key &&
    (await sql(
      c,
      `SELECT diners.id,dining_id,number,
    COALESCE(dining_sessions.expires_at>? AND closed_at IS NULL AND restaurant_tables.active=1,0) AS active
    FROM diners LEFT JOIN dining_sessions ON dining_sessions.id=dining_id
    LEFT JOIN restaurant_tables ON restaurant_tables.id=table_id WHERE diners.id=? AND diners.expires_at>?`,
      now(),
      await tokenKey(c, key),
      now(),
    ).first<Diner>());
  if (user) return user;
  if (!create) return null;
  const token = random();
  const id = await tokenKey(c, token);
  await sql(
    c,
    "INSERT INTO diners VALUES (?,NULL,?)",
    id,
    now() + 604800,
  ).run();
  cookie(c, "mc_guest", token, 604800);
  return { id, dining_id: null, number: null, active: 0 };
}
export async function limit(c: Ctx, key: string, max: number, seconds: number) {
  const window = Math.floor(now() / seconds);
  const bucket = await digest(key + ":" + window);
  const result = await sql(
    c,
    `INSERT INTO rate_limits VALUES (?,1,?) ON CONFLICT(bucket) DO UPDATE SET hits=hits+1 RETURNING hits`,
    bucket,
    (window + 1) * seconds,
  ).first<number>("hits");
  if ((result ?? max + 1) > max)
    fail(429, "Too many requests. Try again shortly.");
}
export const ip = (c: Ctx) => c.req.header("CF-Connecting-IP") || "local";
export const audit = (c: Ctx, action: string, target: string) =>
  sql(
    c,
    "INSERT INTO audit_logs(actor,action,target) VALUES (?,?,?)",
    c.get("staff").id,
    action,
    target,
  );
export const text = z.string().trim();
export const identifier = text
  .min(1)
  .max(80)
  .regex(/^[a-zA-Z0-9_-]+$/);
export const money = z.number().int().min(0).max(100000000);
export const bit = z.number().int().min(0).max(1);
