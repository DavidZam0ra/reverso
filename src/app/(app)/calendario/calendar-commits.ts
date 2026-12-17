import type { CalendarEdit } from "@/application/calendar/calendar-edits";
import type { RecordEntity } from "@/application/sync/record-payloads";
import type { LocalDate } from "@/domain/shared/local-date";

/** Edits made at once, with how to undo them when they can surprise the user. */
export interface Commit {
  readonly edits: readonly CalendarEdit[];
  readonly undo?: { readonly message: string; readonly edits: readonly CalendarEdit[] };
  /** The day to show after it, when it is another one. */
  readonly day?: LocalDate;
}

interface SavedRecord {
  readonly id: string;
}

export const upsert = (entity: RecordEntity, recordId: string, payload: object): CalendarEdit => ({
  entity,
  op: "upsert",
  recordId,
  payload: { ...payload },
});

/** Saves the record as given, without the id inside. */
export function saveRecord(entity: RecordEntity, { id, ...payload }: SavedRecord): CalendarEdit {
  return upsert(entity, id, payload);
}

export const removeRecord = (entity: RecordEntity, { id }: SavedRecord): CalendarEdit => ({
  entity,
  op: "delete",
  recordId: id,
  payload: {},
});

export function removal(entity: RecordEntity, record: SavedRecord, message: string): Commit {
  return { edits: [removeRecord(entity, record)], undo: { message, edits: [saveRecord(entity, record)] } };
}
