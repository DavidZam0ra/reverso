import type { ChangeResult } from "@/application/sync/client-change";

interface ValidChange {
  readonly id: string;
  /** When the user made the edit on the device. The latest edit wins. */
  readonly editedAt: string;
}

export interface PreferencesChange extends ValidChange {
  readonly entity: "profile_preferences";
  readonly displayName: string | null;
  readonly timezone: string;
}

export interface UserSportChange extends ValidChange {
  readonly entity: "user_sports";
  readonly sportId: string;
  readonly isPrimary: boolean;
  readonly isRemoved: boolean;
}

export type SyncableChange = PreferencesChange | UserSportChange;

/** Saves changes as the signed-in user, in order. */
export interface ClientChangeStore {
  apply(changes: readonly SyncableChange[]): Promise<{ id: string; result: ChangeResult }[]>;
}
