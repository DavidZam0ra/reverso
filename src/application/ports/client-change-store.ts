import type { ChangeResult } from "@/application/sync/client-change";
import type { RecordEntity, RecordPayload } from "@/application/sync/record-payloads";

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

/** A record with an id made on the device. `record` is null when the user removed it. */
export type RecordChange = {
  [E in RecordEntity]: ValidChange & {
    readonly entity: E;
    readonly recordId: string;
    readonly record: RecordPayload<E> | null;
  };
}[RecordEntity];

export type SyncableChange = PreferencesChange | UserSportChange | RecordChange;

/** Saves changes as the signed-in user, in order. */
export interface ClientChangeStore {
  apply(changes: readonly SyncableChange[]): Promise<{ id: string; result: ChangeResult }[]>;
}
