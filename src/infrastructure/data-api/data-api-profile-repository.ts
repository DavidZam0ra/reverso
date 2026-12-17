import { z } from "zod";
import type { ProfileRepository } from "@/application/ports/profile-repository";
import type { CoachUsage } from "@/domain/account/coach-usage";
import { RECORDING_TEMPLATES, SPORT_FAMILIES } from "@/domain/sports/sport-family";
import type { DataApi } from "./data-api";

const preferenceRows = z.tuple([z.object({ display_name: z.string().nullable(), timezone: z.string() })]);
const sportRows = z.array(
  z
    .object({
      id: z.uuid(),
      name_es: z.string(),
      family: z.enum(SPORT_FAMILIES),
      template: z.enum(RECORDING_TEMPLATES),
      extra_fields: z
        .array(
          z
            .object({ key: z.string(), type: z.enum(["int", "bool"]), label_es: z.string() })
            .transform(({ key, type, label_es }) => ({ key, type, label: label_es })),
        )
        .catch([]),
      fit_sport: z.string().nullable(),
      fit_sub_sport: z.string().nullable(),
      owner_user_id: z.string().nullable(),
    })
    .transform((row) => ({
      id: row.id,
      name: row.name_es,
      family: row.family,
      template: row.template,
      extraFields: row.extra_fields,
      fit: row.fit_sport ? { sport: row.fit_sport, subSport: row.fit_sub_sport ?? "generic" } : null,
      isCustom: row.owner_user_id !== null,
    })),
);
const chosenRows = z.array(z.object({ sport_id: z.uuid(), is_primary: z.boolean() }));
const usageRows = z.array(z.object({ feature: z.string(), input_tokens: z.number(), output_tokens: z.number() }));
const planRows = z.tuple([
  z.object({
    plans: z.object({
      name: z.string(),
      ai_monthly_quota_tokens: z.number(),
      ai_monthly_quota_requests: z.number(),
    }),
  }),
]);

export class DataApiProfileRepository implements ProfileRepository {
  constructor(private readonly api: DataApi) {}

  async getPreferences() {
    const [row] = preferenceRows.parse(await this.api.request("profiles?select=display_name,timezone"));
    return { displayName: row.display_name, timezone: row.timezone };
  }

  async listCatalog() {
    const columns = "id,name_es,family,template,extra_fields,fit_sport,fit_sub_sport,owner_user_id";
    return sportRows.parse(await this.api.request(`sports?select=${columns}&is_active=is.true&order=name_es`));
  }

  async listChosenSports() {
    const rows = chosenRows.parse(await this.api.request("user_sports?select=sport_id,is_primary&deleted_at=is.null"));
    return rows.map(({ sport_id, is_primary }) => ({ sportId: sport_id, isPrimary: is_primary }));
  }

  async getCoachUsage(since: Date): Promise<CoachUsage> {
    const [plan, usage] = await Promise.all([
      this.api.request("subscriptions?select=plans(name,ai_monthly_quota_tokens,ai_monthly_quota_requests)"),
      // One read returns up to 1,000 rows, far over the monthly requests of the free plan.
      this.api.request(`ai_usage?select=feature,input_tokens,output_tokens&created_at=gte.${since.toISOString()}`),
    ]);
    const [{ plans }] = planRows.parse(plan);
    const rows = usageRows.parse(usage);
    return {
      planName: plans.name,
      usedTokens: rows.reduce((total, row) => total + row.input_tokens + row.output_tokens, 0),
      // A voice note is transcribed and then read: it is one request.
      usedRequests: rows.filter(({ feature }) => feature !== "transcribe").length,
      quotaTokens: plans.ai_monthly_quota_tokens,
      quotaRequests: plans.ai_monthly_quota_requests,
    };
  }
}
