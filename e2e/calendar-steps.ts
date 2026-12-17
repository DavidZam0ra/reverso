import { expect, type Page } from "@playwright/test";

const DAY_MS = 86_400_000;
/** In the default time zone of a new account. */
export const dayFromToday = (days: number) =>
  new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Madrid" }).format(new Date(Date.now() + days * DAY_MS));

export const pending = (page: Page) => page.getByText("por sincronizar");
export const detail = (page: Page) => page.getByRole("region");
export const chosenDay = (page: Page) => page.getByRole("group", { name: /^Días de/ }).getByRole("button", { pressed: true });
export const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });

/** Waits for the server, so that a reload shows what was saved and not only the copy of the phone. */
export async function saving(page: Page, action: () => Promise<void>): Promise<void> {
  const saved = page.waitForResponse((response) => response.url().endsWith("/api/sync") && response.ok());
  await action();
  await saved;
  await expect(pending(page)).toBeHidden();
}
