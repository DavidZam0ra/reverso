import { z } from "zod";
import { isFromThisApp, parseJson, readBytes, refuse } from "@/app/api/_shared/private-request";
import { getAccount } from "@/app/_auth/session";
import { coachArchiveOf } from "@/app/composition";
import { SUGGESTION_ANSWERS } from "@/application/ports/coach-archive";

const MAX_BODY_BYTES = 1_000;
const answerSchema = z.object({ id: z.uuid(), answer: z.enum(SUGGESTION_ANSWERS) }).strict();

/** The answer of the user to a proposal. An accepted one is in the calendar already, with the same id. */
export async function PATCH(request: Request): Promise<Response> {
  if (!isFromThisApp(request)) return refuse(403, "forbidden");
  try {
    const user = await getAccount();
    if (!user) return refuse(401, "unauthorized");
    const body = await readBytes(request, MAX_BODY_BYTES);
    if (!body) return refuse(413, "too_large");
    const input = answerSchema.safeParse(parseJson(body));
    if (!input.success) return refuse(400, "invalid_request");
    const isSaved = await coachArchiveOf(user).answer(input.data.id, input.data.answer);
    return isSaved ? new Response(null, { status: 204 }) : refuse(404, "not_found");
  } catch (error) {
    console.error("coach: answer failed", error instanceof Error ? error.name : "unknown");
    return refuse(503, "unavailable");
  }
}
