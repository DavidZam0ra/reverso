import { randomUUID } from "node:crypto";
import { expect, type Page } from "@playwright/test";
import { button, dayFromToday, saving } from "./calendar-steps";

type Payload = Record<string, unknown>;
export interface SavedRecord {
  entity: "activities" | "planned_sessions" | "calendar_periods" | "strength_exercises" | "goals";
  payload: Payload;
  id?: string;
}

export const record = (entity: SavedRecord["entity"], payload: Payload, id = randomUUID()): SavedRecord => ({ entity, payload, id });

export const activity = (daysAgo: number, sportId: string, changes: Payload = {}) =>
  record("activities", {
    plannedSessionId: null,
    localDate: dayFromToday(-daysAgo),
    sportId,
    title: null,
    startedAt: null,
    timezone: "Europe/Madrid",
    durationS: null,
    distanceM: null,
    elevationGainM: null,
    avgHr: null,
    maxHr: null,
    rpe: null,
    feeling: null,
    notes: null,
    extra: {},
    source: "manual",
    externalId: null,
    blocks: [],
    sets: [],
    ...changes,
  });

export const planned = (daysAgo: number, sportId: string, changes: Payload = {}) =>
  record("planned_sessions", {
    localDate: dayFromToday(-daysAgo),
    sportId,
    title: null,
    blocks: [],
    targetDurationS: null,
    targetDistanceM: null,
    targetPaceSPerKm: null,
    notes: null,
    goalId: null,
    outcomeOverride: null,
    outcomeReason: null,
    outcomeReasonCategory: null,
    ...changes,
  });

export interface Trainer {
  /** Ids of the catalog by their name in Spanish. */
  readonly sports: Readonly<Record<string, string>>;
  /** Uploads records as the device does, without filling a form for each. */
  readonly save: (records: readonly SavedRecord[]) => Promise<void>;
}

/** Fills a new account with workouts. It records one by hand first, to know the account and the sports. */
export async function openTrainer(page: Page): Promise<Trainer> {
  await button(page, "Registrar entreno").click();
  const options = await page.getByLabel("Deporte").locator("option").evaluateAll((all) => all.map((one) => [one.textContent ?? "", (one as HTMLOptionElement).value]));
  await page.getByLabel("Deporte").selectOption({ label: "Yoga" });
  const request = page.waitForRequest((sent) => sent.url().endsWith("/api/sync"));
  await saving(page, () => button(page, "Guardar entreno").click());
  const { changes } = (await request).postDataJSON() as { changes: { accountId: string }[] };
  const accountId = changes[0]?.accountId;

  return {
    sports: Object.fromEntries(options) as Record<string, string>,
    save: async (records) => {
      const answer = await page.request.post("/api/sync", {
        data: {
          changes: records.map(({ entity, payload, id }) => ({
            id: randomUUID(),
            accountId,
            entity,
            op: "upsert",
            recordId: id,
            payload,
            clientUpdatedAt: new Date().toISOString(),
          })),
        },
      });
      expect(answer.status()).toBe(200);
      const { results } = (await answer.json()) as { results: { result: string }[] };
      expect(results.map(({ result }) => result)).toEqual(records.map(() => "applied"));
    },
  };
}
