import { expect, test } from "@playwright/test";
import { zipOf } from "../src/infrastructure/activity-files/fit-file-fixture";
import { openNewAccount, skipWithoutBackend } from "./account-steps";

skipWithoutBackend();

const gpx = (start: Date, type: string) => {
  const points = Array.from(
    { length: 11 },
    (_, index) => `<trkpt lat="${39.47 + index * 0.001}" lon="-0.37"><time>${new Date(start.getTime() + index * 60_000).toISOString()}</time></trkpt>`,
  );
  return `<?xml version="1.0"?><gpx xmlns="http://www.topografix.com/GPX/1/1"><trk><type>${type}</type><trkseg>${points.join("")}</trkseg></trk></gpx>`;
};

test("a person brings the history of their watch, once", async ({ page, request }) => {
  test.setTimeout(90_000);
  await openNewAccount(page, request);
  const day = (daysAgo: number) => new Date(Date.now() - daysAgo * 86_400_000);
  const inner = await zipOf({ "2.gpx": gpx(day(20), "cycling") });
  const zip = await zipOf({
    "DI_CONNECT/1.gpx": gpx(day(30), "running"),
    "DI_CONNECT/3.gpx": gpx(day(10), "kitesurf"),
    "DI_CONNECT/roto.tcx": "<html>",
    "DI_CONNECT/uploads/part1.zip": new Uint8Array(await inner.arrayBuffer()),
  });
  const file = { name: "export.zip", mimeType: "application/zip", buffer: Buffer.from(await zip.arrayBuffer()) };

  await page.goto("/perfil");
  await page.getByRole("link", { name: /Importar historial/ }).click();
  await page.getByLabel("Subir el .zip").setInputFiles({ ...file, buffer: Buffer.from("no es un zip") });
  await expect(page.getByText("No hemos podido abrir ese archivo")).toBeVisible();

  await page.getByLabel("Subir el .zip").setInputFiles(file);
  const main = page.getByRole("main");
  await expect(main).toContainText("3 entrenos nuevos");
  await expect(main).toContainText("1 archivo no se ha podido leer");
  await expect(main).toContainText("1 no dice de qué deporte es");
  await page.getByLabel("Deporte").selectOption({ label: "Yoga" });
  const saved = page.waitForResponse((response) => response.url().endsWith("/api/sync") && response.ok());
  await page.getByRole("button", { name: "Importar 3 entrenos" }).click();
  await saved;
  await expect(page.getByRole("status")).toContainText("3 entrenos guardados");

  await page.reload();
  await page.getByLabel("Subir el .zip").setInputFiles(file);
  await expect(main).toContainText("0 entrenos nuevos");
  await expect(main).toContainText("3 ya estaban y no se repiten");

  await page.goto("/reportes?periodo=half");
  await page.getByRole("button", { name: "Volumen", exact: true }).click();
  await expect(main).toContainText("Correr");
  await expect(main).toContainText("Ciclismo");
  await expect(main).toContainText("Yoga");
});
