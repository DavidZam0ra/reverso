import type { CoachUsage } from "@/domain/account/coach-usage";
import type { FitSport } from "@/domain/activities/imported-workout";
import type { RecordingTemplate, SportFamily } from "@/domain/sports/sport-family";

export interface Preferences {
  readonly displayName: string | null;
  readonly timezone: string;
}

/** A field that only one sport has, such as the holes of golf. */
export interface ExtraField {
  readonly key: string;
  readonly type: "int" | "bool";
  readonly label: string;
}

export interface CatalogSport {
  readonly id: string;
  readonly name: string;
  readonly family: SportFamily;
  readonly template: RecordingTemplate;
  readonly extraFields: readonly ExtraField[];
  /** Its name in the files of the watches. */
  readonly fit: FitSport | null;
  /** Made by the user. */
  readonly isCustom: boolean;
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
