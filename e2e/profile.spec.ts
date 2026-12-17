import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";
import { openNewAccount, PASSWORD, signIn, skipWithoutBackend } from "./account-steps";

skipWithoutBackend();

test("a person sets up the profile, also without coverage, takes the data and deletes the account", async ({
  page,
  request,
  context,
}) => {
  test.setTimeout(120_000);
  const email = await openNewAccount(page, request);
  await page.goto("/perfil");
  const chosen = page.getByRole("list", { name: "Deportes elegidos" });
  const pending = page.getByText("por sincronizar");

  await test.step("choose sports", async () => {
    await expect(page.getByText("Aún no has elegido ninguno")).toBeVisible();
    await page.getByRole("button", { name: "Elegir deportes" }).click();
    await page.getByLabel("Buscar deporte").fill("natacion");
    await page.getByRole("checkbox", { name: "Natación", exact: true }).check();
    const saved = page.waitForResponse((response) => response.url().endsWith("/api/sync") && response.ok());
    await page.getByRole("button", { name: "Natación, principal", exact: true }).click();
    await saved;
    await page.getByRole("button", { name: "Listo" }).click();
    await expect(pending).toBeHidden();
    await page.reload();
    await expect(chosen).toHaveText("Natación · principal");
  });

  await test.step("change preferences without coverage", async () => {
    await context.setOffline(true);
    await page.getByRole("button", { name: /^Zona horaria/ }).click();
    await page.getByLabel("Nombre (opcional)").fill("Ana");
    await page.getByLabel("Zona horaria", { exact: true }).selectOption("Atlantic/Canary");
    await page.getByRole("button", { name: "Guardar" }).click();
    await expect(page.getByRole("button", { name: /^Nombre/ })).toContainText("Ana");
    await expect(page.getByText("1 cambio por sincronizar")).toBeVisible();

    await context.setOffline(false);
    await expect(pending).toBeHidden();
    await page.reload();
    await expect(page.getByRole("button", { name: /^Nombre/ })).toContainText("Ana");
    await expect(page.getByRole("button", { name: /^Zona horaria/ })).toContainText("Atlantic/Canary");
  });

  await test.step("remove a sport", async () => {
    await page.getByRole("button", { name: "Elegir deportes" }).click();
    const saved = page.waitForResponse((response) => response.url().endsWith("/api/sync") && response.ok());
    await page.getByRole("checkbox", { name: "Natación", exact: true }).uncheck();
    await saved;
    await page.reload();
    await expect(page.getByText("Aún no has elegido ninguno")).toBeVisible();
  });

  await test.step("create a sport of their own", async () => {
    await page.getByRole("button", { name: "Elegir deportes" }).click();
    await page.getByLabel("Buscar deporte").fill("Korfball");
    await page.getByRole("button", { name: "Crear un deporte" }).click();
    await page.getByLabel("Tipo (le da el color)").selectOption({ label: "Equipo" });
    await page.getByRole("button", { name: "Guardar deporte" }).click();
    await page.getByRole("button", { name: "Korfball, principal" }).click();
    await page.getByRole("button", { name: "Listo" }).click();
    await expect(pending).toBeHidden();
    await page.reload();
    await expect(chosen).toHaveText("Korfball · principal");

    await page.goto("/calendario");
    await page.getByRole("button", { name: "Registrar entreno" }).click();
    await expect(page.getByLabel("Deporte").locator("option:checked")).toHaveText("Korfball");

    await page.goto("/perfil");
    await page.getByRole("button", { name: "Elegir deportes" }).click();
    await page.getByRole("button", { name: "Editar Korfball" }).click();
    await page.getByLabel("Nombre", { exact: true }).fill("Natación");
    await page.getByRole("button", { name: "Guardar deporte" }).click();
    await expect(page.getByText("Ese deporte ya está en la lista.")).toBeVisible();
    await page.getByRole("button", { name: "Quitar deporte" }).click();
    await page.getByRole("button", { name: "Listo" }).click();
    await expect(pending).toBeHidden();
    await page.reload();
    await expect(page.getByText("Aún no has elegido ninguno")).toBeVisible();
  });

  await test.step("download the data", async () => {
    const download = page.waitForEvent("download");
    await page.getByRole("link", { name: "Descargar todos mis datos" }).click();
    const file = JSON.parse(await readFile(await (await download).path(), "utf8")) as Record<string, unknown>;
    expect(file.consents).toHaveLength(2);
    expect(file).toMatchObject({ email, profiles: [{ display_name: "Ana" }], activities: [], sports: [{ name_es: "Korfball", is_active: false }] });

    const sheet = page.waitForEvent("download");
    await page.getByRole("link", { name: "Descargar mis entrenos" }).click();
    expect(await readFile(await (await sheet).path(), "utf8")).toMatch(/^\uFEFFFecha;Deporte;/);
  });

  await test.step("delete the account", async () => {
    await page.getByRole("button", { name: "Borrar mi cuenta y mis datos" }).click();
    await page.getByLabel("Contraseña").fill("no-es-la-clave-1");
    await page.getByRole("button", { name: "Borrar para siempre" }).click();
    await expect(page.getByText("Esa contraseña no es correcta.")).toBeVisible();

    await page.getByLabel("Contraseña").fill(PASSWORD);
    await page.getByRole("button", { name: "Borrar para siempre" }).click();
    await expect(page).toHaveURL(/\/entrar\?borrada=1/);
    await expect(page.getByText("Cuenta borrada, con todos sus datos.")).toBeVisible();
    await signIn(page, email, PASSWORD);
    await expect(page.getByRole("alert").filter({ hasText: "no son correctos" })).toBeVisible();
  });
});
