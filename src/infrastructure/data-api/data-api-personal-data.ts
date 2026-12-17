import type { PersonalDataSection, PersonalDataSource } from "@/application/ports/personal-data";
import type { DataApi } from "./data-api";

const PAGE_SIZE = 500;

/**
 * Every table with data of a user, and the column that keeps its pages in order. A test compares it
 * with the schema, so a new table cannot be left out of the export.
 */
export const PERSONAL_TABLES: Readonly<Record<string, string>> = {
  profiles: "user_id",
  consents: "id",
  subscriptions: "id",
  sports: "id",
  user_sports: "sport_id",
  strength_exercises: "id",
  goals: "id",
  goal_milestones: "id",
  planned_sessions: "id",
  activities: "id",
  activity_blocks: "id",
  activity_reps: "id",
  strength_sets: "id",
  calendar_periods: "id",
  rest_rules: "id",
  capture_entries: "id",
  raw_imports: "id",
  ai_conversations: "id",
  ai_messages: "id",
  ai_suggestions: "id",
  ai_usage: "id",
};

/** These also hold the catalog everyone can read; the export takes the user's own rows. */
const SHARED_TABLES = ["sports", "strength_exercises"];

export class DataApiPersonalData implements PersonalDataSource {
  constructor(private readonly api: DataApi) {}

  *sections(): Generator<PersonalDataSection> {
    for (const [name, orderBy] of Object.entries(PERSONAL_TABLES)) yield { name, pages: this.pages(name, orderBy) };
  }

  private async *pages(table: string, orderBy: string): AsyncGenerator<unknown[]> {
    const ownRows = SHARED_TABLES.includes(table) ? "&owner_user_id=not.is.null" : "";
    for (let offset = 0; ; offset += PAGE_SIZE) {
      const page = await this.api.request(`${table}?select=*${ownRows}&order=${orderBy}&limit=${PAGE_SIZE}&offset=${offset}`);
      if (!Array.isArray(page)) throw new Error(`Unexpected answer from ${table}`);
      yield page;
      if (page.length < PAGE_SIZE) return;
    }
  }
}
