import { z } from "zod";
import type { ClientChangeStore, RecordChange, SyncableChange } from "@/application/ports/client-change-store";
import type { RateLimit } from "@/application/ports/rate-limiter";
import { isTimeZone } from "@/domain/account/time-zone";
import {
  clientChangeSchema,
  PREFERENCES_RECORD_ID,
  type ChangeResult,
  type ClientChange,
  type SyncRequest,
  type SyncResponse,
} from "./client-change";
import { isRecordEntity, RECORD_PAYLOADS, type RecordEntity } from "./record-payloads";

export const SYNC_LIMIT: RateLimit = { action: "sync", maxHits: 120, windowSeconds: 60 };

/** The whole set, because a newer pending change replaces the older one on the device. */
export const preferencesPayloadSchema = z
  .object({
    displayName: z.string().trim().min(1).max(80).nullable(),
    timezone: z.string().max(64).refine(isTimeZone),
  })
  .strict();

export const userSportPayloadSchema = z.object({ isPrimary: z.boolean() }).strict();

/** Null when the change is not valid for its entity. */
function toSyncableChange({ id, entity, op, recordId, payload, clientUpdatedAt }: ClientChange): SyncableChange | null {
  const base = { id, editedAt: clientUpdatedAt };
  if (entity === "profile_preferences") {
    const preferences = preferencesPayloadSchema.safeParse(payload);
    if (op !== "upsert" || recordId !== PREFERENCES_RECORD_ID || !preferences.success) return null;
    return { ...base, entity, ...preferences.data };
  }
  const uuid = z.uuid().safeParse(recordId);
  if (!uuid.success) return null;
  if (isRecordEntity(entity)) return toRecordChange(base, entity, uuid.data, op, payload);
  const sportId = uuid.data;
  if (op === "delete") return { ...base, entity, sportId, isPrimary: false, isRemoved: true };
  const sport = userSportPayloadSchema.safeParse(payload);
  return sport.success ? { ...base, entity, sportId, isRemoved: false, ...sport.data } : null;
}

function toRecordChange(
  base: Pick<RecordChange, "id" | "editedAt">,
  entity: RecordEntity,
  recordId: string,
  op: ClientChange["op"],
  payload: unknown,
): RecordChange | null {
  if (op === "delete") return { ...base, entity, recordId, record: null };
  const record = RECORD_PAYLOADS[entity].safeParse(payload);
  // TypeScript cannot follow that the schema and the entity are the same pair.
  return record.success ? ({ ...base, entity, recordId, record: record.data } as RecordChange) : null;
}

/** Answers for every change: an invalid one is rejected, so the device stops sending it. */
export async function applyClientChanges(
  store: ClientChangeStore,
  accountId: string,
  changes: SyncRequest["changes"],
): Promise<SyncResponse> {
  const valid = changes.flatMap((candidate) => {
    const parsed = clientChangeSchema.safeParse(candidate);
    if (!parsed.success || parsed.data.accountId !== accountId) return [];
    return toSyncableChange(parsed.data) ?? [];
  });
  const saved = valid.length > 0 ? await store.apply(valid) : [];
  const resultById = new Map<string, ChangeResult>(saved.map(({ id, result }) => [id, result]));
  return { results: changes.map(({ id }) => ({ id, result: resultById.get(id) ?? "rejected" })) };
}
