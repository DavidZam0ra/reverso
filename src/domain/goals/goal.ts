import type { LocalDate } from "../shared/local-date";

export const GOAL_PRIORITIES = ["main", "secondary"] as const;
export type GoalPriority = (typeof GOAL_PRIORITIES)[number];

export const GOAL_STATUSES = ["active", "achieved", "missed", "archived"] as const;
export type GoalStatus = (typeof GOAL_STATUSES)[number];

/** A smaller target on the way: "10K at 4:25 in week 4". */
export interface Milestone {
  readonly description: string;
  readonly dueDate: LocalDate | null;
  readonly isAchieved: boolean;
}

export interface Goal {
  readonly id: string;
  readonly sportId: string;
  readonly name: string;
  readonly eventDate: LocalDate;
  readonly startDate: LocalDate;
  readonly distanceM: number | null;
  readonly targetTimeS: number | null;
  readonly priority: GoalPriority;
  readonly status: GoalStatus;
  readonly resultTimeS: number | null;
  readonly milestones: readonly Milestone[];
}
