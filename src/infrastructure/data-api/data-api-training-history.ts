import { z } from "zod";
import type { TrainingHistory } from "@/application/ports/training-history";
import type { Activity } from "@/domain/activities/activity";
import type { WorkoutKey } from "@/domain/activities/imported-workout";
import type { DataApi } from "./data-api";
import { ACTIVITY_COLUMNS, ACTIVITY_DETAIL_ORDER, activityRow } from "./data-api-calendar-repository";

const PAGE_SIZE = 500;

const activityRows = z.array(activityRow);
const keyRows = z.array(
  z
    .object({ external_id: z.string().nullable(), started_at: z.string().nullable() })
    .transform(({ external_id, started_at }) => ({
      externalId: external_id,
      startedAt: started_at === null ? null : new Date(started_at).toISOString(),
    })),
);
const KEYS_PAGE_SIZE = 1000;
const namedRows = z.array(z.object({ id: z.uuid(), name_es: z.string() }));

export class DataApiTrainingHistory implements TrainingHistory {
  constructor(
    private readonly api: DataApi,
    private readonly athleteId: string,
  ) {}

  async *activityPages(): AsyncGenerator<Activity[]> {
    const query =
      `activities?select=${ACTIVITY_COLUMNS}&athlete_id=eq.${encodeURIComponent(this.athleteId)}&deleted_at=is.null` +
      `&order=local_date,started_at,created_at,id&${ACTIVITY_DETAIL_ORDER}&limit=${PAGE_SIZE}`;
    for (let offset = 0; ; offset += PAGE_SIZE) {
      const page = activityRows.parse(await this.api.request(`${query}&offset=${offset}`));
      yield page;
      if (page.length < PAGE_SIZE) return;
    }
  }

  async workoutKeys(): Promise<WorkoutKey[]> {
    const query =
      `activities?select=external_id,started_at&athlete_id=eq.${encodeURIComponent(this.athleteId)}` +
      `&or=(external_id.not.is.null,started_at.not.is.null)&order=id&limit=${KEYS_PAGE_SIZE}`;
    const keys: WorkoutKey[] = [];
    for (let offset = 0; ; offset += KEYS_PAGE_SIZE) {
      const page = keyRows.parse(await this.api.request(`${query}&offset=${offset}`));
      keys.push(...page);
      if (page.length < KEYS_PAGE_SIZE) return keys;
    }
  }

  sportNames() {
    return this.names("sports");
  }

  exerciseNames() {
    return this.names("strength_exercises");
  }

  private async names(table: string): Promise<ReadonlyMap<string, string>> {
    const rows = namedRows.parse(await this.api.request(`${table}?select=id,name_es`));
    return new Map(rows.map(({ id, name_es }) => [id, name_es]));
  }
}
