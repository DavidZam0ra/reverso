import type { DateRange } from "@/domain/calendar/calendar-range";
import { formatDuration } from "@/domain/metrics/duration";
import type { PersonalRecord } from "@/domain/reports/records";
import type { ReportKind } from "@/domain/reports/report-period";
import type { PaceTrend } from "@/domain/reports/trends";
import type { LocalDate } from "@/domain/shared/local-date";
import type { SportFamily } from "@/domain/sports/sport-family";
import { formatDistance, formatMonth, formatNumber, formatPaceOf, formatShortDay, formatSpeed } from "../_training/format";

export interface ReportSport {
  readonly name: string;
  readonly family: SportFamily;
}

/** What the ids of the report are called. */
export interface ReportNames {
  readonly sports: Readonly<Record<string, ReportSport>>;
  readonly exercises: Readonly<Record<string, string>>;
}

const UNKNOWN_SPORT: ReportSport = { name: "Otro deporte", family: "other" };
export const sportOf = ({ sports }: Pick<ReportNames, "sports">, id: string) => sports[id] ?? UNKNOWN_SPORT;

export const KIND_LABEL: Record<ReportKind, string> = { week: "Semana", month: "Mes", half: "6 meses", year: "Año" };

export function titleOfPeriod(kind: ReportKind, { from, to }: DateRange, today: LocalDate): string {
  if (kind === "week") return `${formatShortDay(from)} – ${formatShortDay(to)}`;
  if (kind === "month") return formatMonth(from, today);
  if (kind === "year") return from.slice(0, 4);
  return `${formatMonth(from, today)} – ${formatMonth(to, today)}`;
}

const PREVIOUS_LABEL: Record<ReportKind, string> = { week: "la semana anterior", month: "", half: "los 6 meses anteriores", year: "" };

/** "octubre", "2025" or "la semana anterior". */
export const namePrevious = (kind: ReportKind, range: DateRange, today: LocalDate) =>
  PREVIOUS_LABEL[kind] || titleOfPeriod(kind, range, today);

/** "5 h 40 min" */
export function formatHours(seconds: number): string {
  const minutes = Math.round(seconds / 60);
  const [hours, rest] = [Math.floor(minutes / 60), minutes % 60];
  if (hours === 0) return `${rest} min`;
  return rest === 0 ? `${hours} h` : `${hours} h ${rest} min`;
}

/** Cycling is told in km/h. */
export const formatPaceOrSpeed = (paceSPerKm: number, family: SportFamily) =>
  family === "cycling" ? formatSpeed(paceSPerKm) : formatPaceOf(paceSPerKm, family);

const repDistance = (distanceM: number) => `${formatNumber(distanceM)} m`;

export function nameTrend({ distanceM }: PaceTrend, { name }: ReportSport): string {
  return distanceM === null ? `${name}: ritmo medio` : `${name}: series de ${repDistance(distanceM)}`;
}

export interface RecordText {
  readonly name: string;
  readonly value: string;
  readonly date: string;
  readonly comparison: string;
  readonly isBest: boolean;
}

export function describeRecord({ kind, subjectId, distanceM, best, previous }: PersonalRecord, names: ReportNames): RecordText {
  const sport = sportOf(names, subjectId);
  const format = (value: number) => {
    if (kind === "fastest") return formatDuration(value);
    return kind === "heaviest" ? `${formatNumber(value)} kg` : formatDistance(Math.round(value), sport.family);
  };
  const name = {
    fastest: `${sport.name}: mejor ${repDistance(distanceM ?? 0)}`,
    longest: `${sport.name}: la más larga`,
    heaviest: names.exercises[subjectId] ?? "Ejercicio",
  }[kind];
  const gain = previous ? (kind === "fastest" ? previous.value - best.value : best.value - previous.value) : 0;
  const texts = () => {
    if (!previous) return "Sin marca anterior";
    if (format(best.value) === format(previous.value)) return `Igualas tu mejor marca, del ${formatShortDay(previous.date)}`;
    if (gain > 0) return `${format(gain)} mejor que el ${formatShortDay(previous.date)}`;
    return `Tu mejor del año sigue siendo ${format(previous.value)}, del ${formatShortDay(previous.date)}`;
  };
  return { name, value: format(best.value), date: formatShortDay(best.date), comparison: texts(), isBest: gain > 0 };
}
