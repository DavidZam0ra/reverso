import { z } from "zod";
import type {
  LanguageModel,
  ModelAnswer,
  ModelMessage,
  ModelRequest,
  TokenUsage,
} from "@/application/ports/language-model";
import type { GroqClient } from "./groq-client";

const TIMEOUT_MS = 30_000;
/** The documentation gives two prices for this model; this is the higher one, so the cap is never passed. */
const USD_PER_MILLION = { input: 0.33, output: 0.71 };

const answerSchema = z.object({
  choices: z.tuple(
    [
      z.object({
        message: z.object({
          content: z.string().nullish(),
          tool_calls: z
            .array(z.object({ id: z.string(), function: z.object({ name: z.string(), arguments: z.string() }) }))
            .nullish(),
        }),
      }),
    ],
    z.unknown(),
  ),
  usage: z.object({ prompt_tokens: z.number(), completion_tokens: z.number() }),
});

function toGroqMessage(message: ModelMessage) {
  if (message.role === "tool") return { role: "tool", tool_call_id: message.toolCallId, content: message.content };
  if (message.role !== "assistant" || !message.toolCalls?.length) return { role: message.role, content: message.content };
  return {
    role: "assistant",
    content: message.content,
    tool_calls: message.toolCalls.map(({ id, name, arguments: args }) => ({
      id,
      type: "function",
      function: { name, arguments: args },
    })),
  };
}

export class GroqLanguageModel implements LanguageModel {
  readonly provider = "groq";
  readonly model = "openai/gpt-oss-120b";

  constructor(private readonly client: GroqClient) {}

  costUsd({ inputTokens, outputTokens }: TokenUsage): number {
    return (inputTokens * USD_PER_MILLION.input + outputTokens * USD_PER_MILLION.output) / 1_000_000;
  }

  async complete({ messages, tools, toolChoice, maxOutputTokens }: ModelRequest): Promise<ModelAnswer> {
    const body = JSON.stringify({
      model: this.model,
      messages: messages.map(toGroqMessage),
      ...(tools.length > 0 && {
        tools: tools.map((tool) => ({ type: "function", function: tool })),
        tool_choice: typeof toolChoice === "string" ? toolChoice : { type: "function", function: { name: toolChoice.name } },
      }),
      max_completion_tokens: maxOutputTokens,
      reasoning_effort: "low",
      temperature: 0.2,
    });
    const { choices, usage } = await this.client.post(
      { path: "/chat/completions", headers: { "content-type": "application/json" }, body: () => body, timeoutMs: TIMEOUT_MS },
      answerSchema,
    );
    const { content, tool_calls: calls } = choices[0].message;
    return {
      text: content ?? "",
      toolCalls: (calls ?? []).map((call) => ({ id: call.id, name: call.function.name, arguments: call.function.arguments })),
      usage: { inputTokens: usage.prompt_tokens, outputTokens: usage.completion_tokens },
    };
  }
}
