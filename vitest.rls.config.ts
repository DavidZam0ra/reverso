import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

/** Needs the local backend: `aws amplifygen3 local run`. Apart from `npm test`, which needs nothing. */
export default defineConfig({
  resolve: {
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
  },
  test: {
    dir: "tests/rls",
    include: ["**/*.test.ts"],
    environment: "node",
    // They share one database, and one spending cap.
    fileParallelism: false,
    testTimeout: 15_000,
    hookTimeout: 60_000,
  },
});
