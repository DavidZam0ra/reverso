import type { DatabaseHealth } from "@/application/ports/database-health";
import { getPool } from "./pool";

export class PostgresDatabaseHealth implements DatabaseHealth {
  async ping(): Promise<void> {
    const pool = await getPool();
    await pool.query("select 1");
  }
}
