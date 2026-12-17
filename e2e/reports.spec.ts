import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
import { openNewAccount, skipWithoutBackend } from "./account-steps";
import { button, dayFromToday } from "./calendar-steps";
import { activity, openTrainer, planned, record } from "./training-data";

skipWithoutBackend();

const series = (...times: number[]) => ({
  blocks: [{ label: null, restS: 90, reps: times.map((durationS) => ({ distanceM: 1000, durationS, avgHr: null })) }],
});

test("a new account has nothing to report yet", async ({ page, request }) => {
  await openNewAccount(page, request);
  await page.goto("/reportes");
  await expect(page.getByRole("main")).toContainText("Aquí no hay entrenos");
  await expect(button(page, "Periodo siguiente")).toBeDisabled();
});

test("a person sees how they are doing", async ({ page, request }) => {
  test.setTimeout(120_000);
  await openNewAccount(page, request);
  const { sports, save } = await openTrainer(page);
  const [run, gym, bike] = [sports.Correr!, sports.Gimnasio!, sports.Ciclismo!];
  const exerciseId = randomUUID();
  const set = (weightKg: number) => ({ sets: [{ exerciseId, reps: 8, weightKg, durationS: null, rpe: null, restS: null }] });
  await save([
    record("strength_exercises", { name: "Sentadilla profunda" }, exerciseId),
    record("goals", {
      sportId: run,
      name: "10K Valencia",
      eventDate: dayFromToday(60),
      startDate: dayFromToday(-60),
      distanceM: 10_000,
      targetTimeS: 2850,
      priority: "main",
      status: "active",
      resultTimeS: null,
      milestones: [],
    }),
    record("calendar_periods", { startDate: dayFromToday(-40), endDate: dayFromToday(-36), kind: "travel", label: "Madrid" }),
    ...[80, 66, 52, 31, 17, 3].map((days, index) =>
      activity(days, run, { durationS: 3000, distanceM: 10_000, rpe: 8, ...series(300 - index * 4, 298 - index * 4, 297 - index * 3) }),
    ),
    ...[78, 45, 24, 10].map((days) => activity(days, bike, { durationS: 5400, distanceM: 45_000, rpe: 5 })),
    ...[60, 30, 5].map((days, index) => activity(days, gym, { durationS: 3600, rpe: 7, ...set(60 + index * 2.5) })),
    planned(20, run, { outcomeOverride: "missed", outcomeReasonCategory: "work" }),
    planned(38, run),
  ]);

  await page.goto("/reportes?periodo=half");
  const main = page.getByRole("main");
  await test.step("progress", async () => {
    await expect(main).toContainText("18 s por km más rápido que la primera vez");
    await expect(main).toContainText("10K Valencia");
    await expect(main).toContainText("+2,5 kg respecto a la vez anterior");
    await expect(main).toContainText("1 no cuenta por viaje, vacaciones o descanso");
    await page.getByLabel("Qué comparas").selectOption({ label: "Ciclismo: ritmo medio" });
    await expect(main).toContainText("30 km/h");
  });

  await test.step("volume", async () => {
    await button(page, "Volumen").click();
    await expect(main).toContainText("6 sesiones · 5 h · 60 km");
    await expect(main).toContainText("Trabajo");
  });

  await test.step("records", async () => {
    await button(page, "Marcas").click();
    await expect(main).toContainText("Correr: mejor 1000 m");
    await expect(main).toContainText("Sentadilla profunda");
  });

  await test.step("another period, and back", async () => {
    await button(page, "Periodo anterior").click();
    await expect(main).toContainText("Aquí no hay entrenos");
    await button(page, "Periodo siguiente").click();
    await expect(main).toContainText("10K Valencia");
    await expect(button(page, "Periodo siguiente")).toBeDisabled();
  });
});
