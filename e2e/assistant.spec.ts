import type { Server } from "node:http";
import { expect, test, type Page } from "@playwright/test";
import { openNewAccount, skipWithoutBackend } from "./account-steps";
import { button, chosenDay, dayFromToday, detail, saving } from "./calendar-steps";
import { hasFakeAi, startFakeGroq } from "./fake-groq";

/** One process for the whole file, because there is one fake service. */
test.describe.configure({ mode: "default" });
test.skip(!hasFakeAi, "Needs the app pointing at the fake AI (see fake-groq.ts) and E2E_FAKE_AI=1");
skipWithoutBackend();
// Chromium has a fake microphone, so the recording is real.
test.use({
  permissions: ["microphone"],
  launchOptions: { args: ["--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream"] },
});

const VOICE = "Hoy cinco de mil a ritmo de diez K y luego sentadilla";

let server: Server;

test.beforeAll(async () => {
  server = await startFakeGroq(({ messages }) => {
    if (messages[0]?.content.includes("entrenador de Reverso")) return coach(messages);
    const said = messages.at(-1)?.content ?? "";
    const run = {
      status: "done",
      day: dayFromToday(0),
      sport: "Correr",
      title: "Series a ritmo de 10K",
      effort: 8,
      series: [{ reps: 5, distance_m: 1000, times: ["4:49", "4:45", "4:45", "4:41", "4:51"] }],
    };
    const gym = {
      status: "done",
      sport: "Gimnasio",
      exercises: [{ name: "Sentadilla", sets: [{ reps: 8, weight_kg: 60 }, { reps: 8, weight_kg: 60 }] }],
    };
    const missed = { status: "missed", sport: "Natación", missed_reason: "work", notes: "mucho trabajo" };
    const sessions = said.includes(VOICE) ? [run, gym] : said.includes("no he nadado") ? [missed] : [{ status: "done", title: "Algo" }];
    return { calls: [{ name: "extract_workout_sessions", arguments: { sessions } }] };
  }, VOICE);
});

/** The coach looks at the goals and proposes a session; with an alarm sign it only answers. */
function coach(messages: readonly { role: string; content: string }[]) {
  const question = messages.findLast(({ role }) => role === "user")?.content ?? "";
  if (question.includes("dolor agudo")) return { text: "Para eso, mejor que te vea un fisio." };
  if (messages.some(({ role }) => role === "tool")) return { text: "Te propongo un rodaje suave para soltar piernas." };
  return {
    calls: [
      { name: "get_goal", arguments: {} },
      { name: "propose_sessions", arguments: { sessions: [{ date: dayFromToday(3), sport: "Correr", title: "Rodaje suave", minutes: 40 }] } },
    ],
  };
}

test.afterAll(() => new Promise<void>((resolve) => server.close(() => resolve())));

const sheet = (page: Page) => page.getByRole("dialog");

async function write(page: Page, text: string): Promise<void> {
  await button(page, "Cuéntame tu entreno…").click();
  await page.getByLabel("Escríbelo como en tu cuaderno").fill(text);
  await button(page, "Leer mi nota").click();
}

test("a person tells the workout by voice, checks it and saves it", async ({ page, request }) => {
  test.setTimeout(60_000);
  await openNewAccount(page, request);
  await button(page, "Grabar nota de voz").click();
  await expect(sheet(page)).toContainText("Grabando");
  await expect(sheet(page)).toContainText("0:01");
  await button(page, "Terminar").click();

  await expect(sheet(page)).toContainText("Lo que he entendido");
  await expect(sheet(page)).toContainText(VOICE);
  await expect(sheet(page)).toContainText("5 × 1000 m · 4:49 4:45 4:45 4:41 4:51");
  await expect(sheet(page)).toContainText("Sentadilla: 8 × 60 kg, 8 × 60 kg");

  await test.step("and corrects a detail", async () => {
    await button(page, "Corregir").first().click();
    await page.getByLabel("Notas").fill("Viento en la recta");
    await button(page, "Guardar entreno").click();
    await expect(sheet(page)).toContainText("Viento en la recta");
  });

  await saving(page, () => button(page, "Guardar 2 sesiones").click());
  await page.reload();
  await expect(chosenDay(page)).toHaveAccessibleName(/Correr, hecha/);
  await expect(chosenDay(page)).toHaveAccessibleName(/Gimnasio, hecha/);
  await expect(button(page, "Cuéntame tu entreno…")).toBeVisible();
  await detail(page).getByRole("button", { name: /Correr/ }).click();
  await expect(sheet(page)).toContainText("Mejor 4:41 (n.º 4)");
});

test("a person writes why a session was missed, and chooses a sport the note does not say", async ({ page, request }) => {
  test.setTimeout(60_000);
  await openNewAccount(page, request);
  await write(page, "hoy no he nadado, mucho trabajo");
  await expect(sheet(page)).toContainText("Trabajo · mucho trabajo");
  await saving(page, () => button(page, "Guardar").click());
  await expect(chosenDay(page)).toHaveAccessibleName(/Natación, no hecha/);

  await write(page, "he hecho algo");
  await expect(button(page, "Guardar")).toBeDisabled();
  await page.getByLabel("Deporte").selectOption({ label: "Yoga" });
  await saving(page, () => button(page, "Guardar").click());
  await expect(chosenDay(page)).toHaveAccessibleName(/Yoga, hecha/);
});

test("a note told without coverage waits on the phone", async ({ page, request, context }) => {
  test.setTimeout(60_000);
  await openNewAccount(page, request);
  await context.setOffline(true);
  await write(page, "hoy no he nadado");
  await expect(sheet(page).getByRole("alert")).toContainText("La nota está guardada en este móvil");
  await button(page, "Cerrar").click();
  await expect(button(page, "1 nota por revisar")).toBeVisible();

  await context.setOffline(false);
  await button(page, "1 nota por revisar").click();
  await sheet(page).getByRole("button", { name: /hoy no he nadado/ }).click();
  await saving(page, () => button(page, "Guardar").click());
  await expect(button(page, "Cuéntame tu entreno…")).toBeVisible();
});

test("a person asks the coach and adds what it proposes", async ({ page, request }) => {
  test.setTimeout(60_000);
  await openNewAccount(page, request);
  await page.goto("/coach");
  await button(page, "¿Qué hago esta semana?").click();
  const conversation = page.getByRole("list", { name: "Conversación" });
  await expect(conversation).toContainText("Te propongo un rodaje suave");
  await expect(page.getByText("Rodaje suave", { exact: true })).toBeVisible();

  await page.getByRole("button", { name: /^Añadir al / }).click();
  await expect(page.getByText(/^Añadida al /)).toBeVisible();
  await page.goto(`/calendario?dia=${dayFromToday(3)}`);
  await expect(chosenDay(page)).toHaveAccessibleName(/Correr, pendiente/);

  await page.goto("/coach");
  await expect(conversation).toContainText("Te propongo un rodaje suave");
  await expect(page.getByRole("button", { name: /^Añadir al / })).toHaveCount(0);
  await page.getByLabel("Tu pregunta").fill("Tengo un dolor agudo en la rodilla");
  await button(page, "Preguntar").click();
  await expect(conversation.getByRole("note")).toContainText("médico o un fisio");
});

