import { isPositive } from "../shared/measurement";
import { formatDuration, parseDuration } from "./duration";

/** Running is read per km and swimming per 100 m. The unit is the distance in meters. */
export const PACE_UNITS = { km: 1000, "100m": 100 } as const;
export type PaceUnit = keyof typeof PACE_UNITS;

/** Time to cover one unit of distance. Always derived from meters and seconds, never stored as text. */
export interface Pace {
  readonly seconds: number;
  readonly unit: PaceUnit;
}

/** Returns null without both a distance and a duration: there is no pace to show. */
export function calculatePace(
  distanceM: number | null | undefined,
  durationS: number | null | undefined,
  unit: PaceUnit,
): Pace | null {
  if (!isPositive(distanceM) || !isPositive(durationS)) return null;
  return { seconds: (durationS * PACE_UNITS[unit]) / distanceM, unit };
}

/** The same speed read in another unit. Target paces are stored per km and shown per 100 m in swimming. */
export function convertPace(pace: Pace, unit: PaceUnit): Pace {
  return { seconds: (pace.seconds * PACE_UNITS[unit]) / PACE_UNITS[pace.unit], unit };
}

/** "4:48", without the unit, so the UI can style both apart. */
export function formatPace(pace: Pace): string {
  return formatDuration(pace.seconds);
}

/** Parses "4:48", "4'48\"", "4'48" or "5'". The unit comes from the sport, not from the text. */
export function parsePace(text: string, unit: PaceUnit): Pace | null {
  const seconds = parseDuration(text);
  return isPositive(seconds) ? { seconds, unit } : null;
}
