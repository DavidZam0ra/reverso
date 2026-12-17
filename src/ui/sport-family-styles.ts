import type { SportFamily } from "@/domain/sports/sport-family";

interface FamilyStyle {
  text: string;
  fill: string;
  border: string;
}

const MOUNTAIN: FamilyStyle = { text: "text-sport-mountain", fill: "bg-sport-mountain-bg", border: "border-sport-mountain" };

/** Full class names: Tailwind only generates the ones it can read in the source. */
export const FAMILY_STYLE: Record<SportFamily, FamilyStyle> = {
  running: { text: "text-sport-run", fill: "bg-sport-run-bg", border: "border-sport-run" },
  water: { text: "text-sport-water", fill: "bg-sport-water-bg", border: "border-sport-water" },
  cycling: { text: "text-sport-bike", fill: "bg-sport-bike-bg", border: "border-sport-bike" },
  strength: { text: "text-sport-strength", fill: "bg-sport-strength-bg", border: "border-sport-strength" },
  combat: { text: "text-sport-combat", fill: "bg-sport-combat-bg", border: "border-sport-combat" },
  racket: { text: "text-sport-racket", fill: "bg-sport-racket-bg", border: "border-sport-racket" },
  team: { text: "text-sport-team", fill: "bg-sport-team-bg", border: "border-sport-team" },
  mind_body: { text: "text-sport-mind", fill: "bg-sport-mind-bg", border: "border-sport-mind" },
  mountain: MOUNTAIN,
  other: MOUNTAIN,
};
