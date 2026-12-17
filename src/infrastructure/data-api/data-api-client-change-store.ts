import { z } from "zod";
import type { ClientChangeStore, SyncableChange } from "@/application/ports/client-change-store";
import { CHANGE_RESULTS } from "@/application/sync/client-change";
import type { DataApi } from "./data-api";

const resultRows = z.array(
  z
    .object({ change_id: z.uuid(), result: z.enum(CHANGE_RESULTS) })
    .transform(({ change_id, result }) => ({ id: change_id, result })),
);

function toRow(change: SyncableChange) {
  const base = { id: change.id, entity: change.entity, edited_at: change.editedAt };
  if (change.entity === "profile_preferences") {
    return { ...base, display_name: change.displayName, timezone: change.timezone };
  }
  if (change.entity === "user_sports") {
    return { ...base, sport_id: change.sportId, is_primary: change.isPrimary, is_removed: change.isRemoved };
  }
  const { recordId, record } = change;
  return { ...base, record_id: recordId, is_removed: record === null, record: record && toColumns(change.entity, record) };
}

/** targetPaceSPerKm becomes target_pace_s_per_km. The blocks of a plan live in one jsonb column; those of an activity, in tables. */
function toColumns(entity: SyncableChange["entity"], record: object): Record<string, unknown> {
  return Object.fromEntries(
    Object.entries(record).map(([key, value]) => [
      entity === "planned_sessions" && key === "blocks" ? "structure" : key.replace(/[A-Z]/g, (letter) => `_${letter.toLowerCase()}`),
      value,
    ]),
  );
}

export class DataApiClientChangeStore implements ClientChangeStore {
  constructor(private readonly api: DataApi) {}

  async apply(changes: readonly SyncableChange[]) {
    const body = { p_changes: changes.map(toRow) };
    return resultRows.parse(await this.api.request("rpc/apply_client_changes", { method: "POST", body }));
  }
}
