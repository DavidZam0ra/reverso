import type { Activity } from "@/domain/activities/activity";
import type { StrengthExercise } from "@/domain/activities/strength-exercise";
import type { PlannedSession } from "@/domain/calendar/calendar";
import type { SessionView } from "@/domain/calendar/calendar-days";
import type { LocalDate } from "@/domain/shared/local-date";
import type { SportFamily } from "@/domain/sports/sport-family";
import { Button } from "@/ui/Button";
import { FAMILY_STYLE } from "@/ui/sport-family-styles";
import { ActivityDetail } from "./ActivityDetail";
import { describeBlock, formatLongDay, REASON_LABEL } from "../_training/format";
import { describePlan, describeSession, StatusTag } from "./SessionSummary";
import type { SportBook } from "../_training/sports";

interface PlanActionsProps {
  onOutcome: () => void;
  onEditPlan: () => void;
  onMovePlan: () => void;
  onRemovePlan: (plan: PlannedSession) => void;
}

interface SessionCardProps extends PlanActionsProps {
  session: SessionView;
  today: LocalDate;
  sports: SportBook;
  exercises: readonly StrengthExercise[];
  /** Everything loaded, to compare with the last time. */
  allActivities: readonly Activity[];
  onDoneAsPlanned: (plan: PlannedSession) => void;
  /** Without an activity, it records a new one for this plan. */
  onRecord: (activity?: Activity) => void;
  onRemoveActivity: (activity: Activity) => void;
}

/** One session: what was planned, what was done and what can be done with it. */
export function SessionCard(props: SessionCardProps) {
  const { session, today, sports, exercises, allActivities, onDoneAsPlanned, onRecord, onOutcome, onRemoveActivity } = props;
  const { planned, activities } = session;
  const sport = sports.get(session.sportId);
  const { title } = describeSession(session, sport.family);
  const isDone = activities.length > 0;
  const day = planned?.localDate ?? activities[0]?.localDate;

  return (
    <div className="flex flex-col gap-lg">
      <div className="flex items-start justify-between gap-md">
        <div className="min-w-0">
          <p className={`text-label-eyebrow uppercase ${FAMILY_STYLE[sport.family].text}`}>{sport.name}</p>
          {title ? <p className="text-title-sm break-words">{title}</p> : null}
          {day ? <p className="text-body-sm text-text-muted first-letter:uppercase">{formatLongDay(day)}</p> : null}
        </div>
        <StatusTag session={session} />
      </div>
      {planned ? <PlanDetail plan={planned} family={sport.family} /> : null}
      {activities.map((activity) => (
        <ActivityDetail key={activity.id} activity={activity} plan={planned} sport={sports.get(activity.sportId)} exercises={exercises} activities={allActivities}>
          <div className="grid grid-cols-2 gap-sm">
            <Button onClick={() => onRecord(activity)}>Editar lo hecho</Button>
            <Button variant="danger" onClick={() => onRemoveActivity(activity)}>
              Borrar lo hecho
            </Button>
          </div>
        </ActivityDetail>
      ))}
      {planned && !isDone ? (
        <div className="flex flex-col gap-sm">
          {planned.localDate <= today ? (
            <Button block onClick={() => onDoneAsPlanned(planned)}>
              Hecha como estaba
            </Button>
          ) : null}
          <div className="grid grid-cols-2 gap-sm">
            <Button variant="secondary" onClick={() => onRecord()}>
              Contar cómo fue
            </Button>
            <Button variant="secondary" onClick={onOutcome}>
              No la hice
            </Button>
          </div>
        </div>
      ) : null}
      {planned ? <PlanActions {...props} plan={planned} isDone={isDone} /> : null}
    </div>
  );
}

function PlanDetail({ plan, family }: { plan: PlannedSession; family: SportFamily }) {
  const metrics = describePlan(plan, family);
  const category = plan.outcomeReasonCategory && REASON_LABEL[plan.outcomeReasonCategory];
  const reason = [category, plan.outcomeReason].filter(Boolean).join(" · ");
  if (!metrics && plan.blocks.length === 0 && !plan.notes && !reason) return null;
  return (
    <section aria-label="Plan" className="flex flex-col gap-xs rounded-seg border border-dashed border-border-strong p-md">
      <p className="text-label-sm text-text-muted">Plan</p>
      {metrics ? <p className="num text-mono-md">{metrics}</p> : null}
      {plan.blocks.length > 0 ? (
        <ul aria-label="Series" className="num flex flex-col gap-xs text-mono-sm">
          {plan.blocks.map((block, index) => (
            <li key={index}>{describeBlock(block, family)}</li>
          ))}
        </ul>
      ) : null}
      {plan.notes ? <p className="break-words whitespace-pre-line text-text-muted">{plan.notes}</p> : null}
      {reason ? <p className="break-words">Motivo: {reason}</p> : null}
    </section>
  );
}

function PlanActions({
  plan,
  isDone,
  onOutcome,
  onEditPlan,
  onMovePlan,
  onRemovePlan,
}: PlanActionsProps & { plan: PlannedSession; isDone: boolean }) {
  return (
    <div className="grid grid-cols-2 gap-sm border-t border-border pt-lg">
      <Button variant="secondary" onClick={onEditPlan}>
        Editar plan
      </Button>
      <Button variant="secondary" onClick={onMovePlan}>
        Mover
      </Button>
      {isDone ? (
        <Button variant="secondary" onClick={onOutcome}>
          Cambiar estado
        </Button>
      ) : null}
      <Button variant="danger" onClick={() => onRemovePlan(plan)}>
        Borrar plan
      </Button>
    </div>
  );
}
