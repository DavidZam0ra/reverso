import type { RestDays, TimeAway } from "@/domain/calendar/calendar";
import type { DayView, SessionView } from "@/domain/calendar/calendar-days";
import type { LocalDate } from "@/domain/shared/local-date";
import { Button } from "@/ui/Button";
import { Icon } from "@/ui/Icon";
import { FAMILY_STYLE } from "@/ui/sport-family-styles";
import { formatLongDay, PERIOD_LABEL, REST_LABEL } from "../_training/format";
import { describeSession, StatusTag } from "./SessionSummary";
import type { SportBook } from "../_training/sports";

interface DayDetailProps {
  day: DayView;
  today: LocalDate;
  sports: SportBook;
  onOpenSession: (session: SessionView) => void;
  onOpenPeriod: (period: TimeAway) => void;
  onOpenRest: (rest: RestDays) => void;
  onRecord: () => void;
  onPlan: () => void;
  onAddPeriod: () => void;
  onAddRest: () => void;
}

const ROW_CLASS =
  "flex min-h-touch w-full items-center justify-between gap-md rounded-seg border border-border bg-surface-2 px-md py-sm text-left";

/** The sessions of the chosen day, in rows big enough to touch. */
export function DayDetail(props: DayDetailProps) {
  const { day, today, sports, onOpenSession, onOpenPeriod, onOpenRest, onRecord, onPlan, onAddPeriod, onAddRest } = props;
  const { date, sessions, periods, restDays } = day;
  const isFree = sessions.length + periods.length + restDays.length === 0;
  return (
    <section aria-labelledby="day-title" className="flex flex-col gap-md rounded-card border border-border bg-surface p-lg">
      <h2 id="day-title" className="text-title-sm first-letter:uppercase">
        {date === today ? `Hoy · ${formatLongDay(date)}` : formatLongDay(date)}
      </h2>
      {isFree ? <p className="text-text-muted">No hay nada este día.</p> : null}
      <ul className="flex flex-col gap-sm empty:hidden">
        {periods.map((period) => (
          <li key={period.id}>
            <button type="button" onClick={() => onOpenPeriod(period)} className={`${ROW_CLASS} travel-hatch`}>
              <span className="font-bold text-warn">{period.label ?? PERIOD_LABEL[period.kind]}</span>
              <Icon name="chevron-right" className="size-4" />
            </button>
          </li>
        ))}
        {restDays.map((rest) => (
          <li key={rest.id}>
            <button type="button" onClick={() => onOpenRest(rest)} className={ROW_CLASS}>
              <span>{REST_LABEL[rest.kind]}</span>
              <Icon name="chevron-right" className="size-4" />
            </button>
          </li>
        ))}
        {sessions.map((session) => {
          const { name, family } = sports.get(session.sportId);
          const { title, metrics } = describeSession(session, family);
          return (
            <li key={session.id}>
              <button type="button" onClick={() => onOpenSession(session)} className={ROW_CLASS}>
                <span className="flex min-w-0 flex-col">
                  <span className={`text-label-eyebrow uppercase ${FAMILY_STYLE[family].text}`}>{name}</span>
                  {title ? <span className="font-bold break-words">{title}</span> : null}
                  {metrics ? <span className="num text-mono-sm text-text-muted">{metrics}</span> : null}
                </span>
                <StatusTag session={session} />
              </button>
            </li>
          );
        })}
      </ul>
      <div className="flex flex-col gap-sm">
        {date <= today ? (
          <Button block onClick={onRecord}>
            <Icon name="check" className="size-5" />
            Registrar entreno
          </Button>
        ) : null}
        <Button block variant={date <= today ? "secondary" : "primary"} onClick={onPlan}>
          <Icon name="plus" className="size-5" />
          Planificar sesión
        </Button>
      </div>
      <div className="grid grid-cols-2 gap-sm">
        <Button variant="secondary" onClick={onAddPeriod}>
          Días fuera
        </Button>
        <Button variant="secondary" onClick={onAddRest}>
          Descanso
        </Button>
      </div>
    </section>
  );
}
