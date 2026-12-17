import { addMonths, type DateRange, endOfMonth, startOfMonth, weekOf } from "../calendar/calendar-range";
import { addDays, type LocalDate } from "../shared/local-date";

export const REPORT_KINDS = ["week", "month", "half", "year"] as const;
export type ReportKind = (typeof REPORT_KINDS)[number];

const MONTHS: Record<Exclude<ReportKind, "week">, number> = { month: 1, half: 6, year: 12 };
const DAYS_PER_WEEK = 7;

/** The period that has `day`. Six months end with the month of `day`; a year is a calendar year. */
export function periodOf(kind: ReportKind, day: LocalDate): DateRange {
  if (kind === "week") return weekOf(day);
  if (kind === "half") return { from: addMonths(day, 1 - MONTHS.half), to: endOfMonth(day) };
  if (kind === "month") return { from: startOfMonth(day), to: endOfMonth(day) };
  const year = day.slice(0, 4);
  return { from: `${year}-01-01` as LocalDate, to: `${year}-12-31` as LocalDate };
}

/** A day of the period that comes before (-1) or after (1). */
export function stepPeriod(kind: ReportKind, day: LocalDate, direction: -1 | 1): LocalDate {
  return kind === "week" ? addDays(day, direction * DAYS_PER_WEEK) : addMonths(day, direction * MONTHS[kind]);
}

export const previousPeriod = (kind: ReportKind, day: LocalDate): DateRange => periodOf(kind, stepPeriod(kind, day, -1));
