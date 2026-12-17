import type { RecordingTemplate, SportFamily } from "./sport-family";

/** A sport that only its owner sees. */
export interface CustomSport {
  readonly id: string;
  readonly name: string;
  readonly family: SportFamily;
  readonly template: RecordingTemplate;
  /** False when its owner removed it: it can no longer be chosen, but the past keeps its name. */
  readonly isActive: boolean;
}
