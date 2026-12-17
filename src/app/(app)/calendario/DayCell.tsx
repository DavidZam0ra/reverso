import type { DayView } from "@/domain/calendar/calendar-days";
import { Chip } from "@/ui/Chip";
import { formatLongDay, PERIOD_LABEL, REST_LABEL, REST_SHORT_LABEL, STATUS_LABEL, STATUS_VARIANT } from "../_training/format";
import type { SportBook } from "../_training/sports";

const MAX_CHIPS = 2;

interface DayCellProps {
  day: DayView;
  sports: SportBook;
  isToday: boolean;
  isSelected: boolean;
  /** A day of the previous or next month that completes the week. */
  isOutside: boolean;
  onSelect: () => void;
}

/** What a screen reader says of the day: the chips are too small to be explored one by one. */
function describe({ date, sessions, periods, restDays }: DayView, sports: SportBook, isToday: boolean): string {
  const parts = [
    ...periods.map(({ kind, label }) => label ?? PERIOD_LABEL[kind]),
    ...restDays.map(({ kind }) => REST_LABEL[kind]),
    ...sessions.map(({ sportId, status }) => `${sports.get(sportId).name}, ${STATUS_LABEL[status].toLowerCase()}`),
  ];
  return `${formatLongDay(date)}${isToday ? ", hoy" : ""}: ${parts.join("; ") || "sin sesiones"}`;
}

export function DayCell({ day, sports, isToday, isSelected, isOutside, onSelect }: DayCellProps) {
  const { date, sessions, periods, restDays } = day;
  const period = periods[0];
  const rest = restDays[0];
  const border = isToday ? "border-2 border-accent" : isSelected ? "border-2 border-text" : "border border-border";
  const background = isSelected ? "bg-surface-2" : isOutside ? "bg-bg" : "bg-surface";
  const number = isToday ? "text-accent" : isOutside ? "text-text-muted" : "text-text";
  return (
    <button
      type="button"
      aria-label={describe(day, sports, isToday)}
      aria-pressed={isSelected}
      onClick={onSelect}
      className={`flex min-h-[72px] min-w-0 flex-col items-stretch gap-[3px] overflow-hidden rounded-cell p-[3px] text-left transition-colors lg:min-h-[92px] lg:p-xs ${border} ${background} ${period ? "travel-hatch" : ""}`}
    >
      <span className={`num text-mono-sm ${number}`}>{Number(date.slice(8))}</span>
      {period ? (
        <span className="truncate text-label-sm font-bold text-warn">{period.label ?? PERIOD_LABEL[period.kind]}</span>
      ) : null}
      {rest ? <span className="truncate text-label-sm text-text-muted">{REST_SHORT_LABEL[rest.kind]}</span> : null}
      {sessions.slice(0, MAX_CHIPS).map(({ id, sportId, status }) => {
        const { name, family } = sports.get(sportId);
        return <Chip key={id} label={name} family={family} variant={STATUS_VARIANT[status]} isDense />;
      })}
      {sessions.length > MAX_CHIPS ? (
        <span className="num text-label-sm text-text-muted">+{sessions.length - MAX_CHIPS}</span>
      ) : null}
    </button>
  );
}
