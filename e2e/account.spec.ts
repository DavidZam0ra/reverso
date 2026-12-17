import { randomUUID } from "node:crypto";
import { expect, test, type APIRequestContext, type Page } from "@playwright/test";

/** Inbox of the local stack: `aws amplifygen3 local run` delivers every email there. */
const MAILPIT_URL = process.env.MAILPIT_URL ?? "http://localhost:8025";
const PASSWORD = "una-clave-larga-1";
const NEW_PASSWORD = "otra-clave-larga-2";

test.beforeEach(async ({ request }) => {
  const isBackendUp = await request.get(`${MAILPIT_URL}/api/v1/info`).then((response) => response.ok(), () => false);
  test.skip(!isBackendUp, "Needs the local backend: aws amplifygen3 local run");
});

async function countEmails(request: APIRequestContext, email: string): Promise<number> {
  const response = await request.get(`${MAILPIT_URL}/api/v1/search`, { params: { query: `to:"${email}"` } });
  return ((await response.json()) as { messages: unknown[] }).messages.length;
}

/** Waits until `email` has received `count` messages and returns the link in the newest one. */
async function readEmailLink(request: APIRequestContext, email: string, count: number): Promise<string> {
  await expect.poll(() => countEmails(request, email)).toBe(count);
  const response = await request.get(`${MAILPIT_URL}/view/latest.txt`, { params: { query: `to:"${email}"` } });
  const link = /https?:\/\/[^\s<>")\]]+/.exec(await response.text())?.[0];
  if (!link) throw new Error("The email has no link");
  return link;
}

async function submit(page: Page, path: string, button: string, fields: Record<string, string>): Promise<void> {
  await page.goto(path);
  for (const [label, value] of Object.entries(fields)) await page.getByLabel(label).fill(value);
  await page.getByRole("button", { name: button }).click();
}

/** The form's answer; Next's dev indicator, outside <main>, is a status too. */
const answerOf = (page: Page) => page.getByRole("main").getByRole("status");

const signIn = (page: Page, email: string, password: string) =>
  submit(page, "/entrar", "Entrar", { Email: email, Contraseña: password });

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
  await expect(page).toHaveURL("/perfil");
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
  await expect(page).toHaveURL("/perfil");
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
