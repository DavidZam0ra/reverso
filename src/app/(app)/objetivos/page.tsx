import { Suspense } from "react";
import { requireAccount } from "@/app/_auth/session";
import { ProfileLink } from "@/app/_shell/ProfileLink";
import { calendarOf, profileOf } from "@/app/composition";
import type { AuthenticatedUser } from "@/application/ports/auth-gateway";
import { addMonths } from "@/domain/calendar/calendar-range";
import { addDays, localDateInTimeZone, type LocalDate } from "@/domain/shared/local-date";
import { Page } from "@/ui/Page";
import { Skeleton } from "@/ui/states";
import { toSportOptions } from "../_training/sports";
import { GoalsView } from "./GoalsView";

export const metadata = { title: "Objetivos · Reverso" };

/** The plan of a goal older than this is not loaded: its result is already known. */
const MAX_YEARS_BACK = 3;
const RECENT_DAYS = 28;

export default async function GoalsPage() {
  const user = await requireAccount();
  return (
    <Page eyebrow="Tus metas" title="Objetivos" width="app" action={<ProfileLink email={user.email} />}>
      <Suspense fallback={<Skeleton label="Cargando tus objetivos…" rows={3} />}>
        <Goals user={user} />
      </Suspense>
    </Page>
  );
}

const earliest = (dates: readonly LocalDate[]) => dates.reduce((first, date) => (date < first ? date : first));
const latest = (dates: readonly LocalDate[]) => dates.reduce((last, date) => (date > last ? date : last));

async function Goals({ user }: { user: AuthenticatedUser }) {
  const profile = profileOf(user);
  const calendar = calendarOf(user);
  const [{ timezone }, catalog, chosen] = await Promise.all([profile.getPreferences(), profile.listCatalog(), profile.listChosenSports()]);
  const today = localDateInTimeZone(new Date(), timezone);
  // The goals come with any range; their plans, only with theirs.
  const { goals, customSports } = await calendar.load({ from: today, to: today });
  const recent = addDays(today, -RECENT_DAYS);
  const from = earliest([recent, ...goals.map(({ startDate }) => startDate)]);
  const range = { from: from < addMonths(today, -12 * MAX_YEARS_BACK) ? addMonths(today, -12 * MAX_YEARS_BACK) : from, to: latest([today, ...goals.map(({ eventDate }) => eventDate)]) };
  const data = goals.length > 0 ? await calendar.load(range) : { sessions: [], activities: [], periods: [], restDays: [], goals, customSports, customExercises: [] };
  return <GoalsView accountId={user.id} today={today} data={data} sports={toSportOptions(catalog, chosen)} />;
}
