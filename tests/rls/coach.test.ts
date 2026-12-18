import type { Client } from "pg";
import type { LocalDate } from "../../src/domain/shared/local-date";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { PostgresCoachStore } from "../../src/infrastructure/db/postgres-coach-store";
import { DataApiCoachArchive } from "../../src/infrastructure/data-api/data-api-coach-archive";
import { DataApi } from "../../src/infrastructure/data-api/data-api";
import { getPool } from "../../src/infrastructure/db/pool";
import { callDataApi, connectAsAdmin, createTestUser, deleteTestUser, LOCAL_ENDPOINT, LOCAL_PUBLISHABLE_KEY, type TestUser } from "./local-stack";

let admin: Client;
let ana: TestUser;
let bea: TestUser;
const store = new PostgresCoachStore();

const plan = (sportId: string) => ({
  localDate: "2026-12-21" as LocalDate,
  sportId,
  title: "Rodaje suave",
  blocks: [],
  targetDurationS: 2700,
  targetDistanceM: null,
  targetPaceSPerKm: null,
  notes: null,
  goalId: null,
  outcomeOverride: null,
  outcomeReason: null,
  outcomeReasonCategory: null,
});

beforeAll(async () => {
  process.env.AMPLIFY_BACKEND_URL = LOCAL_ENDPOINT;
  process.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY = LOCAL_PUBLISHABLE_KEY;
  admin = await connectAsAdmin();
  [ana, bea] = await Promise.all([createTestUser(), createTestUser()]);
});

afterAll(async () => {
  await Promise.all([deleteTestUser(ana), deleteTestUser(bea)]);
  await admin.end();
  await (await getPool()).end();
});

const runId = async () => (await admin.query<{ id: string }>("select id from public.sports where slug = 'running'")).rows[0]!.id;

describe("coach store", () => {
  it("keeps each conversation for its owner", async () => {
    const id = await store.startConversation(ana.id, "¿Qué hago?");
    await store.append(ana.id, id, [
      { role: "user", content: "¿Qué hago?" },
      { role: "assistant", content: "Rodaje suave." },
    ]);
    expect(await store.recentMessages(ana.id, id, 10)).toEqual([
      { role: "user", content: "¿Qué hago?" },
      { role: "assistant", content: "Rodaje suave." },
    ]);

    expect(await store.recentMessages(bea.id, id, 10)).toBeNull();
    await store.append(bea.id, id, [{ role: "user", content: "Me cuelo" }]);
    expect(await store.recentMessages(ana.id, id, 10)).toHaveLength(2);

    const archive = (user: TestUser) => new DataApiCoachArchive(new DataApi(user.token));
    expect(await archive(ana).latestConversation(10)).toMatchObject({ id, messages: [{ content: "¿Qué hago?" }, { content: "Rodaje suave." }] });
    expect(await archive(bea).latestConversation(10)).toBeNull();
  });

  it("lets only the owner answer a proposal, once", async () => {
    const [suggestion] = await store.suggest(ana.id, [plan(await runId())]);
    const archive = (user: TestUser) => new DataApiCoachArchive(new DataApi(user.token));
    expect(await archive(bea).openSuggestions(10)).toEqual([]);
    expect(await archive(bea).answer(suggestion!.id, "rejected")).toBe(false);
    expect((await archive(ana).openSuggestions(10)).map(({ id }) => id)).toEqual([suggestion!.id]);

    // The user cannot write proposals of their own.
    const written = await callDataApi(ana, "POST", "ai_suggestions", { athlete_id: ana.id, kind: "session", payload: {} });
    expect(written.status).toBeGreaterThanOrEqual(400);

    expect(await archive(ana).answer(suggestion!.id, "rejected")).toBe(true);
    expect(await archive(ana).answer(suggestion!.id, "accepted")).toBe(false);
    expect(await archive(ana).openSuggestions(10)).toEqual([]);
  });
});
