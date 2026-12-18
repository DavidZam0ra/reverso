import { describe, expect, it } from "vitest";
import type { LocalDate } from "../shared/local-date";
import { hasAlarmSigns } from "./alarm-signs";
import { checkProposal, weeklyLimitS } from "./proposal-limits";

const day = (text: string) => text as LocalDate;
// A Friday.
const TODAY = day("2026-12-18");
const hour = (date: string, hours = 1) => ({ localDate: day(date), durationS: hours * 3600 });

describe("hasAlarmSigns", () => {
  it.each(["Tengo un dolor agudo en la rodilla", "me duele el pecho, presión en el pecho al correr", "Ayer me mareé en las series", "el tobillo está HINCHADO", "voy cojeando", "el dolor no mejora"])(
    "sees «%s»",
    (text) => expect(hasAlarmSigns(text)).toBe(true),
  );

  it.each(["Tengo agujetas en el cuádriceps", "el hombro un poco cargado", "¿Qué hago el jueves?"])("does not see «%s»", (text) => {
    expect(hasAlarmSigns(text)).toBe(false);
  });
});

describe("checkProposal", () => {
  // Three weeks of 4 hours: the next one can have 4 h 24 min.
  const done = ["2026-11-23", "2026-11-25", "2026-11-27", "2026-11-29", "2026-11-30", "2026-12-02", "2026-12-04", "2026-12-06", "2026-12-07", "2026-12-09", "2026-12-11", "2026-12-13"].map((date) => hour(date));

  it("grows the week by 10 % at most", () => {
    expect(weeklyLimitS(done, TODAY)).toBeCloseTo(4 * 3600 * 1.1);
    expect(weeklyLimitS([], TODAY)).toBeCloseTo(90 * 60 * 1.1);
  });

  it("leaves out what breaks a limit and keeps checking the rest", () => {
    const planned = [hour("2026-12-21"), hour("2026-12-22"), hour("2026-12-23")];
    const proposed = [
      hour("2026-12-17"),
      hour("2026-12-24"),
      hour("2026-12-25", 1),
      hour("2026-12-26", 0.25),
      hour("2026-12-27", 0.1),
      hour("2027-01-05"),
    ];
    expect(checkProposal(proposed, { planned, done, today: TODAY }).map(({ problem }) => problem)).toEqual([
      "past",
      null,
      "too_much_load",
      null,
      null,
      "too_far",
    ]);
  });

  it("keeps a day of rest each week", () => {
    const planned = ["2026-12-21", "2026-12-22", "2026-12-23", "2026-12-24", "2026-12-25"].map((date) => hour(date, 0.2));
    const proposed = [hour("2026-12-26", 0.2), hour("2026-12-27", 0.2)];
    expect(checkProposal(proposed, { planned, done, today: TODAY }).map(({ problem }) => problem)).toEqual([null, "no_rest_day"]);
  });
});
