import type { RecordPayload } from "@/application/sync/record-payloads";

export interface CoachMessage {
  readonly role: "user" | "assistant";
  readonly content: string;
}

export interface CoachSuggestion {
  readonly id: string;
  readonly plan: RecordPayload<"planned_sessions">;
}

/**
 * Where the conversations with the coach are written. The user cannot write messages or suggestions
 * (RLS only lets them read), so this runs in the backend, always for the user of the session.
 */
export interface CoachStore {
  /** Null when the conversation is not of that user. */
  recentMessages(userId: string, conversationId: string, limit: number): Promise<CoachMessage[] | null>;
  startConversation(userId: string, title: string): Promise<string>;
  append(userId: string, conversationId: string, messages: readonly CoachMessage[]): Promise<void>;
  suggest(userId: string, plans: readonly RecordPayload<"planned_sessions">[]): Promise<CoachSuggestion[]>;
}
