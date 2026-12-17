import type { AiProvider } from "./language-model";

export const AUDIO_TYPES = ["audio/webm", "audio/mp4", "audio/mpeg", "audio/ogg", "audio/wav", "audio/aac"] as const;
export type AudioType = (typeof AUDIO_TYPES)[number];

export interface Recording {
  readonly audio: Blob;
  readonly type: AudioType;
}

export interface Transcript {
  readonly text: string;
  readonly audioSeconds: number;
}

/** Turns a voice note into text. The audio is never stored. */
export interface Transcriber extends AiProvider<{ readonly audioSeconds: number }> {
  transcribe(recording: Recording): Promise<Transcript>;
}
