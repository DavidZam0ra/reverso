"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { periodOf, REPORT_KINDS, type ReportKind, stepPeriod } from "@/domain/reports/report-period";
import type { TrainingReport } from "@/domain/reports/training-report";
import type { LocalDate } from "@/domain/shared/local-date";
import { Button, ButtonLink } from "@/ui/Button";
import { Icon } from "@/ui/Icon";
import { SegmentedControl } from "@/ui/SegmentedControl";
import { EmptyState } from "@/ui/states";
import { Tile } from "@/ui/Tile";
import { ProgressBlock } from "./ProgressBlock";
import { RecordsBlock } from "./RecordsBlock";
import { formatHours, KIND_LABEL, type ReportNames, titleOfPeriod } from "./report-text";
import { VolumeBlock } from "./VolumeBlock";

const BLOCKS = [
  { value: "progress", label: "Progreso" },
  { value: "volume", label: "Volumen" },
  { value: "records", label: "Marcas" },
] as const;
type Block = (typeof BLOCKS)[number]["value"];

interface ReportViewProps extends ReportNames {
  report: TrainingReport;
  day: LocalDate;
  today: LocalDate;
}

export function ReportView({ report, day, today, ...names }: ReportViewProps) {
  const router = useRouter();
  const [isLoading, startLoading] = useTransition();
  const [block, setBlock] = useState<Block>("progress");
  const { kind, range, compliance } = report;

  const open = (nextKind: ReportKind, nextDay: LocalDate) =>
    startLoading(() => router.push(`/reportes?periodo=${nextKind}&dia=${nextDay > today ? today : nextDay}`, { scroll: false }));
  const next = stepPeriod(kind, day, 1);
  const isLatest = periodOf(kind, next).from > today;
  const planned = compliance.done + compliance.partial + compliance.modified + compliance.missed;

  return (
    <div aria-busy={isLoading} className="flex flex-col gap-lg transition-opacity aria-busy:opacity-50">
      <div className="flex flex-wrap items-center justify-between gap-sm">
        <SegmentedControl
          label="Periodo"
          value={kind}
          onChange={(value) => open(value, day)}
          options={REPORT_KINDS.map((value) => ({ value, label: KIND_LABEL[value] }))}
        />
        <div className="flex flex-1 items-center justify-between gap-sm">
          <Button variant="secondary" aria-label="Periodo anterior" onClick={() => open(kind, stepPeriod(kind, day, -1))}>
            <Icon name="chevron-left" className="size-5" />
          </Button>
          <h2 className="text-center text-title-sm first-letter:uppercase">{titleOfPeriod(kind, range, today)}</h2>
          <Button variant="secondary" aria-label="Periodo siguiente" disabled={isLatest} onClick={() => open(kind, next)}>
            <Icon name="chevron-right" className="size-5" />
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-sm lg:grid-cols-4">
        <Tile label={report.sessions === 1 ? "Entreno" : "Entrenos"} value={String(report.sessions)} />
        <Tile label="Tiempo" value={formatHours(report.durationS)} />
        <Tile label="Plan cumplido" value={compliance.ratio === null ? "–" : `${Math.round(compliance.ratio * 100)} %`} tone="accent" />
        <Tile label="Días fuera" value={String(report.daysAway)} tone={report.daysAway > 0 ? "warn" : "default"} />
      </div>
      <p className="text-body-sm text-text-muted">
        {planned === 0 ? "No había sesiones planificadas que contar." : explainCompliance(report)}
        {report.sessionsWithoutTime > 0 ? ` ${countOf(report.sessionsWithoutTime, "entreno no tiene", "entrenos no tienen")} tiempo apuntado.` : ""}
      </p>

      {report.sessions === 0 && planned === 0 ? (
        <EmptyState
          title="Aquí no hay entrenos"
          description="Apunta lo que haces en el calendario y verás tu evolución."
          action={<ButtonLink href="/calendario">Ir al calendario</ButtonLink>}
        />
      ) : (
        <>
          <SegmentedControl label="Bloque" value={block} onChange={setBlock} options={BLOCKS} />
          {block === "progress" ? <ProgressBlock report={report} today={today} names={names} /> : null}
          {block === "volume" ? <VolumeBlock report={report} names={names} /> : null}
          {block === "records" ? <RecordsBlock records={report.records} names={names} /> : null}
        </>
      )}
    </div>
  );
}

const countOf = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`;

/** Where the percentage comes from, so it is never a magic number. */
function explainCompliance({ compliance: { done, partial, modified, missed, excused } }: TrainingReport): string {
  const parts = [
    countOf(done, "sesión hecha", "sesiones hechas"),
    partial + modified > 0 ? `${countOf(partial + modified, "en parte o cambiada", "en parte o cambiadas")} (cuentan la mitad)` : "",
    missed > 0 ? countOf(missed, "no hecha", "no hechas") : "",
  ];
  const away = excused > 0 ? ` ${countOf(excused, "no cuenta", "no cuentan")} por viaje, vacaciones o descanso.` : "";
  return `Del plan: ${parts.filter(Boolean).join(", ")}.${away}`;
}
