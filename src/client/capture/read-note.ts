import type { CapturedSession } from "@/application/capture/captured-session";
import { type CaptureNote, saveCaptureNote } from "@/client/offline/capture-notes";

const PROBLEMS = ["offline", "quota", "budget", "too_many_requests", "signed_out", "unavailable"] as const;
export type CaptureProblem = (typeof PROBLEMS)[number];

export class CaptureError extends Error {
  override readonly name = "CaptureError";
  constructor(readonly problem: CaptureProblem) {
    super(problem);
  }
}

async function post<T>(path: string, body: BodyInit, contentType: string): Promise<T> {
  const response = await fetch(path, { method: "POST", body, headers: { "content-type": contentType } }).catch(() => {
    throw new CaptureError("offline");
  });
  if (response.ok) return (await response.json()) as T;
  if (response.status === 401) throw new CaptureError("signed_out");
  const { error } = (await response.json().catch(() => ({}))) as { error?: string };
  throw new CaptureError(PROBLEMS.find((problem) => problem === error) ?? "unavailable");
}

export interface ReadNote extends CaptureNote {
  readonly text: string;
  readonly sessions: readonly CapturedSession[];
}

/** Does the steps the note still needs and keeps each one, so a retry goes on from there. */
export async function readNote(note: CaptureNote): Promise<ReadNote> {
  let current = note;
  if (current.text === null && current.audio) {
    const { bytes, type } = current.audio;
    const { text } = await post<{ text: string }>("/api/capture/transcribe", bytes, type);
    current = { ...current, text, audio: null };
    await saveCaptureNote(current);
  }
  if (!current.text) return { ...current, text: "", sessions: [] };
  if (!current.sessions) {
    const body = JSON.stringify({ text: current.text, today: current.today });
    const { sessions } = await post<{ sessions: CapturedSession[] }>("/api/capture/parse", body, "application/json");
    current = { ...current, sessions };
    await saveCaptureNote(current);
  }
  return { ...current, text: current.text ?? "", sessions: current.sessions ?? [] };
}
