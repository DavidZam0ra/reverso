import { useState } from "react";
import { stableId } from "@/client/offline/stable-id";
import { type Activity, emptyActivity } from "@/domain/activities/activity";
import { activityAsPlanned } from "@/domain/activities/plan-link";
import type { StrengthExercise } from "@/domain/activities/strength-exercise";
import type { CalendarData, PlannedSession } from "@/domain/calendar/calendar";
import type { SessionView } from "@/domain/calendar/calendar-days";
import type { LocalDate } from "@/domain/shared/local-date";
import { BottomSheet } from "@/ui/BottomSheet";
import type { ActivityBase } from "./activity-draft";
import { ActivityForm } from "./ActivityForm";
import { type Commit, removal, removeRecord, saveRecord, upsert } from "./calendar-commits";
import { FileImport } from "./FileImport";
import { formatShortDay } from "./format";
import { MoveForm } from "./MoveForm";
import { OutcomeForm } from "./OutcomeForm";
import { PeriodForm } from "./PeriodForm";
import { RestForm } from "./RestForm";
import { SessionCard } from "./SessionCard";
import { SessionForm } from "./SessionForm";
import type { SportBook } from "./sports";

/** What is open. Without an id, it adds something new to the chosen day. */
export type Sheet =
  | { kind: "session" | "session-move" | "session-outcome"; id: string }
  | { kind: "session-form" | "period" | "rest"; id: string | null }
  | { kind: "activity"; id: string | null; planId: string | null };

const TITLE: Record<Sheet["kind"], string> = {
  session: "Sesión",
  "session-move": "Mover sesión",
  "session-outcome": "¿Qué pasó?",
  "session-form": "Editar plan",
  activity: "Editar entreno",
  period: "Viaje o vacaciones",
  rest: "Descanso",
};

function titleOf(sheet: Sheet): string {
  if (sheet.kind === "session-form" && sheet.id === null) return "Planificar sesión";
  if (sheet.kind === "activity" && sheet.id === null) return "Registrar entreno";
  return TITLE[sheet.kind];
}

interface CalendarSheetProps {
  sheet: Sheet | null;
  accountId: string;
  data: CalendarData;
  sessions: readonly SessionView[];
  day: LocalDate;
  today: LocalDate;
  timeZone: string;
  sports: SportBook;
  exercises: readonly StrengthExercise[];
  onChange: (sheet: Sheet | null) => void;
  onCommit: (commit: Commit) => void;
}

const NOT_JUDGED = { outcomeOverride: null, outcomeReason: null, outcomeReasonCategory: null } as const;

/** The plan without its "missed", once it is done or has another day. Null when there is nothing to change. */
const withoutMissed = (plan: PlannedSession | null | undefined) =>
  plan?.outcomeOverride === "missed" ? { ...plan, ...NOT_JUDGED } : null;

export function CalendarSheet(props: CalendarSheetProps) {
  const { sheet, onChange } = props;
  return (
    <BottomSheet title={sheet ? titleOf(sheet) : ""} isOpen={sheet !== null} onClose={() => onChange(null)}>
      {sheet ? <SheetContent {...props} sheet={sheet} /> : null}
    </BottomSheet>
  );
}

function SheetContent({ sheet, ...props }: CalendarSheetProps & { sheet: Sheet }) {
  const { data, sessions, day, sports, onCommit } = props;
  const find = <T extends { readonly id: string }>(records: readonly T[]) => records.find(({ id }) => id === sheet.id) ?? null;

  if (sheet.kind === "activity") return <ActivitySheet {...props} sheet={sheet} />;
  if (sheet.kind === "period") {
    const period = find(data.periods);
    return (
      <PeriodForm
        period={period}
        day={day}
        onSave={(payload) => onCommit({ edits: [upsert("calendar_periods", period?.id ?? crypto.randomUUID(), payload)] })}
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
        onSave={(payload) => onCommit({ edits: [upsert("rest_rules", rest?.id ?? crypto.randomUUID(), payload)] })}
        onRemove={() => rest && onCommit(removal("rest_rules", rest, "Descanso borrado."))}
      />
    );
  }

  const planned = find(data.sessions);
  const session = find(sessions);
  if (sheet.kind === "session-form") {
    return (
      <SessionForm
        session={planned}
        day={day}
        sports={sports}
        onSave={(payload) =>
          onCommit({ edits: [upsert("planned_sessions", planned?.id ?? crypto.randomUUID(), payload)], day: payload.localDate })
        }
      />
    );
  }
  if (sheet.kind === "session") return session ? <SessionSheet {...props} session={session} /> : null;
  if (!planned) return null;
  if (sheet.kind === "session-move") {
    return (
      <MoveForm
        day={planned.localDate}
        onMove={(target) =>
          onCommit({
            edits: [saveRecord("planned_sessions", moved(planned, target))],
            undo: { message: `Movida al ${formatShortDay(target)}.`, edits: [saveRecord("planned_sessions", planned)] },
            day: target,
          })
        }
      />
    );
  }
  return (
    <OutcomeForm
      session={planned}
      isDone={(session?.activities.length ?? 0) > 0}
      onSave={(outcome) =>
        onCommit({
          edits: [saveRecord("planned_sessions", judged(planned, outcome))],
          undo: { message: "Guardado.", edits: [saveRecord("planned_sessions", planned)] },
        })
      }
    />
  );
}

const moved = (plan: PlannedSession, localDate: LocalDate): PlannedSession => ({ ...plan, ...withoutMissed(plan), localDate });
const judged = (plan: PlannedSession, outcome: Partial<PlannedSession>): PlannedSession => ({ ...plan, ...outcome });

type ContentProps = Omit<CalendarSheetProps, "sheet">;

function SessionSheet({ session, today, timeZone, sports, exercises, onChange, onCommit }: ContentProps & { session: SessionView }) {
  const { id } = session;

  function recordAsPlanned(plan: PlannedSession) {
    const activity = { id: crypto.randomUUID(), ...activityAsPlanned(plan, timeZone) };
    const cleared = withoutMissed(plan);
    onCommit({
      edits: [...(cleared ? [saveRecord("planned_sessions", cleared)] : []), saveRecord("activities", activity)],
      undo: {
        message: "Entreno registrado.",
        edits: [...(cleared ? [saveRecord("planned_sessions", plan)] : []), removeRecord("activities", activity)],
      },
    });
  }

  return (
    <SessionCard
      session={session}
      today={today}
      sports={sports}
      exercises={exercises}
      onDoneAsPlanned={recordAsPlanned}
      onRecord={(activity) => onChange({ kind: "activity", id: activity?.id ?? null, planId: session.planned?.id ?? null })}
      onOutcome={() => onChange({ kind: "session-outcome", id })}
      onEditPlan={() => onChange({ kind: "session-form", id })}
      onMovePlan={() => onChange({ kind: "session-move", id })}
      onRemovePlan={(plan) => onCommit(removal("planned_sessions", plan, "Sesión borrada."))}
      onRemoveActivity={(activity) => onCommit(removal("activities", activity, "Entreno borrado."))}
    />
  );
}

function withoutId({ id: _id, ...activity }: Activity): ActivityBase {
  return activity;
}

function ActivitySheet({ sheet, accountId, data, day, timeZone, sports, exercises, onCommit }: ContentProps & { sheet: Extract<Sheet, { kind: "activity" }> }) {
  const saved = data.activities.find(({ id }) => id === sheet.id);
  const plan = data.sessions.find(({ id }) => id === sheet.planId);
  const [imported, setImported] = useState<ActivityBase | null>(null);
  const fromScratch = () =>
    emptyActivity({ localDate: day, sportId: sports.mine[0]?.id ?? "", timezone: timeZone, source: "manual" });
  // A file knows better than the plan what was done; the plan still says which session it was.
  const ofPlan = plan ? activityAsPlanned(plan, timeZone) : fromScratch();
  const fromFile = imported && {
    ...imported,
    sportId: imported.sportId || ofPlan.sportId,
    plannedSessionId: ofPlan.plannedSessionId,
  };
  const form = (
    <ActivityForm
      // The form keeps its own draft, so a file starts another one.
      key={imported?.externalId ?? "typed"}
      base={saved ? withoutId(saved) : (fromFile ?? ofPlan)}
      id={saved?.id}
      data={data}
      sports={sports}
      exercises={exercises}
      onSave={async (payload, created) => {
        const cleared = withoutMissed(data.sessions.find(({ id }) => id === payload.plannedSessionId));
        const newId = payload.externalId ? await stableId(accountId, payload.externalId) : crypto.randomUUID();
        onCommit({
          edits: [
            ...created.map((exercise) => saveRecord("strength_exercises", exercise)),
            ...(cleared ? [saveRecord("planned_sessions", cleared)] : []),
            upsert("activities", saved?.id ?? newId, payload),
          ],
          day: payload.localDate,
        });
      }}
    />
  );
  return saved ? (
    form
  ) : (
    <div className="flex flex-col gap-lg">
      {imported ? null : <FileImport timeZone={timeZone} sports={sports} activities={data.activities} onRead={setImported} />}
      {form}
    </div>
  );
}
