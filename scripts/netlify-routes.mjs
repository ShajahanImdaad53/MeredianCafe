import { writeFile } from "node:fs/promises";

const configuredOrigin = process.env.MEREDIAN_WORKER_URL?.trim();
const worker = URL.canParse(configuredOrigin ?? "")
  ? new URL(configuredOrigin)
  : null;

if (
  configuredOrigin &&
  (!worker ||
    worker.protocol !== "https:" ||
    configuredOrigin.replace(/\/$/, "") !== worker.origin ||
    worker.origin === process.env.URL)
) {
  throw new Error(
    "Set MEREDIAN_WORKER_URL to the separate HTTPS Worker origin.",
  );
}

const apiRoute = worker
  ? `/api/* ${worker.origin}/api/:splat 200!`
  : "/api/* /api-unavailable.json 404!";

await writeFile(
  new URL("../apps/web/dist/_redirects", import.meta.url),
  `${apiRoute}\n/* /index.html 200\n`,
);
