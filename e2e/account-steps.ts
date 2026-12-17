import { randomUUID } from "node:crypto";
import { expect, test, type APIRequestContext, type Page } from "@playwright/test";

/** Inbox of the local stack: `aws amplifygen3 local run` delivers every email there. */
const MAILPIT_URL = process.env.MAILPIT_URL ?? "http://localhost:8025";
export const PASSWORD = "una-clave-larga-1";

export function skipWithoutBackend(): void {
  test.beforeEach(async ({ request }) => {
    const isBackendUp = await request.get(`${MAILPIT_URL}/api/v1/info`).then((response) => response.ok(), () => false);
    test.skip(!isBackendUp, "Needs the local backend: aws amplifygen3 local run");
  });
}

async function countEmails(request: APIRequestContext, email: string): Promise<number> {
  const response = await request.get(`${MAILPIT_URL}/api/v1/search`, { params: { query: `to:"${email}"` } });
  return ((await response.json()) as { messages: unknown[] }).messages.length;
}

/** Waits until `email` has received `count` messages and returns the link in the newest one. */
export async function readEmailLink(request: APIRequestContext, email: string, count: number): Promise<string> {
  await expect.poll(() => countEmails(request, email)).toBe(count);
  const response = await request.get(`${MAILPIT_URL}/view/latest.txt`, { params: { query: `to:"${email}"` } });
  const link = /https?:\/\/[^\s<>")\]]+/.exec(await response.text())?.[0];
  if (!link) throw new Error("The email has no link");
  return link;
}

export async function submit(page: Page, path: string, button: string, fields: Record<string, string>): Promise<void> {
  await page.goto(path);
  for (const [label, value] of Object.entries(fields)) await page.getByLabel(label).fill(value);
  await page.getByRole("button", { name: button }).click();
}

/** The form's answer; Next's dev indicator, outside <main>, is a status too. */
export const answerOf = (page: Page) => page.getByRole("main").getByRole("status");

export const signIn = (page: Page, email: string, password: string) =>
  submit(page, "/entrar", "Entrar", { Email: email, Contraseña: password });

/** Leaves a new person signed in, with consent given, on their calendar. */
export async function openNewAccount(page: Page, request: APIRequestContext): Promise<string> {
  const email = `e2e-${randomUUID()}@example.com`;
  await submit(page, "/registro", "Crear cuenta", { Email: email, Contraseña: PASSWORD });
  await expect(answerOf(page)).toContainText("Revisa tu correo");
  await page.goto(await readEmailLink(request, email, 1));
  await expect(page).toHaveURL(/\/entrar\?confirmado=1/);
  await signIn(page, email, PASSWORD);
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: "Aceptar y continuar" }).click();
  await expect(page).toHaveURL("/calendario");
  return email;
}
