import type { ActivityBlock } from "@/domain/activities/activity";
import { formatDuration } from "@/domain/metrics/duration";
import { summarizeSplits, type Split } from "@/domain/metrics/splits";
import type { SportFamily } from "@/domain/sports/sport-family";
import { describeActivityBlock, formatNumber, formatPaceOf } from "../_training/format";

const WIDTH = 320;
const HEIGHT = 120;
const TOP = 18;
const BASE = HEIGHT - 16;
/** The slowest bar is still a bar: the chart compares the splits with each other, not with zero. */
const SHORTEST = 24;
const MAX_BAR_WIDTH = 44;
const GAP = 4;
/** With more, the numbers over the bars would touch each other; the list below has them all. */
const MAX_LABELS = 7;

const topOf = (level: number) => BASE - SHORTEST - level * (BASE - SHORTEST - TOP);

interface SplitsChartProps {
  block: ActivityBlock;
  family: SportFamily;
  targetPaceSPerKm: number | null;
}

/** The splits of a series: taller is faster. Nothing when there is nothing to compare. */
export function SplitsChart({ block, family, targetPaceSPerKm }: SplitsChartProps) {
  const summary = summarizeSplits(block.reps, targetPaceSPerKm);
  if (!summary) return null;
  const { splits, target, best, hasOneDistance } = summary;
  const step = WIDTH / splits.length;
  const barWidth = Math.max(1, Math.min(MAX_BAR_WIDTH, step - Math.min(GAP, step / 4)));
  const valueOf = (split: Split) => (hasOneDistance ? formatDuration(split.durationS) : formatPaceOf(split.paceSPerKm, family));
  const average = hasOneDistance ? formatDuration(summary.averageDurationS) : formatPaceOf(summary.averagePaceSPerKm, family);
  const hasLabels = hasOneDistance && splits.length <= MAX_LABELS;

  return (
    <figure className="flex flex-col gap-sm">
      <figcaption className="flex flex-wrap items-baseline justify-between gap-x-md text-body-sm text-text-muted">
        <span>{describeActivityBlock(block)}</span>
        <span>Más alto = más rápido{target ? ` · objetivo ${formatPaceOf(target.paceSPerKm, family)}` : ""}</span>
      </figcaption>
      <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} aria-hidden="true" className="w-full">
        {splits.map((split, index) => {
          const x = index * step + (step - barWidth) / 2;
          const y = topOf(split.level);
          const center = x + barWidth / 2;
          return (
            <g key={split.number}>
              <title>{`${split.number}: ${valueOf(split)}`}</title>
              <rect
                x={x}
                y={y}
                width={barWidth}
                height={BASE - y}
                rx={Math.min(4, barWidth / 2)}
                className={split.isOnTarget === false ? "fill-accent-soft stroke-accent" : "fill-accent"}
              />
              {hasLabels ? (
                <>
                  <text x={center} y={y - 5} textAnchor="middle" className="num fill-text text-mono-sm">
                    {valueOf(split)}
                  </text>
                  <text x={center} y={HEIGHT - 3} textAnchor="middle" className="num fill-text-muted text-label-sm">
                    {split.number}
                  </text>
                </>
              ) : null}
            </g>
          );
        })}
        {target ? (
          <line x1="0" x2={WIDTH} y1={topOf(target.level)} y2={topOf(target.level)} strokeDasharray="4 4" className="stroke-text" />
        ) : null}
      </svg>
      <p className="num flex flex-wrap gap-x-lg text-mono-sm">
        <span>Media {average}</span>
        <span>
          Mejor {valueOf(best)} (n.º {best.number})
        </span>
        {target ? (
          <span>
            En objetivo {splits.filter(({ isOnTarget }) => isOnTarget).length}/{splits.length}
          </span>
        ) : null}
      </p>
      <ol aria-label="Parciales" className={hasLabels ? "sr-only" : "num grid grid-cols-2 gap-x-lg gap-y-xs text-mono-sm sm:grid-cols-3"}>
        {splits.map((split) => (
          <li key={split.number} className="flex justify-between gap-sm">
            <span className="text-text-muted">{hasOneDistance ? split.number : `${formatNumber(Math.round(split.distanceM))} m`}</span>
            <span>{valueOf(split)}</span>
          </li>
        ))}
      </ol>
    </figure>
  );
}
