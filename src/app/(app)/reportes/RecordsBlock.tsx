import type { PersonalRecord } from "@/domain/reports/records";
import { Badge } from "@/ui/Badge";
import { Card } from "@/ui/Card";
import { describeRecord, type ReportNames } from "./report-text";

/** The best of the period, with its day and what it was before. */
export function RecordsBlock({ records, names }: { records: readonly PersonalRecord[]; names: ReportNames }) {
  return (
    <Card title="Mejores marcas del periodo">
      {records.length === 0 ? (
        <p className="text-text-muted">Aparecerán cuando apuntes series con tiempo, distancias o pesos.</p>
      ) : (
        <ul className="grid gap-lg lg:grid-cols-2">
          {records.map((record) => {
            const { name, value, date, comparison, isBest } = describeRecord(record, names);
            return (
              <li key={`${record.kind}:${record.subjectId}:${record.distanceM}`} className="flex items-start justify-between gap-md">
                <div className="min-w-0">
                  <p className="font-bold break-words">{name}</p>
                  <p className="text-body-sm text-text-muted">
                    {date} · {comparison}
                  </p>
                </div>
                <div className="flex shrink-0 flex-col items-end gap-xs">
                  <span className="num text-mono-lg">{value}</span>
                  {isBest ? <Badge tone="solid">Mejor del año</Badge> : null}
                </div>
              </li>
            );
          })}
        </ul>
      )}
      <p className="text-body-sm text-text-muted">Comparadas con los 12 meses anteriores al periodo.</p>
    </Card>
  );
}
