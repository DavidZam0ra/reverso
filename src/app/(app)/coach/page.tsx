import { Suspense } from "react";
import { requireAccount } from "@/app/_auth/session";
import { ProfileLink } from "@/app/_shell/ProfileLink";
import { ai, coachArchiveOf, profileOf } from "@/app/composition";
import type { AuthenticatedUser } from "@/application/ports/auth-gateway";
import { localDateInTimeZone } from "@/domain/shared/local-date";
import { Page } from "@/ui/Page";
import { EmptyState, Skeleton } from "@/ui/states";
import { toSportOptions } from "../_training/sports";
import { CoachView } from "./CoachView";

export const metadata = { title: "Coach · Reverso" };

const SHOWN_MESSAGES = 40;
const SHOWN_SUGGESTIONS = 20;

export default async function CoachPage() {
  const user = await requireAccount();
  return (
    <Page eyebrow="Tu coach" title="Coach" width="app" action={<ProfileLink email={user.email} />}>
      {ai ? (
        <Suspense fallback={<Skeleton label="Cargando la conversación…" rows={3} />}>
          <Coach user={user} />
        </Suspense>
      ) : (
        <EmptyState title="El coach no está activado" description="El calendario, los objetivos y los reportes funcionan igual sin él." />
      )}
    </Page>
  );
}

async function Coach({ user }: { user: AuthenticatedUser }) {
  const profile = profileOf(user);
  const archive = coachArchiveOf(user);
  const [{ timezone }, catalog, conversation, suggestions] = await Promise.all([
    profile.getPreferences(),
    profile.listCatalog(),
    archive.latestConversation(SHOWN_MESSAGES),
    archive.openSuggestions(SHOWN_SUGGESTIONS),
  ]);
  const today = localDateInTimeZone(new Date(), timezone);
  return (
    <CoachView
      accountId={user.id}
      today={today}
      conversation={conversation}
      suggestions={suggestions.filter(({ plan }) => plan.localDate >= today)}
      sports={toSportOptions(catalog, [])}
    />
  );
}
