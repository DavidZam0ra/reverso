import type { CoachMessage, CoachStore, CoachSuggestion } from "@/application/ports/coach-store";
import type { RecordPayload } from "@/application/sync/record-payloads";
import { getPool } from "./pool";

/**
 * Messages and suggestions are written by the backend (the user can only read them). Every query
 * carries the user of the session, and the conversation has to be theirs.
 */
export class PostgresCoachStore implements CoachStore {
  async recentMessages(userId: string, conversationId: string, limit: number): Promise<CoachMessage[] | null> {
    const pool = await getPool();
    const owner = await pool.query("select 1 from public.ai_conversations where id = $1 and user_id = $2", [conversationId, userId]);
    if (owner.rowCount === 0) return null;
    const { rows } = await pool.query<CoachMessage>(
      `select role, content from (
         select role, content, created_at, id from public.ai_messages
         where conversation_id = $1 and role in ('user', 'assistant')
         order by created_at desc, id desc limit $2
       ) recent order by created_at, id`,
      [conversationId, limit],
    );
    return rows;
  }

  async startConversation(userId: string, title: string): Promise<string> {
    const { rows } = await (await getPool()).query<{ id: string }>(
      "insert into public.ai_conversations (user_id, title) values ($1, $2) returning id",
      [userId, title],
    );
    const [row] = rows;
    if (!row) throw new Error("The conversation was not saved");
    return row.id;
  }

  async append(userId: string, conversationId: string, messages: readonly CoachMessage[]): Promise<void> {
    // One statement: both messages or none, and only in a conversation of the user.
    await (await getPool()).query(
      `with owned as (select id from public.ai_conversations where id = $1 and user_id = $2),
       added as (
         insert into public.ai_messages (conversation_id, role, content, created_at)
         select owned.id, message.role, message.content, now() + (message.position * interval '1 millisecond')
         from owned, jsonb_to_recordset($3::jsonb) as message(role text, content text, position int)
         returning 1
       )
       update public.ai_conversations set updated_at = now() where id in (select id from owned)`,
      [conversationId, userId, JSON.stringify(messages.map((message, position) => ({ ...message, position })))],
    );
  }

  async suggest(userId: string, plans: readonly RecordPayload<"planned_sessions">[]): Promise<CoachSuggestion[]> {
    if (plans.length === 0) return [];
    const { rows } = await (await getPool()).query<{ id: string; payload: RecordPayload<"planned_sessions"> }>(
      `insert into public.ai_suggestions (athlete_id, kind, payload)
       select $1, 'session', plan from jsonb_array_elements($2::jsonb) with ordinality as list(plan, position)
       order by position
       returning id, payload`,
      [userId, JSON.stringify(plans)],
    );
    return rows.map(({ id, payload }) => ({ id, plan: payload }));
  }
}
