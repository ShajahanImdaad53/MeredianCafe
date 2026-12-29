import { spawnSync } from "node:child_process";
import { mkdtempSync, writeFileSync, rmSync, rmdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

export const literal = (value) =>
  "'" + String(value).replaceAll("'", "''") + "'";
export function executeLocal(sql) {
  const folder = mkdtempSync(join(tmpdir(), "meredian-"));
  const file = join(folder, "local.sql");
  try {
    writeFileSync(file, sql, { mode: 0o600 });
    const args = [
      "node_modules/wrangler/bin/wrangler.js",
      "d1",
      "execute",
      "DB",
      "--local",
      "--file",
      file,
    ];
    if (process.env.MEREDIAN_TEST_STATE)
      args.push("--persist-to", process.env.MEREDIAN_TEST_STATE);
    const run = spawnSync(process.execPath, args, {
      stdio: ["ignore", "pipe", "inherit"],
      encoding: "utf8",
    });
    if (run.error) throw run.error;
    if (run.status !== 0) {
      console.error(run.stdout);
      throw new Error("Local D1 command failed.");
    }
    console.log("Local D1 statements applied.");
  } finally {
    rmSync(file, { force: true });
    rmdirSync(folder);
  }
}
