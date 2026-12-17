import { isoWeekday, type LocalDate } from "../shared/local-date";

/** Days away: vacation, travel… Both ends are included. */
export interface CalendarPeriod {
  readonly startDate: LocalDate;
  readonly endDate: LocalDate;
}

/** Recurring rest, e.g. every Monday. Both ends are included; without `validTo` it never ends. */
export interface RestRule {
  /** 1 = Monday … 7 = Sunday. */
  readonly weekdays: readonly number[];
  readonly validFrom: LocalDate;
  readonly validTo?: LocalDate | null;
}

/** What frees the user from the plan. Callers leave out deleted records. */
export interface Exemptions {
  readonly periods?: readonly CalendarPeriod[];
  readonly restRules?: readonly RestRule[];
}

/** True when not training that day does not count against the plan. */
export function isExemptDay(
  date: LocalDate,
  { periods = [], restRules = [] }: Exemptions,
): boolean {
  return (
    periods.some((period) => period.startDate <= date && date <= period.endDate) ||
    restRules.some((rule) => isRestDay(date, rule))
  );
}

function isRestDay(date: LocalDate, { weekdays, validFrom, validTo }: RestRule): boolean {
  const isInForce = validFrom <= date && (!validTo || date <= validTo);
  return isInForce && weekdays.includes(isoWeekday(date));
}
