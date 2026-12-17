import { Authentication } from "@/application/account/authentication";
import type { AccountRepository } from "@/application/ports/account-repository";
import type { AuthenticatedUser, AuthGateway } from "@/application/ports/auth-gateway";
import type { DatabaseHealth } from "@/application/ports/database-health";
import { AmplifyAuthGateway } from "@/infrastructure/auth/amplify-auth-gateway";
import { DataApi } from "@/infrastructure/data-api/data-api";
import { DataApiAccountRepository } from "@/infrastructure/data-api/data-api-account-repository";
import { PostgresDatabaseHealth } from "@/infrastructure/db/postgres-database-health";
import { PostgresRateLimiter } from "@/infrastructure/db/postgres-rate-limiter";

/** The only place that wires application ports to infrastructure adapters. */
export const databaseHealth: DatabaseHealth = new PostgresDatabaseHealth();
export const authGateway: AuthGateway = new AmplifyAuthGateway();
export const authentication = new Authentication(authGateway, new PostgresRateLimiter());

export function accountsOf(user: AuthenticatedUser): AccountRepository {
  return new DataApiAccountRepository(new DataApi(user.accessToken));
}
