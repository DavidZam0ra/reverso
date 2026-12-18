import { describe, expect, it } from "vitest";
import { type Activity, emptyActivity } from "@/domain/activities/activity";
import type { LocalDate } from "@/domain/shared/local-date";
import { csvCell, exportTrainings } from "./export-trainings";

const activity = (changes: Partial<Activity>): Activity => ({
  id: "a",
  ...emptyActivity({ localDate: "2026-11-02" as LocalDate, sportId: "run", timezone: "Europe/Madrid", source: "manual" }),
  ...changes,
});

async function fileOf(...activities: Activity[]): Promise<string[]> {
  let file = "";
  const history = {
    async *activityPages() {
      yield activities;
    },
    sportNames: async () => new Map([["run", "Correr"]]),
    exerciseNames: async () => new Map([["squat", "Sentadilla"]]),
    workoutKeys: async () => [],
  };
  for await (const piece of exportTrainings(history)) file += piece;
  return file.split("\r\n");
}

describe("exportTrainings", () => {
  it("writes one line per workout, with decimal commas and the series", async () => {
    const rep = (durationS: number) => ({ distanceM: 1000, durationS, avgHr: null });
    const [header, run, strength] = await fileOf(
      activity({
        durationS: 2710,
        distanceM: 7500,
        rpe: 6,
        blocks: [{ label: "Series", restS: 90, reps: [rep(289), rep(285)] }],
        notes: 'Dijo "bien"; viento',
      }),
      activity({ sets: [{ exerciseId: "squat", reps: 10, weightKg: 62.5, durationS: null, rpe: null, restS: null }] }),
    );
    expect(header?.startsWith("\uFEFFFecha;Deporte;")).toBe(true);
    expect(run).toBe(
      '2026-11-02;Correr;;45:10;45,2;7,5;;;;6;;271;Series: 1000 m 4:49, 1000 m 4:45;"Dijo ""bien""; viento";A mano',
    );
    expect(strength).toContain(";Sentadilla 10 × 62,5 kg;");
  });

  it("leaves unknown data empty", async () => {
    expect((await fileOf(activity({})))[1]).toBe("2026-11-02;Correr;;;;;;;;;;;;;A mano");
  });
});

describe("csvCell", () => {
  it.each(["=1+1", "+34", "-cmd", "@SUM(A1)", "\t=1", " =1"])("turns %j into text", (text) => {
    expect(csvCell(text).replace(/^"/, "").startsWith("'")).toBe(true);
  });

  it("keeps negative numbers", () => {
    expect(csvCell("-3,5")).toBe("-3,5");
  });
});
