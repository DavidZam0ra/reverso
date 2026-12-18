import type { CoachMessage, CoachSuggestion } from "./coach-store";

export interface Conversation {
  readonly id: string;
  readonly messages: readonly CoachMessage[];
}

export const SUGGESTION_ANSWERS = ["accepted", "rejected"] as const;
export type SuggestionAnswer = (typeof SUGGESTION_ANSWERS)[number];

/** What the user reads of the coach, and their answer to a proposal. Runs with their row level security. */
export interface CoachArchive {
  latestConversation(messageLimit: number): Promise<Conversation | null>;
  /** Proposals still without an answer, newest first. */
  openSuggestions(limit: number): Promise<CoachSuggestion[]>;
  /** An accepted one points to the session made from it, which has its same id. False when it is not theirs or is not there. */
  answer(suggestionId: string, answer: SuggestionAnswer): Promise<boolean>;
}
