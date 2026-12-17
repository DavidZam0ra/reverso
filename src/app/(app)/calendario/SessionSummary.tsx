import type { SessionView } from "@/domain/calendar/calendar-days";
import { formatDuration } from "@/domain/metrics/duration";
import type { SportFamily } from "@/domain/sports/sport-family";
import { Badge } from "@/ui/Badge";
import { describeBlock, formatDistance, formatPaceOf, STATUS_LABEL } from "./format";

const sumIfAny = (amounts: readonly (number | null)[]) => {
  const known = amounts.filter((amount) => amount !== null);
  return known.length === 0 ? null : known.reduce((total, amount) => total + amount, 0);
};

/** What was done when there is something; otherwise, the plan. */
export function describeSession({ planned, activities }: SessionView, family: SportFamily) {
  const isDone = activities.length > 0;
  const firstBlock = planned?.blocks[0];
  const title =
    activities.find((activity) => activity.title)?.title ??
    planned?.title ??
    (firstBlock ? describeBlock(firstBlock, family) : null);
  const distanceM = isDone ? sumIfAny(activities.map((activity) => activity.distanceM)) : (planned?.targetDistanceM ?? null);
  const durationS = isDone ? sumIfAny(activities.map((activity) => activity.durationS)) : (planned?.targetDurationS ?? null);
  const pace = isDone ? null : (planned?.targetPaceSPerKm ?? null);
  const metrics = [
    distanceM === null ? null : formatDistance(distanceM, family),
    durationS === null ? null : formatDuration(durationS),
    pace === null ? null : formatPaceOf(pace, family),
  ];
  return { title, metrics: metrics.filter(Boolean).join(" · ") };
}

/** The status in words: color and strikethrough alone would not be enough. */
export function StatusTag({ session: { status, isExcused } }: { session: SessionView }) {
  if (status === "done" || status === "extra") return <Badge tone="solid">{STATUS_LABEL[status]}</Badge>;
  if (status === "partial") return <Badge tone="accent">{STATUS_LABEL[status]}</Badge>;
  return (
    <span className="flex shrink-0 items-center gap-xs text-label-sm text-text-muted">
      {status === "modified" ? <span className="size-1.5 rounded-pill bg-changed" /> : null}
      {isExcused ? "No contaba" : STATUS_LABEL[status]}
    </span>
  );
}
