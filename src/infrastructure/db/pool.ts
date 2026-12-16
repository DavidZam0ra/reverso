import { createDatabaseConnector } from "@aws-amplifygen3/db-js";
import { Pool } from "pg";

let poolPromise: Promise<Pool> | undefined;

/**
 * Shared node-postgres pool for the branch database. Server-only.
 *
 * Connections log in as `amplify_admin`, which bypasses RLS: user queries must
 * go through the user-scoped transaction helper, never through this pool directly.
 * Each new connection gets a short-lived IAM token from the Amplify connector.
 */
export function getPool(): Promise<Pool> {
  poolPromise ??= createDatabaseConnector()
    .pgConfig()
    .then((config) => new Pool(config))
    .catch((error: unknown) => {
      poolPromise = undefined;
      throw error;
    });
  return poolPromise;
}
