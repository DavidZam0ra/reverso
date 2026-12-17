import { expect, test } from "@playwright/test";

const PUBLIC_PAGES = ["/", "/entrar", "/registro", "/recuperar", "/restablecer", "/privacidad", "/offline"];
const MIN_TOUCH_PX = 44;

for (const path of PUBLIC_PAGES) {
  test(`${path} keeps the design rules without CSP violations`, async ({ page }) => {
    const violations: string[] = [];
    page.on("console", (message) => {
      if (/Content Security Policy/i.test(message.text())) violations.push(message.text());
    });
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();

    const report = await page.evaluate((minimum) => {
      // A checkbox is touched through its label; a link inside a sentence is exempt.
      const targets = [...document.querySelectorAll("main :is(button, a, input:not([type=hidden], [type=checkbox]))")];
      return {
        small: targets
          .filter((target) => getComputedStyle(target).display !== "inline")
          .filter((target) => {
            const { width, height } = target.getBoundingClientRect();
            return width < minimum || height < minimum;
          })
          .map((target) => target.outerHTML),
        overflows: document.documentElement.scrollWidth > window.innerWidth,
        font: getComputedStyle(document.body).fontFamily,
      };
    }, MIN_TOUCH_PX);

    expect(report.small).toEqual([]);
    expect(report.overflows).toBe(false);
    expect(report.font).toContain("Space Grotesk");
    expect(violations).toEqual([]);
  });
}

test("the password can be shown and hidden", async ({ page }) => {
  await page.goto("/registro");
  const password = page.getByLabel("Contraseña");
  const toggle = page.getByRole("button", { name: "Mostrar lo que escribes" });

  await expect(password).toHaveAttribute("type", "password");
  await toggle.click();
  await expect(password).toHaveAttribute("type", "text");
  await toggle.click();
  await expect(password).toHaveAttribute("type", "password");
});
