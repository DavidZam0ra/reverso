import { answerToAiError, isFromThisApp, mediaTypeOf, readBytes, refuse } from "@/app/api/_shared/private-request";
import { getAccount } from "@/app/_auth/session";
import { ai } from "@/app/composition";
import { AUDIO_TYPES } from "@/application/ports/transcriber";
import { MAX_AUDIO_BYTES } from "@/application/capture/limits";
import { transcribeNote } from "@/application/capture/transcribe-note";

/** Turns a voice note into text. The audio stays in memory only while it is read. */
export async function POST(request: Request): Promise<Response> {
  if (!isFromThisApp(request, AUDIO_TYPES)) return refuse(403, "forbidden");
  try {
    const user = await getAccount();
    if (!user) return refuse(401, "unauthorized");
    if (!ai) return refuse(503, "unavailable");

    const bytes = await readBytes(request, MAX_AUDIO_BYTES);
    if (!bytes) return refuse(413, "too_large");
    const type = AUDIO_TYPES.find((allowed) => allowed === mediaTypeOf(request));
    if (bytes.byteLength === 0 || !type) return refuse(400, "invalid_request");

    const recording = { audio: new Blob([bytes], { type }), type };
    const text = await transcribeNote(recording, { userId: user.id, transcriber: ai.transcriber, meter: ai.meter });
    return Response.json({ text }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return answerToAiError("transcribe", error);
  }
}
