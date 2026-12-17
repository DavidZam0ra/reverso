import type { PreviousSets } from "@/domain/activities/strength-progress";
import type { ActivityBlock, StrengthSet } from "@/domain/activities/activity";
import type { OutcomeReason, PlannedBlock, PeriodKind, RestKind } from "@/domain/calendar/calendar";
import { formatDuration } from "@/domain/metrics/duration";
import { convertPace, formatPace, type PaceUnit } from "@/domain/metrics/pace";
import type { SessionStatus } from "@/domain/sessions/session-status";
import type { LocalDate } from "@/domain/shared/local-date";
import type { SportFamily } from "@/domain/sports/sport-family";
import type { ChipVariant } from "@/ui/Chip";

const LOCALE = "es-ES";

// A LocalDate has no time zone, so it is read and written in UTC.
const formatter = (options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat(LOCALE, { timeZone: "UTC", ...options });
const longDay = formatter({ weekday: "long", day: "numeric", month: "long" });
const shortDay = formatter({ weekday: "short", day: "numeric", month: "short" });
const monthName = formatter({ month: "long" });
const monthAndYear = formatter({ month: "long", year: "numeric" });
const number = new Intl.NumberFormat(LOCALE, { maximumFractionDigits: 2 });

const speed = new Intl.NumberFormat(LOCALE, { maximumFractionDigits: 1 });

const toDate = (date: LocalDate) => new Date(`${date}T00:00:00Z`);

export const formatLongDay = (date: LocalDate) => longDay.format(toDate(date));
export const formatShortDay = (date: LocalDate) => shortDay.format(toDate(date));
export const formatNumber = (value: number) => number.format(value);

/** The year only when it is not the current one. */
export function formatMonth(date: LocalDate, today: LocalDate): string {
  return (date.slice(0, 4) === today.slice(0, 4) ? monthName : monthAndYear).format(toDate(date));
}

/** Swimming is read in meters and per 100 m; the rest, in km. */
export const paceUnitOf = (family: SportFamily): PaceUnit => (family === "water" ? "100m" : "km");

export function formatDistance(distanceM: number, family: SportFamily): string {
  return family === "water" || distanceM < 1000
    ? `${formatNumber(distanceM)} m`
    : `${formatNumber(distanceM / 1000)} km`;
}

export function formatPaceOf(paceSPerKm: number, family: SportFamily): string {
  const unit = paceUnitOf(family);
  return `${formatPace(convertPace({ seconds: paceSPerKm, unit: "km" }, unit))}/${unit === "km" ? "km" : "100 m"}`;
}

/** Cycling is read in km/h. */
export const formatSpeed = (paceSPerKm: number) => `${speed.format(3600 / paceSPerKm)} km/h`;

/** "5 × 1.000 m a 4:45/km · desc. 1:30" */
export function describeBlock(block: PlannedBlock, family: SportFamily): string {
  const amount = [
    block.distanceM === null ? null : `${formatNumber(block.distanceM)} m`,
    block.durationS === null ? null : formatDuration(block.durationS),
  ]
    .filter((part) => part !== null)
    .join(" en ");
  const work = [block.reps === null ? null : `${block.reps} ×`, amount || (block.reps === null ? null : "repeticiones")]
    .filter((part) => part !== null)
    .join(" ");
  const pace = block.paceSPerKm === null ? "" : ` a ${formatPaceOf(block.paceSPerKm, family)}`;
  const rest = block.restS === null ? "" : `desc. ${formatDuration(block.restS)}`;
  return [block.label ?? "", `${work}${pace}`.trim(), rest].filter(Boolean).join(" · ");
}

/** "5 × 1.000 m · desc. 1:30", with the time when every repetition took the same. */
export function describeActivityBlock({ label, reps, restS }: ActivityBlock): string {
  const same = (values: readonly (number | null)[]) => (values.every((value) => value === values[0]) ? (values[0] ?? null) : null);
  const distanceM = same(reps.map((rep) => rep.distanceM));
  const durationS = same(reps.map((rep) => rep.durationS));
  const amount = [
    distanceM === null ? null : `${formatNumber(distanceM)} m`,
    durationS === null ? null : formatDuration(durationS),
  ]
    .filter((part) => part !== null)
    .join(" en ");
  const work = reps.length > 1 ? `${reps.length} × ${amount || "repeticiones"}` : amount;
  return [label ?? "", work, restS === null ? "" : `desc. ${formatDuration(restS)}`].filter(Boolean).join(" · ");
}

/** "8 × 60 kg", "40 s" or "12 rep." */
export function describeSet({ reps, weightKg, durationS }: StrengthSet): string {
  const weight = weightKg === null ? null : `${formatNumber(weightKg)} kg`;
  const work = reps !== null && weight ? `${reps} × ${weight}` : (weight ?? (reps === null ? null : `${reps} rep.`));
  return [work, durationS === null ? null : `${formatNumber(durationS)} s`].filter(Boolean).join(" · ") || "Hecha";
}

/** "mar, 5 dic: 8 × 60 kg, 7 × 60 kg" */
export const describePreviousSets = (previous: PreviousSets | null) =>
  previous && `${formatShortDay(previous.date)}: ${previous.sets.map(describeSet).join(", ")}`;

export const REASON_LABEL: Record<OutcomeReason, string> = {
  work: "Trabajo",
  tired: "Cansancio",
  health: "Molestias o salud",
  weather: "Mal tiempo",
  social: "Plan personal",
  other: "Otro",
};

export const STATUS_VARIANT: Record<SessionStatus, ChipVariant> = {
  done: "done",
  extra: "done",
  partial: "partial",
  modified: "changed",
  missed: "missed",
  planned: "planned",
};

export const STATUS_LABEL: Record<SessionStatus, string> = {
  done: "Hecha",
  extra: "Hecha, sin plan",
  partial: "En parte",
  modified: "Cambiada",
  missed: "No hecha",
  planned: "Pendiente",
};

export const PERIOD_LABEL: Record<PeriodKind, string> = {
  vacation: "Vacaciones",
  travel: "Viaje",
  unavailable: "No disponible",
  other: "Otro",
};

export const REST_LABEL: Record<RestKind, string> = { rest: "Descanso", recovery: "Recuperación" };
export const REST_SHORT_LABEL: Record<RestKind, string> = { rest: "Desc.", recovery: "Recup." };
export const WEEKDAYS = ["L", "M", "X", "J", "V", "S", "D"] as const;
export const WEEKDAY_NAMES = ["Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado", "Domingo"] as const;
