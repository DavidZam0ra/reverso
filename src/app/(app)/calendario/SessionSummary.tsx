import type { PlannedSession } from "@/domain/calendar/calendar";
import type { SessionView } from "@/domain/calendar/calendar-days";
import { formatDuration } from "@/domain/metrics/duration";
import type { SportFamily } from "@/domain/sports/sport-family";
import { Badge } from "@/ui/Badge";
import { describeBlock, formatDistance, formatPaceOf, STATUS_LABEL } from "../_training/format";

const sumIfAny = (amounts: readonly (number | null)[]) => {
  const known = amounts.filter((amount) => amount !== null);
  return known.length === 0 ? null : known.reduce((total, amount) => total + amount, 0);
};

const join = (parts: readonly (string | null)[]) => parts.filter(Boolean).join(" · ");

/** "8 km · 45:00 · 5:20/km", with what the plan has. */
export function describePlan({ targetDistanceM, targetDurationS, targetPaceSPerKm }: PlannedSession, family: SportFamily): string {
  return join([
    targetDistanceM === null ? null : formatDistance(targetDistanceM, family),
    targetDurationS === null ? null : formatDuration(targetDurationS),
    targetPaceSPerKm === null ? null : formatPaceOf(targetPaceSPerKm, family),
  ]);
}

/** What was done when there is something; otherwise, the plan. */
export function describeSession({ planned, activities }: SessionView, family: SportFamily) {
  const isDone = activities.length > 0;
  const firstBlock = planned?.blocks[0];
  const title =
    activities.find((activity) => activity.title)?.title ??
    planned?.title ??
    (firstBlock ? describeBlock(firstBlock, family) : null);
  if (!isDone) return { title, metrics: planned ? describePlan(planned, family) : "" };
  const distanceM = sumIfAny(activities.map((activity) => activity.distanceM));
  const durationS = sumIfAny(activities.map((activity) => activity.durationS));
  return {
    title,
    metrics: join([
      distanceM === null ? null : formatDistance(distanceM, family),
      durationS === null ? null : formatDuration(durationS),
    ]),
  };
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
