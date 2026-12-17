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
  return change.entity === "profile_preferences"
    ? { ...base, display_name: change.displayName, timezone: change.timezone }
    : { ...base, sport_id: change.sportId, is_primary: change.isPrimary, is_removed: change.isRemoved };
}

export class DataApiClientChangeStore implements ClientChangeStore {
  constructor(private readonly api: DataApi) {}

  async apply(changes: readonly SyncableChange[]) {
    const body = { p_changes: changes.map(toRow) };
    return resultRows.parse(await this.api.request("rpc/apply_client_changes", { method: "POST", body }));
  }
}
