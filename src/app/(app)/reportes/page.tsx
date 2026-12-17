import { Suspense } from "react";
import { requireAccount } from "@/app/_auth/session";
import { ProfileLink } from "@/app/_shell/ProfileLink";
import { calendarOf, profileOf } from "@/app/composition";
import type { AuthenticatedUser } from "@/application/ports/auth-gateway";
import { REPORT_KINDS, type ReportKind } from "@/domain/reports/report-period";
import { buildTrainingReport, reportDataRange } from "@/domain/reports/training-report";
import { localDateInTimeZone, parseLocalDate } from "@/domain/shared/local-date";
import { Page } from "@/ui/Page";
import { Skeleton } from "@/ui/states";
import { SportBook } from "../_training/sports";
import { ReportView } from "./ReportView";

export const metadata = { title: "Reportes · Reverso" };

const FIRST_DAY = "2000-01-01";

type SearchParams = Awaited<PageProps<"/reportes">["searchParams"]>;

export default async function ReportsPage({ searchParams }: PageProps<"/reportes">) {
  const user = await requireAccount();
  return (
    <Page eyebrow="Cómo vas" title="Reportes" width="app" action={<ProfileLink email={user.email} />}>
      <Suspense fallback={<Skeleton label="Cargando tus reportes…" rows={5} />}>
        <Report user={user} searchParams={await searchParams} />
      </Suspense>
    </Page>
  );
}

function readKind({ periodo }: SearchParams): ReportKind {
  return REPORT_KINDS.find((kind) => kind === periodo) ?? "month";
}

async function Report({ user, searchParams }: { user: AuthenticatedUser; searchParams: SearchParams }) {
  const profile = profileOf(user);
  const calendar = calendarOf(user);
  const { timezone } = await profile.getPreferences();
  const today = localDateInTimeZone(new Date(), timezone);
  const kind = readKind(searchParams);
  const asked = typeof searchParams.dia === "string" ? parseLocalDate(searchParams.dia) : null;
  // There is nothing to report about the future.
  const day = asked && asked >= FIRST_DAY && asked <= today ? asked : today;

  const [data, exercises, catalog] = await Promise.all([
    calendar.load(reportDataRange(kind, day)),
    calendar.listExercises(),
    profile.listCatalog(),
  ]);
  const sports = new SportBook(catalog.map((sport) => ({ ...sport, isMine: false })), data.customSports);
  const report = buildTrainingReport({ kind, day, today, data, isPaced: (id) => sports.get(id).template === "endurance" });

  // Only the names the report needs go to the browser, not the whole catalog.
  const usedSports = [...report.sports, ...report.paceTrends].map(({ sportId }) => sportId);
  const recordSports = report.records.filter(({ kind: type }) => type !== "heaviest").map(({ subjectId }) => subjectId);
  const usedExercises = new Set([
    ...report.strengthTrends.map(({ exerciseId }) => exerciseId),
    ...report.records.map(({ subjectId }) => subjectId),
  ]);
  return (
    <ReportView
      key={`${kind}:${report.range.from}`}
      report={report}
      day={day}
      today={today}
      sports={Object.fromEntries(
        [...new Set([...usedSports, ...recordSports])].map((id) => {
          const { name, family } = sports.get(id);
          return [id, { name, family }];
        }),
      )}
      exercises={Object.fromEntries(
        [...exercises, ...data.customExercises].filter(({ id }) => usedExercises.has(id)).map(({ id, name }) => [id, name]),
      )}
    />
  );
}
