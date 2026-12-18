import type { Activity } from "@/domain/activities/activity";
import type { WorkoutKey } from "@/domain/activities/imported-workout";

/** Every workout of one person, oldest first, with the names behind its ids. */
export interface TrainingHistory {
  activityPages(): AsyncIterable<readonly Activity[]>;
  /** By id. Includes the sports the user no longer uses: old workouts still point to them. */
  sportNames(): Promise<ReadonlyMap<string, string>>;
  exerciseNames(): Promise<ReadonlyMap<string, string>>;
  /** What tells apart every workout with a file or a start time, also the removed ones: they are not imported again. */
  workoutKeys(): Promise<WorkoutKey[]>;
}
