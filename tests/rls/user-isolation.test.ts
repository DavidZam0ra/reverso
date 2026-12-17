import { randomUUID } from "node:crypto";
import type { Client } from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  callDataApi,
  connectAsAdmin,
  createTestUser,
  deleteTestUser,
  type Row,
  type TestUser,
} from "./local-stack";

const REFUSED = 409; // WRITE_CONFLICT: RLS, a foreign key or a check
const FORBIDDEN = 403; // no grant
const DAY = "2026-12-17";

/** Every record of one athlete, with the ids created on the client as the app does. */
function buildRecords(userId: string, sportId: string, exerciseId: string) {
  const ids = {
    sport: randomUUID(),
    exercise: randomUUID(),
    goal: randomUUID(),
    plan: randomUUID(),
    activity: randomUUID(),
    block: randomUUID(),
  };
  const rows: [table: string, row: Row][] = [
    ["profiles", { user_id: userId, display_name: "Atleta" }],
    ["consents", { id: randomUUID(), user_id: userId, kind: "privacy_policy", version: "test" }],
    ["sports", { id: ids.sport, owner_user_id: userId, slug: "custom", name_es: "Propio", family: "other", template: "basic" }],
    ["strength_exercises", { id: ids.exercise, owner_user_id: userId, slug: "custom", name_es: "Propio" }],
    ["user_sports", { user_id: userId, sport_id: sportId, is_primary: true }],
    ["goals", { id: ids.goal, athlete_id: userId, sport_id: sportId, name: "10K", start_date: DAY, event_date: "2027-01-10" }],
    ["goal_milestones", { id: randomUUID(), goal_id: ids.goal, description: "3×2000" }],
    ["planned_sessions", { id: ids.plan, athlete_id: userId, local_date: DAY, sport_id: sportId, goal_id: ids.goal }],
    // The custom sport is in use, so deleting the account has to delete both.
    ["activities", { id: ids.activity, athlete_id: userId, local_date: DAY, sport_id: ids.sport, planned_session_id: ids.plan }],
    ["activity_blocks", { id: ids.block, activity_id: ids.activity, position: 0 }],
    ["activity_reps", { id: randomUUID(), block_id: ids.block, position: 0, duration_s: 289 }],
    ["strength_sets", { id: randomUUID(), activity_id: ids.activity, exercise_id: exerciseId, position: 0, set_index: 0 }],
    ["calendar_periods", { id: randomUUID(), athlete_id: userId, start_date: DAY, end_date: DAY, kind: "travel" }],
    ["rest_rules", { id: randomUUID(), athlete_id: userId, weekdays: [1], valid_from: DAY }],
    ["capture_entries", { id: randomUUID(), user_id: userId, input: "text", transcript: "5 km", local_date: DAY }],
    ["ai_conversations", { id: randomUUID(), user_id: userId }],
  ];
  return { ids, rows };
}

type Records = ReturnType<typeof buildRecords>;

const TABLES = buildRecords("", "", "").rows.map(([table]) => table);

/** A filter for exactly this row, by its key. */
function keyFilter(table: string, row: Row): string {
  if (table === "profiles") return `user_id=eq.${row.user_id}`;
  if (table === "user_sports") return `user_id=eq.${row.user_id}&sport_id=eq.${row.sport_id}`;
  return `id=eq.${row.id}`;
}

let admin: Client;
let alice: TestUser;
let bob: TestUser;
let records: Records;
const sportId = randomUUID();
const exerciseId = randomUUID();

function aliceRow(table: string): Row {
  const row = records.rows.find(([name]) => name === table)?.[1];
  if (!row) throw new Error(`No test row for ${table}`);
  return row;
}

beforeAll(async () => {
  admin = await connectAsAdmin();
  await admin.query(
    "insert into public.sports (id, slug, name_es, family, template) values ($1, $2, 'Prueba', 'running', 'endurance')",
    [sportId, `rls_test_${Date.now()}`],
  );
  await admin.query("insert into public.strength_exercises (id, slug, name_es) values ($1, $2, 'Prueba')", [
    exerciseId,
    `rls_test_${Date.now()}`,
  ]);
  [alice, bob] = await Promise.all([createTestUser(), createTestUser()]);
  records = buildRecords(alice.id, sportId, exerciseId);
  for (const [table, row] of records.rows) {
    const { status } = await callDataApi(alice, "POST", table, row);
    expect(status, `Alice creates ${table}`).toBe(201);
  }
});

afterAll(async () => {
  for (const user of [alice, bob]) if (user) await deleteTestUser(user).catch(() => undefined);
  await admin.query("delete from public.sports where id = $1", [sportId]);
  await admin.query("delete from public.strength_exercises where id = $1", [exerciseId]);
  await admin.end();
});

describe.each(TABLES)("%s", (table) => {
  it("is readable by its owner only", async () => {
    const path = `${table}?${keyFilter(table, aliceRow(table))}`;
    expect((await callDataApi(alice, "GET", path)).rows).toHaveLength(1);
    expect(await callDataApi(bob, "GET", path)).toEqual({ status: 200, rows: [] });
  });

  it("refuses signed-out reads", async () => {
    expect((await callDataApi(null, "GET", table)).status).toBe(401);
  });

  it("cannot be changed or deleted by someone else", async () => {
    const path = `${table}?${keyFilter(table, aliceRow(table))}`;
    const change = table === "consents" ? { revoked_at: "2026-12-17T10:00:00Z" } : { created_at: "2000-01-01T00:00:00Z" };
    expect(await callDataApi(bob, "PATCH", path, change)).toEqual({ status: 200, rows: [] });
    const deletion = await callDataApi(bob, "DELETE", path);
    expect([200, FORBIDDEN]).toContain(deletion.status);
    expect(deletion.rows).toEqual([]);
    expect((await callDataApi(alice, "GET", path)).rows).toHaveLength(1);
  });

  it("cannot be created in the name of someone else", async () => {
    const forged: Row = { ...aliceRow(table) };
    // A new key, so the refusal comes from RLS and not from the primary key.
    if ("id" in forged) forged.id = randomUUID();
    if ("slug" in forged) forged.slug = "forged";
    if ("version" in forged) forged.version = "forged";
    expect((await callDataApi(bob, "POST", table, forged)).status).toBe(REFUSED);
  });
});

describe("links between records", () => {
  const activityOf = (user: TestUser, extra: Row): Row => ({
    id: randomUUID(),
    athlete_id: user.id,
    local_date: DAY,
    sport_id: sportId,
    ...extra,
  });

  it("refuses an activity linked to the plan of someone else", async () => {
    const row = activityOf(bob, { planned_session_id: records.ids.plan });
    expect((await callDataApi(bob, "POST", "activities", row)).status).toBe(REFUSED);
  });

  it("refuses the custom sport of someone else", async () => {
    const row = activityOf(bob, { sport_id: records.ids.sport });
    expect((await callDataApi(bob, "POST", "activities", row)).status).toBe(REFUSED);
  });

  it("refuses the custom exercise of someone else", async () => {
    const activity = activityOf(bob, {});
    expect((await callDataApi(bob, "POST", "activities", activity)).status).toBe(201);
    const set = { activity_id: activity.id, exercise_id: records.ids.exercise, position: 0, set_index: 0 };
    expect((await callDataApi(bob, "POST", "strength_sets", set)).status).toBe(REFUSED);
  });

  it("refuses a milestone achieved with the activity of someone else", async () => {
    const goal = { id: randomUUID(), athlete_id: bob.id, sport_id: sportId, name: "Media", start_date: DAY, event_date: "2027-01-31" };
    expect((await callDataApi(bob, "POST", "goals", goal)).status).toBe(201);
    const milestone = { goal_id: goal.id, description: "Hito", activity_id: records.ids.activity };
    expect((await callDataApi(bob, "POST", "goal_milestones", milestone)).status).toBe(REFUSED);
  });

  it("refuses handing a record over to someone else", async () => {
    const path = `activities?id=eq.${records.ids.activity}`;
    expect((await callDataApi(alice, "PATCH", path, { athlete_id: bob.id })).status).toBe(REFUSED);
  });
});

describe("what users cannot write", () => {
  it.each(["subscriptions", "ai_usage", "plans", "raw_imports", "ai_messages", "ai_suggestions"])(
    "%s is read-only",
    async (table) => {
      expect((await callDataApi(alice, "GET", table)).status).toBe(200);
      expect((await callDataApi(alice, "POST", table, { id: randomUUID() })).status).toBe(FORBIDDEN);
    },
  );

  it.each(["organizations", "memberships"])("%s is closed until teams exist", async (table) => {
    expect((await callDataApi(alice, "GET", table)).status).toBe(FORBIDDEN);
  });

  it.each(["integration_accounts", "rate_limits", "ai_budget"])("%s is not served", async (table) => {
    expect((await callDataApi(alice, "GET", table)).status).toBe(404);
  });

  it("the sports of the system", async () => {
    const path = `sports?id=eq.${sportId}`;
    expect((await callDataApi(alice, "GET", path)).rows).toHaveLength(1);
    expect((await callDataApi(alice, "PATCH", path, { name_es: "Mío" })).rows).toEqual([]);
    const system = { slug: "fake_system", name_es: "Falso", family: "other", template: "basic", owner_user_id: null };
    expect((await callDataApi(alice, "POST", "sports", system)).status).toBe(REFUSED);
  });

  it("the date a consent was accepted", async () => {
    const backdated = { kind: "marketing", version: "test", accepted_at: "2000-01-01T00:00:00Z" };
    expect((await callDataApi(alice, "POST", "consents", backdated)).status).toBe(FORBIDDEN);
    const path = `consents?id=eq.${aliceRow("consents").id}`;
    expect((await callDataApi(alice, "PATCH", path, { version: "other" })).status).toBe(FORBIDDEN);
  });
});

describe("schema", () => {
  it("has row level security on every table", async () => {
    const { rows } = await admin.query(
      `select c.relname from pg_class c join pg_namespace n on n.oid = c.relnamespace
       where n.nspname in ('public', 'private') and c.relkind = 'r' and not c.relrowsecurity`,
    );
    expect(rows).toEqual([]);
  });

  it("deletes everything with the account", async () => {
    await deleteTestUser(alice);
    for (const [table, row] of records.rows) {
      const [column, value] = "id" in row ? ["id", row.id] : ["user_id", row.user_id];
      const { rowCount } = await admin.query(`select 1 from public.${table} where ${column} = $1`, [value]);
      expect(rowCount, table).toBe(0);
    }
  });
});
