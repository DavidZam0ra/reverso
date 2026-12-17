import type { SyncEntity } from "@/application/sync/client-change";
import { RECORD_PAYLOADS } from "@/application/sync/record-payloads";
import type { CalendarData } from "@/domain/calendar/calendar";
import type { CustomSport } from "@/domain/sports/custom-sport";

/** An edit as the outbox keeps it. */
export interface CalendarEdit {
  readonly entity: SyncEntity;
  readonly op: "upsert" | "delete";
  readonly recordId: string;
  readonly payload: Record<string, unknown>;
}

interface Schema<T> {
  safeParse(value: unknown): { success: true; data: T } | { success: false };
}

/** Replaces the record in its place, or adds it at the end. */
function withEdit<T extends { readonly id: string }>(
  records: readonly T[],
  { op, recordId, payload }: CalendarEdit,
  schema: Schema<Omit<T, "id">>,
): readonly T[] {
  if (op === "delete") return records.filter(({ id }) => id !== recordId);
  const parsed = schema.safeParse(payload);
  if (!parsed.success) return records;
  const edited = { ...parsed.data, id: recordId } as T;
  return records.some(({ id }) => id === recordId)
    ? records.map((record) => (record.id === recordId ? edited : record))
    : [...records, edited];
}

/** A removed sport stays, inactive: the sessions of the past still need its name. */
function withCustomSport(sports: readonly CustomSport[], edit: CalendarEdit): readonly CustomSport[] {
  if (edit.op === "delete") {
    return sports.map((sport) => (sport.id === edit.recordId ? { ...sport, isActive: false } : sport));
  }
  const schema = RECORD_PAYLOADS.custom_sports.transform((sport) => ({ ...sport, isActive: true }));
  return withEdit(sports, edit, schema);
}

/** The calendar after an edit of this device, before the server confirms it. Doing it twice changes nothing. */
export function applyCalendarEdit(data: CalendarData, edit: CalendarEdit): CalendarData {
  switch (edit.entity) {
    case "planned_sessions":
      return { ...data, sessions: withEdit(data.sessions, edit, RECORD_PAYLOADS.planned_sessions) };
    case "calendar_periods":
      return { ...data, periods: withEdit(data.periods, edit, RECORD_PAYLOADS.calendar_periods) };
    case "rest_rules":
      return { ...data, restDays: withEdit(data.restDays, edit, RECORD_PAYLOADS.rest_rules) };
    case "activities":
      return { ...data, activities: withEdit(data.activities, edit, RECORD_PAYLOADS.activities) };
    case "goals":
      return { ...data, goals: withEdit(data.goals, edit, RECORD_PAYLOADS.goals) };
    case "strength_exercises":
      return { ...data, customExercises: withEdit(data.customExercises, edit, RECORD_PAYLOADS.strength_exercises) };
    case "custom_sports":
      return { ...data, customSports: withCustomSport(data.customSports, edit) };
    default:
      return data;
  }
}
