import { randomBytes, pbkdf2Sync, randomUUID } from "node:crypto";
import { executeLocal, literal } from "./local-db.mjs";

const username = process.env.MEREDIAN_OWNER_USERNAME?.trim() || "owner";
const password = process.env.MEREDIAN_OWNER_PASSWORD;
if (
  !/^[\w.-]{3,64}$/.test(username) ||
  !password ||
  password.length < 12 ||
  password.length > 128
) {
  console.error(
    "Set MEREDIAN_OWNER_PASSWORD to a password of 12–128 characters. MEREDIAN_OWNER_USERNAME is optional.",
  );
  process.exit(1);
}
const salt = randomBytes(16).toString("hex");
const hash =
  salt + ":" + pbkdf2Sync(password, salt, 600000, 32, "sha256").toString("hex");
executeLocal(`INSERT INTO users(id,username,password,role)
  SELECT ${literal(randomUUID())},${literal(username)},${literal(hash)},'owner'
  WHERE NOT EXISTS (SELECT 1 FROM users WHERE role='owner');`);
