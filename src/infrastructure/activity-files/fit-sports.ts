import type { FitSport } from "@/domain/activities/imported-workout";

/**
 * Numbers of the FIT format for the sports of the catalog. One that is missing is not a problem: the user
 * chooses the sport before saving.
 */
const SPORTS: Readonly<Record<number, string>> = {
  1: "running",
  2: "cycling",
  4: "fitnessEquipment",
  5: "swimming",
  6: "basketball",
  7: "soccer",
  8: "tennis",
  9: "americanFootball",
  10: "training",
  11: "walking",
  12: "crossCountrySkiing",
  13: "alpineSkiing",
  14: "snowboarding",
  15: "rowing",
  16: "mountaineering",
  17: "hiking",
  21: "eBiking",
  25: "golf",
  27: "horsebackRiding",
  30: "inlineSkating",
  31: "rockClimbing",
  32: "sailing",
  33: "iceSkating",
  37: "standUpPaddleboarding",
  38: "surfing",
  41: "kayaking",
  43: "windsurfing",
  44: "kitesurfing",
  47: "boxing",
  49: "baseball",
  53: "diving",
  62: "hiit",
  64: "racket",
};

const SUB_SPORTS: Readonly<Record<number, string>> = {
  1: "treadmill",
  3: "trail",
  4: "track",
  5: "spin",
  6: "indoorCycling",
  7: "road",
  8: "mountain",
  11: "cyclocross",
  13: "trackCycling",
  14: "indoorRowing",
  17: "lapSwimming",
  18: "openWater",
  19: "flexibilityTraining",
  20: "strengthTraining",
  26: "cardioTraining",
  29: "bmx",
  31: "speedWalking",
  43: "yoga",
  44: "pilates",
  46: "gravelCycling",
  59: "obstacle",
  68: "indoorClimbing",
  69: "bouldering",
  70: "hiit",
  84: "pickleball",
  85: "padel",
  94: "squash",
  95: "badminton",
  97: "tableTennis",
};

export function readFitSport(sport: number | null, subSport: number | null): FitSport | null {
  const name = sport === null ? undefined : SPORTS[sport];
  return name ? { sport: name, subSport: (subSport === null ? undefined : SUB_SPORTS[subSport]) ?? "generic" } : null;
}
