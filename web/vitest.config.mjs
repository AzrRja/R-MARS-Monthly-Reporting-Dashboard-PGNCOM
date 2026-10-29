import { defineConfig } from "vitest/config";
import path from "node:path";
import { fileURLToPath } from "node:url";
const __dirname = path.dirname(fileURLToPath(import.meta.url));
export default defineConfig({
  resolve: { alias: { "@": path.resolve(__dirname, "./src") } },
  test: { root: __dirname, environment: "jsdom", setupFiles: ["./src/test/setup.ts"], globals: true, css: true, include: ["src/**/*.test.{ts,tsx}"] },
});
