import { expect, test } from "@playwright/test";

test("home page loads without CSP violations", async ({ page }) => {
  const violations: string[] = [];
  page.on("console", (message) => {
    if (message.type() === "error" && /Content Security Policy/i.test(message.text())) {
      violations.push(message.text());
    }
  });

  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Reverso" })).toBeVisible();

  expect(violations).toEqual([]);
});
