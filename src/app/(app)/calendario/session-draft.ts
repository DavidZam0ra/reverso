import { plannedSessionPayloadSchema, type RecordPayload } from "@/application/sync/record-payloads";
import type { PlannedBlock, PlannedSession } from "@/domain/calendar/calendar";
import { formatDuration, parseDuration } from "@/domain/metrics/duration";
import { convertPace, formatPace, parsePace } from "@/domain/metrics/pace";
import type { LocalDate } from "@/domain/shared/local-date";
import type { SportFamily } from "@/domain/sports/sport-family";
import { paceUnitOf } from "./format";

/** The form as the user types it: plain text, so "8,5" or "45" are not lost while typing. */
export interface BlockDraft {
  readonly label: string;
  readonly reps: string;
  readonly distance: string;
  readonly duration: string;
  readonly pace: string;
  readonly rest: string;
}

export interface SessionDraft {
  readonly localDate: string;
  readonly sportId: string;
  readonly title: string;
  readonly distance: string;
  readonly duration: string;
  readonly pace: string;
  readonly notes: string;
  readonly blocks: readonly BlockDraft[];
}

export const EMPTY_BLOCK: BlockDraft = { label: "", reps: "", distance: "", duration: "", pace: "", rest: "" };

export function emptyDraft(localDate: LocalDate, sportId: string): SessionDraft {
  return { localDate, sportId, title: "", distance: "", duration: "", pace: "", notes: "", blocks: [] };
}

const metersPerUnit = (family: SportFamily) => (family === "water" ? 1 : 1000);
const toText = (value: number) => String(value).replace(".", ",");

export function paceToText(paceSPerKm: number | null, family: SportFamily): string {
  return paceSPerKm === null ? "" : formatPace(convertPace({ seconds: paceSPerKm, unit: "km" }, paceUnitOf(family)));
}

export function toDraft(session: PlannedSession, family: SportFamily): SessionDraft {
  return {
    localDate: session.localDate,
    sportId: session.sportId,
    title: session.title ?? "",
    distance: session.targetDistanceM === null ? "" : toText(session.targetDistanceM / metersPerUnit(family)),
    duration: session.targetDurationS === null ? "" : formatDuration(session.targetDurationS),
    pace: paceToText(session.targetPaceSPerKm, family),
    notes: session.notes ?? "",
    blocks: session.blocks.map((block) => ({
      label: block.label ?? "",
      reps: block.reps === null ? "" : String(block.reps),
      distance: block.distanceM === null ? "" : toText(block.distanceM),
      duration: block.durationS === null ? "" : formatDuration(block.durationS),
      pace: paceToText(block.paceSPerKm, family),
      rest: block.restS === null ? "" : formatDuration(block.restS),
    })),
  };
}

/** Says which field cannot be read, instead of dropping what the user typed. */
export class DraftError extends Error {
  override readonly name = "DraftError";
}

/** "8,5" and "8.5" are the same number. "1.000" is ambiguous in Spanish and reads as a thousand. */
export function readNumber(text: string, field: string): number | null {
  const trimmed = text.trim();
  if (trimmed === "") return null;
  const normalized = /^\d{1,3}(\.\d{3})+(,\d+)?$/.test(trimmed) ? trimmed.replaceAll(".", "") : trimmed;
  const value = Number(normalized.replace(",", "."));
  if (!Number.isFinite(value) || value <= 0) throw new DraftError(`Revisa «${field}»: escribe un número, como 8,5.`);
  return value;
}

/** A bare number is read in `bareUnitS`: minutes for a workout, seconds for a rest. */
export function readDuration(text: string, field: string, bareUnitS: 1 | 60): number | null {
  const trimmed = text.trim();
  if (trimmed === "") return null;
  if (/^\d+([.,]\d+)?$/.test(trimmed)) return Math.round(Number(trimmed.replace(",", ".")) * bareUnitS) || null;
  const seconds = parseDuration(trimmed);
  if (!seconds) throw new DraftError(`Revisa «${field}»: escribe un tiempo, como 45:00 o 1:20:00.`);
  return seconds;
}

export function readPace(text: string, field: string, family: SportFamily): number | null {
  if (text.trim() === "") return null;
  const pace = parsePace(text, paceUnitOf(family));
  if (!pace) throw new DraftError(`Revisa «${field}»: escribe un ritmo, como 4:45.`);
  return convertPace(pace, "km").seconds;
}

function readReps(text: string): number | null {
  const reps = readNumber(text, "Repeticiones");
  if (reps !== null && !Number.isInteger(reps)) throw new DraftError("Revisa «Repeticiones»: escribe un número entero.");
  return reps;
}

function readBlock(block: BlockDraft, family: SportFamily): PlannedBlock {
  return {
    label: block.label.trim() || null,
    reps: readReps(block.reps),
    distanceM: readNumber(block.distance, "Distancia de la serie"),
    durationS: readDuration(block.duration, "Tiempo de la serie", 60),
    paceSPerKm: readPace(block.pace, "Ritmo de la serie", family),
    restS: readDuration(block.rest, "Descanso", 1),
  };
}

const isEmptyBlock = (block: PlannedBlock) => Object.values(block).every((value) => value === null);

/** Throws a DraftError with a message for the user. What the form does not show is kept from `previous`. */
export function readDraft(
  draft: SessionDraft,
  family: SportFamily,
  previous: PlannedSession | null,
): RecordPayload<"planned_sessions"> {
  const distance = readNumber(draft.distance, "Distancia");
  const payload = plannedSessionPayloadSchema.safeParse({
    localDate: draft.localDate,
    sportId: draft.sportId,
    title: draft.title,
    blocks: draft.blocks.map((block) => readBlock(block, family)).filter((block) => !isEmptyBlock(block)),
    targetDurationS: readDuration(draft.duration, "Duración", 60),
    targetDistanceM: distance === null ? null : distance * metersPerUnit(family),
    targetPaceSPerKm: readPace(draft.pace, "Ritmo", family),
    notes: draft.notes,
    goalId: previous?.goalId ?? null,
    outcomeOverride: previous?.outcomeOverride ?? null,
    outcomeReason: previous?.outcomeReason ?? null,
    outcomeReasonCategory: previous?.outcomeReasonCategory ?? null,
  });
  if (!payload.success) throw new DraftError("Hay un dato fuera de lo normal. Revisa el día y las cantidades.");
  return payload.data;
}
