import { z } from "zod";
import { ACTIVITY_SOURCES } from "@/domain/activities/activity";
import type { CalendarRepository } from "@/application/ports/calendar-repository";
import {
  type CalendarData,
  OUTCOME_REASONS,
  PERIOD_KINDS,
  type PlannedBlock,
  REST_KINDS,
} from "@/domain/calendar/calendar";
import type { DateRange } from "@/domain/calendar/calendar-range";
import { GOAL_PRIORITIES, GOAL_STATUSES } from "@/domain/goals/goal";
import { OUTCOME_OVERRIDES } from "@/domain/sessions/session-status";
import type { LocalDate } from "@/domain/shared/local-date";
import { RECORDING_TEMPLATES, SPORT_FAMILIES } from "@/domain/sports/sport-family";
import type { DataApi } from "./data-api";

const PAGE_SIZE = 1000;

const localDate = z.string().transform((text) => text as LocalDate);
const text = z.string().nullable();
const amount = z.number().nullable();

const blocks = z
  .array(
    z.object({
      label: text.default(null),
      reps: amount.default(null),
      distanceM: amount.default(null),
      durationS: amount.default(null),
      paceSPerKm: amount.default(null),
      restS: amount.default(null),
    }),
  )
  .catch([])
  .transform((list): readonly PlannedBlock[] => list);

const sessionRow = z
  .object({
    id: z.uuid(),
    local_date: localDate,
    sport_id: z.uuid(),
    title: text,
    structure: blocks,
    target_duration_s: amount,
    target_distance_m: amount,
    target_pace_s_per_km: amount,
    notes: text,
    goal_id: text,
    outcome_override: z.enum(OUTCOME_OVERRIDES).nullable(),
    outcome_reason: text,
    outcome_reason_category: z.enum(OUTCOME_REASONS).nullable(),
  })
  .transform((row) => ({
    id: row.id,
    localDate: row.local_date,
    sportId: row.sport_id,
    title: row.title,
    blocks: row.structure,
    targetDurationS: row.target_duration_s,
    targetDistanceM: row.target_distance_m,
    targetPaceSPerKm: row.target_pace_s_per_km,
    notes: row.notes,
    goalId: row.goal_id,
    outcomeOverride: row.outcome_override,
    outcomeReason: row.outcome_reason,
    outcomeReasonCategory: row.outcome_reason_category,
  }));

export const activityRow = z
  .object({
    id: z.uuid(),
    planned_session_id: text,
    local_date: localDate,
    sport_id: z.uuid(),
    title: text,
    started_at: text,
    timezone: z.string(),
    duration_s: amount,
    distance_m: amount,
    elevation_gain_m: amount,
    avg_hr: amount,
    max_hr: amount,
    rpe: amount,
    feeling: amount,
    notes: text,
    extra: z.record(z.string(), z.union([z.number(), z.boolean()])).nullable().catch(null),
    source: z.enum(ACTIVITY_SOURCES),
    external_id: text,
    activity_blocks: z.array(
      z
        .object({
          label: text,
          rest_s: amount,
          activity_reps: z.array(
            z
              .object({ distance_m: amount, duration_s: amount, avg_hr: amount })
              .transform((rep) => ({ distanceM: rep.distance_m, durationS: rep.duration_s, avgHr: rep.avg_hr })),
          ),
        })
        .transform((block) => ({ label: block.label, restS: block.rest_s, reps: block.activity_reps })),
    ),
    strength_sets: z.array(
      z
        .object({
          exercise_id: z.uuid(),
          reps: amount,
          weight_kg: amount,
          duration_s: amount,
          rpe: amount,
          rest_s: amount,
        })
        .transform((set) => ({
          exerciseId: set.exercise_id,
          reps: set.reps,
          weightKg: set.weight_kg,
          durationS: set.duration_s,
          rpe: set.rpe,
          restS: set.rest_s,
        })),
    ),
  })
  .transform((row) => ({
    id: row.id,
    plannedSessionId: row.planned_session_id,
    localDate: row.local_date,
    sportId: row.sport_id,
    title: row.title,
    startedAt: row.started_at,
    timezone: row.timezone,
    durationS: row.duration_s,
    distanceM: row.distance_m,
    elevationGainM: row.elevation_gain_m,
    avgHr: row.avg_hr,
    maxHr: row.max_hr,
    rpe: row.rpe,
    feeling: row.feeling,
    notes: row.notes,
    extra: row.extra ?? {},
    source: row.source,
    externalId: row.external_id,
    blocks: row.activity_blocks,
    sets: row.strength_sets,
  }));

const goalRow = z
  .object({
    id: z.uuid(),
    sport_id: z.uuid(),
    name: z.string(),
    event_date: localDate,
    start_date: localDate,
    distance_m: amount,
    target_time_s: amount,
    priority: z.enum(GOAL_PRIORITIES),
    status: z.enum(GOAL_STATUSES),
    result_time_s: amount,
    goal_milestones: z.array(
      z
        .object({ description: z.string(), due_date: localDate.nullable(), achieved_at: text })
        .transform((row) => ({ description: row.description, dueDate: row.due_date, isAchieved: row.achieved_at !== null })),
    ),
  })
  .transform((row) => ({
    id: row.id,
    sportId: row.sport_id,
    name: row.name,
    eventDate: row.event_date,
    startDate: row.start_date,
    distanceM: row.distance_m,
    targetTimeS: row.target_time_s,
    priority: row.priority,
    status: row.status,
    resultTimeS: row.result_time_s,
    milestones: row.goal_milestones,
  }));

const exerciseRow = z.object({ id: z.uuid(), name_es: z.string() }).transform(({ id, name_es }) => ({ id, name: name_es }));

const customSportRow = z
  .object({
    id: z.uuid(),
    name_es: z.string(),
    family: z.enum(SPORT_FAMILIES),
    template: z.enum(RECORDING_TEMPLATES),
    is_active: z.boolean(),
  })
  .transform(({ id, name_es, family, template, is_active }) => ({ id, name: name_es, family, template, isActive: is_active }));

const periodRow = z
  .object({ id: z.uuid(), start_date: localDate, end_date: localDate, kind: z.enum(PERIOD_KINDS), label: text })
  .transform(({ id, start_date, end_date, kind, label }) => ({ id, startDate: start_date, endDate: end_date, kind, label }));

const restRow = z
  .object({
    id: z.uuid(),
    kind: z.enum(REST_KINDS),
    weekdays: z.array(z.number()),
    valid_from: localDate,
    valid_to: localDate.nullable(),
  })
  .transform(({ id, kind, weekdays, valid_from, valid_to }) => ({ id, kind, weekdays, validFrom: valid_from, validTo: valid_to }));

const SESSION_COLUMNS =
  "id,local_date,sport_id,title,structure,target_duration_s,target_distance_m,target_pace_s_per_km,notes,goal_id,outcome_override,outcome_reason,outcome_reason_category";

export const ACTIVITY_COLUMNS =
  "id,planned_session_id,local_date,sport_id,title,started_at,timezone,duration_s,distance_m,elevation_gain_m,avg_hr,max_hr,rpe,feeling,notes,extra,source,external_id," +
  "activity_blocks(label,rest_s,activity_reps(distance_m,duration_s,avg_hr)),strength_sets(exercise_id,reps,weight_kg,duration_s,rpe,rest_s)";
export const ACTIVITY_DETAIL_ORDER = "activity_blocks.order=position&activity_blocks.activity_reps.order=position&strength_sets.order=position";

const GOAL_COLUMNS =
  "id,sport_id,name,event_date,start_date,distance_m,target_time_s,priority,status,result_time_s,goal_milestones(description,due_date,achieved_at)";

/** RLS shows everyone the rows of the system; these filters take only the user's own. */
const OWN_ROWS = "owner_user_id=not.is.null";

export class DataApiCalendarRepository implements CalendarRepository {
  constructor(
    private readonly api: DataApi,
    private readonly athleteId: string,
  ) {}

  async load({ from, to }: DateRange): Promise<CalendarData> {
    const inRange = `local_date=gte.${from}&local_date=lte.${to}&order=local_date,position,created_at,id`;
    const [sessions, activities, periods, restDays, goals, customSports, customExercises] = await Promise.all([
      this.read(sessionRow, `planned_sessions?select=${SESSION_COLUMNS}&${inRange}`),
      this.read(
        activityRow,
        `activities?select=${ACTIVITY_COLUMNS}&${inRange.replace("position", "started_at")}&${ACTIVITY_DETAIL_ORDER}`,
      ),
      this.read(
        periodRow,
        `calendar_periods?select=id,start_date,end_date,kind,label&start_date=lte.${to}&end_date=gte.${from}&order=start_date,id`,
      ),
      this.read(restRow, `rest_rules?select=id,kind,weekdays,valid_from,valid_to&valid_from=lte.${to}&order=valid_from,id`),
      this.read(goalRow, `goals?select=${GOAL_COLUMNS}&order=event_date,id&goal_milestones.order=due_date,created_at,id`),
      this.readCatalog(customSportRow, `sports?select=id,name_es,family,template,is_active&${OWN_ROWS}&order=name_es`),
      this.readCatalog(exerciseRow, `strength_exercises?select=id,name_es&${OWN_ROWS}&order=name_es`),
    ]);
    return { sessions, activities, periods, restDays, goals, customSports, customExercises };
  }

  async listExercises() {
    return this.readCatalog(exerciseRow, "strength_exercises?select=id,name_es&owner_user_id=is.null&order=name_es");
  }

  private async readCatalog<T>(row: z.ZodType<T>, query: string): Promise<T[]> {
    return z.array(row).parse(await this.api.request(query));
  }

  /** RLS already limits the rows; the filter keeps a future coach from mixing the calendars of their athletes. */
  private async read<T>(row: z.ZodType<T>, query: string): Promise<T[]> {
    const rows: T[] = [];
    for (;;) {
      const page = z
        .array(row)
        .parse(
          await this.api.request(
            `${query}&athlete_id=eq.${encodeURIComponent(this.athleteId)}&deleted_at=is.null&limit=${PAGE_SIZE}&offset=${rows.length}`,
          ),
        );
      rows.push(...page);
      if (page.length < PAGE_SIZE) return rows;
    }
  }
}
