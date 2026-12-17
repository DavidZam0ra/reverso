import { answerToAiError, isFromThisApp, parseJson, readBytes, refuse } from "@/app/api/_shared/private-request";
import { getAccount } from "@/app/_auth/session";
import { ai, calendarOf, profileOf } from "@/app/composition";
import { captureRequestSchema, parseCapture } from "@/application/capture/parse-capture";

const MAX_BODY_BYTES = 50_000;

/** Turns a note into sessions for the user to check. Nothing is saved. */
export async function POST(request: Request): Promise<Response> {
  if (!isFromThisApp(request)) return refuse(403, "forbidden");
  try {
    const user = await getAccount();
    if (!user) return refuse(401, "unauthorized");
    if (!ai) return refuse(503, "unavailable");

    const body = await readBytes(request, MAX_BODY_BYTES);
    if (!body) return refuse(413, "too_large");
    const input = captureRequestSchema.safeParse(parseJson(body));
    if (!input.success) return refuse(400, "invalid_request");

    const sessions = await parseCapture(input.data, {
      userId: user.id,
      model: ai.model,
      meter: ai.meter,
      calendar: calendarOf(user),
      profile: profileOf(user),
    });
    return Response.json({ sessions }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return answerToAiError("capture", error);
  }
}
