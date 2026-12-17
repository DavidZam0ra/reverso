import type { Client } from "pg";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { PostgresAiLedger } from "../../src/infrastructure/db/postgres-ai-ledger";
import { getPool } from "../../src/infrastructure/db/pool";
import { connectAsAdmin, createTestUser, deleteTestUser, LOCAL_ENDPOINT, type TestUser } from "./local-stack";

const NOW = new Date();
const USE = { inputTokens: 1000, outputTokens: 500, audioSeconds: 0, costUsd: 0.01 };
const PARSE = { feature: "parse", provider: "fake", model: "fake" } as const;
const THIS_MONTH = "date_trunc('month', now() at time zone 'utc')::date";

let admin: Client;
let user: TestUser;
let savedBudget: { limit_usd: string; spent_usd: string } | undefined;

beforeAll(async () => {
  process.env.AMPLIFY_BACKEND_URL = LOCAL_ENDPOINT;
  admin = await connectAsAdmin();
  user = await createTestUser();
  await admin.query(
    `insert into public.subscriptions (user_id, plan_id) select $1, id from public.plans where code = 'free'
     on conflict (user_id) do nothing`,
    [user.id],
  );
  const { rows } = await admin.query<{ limit_usd: string; spent_usd: string }>(
    `select limit_usd, spent_usd from private.ai_budget where month = ${THIS_MONTH}`,
  );
  savedBudget = rows[0];
});

beforeEach(async () => {
  await admin.query("delete from public.ai_usage where user_id = $1", [user.id]);
  await admin.query(`delete from private.ai_budget where month = ${THIS_MONTH}`);
});

afterAll(async () => {
  await admin.query(`delete from private.ai_budget where month = ${THIS_MONTH}`);
  if (savedBudget) {
    await admin.query(`insert into private.ai_budget (month, limit_usd, spent_usd) values (${THIS_MONTH}, $1, $2)`, [
      savedBudget.limit_usd,
      savedBudget.spent_usd,
    ]);
  }
  await deleteTestUser(user);
  await admin.end();
  await (await getPool()).end();
});

const spent = async () => {
  const { rows } = await admin.query<{ spent: number }>(
    `select spent_usd::float as spent from private.ai_budget where month = ${THIS_MONTH}`,
  );
  return rows[0]?.spent;
};
const usage = async () =>
  (await admin.query("select input_tokens, output_tokens, cost_usd_est::float as cost from public.ai_usage where user_id = $1", [user.id])).rows;

async function reserved(ledger: PostgresAiLedger): Promise<string> {
  const reservation = await ledger.reserve({ userId: user.id, ...PARSE }, USE, NOW);
  if ("refusedBy" in reservation) throw new Error(`Refused by ${reservation.refusedBy}`);
  return reservation.id;
}

describe("PostgresAiLedger", () => {
  it("replaces the expected cost with the real one", async () => {
    const ledger = new PostgresAiLedger(5);
    const id = await reserved(ledger);
    expect(await spent()).toBeCloseTo(0.01);
    await ledger.settle(id, { inputTokens: 100, outputTokens: 20, audioSeconds: 0, costUsd: 0.002 });
    expect(await spent()).toBeCloseTo(0.002);
    expect(await usage()).toEqual([{ input_tokens: 100, output_tokens: 20, cost: 0.002 }]);
  });

  it("gives everything back when nothing was used", async () => {
    const ledger = new PostgresAiLedger(5);
    await ledger.settle(await reserved(ledger), null);
    expect(await spent()).toBe(0);
    expect(await usage()).toEqual([]);
  });

  it("never goes over the cap of the app, also with requests at the same time", async () => {
    const ledger = new PostgresAiLedger(0.035);
    const answers = await Promise.all(
      Array.from({ length: 8 }, () => ledger.reserve({ userId: user.id, ...PARSE }, USE, NOW)),
    );
    expect(answers.filter((answer) => "id" in answer)).toHaveLength(3);
    expect(answers.find((answer) => "refusedBy" in answer)).toEqual({ refusedBy: "budget" });
    expect(await spent()).toBeCloseTo(0.03);
  });

  it("stops a person at the limit of their plan, where a transcription is not a request", async () => {
    const ledger = new PostgresAiLedger(5);
    const fill = (feature: string, count: number) =>
      admin.query(
        `insert into public.ai_usage (user_id, feature, provider, model, input_tokens)
         select $1, $2, 'fake', 'fake', 1 from generate_series(1, $3::int)`,
        [user.id, feature, count],
      );
    await fill("transcribe", 100);
    await fill("parse", 99);
    const answers = await Promise.all([1, 2, 3].map(() => ledger.reserve({ userId: user.id, ...PARSE }, USE, NOW)));
    expect(answers.filter((answer) => "id" in answer)).toHaveLength(1);
    expect(answers.filter((answer) => "refusedBy" in answer)).toEqual([{ refusedBy: "quota" }, { refusedBy: "quota" }]);
  });

  it("refuses who has no active plan", async () => {
    const stranger = { userId: "nobody", ...PARSE };
    expect(await new PostgresAiLedger(5).reserve(stranger, USE, NOW)).toEqual({ refusedBy: "quota" });
  });
});
