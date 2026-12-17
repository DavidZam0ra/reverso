import { isFromThisApp, parseJson, readBytes, refuse } from "@/app/api/_shared/private-request";
import { getAccount } from "@/app/_auth/session";
import { changesOf, rateLimiter } from "@/app/composition";
import { applyClientChanges, SYNC_LIMIT } from "@/application/sync/apply-client-changes";
import { syncRequestSchema } from "@/application/sync/client-change";

/** A full batch at the size limit of each change, also with accents. */
const MAX_BODY_BYTES = 4_000_000;

/** Uploads what the device saved in its outbox. Answers for every change in the batch. */
export async function POST(request: Request): Promise<Response> {
  if (!isFromThisApp(request)) return refuse(403, "forbidden");
  try {
    const user = await getAccount();
    if (!user) return refuse(401, "unauthorized");
    if (!(await rateLimiter.allow(SYNC_LIMIT, user.id))) return refuse(429, "too_many_requests");

    const body = await readBytes(request, MAX_BODY_BYTES);
    if (!body) return refuse(413, "too_large");
    const input = syncRequestSchema.safeParse(parseJson(body));
    if (!input.success) return refuse(400, "invalid_request");

    return Response.json(await applyClientChanges(changesOf(user), user.id, input.data.changes));
  } catch (error) {
    console.error("sync: batch failed", error instanceof Error ? error.name : "unknown");
    return refuse(503, "unavailable");
  }
}
