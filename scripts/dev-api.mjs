import { spawn } from "node:child_process";
const state = process.env.MEREDIAN_TEST_STATE;
const port = state ? "18787" : "8787";
const args = ["node_modules/wrangler/bin/wrangler.js", "dev", "--port", port];
if (state)
  args.push(
    "--persist-to",
    state,
    "--var",
    "PUBLIC_BASE_URL:http://localhost:15173",
  );
const worker = spawn(process.execPath, args, { stdio: "inherit" });
worker.on("exit", (code) => process.exit(code ?? 1));
for (const signal of ["SIGINT", "SIGTERM"])
  process.on(signal, () => worker.kill(signal));
