import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { RECORDING_TEMPLATES, SPORT_FAMILIES } from "../../src/domain/sports/sport-family";
import { callDataApi, createTestUser, deleteTestUser, type TestUser } from "./local-stack";

let user: TestUser;

beforeAll(async () => {
  user = await createTestUser();
});

afterAll(() => deleteTestUser(user));

describe("catalog", () => {
  it("offers at least 50 sports that cover every family and template", async () => {
    const { rows } = await callDataApi(user, "GET", "sports?owner_user_id=is.null&select=family,template");
    expect(rows.length).toBeGreaterThanOrEqual(50);
    expect(new Set(rows.map(({ family }) => family))).toEqual(new Set(SPORT_FAMILIES));
    expect(new Set(rows.map(({ template }) => template))).toEqual(new Set(RECORDING_TEMPLATES));
  });

  it("offers strength exercises", async () => {
    const { rows } = await callDataApi(user, "GET", "strength_exercises?owner_user_id=is.null&select=slug");
    expect(rows.length).toBeGreaterThanOrEqual(40);
  });
});

describe("free plan", () => {
  it("is assigned when the profile is created", async () => {
    expect((await callDataApi(user, "POST", "profiles", { display_name: "Atleta" })).status).toBe(201);
    const { rows } = await callDataApi(user, "GET", "subscriptions?select=status,plans(code)");
    expect(rows).toEqual([{ status: "active", plans: { code: "free" } }]);
  });
});
