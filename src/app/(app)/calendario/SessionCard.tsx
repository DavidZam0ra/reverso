import type { SessionView } from "@/domain/calendar/calendar-days";
import { Button } from "@/ui/Button";
import { FAMILY_STYLE } from "@/ui/sport-family-styles";
import { describeBlock } from "./format";
import { describeSession, StatusTag } from "./SessionSummary";
import type { SportBook } from "./sports";

interface SessionCardProps {
  session: SessionView;
  sports: SportBook;
  onEdit: () => void;
  onMove: () => void;
  onRemove: () => void;
}

/** One session, with what can be done to it. */
export function SessionCard({ session, sports, onEdit, onMove, onRemove }: SessionCardProps) {
  const { name, family } = sports.get(session.sportId);
  const { title, metrics } = describeSession(session, family);
  const { planned } = session;
  return (
    <div className="flex flex-col gap-lg">
      <div className="flex items-start justify-between gap-md">
        <div className="min-w-0">
          <p className={`text-label-eyebrow uppercase ${FAMILY_STYLE[family].text}`}>{name}</p>
          {title ? <p className="text-title-sm break-words">{title}</p> : null}
          {metrics ? <p className="num text-mono-md">{metrics}</p> : null}
        </div>
        <StatusTag session={session} />
      </div>
      {planned && planned.blocks.length > 0 ? (
        <ul aria-label="Series" className="num flex flex-col gap-xs text-mono-sm">
          {planned.blocks.map((block, index) => (
            <li key={index}>{describeBlock(block, family)}</li>
          ))}
        </ul>
      ) : null}
      {planned?.notes ? <p className="break-words whitespace-pre-line text-text-muted">{planned.notes}</p> : null}
      {planned ? (
        <>
          <Button block onClick={onEdit}>
            Editar
          </Button>
          <div className="grid grid-cols-2 gap-sm">
            <Button variant="secondary" onClick={onMove}>
              Mover
            </Button>
            <Button variant="danger" onClick={onRemove}>
              Borrar
            </Button>
          </div>
        </>
      ) : null}
    </div>
  );
}
