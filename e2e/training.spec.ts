import { expect, test, type Page } from "@playwright/test";
import { openNewAccount, skipWithoutBackend } from "./account-steps";
import { button, chosenDay, dayFromToday, detail, pending, saving } from "./calendar-steps";

skipWithoutBackend();

const sheet = (page: Page) => page.getByRole("dialog");
const openSession = (page: Page, name: RegExp) => detail(page).getByRole("button", { name }).click();

async function plan(page: Page, sport: string, day = dayFromToday(0)): Promise<void> {
  await button(page, "Planificar sesión").click();
  await page.getByLabel("Deporte").selectOption({ label: sport });
  await page.getByLabel("Día", { exact: true }).fill(day);
}

test("a person compares the plan with what they did", async ({ page, request }) => {
  test.setTimeout(120_000);
  await openNewAccount(page, request);
  await plan(page, "Correr");
  await page.getByText("Añadir detalle").click();
  await button(page, "Añadir serie").click();
  await page.getByLabel("Repeticiones").fill("5");
  await page.getByLabel("Distancia por serie (m)").fill("1000");
  await page.getByLabel("Ritmo /km").fill("4:45");
  await saving(page, () => button(page, "Añadir al calendario").click());

  await test.step("done as planned, in one tap, and undone", async () => {
    await openSession(page, /Correr/);
    await saving(page, () => button(page, "Hecha como estaba").click());
    await expect(chosenDay(page)).toHaveAccessibleName(/Correr, hecha/);
    await saving(page, () => button(page, "Deshacer").click());
    await expect(chosenDay(page)).toHaveAccessibleName(/Correr, pendiente/);
  });

  await test.step("with its own splits", async () => {
    await openSession(page, /Correr/);
    await button(page, "Contar cómo fue").click();
    await page.getByLabel("Tiempos de cada una").fill("4'49\" 4'45\" 4'45\" 4'41\" 4'51\"");
    await page.getByLabel("Esfuerzo (1–10)").selectOption("8");
    await page.getByLabel("Notas").fill("Las dos últimas, reventado");
    await saving(page, () => button(page, "Guardar entreno").click());
    await page.reload();
    await expect(chosenDay(page)).toHaveAccessibleName(/Correr, hecha/);
    await openSession(page, /Correr/);
    await expect(sheet(page)).toContainText("Media 4:46");
    await expect(sheet(page)).toContainText("Mejor 4:41 (n.º 4)");
    await expect(sheet(page)).toContainText("En objetivo 3/5");
    await expect(sheet(page)).toContainText("8/10");
  });

  await test.step("fewer repetitions are part of the plan, which stays as it was", async () => {
    await button(page, "Editar lo hecho").click();
    await page.getByLabel("Repeticiones").fill("");
    await page.getByLabel("Tiempos de cada una").fill("4:49 4:45 4:45");
    await saving(page, () => button(page, "Guardar entreno").click());
    await page.reload();
    await expect(chosenDay(page)).toHaveAccessibleName(/Correr, en parte/);
    await openSession(page, /Correr/);
    await expect(sheet(page).getByRole("region", { name: "Plan" })).toContainText("5 × 1000 m a 4:45/km");
  });

  await test.step("removing what was done leaves the plan", async () => {
    await saving(page, () => button(page, "Borrar lo hecho").click());
    await expect(chosenDay(page)).toHaveAccessibleName(/Correr, pendiente/);
  });
});

test("a person says why a session was missed", async ({ page, request }) => {
  test.setTimeout(90_000);
  await openNewAccount(page, request);
  await plan(page, "Natación");
  await saving(page, () => button(page, "Añadir al calendario").click());
  await openSession(page, /Natación/);
  await button(page, "No la hice").click();
  await page.getByLabel("Qué pasó (opcional)").fill("Mucho trabajo");
  await saving(page, () => button(page, "Trabajo").click());
  await page.reload();
  await expect(chosenDay(page)).toHaveAccessibleName(/Natación, no hecha/);
  await openSession(page, /Natación/);
  await expect(sheet(page)).toContainText("Motivo: Trabajo · Mucho trabajo");
  await saving(page, () => button(page, "Hecha como estaba").click());
  await expect(chosenDay(page)).toHaveAccessibleName(/Natación, hecha/);
});

test("a person records the gym with an exercise of their own", async ({ page, request }) => {
  test.setTimeout(90_000);
  await openNewAccount(page, request);
  await button(page, "Registrar entreno").click();
  await page.getByLabel("Deporte").selectOption({ label: "Gimnasio" });
  await page.getByText("Añadir detalle").click();
  await page.getByLabel("Añadir ejercicio").selectOption({ label: "Sentadilla" });
  const squat = page.getByRole("group", { name: "Sentadilla" });
  await squat.getByLabel("Repeticiones").fill("8");
  await squat.getByLabel("Peso (kg)").fill("62,5");
  await squat.getByRole("button", { name: "Otra serie" }).click();
  await squat.getByLabel("Repeticiones").last().fill("7");
  await page.getByText("No está en la lista").click();
  await page.getByLabel("Nombre del ejercicio").fill("Trineo");
  await button(page, "Crear ejercicio").click();
  await saving(page, () => button(page, "Guardar entreno").click());
  await page.reload();
  await openSession(page, /Gimnasio/);
  await expect(sheet(page)).toContainText("8 × 62,5 kg");
  await expect(sheet(page)).toContainText("7 × 62,5 kg");
  await expect(sheet(page).getByRole("heading", { name: "Trineo" })).toBeVisible();

  await page.reload();
  await button(page, "Registrar entreno").click();
  await page.getByLabel("Deporte").selectOption({ label: "Gimnasio" });
  await page.getByLabel("Día", { exact: true }).fill(dayFromToday(1));
  await page.getByText("Añadir detalle").click();
  await page.getByLabel("Añadir ejercicio").selectOption({ label: "Sentadilla" });
  const again = page.getByRole("group", { name: "Sentadilla" });
  await expect(again).toContainText("8 × 62,5 kg, 7 × 62,5 kg");
  await again.getByLabel("Repeticiones").fill("8");
  await again.getByLabel("Peso (kg)").fill("65");
  await saving(page, () => button(page, "Guardar entreno").click());
  await openSession(page, /Gimnasio/);
  await expect(sheet(page)).toContainText("+2,5 kg que el");
});

test("a workout is recorded without coverage", async ({ page, request, context }) => {
  test.setTimeout(120_000);
  await openNewAccount(page, request);
  const hasWorker = await page.evaluate(async () => (await navigator.serviceWorker.getRegistrations()).length > 0);
  test.skip(!hasWorker, "The service worker only runs in the production build");
  await expect.poll(() => page.evaluate(async () => (await caches.match("/calendario")) !== undefined)).toBe(true);

  await context.setOffline(true);
  await page.goto("/calendario");
  await button(page, "Registrar entreno").click();
  await page.getByLabel("Deporte").selectOption({ label: "Golf" });
  await page.getByText("Añadir detalle").click();
  await page.getByLabel("Hoyos").fill("18");
  await button(page, "Guardar entreno").click();
  await expect(pending(page)).toBeVisible();
  await page.reload();
  await openSession(page, /Golf/);
  await expect(sheet(page)).toContainText("18");
  await button(page, "Cerrar").click();

  await saving(page, () => context.setOffline(false));
  await page.reload();
  await openSession(page, /Golf/);
  await expect(sheet(page)).toContainText("18");
});

test("a watch file fills in the workout, once", async ({ page, request }) => {
  test.setTimeout(90_000);
  await openNewAccount(page, request);
  await plan(page, "Correr");
  await saving(page, () => button(page, "Añadir al calendario").click());

  const start = new Date();
  const points = Array.from(
    { length: 11 },
    (_, index) =>
      `<trkpt lat="${39.47 + index * 0.001}" lon="-0.37"><ele>${10 + index}</ele><time>${new Date(start.getTime() + index * 30_000).toISOString()}</time></trkpt>`,
  );
  const gpx = `<?xml version="1.0"?><gpx xmlns="http://www.topografix.com/GPX/1/1"><trk><name>Rodaje</name><type>running</type><trkseg>${points.join("")}</trkseg></trk></gpx>`;
  const file = { name: "rodaje.gpx", mimeType: "application/gpx+xml", buffer: Buffer.from(gpx) };

  await button(page, "Registrar entreno").click();
  await page.getByLabel("Subir archivo del reloj").setInputFiles({ ...file, buffer: Buffer.from("<html></html>") });
  await expect(page.getByText("No hemos podido leer ese archivo")).toBeVisible();
  await page.getByLabel("Subir archivo del reloj").setInputFiles(file);
  await expect(page.getByLabel("Duración (min)")).toHaveValue("5:00");
  await expect(page.getByLabel("Qué hiciste")).toHaveValue("Rodaje");
  await saving(page, () => button(page, "Guardar entreno").click());
  await page.reload();
  await expect(chosenDay(page)).toHaveAccessibleName(/hoy: Correr, hecha/);
  await openSession(page, /Correr/);
  await expect(sheet(page)).toContainText("1,11 km");

  await button(page, "Cerrar").click();
  await button(page, "Registrar entreno").click();
  await page.getByLabel("Subir archivo del reloj").setInputFiles(file);
  await expect(page.getByText("Ese entreno ya está en tu calendario.")).toBeVisible();
});
