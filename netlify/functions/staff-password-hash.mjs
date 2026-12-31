import { pbkdf2, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";

const derive = promisify(pbkdf2);
const headers = { "Cache-Control": "no-store" };

export default async function handler(request) {
  const secret = process.env.STAFF_HASH_SECRET;
  const authorization = Buffer.from(request.headers.get("Authorization") ?? "");
  const expected = Buffer.from(`Bearer ${secret}`);
  if (
    !secret ||
    secret.length < 32 ||
    authorization.length !== expected.length ||
    !timingSafeEqual(authorization, expected)
  ) {
    return new Response(null, { status: 404, headers });
  }
  if (request.method !== "POST") {
    return new Response(null, { status: 405, headers });
  }
  const input = await request.json().catch(() => null);
  if (
    typeof input?.password !== "string" ||
    input.password.length < 1 ||
    input.password.length > 128 ||
    typeof input.salt !== "string" ||
    !/^[a-f0-9]{32}$/.test(input.salt)
  ) {
    return new Response(null, { status: 400, headers });
  }
  const hash = await derive(input.password, input.salt, 600000, 32, "sha256");
  return Response.json({ hash: hash.toString("hex") }, { headers });
}
