import { z } from "zod";
import type { CalendarRepository } from "@/application/ports/calendar-repository";
import {
  type CalendarData,
  OUTCOME_REASONS,
  PERIOD_KINDS,
  type PlannedBlock,
  REST_KINDS,
} from "@/domain/calendar/calendar";
import type { DateRange } from "@/domain/calendar/calendar-range";
import { OUTCOME_OVERRIDES } from "@/domain/sessions/session-status";
import type { LocalDate } from "@/domain/shared/local-date";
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

const activityRow = z
  .object({
    id: z.uuid(),
    planned_session_id: text,
    local_date: localDate,
    sport_id: z.uuid(),
    title: text,
    duration_s: amount,
    distance_m: amount,
  })
  .transform((row) => ({
    id: row.id,
    plannedSessionId: row.planned_session_id,
    localDate: row.local_date,
    sportId: row.sport_id,
    title: row.title,
    durationS: row.duration_s,
    distanceM: row.distance_m,
    reps: null,
  }));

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

export class DataApiCalendarRepository implements CalendarRepository {
  constructor(
    private readonly api: DataApi,
    private readonly athleteId: string,
  ) {}

  async load({ from, to }: DateRange): Promise<CalendarData> {
    const inRange = `local_date=gte.${from}&local_date=lte.${to}&order=local_date,position,created_at,id`;
    const [sessions, activities, periods, restDays] = await Promise.all([
      this.read(sessionRow, `planned_sessions?select=${SESSION_COLUMNS}&${inRange}`),
      this.read(
        activityRow,
        `activities?select=id,planned_session_id,local_date,sport_id,title,duration_s,distance_m&${inRange.replace("position", "started_at")}`,
      ),
      this.read(
        periodRow,
        `calendar_periods?select=id,start_date,end_date,kind,label&start_date=lte.${to}&end_date=gte.${from}&order=start_date,id`,
      ),
      this.read(restRow, `rest_rules?select=id,kind,weekdays,valid_from,valid_to&valid_from=lte.${to}&order=valid_from,id`),
    ]);
    return { sessions, activities, periods, restDays };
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
