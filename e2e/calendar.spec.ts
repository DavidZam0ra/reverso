import { expect, test, type Page } from "@playwright/test";
import { openNewAccount, skipWithoutBackend } from "./account-steps";

skipWithoutBackend();

const DAY_MS = 86_400_000;
/** In the default time zone of a new account. */
const dayFromToday = (days: number) =>
  new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Madrid" }).format(new Date(Date.now() + days * DAY_MS));

const pending = (page: Page) => page.getByText("por sincronizar");
const detail = (page: Page) => page.getByRole("region");
const chosenDay = (page: Page) => page.getByRole("group", { name: /^Días de/ }).getByRole("button", { pressed: true });
const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });

/** Waits for the server, so that a reload shows what was saved and not only the copy of the phone. */
async function saving(page: Page, action: () => Promise<void>): Promise<void> {
  const saved = page.waitForResponse((response) => response.url().endsWith("/api/sync") && response.ok());
  await action();
  await saved;
  await expect(pending(page)).toBeHidden();
}

test("a person plans, edits, moves, removes and recovers sessions", async ({ page, request }) => {
  test.setTimeout(120_000);
  await openNewAccount(page, request);

  await test.step("plan with only the sport and the day", async () => {
    await button(page, "Planificar sesión").click();
    await page.getByLabel("Deporte").selectOption({ label: "Natación" });
    await saving(page, () => button(page, "Añadir al calendario").click());
    await page.reload();
    await expect(chosenDay(page)).toHaveAccessibleName(/hoy: Natación, pendiente/);
  });

  await test.step("edit it with detail", async () => {
    await detail(page).getByRole("button", { name: /Natación/ }).click();
    await button(page, "Editar").click();
    await page.getByText("Añadir detalle").click();
    await page.getByLabel("Qué toca").fill("Técnica y series");
    await page.getByLabel("Distancia (m)").fill("lejos");
    await button(page, "Guardar cambios").click();
    await expect(page.getByText("Revisa «Distancia»")).toBeVisible();
    await page.getByLabel("Distancia (m)").fill("1.800");
    await button(page, "Añadir serie").click();
    await page.getByLabel("Repeticiones").fill("8");
    await page.getByLabel("Distancia por serie (m)").fill("100");
    await page.getByLabel("Ritmo /100 m").fill("1:38");
    await saving(page, () => button(page, "Guardar cambios").click());
    await page.reload();
    await expect(detail(page)).toContainText("Técnica y series");
    await expect(detail(page)).toContainText(/1\.?800 m/);
    await detail(page).getByRole("button", { name: /Natación/ }).click();
    await expect(page.getByRole("list", { name: "Series" })).toContainText("8 × 100 m a 1:38/100 m");
  });

  await test.step("move it to the next day, and back", async () => {
    await button(page, "Mover").click();
    await page.getByLabel("Otro día").fill(dayFromToday(1));
    await saving(page, () => button(page, "Mover").click());
    await expect(chosenDay(page)).toHaveAccessibleName(/^(?!.*hoy).*Natación, pendiente/);
    await saving(page, () => button(page, "Deshacer").click());
    await button(page, "Hoy").click();
    await expect(detail(page)).toContainText("Natación");
  });

  await test.step("remove it, and recover it", async () => {
    await detail(page).getByRole("button", { name: /Natación/ }).click();
    await saving(page, () => button(page, "Borrar").click());
    await expect(detail(page)).toContainText("No hay nada este día");
    await saving(page, () => button(page, "Deshacer").click());
    await page.reload();
    await expect(detail(page)).toContainText("Técnica y series");
  });
});

test("time away and rest days free the person from the plan", async ({ page, request }) => {
  test.setTimeout(90_000);
  await openNewAccount(page, request);

  await button(page, "Días fuera").click();
  await page.getByLabel("Nombre (opcional)").fill("Madrid");
  await page.getByLabel("Primer día").fill(dayFromToday(-1));
  await saving(page, () => button(page, "Guardar").click());

  await button(page, "Planificar sesión").click();
  await page.getByLabel("Deporte").selectOption({ label: "Pádel" });
  await page.getByLabel("Día", { exact: true }).fill(dayFromToday(-1));
  await saving(page, () => button(page, "Añadir al calendario").click());
  await expect(detail(page)).toContainText("No contaba");
  await expect(page.getByRole("list", { name: "Resumen" })).not.toContainText("sin hacer");

  await button(page, "Hoy").click();
  await button(page, "Descanso").click();
  await button(page, "Cada semana").click();
  await saving(page, () => button(page, "Guardar").click());
  await page.reload();
  await expect(chosenDay(page)).toHaveAccessibleName(/hoy: Madrid; Descanso$/);
  await button(page, "Semana").click();
  await button(page, "Semana siguiente").click();
  await expect(chosenDay(page)).toHaveAccessibleName(/: Descanso$/);
});

test("months far from today are loaded when asked for", async ({ page, request }) => {
  test.setTimeout(90_000);
  await openNewAccount(page, request);
  await page.goto("/calendario?dia=2024-02-29");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("febrero de 2024");
  for (let month = 0; month < 3; month += 1) await button(page, "Mes anterior").click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("noviembre de 2023");
  await page.goto("/calendario?dia=no-es-un-dia");
  await expect(chosenDay(page)).toHaveAccessibleName(/hoy/);
});

test("the calendar opens and is edited without coverage", async ({ page, request, context }) => {
  test.setTimeout(120_000);
  await openNewAccount(page, request);
  const hasWorker = await page.evaluate(async () => (await navigator.serviceWorker.getRegistrations()).length > 0);
  test.skip(!hasWorker, "The service worker only runs in the production build");
  await expect.poll(() => page.evaluate(async () => (await caches.match("/calendario")) !== undefined)).toBe(true);

  await context.setOffline(true);
  await page.goto("/calendario");
  await button(page, "Planificar sesión").click();
  await page.getByLabel("Deporte").selectOption({ label: "Boxeo" });
  await button(page, "Añadir al calendario").click();
  await expect(page.getByText("1 cambio por sincronizar")).toBeVisible();
  await page.reload();
  await expect(detail(page)).toContainText("Boxeo");

  await saving(page, () => context.setOffline(false));

  // The change has left the outbox; the copy of the calendar still has it.
  await context.setOffline(true);
  await page.reload();
  await expect(detail(page)).toContainText("Boxeo");

  await context.setOffline(false);
  await page.reload();
  await expect(detail(page)).toContainText("Boxeo");
});
