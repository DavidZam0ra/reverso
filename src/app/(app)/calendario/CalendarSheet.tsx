import type { CalendarEdit } from "@/application/calendar/calendar-edits";
import type { RecordEntity } from "@/application/sync/record-payloads";
import type { CalendarData } from "@/domain/calendar/calendar";
import type { SessionView } from "@/domain/calendar/calendar-days";
import type { LocalDate } from "@/domain/shared/local-date";
import { BottomSheet } from "@/ui/BottomSheet";
import { formatShortDay } from "./format";
import { MoveForm } from "./MoveForm";
import { PeriodForm } from "./PeriodForm";
import { RestForm } from "./RestForm";
import { SessionCard } from "./SessionCard";
import { SessionForm } from "./SessionForm";
import type { SportBook } from "./sports";

/** What is open. Without an id, it adds something new to the chosen day. */
export type Sheet =
  | { kind: "session" | "session-move"; id: string }
  | { kind: "session-form" | "period" | "rest"; id: string | null };

/** An edit, with how to undo it when it can surprise the user. */
export interface Commit {
  readonly edit: CalendarEdit;
  readonly undo?: { readonly message: string; readonly edit: CalendarEdit };
  /** The day to show after it, when it is another one. */
  readonly day?: LocalDate;
}

const TITLE: Record<Sheet["kind"], string> = {
  session: "Sesión",
  "session-move": "Mover sesión",
  "session-form": "Editar sesión",
  period: "Viaje o vacaciones",
  rest: "Descanso",
};

interface CalendarSheetProps {
  sheet: Sheet | null;
  data: CalendarData;
  sessions: readonly SessionView[];
  day: LocalDate;
  sports: SportBook;
  onChange: (sheet: Sheet | null) => void;
  onCommit: (commit: Commit) => void;
}

interface SavedRecord {
  readonly id: string;
}

const upsert = (entity: RecordEntity, recordId: string | undefined, payload: object): CalendarEdit => ({
  entity,
  op: "upsert",
  recordId: recordId ?? crypto.randomUUID(),
  payload: { ...payload },
});

/** Saves the record exactly as it was. */
function restore(entity: RecordEntity, { id, ...payload }: SavedRecord): CalendarEdit {
  return upsert(entity, id, payload);
}

function removal(entity: RecordEntity, record: SavedRecord, message: string): Commit {
  return { edit: { entity, op: "delete", recordId: record.id, payload: {} }, undo: { message, edit: restore(entity, record) } };
}

export function CalendarSheet(props: CalendarSheetProps) {
  const { sheet, onChange } = props;
  const title = sheet?.kind === "session-form" && sheet.id === null ? "Planificar sesión" : sheet ? TITLE[sheet.kind] : "";
  return (
    <BottomSheet title={title} isOpen={sheet !== null} onClose={() => onChange(null)}>
      {sheet ? <SheetContent {...props} sheet={sheet} /> : null}
    </BottomSheet>
  );
}

function SheetContent({ sheet, data, sessions, day, sports, onChange, onCommit }: CalendarSheetProps & { sheet: Sheet }) {
  const find = <T extends SavedRecord>(records: readonly T[]) => records.find(({ id }) => id === sheet.id) ?? null;

  if (sheet.kind === "period") {
    const period = find(data.periods);
    return (
      <PeriodForm
        period={period}
        day={day}
        onSave={(payload) => onCommit({ edit: upsert("calendar_periods", period?.id, payload) })}
        onRemove={() => period && onCommit(removal("calendar_periods", period, "Periodo borrado."))}
      />
    );
  }
  if (sheet.kind === "rest") {
    const rest = find(data.restDays);
    return (
      <RestForm
        rest={rest}
        day={day}
        onSave={(payload) => onCommit({ edit: upsert("rest_rules", rest?.id, payload) })}
        onRemove={() => rest && onCommit(removal("rest_rules", rest, "Descanso borrado."))}
      />
    );
  }

  const planned = find(data.sessions);
  if (sheet.kind === "session-form") {
    return (
      <SessionForm
        session={planned}
        day={day}
        sports={sports}
        onSave={(payload) => onCommit({ edit: upsert("planned_sessions", planned?.id, payload), day: payload.localDate })}
      />
    );
  }
  if (sheet.kind === "session-move") {
    return planned ? (
      <MoveForm
        day={planned.localDate}
        onMove={(target) =>
          onCommit({
            edit: restore("planned_sessions", { ...planned, localDate: target } as SavedRecord),
            undo: { message: `Movida al ${formatShortDay(target)}.`, edit: restore("planned_sessions", planned) },
            day: target,
          })
        }
      />
    ) : null;
  }
  const session = find(sessions);
  return session ? (
    <SessionCard
      session={session}
      sports={sports}
      onEdit={() => onChange({ kind: "session-form", id: session.id })}
      onMove={() => onChange({ kind: "session-move", id: session.id })}
      onRemove={() => planned && onCommit(removal("planned_sessions", planned, "Sesión borrada."))}
    />
  ) : null;
}
