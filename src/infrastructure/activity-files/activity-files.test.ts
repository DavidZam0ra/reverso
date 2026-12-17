import { describe, expect, it } from "vitest";
import { ActivityFileError } from "./file-error";
import { readFit } from "./fit";
import { readActivityFile, unpack } from "./read-activity-file";
import { readGpx, readTcx, type XmlNode } from "./xml-workouts";

const START = Date.parse("2026-12-17T07:00:00Z");
const FIT_START = START / 1000 - 631_065_600;

type Field = readonly [number: number, size: 1 | 2 | 4, baseType: number, value: number];

/** Writes a minimal FIT file: a definition and a data record per message. */
function fitFile(messages: readonly { global: number; fields: readonly Field[] }[]): ArrayBuffer {
  const body: number[] = [];
  const push = (value: number, size: number) => {
    for (let byte = 0; byte < size; byte += 1) body.push(Math.floor(value / 256 ** byte) % 256);
  };
  for (const { global, fields } of messages) {
    body.push(0x40, 0, 0);
    push(global, 2);
    body.push(fields.length, ...fields.flatMap(([number, size, baseType]) => [number, size, baseType]), 0x00);
    for (const [, size, , value] of fields) push(value, size);
  }
  const header = [14, 0x20, 0, 0, body.length % 256, Math.floor(body.length / 256), 0, 0, 0x2e, 0x46, 0x49, 0x54, 0, 0];
  return new Uint8Array([...header, ...body, 0, 0]).buffer;
}

const session = (start: number, sport: number) => ({
  global: 18,
  fields: [
    [2, 4, 0x86, start],
    [5, 1, 0x00, sport],
    [6, 1, 0x00, 0],
    [8, 4, 0x86, 1_800_500],
    [9, 4, 0x86, 600_050],
    [16, 1, 0x02, 151],
    [17, 1, 0x02, 0xff],
    [22, 2, 0x84, 43],
  ] as const,
});
const lap = (start: number, intensity: number, seconds: number) => ({
  global: 19,
  fields: [
    [2, 4, 0x86, start],
    [8, 4, 0x86, seconds * 1000],
    [9, 4, 0x86, 100_000],
    [23, 1, 0x00, intensity],
  ] as const,
});

describe("readFit", () => {
  it("reads the summary and the laps, and skips what it does not know", () => {
    const unknown = { global: 20, fields: [[0, 4, 0x85, 12345]] as const };
    const file = fitFile([session(FIT_START, 1), unknown, lap(FIT_START, 2, 300), lap(FIT_START + 300, 0, 289), lap(FIT_START + 589, 1, 90)]);
    expect(readFit(file)).toEqual([
      expect.objectContaining({
        sport: { sport: "running", subSport: "generic" },
        startedAt: new Date(START),
        durationS: 1800.5,
        distanceM: 6000.5,
        elevationGainM: 43,
        avgHr: 151,
        maxHr: null,
        laps: [
          { kind: "warmup", distanceM: 1000, durationS: 300, avgHr: null },
          { kind: "active", distanceM: 1000, durationS: 289, avgHr: null },
          { kind: "rest", distanceM: 1000, durationS: 90, avgHr: null },
        ],
      }),
    ]);
  });

  it("gives the laps of a brick to their own sport", () => {
    const file = fitFile([lap(FIT_START, 0, 100), lap(FIT_START + 5000, 0, 200), session(FIT_START, 2), session(FIT_START + 5000, 1)]);
    expect(readFit(file).map(({ sport, laps }) => [sport?.sport, laps.map(({ durationS }) => durationS)])).toEqual([
      ["cycling", [100]],
      ["running", [200]],
    ]);
  });

  it.each([
    ["empty", new ArrayBuffer(0)],
    ["of another kind", new TextEncoder().encode("<gpx>this is not a FIT file</gpx>").buffer],
    ["cut in half", fitFile([session(FIT_START, 1)]).slice(0, 40)],
  ])("refuses a file that is %s", (_, file) => {
    expect(() => readFit(file)).toThrow(ActivityFileError);
  });
});

const node = (name: string, content: string | readonly XmlNode[] = "", attributes: Record<string, string> = {}): XmlNode =>
  typeof content === "string" ? { name, text: content, attributes, children: [] } : { name, text: "", attributes, children: content };

describe("readGpx", () => {
  const point = (lat: number, second: number, ele: number) =>
    node("trkpt", [node("ele", String(ele)), node("time", new Date(START + second * 1000).toISOString()), node("extensions", [node("TrackPointExtension", [node("hr", "150")])])], {
      lat: String(lat),
      lon: "-0.37",
    });

  it("adds up distance, time and climb without the pauses", () => {
    const track = node("trk", [
      node("name", "Segart"),
      node("type", "cycling"),
      // 0.01 degrees of latitude are 1,112 m.
      node("trkseg", [point(39.47, 0, 10), point(39.48, 200, 11), point(39.49, 400, 30)]),
      node("trkseg", [point(39.49, 1000, 30), point(39.5, 1200, 20)]),
    ]);
    const [workout] = readGpx(node("gpx", [track]));
    expect(workout).toMatchObject({ title: "Segart", sport: { sport: "cycling" }, durationS: 600, elevationGainM: 20, avgHr: 150 });
    expect(workout?.distanceM).toBeCloseTo(3335.8, 0);
  });

  it("has no workout without times", () => {
    expect(readGpx(node("gpx", [node("trk", [node("trkseg", [node("trkpt", "", { lat: "1", lon: "1" })])])]))).toEqual([]);
    expect(() => readGpx(node("html"))).toThrow(ActivityFileError);
  });
});

describe("readTcx", () => {
  it("keeps the laps and weighs the heart rate by their time", () => {
    const lapNode = (seconds: number, meters: number, heart: number) =>
      node("Lap", [
        node("TotalTimeSeconds", String(seconds)),
        node("DistanceMeters", String(meters)),
        node("AverageHeartRateBpm", [node("Value", String(heart))]),
        node("MaximumHeartRateBpm", [node("Value", String(heart + 10))]),
        node("Intensity", "Active"),
      ]);
    const activity = node("Activity", [node("Id", "2026-12-17T07:00:00Z"), lapNode(300, 1000, 140), lapNode(100, 400, 180)], { Sport: "Running" });
    expect(readTcx(node("TrainingCenterDatabase", [node("Activities", [activity])]))).toEqual([
      expect.objectContaining({ durationS: 400, distanceM: 1400, avgHr: 150, maxHr: 190, sport: { sport: "running", subSport: "generic" } }),
    ]);
  });
});

describe("readActivityFile", () => {
  const gzip = (data: ArrayBuffer) => new Response(new Blob([data]).stream().pipeThrough(new CompressionStream("gzip"))).blob();

  it("opens a compressed file", async () => {
    expect(await readActivityFile("2026.FIT.gz", await gzip(fitFile([session(FIT_START, 1)])))).toHaveLength(1);
  });

  it("stops a file that grows too much", async () => {
    await expect(unpack(await gzip(new ArrayBuffer(1_000_000)), "gzip", 1000)).rejects.toThrow("too big once unpacked");
  });

  it("refuses other kinds of file", async () => {
    await expect(readActivityFile("photo.jpg", new Blob(["x"]))).rejects.toThrow(ActivityFileError);
    await expect(readActivityFile("a.fit.gz", new Blob(["not gzip"]))).rejects.toThrow(ActivityFileError);
  });
});
