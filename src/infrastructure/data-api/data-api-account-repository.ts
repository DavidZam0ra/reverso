import { z } from "zod";
import type { AccountRepository } from "@/application/ports/account-repository";
import type { Consent } from "@/domain/account/consent";
import type { DataApi } from "./data-api";

const IGNORE_DUPLICATES = "resolution=ignore-duplicates,return=minimal";

const consentRows = z.array(
  z
    .object({ kind: z.string(), version: z.string(), revoked_at: z.string().nullable() })
    .transform(({ kind, version, revoked_at }): Consent => ({ kind, version, revokedAt: revoked_at })),
);

export class DataApiAccountRepository implements AccountRepository {
  constructor(private readonly api: DataApi) {}

  async listConsents(): Promise<Consent[]> {
    return consentRows.parse(await this.api.request("consents?select=kind,version,revoked_at"));
  }

  async ensureProfile(): Promise<void> {
    // The owner is the column default, auth.uid(): never a value from the request.
    await this.api.request("profiles?on_conflict=user_id", { method: "POST", body: {}, prefer: IGNORE_DUPLICATES });
  }

  async acceptConsents(kinds: readonly string[], version: string): Promise<void> {
    await this.api.request("consents?on_conflict=user_id,kind,version", {
      method: "POST",
      body: kinds.map((kind) => ({ kind, version })),
      prefer: IGNORE_DUPLICATES,
    });
  }
}
