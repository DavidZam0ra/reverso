import { z } from "zod";
import type { AudioType, Recording, Transcriber, Transcript } from "@/application/ports/transcriber";
import type { GroqClient } from "./groq-client";

const TIMEOUT_MS = 30_000;
const USD_PER_HOUR = 0.04;
/** Shorter notes are charged as this. */
const MIN_BILLED_SECONDS = 10;

/** The service looks at the extension to know the format. */
const EXTENSION: Record<AudioType, string> = {
  "audio/webm": "webm",
  "audio/mp4": "m4a",
  "audio/mpeg": "mp3",
  "audio/ogg": "ogg",
  "audio/wav": "wav",
  "audio/aac": "m4a",
};

/** Shows the model how these words are written. */
const VOCABULARY =
  "Entreno: 5×1000 a 4:49, rodaje, fartlek, tirada larga, 8×100 con palas, aletas, tubo y pull buoy, desnivel, " +
  "sentadilla 4×8 a 60 kg, press de banca, dominadas, sparring, saco, pádel, RPE 7.";

const answerSchema = z.object({ text: z.string(), duration: z.number().nonnegative() });

export class GroqTranscriber implements Transcriber {
  readonly provider = "groq";
  readonly model = "whisper-large-v3-turbo";

  constructor(private readonly client: GroqClient) {}

  costUsd({ audioSeconds }: { readonly audioSeconds: number }): number {
    return (Math.max(audioSeconds, MIN_BILLED_SECONDS) * USD_PER_HOUR) / 3600;
  }

  async transcribe({ audio, type }: Recording): Promise<Transcript> {
    const body = () => {
      const form = new FormData();
      form.set("file", audio, `nota.${EXTENSION[type]}`);
      form.set("model", this.model);
      form.set("language", "es");
      form.set("prompt", VOCABULARY);
      form.set("response_format", "verbose_json");
      form.set("temperature", "0");
      return form;
    };
    const { text, duration } = await this.client.post({ path: "/audio/transcriptions", body, timeoutMs: TIMEOUT_MS }, answerSchema);
    return { text: text.trim(), audioSeconds: duration };
  }
}
