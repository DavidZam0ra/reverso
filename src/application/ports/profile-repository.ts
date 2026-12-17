import type { CoachUsage } from "@/domain/account/coach-usage";
import type { SportFamily } from "@/domain/sports/sport-family";

export interface Preferences {
  readonly displayName: string | null;
  readonly timezone: string;
}

export interface CatalogSport {
  readonly id: string;
  readonly name: string;
  readonly family: SportFamily;
}

export interface ChosenSport {
  readonly sportId: string;
  readonly isPrimary: boolean;
}

/** What the profile screen reads. Every call runs under the user's row level security. */
export interface ProfileRepository {
  getPreferences(): Promise<Preferences>;
  /** The sports of the system and the user's own, by name. */
  listCatalog(): Promise<CatalogSport[]>;
  listChosenSports(): Promise<ChosenSport[]>;
  getCoachUsage(since: Date): Promise<CoachUsage>;
}
