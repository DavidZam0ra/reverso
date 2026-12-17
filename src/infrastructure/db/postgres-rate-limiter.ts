import { createHash } from "node:crypto";
import type { RateLimit, RateLimiter } from "@/application/ports/rate-limiter";
import { getPool } from "./pool";

const KEEP_WINDOWS_FOR = "1 day";

/** Fixed-window counter shared by every server instance. */
export class PostgresRateLimiter implements RateLimiter {
  async allow({ action, maxHits, windowSeconds }: RateLimit, subject: string): Promise<boolean> {
    const pool = await getPool();
    // Hashed so the table holds no email addresses.
    const key = `${action}:${createHash("sha256").update(subject).digest("hex")}`;
    const { rows } = await pool.query<{ hits: number }>(
      `insert into private.rate_limits (key, window_start)
       values ($1, to_timestamp(floor(extract(epoch from now()) / $2::int) * $2::int))
       on conflict (key, window_start) do update set hits = private.rate_limits.hits + 1
       returning hits`,
      [key, windowSeconds],
    );
    const hits = rows[0]?.hits ?? 1;
    // The first hit of a window cleans up, so the table needs no scheduled job.
    if (hits === 1) await pool.query("delete from private.rate_limits where window_start < now() - $1::interval", [KEEP_WINDOWS_FOR]);
    return hits <= maxHits;
  }
}
