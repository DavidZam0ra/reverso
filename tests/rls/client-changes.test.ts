import { randomUUID } from "node:crypto";
import type { Client } from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { PERSONAL_TABLES } from "../../src/infrastructure/data-api/data-api-personal-data";
import { callDataApi, connectAsAdmin, createTestUser, deleteTestUser, type Row, type TestUser } from "./local-stack";

const at = (minute: number) => `2030-01-01T10:${String(minute).padStart(2, "0")}:00Z`;
const past = (minute: number) => at(minute).replace("2030", "2026");

let admin: Client;
let alice: TestUser;
let bob: TestUser;
let sportId: string;

beforeAll(async () => {
  admin = await connectAsAdmin();
  [alice, bob] = await Promise.all([createTestUser(), createTestUser()]);
  for (const user of [alice, bob]) expect((await callDataApi(user, "POST", "profiles", {})).status).toBe(201);
  sportId = String((await callDataApi(alice, "GET", "sports?slug=eq.boxing&select=id")).rows[0]?.id);
  // The profile was created now; the tests edit it at dates of the past.
  await admin.query("update public.profiles set edited_at = '2000-01-01' where user_id = any($1)", [[alice.id, bob.id]]);
});

afterAll(async () => {
  for (const user of [alice, bob]) if (user) await deleteTestUser(user).catch(() => undefined);
  await admin.end();
});

async function apply(user: TestUser | null, ...changes: Row[]) {
  const p_changes = changes.map((change) => ({ id: randomUUID(), ...change }));
  const { status, rows } = await callDataApi(user, "POST", "rpc/apply_client_changes", { p_changes });
  return { status, results: rows.map(({ result }) => result) };
}

const sport = (edited_at: string, extra: Row = {}): Row => ({
  entity: "user_sports",
  edited_at,
  sport_id: sportId,
  is_primary: false,
  is_removed: false,
  ...extra,
});

const readSport = async (user: TestUser) => (await callDataApi(user, "GET", `user_sports?sport_id=eq.${sportId}`)).rows[0];

describe("apply_client_changes", () => {
  it("keeps the latest edit, whatever the order of arrival", async () => {
    expect((await apply(alice, sport(past(5), { is_primary: true }))).results).toEqual(["applied"]);
    expect((await apply(alice, sport(past(4)))).results).toEqual(["stale"]);
    expect(await readSport(alice)).toMatchObject({ is_primary: true, deleted_at: null });
  });

  it("does not bring a removed sport back with an older edit", async () => {
    expect((await apply(alice, sport(past(10), { is_removed: true }))).results).toEqual(["applied"]);
    expect((await apply(alice, sport(past(9)))).results).toEqual(["stale"]);
    expect((await readSport(alice))?.deleted_at).not.toBeNull();
    expect((await apply(alice, sport(past(11)))).results).toEqual(["applied"]);
    expect((await readSport(alice))?.deleted_at).toBeNull();
  });

  it("answers the same when a change is sent twice", async () => {
    expect((await apply(alice, sport(past(20)))).results).toEqual(["applied"]);
    expect((await apply(alice, sport(past(20)))).results).toEqual(["applied"]);
  });

  it("does not let a clock ahead of time win forever", async () => {
    await apply(bob, sport(at(0)));
    expect(new Date(String((await readSport(bob))?.edited_at)).getTime()).toBeLessThanOrEqual(Date.now() + 5_000);
  });

  it("changes only the profile of the caller", async () => {
    const change = { entity: "profile_preferences", edited_at: past(1), display_name: "Ana", timezone: "Europe/Madrid" };
    expect((await apply(alice, { ...change, user_id: bob.id })).results).toEqual(["applied"]);
    const nameOf = async (user: TestUser) => (await callDataApi(user, "GET", "profiles")).rows[0]?.display_name;
    expect(await nameOf(alice)).toBe("Ana");
    expect(await nameOf(bob)).toBeNull();
  });

  it("rejects the custom sport of someone else and still saves the rest", async () => {
    const custom = { id: randomUUID(), owner_user_id: bob.id, slug: "mine", name_es: "Mío", family: "other", template: "basic" };
    expect((await callDataApi(bob, "POST", "sports", custom)).status).toBe(201);
    const { results } = await apply(
      alice,
      sport(past(30), { sport_id: custom.id }),
      sport(past(30), { sport_id: randomUUID() }),
      { entity: "subscriptions", edited_at: past(30) },
      sport(past(30)),
    );
    expect(results).toEqual(["rejected", "rejected", "rejected", "applied"]);
  });

  it("refuses signed-out callers and oversized batches", async () => {
    expect((await apply(null, sport(past(40)))).status).toBe(401);
    expect((await apply(alice, ...Array.from({ length: 51 }, () => sport(past(40))))).status).toBeGreaterThanOrEqual(400);
  });
});

it("the export covers every table with data of a user", async () => {
  const withoutUserData = ["plans", "organizations", "memberships"];
  const { rows } = await admin.query<{ name: string }>(
    "select relname as name from pg_class where relnamespace = 'public'::regnamespace and relkind = 'r'",
  );
  const expected = rows.map(({ name }) => name).filter((name) => !withoutUserData.includes(name));
  expect(Object.keys(PERSONAL_TABLES).sort()).toEqual(expected.sort());
});

describe("apply_client_changes with calendar records", () => {
  const TABLES = ["planned_sessions", "calendar_periods", "rest_rules", "activities", "goals"] as const;
  const recordOf = (table: (typeof TABLES)[number]): Row =>
    ({
      planned_sessions: { local_date: "2026-12-18", sport_id: sportId, title: "Rodaje", structure: [{ reps: 5 }] },
      calendar_periods: { start_date: "2026-12-20", end_date: "2026-12-24", kind: "travel", label: "Madrid" },
      rest_rules: { kind: "rest", weekdays: [1, 4], valid_from: "2026-12-14", valid_to: null },
      activities: { local_date: "2026-12-18", sport_id: sportId, timezone: "Europe/Madrid", source: "manual", rpe: 7 },
      goals: { name: "10K", sport_id: sportId, event_date: "2027-01-10", start_date: "2026-12-01", priority: "main", status: "active" },
    })[table];
  const put = (entity: string, record_id: string, edited_at: string, record: Row): Row => ({
    entity, record_id, edited_at, is_removed: false, record,
  });
  const remove = (entity: string, record_id: string, edited_at: string): Row => ({
    entity, record_id, edited_at, is_removed: true, record: null,
  });
  const read = async (user: TestUser, table: string, id: string) =>
    (await callDataApi(user, "GET", `${table}?id=eq.${id}`)).rows[0];

  describe.each(TABLES)("%s", (table) => {
    it("creates, edits, removes and restores a record, and the latest edit wins", async () => {
      const id = randomUUID();
      expect((await apply(alice, put(table, id, past(5), recordOf(table)))).results).toEqual(["applied"]);
      expect(await read(alice, table, id)).toMatchObject({ ...recordOf(table), athlete_id: alice.id, deleted_at: null });
      expect((await apply(alice, put(table, id, past(4), recordOf(table)))).results).toEqual(["stale"]);
      expect((await apply(alice, remove(table, id, past(3)))).results).toEqual(["stale"]);
      expect((await apply(alice, remove(table, id, past(6)))).results).toEqual(["applied"]);
      expect((await read(alice, table, id))?.deleted_at).not.toBeNull();
      expect((await apply(alice, put(table, id, past(7), recordOf(table)))).results).toEqual(["applied"]);
      expect((await read(alice, table, id))?.deleted_at).toBeNull();
    });

    it("accepts the removal of a record that never arrived", async () => {
      expect((await apply(alice, remove(table, randomUUID(), past(5)))).results).toEqual(["applied"]);
    });

    it("does not touch the record of someone else, nor take its place", async () => {
      const id = randomUUID();
      await apply(bob, put(table, id, past(5), recordOf(table)));
      const before = await read(bob, table, id);
      expect((await apply(alice, put(table, id, past(9), recordOf(table)))).results).toEqual(["rejected"]);
      await apply(alice, remove(table, id, past(9)));
      expect(await read(bob, table, id)).toEqual(before);
      expect(await read(alice, table, id)).toBeUndefined();
    });

    it("ignores an owner sent inside the record", async () => {
      const id = randomUUID();
      await apply(alice, put(table, id, past(5), { ...recordOf(table), athlete_id: bob.id }));
      expect((await read(alice, table, id))?.athlete_id).toBe(alice.id);
    });
  });

  it("rejects values that do not fit and still saves the rest", async () => {
    const session = recordOf("planned_sessions");
    const { results } = await apply(
      alice,
      put("planned_sessions", randomUUID(), past(5), { ...session, local_date: "not a date" }),
      put("planned_sessions", randomUUID(), past(5), { ...session, goal_id: randomUUID() }),
      put("planned_sessions", randomUUID(), past(5), { ...session, local_date: null }),
      put("planned_sessions", randomUUID(), past(5), session),
    );
    expect(results).toEqual(["rejected", "rejected", "rejected", "applied"]);
  });

  describe("with details", () => {
    const detail = async (id: string) =>
      (await callDataApi(alice, "GET", `activities?id=eq.${id}&select=activity_blocks(label,activity_reps(duration_s)),strength_sets(reps,weight_kg,rest_s)`)).rows[0];

    it("replaces the series and the sets of an activity", async () => {
      const id = randomUUID();
      const exerciseId = String((await callDataApi(alice, "GET", "strength_exercises?slug=eq.back_squat&select=id")).rows[0]?.id);
      const first = {
        ...recordOf("activities"),
        blocks: [{ label: "5×1000", restS: 90, reps: [{ distanceM: 1000, durationS: 289 }, { distanceM: 1000, durationS: 285 }] }],
        sets: [{ exerciseId, reps: 8, weightKg: 60, restS: 120 }, { exerciseId, reps: 7, weightKg: 60 }],
      };
      expect((await apply(alice, put("activities", id, past(5), first))).results).toEqual(["applied"]);
      expect(await detail(id)).toEqual({
        activity_blocks: [{ label: "5×1000", activity_reps: [{ duration_s: 289 }, { duration_s: 285 }] }],
        strength_sets: [{ reps: 8, weight_kg: 60, rest_s: 120 }, { reps: 7, weight_kg: 60, rest_s: null }],
      });
      // An older edit changes nothing, not even the details.
      await apply(alice, put("activities", id, past(4), { ...first, blocks: [], sets: [] }));
      expect((await detail(id))?.strength_sets).toHaveLength(2);
      await apply(alice, put("activities", id, past(6), { ...first, blocks: [], sets: [] }));
      expect(await detail(id)).toEqual({ activity_blocks: [], strength_sets: [] });
    });

    it("saves nothing of an activity with a set that does not fit", async () => {
      const id = randomUUID();
      const record = { ...recordOf("activities"), sets: [{ exerciseId: randomUUID(), reps: 8 }] };
      expect((await apply(alice, put("activities", id, past(5), record))).results).toEqual(["rejected"]);
      expect(await read(alice, "activities", id)).toBeUndefined();
    });

    it("links an activity only to a plan of the same person", async () => {
      const [mine, theirs] = [randomUUID(), randomUUID()];
      await apply(alice, put("planned_sessions", mine, past(5), recordOf("planned_sessions")));
      await apply(bob, put("planned_sessions", theirs, past(5), recordOf("planned_sessions")));
      const linkedTo = (planned_session_id: string) =>
        put("activities", randomUUID(), past(6), { ...recordOf("activities"), planned_session_id });
      expect((await apply(alice, linkedTo(mine), linkedTo(theirs))).results).toEqual(["applied", "rejected"]);
    });

    it("does not import the same file twice", async () => {
      const record = { ...recordOf("activities"), source: "fit_upload", external_id: "watch-1" };
      const results = await apply(alice, ...[1, 2].map(() => put("activities", randomUUID(), past(5), record)));
      expect(results.results).toEqual(["applied", "rejected"]);
    });

    it("replaces the milestones of a goal", async () => {
      const id = randomUUID();
      const milestones = [{ description: "3×2000 a 4:48", dueDate: "2026-12-20", isAchieved: true }];
      await apply(alice, put("goals", id, past(5), { ...recordOf("goals"), milestones }));
      const rows = async () => (await callDataApi(alice, "GET", `goal_milestones?goal_id=eq.${id}`)).rows;
      expect(await rows()).toEqual([expect.objectContaining({ description: "3×2000 a 4:48", due_date: "2026-12-20" })]);
      expect((await rows())[0]?.achieved_at).not.toBeNull();
      await apply(alice, put("goals", id, past(6), { ...recordOf("goals"), milestones: [] }));
      expect(await rows()).toEqual([]);
    });
  });

  it("creates custom sports and exercises, and never edits those of the system or of others", async () => {
    const id = randomUUID();
    const custom = { name: "Kitesurf nocturno", family: "water", template: "basic" };
    expect((await apply(alice, put("custom_sports", id, past(5), custom))).results).toEqual(["applied"]);
    expect(await read(alice, "sports", id)).toMatchObject({ name_es: custom.name, owner_user_id: alice.id });
    expect((await apply(bob, put("custom_sports", id, past(6), { ...custom, name: "Robado" }))).results).toEqual(["rejected"]);
    expect((await apply(alice, put("custom_sports", sportId, past(6), custom))).results).toEqual(["rejected"]);
    await apply(bob, remove("custom_sports", id, past(7)));
    await apply(bob, remove("custom_sports", sportId, past(7)));
    expect(await read(alice, "sports", id)).toMatchObject({ name_es: custom.name, is_active: true });
    expect(await read(alice, "sports", sportId)).toMatchObject({ name_es: "Boxeo", is_active: true });

    const exercise = randomUUID();
    expect((await apply(alice, put("strength_exercises", exercise, past(5), { name: "Trineo" }))).results).toEqual(["applied"]);
    expect(await read(bob, "strength_exercises", exercise)).toBeUndefined();
  });
});
