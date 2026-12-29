import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwind from "@tailwindcss/vite";
const testing = Boolean(process.env.MEREDIAN_TEST_STATE);
export default defineConfig({
  root: "apps/web",
  plugins: [react(), tailwind()],
  server: {
    port: testing ? 15173 : 5173,
    strictPort: true,
    proxy: {
      "/api": testing ? "http://127.0.0.1:18787" : "http://127.0.0.1:8787",
    },
  },
});
