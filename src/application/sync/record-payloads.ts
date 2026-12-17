import { z } from "zod";
import { ACTIVITY_SOURCES } from "@/domain/activities/activity";
import { isTimeZone } from "@/domain/account/time-zone";
import { OUTCOME_REASONS, PERIOD_KINDS, REST_KINDS } from "@/domain/calendar/calendar";
import { GOAL_PRIORITIES, GOAL_STATUSES } from "@/domain/goals/goal";
import { OUTCOME_OVERRIDES } from "@/domain/sessions/session-status";
import { type LocalDate, parseLocalDate } from "@/domain/shared/local-date";
import { RECORDING_TEMPLATES, SPORT_FAMILIES } from "@/domain/sports/sport-family";

/** Payloads of the records the device can edit. The limits match the checks of the database. */

export const MAX_NOTES_LENGTH = 2000;
export const MAX_TITLE_LENGTH = 120;
const MAX_BLOCKS = 30;
export const MAX_REPS_PER_BLOCK = 100;
export const MAX_SPLITS = 200;
export const MAX_SETS = 100;
const MAX_MILESTONES = 20;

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

const score = z.number().int().min(1).max(10).nullable();
const heartRate = z.number().int().min(20).max(260).nullable();
/** Tenths matter in a split, not in a whole workout. */
const splitS = z.number().positive().max(604_800).nullable();

const activityRepSchema = z.object({ distanceM, durationS: splitS, avgHr: heartRate }).strict();

const activityBlockSchema = z
  .object({ label: optionalText(120), restS, reps: z.array(activityRepSchema).max(MAX_REPS_PER_BLOCK) })
  .strict();

const strengthSetSchema = z
  .object({
    exerciseId: z.uuid(),
    reps,
    weightKg: z.number().min(0).max(2000).nullable(),
    durationS: z.number().positive().max(86_400).nullable(),
    rpe: z.number().min(1).max(10).nullable(),
    restS,
  })
  .strict();

export const activityPayloadSchema = z
  .object({
    plannedSessionId: z.uuid().nullable(),
    localDate: localDateSchema,
    sportId: z.uuid(),
    title: optionalText(MAX_TITLE_LENGTH),
    startedAt: z.iso.datetime({ offset: true }).nullable(),
    timezone: z.string().max(64).refine(isTimeZone),
    durationS,
    distanceM,
    elevationGainM: z.number().min(0).max(50_000).nullable(),
    avgHr: heartRate,
    maxHr: heartRate,
    rpe: score,
    feeling: score,
    notes: optionalText(MAX_NOTES_LENGTH),
    extra: z
      .record(z.string().regex(/^[a-z_]{1,40}$/), z.union([z.boolean(), z.number().min(0).max(100_000)]))
      .refine((values) => Object.keys(values).length <= 10),
    source: z.enum(ACTIVITY_SOURCES),
    externalId: optionalText(200),
    blocks: z
      .array(activityBlockSchema)
      .max(MAX_BLOCKS)
      .refine((blocks) => blocks.reduce((total, block) => total + block.reps.length, 0) <= MAX_SPLITS),
    sets: z.array(strengthSetSchema).max(MAX_SETS),
  })
  .strict();

const milestoneSchema = z
  .object({ description: z.string().trim().min(1).max(300), dueDate: localDateSchema.nullable(), isAchieved: z.boolean() })
  .strict();

export const goalPayloadSchema = z
  .object({
    sportId: z.uuid(),
    name: z.string().trim().min(1).max(120),
    eventDate: localDateSchema,
    startDate: localDateSchema,
    distanceM,
    targetTimeS: durationS,
    priority: z.enum(GOAL_PRIORITIES),
    status: z.enum(GOAL_STATUSES),
    resultTimeS: durationS,
    milestones: z.array(milestoneSchema).max(MAX_MILESTONES),
  })
  .strict()
  .refine(({ startDate, eventDate }) => startDate <= eventDate);

export const customSportPayloadSchema = z
  .object({
    name: z.string().trim().min(1).max(80),
    family: z.enum(SPORT_FAMILIES),
    template: z.enum(RECORDING_TEMPLATES),
  })
  .strict();

export const customExercisePayloadSchema = z.object({ name: z.string().trim().min(1).max(80) }).strict();

/** Entities with an id made on the device, where an upsert carries the whole record. */
export const RECORD_PAYLOADS = {
  calendar_periods: periodPayloadSchema,
  rest_rules: restRulePayloadSchema,
  planned_sessions: plannedSessionPayloadSchema,
  activities: activityPayloadSchema,
  goals: goalPayloadSchema,
  custom_sports: customSportPayloadSchema,
  strength_exercises: customExercisePayloadSchema,
} as const;

export type RecordEntity = keyof typeof RECORD_PAYLOADS;
export type RecordPayload<E extends RecordEntity> = z.infer<(typeof RECORD_PAYLOADS)[E]>;

export function isRecordEntity(entity: string): entity is RecordEntity {
  return Object.hasOwn(RECORD_PAYLOADS, entity);
}
