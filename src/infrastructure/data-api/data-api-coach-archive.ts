import { z } from "zod";
import type { CoachArchive, Conversation, SuggestionAnswer } from "@/application/ports/coach-archive";
import { plannedSessionPayloadSchema } from "@/application/sync/record-payloads";
import type { DataApi } from "./data-api";

const conversationRows = z.array(z.object({ id: z.uuid() }));
const messageRows = z.array(z.object({ role: z.enum(["user", "assistant"]), content: z.string() }));
const suggestionRows = z.array(z.object({ id: z.uuid(), payload: z.unknown() }));

export class DataApiCoachArchive implements CoachArchive {
  constructor(private readonly api: DataApi) {}

  async latestConversation(messageLimit: number): Promise<Conversation | null> {
    const [conversation] = conversationRows.parse(await this.api.request("ai_conversations?select=id&order=updated_at.desc&limit=1"));
    if (!conversation) return null;
    const rows = messageRows.parse(
      await this.api.request(
        `ai_messages?select=role,content&conversation_id=eq.${conversation.id}&role=in.(user,assistant)&order=created_at.desc,id.desc&limit=${messageLimit}`,
      ),
    );
    return { id: conversation.id, messages: rows.reverse() };
  }

  async openSuggestions(limit: number) {
    const rows = suggestionRows.parse(
      await this.api.request(`ai_suggestions?select=id,payload&kind=eq.session&status=eq.proposed&order=created_at.desc&limit=${limit}`),
    );
    // Written by the backend, but checked again: what is shown has to be a valid session.
    return rows.flatMap(({ id, payload }) => {
      const plan = plannedSessionPayloadSchema.safeParse(payload);
      return plan.success ? [{ id, plan: plan.data }] : [];
    });
  }

  async answer(suggestionId: string, answer: SuggestionAnswer): Promise<boolean> {
    const changes = { status: answer, planned_session_id: answer === "accepted" ? suggestionId : null };
    const rows = z.array(z.unknown()).parse(
      await this.api.request(`ai_suggestions?id=eq.${suggestionId}&status=eq.proposed`, { method: "PATCH", body: changes, prefer: "return=representation" }),
    );
    return rows.length > 0;
  }
}
