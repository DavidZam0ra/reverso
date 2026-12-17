import { z } from "zod";
import type { TrainingHistory } from "@/application/ports/training-history";
import type { Activity } from "@/domain/activities/activity";
import type { DataApi } from "./data-api";
import { ACTIVITY_COLUMNS, ACTIVITY_DETAIL_ORDER, activityRow } from "./data-api-calendar-repository";

const PAGE_SIZE = 500;

const activityRows = z.array(activityRow);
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
