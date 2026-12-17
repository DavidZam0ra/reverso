/**
 * A calendar day without time zone, as "YYYY-MM-DD" (same shape as a Postgres `date`).
 * Two LocalDates can be compared with `<`, `>` and `===`.
 */
export type LocalDate = string & { readonly __brand: "LocalDate" };

/** 1 = Monday … 7 = Sunday, as stored in `rest_rules.weekdays`. */
export type IsoWeekday = 1 | 2 | 3 | 4 | 5 | 6 | 7;

const LOCAL_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

// Days are computed at UTC midnight, where every day has 24 hours, so daylight saving never shifts them.
function toUtcMidnight(date: LocalDate): Date {
  return new Date(`${date}T00:00:00Z`);
}

function fromUtcMidnight(instant: Date): LocalDate {
  return instant.toISOString().slice(0, 10) as LocalDate;
}

/** Returns null when the text is not a real calendar day (e.g. 2026-02-29). */
export function parseLocalDate(text: string): LocalDate | null {
  if (!LOCAL_DATE_PATTERN.test(text)) return null;
  const candidate = text as LocalDate;
  const instant = toUtcMidnight(candidate);
  // Date rolls impossible days over to the next month, so only real days survive the round trip.
  const isRealDay = !Number.isNaN(instant.getTime()) && fromUtcMidnight(instant) === candidate;
  return isRealDay ? candidate : null;
}

/** The calendar day of an instant for someone in `timeZone` (IANA name, e.g. "Europe/Madrid"). */
export function localDateInTimeZone(instant: Date, timeZone: string): LocalDate {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(instant);
  const valueOf = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((part) => part.type === type)?.value;
  return `${valueOf("year")}-${valueOf("month")}-${valueOf("day")}` as LocalDate;
}

export function addDays(date: LocalDate, days: number): LocalDate {
  const instant = toUtcMidnight(date);
  instant.setUTCDate(instant.getUTCDate() + days);
  return fromUtcMidnight(instant);
}

export function isoWeekday(date: LocalDate): IsoWeekday {
  const sundayBased = toUtcMidnight(date).getUTCDay();
  return (sundayBased === 0 ? 7 : sundayBased) as IsoWeekday;
}

/** Monday of the week the day belongs to. */
export function startOfWeek(date: LocalDate): LocalDate {
  return addDays(date, 1 - isoWeekday(date));
}
