import { useEffect, useRef, useState, type FormEvent } from "react";
import { MAX_CAPTURE_LENGTH } from "@/application/capture/limits";
import { CaptureError, type CaptureProblem, readNote, type ReadNote } from "@/client/capture/read-note";
import { type RecordedAudio, useRecorder } from "@/client/capture/useRecorder";
import { type CaptureNote, listCaptureNotes, removeCaptureNote, saveCaptureNote } from "@/client/offline/capture-notes";
import type { StrengthExercise } from "@/domain/activities/strength-exercise";
import type { CalendarData } from "@/domain/calendar/calendar";
import { formatDuration } from "@/domain/metrics/duration";
import type { LocalDate } from "@/domain/shared/local-date";
import { Button } from "@/ui/Button";
import { Icon } from "@/ui/Icon";
import { Skeleton } from "@/ui/states";
import { TextArea } from "@/ui/TextArea";
import type { Commit } from "./calendar-commits";
import { CaptureReview } from "./CaptureReview";
import { formatShortDay } from "../_training/format";
import type { SportBook } from "../_training/sports";

const PROBLEM_TEXT: Record<CaptureProblem, string> = {
  offline: "Sin conexión. La nota está guardada en este móvil: ábrela cuando vuelva y la leeré.",
  quota: "Has llegado al límite de notas de este mes. Puedes apuntar el entreno a mano, que no gasta nada.",
  budget: "Las notas están en pausa hasta el mes que viene. Puedes apuntar el entreno a mano.",
  too_many_requests: "Has enviado muchas notas seguidas. Prueba otra vez dentro de un rato.",
  signed_out: "Tu sesión ha caducado. Vuelve a entrar: la nota está guardada en este móvil.",
  unavailable: "No he podido leer la nota. Está guardada: prueba otra vez o apunta el entreno a mano.",
};

interface CaptureSheetProps {
  accountId: string;
  today: LocalDate;
  timeZone: string;
  data: CalendarData;
  sports: SportBook;
  exercises: readonly StrengthExercise[];
  startsRecording: boolean;
  onCommit: (commit: Commit) => void;
  onTypeByHand: () => void;
}

/** Tell the workout by voice or text, check what was understood and save it. */
export function CaptureSheet(props: CaptureSheetProps) {
  const { accountId, today, startsRecording, onCommit, onTypeByHand } = props;
  const [text, setText] = useState("");
  const [notes, setNotes] = useState<readonly CaptureNote[]>([]);
  const [read, setRead] = useState<ReadNote | null>(null);
  const [isReading, setIsReading] = useState(false);
  const [problem, setProblem] = useState<CaptureProblem | null>(null);
  const recorder = useRecorder((audio: RecordedAudio) => void add({ isVoice: true, audio, text: null }));

  useEffect(() => {
    void listCaptureNotes(accountId).then(setNotes, () => undefined);
  }, [accountId]);

  const { start } = recorder;
  const hasStarted = useRef(false);
  useEffect(() => {
    if (!startsRecording || hasStarted.current) return;
    hasStarted.current = true;
    void start();
  }, [startsRecording, start]);

  const refresh = () => listCaptureNotes(accountId).then(setNotes, () => undefined);

  async function open(note: CaptureNote) {
    setIsReading(true);
    setProblem(null);
    try {
      setRead(await readNote(note));
    } catch (error) {
      setProblem(error instanceof CaptureError ? error.problem : "unavailable");
    }
    await refresh();
    setIsReading(false);
  }

  /** Kept on the device before anything else, so a voice note is never lost. */
  async function add(content: Pick<CaptureNote, "isVoice" | "audio" | "text">) {
    const note = { id: crypto.randomUUID(), accountId, createdAt: new Date().toISOString(), today, sessions: null, ...content };
    // Private browsing can block IndexedDB; the note can be read anyway.
    await saveCaptureNote(note).catch(() => undefined);
    setText("");
    await open(note);
  }

  async function discard(note: CaptureNote) {
    await removeCaptureNote(note.id).catch(() => undefined);
    setRead(null);
    setProblem(null);
    await refresh();
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (text.trim()) void add({ isVoice: false, audio: null, text: text.trim() });
  }

  if (isReading) return <Skeleton label="Leyendo tu nota…" rows={2} />;
  if (read) {
    return (
      <CaptureReview
        {...props}
        note={read}
        onSave={(commit) => {
          void removeCaptureNote(read.id).catch(() => undefined);
          onCommit(commit);
        }}
        onDiscard={() => void discard(read)}
        onRewrite={() => {
          setText(read.text);
          void discard(read);
        }}
      />
    );
  }
  if (recorder.status === "recording" || recorder.status === "starting") {
    const isStarting = recorder.status === "starting";
    return (
      <div className="flex flex-col items-center gap-lg py-lg">
        <p role="status" className="flex items-center gap-sm">
          <span aria-hidden="true" className="size-3 animate-pulse rounded-pill bg-changed" />
          {isStarting ? "Preparando el micrófono…" : "Grabando. Cuéntalo como lo apuntarías."}
        </p>
        <p className="num text-mono-xl">{formatDuration(recorder.seconds)}</p>
        <Button block disabled={isStarting} onClick={recorder.stop}>
          <Icon name="stop" className="size-5" />
          Terminar
        </Button>
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-lg">
      <p role="alert" className="text-danger empty:hidden">
        {problem ? PROBLEM_TEXT[problem] : null}
        {recorder.status === "blocked" ? "No tengo permiso para usar el micrófono. Puedes escribirlo." : null}
        {recorder.status === "unsupported" ? "Este navegador no deja grabar. Puedes escribirlo." : null}
      </p>
      {notes.length > 0 ? <PendingNotes notes={notes} onOpen={(note) => void open(note)} onDiscard={(note) => void discard(note)} /> : null}
      <form onSubmit={submit} className="flex flex-col gap-md">
        <TextArea
          label="Escríbelo como en tu cuaderno"
          name="capture"
          rows={4}
          maxLength={MAX_CAPTURE_LENGTH}
          placeholder="5×1000 a ritmo de 10K: 4'49, 4'45, 4'45, 4'41, 4'51"
          value={text}
          onChange={(event) => setText(event.target.value)}
        />
        <Button type="submit" block disabled={text.trim() === ""}>
          Leer mi nota
        </Button>
      </form>
      <div className="grid grid-cols-2 gap-sm">
        <Button variant="secondary" onClick={() => void start()}>
          <Icon name="mic" className="size-5" />
          Grabar
        </Button>
        <Button variant="secondary" onClick={onTypeByHand}>
          Rellenar a mano
        </Button>
      </div>
    </div>
  );
}

interface PendingNotesProps {
  notes: readonly CaptureNote[];
  onOpen: (note: CaptureNote) => void;
  onDiscard: (note: CaptureNote) => void;
}

function PendingNotes({ notes, onOpen, onDiscard }: PendingNotesProps) {
  return (
    <ul aria-label="Notas por revisar" className="flex flex-col gap-sm">
      {notes.map((note) => (
        <li key={note.id} className="flex items-center gap-sm">
          <button
            type="button"
            onClick={() => onOpen(note)}
            className="flex min-h-touch min-w-0 flex-1 flex-col justify-center rounded-seg border border-border-strong bg-surface-2 px-md py-sm text-left"
          >
            <span className="w-full truncate font-bold">{note.text ?? "Nota de voz"}</span>
            <span className="text-body-sm text-text-muted">{formatShortDay(note.today)} · por revisar</span>
          </button>
          <Button variant="secondary" aria-label="Borrar nota" onClick={() => onDiscard(note)}>
            <Icon name="close" className="size-4" />
          </Button>
        </li>
      ))}
    </ul>
  );
}
