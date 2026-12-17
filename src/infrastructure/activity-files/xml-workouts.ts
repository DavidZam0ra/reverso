import type { FitSport, ImportedLap, ImportedWorkout } from "@/domain/activities/imported-workout";
import { ActivityFileError } from "./file-error";

/** The part of an XML element these readers use, so that tests do not need a browser. */
export interface XmlNode {
  readonly name: string;
  readonly text: string;
  readonly attributes: Readonly<Record<string, string>>;
  readonly children: readonly XmlNode[];
}

interface TrackPoint {
  readonly time: number;
  readonly latitude: number;
  readonly longitude: number;
  readonly elevationM: number | null;
  readonly heartRate: number | null;
}

const EARTH_RADIUS_M = 6_371_000;
/** Smaller ups and downs are noise of the GPS. */
const CLIMB_THRESHOLD_M = 3;

const SPORTS: Readonly<Record<string, FitSport>> = {
  running: { sport: "running", subSport: "generic" },
  trail_running: { sport: "running", subSport: "trail" },
  run: { sport: "running", subSport: "generic" },
  cycling: { sport: "cycling", subSport: "generic" },
  biking: { sport: "cycling", subSport: "generic" },
  ride: { sport: "cycling", subSport: "generic" },
  road_biking: { sport: "cycling", subSport: "road" },
  gravel_cycling: { sport: "cycling", subSport: "gravelCycling" },
  mountain_biking: { sport: "cycling", subSport: "mountain" },
  swimming: { sport: "swimming", subSport: "openWater" },
  open_water_swimming: { sport: "swimming", subSport: "openWater" },
  walking: { sport: "walking", subSport: "generic" },
  hiking: { sport: "hiking", subSport: "generic" },
};

const readSport = (name: string | undefined) => SPORTS[name?.trim().toLowerCase().replace(/[\s-]+/g, "_") ?? ""] ?? null;

const childrenOf = (node: XmlNode | undefined, name: string) => node?.children.filter((child) => child.name === name) ?? [];
const childOf = (node: XmlNode | undefined, name: string) => node?.children.find((child) => child.name === name);
const textOf = (node: XmlNode | undefined, name: string) => childOf(node, name)?.text;

function numberOf(text: string | undefined): number | null {
  const value = text?.trim() ? Number(text) : Number.NaN;
  return Number.isFinite(value) ? value : null;
}

function findDeep(node: XmlNode, name: string): XmlNode | undefined {
  for (const child of node.children) {
    const found = child.name === name ? child : findDeep(child, name);
    if (found) return found;
  }
  return undefined;
}

const toRadians = (degrees: number) => (degrees * Math.PI) / 180;

function distanceBetween(a: TrackPoint, b: TrackPoint): number {
  const [latA, latB] = [toRadians(a.latitude), toRadians(b.latitude)];
  const half =
    Math.sin((latB - latA) / 2) ** 2 +
    Math.cos(latA) * Math.cos(latB) * Math.sin(toRadians(b.longitude - a.longitude) / 2) ** 2;
  return 2 * EARTH_RADIUS_M * Math.asin(Math.min(1, Math.sqrt(half)));
}

function climbOf(points: readonly TrackPoint[]): number | null {
  const elevations = points.flatMap(({ elevationM }) => elevationM ?? []);
  let [low] = elevations;
  if (low === undefined) return null;
  let climb = 0;
  for (const elevation of elevations) {
    if (elevation < low) low = elevation;
    else if (elevation - low >= CLIMB_THRESHOLD_M) {
      climb += elevation - low;
      low = elevation;
    }
  }
  return climb;
}

const average = (values: readonly number[]) =>
  values.length === 0 ? null : values.reduce((total, value) => total + value, 0) / values.length;
const highest = (values: readonly number[]) => (values.length === 0 ? null : values.reduce((top, value) => Math.max(top, value)));

function toPoint(node: XmlNode): TrackPoint[] {
  const time = Date.parse(textOf(node, "time") ?? "");
  const latitude = numberOf(node.attributes.lat);
  const longitude = numberOf(node.attributes.lon);
  if (Number.isNaN(time) || latitude === null || longitude === null) return [];
  const heartRate = findDeep(node, "hr");
  return [{ time, latitude, longitude, elevationM: numberOf(textOf(node, "ele")), heartRate: numberOf(heartRate?.text) }];
}

/** One workout per track. A GPX file only has points, so distance, time and climb are added up here. */
export function readGpx(root: XmlNode): ImportedWorkout[] {
  if (root.name !== "gpx") throw new ActivityFileError("not a GPX file");
  return childrenOf(root, "trk").flatMap((track): ImportedWorkout[] => {
    const segments = childrenOf(track, "trkseg").map((segment) => childrenOf(segment, "trkpt").flatMap(toPoint));
    const points = segments.flat();
    const [first, last] = [points[0], points.at(-1)];
    if (!first || !last) return [];
    // Between two segments the recording was paused.
    const distanceM = segments.reduce(
      (total, segment) =>
        total + segment.reduce((sum, point, index) => sum + (index === 0 ? 0 : distanceBetween(segment[index - 1] ?? point, point)), 0),
      0,
    );
    const durationMs = segments.reduce((total, segment) => total + ((segment.at(-1)?.time ?? 0) - (segment[0]?.time ?? 0)), 0);
    const heartRates = points.flatMap(({ heartRate }) => heartRate ?? []);
    return [
      {
        externalId: `gpx:${first.time}:${last.time}`,
        sport: readSport(textOf(track, "type")),
        title: textOf(track, "name") ?? null,
        startedAt: new Date(first.time),
        durationS: durationMs / 1000,
        distanceM,
        elevationGainM: climbOf(points),
        avgHr: average(heartRates),
        maxHr: highest(heartRates),
        laps: [],
      },
    ];
  });
}

const sumKnown = (values: readonly (number | null)[]) => {
  const known = values.filter((value) => value !== null);
  return known.length === 0 ? null : known.reduce((total, value) => total + value, 0);
};

function toLap(node: XmlNode): ImportedLap {
  return {
    kind: textOf(node, "Intensity")?.trim() === "Resting" ? "rest" : "active",
    distanceM: numberOf(textOf(node, "DistanceMeters")),
    durationS: numberOf(textOf(node, "TotalTimeSeconds")),
    avgHr: numberOf(textOf(childOf(node, "AverageHeartRateBpm"), "Value")),
  };
}

/** TCX, the older format of Garmin: it keeps the laps. */
export function readTcx(root: XmlNode): ImportedWorkout[] {
  if (root.name !== "TrainingCenterDatabase") throw new ActivityFileError("not a TCX file");
  return childrenOf(childOf(root, "Activities"), "Activity").flatMap((activity): ImportedWorkout[] => {
    const startedAt = new Date(textOf(activity, "Id") ?? "");
    if (Number.isNaN(startedAt.getTime())) return [];
    const nodes = childrenOf(activity, "Lap");
    const laps = nodes.map(toLap);
    const withHeart = laps.filter(({ avgHr, durationS }) => avgHr !== null && durationS !== null);
    const heartSeconds = sumKnown(withHeart.map(({ durationS }) => durationS));
    const beats = sumKnown(withHeart.map(({ avgHr, durationS }) => (avgHr ?? 0) * (durationS ?? 0)));
    return [
      {
        externalId: `tcx:${startedAt.getTime()}`,
        sport: readSport(activity.attributes.Sport),
        title: null,
        startedAt,
        durationS: sumKnown(laps.map(({ durationS }) => durationS)),
        distanceM: sumKnown(laps.map(({ distanceM }) => distanceM)),
        elevationGainM: null,
        avgHr: heartSeconds && beats ? beats / heartSeconds : null,
        maxHr: highest(nodes.flatMap((node) => numberOf(textOf(childOf(node, "MaximumHeartRateBpm"), "Value")) ?? [])),
        laps,
      },
    ];
  });
}
