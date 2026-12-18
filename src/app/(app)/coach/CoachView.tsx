"use client";

import { useState, type FormEvent } from "react";
import { MAX_QUESTION_LENGTH } from "@/application/coach/limits";
import type { Conversation } from "@/application/ports/coach-archive";
import type { CoachMessage, CoachSuggestion } from "@/application/ports/coach-store";
import { saveChanges } from "@/client/offline/sync";
import type { LocalDate } from "@/domain/shared/local-date";
import { Button } from "@/ui/Button";
import { Card } from "@/ui/Card";
import { TextArea } from "@/ui/TextArea";
import { FAMILY_STYLE } from "@/ui/sport-family-styles";
import { formatDistance, formatLongDay, formatPaceOf } from "../_training/format";
import { SportBook, type SportOption } from "../_training/sports";

interface CoachViewProps {
  accountId: string;
  today: LocalDate;
  conversation: Conversation | null;
  suggestions: readonly CoachSuggestion[];
  sports: readonly SportOption[];
}

type Problem = "offline" | "quota" | "budget" | "too_many_requests" | "signed_out" | "unavailable";

const PROBLEM_TEXT: Record<Problem, string> = {
  offline: "Sin conexión el coach no puede contestar. El calendario sigue funcionando.",
  quota: "Has llegado al límite del coach de este mes. El calendario y los reportes no gastan nada.",
  budget: "El coach está en pausa hasta el mes que viene. El resto de la app funciona igual.",
  too_many_requests: "Has hecho muchas preguntas seguidas. Prueba otra vez dentro de un rato.",
  signed_out: "Tu sesión ha caducado. Vuelve a entrar.",
  unavailable: "El coach no ha podido contestar. Prueba otra vez en un momento.",
};

const EXAMPLES = ["¿Cómo voy para mi objetivo?", "¿Qué hago esta semana?", "Tengo el cuádriceps cargado, ¿qué hago mañana?"];

const answerSchemaKeys = ["conversationId", "answer", "suggestions", "needsDoctor"] as const;

async function ask(question: string, conversationId: string | null, today: LocalDate) {
  if (!navigator.onLine) throw new CoachProblem("offline");
  let response: Response;
  try {
    response = await fetch("/api/coach/ask", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ question, conversationId, today }),
    });
  } catch {
    throw new CoachProblem("offline");
  }
  if (response.status === 401) throw new CoachProblem("signed_out");
  const body = (await response.json().catch(() => null)) as Record<string, unknown> | null;
  if (!response.ok) {
    const error = body?.error;
    throw new CoachProblem(error === "quota" || error === "budget" || error === "too_many_requests" ? error : "unavailable");
  }
  if (!body || answerSchemaKeys.some((key) => !(key in body))) throw new CoachProblem("unavailable");
  return body as { conversationId: string; answer: string; suggestions: CoachSuggestion[]; needsDoctor: boolean };
}

class CoachProblem extends Error {
  constructor(readonly problem: Problem) {
    super(problem);
  }
}

interface Shown extends CoachMessage {
  readonly needsDoctor?: boolean;
}

/** Questions about the training, answered with the data of the user, and sessions that they decide to add. */
export function CoachView({ accountId, today, conversation, suggestions: initial, sports: options }: CoachViewProps) {
  const [conversationId, setConversationId] = useState(conversation?.id ?? null);
  const [messages, setMessages] = useState<readonly Shown[]>(conversation?.messages ?? []);
  const [suggestions, setSuggestions] = useState(initial);
  const [question, setQuestion] = useState("");
  const [isAsking, setIsAsking] = useState(false);
  const [problem, setProblem] = useState<Problem | null>(null);
  const [notice, setNotice] = useState("");
  const sports = new SportBook(options);

  async function send(event?: FormEvent<HTMLFormElement>, text = question) {
    event?.preventDefault();
    const asked = text.trim();
    if (!asked || isAsking) return;
    setIsAsking(true);
    setProblem(null);
    setMessages((current) => [...current, { role: "user", content: asked }]);
    setQuestion("");
    try {
      const reply = await ask(asked, conversationId, today);
      setConversationId(reply.conversationId);
      setMessages((current) => [...current, { role: "assistant", content: reply.answer, needsDoctor: reply.needsDoctor }]);
      if (reply.suggestions.length > 0) setSuggestions((current) => [...reply.suggestions, ...current]);
    } catch (error) {
      setMessages((current) => current.slice(0, -1));
      setQuestion(asked);
      setProblem(error instanceof CoachProblem ? error.problem : "unavailable");
    }
    setIsAsking(false);
  }

  async function answer(suggestion: CoachSuggestion, isAccepted: boolean) {
    setSuggestions((current) => current.filter(({ id }) => id !== suggestion.id));
    setNotice("");
    if (isAccepted) {
      // The session has the id of the proposal: accepting twice cannot add it twice.
      await saveChanges([{ accountId, entity: "planned_sessions", op: "upsert", recordId: suggestion.id, payload: suggestion.plan }]).catch(() => undefined);
      setNotice(`Añadida al ${formatLongDay(suggestion.plan.localDate)}.`);
    }
    await fetch("/api/coach/suggestions", {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ id: suggestion.id, answer: isAccepted ? "accepted" : "rejected" }),
    }).catch(() => undefined);
  }

  function startOver() {
    setConversationId(null);
    setMessages([]);
    setProblem(null);
  }

  return (
    <div className="flex flex-col gap-lg lg:grid lg:grid-cols-[minmax(0,1fr)_320px] lg:items-start">
      <div className="flex flex-col gap-lg">
        {messages.length === 0 ? (
          <Card title="Pregúntame lo que quieras">
            <p className="text-text-muted">Miro tus entrenos, tus semanas y tus objetivos antes de contestar. Si te propongo sesiones, tú decides si las añades.</p>
            <div className="flex flex-col gap-sm">
              {EXAMPLES.map((example) => (
                <Button key={example} variant="secondary" onClick={() => void send(undefined, example)}>
                  {example}
                </Button>
              ))}
            </div>
          </Card>
        ) : (
          <ol aria-label="Conversación" className="flex flex-col gap-md">
            {messages.map((message, index) => (
              <li
                key={index}
                className={
                  message.role === "user"
                    ? "max-w-[85%] self-end rounded-card bg-accent px-lg py-md text-on-accent break-words whitespace-pre-line"
                    : "flex flex-col gap-sm rounded-card border border-border bg-surface px-lg py-md"
                }
              >
                <span className="sr-only">{message.role === "user" ? "Tú:" : "Coach:"}</span>
                {message.needsDoctor ? (
                  <p role="note" className="rounded-seg bg-warn-soft px-md py-sm font-bold text-on-warn-soft">
                    Lo que cuentas puede necesitar que te vea un médico o un fisio. No entrenes esa zona hasta que te vean.
                  </p>
                ) : null}
                <p className="break-words whitespace-pre-line">{message.content}</p>
              </li>
            ))}
            {isAsking ? (
              <li role="status" className="text-text-muted">
                Mirando tus datos…
              </li>
            ) : null}
          </ol>
        )}
        <p role="alert" className="text-danger empty:hidden">
          {problem ? PROBLEM_TEXT[problem] : ""}
        </p>
        <form onSubmit={(event) => void send(event)} className="flex flex-col gap-sm">
          <TextArea label="Tu pregunta" name="question" maxLength={MAX_QUESTION_LENGTH} value={question} onChange={(event) => setQuestion(event.target.value)} />
          <div className="grid grid-cols-2 gap-sm">
            <Button type="submit" disabled={isAsking || !question.trim()}>
              Preguntar
            </Button>
            <Button variant="secondary" disabled={isAsking || messages.length === 0} onClick={startOver}>
              Nueva charla
            </Button>
          </div>
          <p className="text-body-sm text-text-muted">Cada pregunta gasta del uso del coach de este mes. No es consejo médico.</p>
        </form>
      </div>
      <Suggestions suggestions={suggestions} sports={sports} notice={notice} onAnswer={(suggestion, isAccepted) => void answer(suggestion, isAccepted)} />
    </div>
  );
}

interface SuggestionsProps {
  suggestions: readonly CoachSuggestion[];
  sports: SportBook;
  notice: string;
  onAnswer: (suggestion: CoachSuggestion, isAccepted: boolean) => void;
}

const weekday = new Intl.DateTimeFormat("es-ES", { weekday: "long", timeZone: "UTC" });

function Suggestions({ suggestions, sports, notice, onAnswer }: SuggestionsProps) {
  if (suggestions.length === 0 && !notice) return null;
  return (
    <Card title="Propuestas">
      <p role="status" className="text-body-sm empty:hidden">
        {notice}
      </p>
      <ul className="flex flex-col gap-lg">
        {suggestions.map((suggestion) => {
          const { plan } = suggestion;
          const sport = sports.get(plan.sportId);
          const details = [
            plan.targetDurationS === null ? null : `${Math.round(plan.targetDurationS / 60)} min`,
            plan.targetDistanceM === null ? null : formatDistance(plan.targetDistanceM, sport.family),
            plan.targetPaceSPerKm === null ? null : formatPaceOf(plan.targetPaceSPerKm, sport.family),
          ].filter(Boolean);
          return (
            <li key={suggestion.id} className="flex flex-col gap-sm">
              <p className="text-body-sm text-text-muted first-letter:uppercase">{formatLongDay(plan.localDate)}</p>
              <p className={`text-label-eyebrow uppercase ${FAMILY_STYLE[sport.family].text}`}>{sport.name}</p>
              <p className="text-title-sm break-words">{plan.title}</p>
              {details.length > 0 ? <p className="num text-mono-sm">{details.join(" · ")}</p> : null}
              {plan.notes ? <p className="text-body-sm break-words text-text-muted">{plan.notes}</p> : null}
              <div className="grid grid-cols-2 gap-sm">
                <Button onClick={() => onAnswer(suggestion, true)}>Añadir al {weekday.format(new Date(`${plan.localDate}T00:00:00Z`))}</Button>
                <Button variant="secondary" onClick={() => onAnswer(suggestion, false)}>
                  Descartar
                </Button>
              </div>
            </li>
          );
        })}
      </ul>
    </Card>
  );
}
