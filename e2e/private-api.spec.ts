import { expect, test } from "@playwright/test";

const batch = { changes: [{ id: "5b0f6f1e-7c1d-4b8e-9a53-0d6f7f1f2a01" }] };

test("the private API refuses requests without a session", async ({ request }) => {
  expect((await request.post("/api/sync", { data: batch })).status()).toBe(401);
  expect((await request.get("/api/me/export")).status()).toBe(401);
  expect((await request.get("/api/me/trainings")).status()).toBe(401);
});

test("sync refuses other sites and bodies that are not JSON", async ({ request }) => {
  const fromOtherSite = { data: batch, headers: { "sec-fetch-site": "cross-site" } };
  expect((await request.post("/api/sync", fromOtherSite)).status()).toBe(403);
  expect((await request.post("/api/sync", { form: { changes: "x" } })).status()).toBe(403);
});

test("a Google answer that this browser did not start signs nobody in", async ({ page, context }) => {
  await page.goto("/?amplifygen3_mode=token&amplifygen3_resume=stolen");
  await expect(page).toHaveURL("/entrar?google=error");
  expect((await context.cookies()).some(({ name }) => name.includes("session_token"))).toBe(false);
});
