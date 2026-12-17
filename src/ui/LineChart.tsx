"use client";

import { useState, type PointerEvent } from "react";

const WIDTH = 320;
const HEIGHT = 150;
const LEFT = 42;
const RIGHT = WIDTH - 10;
const TOP = 12;
const BOTTOM = HEIGHT - 20;

export interface ChartPoint {
  /** Any number that grows with time: a day of the period, a timestamp. */
  readonly x: number;
  readonly y: number;
}

interface LineChartProps {
  /** What it shows, for who cannot see it. */
  label: string;
  points: readonly ChartPoint[];
  /** The other period, dashed and grey. */
  comparison?: readonly ChartPoint[];
  /** Horizontal dashed line, such as the pace of the goal. */
  target?: number | null;
  /** Days away, behind the line. */
  bands?: readonly { readonly from: number; readonly to: number }[];
  /** Steps that read well for this unit, from small to big: 5 s, 15 s, 1 min. */
  steps: readonly number[];
  formatY: (value: number) => string;
  /** The text of the chosen point. It also makes the list of data. */
  describe: (index: number) => string;
  startLabel: string;
  endLabel: string;
  /** In a pace less is better, so it goes up. */
  isLessBetter?: boolean;
  /** Hides the dots when there is one point per day. */
  hasDots?: boolean;
  /** The scale starts at zero: amounts, not paces. */
  fromZero?: boolean;
}

const MAX_LINES = 4;

/** Round values around the data, with as many lines as fit. */
function scaleOf(values: readonly number[], steps: readonly number[], fromZero: boolean) {
  const low = fromZero ? 0 : Math.min(...values);
  const high = Math.max(...values);
  const biggest = steps.at(-1) ?? 1;
  const step = steps.find((size) => (high - low) / size <= MAX_LINES - 2) ?? Math.ceil((high - low) / (MAX_LINES - 2) / biggest) * biggest;
  const from = Math.floor(low / step) * step;
  const to = Math.max(Math.ceil(high / step) * step, from + step);
  const ticks = Array.from({ length: Math.round((to - from) / step) + 1 }, (_, index) => from + index * step);
  return { from, to, ticks };
}

/** One series in time, with another to compare. Touching it tells the value of a point. */
export function LineChart(props: LineChartProps) {
  const { label, points, comparison = [], target = null, bands = [], steps, formatY, describe, startLabel, endLabel } = props;
  const { isLessBetter = false, hasDots = true, fromZero = false } = props;
  const [chosen, setChosen] = useState<number | null>(null);

  const all = [...points, ...comparison];
  const { from, to, ticks } = scaleOf([...all.map(({ y }) => y), ...(target === null ? [] : [target])], steps, fromZero);
  const start = Math.min(...all.map(({ x }) => x));
  const end = Math.max(...all.map(({ x }) => x), start + 1);
  const xOf = (x: number) => LEFT + ((x - start) / (end - start)) * (RIGHT - LEFT);
  const yOf = (y: number) => {
    const share = (y - from) / (to - from);
    return isLessBetter ? TOP + share * (BOTTOM - TOP) : BOTTOM - share * (BOTTOM - TOP);
  };
  const lineOf = (line: readonly ChartPoint[]) => line.map(({ x, y }) => `${xOf(x).toFixed(1)},${yOf(y).toFixed(1)}`).join(" ");

  const activeIndex = chosen !== null && chosen < points.length ? chosen : points.length - 1;
  const active = points[activeIndex];

  function choose(event: PointerEvent<SVGSVGElement>) {
    const box = event.currentTarget.getBoundingClientRect();
    const position = ((event.clientX - box.left) / box.width) * WIDTH;
    const distances = points.map(({ x }) => Math.abs(xOf(x) - position));
    setChosen(distances.indexOf(Math.min(...distances)));
  }

  return (
    <div className="flex flex-col gap-xs">
      <p className="num text-mono-md">{active ? describe(activeIndex) : null}</p>
      <svg
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        role="img"
        aria-label={label}
        className="w-full touch-pan-y"
        onPointerDown={choose}
        onPointerMove={choose}
        onPointerLeave={() => setChosen(null)}
      >
        {bands.map((band) => (
          <rect
            key={band.from}
            x={xOf(band.from)}
            y={TOP}
            width={Math.max(3, xOf(band.to) - xOf(band.from))}
            height={BOTTOM - TOP}
            className="fill-warn/10"
          />
        ))}
        {ticks.map((tick) => (
          <g key={tick}>
            <line x1={LEFT} x2={RIGHT} y1={yOf(tick)} y2={yOf(tick)} className="stroke-border" />
            <text x={LEFT - 6} y={yOf(tick) + 4} textAnchor="end" className="num fill-text-muted text-label-sm">
              {formatY(tick)}
            </text>
          </g>
        ))}
        {comparison.length > 1 ? (
          <polyline points={lineOf(comparison)} strokeDasharray="4 4" className="fill-none stroke-text-muted stroke-2" />
        ) : null}
        {target === null ? null : (
          <line x1={LEFT} x2={RIGHT} y1={yOf(target)} y2={yOf(target)} strokeDasharray="4 4" className="stroke-text" />
        )}
        {points.length > 1 ? (
          <polyline points={lineOf(points)} strokeLinecap="round" strokeLinejoin="round" className="fill-none stroke-accent stroke-[2.5]" />
        ) : null}
        {hasDots
          ? points.map(({ x, y }, index) => <circle key={index} cx={xOf(x)} cy={yOf(y)} r="3" className="fill-accent stroke-surface" />)
          : null}
        {active ? (
          <>
            {chosen === null ? null : <line x1={xOf(active.x)} x2={xOf(active.x)} y1={TOP} y2={BOTTOM} className="stroke-border-strong" />}
            <circle cx={xOf(active.x)} cy={yOf(active.y)} r="5" className="fill-accent stroke-surface stroke-2" />
          </>
        ) : null}
        <text x={LEFT} y={HEIGHT - 4} className="fill-text-muted text-label-sm">
          {startLabel}
        </text>
        <text x={RIGHT} y={HEIGHT - 4} textAnchor="end" className="fill-text-muted text-label-sm">
          {endLabel}
        </text>
      </svg>
      {hasDots ? (
        <ol className="sr-only">
          {points.map((_, index) => (
            <li key={index}>{describe(index)}</li>
          ))}
        </ol>
      ) : null}
    </div>
  );
}
