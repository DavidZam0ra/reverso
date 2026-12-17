import type { PersonalDataSource } from "@/application/ports/personal-data";
import type { RateLimit } from "@/application/ports/rate-limiter";

export const EXPORT_LIMIT: RateLimit = { action: "export", maxHits: 10, windowSeconds: 60 * 60 };

/** The JSON file in pieces: one list per kind of record. */
export async function* exportMyData(source: PersonalDataSource, email: string, now: Date): AsyncGenerator<string> {
  yield `{"exported_at":${JSON.stringify(now.toISOString())},"email":${JSON.stringify(email)}`;
  for (const { name, pages } of source.sections()) {
    yield `,\n${JSON.stringify(name)}:[`;
    let separator = "";
    for await (const page of pages) {
      for (const row of page) {
        yield separator + JSON.stringify(row);
        separator = ",\n";
      }
    }
    yield "]";
  }
  yield "}\n";
}
