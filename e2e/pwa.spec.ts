import { expect, test } from "@playwright/test";

test("manifest declares an installable app", async ({ request }) => {
  const response = await request.get("/manifest.webmanifest");
  const manifest = await response.json();

  expect(response.ok()).toBe(true);
  expect(manifest).toMatchObject({ display: "standalone", start_url: "/calendario", lang: "es" });
  expect(manifest.icons.map((icon: { sizes: string }) => icon.sizes)).toEqual(
    expect.arrayContaining(["192x192", "512x512"]),
  );
  for (const icon of manifest.icons as { src: string }[]) {
    expect((await request.get(icon.src)).ok(), icon.src).toBe(true);
  }
});

test("service worker is served uncached and with its own CSP", async ({ request }) => {
  const response = await request.get("/sw.js");

  expect(response.headers()["cache-control"]).toContain("no-store");
  expect(response.headers()["content-security-policy"]).toBe("default-src 'self'; script-src 'self'");
});

test("visited pages open without connection and others show the offline page", async ({ page, context }) => {
  await page.goto("/");
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  // A second visit goes through the now-active service worker, which caches the page.
  await page.reload();
  await expect.poll(() => page.evaluate(() => Boolean(navigator.serviceWorker.controller))).toBe(true);

  await context.setOffline(true);

  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Reverso" })).toBeVisible();

  await page.goto("/pagina-nunca-visitada");
  await expect(page.getByRole("heading", { name: "Estás fuera de cobertura" })).toBeVisible();

  await context.setOffline(false);
});
