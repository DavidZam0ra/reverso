import type { z } from "zod";
import { AiUnavailableError } from "@/application/ports/language-model";

const DEFAULT_URL = "https://api.groq.com/openai/v1";
const MAX_ATTEMPTS = 2;
const RETRY_DELAY_MS = 700;

interface GroqRequest {
  readonly path: string;
  /** A function, because a retry needs a new body. */
  readonly body: () => BodyInit;
  readonly headers?: Readonly<Record<string, string>>;
  readonly timeoutMs: number;
}

/** Busy, down, or the model wrote a call that does not fit its schema: asking again usually works. */
const canRetry = (status: number, body: string) => status === 429 || status >= 500 || (status === 400 && body.includes("tool_use_failed"));

/** Calls the API of Groq, compatible with the one of OpenAI. Server-only. */
export class GroqClient {
  constructor(
    private readonly apiKey: string,
    private readonly url: string = DEFAULT_URL,
  ) {}

  async post<T>({ path, body, headers, timeoutMs }: GroqRequest, schema: z.ZodType<T>): Promise<T> {
    for (let attempt = 1; ; attempt += 1) {
      const response = await fetch(`${this.url}${path}`, {
        method: "POST",
        headers: { authorization: `Bearer ${this.apiKey}`, ...headers },
        body: body(),
        cache: "no-store",
        signal: AbortSignal.timeout(timeoutMs),
      }).catch((error: unknown) => {
        throw new AiUnavailableError(`Groq did not answer ${path}: ${error instanceof Error ? error.name : "unknown"}`);
      });
      if (response.ok) {
        const answer = schema.safeParse(await response.json().catch(() => null));
        if (!answer.success) throw new AiUnavailableError(`Groq sent an unexpected answer to ${path}`);
        return answer.data;
      }
      // Only to decide: the text can quote what the user wrote, so it is not logged.
      const problem = await response.text().catch(() => "");
      if (attempt >= MAX_ATTEMPTS || !canRetry(response.status, problem)) {
        throw new AiUnavailableError(`Groq answered ${response.status} to ${path}`);
      }
      await new Promise((resolve) => setTimeout(resolve, RETRY_DELAY_MS));
    }
  }
}
