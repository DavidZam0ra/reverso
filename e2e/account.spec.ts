import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
import { answerOf, PASSWORD, readEmailLink, signIn, skipWithoutBackend, submit } from "./account-steps";

const NEW_PASSWORD = "otra-clave-larga-2";

skipWithoutBackend();

test("a person signs up, consents, signs out and recovers the password", async ({ page, request, context }) => {
  test.setTimeout(90_000);
  const email = `e2e-${randomUUID()}@example.com`;

  await submit(page, "/registro", "Crear cuenta", { Email: email, Contraseña: PASSWORD });
  await expect(answerOf(page)).toContainText("Revisa tu correo");

  await signIn(page, email, PASSWORD);
  await expect(page.getByRole("alert").filter({ hasText: "Falta confirmar tu email" })).toBeVisible();

  // Trying to sign in before confirming sends the link again.
  await page.goto(await readEmailLink(request, email, 2));
  await expect(page).toHaveURL(/\/entrar\?confirmado=1/);

  await signIn(page, email, "no-es-la-clave-1");
  await expect(page.getByRole("alert").filter({ hasText: "no son correctos" })).toBeVisible();

  await signIn(page, email, PASSWORD);
  await expect(page).toHaveURL("/consentimiento");
  await page.goto("/perfil");
  await expect(page).toHaveURL("/consentimiento");

  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: "Aceptar y continuar" }).click();
  await expect(page).toHaveURL("/calendario");
  await page.goto("/perfil");
  await expect(page.getByText(email)).toBeVisible();

  const session = (await context.cookies()).find(({ name }) => name.includes("session_token"));
  expect(session).toMatchObject({ httpOnly: true, sameSite: "Lax" });

  await page.getByRole("button", { name: "Cerrar sesión" }).click();
  await expect(page).toHaveURL(/\/entrar/);
  // A copy of the cookie must be useless once the session is closed.
  await context.addCookies([session!]);
  await page.goto("/perfil");
  await expect(page).toHaveURL(/\/entrar/);
  await context.clearCookies();

  await submit(page, "/recuperar", "Enviar enlace", { Email: email });
  await expect(answerOf(page)).toContainText("te hemos enviado un enlace");
  await page.goto(await readEmailLink(request, email, 3));
  await page.getByLabel("Contraseña nueva").fill(NEW_PASSWORD);
  await page.getByRole("button", { name: "Guardar contraseña" }).click();
  await expect(page).toHaveURL(/\/entrar\?restablecida=1/);

  await signIn(page, email, PASSWORD);
  await expect(page.getByRole("alert").filter({ hasText: "no son correctos" })).toBeVisible();
  await signIn(page, email, NEW_PASSWORD);
  await expect(page).toHaveURL("/calendario");
});

test("signing up twice with the same email does not reveal that the account exists", async ({ page }) => {
  const email = `e2e-${randomUUID()}@example.com`;
  const answers: string[] = [];
  for (let attempt = 0; attempt < 2; attempt += 1) {
    await submit(page, "/registro", "Crear cuenta", { Email: email, Contraseña: PASSWORD });
    const status = answerOf(page);
    await expect(status).not.toBeEmpty();
    answers.push(await status.innerText());
  }
  expect(answers[1]).toBe(answers[0]);
});

test("private pages send visitors without a session to sign in", async ({ page }) => {
  await page.goto("/perfil");
  await expect(page).toHaveURL("/entrar");
});
