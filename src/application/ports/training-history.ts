import type { Activity } from "@/domain/activities/activity";

/** Every workout of one person, oldest first, with the names behind its ids. */
export interface TrainingHistory {
  activityPages(): AsyncIterable<readonly Activity[]>;
  /** By id. Includes the sports the user no longer uses: old workouts still point to them. */
  sportNames(): Promise<ReadonlyMap<string, string>>;
  exerciseNames(): Promise<ReadonlyMap<string, string>>;
}
