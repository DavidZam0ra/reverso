import { createServerAdmin } from "@aws-amplifygen3/auth-js/server";
import type { AccountEraser } from "@/application/ports/personal-data";
import { readBackendConfig } from "@/infrastructure/backend-config";

/**
 * Runs with the backend's own role, so it deletes whichever account it is given: callers pass the id
 * of the session. Every table with user data cascades from the account (see the migrations). When
 * Garmin is connected (Phase 1), its access has to be revoked here before the tokens are gone.
 */
export class AmplifyAccountEraser implements AccountEraser {
  async erase(userId: string): Promise<void> {
    const admin = createServerAdmin({ baseUrl: `${readBackendConfig().url}/auth` });
    const { error } = await admin.deleteUser({ userId });
    if (error) throw new Error(`The account could not be deleted: ${error.code ?? "unknown"}`);
  }
}
