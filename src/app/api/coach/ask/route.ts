import { answerToAiError, isFromThisApp, parseJson, readBytes, refuse } from "@/app/api/_shared/private-request";
import { getAccount } from "@/app/_auth/session";
import { ai, calendarOf, coachStore, profileOf } from "@/app/composition";
import { askCoach, coachRequestSchema, ConversationNotFoundError } from "@/application/coach/ask-coach";

const MAX_BODY_BYTES = 20_000;

/** A question to the coach. It reads the data of the user and only proposes: nothing goes to the calendar here. */
export async function POST(request: Request): Promise<Response> {
  if (!isFromThisApp(request)) return refuse(403, "forbidden");
  try {
    const user = await getAccount();
    if (!user) return refuse(401, "unauthorized");
    if (!ai) return refuse(503, "unavailable");

    const body = await readBytes(request, MAX_BODY_BYTES);
    if (!body) return refuse(413, "too_large");
    const input = coachRequestSchema.safeParse(parseJson(body));
    if (!input.success) return refuse(400, "invalid_request");

    const answer = await askCoach(input.data, {
      userId: user.id,
      model: ai.model,
      meter: ai.meter,
      calendar: calendarOf(user),
      profile: profileOf(user),
      store: coachStore,
    });
    return Response.json(answer, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (error instanceof ConversationNotFoundError) return refuse(404, "not_found");
    return answerToAiError("coach", error);
  }
}
