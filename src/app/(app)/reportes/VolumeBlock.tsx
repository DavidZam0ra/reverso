import type { TrainingReport } from "@/domain/reports/training-report";
import type { SportVolume, WeekEffort } from "@/domain/reports/volume";
import { Card } from "@/ui/Card";
import { Disclosure } from "@/ui/Disclosure";
import { FAMILY_STYLE } from "@/ui/sport-family-styles";
import { formatDistance, formatNumber, formatShortDay, REASON_LABEL } from "../_training/format";
import { formatHours, type ReportNames, sportOf } from "./report-text";

/** How much: by sport, effort of each week and why some sessions were missed. */
export function VolumeBlock({ report, names }: { report: TrainingReport; names: ReportNames }) {
  return (
    <div className="grid items-start gap-lg lg:grid-cols-2">
      <SportsCard volumes={report.sports} names={names} />
      <EffortCard weeks={report.weeks} />
      <ReasonsCard report={report} />
    </div>
  );
}

function SportsCard({ volumes, names }: { volumes: readonly SportVolume[]; names: ReportNames }) {
  const most = Math.max(1, ...volumes.map(({ sessions }) => sessions));
  return (
    <Card title="Por deporte">
      {volumes.length === 0 ? <p className="text-text-muted">No hay entrenos en este periodo.</p> : null}
      <ul className="flex flex-col gap-md">
        {volumes.map(({ sportId, sessions, durationS, distanceM }) => {
          const { name, family } = sportOf(names, sportId);
          const amounts = [
            `${sessions} ${sessions === 1 ? "sesión" : "sesiones"}`,
            durationS === null ? null : formatHours(durationS),
            distanceM === null ? null : formatDistance(Math.round(distanceM), family),
          ];
          return (
            <li key={sportId} className="flex flex-col gap-xs">
              <span className={`font-bold ${FAMILY_STYLE[family].text}`}>{name}</span>
              {/* Drawn as SVG: the CSP blocks the style attribute a div would need for its width. */}
              <svg viewBox="0 0 100 2" preserveAspectRatio="none" aria-hidden="true" className="h-2 w-full">
                <rect width={(sessions / most) * 100} height="2" className={`${FAMILY_STYLE[family].text} fill-current`} />
              </svg>
              <span className="num text-mono-sm text-text-muted">{amounts.filter(Boolean).join(" · ")}</span>
            </li>
          );
        })}
      </ul>
    </Card>
  );
}

const WIDTH = 320;
const HEIGHT = 130;
const TOP = 16;
const BASE = HEIGHT - 18;
const MAX_LABELLED_BARS = 8;
const MAX_BAR_WIDTH = 28;

function EffortCard({ weeks }: { weeks: readonly WeekEffort[] }) {
  const highest = Math.max(0, ...weeks.map(({ load }) => load ?? 0));
  const withoutLoad = weeks.reduce((total, week) => total + week.activitiesWithoutLoad, 0);
  const step = WIDTH / Math.max(1, weeks.length);
  const barWidth = Math.min(MAX_BAR_WIDTH, step - Math.min(4, step / 4));
  const hasLabels = weeks.length <= MAX_LABELLED_BARS;
  return (
    <Card title="Esfuerzo por semana">
      {highest === 0 ? (
        <p className="text-text-muted">Aparecerá cuando apuntes el esfuerzo (1–10) y la duración de tus entrenos.</p>
      ) : (
        <>
          <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} aria-hidden="true" className="w-full">
            <line x1="0" x2={WIDTH} y1={BASE} y2={BASE} className="stroke-border-strong" />
            {weeks.map(({ weekStart, load, isAway }, index) => {
              const height = ((load ?? 0) / highest) * (BASE - TOP);
              const x = index * step + (step - barWidth) / 2;
              return (
                <g key={weekStart}>
                  <title>{describeWeek({ weekStart, load, isAway, activitiesWithoutLoad: 0 })}</title>
                  {isAway ? <rect x={index * step} y={TOP} width={step} height={BASE - TOP} className="fill-warn/10" /> : null}
                  {height > 0 ? (
                    <rect x={x} y={BASE - height} width={barWidth} height={height} rx={Math.min(4, height / 2)} className="fill-accent" />
                  ) : null}
                  {hasLabels ? (
                    <>
                      {load === null ? null : (
                        <text x={x + barWidth / 2} y={BASE - height - 4} textAnchor="middle" className="num fill-text text-label-sm">
                          {formatNumber(Math.round(load))}
                        </text>
                      )}
                      <text x={x + barWidth / 2} y={HEIGHT - 4} textAnchor="middle" className="num fill-text-muted text-label-sm">
                        {`${Number(weekStart.slice(8))}/${Number(weekStart.slice(5, 7))}`}
                      </text>
                    </>
                  ) : null}
                </g>
              );
            })}
          </svg>
          <Disclosure label="Ver cada semana">
            <ol className="num flex flex-col gap-xs text-mono-sm">
              {weeks.map((week) => (
                <li key={week.weekStart}>{describeWeek(week)}</li>
              ))}
            </ol>
          </Disclosure>
        </>
      )}
      <p className="text-body-sm text-text-muted">
        Esfuerzo = minutos × lo duro que fue, del 1 al 10. Una hora a 5 son 300. Sirve para cualquier deporte, con o sin reloj.
        {withoutLoad > 0 ? ` ${withoutLoad === 1 ? "Falta 1 entreno" : `Faltan ${withoutLoad} entrenos`} sin esfuerzo o sin duración.` : ""}
        {weeks.some(({ isAway }) => isAway) ? " En amarillo, las semanas con días fuera." : ""}
      </p>
    </Card>
  );
}

function describeWeek({ weekStart, load, activitiesWithoutLoad, isAway }: WeekEffort): string {
  return [
    `Semana del ${formatShortDay(weekStart)}: ${load === null ? "sin datos" : formatNumber(Math.round(load))}`,
    activitiesWithoutLoad > 0 ? `${activitiesWithoutLoad} sin apuntar` : null,
    isAway ? "con días fuera" : null,
  ]
    .filter(Boolean)
    .join(", ");
}

function ReasonsCard({ report: { missedReasons } }: { report: TrainingReport }) {
  const withoutReason = missedReasons.find(({ reason }) => reason === null)?.count ?? 0;
  return (
    <Card title="Por qué no se hicieron">
      {missedReasons.length === 0 ? <p className="text-text-muted">No te has dejado ninguna sesión del plan.</p> : null}
      <ul className="flex flex-col gap-sm">
        {missedReasons.map(({ reason, count }) => (
          <li key={reason ?? "none"} className="flex items-center justify-between gap-md">
            <span>{reason ? REASON_LABEL[reason] : "Sin motivo"}</span>
            <span className="num text-mono-md">{count}</span>
          </li>
        ))}
      </ul>
      {withoutReason > 0 ? (
        <p className="text-body-sm text-text-muted">Puedes añadir el motivo desde el calendario: abre la sesión y toca «No la hice».</p>
      ) : null}
    </Card>
  );
}
