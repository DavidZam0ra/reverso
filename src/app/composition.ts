import { Authentication } from "@/application/account/authentication";
import type { AccountRepository } from "@/application/ports/account-repository";
import type { AuthenticatedUser, AuthGateway } from "@/application/ports/auth-gateway";
import type { CalendarRepository } from "@/application/ports/calendar-repository";
import type { ClientChangeStore } from "@/application/ports/client-change-store";
import type { DatabaseHealth } from "@/application/ports/database-health";
import type { AccountEraser, PersonalDataSource } from "@/application/ports/personal-data";
import type { ProfileRepository } from "@/application/ports/profile-repository";
import type { RateLimiter } from "@/application/ports/rate-limiter";
import type { TrainingHistory } from "@/application/ports/training-history";
import { AmplifyAccountEraser } from "@/infrastructure/auth/amplify-account-eraser";
import { AmplifyAuthGateway } from "@/infrastructure/auth/amplify-auth-gateway";
import { DataApi } from "@/infrastructure/data-api/data-api";
import { DataApiAccountRepository } from "@/infrastructure/data-api/data-api-account-repository";
import { DataApiCalendarRepository } from "@/infrastructure/data-api/data-api-calendar-repository";
import { DataApiClientChangeStore } from "@/infrastructure/data-api/data-api-client-change-store";
import { DataApiPersonalData } from "@/infrastructure/data-api/data-api-personal-data";
import { DataApiProfileRepository } from "@/infrastructure/data-api/data-api-profile-repository";
import { DataApiTrainingHistory } from "@/infrastructure/data-api/data-api-training-history";
import { PostgresDatabaseHealth } from "@/infrastructure/db/postgres-database-health";
import { PostgresRateLimiter } from "@/infrastructure/db/postgres-rate-limiter";

/** The only place that wires application ports to infrastructure adapters. */
export const databaseHealth: DatabaseHealth = new PostgresDatabaseHealth();
export const authGateway: AuthGateway = new AmplifyAuthGateway();
export const rateLimiter: RateLimiter = new PostgresRateLimiter();
export const authentication = new Authentication(authGateway, rateLimiter);
export const accountEraser: AccountEraser = new AmplifyAccountEraser();

export function accountsOf(user: AuthenticatedUser): AccountRepository {
  return new DataApiAccountRepository(new DataApi(user.accessToken));
}

export function profileOf(user: AuthenticatedUser): ProfileRepository {
  return new DataApiProfileRepository(new DataApi(user.accessToken));
}

export function calendarOf(user: AuthenticatedUser): CalendarRepository {
  return new DataApiCalendarRepository(new DataApi(user.accessToken), user.id);
}

export function changesOf(user: AuthenticatedUser): ClientChangeStore {
  return new DataApiClientChangeStore(new DataApi(user.accessToken));
}

export function personalDataOf(user: AuthenticatedUser): PersonalDataSource {
  return new DataApiPersonalData(new DataApi(user.accessToken));
}

export function trainingHistoryOf(user: AuthenticatedUser): TrainingHistory {
  return new DataApiTrainingHistory(new DataApi(user.accessToken), user.id);
}
