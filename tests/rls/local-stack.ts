import { randomBytes, randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { createServerAdmin } from "@aws-amplifygen3/auth-js/server";
import { createDatabaseConnector } from "@aws-amplifygen3/db-js";
import { Client } from "pg";
import { z } from "zod";

/**
 * Helpers for the tests that need `aws amplifygen3 local run`. They call the Data API as real
 * users: SQL cannot stand in for a user, because amplify_admin bypasses RLS (ADR 0001).
 */
export const LOCAL_PUBLISHABLE_KEY = "hpk_v1.local";

function readLocalEndpoint(): string {
  const file = JSON.parse(readFileSync("amplify.local.json", "utf8")) as unknown;
  const { local } = z.object({ local: z.object({ endpoint: z.url() }) }).parse(file);
  // These tests create and delete users: never against a deployed backend.
  if (new URL(local.endpoint).hostname !== "localhost") {
    throw new Error(`The RLS tests only run on the local stack, not on ${local.endpoint}`);
  }
  return local.endpoint;
}

export const LOCAL_ENDPOINT = readLocalEndpoint();
const endpoint = LOCAL_ENDPOINT;
const auth = createServerAdmin({ baseUrl: `${endpoint}/auth` });

export interface TestUser {
  readonly id: string;
  readonly token: string;
}

export async function createTestUser(): Promise<TestUser> {
  const email = `rls-${randomUUID()}@example.com`;
  const password = randomBytes(24).toString("base64url");
  const headers = { apikey: LOCAL_PUBLISHABLE_KEY, "content-type": "application/json", origin: "http://localhost:3000" };

  const created = await auth.createUser({ name: "RLS test", email, password });
  if (!created.data.user) throw new Error(`Could not create the test user: ${JSON.stringify(created.error)}`);
  const { id } = created.data.user;
  // Nobody reads this inbox, and only a confirmed email can sign in.
  const { error } = await auth.updateUser({ userId: id, data: { emailVerified: true } });
  if (error) throw new Error(`Could not confirm the test user: ${JSON.stringify(error)}`);

  const signIn = await fetch(`${endpoint}/auth/sign-in/email`, {
    method: "POST",
    headers,
    body: JSON.stringify({ email, password }),
  });
  if (!signIn.ok) throw new Error(`Sign-in failed: ${signIn.status} ${await signIn.text()}`);

  const cookie = signIn.headers.getSetCookie().map((value) => value.split(";")[0]).join("; ");
  const response = await fetch(`${endpoint}/auth/token`, { headers: { ...headers, cookie } });
  const { token } = z.object({ token: z.string() }).parse(await response.json());
  return { id, token };
}

/** Deletes the account the way the app does, so the cascades are exercised too. */
export async function deleteTestUser(user: TestUser): Promise<void> {
  const { error } = await auth.deleteUser({ userId: user.id });
  if (error) throw new Error(`Could not delete the test user: ${JSON.stringify(error)}`);
}

export type Row = Record<string, unknown>;

export interface ApiResult {
  readonly status: number;
  readonly rows: Row[];
}

/** Calls the Data API as `user`, or signed out when it is null. */
export async function callDataApi(
  user: TestUser | null,
  method: "GET" | "POST" | "PATCH" | "DELETE",
  path: string,
  body?: Row,
): Promise<ApiResult> {
  const response = await fetch(`${endpoint}/rest/${path}`, {
    method,
    headers: {
      apikey: LOCAL_PUBLISHABLE_KEY,
      "content-type": "application/json",
      prefer: "return=representation",
      ...(user && { authorization: `Bearer ${user.token}` }),
    },
    body: body && JSON.stringify(body),
  });
  const payload = (await response.json().catch(() => null)) as unknown;
  return { status: response.status, rows: Array.isArray(payload) ? (payload as Row[]) : [] };
}

/** amplify_admin: prepares data users cannot write, and looks behind RLS. */
export async function connectAsAdmin(): Promise<Client> {
  const client = new Client(await createDatabaseConnector({ backendUrl: endpoint }).pgConfig());
  await client.connect();
  return client;
}
