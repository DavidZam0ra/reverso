import type { PoolClient } from "pg";
import type { AiCall, AiLedger, AiRefusalReason, AiUse, Reservation } from "@/application/ports/ai-ledger";
import { quotaMonthStart } from "@/domain/account/coach-usage";
import { getPool } from "./pool";

/** Keeps the quota of each user (`ai_usage`) and the cap of the whole app (`private.ai_budget`). */
export class PostgresAiLedger implements AiLedger {
  constructor(private readonly monthlyBudgetUsd: number) {}

  async reserve(call: AiCall, expected: AiUse, now: Date): Promise<Reservation> {
    const month = quotaMonthStart(now);
    return inTransaction(async (client) => {
      // One at a time per user, so two requests cannot both take the last one of the month.
      await client.query("select pg_advisory_xact_lock(hashtextextended('ai:' || $1, 0))", [call.userId]);
      const refusedBy = (await this.refusalOf(client, call.userId, month)) ?? (await this.takeBudget(client, expected.costUsd, month));
      if (refusedBy) return { refusedBy };
      const { rows } = await client.query<{ id: string }>(
        `insert into public.ai_usage (user_id, feature, provider, model, input_tokens, output_tokens, audio_seconds, cost_usd_est)
         values ($1, $2, $3, $4, $5, $6, $7, $8) returning id`,
        [call.userId, call.feature, call.provider, call.model, ...amountsOf(expected)],
      );
      const [row] = rows;
      if (!row) throw new Error("The reservation was not saved");
      return { id: row.id };
    });
  }

  async settle(reservationId: string, used: AiUse | null): Promise<void> {
    await inTransaction(async (client) => {
      const { rows } = await client.query<{ cost: string; month: string }>(
        `select cost_usd_est as cost, date_trunc('month', created_at at time zone 'utc')::date::text as month
         from public.ai_usage where id = $1 for update`,
        [reservationId],
      );
      // The account was deleted meanwhile; the budget keeps the expected cost.
      const [reserved] = rows;
      if (!reserved) return;
      if (used) {
        await client.query(
          `update public.ai_usage
           set input_tokens = $2, output_tokens = $3, audio_seconds = $4, cost_usd_est = $5, updated_at = now() where id = $1`,
          [reservationId, ...amountsOf(used)],
        );
      } else {
        await client.query("delete from public.ai_usage where id = $1", [reservationId]);
      }
      await client.query(
        "update private.ai_budget set spent_usd = greatest(0, spent_usd + $2::numeric - $3::numeric), updated_at = now() where month = $1",
        [reserved.month, used?.costUsd ?? 0, reserved.cost],
      );
    });
  }

  /** A voice note is transcribed and then read: it counts as one request, not two. */
  private async refusalOf(client: PoolClient, userId: string, month: Date): Promise<AiRefusalReason | null> {
    const { rows } = await client.query<{ has_quota: boolean }>(
      `select coalesce(sum(u.input_tokens + u.output_tokens), 0) < p.ai_monthly_quota_tokens
              and count(u.id) filter (where u.feature <> 'transcribe') < p.ai_monthly_quota_requests as has_quota
       from public.subscriptions s
       join public.plans p on p.id = s.plan_id
       left join public.ai_usage u on u.user_id = s.user_id and u.created_at >= $2
       where s.user_id = $1 and s.status = 'active'
       group by p.id`,
      [userId, month],
    );
    return rows[0]?.has_quota ? null : "quota";
  }

  private async takeBudget(client: PoolClient, costUsd: number, month: Date): Promise<AiRefusalReason | null> {
    const day = month.toISOString().slice(0, 10);
    await client.query(
      `insert into private.ai_budget (month, limit_usd) values ($1, $2)
       on conflict (month) do update set limit_usd = excluded.limit_usd, updated_at = now()`,
      [day, this.monthlyBudgetUsd],
    );
    const { rowCount } = await client.query(
      "update private.ai_budget set spent_usd = spent_usd + $2::numeric where month = $1 and spent_usd + $2::numeric <= limit_usd",
      [day, costUsd],
    );
    return rowCount === 1 ? null : "budget";
  }
}

const amountsOf = (use: AiUse) => [
  Math.round(use.inputTokens),
  Math.round(use.outputTokens),
  use.audioSeconds || null,
  use.costUsd,
];

async function inTransaction<T>(action: (client: PoolClient) => Promise<T>): Promise<T> {
  const client = await (await getPool()).connect();
  try {
    await client.query("begin");
    const result = await action(client);
    await client.query("commit");
    return result;
  } catch (error) {
    await client.query("rollback").catch(() => undefined);
    throw error;
  } finally {
    client.release();
  }
}
