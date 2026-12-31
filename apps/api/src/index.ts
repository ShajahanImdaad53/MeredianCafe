import { Hono } from "hono";
import { secureHeaders } from "hono/secure-headers";
import { getCookie } from "hono/cookie";
import { HTTPException } from "hono/http-exception";
import { z } from "zod";
import {
  type Env,
  type Ctx,
  type Staff,
  cookie,
  fail,
  input,
  ip,
  limit,
  now,
  sql,
  staff,
  staffPasswordHash,
  text,
  tokenKey,
  audit,
} from "./core";
import { equal, random } from "./security";
import { customer } from "./customer";
import { operations } from "./operations";
import { admin } from "./admin";
import { payhere } from "./payhere";

const app = new Hono<Env>();
app.use(
  "*",
  secureHeaders({
    contentSecurityPolicy: {
      defaultSrc: ["'self'"],
      imgSrc: ["'self'", "data:", "blob:"],
      scriptSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'"],
      objectSrc: ["'none'"],
      frameAncestors: ["'none'"],
      formAction: ["'self'", "https://sandbox.payhere.lk"],
      baseUri: ["'none'"],
    },
    referrerPolicy: "no-referrer",
  }),
);
app.use("*", async (c, next) => {
  const development = c.env.APP_ENV === "development";
  if (
    !development &&
    (!c.env.SESSION_SECRET ||
      c.env.SESSION_SECRET.length < 32 ||
      !/^https:\/\/[a-z0-9.-]+$/i.test(c.env.PUBLIC_BASE_URL) ||
      c.env.PUBLIC_BASE_URL.endsWith(".invalid"))
  ) {
    fail(503, "Restaurant configuration is incomplete.");
  }
  if (c.req.path.startsWith("/api/")) {
    c.header("Cache-Control", "no-store");
    if (
      !["GET", "HEAD"].includes(c.req.method) &&
      c.req.path !== "/api/payhere/notify"
    ) {
      const origin = c.req.header("Origin");
      if (origin !== c.env.PUBLIC_BASE_URL)
        fail(403, "Request origin is not allowed.");
    }
  }
  await next();
});
app.onError((error, c) => {
  if (error instanceof HTTPException)
    return c.json({ error: error.message }, error.status);
  console.error("Unhandled request error", error);
  return c.json({ error: "The request could not be processed." }, 500);
});
app.get("/api/health", async (c) => {
  try {
    const settings = await sql(c, "SELECT id FROM restaurant_settings WHERE id=1").first();
    if (!settings) return c.json({ status: "unavailable" }, 503);
  } catch (error) {
    console.error("Database health check failed", error);
    return c.json({ status: "unavailable" }, 503);
  }
  return c.json({ status: "ok", environment: c.env.APP_ENV });
});
const credentials = z.object({
  username: text.min(3).max(64),
  password: z.string().min(1).max(128),
});
async function startSession(c: Ctx, user: Staff, duration: number) {
  const token = random();
  const previous = await tokenKey(c, getCookie(c, "mc_staff") || "");
  await c.env.DB.batch([
    sql(
      c,
      "DELETE FROM sessions WHERE token=? OR expires_at<=?",
      previous,
      now(),
    ),
    sql(
      c,
      "INSERT INTO sessions VALUES (?,?,?)",
      await tokenKey(c, token),
      user.id,
      now() + duration,
    ),
  ]);
  cookie(c, "mc_staff", token, duration);
  return c.json({ id: user.id, username: user.username, role: user.role });
}
app.get("/api/auth/options", (c) =>
  c.json({ firebase: Boolean(c.env.FIREBASE_WEB_API_KEY) }),
);
app.post("/api/auth/firebase", async (c) => {
  const key = c.env.FIREBASE_WEB_API_KEY;
  if (!key) fail(503, "Firebase sign-in is unavailable.");
  await limit(c, "firebase-ip:" + ip(c), 30, 900);
  const { email, password } = await input(
    c,
    z.object({
      email: text.email().max(254),
      password: credentials.shape.password,
    }),
  );
  await limit(c, "firebase-email:" + email.toLowerCase(), 8, 900);
  const url = new URL(
    "https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword",
  );
  url.searchParams.set("key", key);
  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password, returnSecureToken: true }),
    signal: AbortSignal.timeout(8000),
  }).catch(() => fail(503, "Firebase sign-in is temporarily unavailable."));
  if (response.status === 429)
    fail(429, "Too many requests. Try again shortly.");
  if (response.status >= 500)
    fail(503, "Firebase sign-in is temporarily unavailable.");
  if (!response.ok) fail(401, "Firebase sign-in failed.");
  const identity = z
    .object({
      localId: z.string().min(1).max(128),
      expiresIn: z.string().regex(/^\d{1,6}$/),
    })
    .safeParse(await response.json());
  if (!identity.success || Number(identity.data.expiresIn) < 1)
    fail(503, "Firebase sign-in is temporarily unavailable.");
  const user = await sql(
    c,
    "SELECT id,username,role FROM users WHERE firebase_uid=? AND active=1",
    identity.data.localId,
  ).first<Staff>();
  if (!user) fail(403, "This Firebase account is not linked to active staff.");
  return startSession(c, user, Math.min(3600, Number(identity.data.expiresIn)));
});
app.post("/api/auth/login", async (c) => {
  await limit(c, "login-ip:" + ip(c), 30, 900);
  const { username, password } = await input(c, credentials);
  await limit(c, "login-user:" + username.toLowerCase(), 8, 900);
  const user = await sql(
    c,
    "SELECT id,username,role,password FROM users WHERE username=? AND active=1 AND firebase_uid IS NULL",
    username,
  ).first<Staff & { password: string }>();
  const stored =
    user?.password || "00000000000000000000000000000000:" + "0".repeat(64);
  if (
    !equal(await staffPasswordHash(c, password, stored.split(":")[0]), stored) ||
    !user
  )
    fail(401, "Invalid username or password.");
  return startSession(c, user, 28800);
});
app.get("/api/auth/me", async (c) => c.json(await staff(c)));
app.post("/api/auth/logout", async (c) => {
  await sql(
    c,
    "DELETE FROM sessions WHERE token=?",
    await tokenKey(c, getCookie(c, "mc_staff") || ""),
  ).run();
  cookie(c, "mc_staff", "", 0);
  return c.json({ ok: true });
});
app.post("/api/auth/password", async (c) => {
  const user = await staff(c);
  await limit(c, "password:" + user.id, 8, 900);
  const body = await input(
    c,
    z.object({
      current: z.string().min(1).max(128),
      replacement: z.string().min(12).max(128),
    }),
  );
  const hash = await sql(
    c,
    "SELECT password FROM users WHERE id=? AND firebase_uid IS NULL",
    user.id,
  ).first<string>("password");
  if (
    !hash ||
    !equal(await staffPasswordHash(c, body.current, hash.split(":")[0]), hash)
  )
    fail(403, "Current password does not match.");
  await c.env.DB.batch([
    sql(
      c,
      "UPDATE users SET password=? WHERE id=? AND password=? AND firebase_uid IS NULL",
      await staffPasswordHash(c, body.replacement),
      user.id,
      hash,
    ),
    sql(c, "DELETE FROM sessions WHERE user_id=?", user.id),
    audit(c, "password.change", user.id),
  ]);
  cookie(c, "mc_staff", "", 0);
  return c.json({ ok: true });
});
app.route("/api", customer);
app.route("/api", payhere);
app.route("/api/staff", operations);
app.route("/api/admin", admin);
app.get("/api/images/:key", async (c) => {
  const key = c.req.param("key");
  if (!/^[a-f0-9]+\.(jpg|png|webp)$/.test(key)) fail(404, "Image not found.");
  const stored = await sql(c, "SELECT content_type, body FROM product_images WHERE key=?", key)
    .first<{ content_type: string; body: number[] }>();
  if (stored) {
    c.header("Cache-Control", "public, max-age=86400");
    c.header("Content-Type", stored.content_type);
    return c.body(new Uint8Array(stored.body));
  }
  const image = await c.env.IMAGES?.get(key);
  if (!image) fail(404, "Image not found.");
  c.header("Cache-Control", "public, max-age=86400");
  c.header(
    "Content-Type",
    image.httpMetadata?.contentType || "application/octet-stream",
  );
  return c.body(image.body);
});
app.get("/api/*", (c) => c.json({ error: "Endpoint not found." }, 404));
app.get("*", async (c) => {
  if (c.req.path.startsWith("/api/"))
    return c.json({ error: "Endpoint not found." }, 404);
  return c.env.ASSETS ? c.env.ASSETS.fetch(c.req.raw) : c.notFound();
});
app.notFound((c) => c.json({ error: "Endpoint not found." }, 404));

export default {
  fetch: app.fetch,
  async scheduled(_event: ScheduledController, env: Env["Bindings"]) {
    await env.DB.batch([
      env.DB.prepare("DELETE FROM rate_limits WHERE expires_at<=unixepoch()"),
      env.DB.prepare("DELETE FROM sessions WHERE expires_at<=unixepoch()"),
    ]);
  },
};
