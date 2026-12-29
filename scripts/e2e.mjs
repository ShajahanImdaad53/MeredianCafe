import { mkdtempSync, mkdirSync, readdirSync, readFileSync } from "node:fs";
import { randomBytes, randomUUID, pbkdf2Sync } from "node:crypto";
import { spawnSync } from "node:child_process";
import { resolve, join } from "node:path";
import { executeLocal, literal } from "./local-db.mjs";

const directory = resolve(".wrangler/e2e");
mkdirSync(directory, { recursive: true });
process.env.MEREDIAN_TEST_STATE = mkdtempSync(join(directory, "run-"));
process.env.MEREDIAN_TEST_PASSWORD = randomBytes(24).toString("hex");
for (const file of readdirSync("database/migrations")
  .filter((name) => name.endsWith(".sql"))
  .sort()) {
  executeLocal(readFileSync(join("database/migrations", file), "utf8"));
}
const seed = spawnSync(process.execPath, ["scripts/seed.mjs"], {
  stdio: "inherit",
});
if (seed.status !== 0) process.exit(seed.status ?? 1);
const salt = randomBytes(16).toString("hex");
const hash =
  salt +
  ":" +
  pbkdf2Sync(
    process.env.MEREDIAN_TEST_PASSWORD,
    salt,
    600000,
    32,
    "sha256",
  ).toString("hex");
executeLocal(
  `INSERT INTO users(id,username,password,role) VALUES (${literal(randomUUID())},'browser-test',${literal(hash)},'owner');`,
);
const runner = spawnSync(
  process.execPath,
  ["node_modules/@playwright/test/cli.js", "test", ...process.argv.slice(2)],
  { stdio: "inherit" },
);
process.exit(runner.status ?? 1);
