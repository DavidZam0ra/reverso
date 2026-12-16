import { expect, test } from "@playwright/test";

test("keep-alive rejects requests without the cron secret", async ({ request }) => {
  const withoutHeader = await request.post("/api/cron/keepalive");
  const withWrongSecret = await request.post("/api/cron/keepalive", {
    headers: { Authorization: `Bearer ${"x".repeat(40)}` },
  });

  expect(withoutHeader.status()).toBe(401);
  expect(withWrongSecret.status()).toBe(401);
});
