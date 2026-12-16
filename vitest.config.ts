import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
  },
  test: {
    dir: "src",
    include: ["**/*.test.ts"],
    // The Amplify adapter output bundles its own node_modules (with another vitest).
    exclude: ["**/node_modules/**", ".amplify/**", ".next/**"],
    environment: "node",
  },
});
