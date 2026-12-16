/** Sport families group the catalog for color and reporting (docs/diseno.md). */
export const SPORT_FAMILIES = [
  "running",
  "water",
  "cycling",
  "strength",
  "combat",
  "racket",
  "team",
  "mind_body",
  "mountain",
  "other",
] as const;

export type SportFamily = (typeof SPORT_FAMILIES)[number];

export const RECORDING_TEMPLATES = ["endurance", "strength", "blocks", "basic"] as const;

export type RecordingTemplate = (typeof RECORDING_TEMPLATES)[number];
