import { getAccount } from "@/app/_auth/session";
import { changesOf, rateLimiter } from "@/app/composition";
import { applyClientChanges, SYNC_LIMIT } from "@/application/sync/apply-client-changes";
import { syncRequestSchema } from "@/application/sync/client-change";

/** A full batch at the size limit of each change. */
const MAX_BODY_CHARACTERS = 1_000_000;

function refuse(status: number, error: string): Response {
  return Response.json({ error }, { status });
}

/** A page of another site cannot send JSON here without a CORS permission, which is never given. */
function isFromThisApp(request: Request): boolean {
  const site = request.headers.get("sec-fetch-site");
  const isJson = request.headers.get("content-type")?.split(";")[0]?.trim() === "application/json";
  return isJson && (site === null || site === "same-origin");
}

/** Uploads what the device saved in its outbox. Answers for every change in the batch. */
export async function POST(request: Request): Promise<Response> {
  if (!isFromThisApp(request)) return refuse(403, "forbidden");
  if (Number(request.headers.get("content-length")) > MAX_BODY_CHARACTERS) return refuse(413, "too_large");
  try {
    const user = await getAccount();
    if (!user) return refuse(401, "unauthorized");
    if (!(await rateLimiter.allow(SYNC_LIMIT, user.id))) return refuse(429, "too_many_requests");

    const body = await request.text();
    if (body.length > MAX_BODY_CHARACTERS) return refuse(413, "too_large");
    const input = syncRequestSchema.safeParse(parseJson(body));
    if (!input.success) return refuse(400, "invalid_request");

    return Response.json(await applyClientChanges(changesOf(user), user.id, input.data.changes));
  } catch (error) {
    console.error("sync: batch failed", error instanceof Error ? error.name : "unknown");
    return refuse(503, "unavailable");
  }
}

function parseJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}
