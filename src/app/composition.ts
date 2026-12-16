import type { DatabaseHealth } from "@/application/ports/database-health";
import { PostgresDatabaseHealth } from "@/infrastructure/db/postgres-database-health";

/** The only place that wires application ports to infrastructure adapters. */
export const databaseHealth: DatabaseHealth = new PostgresDatabaseHealth();
