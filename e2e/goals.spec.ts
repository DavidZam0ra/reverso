import { expect, test } from "@playwright/test";
import { openNewAccount, skipWithoutBackend } from "./account-steps";
import { button, dayFromToday, detail, saving } from "./calendar-steps";

skipWithoutBackend();

test("a person sets a goal and sees how much of the way is done", async ({ page, request }) => {
  test.setTimeout(120_000);
  await openNewAccount(page, request);

  await page.goto("/objetivos");
  await expect(page.getByText("Aún no tienes objetivos")).toBeVisible();
  await button(page, "Crear objetivo").click();
  await page.getByLabel("Nombre").fill("10K Valencia");
  await page.getByLabel("Deporte").selectOption({ label: "Correr" });
  await page.getByLabel("Fecha", { exact: true }).fill(dayFromToday(40));
  await page.getByLabel("Empiezas a prepararlo").fill(dayFromToday(-30));
  await page.getByLabel("Distancia (km)").fill("10");
  await page.getByLabel("Marca objetivo").fill("47:30");
  await button(page, "Añadir hito").click();
  await page.getByLabel("Qué", { exact: true }).fill("5 × 1000 a 4:45");
  await page.getByLabel("Para", { exact: true }).fill(dayFromToday(-2));
  await saving(page, () => button(page, "Guardar objetivo").click());
  const main = page.getByRole("main");
  await expect(main).toContainText("Principal");
  await expect(main).toContainText("10 km en 47:30 (4:45/km)");
  await expect(main).toContainText("Para ver cuánto llevas");

  await test.step("a new session of that sport goes to the goal", async () => {
    await page.goto("/calendario");
    for (const days of [0, 3]) {
      await button(page, "Planificar sesión").click();
      await page.getByLabel("Deporte").selectOption({ label: "Correr" });
      await page.getByLabel("Día", { exact: true }).fill(dayFromToday(days));
      await expect(page.getByLabel("Para el objetivo").locator("option:checked")).toHaveText("10K Valencia");
      await saving(page, () => button(page, "Añadir al calendario").click());
    }
    await button(page, "Hoy").click();
    await detail(page).getByRole("button", { name: /Correr/ }).click();
    await saving(page, () => button(page, "Hecha como estaba").click());
  });

  await test.step("the way covered and why", async () => {
    await page.goto("/objetivos");
    await expect(main).toContainText("50 %");
    await expect(main).toContainText("1 sesión hecha, 1 por hacer");
    await expect(main).toContainText("Por debajo");
    await expect(main).toContainText("El hito «5 × 1000 a 4:45»");

    await page.getByRole("checkbox", { name: /5 × 1000 a 4:45/ }).check();
    await page.waitForResponse((response) => response.url().endsWith("/api/sync") && response.ok());
    await page.reload();
    await expect(page.getByRole("checkbox", { name: /5 × 1000 a 4:45/ })).toBeChecked();
    await expect(main).toContainText("Has cumplido 1 hito.");
    await expect(main).toContainText("En línea");
  });

  await test.step("a second goal can become the main one", async () => {
    await button(page, "Crear otro objetivo").click();
    await page.getByLabel("Nombre").fill("Media de Castellón");
    await page.getByLabel("Deporte").selectOption({ label: "Correr" });
    await page.getByLabel("Fecha", { exact: true }).fill(dayFromToday(90));
    await expect(page.getByRole("checkbox", { name: "Es mi objetivo principal" })).not.toBeChecked();
    await page.getByRole("checkbox", { name: "Es mi objetivo principal" }).check();
    await saving(page, () => button(page, "Guardar objetivo").click());
    await page.reload();
    const cards = page.getByRole("heading", { level: 2 });
    await expect(cards.first()).toHaveText("Media de Castellón");
    await expect(main.getByText("Principal")).toHaveCount(1);
  });

});
