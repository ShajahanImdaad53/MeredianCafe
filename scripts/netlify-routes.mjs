import { writeFile } from "node:fs/promises";

const configuredOrigin = process.env.MEREDIAN_WORKER_URL?.trim();
const worker = URL.canParse(configuredOrigin ?? "")
  ? new URL(configuredOrigin)
  : null;

if (
  !worker ||
  worker.protocol !== "https:" ||
  configuredOrigin.replace(/\/$/, "") !== worker.origin ||
  worker.origin === process.env.URL
) {
  throw new Error(
    "Set MEREDIAN_WORKER_URL to the separate HTTPS Worker origin.",
  );
}

await writeFile(
  new URL("../apps/web/dist/_redirects", import.meta.url),
  `/api/* ${worker.origin}/api/:splat 200!\n/* /index.html 200\n`,
);
