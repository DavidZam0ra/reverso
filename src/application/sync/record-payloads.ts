import { z } from "zod";
import { OUTCOME_REASONS, PERIOD_KINDS, REST_KINDS } from "@/domain/calendar/calendar";
import { OUTCOME_OVERRIDES } from "@/domain/sessions/session-status";
import { type LocalDate, parseLocalDate } from "@/domain/shared/local-date";

/** Payloads of the records the device can edit. The limits match the checks of the database. */

export const MAX_NOTES_LENGTH = 2000;
export const MAX_TITLE_LENGTH = 120;
const MAX_BLOCKS = 30;

const localDateSchema = z
  .string()
  .refine((text) => parseLocalDate(text) !== null && text >= "1970-01-01" && text <= "2100-12-31")
  .transform((text) => text as LocalDate);

/** Text the user may leave empty: an empty one is stored as "no data". */
const optionalText = (maxLength: number) =>
  z
    .string()
    .trim()
    .max(maxLength)
    .nullable()
    .transform((text) => text || null);

const reps = z.number().int().min(1).max(10_000).nullable();
const distanceM = z.number().positive().max(2_000_000).nullable();
const durationS = z.number().int().positive().max(604_800).nullable();
const paceSPerKm = z.number().positive().max(36_000).nullable();
const restS = z.number().int().min(0).max(86_400).nullable();

const plannedBlockSchema = z
  .object({ label: optionalText(80), reps, distanceM, durationS, paceSPerKm, restS })
  .strict();

export const plannedSessionPayloadSchema = z
  .object({
    localDate: localDateSchema,
    sportId: z.uuid(),
    title: optionalText(MAX_TITLE_LENGTH),
    blocks: z.array(plannedBlockSchema).max(MAX_BLOCKS),
    targetDurationS: durationS,
    targetDistanceM: distanceM,
    targetPaceSPerKm: paceSPerKm,
    notes: optionalText(MAX_NOTES_LENGTH),
    goalId: z.uuid().nullable(),
    outcomeOverride: z.enum(OUTCOME_OVERRIDES).nullable(),
    outcomeReason: optionalText(500),
    outcomeReasonCategory: z.enum(OUTCOME_REASONS).nullable(),
  })
  .strict();

export const periodPayloadSchema = z
  .object({ startDate: localDateSchema, endDate: localDateSchema, kind: z.enum(PERIOD_KINDS), label: optionalText(80) })
  .strict()
  .refine(({ startDate, endDate }) => startDate <= endDate);

export const restRulePayloadSchema = z
  .object({
    kind: z.enum(REST_KINDS),
    weekdays: z.array(z.number().int().min(1).max(7)).min(1).max(7),
    validFrom: localDateSchema,
    validTo: localDateSchema.nullable(),
  })
  .strict()
  .refine(({ validFrom, validTo }) => validTo === null || validFrom <= validTo);

/** Entities with an id made on the device, where an upsert carries the whole record. */
export const RECORD_PAYLOADS = {
  calendar_periods: periodPayloadSchema,
  rest_rules: restRulePayloadSchema,
  planned_sessions: plannedSessionPayloadSchema,
} as const;

export type RecordEntity = keyof typeof RECORD_PAYLOADS;
export type RecordPayload<E extends RecordEntity> = z.infer<(typeof RECORD_PAYLOADS)[E]>;

export function isRecordEntity(entity: string): entity is RecordEntity {
  return Object.hasOwn(RECORD_PAYLOADS, entity);
}
