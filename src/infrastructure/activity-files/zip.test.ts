import { describe, expect, it } from "vitest";
import { ActivityFileError } from "./file-error";
import { FIT_START, fitFile, session, START, zipOf } from "./fit-file-fixture";
import { readHistory } from "./read-history";
import { listZip, readZipEntry } from "./zip";

const fit = (daysLater: number) => new Uint8Array(fitFile([session(FIT_START + daysLater * 86_400, 1)]));

describe("zip", () => {
  it("lists and reads stored and deflated files", async () => {
    for (const isDeflated of [true, false]) {
      const zip = await zipOf({ "a.txt": "hola", "b/c.txt": "adiós".repeat(100) }, { isDeflated });
      const entries = await listZip(zip);
      expect(entries.map(({ name }) => name)).toEqual(["a.txt", "b/c.txt"]);
      expect(await (await readZipEntry(zip, entries[1]!, 1000)).text()).toBe("adiós".repeat(100));
    }
  });

  it("stops a file that grows more than allowed", async () => {
    const zip = await zipOf({ "bomb.gpx": new Uint8Array(1_000_000) });
    const [entry] = await listZip(zip);
    await expect(readZipEntry(zip, { ...entry!, size: 10 }, 1000)).rejects.toThrow("too big once unpacked");
  });

  it("refuses what is not a zip", async () => {
    await expect(listZip(new Blob(["no soy un zip"]))).rejects.toThrow(ActivityFileError);
  });
});

describe("readHistory", () => {
  it("reads the workouts, also those of a zip inside, and counts the broken ones", async () => {
    const inner = new Uint8Array(await (await zipOf({ "1.fit": fit(0) })).arrayBuffer());
    const zip = await zipOf({
      "activities/2.fit": fit(31),
      "activities/3.fit": "<html>",
      "__MACOSX/activities/._2.fit": "x",
      "notes.txt": "nada",
      "uploads/part1.zip": inner,
    });
    const progress: number[] = [];
    const { workouts, unreadable } = await readHistory(zip, ({ read }) => progress.push(read));
    expect(workouts.map(({ startedAt }) => startedAt.toISOString()).sort()).toEqual([new Date(START).toISOString(), new Date(START + 31 * 86_400_000).toISOString()]);
    expect(unreadable).toBe(1);
    expect(progress).toEqual([1, 2, 3]);
  });
});
