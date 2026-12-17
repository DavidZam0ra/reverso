import { expect, it } from "vitest";
import { exportMyData } from "./export-my-data";

async function* pagesOf(...pages: unknown[][]) {
  yield* pages;
}

it("writes one valid JSON document, with every page of every section", async () => {
  const source = {
    sections: () => [
      { name: "activities", pages: pagesOf([{ id: 1, notes: 'dijo "bien"' }, { id: 2 }], [{ id: 3 }]) },
      { name: "goals", pages: pagesOf([]) },
    ],
  };

  let file = "";
  for await (const piece of exportMyData(source, "ana@example.com", new Date(0))) file += piece;

  expect(JSON.parse(file)).toEqual({
    exported_at: "1970-01-01T00:00:00.000Z",
    email: "ana@example.com",
    activities: [{ id: 1, notes: 'dijo "bien"' }, { id: 2 }, { id: 3 }],
    goals: [],
  });
});
