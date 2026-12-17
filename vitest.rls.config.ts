import { defineConfig } from "vitest/config";

/** Needs the local backend: `aws amplifygen3 local run`. Apart from `npm test`, which needs nothing. */
export default defineConfig({
  test: {
    dir: "tests/rls",
    include: ["**/*.test.ts"],
    environment: "node",
    testTimeout: 15_000,
    hookTimeout: 60_000,
  },
});
