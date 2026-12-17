import { AiRefusedError } from "@/application/ai/ai-meter";
import { AiUnavailableError } from "@/application/ports/language-model";

export function refuse(status: number, error: string): Response {
  return Response.json({ error }, { status, headers: { "Cache-Control": "no-store" } });
}

export const mediaTypeOf = (request: Request) => request.headers.get("content-type")?.split(";")[0]?.trim().toLowerCase() ?? "";

/**
 * A page of another site cannot send these types here without a CORS permission, which is never given.
 * Browsers also say where the request comes from.
 */
export function isFromThisApp(request: Request, allowedTypes: readonly string[] = ["application/json"]): boolean {
  const site = request.headers.get("sec-fetch-site");
  return allowedTypes.includes(mediaTypeOf(request)) && (site === null || site === "same-origin");
}

/** The declared size can be missing or false, so the real one is checked while reading. Null when it is too big. */
export async function readBytes(request: Request, maxBytes: number): Promise<Uint8Array<ArrayBuffer> | null> {
  if (Number(request.headers.get("content-length")) > maxBytes) return null;
  const chunks: Uint8Array[] = [];
  let size = 0;
  const reader = request.body?.getReader();
  for (let read = await reader?.read(); read && !read.done; read = await reader?.read()) {
    size += read.value.byteLength;
    if (size > maxBytes) {
      await reader?.cancel();
      return null;
    }
    chunks.push(read.value);
  }
  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return bytes;
}

/** Undefined when it is not JSON, so no schema accepts it. */
export function parseJson(bytes: Uint8Array): unknown {
  try {
    return JSON.parse(new TextDecoder().decode(bytes));
  } catch {
    return undefined;
  }
}

/** Says why the AI did not answer, without details of the provider or of what the user wrote. */
export function answerToAiError(action: string, error: unknown): Response {
  if (error instanceof AiRefusedError) return refuse(429, error.reason);
  console.error(`${action}: failed`, error instanceof AiUnavailableError ? error.message : error instanceof Error ? error.name : "unknown");
  return refuse(503, "unavailable");
}
