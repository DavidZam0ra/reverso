import type { AiMeter } from "@/application/ai/ai-meter";
import type { RateLimit } from "@/application/ports/rate-limiter";
import type { Recording, Transcriber } from "@/application/ports/transcriber";
import { MAX_AUDIO_SECONDS, MAX_CAPTURE_LENGTH } from "./limits";

export const TRANSCRIBE_LIMIT: RateLimit = { action: "ai-transcribe", maxHits: 40, windowSeconds: 60 * 60 };

/** The text of a voice note. The audio is forgotten as soon as it is read. */
export async function transcribeNote(
  recording: Recording,
  { userId, transcriber, meter }: { userId: string; transcriber: Transcriber; meter: AiMeter },
): Promise<string> {
  const expected = { audioSeconds: MAX_AUDIO_SECONDS };
  const call = { userId, feature: "transcribe", provider: transcriber.provider, model: transcriber.model } as const;
  return meter.run(call, TRANSCRIBE_LIMIT, { ...expected, costUsd: transcriber.costUsd(expected) }, async (counter) => {
    const { text, audioSeconds } = await transcriber.transcribe(recording);
    counter.add({ audioSeconds, costUsd: transcriber.costUsd({ audioSeconds }) });
    return text.slice(0, MAX_CAPTURE_LENGTH);
  });
}
