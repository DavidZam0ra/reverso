import type { CapturedSession } from "@/application/capture/captured-session";
import type { AudioType } from "@/application/ports/transcriber";
import type { LocalDate } from "@/domain/shared/local-date";
import { DeviceStore } from "./device-store";

const CHANGED_EVENT = "reverso:captures-changed";
const notes = new DeviceStore({ name: "reverso-captures", version: 1, keyPath: "id" });

/**
 * A note on its way to the calendar. It stays on the device until its workouts are saved or the user
 * discards it, with each step done so far: nothing is sent, or paid, twice.
 */
export interface CaptureNote {
  readonly id: string;
  readonly accountId: string;
  readonly createdAt: string;
  /** The day it was told: "today" is this one, even if it is read tomorrow. */
  readonly today: LocalDate;
  readonly isVoice: boolean;
  /** Only until it is turned into text. */
  readonly audio: { readonly bytes: ArrayBuffer; readonly type: AudioType } | null;
  readonly text: string | null;
  readonly sessions: readonly CapturedSession[] | null;
}

const announce = () => globalThis.dispatchEvent?.(new Event(CHANGED_EVENT));

export function onCaptureNotesChange(listener: () => void): () => void {
  window.addEventListener(CHANGED_EVENT, listener);
  return () => window.removeEventListener(CHANGED_EVENT, listener);
}

/** Newest first. */
export async function listCaptureNotes(accountId: string, factory?: IDBFactory): Promise<CaptureNote[]> {
  let saved: CaptureNote[] = [];
  await notes.run("readonly", (store) => {
    const request = store.getAll() as IDBRequest<CaptureNote[]>;
    request.onsuccess = () => (saved = request.result);
  }, factory);
  return saved
    .filter((note) => note.accountId === accountId)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function saveCaptureNote(note: CaptureNote, factory?: IDBFactory): Promise<void> {
  await notes.run("readwrite", (store) => store.put(note), factory);
  announce();
}

export async function removeCaptureNote(id: string, factory?: IDBFactory): Promise<void> {
  await notes.run("readwrite", (store) => store.delete(id), factory);
  announce();
}

export async function clearCaptureNotes(factory?: IDBFactory): Promise<void> {
  await notes.run("readwrite", (store) => store.clear(), factory);
  announce();
}
