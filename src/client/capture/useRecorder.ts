import { useEffect, useRef, useState } from "react";
import { MAX_AUDIO_SECONDS } from "@/application/capture/limits";
import type { AudioType } from "@/application/ports/transcriber";

/** Safari records mp4; the rest, webm. */
const FORMATS = ["audio/webm", "audio/mp4"] as const satisfies readonly AudioType[];
const BITS_PER_SECOND = 32_000;

export interface RecordedAudio {
  readonly bytes: ArrayBuffer;
  readonly type: AudioType;
}

type RecorderStatus = "idle" | "starting" | "recording" | "blocked" | "unsupported";

/** Records a voice note. It stops by itself at the limit, and lets go of the microphone when it is closed. */
export function useRecorder(onRecorded: (audio: RecordedAudio) => void) {
  const [status, setStatus] = useState<RecorderStatus>("idle");
  const [seconds, setSeconds] = useState(0);
  const recorder = useRef<MediaRecorder | null>(null);
  const isClosed = useRef(false);

  useEffect(() => {
    isClosed.current = false;
    return () => {
      isClosed.current = true;
      recorder.current?.stop();
    };
  }, []);

  useEffect(() => {
    if (status !== "recording") return;
    const startedAt = Date.now();
    const timer = setInterval(() => {
      const elapsed = Math.floor((Date.now() - startedAt) / 1000);
      setSeconds(elapsed);
      if (elapsed >= MAX_AUDIO_SECONDS) recorder.current?.stop();
    }, 250);
    return () => clearInterval(timer);
  }, [status]);

  async function start() {
    const type = typeof MediaRecorder === "undefined" ? undefined : FORMATS.find((format) => MediaRecorder.isTypeSupported(format));
    if (!type || !navigator.mediaDevices) return setStatus("unsupported");
    setStatus("starting");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const release = () => stream.getTracks().forEach((track) => track.stop());
      if (isClosed.current) return release();
      const chunks: Blob[] = [];
      const current = new MediaRecorder(stream, { mimeType: type, audioBitsPerSecond: BITS_PER_SECOND });
      current.ondataavailable = ({ data }) => chunks.push(data);
      current.onstop = () => {
        release();
        recorder.current = null;
        if (isClosed.current) return;
        setStatus("idle");
        void new Blob(chunks).arrayBuffer().then((bytes) => onRecorded({ bytes, type }));
      };
      recorder.current = current;
      current.start();
      setSeconds(0);
      setStatus("recording");
    } catch {
      setStatus("blocked");
    }
  }

  return { status, seconds, start, stop: () => recorder.current?.stop() };
}
