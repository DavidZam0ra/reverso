import { useState } from "react";
import type { PaceTrend, StrengthTrend } from "@/domain/reports/trends";
import type { TrainingReport } from "@/domain/reports/training-report";
import { addDays, type LocalDate } from "@/domain/shared/local-date";
import type { SportFamily } from "@/domain/sports/sport-family";
import { Card } from "@/ui/Card";
import { LineChart } from "@/ui/LineChart";
import { SelectField } from "@/ui/SelectField";
import { formatNumber, formatPaceOf, formatShortDay } from "../_training/format";
import { formatHours, formatPaceOrSpeed, namePrevious, nameTrend, type ReportNames, sportOf, titleOfPeriod } from "./report-text";

interface BlockProps {
  report: TrainingReport;
  today: LocalDate;
  names: ReportNames;
}

/** How it is going: pace, hours against the period before and weights. */
export function ProgressBlock({ report, today, names }: BlockProps) {
  return (
    <div className="grid items-start gap-lg lg:grid-cols-2">
      <PaceCard trends={report.paceTrends} names={names} />
      <HoursCard report={report} today={today} />
      {report.strengthTrends.length > 0 ? <StrengthCard trends={report.strengthTrends} names={names} /> : null}
    </div>
  );
}

const DAY_MS = 86_400_000;
const dayNumber = (date: LocalDate) => Date.parse(`${date}T00:00:00Z`) / DAY_MS;
const PACE_STEPS = [2, 5, 10, 15, 30, 60, 120, 300];
/** Per km; swimming is read per 100 m, ten times less. */
const WATER_PACE_STEPS = PACE_STEPS.map((step) => step * 10);

function PaceCard({ trends, names }: { trends: readonly PaceTrend[]; names: ReportNames }) {
  const [chosen, setChosen] = useState(0);
  const trend = trends[chosen];
  if (!trend) {
    return (
      <Card title="Evolución del ritmo">
        <p className="text-text-muted">Aparecerá cuando apuntes dos entrenos del mismo deporte con distancia y tiempo.</p>
      </Card>
    );
  }
  const { points, target } = trend;
  const { family } = sportOf(names, trend.sportId);
  const [first, last] = [points[0], points.at(-1)];
  return (
    <Card title="Evolución del ritmo">
      {trends.length > 1 ? (
        <SelectField
          label="Qué comparas"
          name="pace-trend"
          value={String(chosen)}
          onChange={(event) => setChosen(Number(event.target.value))}
          options={trends.map((option, index) => ({ value: String(index), label: nameTrend(option, sportOf(names, option.sportId)) }))}
        />
      ) : (
        <p>{nameTrend(trend, sportOf(names, trend.sportId))}</p>
      )}
      {first && last ? <p className="text-body-sm text-text-muted">{describePaceChange(first.value, last.value, family)}</p> : null}
      <LineChart
        label={`Ritmo, del ${first ? formatShortDay(first.date) : ""} al ${last ? formatShortDay(last.date) : ""}. Más arriba es más rápido.`}
        points={points.map(({ date, value }) => ({ x: dayNumber(date), y: value }))}
        target={target?.paceSPerKm}
        steps={family === "water" ? WATER_PACE_STEPS : PACE_STEPS}
        formatY={(value) => formatAxis(value, family)}
        describe={(index) => {
          const point = points[index];
          return point ? `${formatPaceOrSpeed(point.value, family)} · ${formatShortDay(point.date)}` : "";
        }}
        startLabel={first ? formatShortDay(first.date) : ""}
        endLabel={last ? formatShortDay(last.date) : ""}
        isLessBetter
      />
      <p className="text-body-sm text-text-muted">
        Más arriba = más rápido. Últimos meses.
        {target ? ` Línea discontinua: ${formatPaceOf(target.paceSPerKm, family)}, el ritmo de tu objetivo «${target.goalName}».` : ""}
      </p>
    </Card>
  );
}

const toKmPerHour = (paceSPerKm: number) => Math.round(36_000 / paceSPerKm) / 10;

/** The unit is in the text above the chart. */
function formatAxis(paceSPerKm: number, family: SportFamily): string {
  return family === "cycling" ? formatNumber(toKmPerHour(paceSPerKm)) : formatPaceOf(paceSPerKm, family).replace(/\/.*$/, "");
}

function describePaceChange(first: number, last: number, family: SportFamily): string {
  const isWater = family === "water";
  const change =
    family === "cycling"
      ? `${formatNumber(Math.abs(Math.round((toKmPerHour(last) - toKmPerHour(first)) * 10) / 10))} km/h`
      : `${Math.round(Math.abs(last - first) / (isWater ? 10 : 1))} s por ${isWater ? "100 m" : "km"}`;
  return change.startsWith("0 ") ? "Igual que la primera vez." : `${change} más ${last < first ? "rápido" : "lento"} que la primera vez.`;
}

const HOUR = 3600;
const HOUR_STEPS = [0.25, 0.5, 1, 2, 5, 10, 20, 50, 100].map((hours) => hours * HOUR);

function HoursCard({ report, today }: Omit<BlockProps, "names">) {
  const { kind, range, previousRange, accumulated, awayDays } = report;
  const previous = namePrevious(kind, previousRange, today);
  const { current } = accumulated;
  const total = current.at(-1) ?? 0;
  const before = accumulated.previous[current.length - 1] ?? accumulated.previous.at(-1) ?? 0;
  const dayOf = (index: number) => addDays(range.from, index);
  if (total === 0 && (accumulated.previous.at(-1) ?? 0) === 0) {
    return (
      <Card title="Horas entrenadas">
        <p className="text-text-muted">Aparecerá cuando apuntes la duración de tus entrenos.</p>
      </Card>
    );
  }
  return (
    <Card title="Horas entrenadas">
      <p className="text-body-sm text-text-muted">{compareHours(total - before, previous)}</p>
      <LineChart
        label={`Horas acumuladas día a día: ${formatHours(total)}. ${previous}: ${formatHours(before)} a estas alturas.`}
        points={current.map((seconds, x) => ({ x, y: seconds }))}
        comparison={accumulated.previous.map((seconds, x) => ({ x, y: seconds }))}
        bands={bandsOf(awayDays)}
        steps={HOUR_STEPS}
        formatY={(seconds) => `${formatNumber(seconds / HOUR)} h`}
        describe={(index) => `${formatHours(current[index] ?? 0)} · ${formatShortDay(dayOf(index))}`}
        startLabel={formatShortDay(range.from)}
        endLabel={formatShortDay(range.to)}
        hasDots={false}
        fromZero
      />
      <ul className="flex flex-wrap gap-x-lg gap-y-xs text-body-sm text-text-muted">
        <li className="flex items-center gap-sm first-letter:uppercase">
          <span aria-hidden="true" className="h-0.5 w-4 bg-accent" />
          {titleOfPeriod(kind, range, today)}
        </li>
        <li className="flex items-center gap-sm">
          <span aria-hidden="true" className="w-4 border-t-2 border-dashed border-text-muted" />
          {previous}
        </li>
        {awayDays.length > 0 ? (
          <li className="flex items-center gap-sm">
            <span aria-hidden="true" className="size-3 bg-warn/20" />
            Días fuera
          </li>
        ) : null}
      </ul>
    </Card>
  );
}

function compareHours(difference: number, previous: string): string {
  if (Math.abs(difference) < 60) return `Igual que ${previous} a estas alturas.`;
  return `${formatHours(Math.abs(difference))} ${difference > 0 ? "más" : "menos"} que ${previous} a estas alturas.`;
}

/** Days in a row make one band. */
function bandsOf(days: readonly number[]): { from: number; to: number }[] {
  const bands: { from: number; to: number }[] = [];
  for (const day of days) {
    const last = bands.at(-1);
    if (last && last.to === day) last.to = day + 1;
    else bands.push({ from: day, to: day + 1 });
  }
  return bands;
}

const KG_STEPS = [1, 2.5, 5, 10, 20, 50, 100];

function StrengthCard({ trends, names }: { trends: readonly StrengthTrend[]; names: ReportNames }) {
  const [chosen, setChosen] = useState(0);
  const trend = trends[chosen];
  if (!trend) return null;
  const { points } = trend;
  const [first, last, beforeLast] = [points[0], points.at(-1), points.at(-2)];
  const nameOf = (id: string) => names.exercises[id] ?? "Ejercicio";
  const change = last && beforeLast ? last.value - beforeLast.value : 0;
  return (
    <Card title="Progresión de fuerza">
      <SelectField
        label="Ejercicio"
        name="strength-trend"
        value={String(chosen)}
        onChange={(event) => setChosen(Number(event.target.value))}
        options={trends.map(({ exerciseId }, index) => ({ value: String(index), label: nameOf(exerciseId) }))}
      />
      <p className="text-body-sm text-text-muted">
        {change === 0
          ? "Mismo peso que la última vez."
          : `${change > 0 ? "+" : "−"}${formatNumber(Math.abs(change))} kg respecto a la vez anterior.`}
      </p>
      <LineChart
        label={`Peso máximo en ${nameOf(trend.exerciseId)}`}
        points={points.map(({ date, value }) => ({ x: dayNumber(date), y: value }))}
        steps={KG_STEPS}
        formatY={(value) => formatNumber(value)}
        describe={(index) => {
          const point = points[index];
          return point ? `${formatNumber(point.value)} kg · ${formatShortDay(point.date)}` : "";
        }}
        startLabel={first ? formatShortDay(first.date) : ""}
        endLabel={last ? formatShortDay(last.date) : ""}
      />
      <p className="text-body-sm text-text-muted">La serie más pesada de cada día, en kg. Últimos meses.</p>
    </Card>
  );
}
