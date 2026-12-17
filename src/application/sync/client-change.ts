import { z } from "zod";

/**
 * Entities the offline outbox can carry, the ones others point to first: changes are uploaded in
 * this order, so an activity never arrives before its planned session.
 */
export const SYNC_ENTITIES = [
  "profile_preferences",
  "custom_sports",
  "strength_exercises",
  "user_sports",
  "goals",
  "calendar_periods",
  "rest_rules",
  "planned_sessions",
  "activities",
] as const;
export type SyncEntity = (typeof SYNC_ENTITIES)[number];

export const MAX_CHANGES_PER_BATCH = 50;
/** Enough for an activity with many splits, sets and notes. */
const MAX_PAYLOAD_CHARACTERS = 32_768;

/** There is one set of preferences per account, so its record needs no id of its own. */
export const PREFERENCES_RECORD_ID = "me";

/**
 * One change made on the device. `id` identifies the change (idempotency key);
 * `recordId` is the client-generated id of the record it touches. The server
 * validates `payload` per entity and takes the owner from the session, never from here. `accountId` only
 * says who made the change: on a shared phone, the next person to sign in must not upload it as theirs.
 */
export const clientChangeSchema = z
  .object({
    id: z.uuid(),
    accountId: z.string().min(1).max(64),
    entity: z.enum(SYNC_ENTITIES),
    op: z.enum(["upsert", "delete"]),
    recordId: z.string().min(1).max(64),
    payload: z
      .record(z.string().max(64), z.unknown())
      .refine((value) => JSON.stringify(value).length <= MAX_PAYLOAD_CHARACTERS, "payload too large"),
    clientUpdatedAt: z.iso.datetime({ offset: true }),
  })
  .strict();

export type ClientChange = z.infer<typeof clientChangeSchema>;

/** Each change is validated on its own later, so a broken one does not block the rest of the outbox. */
export const syncRequestSchema = z
  .object({ changes: z.array(z.looseObject({ id: z.uuid() })).min(1).max(MAX_CHANGES_PER_BATCH) })
  .strict();

export type SyncRequest = z.infer<typeof syncRequestSchema>;

/** applied: saved. stale: a newer edit already won. rejected: invalid or not yours; never retried. */
export const CHANGE_RESULTS = ["applied", "stale", "rejected"] as const;
export type ChangeResult = (typeof CHANGE_RESULTS)[number];

export const syncResponseSchema = z
  .object({
    results: z.array(z.object({ id: z.uuid(), result: z.enum(CHANGE_RESULTS) }).strict()),
  })
  .strict();

export type SyncResponse = z.infer<typeof syncResponseSchema>;
