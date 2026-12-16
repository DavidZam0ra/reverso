import { z } from "zod";

/**
 * Entities the offline outbox can carry. Phase 0 syncs profile data; Phase 1
 * adds activities, planned sessions and capture entries.
 */
export const SYNC_ENTITIES = ["profile_preferences", "user_sports"] as const;
export type SyncEntity = (typeof SYNC_ENTITIES)[number];

export const MAX_CHANGES_PER_BATCH = 50;
const MAX_PAYLOAD_BYTES = 16_384;

/**
 * One change made on the device. `id` identifies the change (idempotency key);
 * `recordId` is the client-generated id of the record it touches. The server
 * validates `payload` per entity and takes the owner from the session, never from here.
 */
export const clientChangeSchema = z
  .object({
    id: z.uuid(),
    entity: z.enum(SYNC_ENTITIES),
    op: z.enum(["upsert", "delete"]),
    recordId: z.string().min(1).max(64),
    payload: z
      .record(z.string().max(64), z.unknown())
      .refine((value) => JSON.stringify(value).length <= MAX_PAYLOAD_BYTES, "payload too large"),
    clientUpdatedAt: z.iso.datetime({ offset: true }),
  })
  .strict();

export type ClientChange = z.infer<typeof clientChangeSchema>;

export const syncRequestSchema = z
  .object({ changes: z.array(clientChangeSchema).min(1).max(MAX_CHANGES_PER_BATCH) })
  .strict();

/** applied: saved. stale: a newer edit already won. rejected: invalid or not yours; never retried. */
export const CHANGE_RESULTS = ["applied", "stale", "rejected"] as const;
export type ChangeResult = (typeof CHANGE_RESULTS)[number];

export const syncResponseSchema = z
  .object({
    results: z.array(z.object({ id: z.uuid(), result: z.enum(CHANGE_RESULTS) }).strict()),
  })
  .strict();

export type SyncResponse = z.infer<typeof syncResponseSchema>;
