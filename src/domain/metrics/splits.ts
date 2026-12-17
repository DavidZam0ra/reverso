import type { ActivityRep } from "../activities/activity";
import { isPositive } from "../shared/measurement";
import { calculatePace } from "./pace";

export interface Split {
  /** Position in the series, from 1, as the user counts them. */
  readonly number: number;
  readonly paceSPerKm: number;
  readonly durationS: number;
  readonly distanceM: number;
  /** 0 is the slowest and 1 the fastest of the series, target included. */
  readonly level: number;
  /** Null without a target. */
  readonly isOnTarget: boolean | null;
}

export interface SplitSummary {
  readonly splits: readonly Split[];
  /** Total time over total distance, so a long repetition weighs more than a short one. */
  readonly averagePaceSPerKm: number;
  readonly averageDurationS: number;
  readonly best: Split;
  /** With one distance, the time of each split says the same as its pace. */
  readonly hasOneDistance: boolean;
  readonly target: { readonly paceSPerKm: number; readonly level: number } | null;
}

const sum = (values: readonly number[]) => values.reduce((total, value) => total + value, 0);

/** Null with fewer than two repetitions with distance and time: there is nothing to compare. */
export function summarizeSplits(reps: readonly ActivityRep[], targetPaceSPerKm: number | null): SplitSummary | null {
  const timed = reps.flatMap(({ distanceM, durationS }, index) => {
    const pace = calculatePace(distanceM, durationS, "km");
    return pace && distanceM && durationS ? [{ number: index + 1, paceSPerKm: pace.seconds, durationS, distanceM }] : [];
  });
  const [first, second] = timed;
  if (!first || !second) return null;

  const target = isPositive(targetPaceSPerKm) ? targetPaceSPerKm : null;
  const paces = [...timed.map(({ paceSPerKm }) => paceSPerKm), ...(target === null ? [] : [target])];
  const [fastest, slowest] = [Math.min(...paces), Math.max(...paces)];
  const levelOf = (pace: number) => (slowest === fastest ? 1 : (slowest - pace) / (slowest - fastest));

  const splits = timed.map((split) => ({
    ...split,
    level: levelOf(split.paceSPerKm),
    // Compared as they are read: 4:45.3 and 4:45 are the same pace.
    isOnTarget: target === null ? null : Math.round(split.paceSPerKm) <= Math.round(target),
  }));
  const totalS = sum(timed.map(({ durationS }) => durationS));
  return {
    splits,
    averagePaceSPerKm: (totalS * 1000) / sum(timed.map(({ distanceM }) => distanceM)),
    averageDurationS: totalS / timed.length,
    best: splits.reduce((best, split) => (split.paceSPerKm < best.paceSPerKm ? split : best)),
    hasOneDistance: timed.every(({ distanceM }) => distanceM === first.distanceM),
    target: target === null ? null : { paceSPerKm: target, level: levelOf(target) },
  };
}
