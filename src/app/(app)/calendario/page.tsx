import { Suspense } from "react";
import { requireAccount } from "@/app/_auth/session";
import { ProfileLink } from "@/app/_shell/ProfileLink";
import { ai, calendarOf, profileOf } from "@/app/composition";
import type { AuthenticatedUser } from "@/application/ports/auth-gateway";
import { windowAround } from "@/domain/calendar/calendar-range";
import { localDateInTimeZone, parseLocalDate } from "@/domain/shared/local-date";
import { Page } from "@/ui/Page";
import { Skeleton } from "@/ui/states";
import { CalendarView } from "./CalendarView";

export const metadata = { title: "Calendario · Reverso" };

const MONTHS_BEFORE = 2;
const MONTHS_AFTER = 4;
const FIRST_DAY = "2000-01-01";
const LAST_DAY = "2099-12-31";

type SearchParams = Awaited<PageProps<"/calendario">["searchParams"]>;

export default async function CalendarPage({ searchParams }: PageProps<"/calendario">) {
  const user = await requireAccount();
  return (
    <Suspense
      fallback={
        <Page eyebrow="Plan y realidad" title="Calendario" width="app" action={<ProfileLink email={user.email} />}>
          <Skeleton label="Cargando tu calendario…" rows={5} />
        </Page>
      }
    >
      <Calendar user={user} searchParams={await searchParams} />
    </Suspense>
  );
}

function readDay({ dia }: SearchParams) {
  const day = typeof dia === "string" ? parseLocalDate(dia) : null;
  return day && day >= FIRST_DAY && day <= LAST_DAY ? day : null;
}

async function Calendar({ user, searchParams }: { user: AuthenticatedUser; searchParams: SearchParams }) {
  const profile = profileOf(user);
  const preferences = await profile.getPreferences();
  const now = new Date();
  const today = localDateInTimeZone(now, preferences.timezone);
  const askedDay = readDay(searchParams);
  const range = windowAround(askedDay ?? today, MONTHS_BEFORE, MONTHS_AFTER);
  const calendar = calendarOf(user);
  const [data, exercises, catalog, chosen] = await Promise.all([
    calendar.load(range),
    calendar.listExercises(),
    profile.listCatalog(),
    profile.listChosenSports(),
  ]);
  const mine = new Set(chosen.map(({ sportId }) => sportId));
  return (
    <CalendarView
      // Another window of months starts again, with its own data.
      key={range.from}
      source={{ accountId: user.id, loadedAt: now.toISOString(), range, data, keepsCopy: askedDay === null }}
      serverToday={today}
      timeZone={preferences.timezone}
      initialDay={askedDay ?? today}
      initialView={searchParams.vista === "semana" ? "week" : "month"}
      sports={catalog.map((sport) => ({ ...sport, isMine: mine.has(sport.id) }))}
      exercises={exercises}
      email={user.email}
      hasAssistant={ai !== null}
    />
  );
}
