import { addDays, type LocalDate, startOfWeek } from "../shared/local-date";

/** Both ends are included. */
export interface DateRange {
  readonly from: LocalDate;
  readonly to: LocalDate;
}

const MONTHS_PER_YEAR = 12;
const DAYS_PER_WEEK = 7;

export function startOfMonth(date: LocalDate): LocalDate {
  return `${date.slice(0, 7)}-01` as LocalDate;
}

/** First day of the month that is `months` away. */
export function addMonths(date: LocalDate, months: number): LocalDate {
  const index = Number(date.slice(0, 4)) * MONTHS_PER_YEAR + Number(date.slice(5, 7)) - 1 + months;
  const year = String(Math.floor(index / MONTHS_PER_YEAR)).padStart(4, "0");
  const month = String((index % MONTHS_PER_YEAR) + 1).padStart(2, "0");
  return `${year}-${month}-01` as LocalDate;
}

export function endOfMonth(date: LocalDate): LocalDate {
  return addDays(addMonths(date, 1), -1);
}

/** Monday to Sunday. */
export function weekOf(date: LocalDate): DateRange {
  const from = startOfWeek(date);
  return { from, to: addDays(from, DAYS_PER_WEEK - 1) };
}

/** The whole weeks that show a month, with the days of its neighbours that complete them. */
export function weeksOfMonth(date: LocalDate): DateRange {
  return { from: startOfWeek(startOfMonth(date)), to: weekOf(endOfMonth(date)).to };
}

/** The months around `date`, in whole weeks, loaded at once so that moving between them needs no coverage. */
export function windowAround(date: LocalDate, monthsBefore: number, monthsAfter: number): DateRange {
  return { from: weeksOfMonth(addMonths(date, -monthsBefore)).from, to: weeksOfMonth(addMonths(date, monthsAfter)).to };
}

export function contains(range: DateRange, inner: DateRange): boolean {
  return range.from <= inner.from && inner.to <= range.to;
}

export function daysOf({ from, to }: DateRange): LocalDate[] {
  const days: LocalDate[] = [];
  for (let day = from; day <= to; day = addDays(day, 1)) days.push(day);
  return days;
}
